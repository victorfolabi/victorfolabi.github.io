#!/usr/bin/env python3
"""
Prepare an MP4 export from DaVinci Resolve for fast, universal web playback on
Cloudflare R2 (or GitHub Pages / Vercel) across iOS Safari, Android Chrome,
macOS, Windows, Firefox, and Edge.

Preserves original framerate, aspect ratio, edits, color, and audio sync
without synthetic zooms or filters — applies web-compatible H.264 (yuv420p,
Main profile, faststart) + stereo AAC encoding so playback begins immediately.

Usage:
  python3 tools/prepare_r2_video.py input.mp4 --out assets/my-edit.mp4
  python3 tools/prepare_r2_video.py input.mp4 --out assets/my-edit.mp4 --mobile-out assets/my-edit-mobile.mp4 --sprite-out assets/my-edit-scrub-sprite.jpg
  python3 tools/prepare_r2_video.py input.mp4 --sprite-out assets/my-edit-scrub-sprite.jpg
"""

import argparse
import os
import sys
from fractions import Fraction

import av


def even_dim(val: int) -> int:
    val = int(round(val))
    return max(2, val - (val % 2))


def _fit_cover_tile(pil_img, tile_w: int, tile_h: int, resample):
    src_w, src_h = pil_img.size
    src_aspect = src_w / float(src_h)
    dst_aspect = tile_w / float(tile_h)
    if src_aspect > dst_aspect:
        new_h = tile_h
        new_w = max(tile_w, int(round(tile_h * src_aspect)))
    else:
        new_w = tile_w
        new_h = max(tile_h, int(round(tile_w / src_aspect)))
    resized = pil_img.resize((new_w, new_h), resample)
    left = max(0, (new_w - tile_w) // 2)
    top = max(0, (new_h - tile_h) // 2)
    return resized.crop((left, top, left + tile_w, top + tile_h))


def generate_scrub_sprite(
    src_path: str,
    out_path: str,
    cols: int = 10,
    rows: int = 6,
    tile_w: int = 320,
    tile_h: int = 180,
    quality: int = 74,
) -> None:
    try:
        from PIL import Image
    except ImportError as exc:
        raise RuntimeError("Pillow is required for --sprite-out (pip install pillow).") from exc

    if not os.path.exists(src_path):
        raise FileNotFoundError(f"Input file not found: {src_path}")

    out_dir = os.path.dirname(os.path.abspath(out_path))
    if out_dir:
        os.makedirs(out_dir, exist_ok=True)

    total_frames = max(1, cols * rows)
    resample = Image.Resampling.LANCZOS

    with av.open(src_path) as inp:
        if not inp.streams.video:
            raise RuntimeError("No video stream found in input file.")
        in_v = inp.streams.video[0]
        duration_sec = (
            float(in_v.duration * in_v.time_base)
            if in_v.duration and in_v.time_base
            else (inp.duration / 1_000_000.0 if inp.duration else 0.0)
        )
        if duration_sec <= 0:
            raise RuntimeError("Could not determine video duration for sprite generation.")

        fps_float = float(in_v.average_rate or in_v.guessed_rate or Fraction(30, 1))
        targets = [((i + 0.5) / total_frames) * duration_sec for i in range(total_frames)]

        sheet = Image.new("RGB", (cols * tile_w, rows * tile_h))
        target_idx = 0
        decoded_idx = 0
        last_tile = None

        for packet in inp.demux(in_v):
            if packet.dts is None:
                continue
            for frame in packet.decode():
                t_sec = (
                    float(frame.pts * in_v.time_base)
                    if frame.pts is not None and in_v.time_base
                    else decoded_idx / max(1.0, fps_float)
                )
                decoded_idx += 1
                if target_idx >= total_frames:
                    continue

                if t_sec >= targets[target_idx]:
                    tile = _fit_cover_tile(frame.to_image().convert("RGB"), tile_w, tile_h, resample)
                    last_tile = tile
                    while target_idx < total_frames and t_sec >= targets[target_idx]:
                        c = target_idx % cols
                        r = target_idx // cols
                        sheet.paste(tile, (c * tile_w, r * tile_h))
                        target_idx += 1
                elif target_idx == 0 and last_tile is None:
                    last_tile = _fit_cover_tile(frame.to_image().convert("RGB"), tile_w, tile_h, resample)

        if target_idx < total_frames and last_tile is not None:
            while target_idx < total_frames:
                c = target_idx % cols
                r = target_idx // cols
                sheet.paste(last_tile, (c * tile_w, r * tile_h))
                target_idx += 1

    sheet.save(out_path, "JPEG", quality=quality, optimize=True, progressive=True, subsampling="4:2:0")
    kb = os.path.getsize(out_path) / 1024.0
    print(
        f"Created scrub sprite: {out_path} ({cols}x{rows} = {total_frames} frames, "
        f"{cols * tile_w}x{rows * tile_h}, {kb:.1f} KB)"
    )


def transcode_faststart(
    src_path: str,
    out_path: str,
    max_height: int,
    crf: int,
    audio_kbps: int,
    level: str = "4.0",
    maxrate_kbps: int = 3000,
    gop: int = 60,
) -> None:
    if not os.path.exists(src_path):
        raise FileNotFoundError(f"Input file not found: {src_path}")

    out_dir = os.path.dirname(os.path.abspath(out_path))
    if out_dir:
        os.makedirs(out_dir, exist_ok=True)

    with av.open(src_path) as inp:
        if not inp.streams.video:
            raise RuntimeError("No video stream found in input file.")
        in_v = inp.streams.video[0]
        in_a = inp.streams.audio[0] if inp.streams.audio else None

        src_w = in_v.width
        src_h = in_v.height
        if max_height > 0 and src_h > max_height:
            scale = max_height / float(src_h)
            dst_h = even_dim(max_height)
            dst_w = even_dim(src_w * scale)
        else:
            dst_w = even_dim(src_w)
            dst_h = even_dim(src_h)

        fps_frac = in_v.average_rate or in_v.guessed_rate or Fraction(30, 1)
        if not isinstance(fps_frac, Fraction):
            fps_frac = Fraction(fps_frac).limit_denominator(1001)

        min_keyint = max(15, gop // 2)
        x264_params = (
            f"keyint={gop}:min-keyint={min_keyint}:scenecut=40:"
            f"vbv-maxrate={maxrate_kbps}:vbv-bufsize={maxrate_kbps * 2}"
        )

        with av.open(out_path, mode="w", options={"movflags": "+faststart"}) as out:
            out_v = out.add_stream("libx264", rate=fps_frac)
            out_v.width = dst_w
            out_v.height = dst_h
            out_v.pix_fmt = "yuv420p"
            out_v.time_base = in_v.time_base
            out_v.options = {
                "crf": str(crf),
                "preset": "medium",
                "profile": "main",
                "level": level,
                "x264-params": x264_params,
            }

            out_a = None
            resampler = None
            audio_pts = 0
            audio_tb = Fraction(1, 48000)
            if in_a is not None:
                sample_rate = in_a.rate or 48000
                audio_tb = Fraction(1, sample_rate)
                out_a = out.add_stream("aac", rate=sample_rate, layout="stereo")
                out_a.time_base = audio_tb
                out_a.bit_rate = int(audio_kbps * 1000)
                resampler = av.audio.resampler.AudioResampler(
                    format="fltp", layout="stereo", rate=sample_rate
                )

            streams_to_demux = [in_v] + ([in_a] if in_a is not None else [])
            last_v_pts = -1
            for packet in inp.demux(*streams_to_demux):
                if packet.dts is None:
                    continue
                if packet.stream.type == "video":
                    for frame in packet.decode():
                        rf = frame.reformat(width=dst_w, height=dst_h, format="yuv420p")
                        pts = frame.pts if frame.pts is not None else frame.dts
                        if pts is not None:
                            if pts <= last_v_pts:
                                pts = last_v_pts + 1
                            last_v_pts = pts
                        rf.pts = pts
                        rf.time_base = in_v.time_base
                        rf.pict_type = 0
                        for out_pkt in out_v.encode(rf):
                            out.mux(out_pkt)
                elif packet.stream.type == "audio" and out_a is not None and resampler is not None:
                    for frame in packet.decode():
                        for af in resampler.resample(frame):
                            af.pts = audio_pts
                            af.time_base = audio_tb
                            audio_pts += af.samples
                            for out_pkt in out_a.encode(af):
                                out.mux(out_pkt)

            for out_pkt in out_v.encode(None):
                out.mux(out_pkt)

            if out_a is not None and resampler is not None:
                for af in resampler.resample(None):
                    af.pts = audio_pts
                    af.time_base = audio_tb
                    audio_pts += af.samples
                    for out_pkt in out_a.encode(af):
                        out.mux(out_pkt)
                for out_pkt in out_a.encode(None):
                    out.mux(out_pkt)

    size_mb = os.path.getsize(out_path) / (1024 * 1024)
    print(f"Created web-ready faststart MP4: {out_path} ({dst_w}x{dst_h}, {size_mb:.2f} MiB)")


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Encode a DaVinci Resolve MP4 into web-ready faststart H.264/AAC MP4s and hover-scrub sprites."
    )
    parser.add_argument("input", help="Path to source MP4/MOV exported from DaVinci Resolve")
    parser.add_argument("--out", default="", help="Output 1080p HD .mp4 path")
    parser.add_argument(
        "--mobile-out",
        default="",
        help="Optional paired 720p mobile stream .mp4 path (crf=24, level=3.1, maxrate=1600 kbps)",
    )
    parser.add_argument("--sprite-out", default="", help="Optional hover-scrub contact-sheet JPEG path")
    parser.add_argument("--sprite-cols", type=int, default=10, help="Sprite columns (default: 10)")
    parser.add_argument("--sprite-rows", type=int, default=6, help="Sprite rows (default: 6)")
    parser.add_argument("--sprite-tile-w", type=int, default=320, help="Sprite tile width in px (default: 320)")
    parser.add_argument("--sprite-tile-h", type=int, default=180, help="Sprite tile height in px (default: 180)")
    parser.add_argument("--sprite-quality", type=int, default=74, help="Sprite JPEG quality 50-92 (default: 74)")
    parser.add_argument("--max-height", type=int, default=1080, help="Max vertical resolution (default: 1080)")
    parser.add_argument("--crf", type=int, default=23, help="H.264 CRF quality (18-28, lower=higher quality, default: 23)")
    parser.add_argument("--level", default="4.0", help="H.264 level for --out (default: 4.0)")
    parser.add_argument("--maxrate", type=int, default=3000, help="VBV maxrate in kbps for --out (default: 3000)")
    parser.add_argument("--gop", type=int, default=60, help="Keyint/GOP frames for fast seeking (default: 60)")
    parser.add_argument("--audio-kbps", type=int, default=128, help="AAC audio bitrate in kbps (default: 128)")
    args = parser.parse_args()

    if not args.out and not args.sprite_out:
        parser.error("Provide at least --out or --sprite-out.")

    if args.out:
        transcode_faststart(
            args.input,
            args.out,
            args.max_height,
            args.crf,
            args.audio_kbps,
            level=args.level,
            maxrate_kbps=args.maxrate,
            gop=args.gop,
        )
    if args.mobile_out:
        transcode_faststart(
            args.input,
            args.mobile_out,
            max_height=720,
            crf=24,
            audio_kbps=128,
            level="3.1",
            maxrate_kbps=1600,
            gop=args.gop,
        )
    if args.sprite_out:
        generate_scrub_sprite(
            args.input,
            args.sprite_out,
            cols=args.sprite_cols,
            rows=args.sprite_rows,
            tile_w=args.sprite_tile_w,
            tile_h=args.sprite_tile_h,
            quality=args.sprite_quality,
        )
    return 0


if __name__ == "__main__":
    sys.exit(main())
