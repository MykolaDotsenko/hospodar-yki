#!/usr/bin/env python3
"""Voice the partner's lines of the LEARN dialogues with one synthetic voice (never EXAM).

Every speaker-B line of learning/exercises/b1/contextual/dialogues-v1.json and every clarification request of
negotiation-moves-v1.json becomes one short OGG/Vorbis file in assets/audio/dialogues/, described in
assets/audio/dialogues/manifest.json (length, size, SHA-256, the hash of the printed line and of what was said) and
listed in assets/audio/library.json. The learner's own lines (speaker A) are never voiced: they are the learner's to say.

Printed lines are never changed here. Digits and clock times are read as written out in
assets/audio/dialogues/spoken-forms.json.

The voice is Piper fi-harri-low (one synthetic male voice, CC0 dataset); nobody has checked these recordings by ear.
One voice plays every partner: this is not a recording of several speakers.

    python3 scripts/render_dialogue_audio.py            # render what is missing or whose line / spoken form changed
    python3 scripts/render_dialogue_audio.py --check    # verify files against the manifest and the lines, render nothing
"""
from __future__ import annotations

import hashlib
import json
import pathlib
import sys
import tempfile

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from render_library_audio import LIBRARY, MODEL_SHA, NOT_SPEAKABLE, PIPER, ROOT, VOICE, duration_of, run, sha  # noqa: E402

DIALOGUES = "learning/exercises/b1/contextual/dialogues-v1.json"
MOVES = "learning/exercises/b1/contextual/negotiation-moves-v1.json"
OUT_DIR = "assets/audio/dialogues"
OUT = ROOT / OUT_DIR
MANIFEST = OUT / "manifest.json"
SPOKEN = OUT / "spoken-forms.json"
KIND = "tts_dialogue_partner"
LEARNER = "A"


def lines() -> list[dict]:
    """Every partner line: key, file name and printed text."""
    out = []
    for d in json.loads((ROOT / DIALOGUES).read_text(encoding="utf-8"))["items"]:
        for n, t in enumerate(d["turns"]):
            if t["speaker"] != LEARNER:
                out.append({"key": f"{d['id']}:{n}", "file": f"{d['id']}-t{n:02d}.ogg", "text_fi": t["text_fi"]})
        fork = d.get("fork")                     # the continuation after the learner's other decision
        for n, t in enumerate(fork["other"]["turns"] if fork else [], start=fork["turn"] if fork else 0):
            if t["speaker"] != LEARNER:
                out.append({"key": f"{d['id']}:other:{n}", "file": f"{d['id']}-other-t{n:02d}.ogg", "text_fi": t["text_fi"]})
    for n, text in enumerate(json.loads((ROOT / MOVES).read_text(encoding="utf-8"))["clarification_requests_fi"]):
        out.append({"key": f"clarify:{n}", "file": f"clarify-{n + 1}.ogg", "text_fi": text})
    return out


def spoken(line: dict, forms: dict) -> str:
    value = line["text_fi"]
    for printed, said in forms.get(line["key"], []):
        if value.count(printed) != 1:
            raise ValueError(f"{line['key']}: «{printed}» must occur exactly once in the line (found {value.count(printed)})")
        value = value.replace(printed, said)
    bad = NOT_SPEAKABLE.findall(value)
    if bad:
        raise ValueError(f"{line['key']}: the line still has {sorted(set(bad))} — add a spoken form")
    return value


def load_inputs():
    all_lines = lines()
    forms = json.loads(SPOKEN.read_text(encoding="utf-8"))["items"]
    stray = set(forms) - {l["key"] for l in all_lines}
    if stray:
        raise ValueError(f"spoken-forms.json names lines that do not exist: {sorted(stray)}")
    return all_lines, forms


def render(line: dict, said: str, tmp: pathlib.Path) -> dict:
    wav = tmp / "line.wav"
    run([PIPER, "--model", str(VOICE), "--output_file", str(wav)], input=(said + "\n").encode("utf-8"), timeout=180)
    target = OUT / line["file"]
    target.parent.mkdir(parents=True, exist_ok=True)
    run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(wav), "-vn", "-map_metadata", "-1",
         "-fflags", "+bitexact", "-flags:a", "+bitexact", "-c:a", "libvorbis", "-q:a", "4", "-serial_offset", "1", str(target)], timeout=180)
    data = target.read_bytes()
    if not data.startswith(b"OggS") or len(data) < 6000:
        raise ValueError(f"{line['key']}: bad Ogg payload")
    seconds = duration_of(target)
    words = len(said.split())
    if not 0.8 <= seconds <= 20:
        raise ValueError(f"{line['key']}: {seconds:.1f}s is outside 0.8–20 s")
    if not 1.0 <= words / seconds <= 4.0:
        raise ValueError(f"{line['key']}: {words} words in {seconds:.1f}s is not a speaking pace — check the synthesis")
    return {"key": line["key"], "path": f"{OUT_DIR}/{line['file']}", "duration_seconds": round(seconds, 2), "bytes": len(data),
            "sha256": hashlib.sha256(data).hexdigest(), "text_sha256": sha(line["text_fi"]), "spoken_sha256": sha(said)}


def check() -> list[str]:
    try:
        all_lines, forms = load_inputs()
    except ValueError as e:
        return [str(e)]
    if not MANIFEST.is_file():
        return [f"{OUT_DIR}/manifest.json is missing"]
    errors = []
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    if manifest.get("synthetic") is not True or manifest.get("speakers") != 1 or manifest.get("checked_by_ear") is not False:
        errors.append("manifest must say: synthetic, one speaker, not checked by ear")
    rows = {r["key"]: r for r in manifest["items"]}
    for line in all_lines:
        r = rows.get(line["key"])
        if not r:
            errors.append(f"{line['key']}: no recording in the manifest"); continue
        try:
            said = spoken(line, forms)
        except ValueError as e:
            errors.append(str(e)); continue
        if r.get("text_sha256") != sha(line["text_fi"]):
            errors.append(f"{line['key']}: the printed line changed after the recording was made — render it again")
        if r.get("spoken_sha256") != sha(said):
            errors.append(f"{line['key']}: the spoken form changed after the recording was made — render it again")
        p = ROOT / r["path"]
        if not p.is_file():
            errors.append(f"{line['key']}: {r['path']} is missing"); continue
        data = p.read_bytes()
        if hashlib.sha256(data).hexdigest() != r.get("sha256") or len(data) != r.get("bytes") or not data.startswith(b"OggS"):
            errors.append(f"{line['key']}: file does not match the manifest's sha256/bytes")
    errors += [f"manifest names a line that does not exist: {k}" for k in sorted(set(rows) - {l["key"] for l in all_lines})]
    on_disk = {p.name for p in OUT.glob("*.ogg")}
    named = {pathlib.Path(r["path"]).name for r in manifest["items"]}
    errors += [f"{OUT_DIR}/{n}: no dialogue line uses it" for n in sorted(on_disk - named)]
    lib = {e["path"]: e for e in json.loads(LIBRARY.read_text(encoding="utf-8"))["entries"]}
    for r in manifest["items"]:
        e = lib.get(r["path"])
        if not e:
            errors.append(f"{r['key']}: no assets/audio/library.json entry")
        elif e.get("synthetic") is not True or e.get("actual_human") is not False or e.get("kind") != KIND:
            errors.append(f"{r['key']}: library entry must say synthetic, not human")
    return errors


def main(argv: list[str]) -> int:
    if "--check" in argv:
        errors = check()
        for e in errors:
            print("FAIL:", e)
        if not errors:
            rows = json.loads(MANIFEST.read_text(encoding="utf-8"))["items"]
            print(f"PASS: {len(rows)} synthetic partner lines match the dialogues "
                  f"({sum(r['duration_seconds'] for r in rows):.0f} s, {sum(r['bytes'] for r in rows) / 1e6:.1f} MB; one voice, not checked by ear)")
        return 1 if errors else 0
    if not VOICE.is_file() or hashlib.sha256(VOICE.read_bytes()).hexdigest() != MODEL_SHA:
        raise SystemExit(f"Piper voice not found or SHA mismatch: {VOICE}")
    all_lines, forms = load_inputs()
    old = {r["key"]: r for r in json.loads(MANIFEST.read_text(encoding="utf-8"))["items"]} if MANIFEST.is_file() else {}
    rows, rendered = [], 0
    for line in all_lines:
        said = spoken(line, forms)
        r = old.get(line["key"])
        target = OUT / line["file"]
        fresh = r and target.is_file() and r.get("text_sha256") == sha(line["text_fi"]) and r.get("spoken_sha256") == sha(said) \
            and hashlib.sha256(target.read_bytes()).hexdigest() == r.get("sha256")
        if not fresh:
            with tempfile.TemporaryDirectory() as t:
                r = render(line, said, pathlib.Path(t))
            rendered += 1
        rows.append(r)
    for stale in {p.name for p in OUT.glob("*.ogg")} - {pathlib.Path(r["path"]).name for r in rows}:
        (OUT / stale).unlink()
    manifest = {
        "schema_version": "1.0.0",
        "purpose": "The partner's lines of the LEARN dialogues, read aloud, so the learner can hear a line and answer it before seeing its text. Not an exam recording.",
        "dialogues": DIALOGUES, "moves": MOVES, "spoken_forms": f"{OUT_DIR}/spoken-forms.json",
        "synthetic": True, "speakers": 1, "checked_by_ear": False,
        "voice": {"name": "Piper fi-harri-low", "model_sha256": MODEL_SHA, "sample_rate_hz": 16000,
                  "source": "https://github.com/rhasspy/piper/releases/tag/v0.0.2", "dataset_licence": "CC0-1.0"},
        "limits": "One synthetic male voice plays every partner: this is not multi-talker audio and does not replace recordings of several "
                  "Finnish speakers. Nobody has listened to these files; a mispronounced word is possible.",
        "total_seconds": round(sum(r["duration_seconds"] for r in rows), 2),
        "total_bytes": sum(r["bytes"] for r in rows),
        "items": rows,
    }
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    lib = json.loads(LIBRARY.read_text(encoding="utf-8"))
    lib["entries"] = [e for e in lib["entries"] if e.get("kind") != KIND]
    for r in rows:
        lib["entries"].append({
            "id": "dialogue-" + r["key"].replace(":", "-"), "kind": KIND, "path": r["path"], "synthetic": True, "actual_human": False,
            "license": "original_project_speech", "author": "Hospodar YKI / Piper Harri (low)",
            "source_page": "https://github.com/MykolaDotsenko/hospodar-yki", "duration_seconds": r["duration_seconds"],
            "level": "A2.2-B1", "topic": "dialogue_partner_line", "transcript_ref": MOVES if r["key"].startswith("clarify") else DIALOGUES,
            "lesson_ref": DIALOGUES, "qa": "machine_checked_not_checked_by_ear"})
    lib["counts"][KIND] = len(rows)
    lib["counts"]["total_files"] = len(lib["entries"])
    lib["dialogue_manifest"] = f"{OUT_DIR}/manifest.json"
    LIBRARY.write_text(json.dumps(lib, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"done: {rendered} rendered, {len(rows)} lines, {manifest['total_seconds']:.0f} s, {manifest['total_bytes'] / 1e6:.2f} MB, "
          f"{len(lib['entries'])} audio files in the library")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
