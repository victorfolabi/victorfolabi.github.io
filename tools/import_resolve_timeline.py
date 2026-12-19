#!/usr/bin/env python3
"""Parse DaVinci Resolve timelines (.drp, .otio, .fcpxml) into portfolio JSON.

Usage:
  python3 tools/import_resolve_timeline.py path/to/project.drp --seq-id fc6b7ddb-996d-48cf-8453-f289ab3742bb --fps 30 --out timeline.json
  python3 tools/import_resolve_timeline.py path/to/timeline.otio --fps 30
  python3 tools/import_resolve_timeline.py path/to/timeline.fcpxml
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import xml.etree.ElementTree as ET
import zipfile
from fractions import Fraction
from typing import Any, Dict, List, Optional


VIDEO_EXTS = {".mp4", ".mov", ".mxf", ".avi", ".mkv", ".r3d", ".braw", ".m4v"}
STILL_EXTS = {".jpg", ".jpeg", ".webp", ".tif", ".tiff", ".dng"}
GRAPHIC_EXTS = {".png", ".svg", ".psd"}
AUDIO_EXTS = {".wav", ".mp3", ".m4a", ".aac", ".aif", ".aiff", ".flac", ".ogg"}
MAX_XML_BYTES = 25 * 1024 * 1024  # 25 MB per XML document guard


def validate_xml_bytes(raw_bytes: bytes) -> str:
    if len(raw_bytes) > MAX_XML_BYTES:
        raise ValueError(f"XML payload exceeds {MAX_XML_BYTES} byte safety limit ({len(raw_bytes)} bytes)")
    text = raw_bytes.decode("utf-8", errors="replace")
    if re.search(r"<!\s*(DOCTYPE|ENTITY)\b", text, flags=re.IGNORECASE):
        raise ValueError("Refusing XML containing DOCTYPE or ENTITY declarations")
    return text


def safe_read_zip_member(zf: zipfile.ZipFile, name: str) -> bytes:
    info = zf.getinfo(name)
    if info.file_size > MAX_XML_BYTES:
        raise ValueError(f"Zip entry {name!r} exceeds {MAX_XML_BYTES} byte safety limit ({info.file_size} bytes)")
    with zf.open(info, "r") as handle:
        data = handle.read(MAX_XML_BYTES + 1)
    if len(data) > MAX_XML_BYTES:
        raise ValueError(f"Zip entry {name!r} expanded beyond {MAX_XML_BYTES} byte safety limit")
    return data


def parse_resolve_xml(raw_bytes: bytes) -> ET.Element:
    text = validate_xml_bytes(raw_bytes)
    text = re.sub(r"<(/?[A-Za-z0-9_]+)::([A-Za-z0-9_]+)", r"<\1__\2", text)
    return ET.fromstring(text)


def classify_clip(name: str, track_kind: str) -> str:
    if track_kind == "audio":
        return "audio"
    ext = os.path.splitext(name.lower())[1]
    if ext in AUDIO_EXTS:
        return "audio"
    if ext in GRAPHIC_EXTS:
        return "graphic"
    if ext in STILL_EXTS:
        return "still"
    if ext in VIDEO_EXTS:
        return "video"
    return "video"


def make_short_name(name: str, clip_type: str) -> str:
    base = os.path.splitext(name)[0]
    if clip_type == "audio":
        if " - " in base:
            base = base.split(" - ", 1)[1]
        base = re.sub(r"\s*\([^)]*\)", "", base).strip()
        return (base[:26] + "...") if len(base) > 29 else base
    if "Firefly" in base:
        return "HMS Brand Logo"
    if base.startswith("VID_") and len(base) >= 19:
        # VID_20261021_100458 -> 1021_100458
        m = re.match(r"VID_\d{4}(\d{4})_(\d{6})(.*)", base)
        if m:
            return f"VID_{m.group(2)}{m.group(3)}"
    if base.isdigit() and len(base) > 8:
        return f"IMG_{base[-5:]}"
    return (base[:20] + "..") if len(base) > 22 else base


def parse_fcpxml_time(val: str) -> float:
    if not val:
        return 0.0
    s = val.strip().rstrip("s")
    if "/" in s:
        num, den = s.split("/", 1)
        return float(Fraction(int(num), int(den)))
    return float(s)


def get_video_duration_sec(video_path: Optional[str]) -> Optional[float]:
    if not video_path or not os.path.exists(video_path):
        return None
    try:
        import av  # type: ignore

        with av.open(video_path) as container:
            if container.duration is not None:
                return float(container.duration / av.time_base)
    except Exception:
        return None
    return None


def finalize_timeline(
    source_label: str,
    sequence_name: str,
    fps: float,
    start_tc: str,
    tracks_raw: List[Dict[str, Any]],
) -> Dict[str, Any]:
    total_frames = 0
    visual_clips: List[Dict[str, Any]] = []

    for tr in tracks_raw:
        for cl in tr["clips"]:
            total_frames = max(total_frames, cl["startFrame"] + cl["durationFrames"])
            if tr["kind"] != "audio":
                visual_clips.append(cl)

    # Order visual clips chronologically (ties keep V1 before V2 or track index ascending)
    visual_clips.sort(key=lambda c: (c["startFrame"], c["track"]))
    for idx, cl in enumerate(visual_clips):
        cl["stillIndex"] = idx

    # Resolve-style display order: Vn ... V1 above A1 ... An
    video_tracks = [t for t in tracks_raw if t["kind"] == "video"]
    audio_tracks = [t for t in tracks_raw if t["kind"] == "audio"]
    video_tracks.sort(key=lambda t: int(re.sub(r"\D+", "", t["id"]) or "1"), reverse=True)
    audio_tracks.sort(key=lambda t: int(re.sub(r"\D+", "", t["id"]) or "1"))
    ordered_tracks = video_tracks + audio_tracks

    return {
        "source": source_label,
        "sequenceName": sequence_name,
        "fps": fps,
        "totalFrames": total_frames,
        "durationSec": round(total_frames / fps, 2) if fps else 0.0,
        "startTC": start_tc,
        "clipCount": sum(len(t["clips"]) for t in ordered_tracks),
        "tracks": ordered_tracks,
    }


def parse_drp(
    path: str,
    fps: float,
    seq_filter: Optional[str] = None,
    target_duration_sec: Optional[float] = None,
) -> Dict[str, Any]:
    with zipfile.ZipFile(path) as z:
        seq_files = sorted(n for n in z.namelist() if n.startswith("SeqContainer/") and n.endswith(".xml"))
        if not seq_files:
            raise ValueError("No SeqContainer/*.xml files found inside .drp archive")

        candidates: List[Dict[str, Any]] = []
        for sf in seq_files:
            seq_id = os.path.splitext(os.path.basename(sf))[0]
            if seq_filter and seq_filter not in sf and seq_filter != seq_id:
                continue

            root = parse_resolve_xml(safe_read_zip_member(z, sf))
            seq_el = root.find(".//Sm2Sequence")
            base_start = 108000  # Default Resolve 01:00:00:00 @ 30fps
            sm2_tracks = root.findall(".//Sm2TiTrack")

            # Determine earliest frame base across tracks if different from 108000
            raw_starts = []
            for tr in sm2_tracks:
                items = tr.find("Items")
                if items is None:
                    continue
                for el in items:
                    ch = list(el)[0] if len(list(el)) else el
                    st = ch.findtext("Start")
                    if st and st.lstrip("-").isdigit():
                        raw_starts.append(int(st))
            if raw_starts:
                min_st = min(raw_starts)
                base_start = 108000 if min_st >= 108000 else min_st

            tracks_raw: List[Dict[str, Any]] = []
            v_counter = 0
            a_counter = 0
            max_end = 0

            for tr in sm2_tracks:
                ttype = tr.findtext("Type") or "0"
                kind = "audio" if ttype == "1" else "video"
                if kind == "video":
                    v_counter += 1
                    tid = f"V{v_counter}"
                else:
                    a_counter += 1
                    tid = f"A{a_counter}"

                clips: List[Dict[str, Any]] = []
                items = tr.find("Items")
                if items is not None:
                    for idx, el in enumerate(items):
                        ch = list(el)[0] if len(list(el)) else el
                        name = ch.findtext("Name") or f"Clip_{idx+1}"
                        start_abs = int(ch.findtext("Start") or base_start)
                        dur_f = int(ch.findtext("Duration") or 0)
                        rel_start = max(0, start_abs - base_start)
                        rel_end = rel_start + dur_f
                        max_end = max(max_end, rel_end)
                        ctype = classify_clip(name, kind)
                        graded = any(
                            (hc.text or "").strip().lower() == "true"
                            for hc in ch.findall(".//HasCorrection")
                        )
                        clips.append(
                            {
                                "id": f"{tid.lower()}-{idx}",
                                "track": tid,
                                "name": name,
                                "shortName": make_short_name(name, ctype),
                                "type": ctype,
                                "startFrame": rel_start,
                                "durationFrames": dur_f,
                                "startSec": round(rel_start / fps, 2),
                                "endSec": round(rel_end / fps, 2),
                                "durationSec": round(dur_f / fps, 2),
                                "graded": graded,
                                "stillIndex": None,
                            }
                        )

                if clips:
                    tracks_raw.append({"id": tid, "label": tid, "kind": kind, "clips": clips})

            dur_s = max_end / fps if fps else 0.0
            candidates.append(
                {
                    "seq_id": seq_id,
                    "duration_sec": dur_s,
                    "seq_name": seq_el.findtext("Name") if seq_el is not None and seq_el.findtext("Name") else os.path.basename(path).replace(".drp", "") + f" ({seq_id[:8]})",
                    "tracks_raw": tracks_raw,
                }
            )

        if not candidates:
            raise ValueError(f"No sequence matched filter {seq_filter!r} in {path}")

        if target_duration_sec is not None and len(candidates) > 1:
            candidates.sort(key=lambda c: abs(c["duration_sec"] - target_duration_sec))
        chosen = candidates[0]

        proj_root = parse_resolve_xml(safe_read_zip_member(z, "project.xml"))
        proj_name = proj_root.findtext("ProjectName") or os.path.splitext(os.path.basename(path))[0]

        return finalize_timeline(
            source_label=f"Original DaVinci Resolve Project ({os.path.basename(path)})",
            sequence_name=f"{proj_name}_MASTER · {chosen['seq_id'][:8]}",
            fps=fps,
            start_tc="01:00:00:00" if base_start == 108000 else "00:00:00:00",
            tracks_raw=chosen["tracks_raw"],
        )


def parse_otio(path: str, default_fps: float) -> Dict[str, Any]:
    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)

    tracks_container = data.get("tracks", {}) if data.get("OTIO_SCHEMA", "").startswith("Timeline") else data
    children = tracks_container.get("children", [])
    seq_name = data.get("name") or os.path.splitext(os.path.basename(path))[0]

    # Resolve global_start_time fps if present
    gst = data.get("global_start_time") or {}
    fps = float(gst.get("rate") or default_fps)

    tracks_raw: List[Dict[str, Any]] = []
    v_counter = 0
    a_counter = 0

    for tr in children:
        tr_kind_raw = (tr.get("kind") or "Video").lower()
        kind = "audio" if "audio" in tr_kind_raw else "video"
        if kind == "video":
            v_counter += 1
            tid = f"V{v_counter}"
        else:
            a_counter += 1
            tid = f"A{a_counter}"

        cursor_frames = 0
        clips: List[Dict[str, Any]] = []
        for idx, item in enumerate(tr.get("children", [])):
            schema = item.get("OTIO_SCHEMA", "")
            sr = item.get("source_range") or {}
            dur_obj = sr.get("duration") or {}
            rate = float(dur_obj.get("rate") or fps)
            val = float(dur_obj.get("value") or 0)
            dur_f = int(round((val / rate) * fps)) if rate else int(round(val))

            if schema.startswith("Gap"):
                cursor_frames += dur_f
                continue
            if schema.startswith("Transition"):
                continue

            name = item.get("name") or f"Clip_{idx+1}"
            ctype = classify_clip(name, kind)
            effects = item.get("effects") or []
            graded = any("color" in str(ef).lower() or "grade" in str(ef).lower() for ef in effects)

            rel_start = cursor_frames
            rel_end = rel_start + dur_f
            cursor_frames = rel_end

            clips.append(
                {
                    "id": f"{tid.lower()}-{len(clips)}",
                    "track": tid,
                    "name": name,
                    "shortName": make_short_name(name, ctype),
                    "type": ctype,
                    "startFrame": rel_start,
                    "durationFrames": dur_f,
                    "startSec": round(rel_start / fps, 2),
                    "endSec": round(rel_end / fps, 2),
                    "durationSec": round(dur_f / fps, 2),
                    "graded": graded,
                    "stillIndex": None,
                }
            )

        if clips:
            tracks_raw.append({"id": tid, "label": tid, "kind": kind, "clips": clips})

    return finalize_timeline(
        source_label=f"DaVinci Resolve OpenTimelineIO ({os.path.basename(path)})",
        sequence_name=seq_name,
        fps=fps,
        start_tc="00:00:00:00",
        tracks_raw=tracks_raw,
    )


def parse_fcpxml(path: str, default_fps: float) -> Dict[str, Any]:
    with open(path, "rb") as f:
        raw = f.read(MAX_XML_BYTES + 1)
    root = parse_resolve_xml(raw)
    project = root.find(".//project")
    seq = root.find(".//sequence")
    seq_name = (project.attrib.get("name") if project is not None else None) or os.path.splitext(os.path.basename(path))[0]

    fps = default_fps
    fmt_id = seq.attrib.get("format") if seq is not None else None
    if fmt_id:
        for fmt in root.findall(".//format"):
            if fmt.attrib.get("id") == fmt_id and fmt.attrib.get("frameDuration"):
                fd = parse_fcpxml_time(fmt.attrib["frameDuration"])
                if fd > 0:
                    fps = round(1.0 / fd, 3)

    tc_start = parse_fcpxml_time(seq.attrib.get("tcStart", "0s")) if seq is not None else 0.0
    spine = seq.find("spine") if seq is not None else root.find(".//spine")
    if spine is None:
        raise ValueError("No <spine> found in FCPXML")

    tracks_map: Dict[str, List[Dict[str, Any]]] = {"V1": []}

    def add_fcpx_clip(tid: str, kind: str, el: ET.Element, start_sec_rel: float) -> None:
        dur_s = parse_fcpxml_time(el.attrib.get("duration", "0s"))
        dur_f = int(round(dur_s * fps))
        start_f = max(0, int(round(start_sec_rel * fps)))
        name = el.attrib.get("name") or f"{tid}_Clip"
        ctype = classify_clip(name, kind)
        tracks_map.setdefault(tid, []).append(
            {
                "id": f"{tid.lower()}-{len(tracks_map[tid])}",
                "track": tid,
                "name": name,
                "shortName": make_short_name(name, ctype),
                "type": ctype,
                "startFrame": start_f,
                "durationFrames": dur_f,
                "startSec": round(start_sec_rel, 2),
                "endSec": round(start_sec_rel + dur_s, 2),
                "durationSec": round(dur_s, 2),
                "graded": any("color" in c.attrib.get("name", "").lower() for c in el.findall(".//filter-video")),
                "stillIndex": None,
            }
        )

    cursor_sec = 0.0
    for item in list(spine):
        dur_s = parse_fcpxml_time(item.attrib.get("duration", "0s"))
        if item.tag in ("gap", "transition"):
            if item.tag == "gap":
                cursor_sec += dur_s
            continue

        offset_s = parse_fcpxml_time(item.attrib["offset"]) - tc_start if "offset" in item.attrib else cursor_sec
        lane = int(item.attrib.get("lane", "0"))
        if lane < 0 or item.tag == "audio":
            add_fcpx_clip(f"A{max(1, abs(lane))}", "audio", item, offset_s)
        else:
            tid = f"V{lane + 1}"
            add_fcpx_clip(tid, "video", item, offset_s)

        # Connected child clips (cutaways / audio attached to primary storyline clip)
        clip_start_tc = parse_fcpxml_time(item.attrib.get("start", "0s"))
        for sub in list(item):
            if sub.tag in ("asset-clip", "clip", "video", "audio", "title"):
                sub_lane = int(sub.attrib.get("lane", "0"))
                sub_off = parse_fcpxml_time(sub.attrib.get("offset", "0s")) - clip_start_tc
                sub_abs_rel = max(0.0, offset_s + sub_off)
                if sub_lane < 0 or sub.tag == "audio":
                    add_fcpx_clip(f"A{max(1, abs(sub_lane))}", "audio", sub, sub_abs_rel)
                else:
                    add_fcpx_clip(f"V{max(2, sub_lane + 1)}", "video", sub, sub_abs_rel)

        cursor_sec = max(cursor_sec, offset_s + dur_s)

    tracks_raw = [
        {"id": tid, "label": tid, "kind": "audio" if tid.startswith("A") else "video", "clips": clips}
        for tid, clips in tracks_map.items()
        if clips
    ]
    return finalize_timeline(
        source_label=f"DaVinci Resolve FCPXML ({os.path.basename(path)})",
        sequence_name=seq_name,
        fps=fps,
        start_tc="00:00:00:00",
        tracks_raw=tracks_raw,
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="Import DaVinci Resolve .drp/.otio/.fcpxml timelines into portfolio JSON.")
    parser.add_argument("input_file", help="Path to .drp, .otio, or .fcpxml file exported from DaVinci Resolve")
    parser.add_argument("--seq-id", help="Optional sequence UUID/name filter inside a .drp archive")
    parser.add_argument("--video", help="Optional rendered MP4/MOV path to auto-match the right sequence by duration")
    parser.add_argument("--fps", type=float, default=30.0, help="Timeline frame rate (default: 30.0)")
    parser.add_argument("--out", help="Optional output JSON file path (prints to stdout if omitted)")
    args = parser.parse_args()

    ext = os.path.splitext(args.input_file.lower())[1]
    target_dur = get_video_duration_sec(args.video)

    if ext == ".drp":
        timeline = parse_drp(args.input_file, fps=args.fps, seq_filter=args.seq_id, target_duration_sec=target_dur)
    elif ext == ".otio":
        timeline = parse_otio(args.input_file, default_fps=args.fps)
    elif ext in (".fcpxml", ".xml"):
        timeline = parse_fcpxml(args.input_file, default_fps=args.fps)
    else:
        raise SystemExit(f"Unsupported file extension {ext!r}. Export .drp, .otio, or .fcpxml from DaVinci Resolve.")

    payload = json.dumps(timeline, indent=2)
    if args.out:
        with open(args.out, "w", encoding="utf-8") as f:
            f.write(payload + "\n")
        print(f"Wrote {timeline['clipCount']} clips across {len(timeline['tracks'])} tracks to {args.out}")
    else:
        print(payload)


if __name__ == "__main__":
    main()
