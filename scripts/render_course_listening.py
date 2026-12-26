#!/usr/bin/env python3
"""Record the long listening lessons of the course, and the withheld ones of the delayed checks, with one synthetic voice.

Two banks, both LEARN and never EXAM: learning/exercises/b1/audio-long/course-lessons-v1.json (files in assets/audio/long/b1/)
and learning/exercises/b1/held-out/listening-checks-v1.json, which only the checks after 7, 14 and 30 days may load (files in
assets/audio/held-out/, apart from everything a lesson screen looks through). Each sentence is synthesized on its own and
joined with short silences; the speed is never changed. Written per lesson: an OGG/Vorbis file, WebVTT subtitles (one cue
per stored segment, timed from the samples themselves) and the plain transcript. The measured fields (length, size, SHA-256, paths) are stored in the lesson, because the app reads a
lesson from one place; the file is listed in assets/audio/library.json.

A lesson carries an editor check bound to its whole content, the measured fields included: proofread the text first,
record it, then register the check. A changed text needs a new recording and a new check (--check fails until then).

The voice is Piper fi-harri-low from the Piper release v0.0.2 (trained on a CC0 single-speaker dataset). It is one
synthetic voice and is named so on screen; nobody has checked these recordings by ear. It is not multi-talker audio.

    python3 scripts/render_course_listening.py            # record what is missing or whose text changed
    python3 scripts/render_course_listening.py --check    # verify files against the lessons, record nothing

Environment: HOSPODAR_PIPER_VOICE (path to fi-harri-low.onnx), HOSPODAR_PIPER_BIN (default "piper").
"""
from __future__ import annotations

import hashlib
import json
import pathlib
import re
import sys
import tempfile
import wave

from render_library_audio import LIBRARY, MODEL_SHA, NOT_SPEAKABLE, PIPER, ROOT, VOICE, duration_of, run

# (bank, folder of its files, kind in library.json, the library's key for the bank)
BANKS = (
    ("learning/exercises/b1/audio-long/course-lessons-v1.json", "assets/audio/long/b1", "tts_course_listening", "course_listening_manifest"),
    ("learning/exercises/b1/held-out/listening-checks-v1.json", "assets/audio/held-out", "tts_delayed_check", "delayed_check_manifest"),
    ("learning/exercises/b1/diagnostics/start-step-v1.json", "assets/audio/start", "tts_start_step", "start_step_manifest"),
)
SEGMENT_GAP, SENTENCE_GAP = 0.8, 0.45
SHORT_LEVELS = {"A2.1", "A2.2"}      # beginners' lessons and the start step are short on purpose; every other lesson lasts a minute or more
MEASURED = ("path", "subtitles_path", "transcript_path", "duration_seconds", "bytes", "sha256", "text_sha256")


def transcript(lesson: dict) -> str:
    return "\n\n".join(lesson["segments_fi"]) + "\n"


def sentences(segment: str) -> list[str]:
    return [s.strip() for s in re.split(r"(?<=[.!?])\s+", segment) if s.strip()]


def stamp(seconds: float) -> str:
    ms = round(seconds * 1000)
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d}.{ms % 1000:03d}"


def subtitles(lesson: dict, times: list[tuple[float, float]]) -> str:
    head = "WEBVTT\n\nNOTE One cue per script segment; timing from concatenated WAV samples. Synthetic Piper speech.\n"
    return head + "".join(f"\n{i}\n{stamp(a)} --> {stamp(b)}\n{text}\n" for i, ((a, b), text) in enumerate(zip(times, lesson["segments_fi"]), 1))


def text_sha(lesson: dict) -> str:
    return hashlib.sha256(transcript(lesson).encode("utf-8")).hexdigest()


def render(lesson: dict, out_dir: str, tmp: pathlib.Path) -> dict:
    fmt = None
    frames_all = bytearray()
    times = []
    n = 0
    for s_index, segment in enumerate(lesson["segments_fi"]):
        if NOT_SPEAKABLE.search(segment):
            raise ValueError(f"{lesson['id']}: segment {s_index + 1} has a digit or a symbol — write it out as it is said")
        parts = sentences(segment)
        begin = None
        for i, sentence in enumerate(parts):
            n += 1
            target = tmp / f"s-{n:03d}.wav"
            run([PIPER, "--model", str(VOICE), "--output_file", str(target)], input=(sentence + "\n").encode("utf-8"), timeout=180)
            with wave.open(str(target), "rb") as f:
                this = (f.getnchannels(), f.getsampwidth(), f.getframerate())
                frames = f.readframes(f.getnframes())
            fmt = fmt or this
            if this != fmt or fmt[0] != 1 or fmt[1] != 2:
                raise ValueError("Unexpected or inconsistent Piper audio format")
            if len(frames) < fmt[2] * fmt[1] * 0.3:
                raise ValueError(f"{lesson['id']}: «{sentence}» is shorter than 0.3 s — nothing was spoken?")
            second = fmt[2] * fmt[1]
            if begin is None:
                begin = len(frames_all) / second
            frames_all += frames
            if i < len(parts) - 1:
                frames_all += b"\x00" * (round(fmt[2] * SENTENCE_GAP) * fmt[1])
        times.append((begin, len(frames_all) / second))
        if s_index < len(lesson["segments_fi"]) - 1:
            frames_all += b"\x00" * (round(fmt[2] * SEGMENT_GAP) * fmt[1])
    joined = tmp / "joined.wav"
    with wave.open(str(joined), "wb") as out:
        out.setnchannels(fmt[0]); out.setsampwidth(fmt[1]); out.setframerate(fmt[2]); out.writeframes(bytes(frames_all))
    base = f"{out_dir}/{lesson['id']}"
    target = ROOT / f"{base}.ogg"
    run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(joined), "-vn", "-map_metadata", "-1",
         "-fflags", "+bitexact", "-flags:a", "+bitexact", "-c:a", "libvorbis", "-q:a", "4", "-serial_offset", "1", str(target)], timeout=300)
    data = target.read_bytes()
    seconds = duration_of(target)
    words = len(transcript(lesson).split())
    shortest = 15 if lesson["level_target"] in SHORT_LEVELS or lesson["id"].startswith("start-") else 60
    if not data.startswith(b"OggS") or not shortest <= seconds <= 300 or not 1.0 <= words / seconds <= 3.2:
        raise ValueError(f"{lesson['id']}: {words} words in {seconds:.1f} s — check the synthesis")
    (ROOT / f"{base}.vtt").write_text(subtitles(lesson, times), encoding="utf-8")
    (ROOT / f"{base}.txt").write_text(transcript(lesson), encoding="utf-8")
    return {"path": f"{base}.ogg", "subtitles_path": f"{base}.vtt", "transcript_path": f"{base}.txt", "duration_seconds": round(seconds, 2),
            "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(), "text_sha256": text_sha(lesson)}


def problems(lesson: dict) -> list[str]:
    me = lesson["id"]
    if any(k not in lesson for k in MEASURED):
        return [f"{me}: not recorded yet"]
    errors = []
    if lesson["text_sha256"] != text_sha(lesson):
        errors.append(f"{me}: the text changed after the recording was made — record it again")
    for key in ("path", "subtitles_path", "transcript_path"):
        if not (ROOT / lesson[key]).is_file():
            return errors + [f"{me}: {lesson[key]} is missing"]
    data = (ROOT / lesson["path"]).read_bytes()
    if hashlib.sha256(data).hexdigest() != lesson["sha256"] or len(data) != lesson["bytes"] or not data.startswith(b"OggS"):
        errors.append(f"{me}: the recording is not the one that was measured")
    if (ROOT / lesson["transcript_path"]).read_text(encoding="utf-8") != transcript(lesson):
        errors.append(f"{me}: the transcript file is not the lesson's text")
    cues = re.findall(r"^(\d\d):(\d\d):(\d\d\.\d{3}) --> (\d\d):(\d\d):(\d\d\.\d{3})\n(.+)$", (ROOT / lesson["subtitles_path"]).read_text(encoding="utf-8"), re.M)
    if [c[6] for c in cues] != lesson["segments_fi"]:
        errors.append(f"{me}: the subtitles are not the lesson's segments")
    at = [t for c in cues for t in (int(c[0]) * 3600 + int(c[1]) * 60 + float(c[2]), int(c[3]) * 3600 + int(c[4]) * 60 + float(c[5]))]
    if at != sorted(at) or (at and at[-1] > lesson["duration_seconds"] + 0.1):
        errors.append(f"{me}: the subtitle times do not rise or run past the end")
    return errors


def lessons_of(bank: str) -> dict:
    return json.loads((ROOT / bank).read_text(encoding="utf-8"))


def check() -> list[str]:
    errors = []
    lib = {e["path"]: e for e in json.loads(LIBRARY.read_text(encoding="utf-8"))["entries"]}
    for bank, _, kind, _ in BANKS:
        for l in lessons_of(bank)["lessons"]:
            errors += problems(l)
            e = lib.get(l.get("path", ""))
            if not e or e.get("synthetic") is not True or e.get("actual_human") is not False or e.get("kind") != kind:
                errors.append(f"{l['id']}: assets/audio/library.json must list it as synthetic, not human")
            if l.get("narrators_type") != "single_finnish_tts":
                errors.append(f"{l['id']}: must say that the voice is synthetic")
    return errors


def main(argv: list[str]) -> int:
    if "--check" in argv:
        errors = check()
        for e in errors:
            print("FAIL:", e)
        if not errors:
            rows = [l for bank, *_ in BANKS for l in lessons_of(bank)["lessons"]]
            print(f"PASS: {len(rows)} synthetic course and check recordings match their lessons "
                  f"({sum(r['duration_seconds'] for r in rows) / 60:.1f} min; one voice, not checked by ear)")
        return 1 if errors else 0
    if not VOICE.is_file() or hashlib.sha256(VOICE.read_bytes()).hexdigest() != MODEL_SHA:
        raise SystemExit(f"Piper voice not found or SHA mismatch: {VOICE}")
    lib = json.loads(LIBRARY.read_text(encoding="utf-8"))
    for bank, out_dir, kind, key in BANKS:
        doc = lessons_of(bank)
        (ROOT / out_dir).mkdir(parents=True, exist_ok=True)
        for lesson in doc["lessons"]:
            if problems(lesson):
                with tempfile.TemporaryDirectory() as t:
                    lesson.update(render(lesson, out_dir, pathlib.Path(t)))
                print(f"recorded {lesson['id']}: {lesson['duration_seconds']} s, {lesson['bytes']} bytes", flush=True)
        (ROOT / bank).write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        lib["entries"] = [e for e in lib["entries"] if e.get("kind") != kind]
        for l in doc["lessons"]:
            lib["entries"].append({
                "id": l["id"], "kind": kind, "path": l["path"], "synthetic": True, "actual_human": False,
                "license": "original_project_speech", "author": "Hospodar YKI / Piper Harri (low)",
                "source_page": "https://github.com/MykolaDotsenko/hospodar-yki", "duration_seconds": l["duration_seconds"],
                "level": l["level_target"], "topic": l.get("topic", "starting_step"), "transcript_ref": l["transcript_path"], "subtitles_ref": l["subtitles_path"],
                "lesson_ref": bank, "qa": "machine_checked_not_checked_by_ear"})
        lib["counts"][kind] = len(doc["lessons"])
        lib[key] = bank
    lib["counts"]["total_files"] = len(lib["entries"])
    LIBRARY.write_text(json.dumps(lib, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
