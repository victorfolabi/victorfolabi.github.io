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
  python3 tools/prepare_r2_video.py input.mp4 --out assets/my-edit.mp4 --max-height 1080 --crf 22
"""

import argparse
import os
import sys
from fractions import Fraction

import av


def even_dim(val: int) -> int:
    val = int(round(val))
    return max(2, val - (val % 2))


def transcode_faststart(
    src_path: str,
    out_path: str,
    max_height: int,
    crf: int,
    audio_kbps: int,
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

        with av.open(out_path, mode="w", options={"movflags": "faststart"}) as out:
            out_v = out.add_stream("libx264", rate=fps_frac)
            out_v.width = dst_w
            out_v.height = dst_h
            out_v.pix_fmt = "yuv420p"
            out_v.time_base = in_v.time_base
            out_v.options = {
                "crf": str(crf),
                "preset": "medium",
                "profile": "main",
                "level": "4.1",
            }

            out_a = None
            resampler = None
            if in_a is not None:
                sample_rate = in_a.rate or 48000
                out_a = out.add_stream("aac", rate=sample_rate, layout="stereo")
                out_a.bit_rate = int(audio_kbps * 1000)
                resampler = av.audio.resampler.AudioResampler(
                    format="fltp", layout="stereo", rate=sample_rate
                )

            streams_to_demux = [in_v] + ([in_a] if in_a is not None else [])
            for packet in inp.demux(*streams_to_demux):
                if packet.dts is None:
                    continue
                if packet.stream.type == "video":
                    for frame in packet.decode():
                        rf = frame.reformat(width=dst_w, height=dst_h, format="yuv420p")
                        rf.pts = frame.pts
                        rf.pict_type = 0
                        for out_pkt in out_v.encode(rf):
                            out.mux(out_pkt)
                elif packet.stream.type == "audio" and out_a is not None and resampler is not None:
                    for frame in packet.decode():
                        for af in resampler.resample(frame):
                            for out_pkt in out_a.encode(af):
                                out.mux(out_pkt)

            for out_pkt in out_v.encode(None):
                out.mux(out_pkt)

            if out_a is not None and resampler is not None:
                for af in resampler.resample(None):
                    for out_pkt in out_a.encode(af):
                        out.mux(out_pkt)
                for out_pkt in out_a.encode(None):
                    out.mux(out_pkt)

    size_mb = os.path.getsize(out_path) / (1024 * 1024)
    print(f"Created web-ready faststart MP4: {out_path} ({dst_w}x{dst_h}, {size_mb:.2f} MB)")


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Encode a DaVinci Resolve MP4 into a web-ready faststart H.264/AAC MP4 for Cloudflare R2 or static hosting."
    )
    parser.add_argument("input", help="Path to source MP4/MOV exported from DaVinci Resolve")
    parser.add_argument("--out", required=True, help="Output .mp4 path")
    parser.add_argument("--max-height", type=int, default=1080, help="Max vertical resolution (default: 1080)")
    parser.add_argument("--crf", type=int, default=22, help="H.264 CRF quality (18-28, lower=higher quality, default: 22)")
    parser.add_argument("--audio-kbps", type=int, default=160, help="AAC audio bitrate in kbps (default: 160)")
    args = parser.parse_args()

    transcode_faststart(args.input, args.out, args.max_height, args.crf, args.audio_kbps)
    return 0


if __name__ == "__main__":
    sys.exit(main())
