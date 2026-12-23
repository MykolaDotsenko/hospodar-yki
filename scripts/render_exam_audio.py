#!/usr/bin/env python3
"""Render the listening recordings of the EXAM-only practice bank (practice-forms-v2.json) with one synthetic voice.

Each script segment is synthesized on its own and joined with a short silence; the speed is never changed. The result
is an OGG/Vorbis file per recording in assets/audio/exam/b1/. The bank gets the measured length, size and SHA-256 of
every file, and assets/audio/library.json gets one entry per file.

The voice is Piper fi-harri-low from the Piper release v0.0.2 (trained on a CC0 single-speaker dataset). It is a
synthetic voice and is named so everywhere; nobody has checked these recordings by ear.

    python3 scripts/render_exam_audio.py            # render what is missing or whose script changed
    python3 scripts/render_exam_audio.py --measure  # where each script segment starts, read from the files (no Piper)
    python3 scripts/render_exam_audio.py --check    # verify files against the bank, render nothing

The segments are joined with exactly GAP_SECONDS of digital silence, so their starts can be read from the finished file:
as many silences of that length as there are joints, or the file is refused. The review after a finished rehearsal uses
them to replay the place of an answer (assets/audio/exam/b1/segment-starts.json); never during the attempt.

Environment: HOSPODAR_PIPER_VOICE (path to fi-harri-low.onnx), HOSPODAR_PIPER_BIN (default "piper").
"""
from __future__ import annotations

import hashlib
import json
import os
import pathlib
import re
import subprocess
import sys
import tempfile
import wave

ROOT = pathlib.Path(__file__).resolve().parents[1]
BANK = ROOT / "learning/exercises/b1/exam-patterns/practice-forms-v2.json"
OUT = ROOT / "assets/audio/exam/b1"
LIBRARY = ROOT / "assets/audio/library.json"
VOICE = pathlib.Path(os.environ.get("HOSPODAR_PIPER_VOICE", "/tmp/hospodar-yki-piper/fi-harri-low.onnx"))
PIPER = os.environ.get("HOSPODAR_PIPER_BIN", "piper")
MODEL_SHA = "208847719a1906e2af69dfabc3be4f192536beb1394e253e294690a8ea239853"
GAP_SECONDS = 0.6
KIND = "tts_exam_practice"
STARTS = OUT / "segment-starts.json"
STARTS_SCHEMA = "hospodar-exam-segment-starts-v1"


def run(args, **kw):
    return subprocess.run(args, capture_output=True, check=True, **kw)


def script_sha(segments: list[str]) -> str:
    return hashlib.sha256("\n".join(segments).encode("utf-8")).hexdigest()


def duration_of(path: pathlib.Path) -> float:
    out = run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(path)])
    return float(out.stdout.decode().strip())


def render(unit: dict, tmp: pathlib.Path) -> dict:
    wavs = []
    for n, text in enumerate(unit["segments_fi"], 1):
        target = tmp / f"segment-{n:02d}.wav"
        run([PIPER, "--model", str(VOICE), "--output_file", str(target)], input=(text + "\n").encode("utf-8"), timeout=180)
        wavs.append(target)
    with wave.open(str(wavs[0]), "rb") as f:
        channels, width, rate = f.getnchannels(), f.getsampwidth(), f.getframerate()
    if channels != 1 or width != 2:
        raise ValueError("Unexpected Piper audio format")
    silence = b"\x00" * (round(rate * GAP_SECONDS) * width)
    joined = tmp / "joined.wav"
    with wave.open(str(joined), "wb") as out:
        out.setnchannels(channels); out.setsampwidth(width); out.setframerate(rate)
        for i, p in enumerate(wavs):
            with wave.open(str(p), "rb") as f:
                if (f.getnchannels(), f.getsampwidth(), f.getframerate()) != (channels, width, rate):
                    raise ValueError("Inconsistent segment format")
                frames = f.readframes(f.getnframes())
            if len(frames) < rate * width // 2:
                raise ValueError(f"{unit['id']}: segment {i + 1} is shorter than half a second — nothing was spoken?")
            out.writeframes(frames)
            if i < len(wavs) - 1:
                out.writeframes(silence)
    target = OUT / (unit["id"] + ".ogg")
    target.parent.mkdir(parents=True, exist_ok=True)
    # Deterministic container fields, so the same script gives the same bytes on the same toolchain.
    run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(joined), "-vn", "-map_metadata", "-1",
         "-fflags", "+bitexact", "-flags:a", "+bitexact", "-c:a", "libvorbis", "-q:a", "4", "-serial_offset", "1", str(target)], timeout=180)
    data = target.read_bytes()
    if not data.startswith(b"OggS") or len(data) < 30000:
        raise ValueError(f"{unit['id']}: bad Ogg payload")
    seconds = duration_of(target)
    words = sum(len(s.split()) for s in unit["segments_fi"])
    if not 45 <= seconds <= 180:
        raise ValueError(f"{unit['id']}: {seconds:.1f}s is outside the planned 45–180 s")
    if not 1.2 <= words / seconds <= 3.2:
        raise ValueError(f"{unit['id']}: {words} words in {seconds:.1f}s is not a speaking pace — check the synthesis")
    return {"duration_seconds": round(seconds, 2), "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(),
            "script_sha256": script_sha(unit["segments_fi"])}


def segment_starts(path: pathlib.Path, segments: int) -> list[float]:
    log = run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af",
               f"silencedetect=noise=-50dB:d={GAP_SECONDS - 0.05:.2f}", "-f", "null", "-"]).stderr.decode()
    ends = [round(float(m), 2) for m in re.findall(r"silence_end: ([\d.]+)", log)]
    if len(ends) != segments - 1:
        raise ValueError(f"{path.name}: {len(ends)} joints found, {segments - 1} expected")
    return [0.0, *ends]


def measure(doc: dict) -> None:
    recordings = {u["id"]: {"audio_sha256": u["sha256"], "script_sha256": u["script_sha256"],
                            "starts": segment_starts(ROOT / u["path"], len(u["segments_fi"]))} for u in doc["listening"]}
    STARTS.write_text(json.dumps({
        "schema": STARTS_SCHEMA,
        "method": "ends of the 0.6 s digital silences that join the segments, read from the finished files; nobody listened",
        "recordings": recordings}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def check_starts(doc: dict) -> list[str]:
    if not STARTS.is_file():
        return ["assets/audio/exam/b1/segment-starts.json is missing — run --measure"]
    stored = json.loads(STARTS.read_text(encoding="utf-8"))
    errors = [] if stored.get("schema") == STARTS_SCHEMA else ["segment-starts.json: unknown schema"]
    rows = stored.get("recordings", {})
    if set(rows) != {u["id"] for u in doc["listening"]}:
        errors.append("segment-starts.json: not the recordings of the bank — run --measure")
    for u in doc["listening"]:
        r = rows.get(u["id"])
        if not r:
            continue
        if (r["audio_sha256"], r["script_sha256"]) != (u.get("sha256"), u.get("script_sha256")):
            errors.append(f"{u['id']}: the segment starts belong to another recording — run --measure")
        s = r["starts"]
        if len(s) != len(u["segments_fi"]) or s[0] != 0 or any(b - a < 2 for a, b in zip(s, s[1:])) or s[-1] >= u["duration_seconds"]:
            errors.append(f"{u['id']}: the segment starts are not one rising list inside the recording")
    return errors


def check(doc: dict) -> list[str]:
    errors = check_starts(doc)
    for u in doc["listening"]:
        p = ROOT / u["path"]
        if not p.is_file():
            errors.append(f"{u['id']}: {u['path']} is missing"); continue
        data = p.read_bytes()
        if hashlib.sha256(data).hexdigest() != u.get("sha256") or len(data) != u.get("bytes"):
            errors.append(f"{u['id']}: file does not match the bank's sha256/bytes")
        if u.get("script_sha256") != script_sha(u["segments_fi"]):
            errors.append(f"{u['id']}: the script changed after the recording was made — render it again")
        if not isinstance(u.get("duration_seconds"), (int, float)) or u["duration_seconds"] <= 0:
            errors.append(f"{u['id']}: no measured length")
    on_disk = {p.name for p in OUT.glob("*.ogg")} if OUT.is_dir() else set()
    named = {pathlib.Path(u["path"]).name for u in doc["listening"]}
    errors += [f"assets/audio/exam/b1/{n}: no listening unit of the bank uses it" for n in sorted(on_disk - named)]
    lib = {e["path"]: e for e in json.loads(LIBRARY.read_text(encoding="utf-8"))["entries"]}
    for u in doc["listening"]:
        e = lib.get(u["path"])
        if not e:
            errors.append(f"{u['id']}: no assets/audio/library.json entry")
        elif e.get("synthetic") is not True or e.get("actual_human") is not False:
            errors.append(f"{u['id']}: library entry must say synthetic, not human")
    return errors


def main(argv: list[str]) -> int:
    doc = json.loads(BANK.read_text(encoding="utf-8"))
    if "--check" in argv:
        errors = check(doc)
        for e in errors:
            print("FAIL:", e)
        if not errors:
            total = sum(u["duration_seconds"] for u in doc["listening"])
            print(f"PASS: {len(doc['listening'])} synthetic exam-practice recordings match the bank ({total:.0f} s in all; not checked by ear)")
        return 1 if errors else 0
    if "--measure" in argv:
        measure(doc)
        print(f"measured the segment starts of {len(doc['listening'])} recordings")
        return 0
    if not VOICE.is_file() or hashlib.sha256(VOICE.read_bytes()).hexdigest() != MODEL_SHA:
        raise SystemExit(f"Piper voice not found or SHA mismatch: {VOICE}")
    rendered = 0
    for u in doc["listening"]:
        target = ROOT / u["path"]
        fresh = target.is_file() and u.get("script_sha256") == script_sha(u["segments_fi"]) \
            and hashlib.sha256(target.read_bytes()).hexdigest() == u.get("sha256")
        if fresh:
            continue
        with tempfile.TemporaryDirectory() as t:
            u.update(render(u, pathlib.Path(t)))
        rendered += 1
        print(f"rendered {u['id']}: {u['duration_seconds']} s, {u['bytes']} bytes", flush=True)
    BANK.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    lib = json.loads(LIBRARY.read_text(encoding="utf-8"))
    lib["entries"] = [e for e in lib["entries"] if e.get("kind") != KIND]
    for u in doc["listening"]:
        lib["entries"].append({
            "id": u["id"], "kind": KIND, "path": u["path"], "synthetic": True, "actual_human": False,
            "license": "original_project_speech", "author": "Hospodar YKI / Piper Harri (low)",
            "source_page": "https://github.com/MykolaDotsenko/hospodar-yki", "duration_seconds": u["duration_seconds"],
            "level": "B1", "topic": "exam_practice", "transcript_ref": None,
            "lesson_ref": "learning/exercises/b1/exam-patterns/practice-forms-v2.json",
            "qa": "machine_checked_not_checked_by_ear"})
    lib["counts"][KIND] = len(doc["listening"])
    lib["counts"]["total_files"] = len(lib["entries"])
    LIBRARY.write_text(json.dumps(lib, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    measure(doc)
    print(f"done: {rendered} rendered, {len(doc['listening'])} recordings in the bank, {len(lib['entries'])} audio files in the library")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
