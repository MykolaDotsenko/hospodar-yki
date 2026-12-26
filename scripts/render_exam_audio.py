#!/usr/bin/env python3
"""Render the recordings of the EXAM-only banks: practice-forms-v2.json and the full sets in full-sets/*.json.

Each script segment is synthesized on its own and joined with a short silence; the speed is never changed. The result
is an OGG/Vorbis file per recording in assets/audio/exam/b1/, and one file per line of a conversation partner in
assets/audio/exam/lines/. The bank gets the measured length, size and SHA-256 of every file, and
assets/audio/library.json gets one entry per file.

The voice is Piper fi-harri-low from the Piper release v0.0.2 (trained on a CC0 single-speaker dataset). It is a
synthetic voice and is named so everywhere; nobody has checked these recordings by ear. In the full sets a second
speaker is the SAME voice made higher (VOICE_B), so that a listener can tell who talks: it is one synthetic voice
in two variants, never a second person and never multi-talker listening material.

    python3 scripts/render_exam_audio.py            # render what is missing or whose script changed
    python3 scripts/render_exam_audio.py --measure  # where each script segment starts, read from the files (no Piper)
    python3 scripts/render_exam_audio.py --check    # verify files against the banks, render nothing

The segments are joined with exactly GAP_SECONDS of digital silence (MESSAGE_GAP_SECONDS between separate messages), so
their starts can be read from the finished file: as many silences of that length as there are joints, or the file is
refused. The review after a finished rehearsal uses them to replay the place of an answer
(assets/audio/exam/b1/segment-starts.json); never during the attempt.

Environment: HOSPODAR_PIPER_VOICE (path to fi-harri-low.onnx), HOSPODAR_PIPER_BIN (default "piper"); ffmpeg with the
rubberband filter for the second variant.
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
FULL_SETS = ROOT / "learning/exercises/b1/exam-patterns/full-sets"
OUT = ROOT / "assets/audio/exam/b1"
LINES = ROOT / "assets/audio/exam/lines"
LIBRARY = ROOT / "assets/audio/library.json"
VOICE = pathlib.Path(os.environ.get("HOSPODAR_PIPER_VOICE", "/tmp/hospodar-yki-piper/fi-harri-low.onnx"))
PIPER = os.environ.get("HOSPODAR_PIPER_BIN", "piper")
MODEL_SHA = "208847719a1906e2af69dfabc3be4f192536beb1394e253e294690a8ea239853"
GAP_SECONDS = 0.6
MESSAGE_GAP_SECONDS = 1.6
VOICE_A, VOICE_B = "A", "B"
HIGHER = "asetrate={fast},aresample={rate},atempo={slow:.5f},rubberband=pitch=1.42:formant=preserved:pitchq=quality"
FORMANT = 1.16
KIND = "tts_exam_practice"
LINE_KIND = "tts_exam_partner_line"
STARTS = OUT / "segment-starts.json"
STARTS_SCHEMA = "hospodar-exam-segment-starts-v1"


def run(args, **kw):
    return subprocess.run(args, capture_output=True, check=True, **kw)


def script_sha(segments: list[str], speakers: list[str] | None = None) -> str:
    said = segments if not speakers else [f"{who}: {text}" for who, text in zip(speakers, segments, strict=True)]
    return hashlib.sha256("\n".join(said).encode("utf-8")).hexdigest()


def sha_of(unit: dict) -> str:
    return script_sha(unit["segments_fi"], unit.get("speakers"))


def heard_text(turn: dict) -> str:
    """What the recording of a turn says: the partner's line, or the situation itself where a situation is read aloud."""
    return turn.get("line_fi") or turn["prompt_fi"]


def line_sha(turn: dict, voice: str) -> str:
    return script_sha([heard_text(turn)], [voice])


def banks() -> list[pathlib.Path]:
    return [BANK, *sorted(FULL_SETS.glob("set-*.json"))]


def partner_lines(doc: dict) -> list[tuple[dict, str]]:
    """Every heard turn with the variant of the voice that says it: a partner's line, or a situation that is read aloud."""
    return [(t, s.get("partner_voice", VOICE_A)) for s in doc["speaking"] for t in s.get("turns", []) if "line_fi" in t or "path" in t]


def speak(text: str, voice: str, target: pathlib.Path) -> None:
    """One segment as a WAV file; the second variant is the same speech with a higher pitch and a shorter vocal tract."""
    raw = target if voice == VOICE_A else target.with_suffix(".raw.wav")
    run([PIPER, "--model", str(VOICE), "--output_file", str(raw)], input=(text + "\n").encode("utf-8"), timeout=180)
    if voice == VOICE_A:
        return
    with wave.open(str(raw), "rb") as f:
        rate = f.getframerate()
    run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(raw), "-af",
         HIGHER.format(fast=round(rate * FORMANT), rate=rate, slow=1 / FORMANT), "-ar", str(rate), "-c:a", "pcm_s16le", str(target)], timeout=180)


def duration_of(path: pathlib.Path) -> float:
    out = run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(path)])
    return float(out.stdout.decode().strip())


def encode(source: pathlib.Path, target: pathlib.Path) -> bytes:
    """Deterministic container fields, so the same script gives the same bytes on the same toolchain."""
    target.parent.mkdir(parents=True, exist_ok=True)
    run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(source), "-vn", "-map_metadata", "-1",
         "-fflags", "+bitexact", "-flags:a", "+bitexact", "-c:a", "libvorbis", "-q:a", "4", "-serial_offset", "1", str(target)], timeout=180)
    data = target.read_bytes()
    if not data.startswith(b"OggS"):
        raise ValueError(f"{target.name}: bad Ogg payload")
    return data


def render_line(turn: dict, voice: str, tmp: pathlib.Path) -> dict:
    wav = tmp / "line.wav"
    speak(heard_text(turn), voice, wav)
    target = ROOT / turn["path"]
    data = encode(wav, target)
    seconds, words = duration_of(target), len(heard_text(turn).split())
    if not 0.8 <= seconds <= 30 or not 1.0 <= words / seconds <= 4.5:
        raise ValueError(f"{turn['id']}: {words} words in {seconds:.1f}s is not a spoken line — check the synthesis")
    return {"duration_seconds": round(seconds, 2), "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(), "script_sha256": line_sha(turn, voice)}


def gap_of(unit: dict) -> float:
    return MESSAGE_GAP_SECONDS if unit.get("genre") == "messages" else GAP_SECONDS


def render(unit: dict, tmp: pathlib.Path) -> dict:
    wavs = []
    for n, (text, voice) in enumerate(zip(unit["segments_fi"], unit.get("speakers") or [VOICE_A] * len(unit["segments_fi"]), strict=True), 1):
        target = tmp / f"segment-{n:02d}.wav"
        speak(text, voice, target)
        wavs.append(target)
    with wave.open(str(wavs[0]), "rb") as f:
        channels, width, rate = f.getnchannels(), f.getsampwidth(), f.getframerate()
    if channels != 1 or width != 2:
        raise ValueError("Unexpected Piper audio format")
    silence = b"\x00" * (round(rate * gap_of(unit)) * width)
    joined = tmp / "joined.wav"
    with wave.open(str(joined), "wb") as out:
        out.setnchannels(channels); out.setsampwidth(width); out.setframerate(rate)
        for i, p in enumerate(wavs):
            with wave.open(str(p), "rb") as f:
                if (f.getnchannels(), f.getsampwidth(), f.getframerate()) != (channels, width, rate):
                    raise ValueError("Inconsistent segment format")
                frames = f.readframes(f.getnframes())
            if len(frames) < rate * width // (2 if not unit.get("speakers") else 4):   # «Aivan.» in a conversation is short
                raise ValueError(f"{unit['id']}: segment {i + 1} is shorter than half a second — nothing was spoken?")
            out.writeframes(frames)
            if i < len(wavs) - 1:
                out.writeframes(silence)
    target = OUT / (unit["id"] + ".ogg")
    data = encode(joined, target)
    if len(data) < 30000:
        raise ValueError(f"{unit['id']}: bad Ogg payload")
    seconds = duration_of(target)
    words = sum(len(s.split()) for s in unit["segments_fi"])
    if not 45 <= seconds <= 180:
        raise ValueError(f"{unit['id']}: {seconds:.1f}s is outside the planned 45–180 s")
    if not 1.2 <= words / seconds <= 3.2:
        raise ValueError(f"{unit['id']}: {words} words in {seconds:.1f}s is not a speaking pace — check the synthesis")
    return {"duration_seconds": round(seconds, 2), "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(),
            "script_sha256": sha_of(unit)}


def segment_starts(path: pathlib.Path, segments: int) -> list[float]:
    log = run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af",
               f"silencedetect=noise=-50dB:d={GAP_SECONDS - 0.05:.2f}", "-f", "null", "-"]).stderr.decode()
    ends = [round(float(m), 2) for m in re.findall(r"silence_end: ([\d.]+)", log)]
    if len(ends) != segments - 1:
        raise ValueError(f"{path.name}: {len(ends)} joints found, {segments - 1} expected")
    return [0.0, *ends]


def recordings(docs: list[dict]) -> list[dict]:
    return [u for d in docs for u in d["listening"]]


def measure(docs: list[dict]) -> None:
    rows = {u["id"]: {"audio_sha256": u["sha256"], "script_sha256": u["script_sha256"],
                      "starts": segment_starts(ROOT / u["path"], len(u["segments_fi"]))} for u in recordings(docs)}
    STARTS.write_text(json.dumps({
        "schema": STARTS_SCHEMA,
        "method": "ends of the digital silences (0.6 s, 1.6 s between separate messages) that join the segments, read from the finished files; nobody listened",
        "recordings": rows}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def check_starts(units: list[dict]) -> list[str]:
    if not STARTS.is_file():
        return ["assets/audio/exam/b1/segment-starts.json is missing — run --measure"]
    stored = json.loads(STARTS.read_text(encoding="utf-8"))
    errors = [] if stored.get("schema") == STARTS_SCHEMA else ["segment-starts.json: unknown schema"]
    rows = stored.get("recordings", {})
    if set(rows) != {u["id"] for u in units}:
        errors.append("segment-starts.json: not the recordings of the banks — run --measure")
    for u in units:
        r = rows.get(u["id"])
        if not r:
            continue
        if (r["audio_sha256"], r["script_sha256"]) != (u.get("sha256"), u.get("script_sha256")):
            errors.append(f"{u['id']}: the segment starts belong to another recording — run --measure")
        s, least = r["starts"], 0.8 if u.get("speakers") else 2
        if len(s) != len(u["segments_fi"]) or s[0] != 0 or any(b - a < least for a, b in zip(s, s[1:])) or s[-1] >= u["duration_seconds"]:
            errors.append(f"{u['id']}: the segment starts are not one rising list inside the recording")
    return errors


def file_errors(row: dict, script: str) -> list[str]:
    p = ROOT / row["path"]
    if not p.is_file():
        return [f"{row['id']}: {row['path']} is missing"]
    data, errors = p.read_bytes(), []
    if hashlib.sha256(data).hexdigest() != row.get("sha256") or len(data) != row.get("bytes"):
        errors.append(f"{row['id']}: file does not match the bank's sha256/bytes")
    if row.get("script_sha256") != script:
        errors.append(f"{row['id']}: the script changed after the recording was made — render it again")
    if not isinstance(row.get("duration_seconds"), (int, float)) or row["duration_seconds"] <= 0:
        errors.append(f"{row['id']}: no measured length")
    return errors


def check(docs: list[dict]) -> list[str]:
    units, lines = recordings(docs), [x for d in docs for x in partner_lines(d)]
    errors = check_starts(units)
    for u in units:
        errors += file_errors(u, sha_of(u))
    for t, voice in lines:
        errors += file_errors(t, line_sha(t, voice))
    for folder, named in ((OUT, {pathlib.Path(u["path"]).name for u in units}), (LINES, {pathlib.Path(t["path"]).name for t, _ in lines})):
        on_disk = {p.name for p in folder.glob("*.ogg")} if folder.is_dir() else set()
        errors += [f"{folder.relative_to(ROOT)}/{n}: nothing in the banks uses it" for n in sorted(on_disk - named)]
    lib = {e["path"]: e for e in json.loads(LIBRARY.read_text(encoding="utf-8"))["entries"]}
    for row in [*units, *(t for t, _ in lines)]:
        e = lib.get(row["path"])
        if not e:
            errors.append(f"{row['id']}: no assets/audio/library.json entry")
        elif e.get("synthetic") is not True or e.get("actual_human") is not False:
            errors.append(f"{row['id']}: library entry must say synthetic, not human")
    return errors


def entry(row: dict, kind: str, source: pathlib.Path) -> dict:
    return {"id": row["id"], "kind": kind, "path": row["path"], "synthetic": True, "actual_human": False,
            "license": "original_project_speech", "author": "Hospodar YKI / Piper Harri (low)",
            "source_page": "https://github.com/MykolaDotsenko/hospodar-yki", "duration_seconds": row["duration_seconds"],
            "level": "B1", "topic": "exam_practice", "transcript_ref": None, "lesson_ref": str(source.relative_to(ROOT)),
            "qa": "machine_checked_not_checked_by_ear"}


def fresh(row: dict, script: str) -> bool:
    p = ROOT / row["path"]
    return p.is_file() and row.get("script_sha256") == script and hashlib.sha256(p.read_bytes()).hexdigest() == row.get("sha256")


def main(argv: list[str]) -> int:
    files = banks()
    docs = [json.loads(p.read_text(encoding="utf-8")) for p in files]
    units, lines = recordings(docs), [x for d in docs for x in partner_lines(d)]
    if "--check" in argv:
        errors = check(docs)
        for e in errors:
            print("FAIL:", e)
        if not errors:
            total = sum(u["duration_seconds"] for u in units)
            print(f"PASS: {len(units)} synthetic exam-practice recordings and {len(lines)} partner lines match the banks ({total:.0f} s in all; not checked by ear)")
        return 1 if errors else 0
    if "--measure" in argv:
        measure(docs)
        print(f"measured the segment starts of {len(units)} recordings")
        return 0
    if not VOICE.is_file() or hashlib.sha256(VOICE.read_bytes()).hexdigest() != MODEL_SHA:
        raise SystemExit(f"Piper voice not found or SHA mismatch: {VOICE}")
    rendered = 0
    for path, doc in zip(files, docs):
        before = rendered
        for u in doc["listening"]:
            if fresh(u, sha_of(u)):
                continue
            with tempfile.TemporaryDirectory() as t:
                u.update(render(u, pathlib.Path(t)))
            rendered += 1
            print(f"rendered {u['id']}: {u['duration_seconds']} s, {u['bytes']} bytes", flush=True)
        for turn, voice in partner_lines(doc):
            if fresh(turn, line_sha(turn, voice)):
                continue
            with tempfile.TemporaryDirectory() as t:
                turn.update(render_line(turn, voice, pathlib.Path(t)))
            rendered += 1
        if rendered > before:
            path.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    lib = json.loads(LIBRARY.read_text(encoding="utf-8"))
    lib["entries"] = [e for e in lib["entries"] if e.get("kind") not in (KIND, LINE_KIND)]
    for path, doc in zip(files, docs):
        lib["entries"] += [entry(u, KIND, path) for u in doc["listening"]] + [entry(t, LINE_KIND, path) for t, _ in partner_lines(doc)]
    lib["counts"][KIND], lib["counts"][LINE_KIND] = len(units), len(lines)
    lib["counts"]["total_files"] = len(lib["entries"])
    LIBRARY.write_text(json.dumps(lib, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    measure(docs)
    print(f"done: {rendered} rendered, {len(units)} recordings and {len(lines)} partner lines in the banks, {len(lib['entries'])} audio files in the library")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
