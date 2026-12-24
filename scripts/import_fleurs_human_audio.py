#!/usr/bin/env python3
"""Cut phrases and whole sentences read by native speakers out of Google FLEURS (Finnish) for LEARN «Довгі й короткі
звуки» (phrases), «Речення двома голосами» (sentences) and the words of «Мій словник» in living speech (short phrases).

FLEURS: CC BY 4.0, Conneau et al. (2022), https://arxiv.org/abs/2205.12446; the sentences come from FLORES-200 (CC BY-SA 4.0).
The dataset is READ speech, not conversation, and names no speakers. Never EXAM material.

assets/audio/human/fleurs-fi/manifest.json is the cut list: for every phrase of learning/exercises/b1/listening/
sound-length-v1.json, up to three recordings with the source file, where the phrase starts and ends, where its asked word
sounds, and a voice label; for every sentence of voice-sentences-v1.json, two recordings of the whole sentence by two
different voices (the silent ends cut, no asked word). Boundaries sit at the speaker's own pauses; word times come from automatic speech recognition and
the voice labels from an automatic comparison of voices. Nobody has listened to the clips.

    python3 scripts/import_fleurs_human_audio.py --check           # files, hashes, levels, phrases, credits (CI; no audio tools needed)
    python3 scripts/import_fleurs_human_audio.py --source DIR      # cut again from an unpacked fi_fi.tar.gz (needs ffmpeg)

The archive (2.4 GB) is https://storage.googleapis.com/xtreme_translations/FLEURS102/fi_fi.tar.gz; DIR holds audio/{dev,test,train}.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import pathlib
import re
import subprocess

ROOT = pathlib.Path(__file__).resolve().parents[1]
SETS = "learning/exercises/b1/listening/sound-length-v1.json"
SENTENCES = "learning/exercises/b1/listening/voice-sentences-v1.json"
LIVE = "knowledge/dictionaries/b1/live-phrases-v1.json"
OUT = "assets/audio/human/fleurs-fi"
MANIFEST = f"{OUT}/manifest.json"
LIBRARY = "assets/audio/library.json"
KIND = "human_fleurs_phrase"
FADE = .02          # seconds of fade at both ends: a cut in a pause must not click
LEVEL_DB = -20      # speech level every clip is brought to (one linear gain), with peaks kept below -1 dBFS


def load(path: str):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


def phrases() -> dict[str, dict]:
    """Every phrase and sentence under its key: `<set>:<n>`, `<set>:w` (a phrase to write), `<set>:d7:<n>`, `<set>:d7:w`."""
    out = {}
    for s in [*load(SETS)["sets"], *load(SENTENCES)["sets"]]:
        for mark, part in (("", s), ("d7", s["delayed_check"])):
            for n, item in [*enumerate(part["items"]), *([("w", part["dictation"])] if "dictation" in part else [])]:
                out[":".join(x for x in (s["id"], mark, str(n)) if x)] = item
    out.update({i["id"]: i for i in load(LIVE)["items"]})            # `lw-…`: a phrase with words of the dictionary
    return out


def is_sentence(key: str) -> bool:
    return key.startswith("vx-")


def is_live(key: str) -> bool:
    return key.startswith("lw-")


def clip_name(key: str, n: int) -> str:
    return f"{key.replace(':', '-')}-{n + 1}.ogg"


def loudness(path: pathlib.Path, before: str = "") -> tuple[float, float]:
    """Mean and peak level in dBFS of a decoded recording (decoding errors fail the import)."""
    probe = subprocess.run(["ffmpeg", "-hide_banner", "-nostdin", "-xerror", "-i", str(path), "-af", f"{before}volumedetect", "-f", "null", "-"],
                           capture_output=True, text=True, check=True, timeout=60).stderr
    mean, peak = (float(re.search(rf"{k}_volume: (-?[\d.]+) dB", probe).group(1)) for k in ("mean", "max"))
    return mean, peak


def cut(source: pathlib.Path, clip: dict, target: pathlib.Path) -> None:
    """One phrase, brought to a common speech level, faded at its ends, mono OGG/Vorbis."""
    src = source / "audio" / clip["split"] / clip["source_file"]
    length = clip["end"] - clip["start"]
    trim = f"atrim={clip['start']}:{clip['end']},asetpts=PTS-STARTPTS"
    mean, peak = loudness(src, f"{trim},")
    gain = round(min(LEVEL_DB - mean, -1 - peak), 2)
    target.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-nostdin", "-y", "-i", str(src), "-af",
                    f"{trim},volume={gain}dB,afade=t=in:d={FADE},afade=t=out:st={round(length - FADE, 3)}:d={FADE}",
                    "-ac", "1", "-ar", "16000", "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact",
                    "-c:a", "libvorbis", "-q:a", "5", str(target)], check=True, timeout=60)


def import_all(source: pathlib.Path) -> None:
    manifest = load(MANIFEST)
    wanted = phrases()
    keep = set()
    for row in manifest["items"]:
        row["text_fi"] = wanted[row["key"]]["text_fi"]
        for n, clip in enumerate(row["clips"]):
            path = f"{OUT}/{clip_name(row['key'], n)}"
            cut(source, clip, ROOT / path)
            data = (ROOT / path).read_bytes()
            mean, peak = loudness(ROOT / path)
            clip.update(mean_db=mean, peak_db=peak, path=path, seconds=round(clip["end"] - clip["start"], 2), bytes=len(data), sha256=hashlib.sha256(data).hexdigest())
            keep.add(path)
    for old in (ROOT / OUT).glob("*.ogg"):
        if old.relative_to(ROOT).as_posix() not in keep:
            old.unlink()
    (ROOT / MANIFEST).write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    write_library(manifest)
    print(f"cut {len(keep)} clips")


def write_library(manifest: dict) -> None:
    lib = load(LIBRARY)
    rows = [{"id": pathlib.PurePosixPath(c["path"]).stem, "kind": KIND, "path": c["path"], "level": "B1" if is_sentence(r["key"]) else "A2.2-B1",
             "topic": "sentence_in_two_voices" if is_sentence(r["key"]) else "dictionary_word_in_living_speech" if is_live(r["key"]) else "long_and_short_sounds",
             "synthetic": False, "actual_human": True, "license": "CC-BY-4.0", "author": "Google FLEURS (Conneau et al., 2022); anonymous native reader",
             "source_page": "https://huggingface.co/datasets/google/fleurs", "duration_seconds": c["seconds"], "transcript_ref": SENTENCES if is_sentence(r["key"]) else LIVE if is_live(r["key"]) else SETS,
             "qa": "transcript_matches_automatic_recognition_not_listened"} for r in manifest["items"] for c in r["clips"]]
    at = next((n for n, e in enumerate(lib["entries"]) if e["kind"] == KIND), len(lib["entries"]))     # the corpus keeps its place in the list
    lib["entries"] = lib["entries"][:at] + rows + [e for e in lib["entries"][at:] if e["kind"] != KIND]
    lib["counts"]["human_fleurs_corpus_imported"] = len(rows)
    lib["counts"]["total_files"] = len(lib["entries"])
    lib.pop("fleurs_import_status", None)
    lib["fleurs_manifest"] = MANIFEST
    (ROOT / LIBRARY).write_text(json.dumps(lib, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def problems() -> list[str]:
    bad, manifest, wanted = [], load(MANIFEST), phrases()
    rows = {r["key"]: r for r in manifest["items"]}
    if len(rows) != len(manifest["items"]):
        bad.append("a phrase has two rows")
    if set(rows) != set(wanted):
        bad.append(f"phrases without recordings or recordings without phrases: {sorted(set(rows) ^ set(wanted))}")
    if manifest.get("license") != "CC BY 4.0" or "Conneau" not in manifest.get("attribution", "") or not manifest.get("changes") or not manifest.get("limits"):
        bad.append("licence, attribution, changes or limits are missing")
    files = set()
    for key, r in rows.items():
        item = wanted.get(key)
        if not item:
            continue
        if r["text_fi"] != item["text_fi"]:
            bad.append(f"{key}: the phrase changed, its recording did not")
        for w in item.get("words", []) if is_live(key) else []:
            if not re.search(rf"(?<!\w){re.escape(w['mark_fi'])}(?!\w)", r["text_fi"]):
                bad.append(f"{key}: «{w['mark_fi']}» does not stand in the phrase")
        if len(r["clips"]) != 2 if is_sentence(key) else not 1 <= len(r["clips"]) <= 3:
            bad.append(f"{key}: {len(r['clips'])} recordings")
        if len({c["voice"] for c in r["clips"]}) != len(r["clips"]):
            bad.append(f"{key}: one voice twice")
        for n, c in enumerate(r["clips"]):
            path = ROOT / c["path"]
            files.add(c["path"])
            if c["path"] != f"{OUT}/{clip_name(key, n)}" or not path.is_file():
                bad.append(f"{key}: missing {c['path']}")
                continue
            data = path.read_bytes()
            if not data.startswith(b"OggS") or len(data) != c["bytes"] or hashlib.sha256(data).hexdigest() != c["sha256"]:
                bad.append(f"{key}: {c['path']} is not the recorded file")
            if is_sentence(key):
                if "word" in c or not 3 <= c["seconds"] <= 14:
                    bad.append(f"{key}: a sentence of {c['seconds']} s, or a sentence with an asked word")
            elif is_live(key):
                if "word" in c or not .8 <= c["seconds"] <= 7.5:
                    bad.append(f"{key}: a phrase of {c['seconds']} s")
            elif not 0 <= c["word"][0] < c["word"][1] <= c["seconds"] + .01 or not .8 <= c["seconds"] <= 9:
                bad.append(f"{key}: word or phrase length is impossible")
            if not (c["peak_db"] < 0 and LEVEL_DB - 9 <= c["mean_db"] <= LEVEL_DB + 1):
                bad.append(f"{key}: clipped, or far quieter than the other voices ({c['mean_db']} / {c['peak_db']} dBFS)")
            if not re.fullmatch(r"\d+\.wav", c["source_file"]) or c["split"] not in ("dev", "test", "train"):
                bad.append(f"{key}: source file is not named")
    on_disk = {p.relative_to(ROOT).as_posix() for p in (ROOT / OUT).glob("*.ogg")}
    if on_disk != files:
        bad.append(f"files outside the manifest: {sorted(on_disk ^ files)}")
    for s in load(SETS)["sets"]:                    # the check measures new voices: none that this set was trained with
        asked = lambda mark, count: {rows[f"{s['id']}:{mark}{n}"]["clips"][0]["voice"] for n in [*range(count), "w"] if f"{s['id']}:{mark}{n}" in rows}  # noqa: E731
        trained = {c["voice"] for k, r in rows.items() if k.startswith(f"{s['id']}:") and ":d7:" not in k for c in r["clips"]}
        if len(asked("", 8)) < 4:
            bad.append(f"{s['id']}: fewer than four voices before the answers")
        if asked("d7:", 4) & trained:
            bad.append(f"{s['id']}: the check repeats a voice of the first run")
    for s in load(SENTENCES)["sets"]:
        voices = lambda mark, count: {c["voice"] for n in range(count) for c in rows.get(f"{s['id']}:{mark}{n}", {"clips": []})["clips"]}  # noqa: E731
        if len(voices("", 4)) < 5:
            bad.append(f"{s['id']}: fewer than five voices in four sentences")
        if voices("d7:", 2) & voices("", 4):
            bad.append(f"{s['id']}: the check repeats a voice of the first run")
    return bad


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--source", type=pathlib.Path)
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()
    if args.source:
        import_all(args.source)
    bad = problems()
    if bad:
        print("\n".join(bad))
        return 1
    m = load(MANIFEST)
    clips = [c for r in m["items"] for c in r["clips"]]
    print(json.dumps({"status": "PASS", "phrases": sum(not is_sentence(r["key"]) and not is_live(r["key"]) for r in m["items"]), "live_phrases": sum(is_live(r["key"]) for r in m["items"]), "sentences": sum(is_sentence(r["key"]) for r in m["items"]), "clips": len(clips), "voices": len({c["voice"] for c in clips}),
                      "megabytes": round(sum(c["bytes"] for c in clips) / 1e6, 2)}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
