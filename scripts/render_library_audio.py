#!/usr/bin/env python3
"""Read the texts of the graded reading library aloud with one synthetic voice (LEARN, never EXAM).

For every text of learning/exercises/b1/reading-library/graded-reading-v1.json the title and each sentence are
synthesized on their own and joined with short silences; the speed is never changed. The result is one OGG/Vorbis file
per text in assets/audio/reading-library/, described in assets/audio/reading-library/manifest.json (length, size,
SHA-256, the hash of the printed text it was made from and the hash of what was actually said) and listed in
assets/audio/library.json.

The printed text of the library is never changed (it carries an editor check). Digits, dates, clock times and
abbreviations are read as written out in assets/audio/reading-library/spoken-forms.json.

The voice is Piper fi-harri-low from the Piper release v0.0.2 (trained on a CC0 single-speaker dataset). It is one
synthetic voice and is named so everywhere; nobody has checked these recordings by ear. It is not multi-talker audio.

    python3 scripts/render_library_audio.py            # render what is missing or whose text / spoken form changed
    python3 scripts/render_library_audio.py --check    # verify files against the manifest and the texts, render nothing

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
TEXTS = "learning/exercises/b1/reading-library/graded-reading-v1.json"
OUT_DIR = "assets/audio/reading-library"
OUT = ROOT / OUT_DIR
MANIFEST = OUT / "manifest.json"
SPOKEN = OUT / "spoken-forms.json"
LIBRARY = ROOT / "assets/audio/library.json"
VOICE = pathlib.Path(os.environ.get("HOSPODAR_PIPER_VOICE", "/tmp/hospodar-yki-piper/fi-harri-low.onnx"))
PIPER = os.environ.get("HOSPODAR_PIPER_BIN", "piper")
MODEL_SHA = "208847719a1906e2af69dfabc3be4f192536beb1394e253e294690a8ea239853"
KIND = "tts_reading_library"
TITLE_GAP, PARAGRAPH_GAP, SENTENCE_GAP = 1.0, 0.8, 0.45
NOT_SPEAKABLE = re.compile(r"[\d@€%&/]")


def run(args, **kw):
    return subprocess.run(args, capture_output=True, check=True, **kw)


def sha(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def text_sha(item: dict) -> str:
    return sha(item["title_fi"] + "\n" + item["text_fi"])


def spoken_segments(item: dict, forms: dict) -> list[tuple[str, float]]:
    """(what is said, silence after it) — the title, then every sentence of the text."""
    own = forms.get(item["id"], {})
    parts = {}
    for part, key in (("title", "title_fi"), ("text", "text_fi")):
        value = item[key]
        for printed, said in own.get(part, []):
            if value.count(printed) != 1:
                raise ValueError(f"{item['id']}: «{printed}» must occur exactly once in the {part} (found {value.count(printed)})")
            value = value.replace(printed, said)
        bad = NOT_SPEAKABLE.findall(value)
        if bad:
            raise ValueError(f"{item['id']}: the {part} still has {sorted(set(bad))} — add a spoken form")
        parts[part] = value
    unknown = set(own) - {"title", "text"}
    if unknown:
        raise ValueError(f"{item['id']}: unknown spoken-form parts {sorted(unknown)}")
    segments = [(parts["title"].strip(), TITLE_GAP)]
    paragraphs = [p.strip() for p in parts["text"].split("\n") if p.strip()]
    for p_index, paragraph in enumerate(paragraphs):
        sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", paragraph) if s.strip()]
        for s_index, sentence in enumerate(sentences):
            last_of_paragraph = s_index == len(sentences) - 1
            last = last_of_paragraph and p_index == len(paragraphs) - 1
            segments.append((sentence, 0.0 if last else PARAGRAPH_GAP if last_of_paragraph else SENTENCE_GAP))
    return segments


def spoken_sha(segments: list[tuple[str, float]]) -> str:
    return sha("\n".join(f"{text}|{gap}" for text, gap in segments))


def duration_of(path: pathlib.Path) -> float:
    out = run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(path)])
    return float(out.stdout.decode().strip())


def render(item: dict, segments: list[tuple[str, float]], tmp: pathlib.Path) -> dict:
    joined = tmp / "joined.wav"
    out = None
    fmt = None
    for n, (text, gap) in enumerate(segments, 1):
        target = tmp / f"segment-{n:02d}.wav"
        run([PIPER, "--model", str(VOICE), "--output_file", str(target)], input=(text + "\n").encode("utf-8"), timeout=180)
        with wave.open(str(target), "rb") as f:
            this = (f.getnchannels(), f.getsampwidth(), f.getframerate())
            frames = f.readframes(f.getnframes())
        if fmt is None:
            fmt = this
            if fmt[0] != 1 or fmt[1] != 2:
                raise ValueError("Unexpected Piper audio format")
            out = wave.open(str(joined), "wb")
            out.setnchannels(fmt[0]); out.setsampwidth(fmt[1]); out.setframerate(fmt[2])
        elif this != fmt:
            raise ValueError("Inconsistent segment format")
        if len(frames) < fmt[2] * fmt[1] * 0.3:
            raise ValueError(f"{item['id']}: segment {n} is shorter than 0.3 s — nothing was spoken?")
        out.writeframes(frames)
        out.writeframes(b"\x00" * (round(fmt[2] * gap) * fmt[1]))
    out.close()
    target = OUT / (item["id"] + ".ogg")
    target.parent.mkdir(parents=True, exist_ok=True)
    # Deterministic container fields, so the same text gives the same bytes on the same toolchain.
    run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(joined), "-vn", "-map_metadata", "-1",
         "-fflags", "+bitexact", "-flags:a", "+bitexact", "-c:a", "libvorbis", "-q:a", "4", "-serial_offset", "1", str(target)], timeout=300)
    data = target.read_bytes()
    if not data.startswith(b"OggS") or len(data) < 30000:
        raise ValueError(f"{item['id']}: bad Ogg payload")
    seconds = duration_of(target)
    words = sum(len(text.split()) for text, _ in segments)
    if not 20 <= seconds <= 420:
        raise ValueError(f"{item['id']}: {seconds:.1f}s is outside 20–420 s")
    if not 1.0 <= words / seconds <= 3.2:
        raise ValueError(f"{item['id']}: {words} words in {seconds:.1f}s is not a speaking pace — check the synthesis")
    return {"id": item["id"], "level": item["level"], "path": f"{OUT_DIR}/{item['id']}.ogg",
            "duration_seconds": round(seconds, 2), "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(),
            "text_sha256": text_sha(item), "spoken_sha256": spoken_sha(segments), "sentences": len(segments) - 1}


def load_inputs():
    items = json.loads((ROOT / TEXTS).read_text(encoding="utf-8"))["items"]
    forms = json.loads(SPOKEN.read_text(encoding="utf-8"))["items"]
    known = {i["id"] for i in items}
    stray = set(forms) - known
    if stray:
        raise ValueError(f"spoken-forms.json names texts the library does not have: {sorted(stray)}")
    return items, forms


def check() -> list[str]:
    errors = []
    try:
        items, forms = load_inputs()
    except ValueError as e:
        return [str(e)]
    if not MANIFEST.is_file():
        return [f"{OUT_DIR}/manifest.json is missing"]
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    if manifest.get("synthetic") is not True or manifest.get("speakers") != 1 or manifest.get("checked_by_ear") is not False:
        errors.append("manifest must say: synthetic, one speaker, not checked by ear")
    rows = {r["id"]: r for r in manifest["items"]}
    for item in items:
        r = rows.get(item["id"])
        if not r:
            errors.append(f"{item['id']}: no recording in the manifest"); continue
        try:
            segments = spoken_segments(item, forms)
        except ValueError as e:
            errors.append(str(e)); continue
        if r.get("text_sha256") != text_sha(item):
            errors.append(f"{item['id']}: the printed text changed after the recording was made — render it again")
        if r.get("spoken_sha256") != spoken_sha(segments):
            errors.append(f"{item['id']}: the spoken form changed after the recording was made — render it again")
        p = ROOT / r["path"]
        if not p.is_file():
            errors.append(f"{item['id']}: {r['path']} is missing"); continue
        data = p.read_bytes()
        if hashlib.sha256(data).hexdigest() != r.get("sha256") or len(data) != r.get("bytes") or not data.startswith(b"OggS"):
            errors.append(f"{item['id']}: file does not match the manifest's sha256/bytes")
        if not isinstance(r.get("duration_seconds"), (int, float)) or r["duration_seconds"] <= 0:
            errors.append(f"{item['id']}: no measured length")
        if r.get("level") != item["level"]:
            errors.append(f"{item['id']}: level differs from the text")
    errors += [f"manifest names a text the library does not have: {i}" for i in sorted(set(rows) - {i["id"] for i in items})]
    on_disk = {p.name for p in OUT.glob("*.ogg")}
    named = {pathlib.Path(r["path"]).name for r in manifest["items"]}
    errors += [f"{OUT_DIR}/{n}: no text of the library uses it" for n in sorted(on_disk - named)]
    lib = {e["path"]: e for e in json.loads(LIBRARY.read_text(encoding="utf-8"))["entries"]}
    for r in manifest["items"]:
        e = lib.get(r["path"])
        if not e:
            errors.append(f"{r['id']}: no assets/audio/library.json entry")
        elif e.get("synthetic") is not True or e.get("actual_human") is not False or e.get("kind") != KIND:
            errors.append(f"{r['id']}: library entry must say synthetic, not human")
    return errors


def main(argv: list[str]) -> int:
    if "--check" in argv:
        errors = check()
        for e in errors:
            print("FAIL:", e)
        if not errors:
            rows = json.loads(MANIFEST.read_text(encoding="utf-8"))["items"]
            total = sum(r["duration_seconds"] for r in rows)
            size = sum(r["bytes"] for r in rows)
            print(f"PASS: {len(rows)} synthetic read-aloud recordings match the library texts "
                  f"({total / 60:.0f} min, {size / 1e6:.1f} MB; one voice, not checked by ear)")
        return 1 if errors else 0
    if not VOICE.is_file() or hashlib.sha256(VOICE.read_bytes()).hexdigest() != MODEL_SHA:
        raise SystemExit(f"Piper voice not found or SHA mismatch: {VOICE}")
    items, forms = load_inputs()
    old = {r["id"]: r for r in json.loads(MANIFEST.read_text(encoding="utf-8"))["items"]} if MANIFEST.is_file() else {}
    rows, rendered = [], 0
    for item in items:
        segments = spoken_segments(item, forms)
        r = old.get(item["id"])
        target = OUT / (item["id"] + ".ogg")
        fresh = r and target.is_file() and r.get("text_sha256") == text_sha(item) and r.get("spoken_sha256") == spoken_sha(segments) \
            and hashlib.sha256(target.read_bytes()).hexdigest() == r.get("sha256")
        if not fresh:
            with tempfile.TemporaryDirectory() as t:
                r = render(item, segments, pathlib.Path(t))
            rendered += 1
            print(f"rendered {item['id']}: {r['duration_seconds']} s, {r['bytes']} bytes", flush=True)
        rows.append(r)
    for stale in {p.name for p in OUT.glob("*.ogg")} - {pathlib.Path(r["path"]).name for r in rows}:
        (OUT / stale).unlink()
    manifest = {
        "schema_version": "1.0.0",
        "purpose": "Read-aloud recordings of the graded reading library for LEARN (listen first, or listen while reading). Not an exam recording.",
        "texts": TEXTS,
        "spoken_forms": f"{OUT_DIR}/spoken-forms.json",
        "synthetic": True,
        "speakers": 1,
        "checked_by_ear": False,
        "voice": {"name": "Piper fi-harri-low", "model_sha256": MODEL_SHA, "sample_rate_hz": 16000,
                  "source": "https://github.com/rhasspy/piper/releases/tag/v0.0.2", "dataset_licence": "CC0-1.0"},
        "limits": "One synthetic voice at one pace: this is not multi-talker audio and does not replace recordings of several Finnish speakers. "
                  "Nobody has listened to these files; a mispronounced word is possible.",
        "total_seconds": round(sum(r["duration_seconds"] for r in rows), 2),
        "total_bytes": sum(r["bytes"] for r in rows),
        "items": rows,
    }
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    lib = json.loads(LIBRARY.read_text(encoding="utf-8"))
    lib["entries"] = [e for e in lib["entries"] if e.get("kind") != KIND]
    for r in rows:
        lib["entries"].append({
            "id": r["id"] + "-read-aloud", "kind": KIND, "path": r["path"], "synthetic": True, "actual_human": False,
            "license": "original_project_speech", "author": "Hospodar YKI / Piper Harri (low)",
            "source_page": "https://github.com/MykolaDotsenko/hospodar-yki", "duration_seconds": r["duration_seconds"],
            "level": r["level"], "topic": "graded_reading", "transcript_ref": TEXTS, "lesson_ref": TEXTS,
            "qa": "machine_checked_not_checked_by_ear"})
    lib["counts"][KIND] = len(rows)
    lib["counts"]["total_files"] = len(lib["entries"])
    lib["reading_library_manifest"] = f"{OUT_DIR}/manifest.json"
    LIBRARY.write_text(json.dumps(lib, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"done: {rendered} rendered, {len(rows)} recordings, {manifest['total_seconds'] / 60:.1f} min, "
          f"{manifest['total_bytes'] / 1e6:.1f} MB, {len(lib['entries'])} audio files in the library")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
