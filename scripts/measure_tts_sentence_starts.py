#!/usr/bin/env python3
"""Where each sentence starts in the synthetic theme recordings (assets/audio/tts/harri/*-normal.ogg).

The recordings were made as one piece, so they carry no timing. After the answers LEARN offers «Послухати, де це
сказано»; this file gives that replay a measured start instead of a guess by share of the text.

Method (no listening involved — say so wherever this is cited):
  1. the transcript is cut into sentences by the same rule as `sentenceStartBefore` in packages/domain/src/listening.ts;
  2. every sentence is synthesised alone with a Piper voice of the same speaker, which gives its share of the time;
  3. the shares are scaled to the real length of the recording;
  4. where the recording has a silence ending within 0.5 s of a predicted start, the end of that silence is taken.

  python3 scripts/measure_tts_sentence_starts.py --piper <piper binary> --voice <fi harri .onnx>   # measure and write
  python3 scripts/measure_tts_sentence_starts.py --check                                           # CI: no Piper needed

`--check` proves that the stored file still belongs to today's transcripts and recordings (hashes) and is well formed.
It cannot prove that a start is right: nobody listened.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import pathlib
import re
import subprocess
import sys
import tempfile
import wave

ROOT = pathlib.Path(__file__).resolve().parents[1]
INDEX = ROOT / "learning/exercises/b1/audio-training/index.json"
OUT = ROOT / "assets/audio/tts/harri/sentence-starts.json"
SNAP_SECONDS = 0.5


def sha(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def sentence_starts(text: str) -> list[int]:
    """Character offsets where a sentence starts — the rule of `sentenceStartBefore` (TypeScript), kept identical."""
    starts = [0]
    for m in re.finditer(r"[.?!] |\n", text):
        end = m.end()
        ordinal = m.group(0) == ". " and m.start() > 0 and text[m.start() - 1].isdigit() and end < len(text) and text[end].islower()
        if not ordinal:
            starts.append(end)
    # A blank line gives a start that points at the second line break: keep only starts that begin a sentence.
    return [s for s in sorted(set(starts)) if s < len(text) and not text[s].isspace()]


def lessons() -> list[dict]:
    out = []
    for lesson in json.loads(INDEX.read_text(encoding="utf-8"))["lessons"]:
        normal = next(v for v in lesson["audio_versions"] if v["variant"] == "normal")
        out.append({"id": lesson["id"], "text": lesson["transcript_fi"], "path": normal["path"],
                    "audio_sha256": normal["sha256"], "duration": normal["duration_seconds"]})
    return out


def silences(path: pathlib.Path) -> list[tuple[float, float]]:
    err = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af", "silencedetect=noise=-38dB:d=0.12",
                          "-f", "null", "-"], capture_output=True, text=True, check=True).stderr
    return list(zip((float(x) for x in re.findall(r"silence_start: ([\d.]+)", err)),
                    (float(x) for x in re.findall(r"silence_end: ([\d.]+)", err))))


def measure(piper: str, voice: str) -> dict:
    result = {}
    with tempfile.TemporaryDirectory() as tmp:
        for lesson in lessons():
            text = lesson["text"]; starts = sentence_starts(text)
            bounds = starts + [len(text)]
            lengths = []
            for i, at in enumerate(starts):
                wav = pathlib.Path(tmp) / f"{lesson['id']}-{i}.wav"
                subprocess.run([piper, "--model", voice, "--output_file", str(wav)],
                               input=(text[at:bounds[i + 1]].strip() + "\n").encode("utf-8"), check=True, capture_output=True)
                with wave.open(str(wav)) as f:
                    lengths.append(f.getnframes() / f.getframerate())
            scale = lesson["duration"] / sum(lengths)
            quiet = [(a, b) for a, b in silences(ROOT / lesson["path"]) if b < lesson["duration"] - 0.3]
            predicted, elapsed = [], 0.0
            for length in lengths:
                predicted.append(elapsed * scale); elapsed += length
            # A silence belongs to the one predicted start nearest to it (two short sentences must not share a pause).
            taken: dict[int, float] = {}
            for _, end in quiet:
                i = min(range(1, len(predicted)), key=lambda k: abs(predicted[k] - end), default=None)
                if i is not None and abs(predicted[i] - end) <= SNAP_SECONDS and abs(predicted[i] - end) < abs(predicted[i] - taken.get(i, 1e9)):
                    taken[i] = end
            times = [taken.get(i, p) for i, p in enumerate(predicted)]
            # Starts must rise: where a silence broke the order, the prediction stands (all predictions rise).
            while (bad := next((i for i in range(1, len(times)) if times[i] - times[i - 1] < 0.05), None)) is not None:
                drop = bad if bad in taken else bad - 1
                taken.pop(drop); times[drop] = predicted[drop]
            rows = [[at, round(t, 2), "silence" if i in taken else "predicted"] for i, (at, t) in enumerate(zip(starts, times))]
            result[lesson["id"]] = {"audio_path": lesson["path"], "audio_sha256": lesson["audio_sha256"],
                                    "transcript_sha256": sha(text), "transcript_chars": len(text),
                                    "duration_seconds": lesson["duration"], "tempo_scale": round(scale, 3), "starts": rows}
    return result


def check() -> list[str]:
    errors: list[str] = []
    if not OUT.exists():
        return [f"{OUT.relative_to(ROOT)} is missing"]
    stored = json.loads(OUT.read_text(encoding="utf-8"))
    if stored.get("schema") != "hospodar-tts-sentence-starts-v1":
        errors.append("unknown schema")
    if stored.get("checked_by_ear") is not False:
        errors.append("checked_by_ear must stay false until a person has listened")
    table = stored.get("lessons", {})
    current = {x["id"]: x for x in lessons()}
    for lid in sorted(set(current) - set(table)):
        errors.append(f"{lid}: no measured sentence starts (run the script with --piper and --voice)")
    for lid in sorted(set(table) - set(current)):
        errors.append(f"{lid}: measured, but no such lesson")
    for lid, row in table.items():
        now = current.get(lid)
        if not now:
            continue
        if row["transcript_sha256"] != sha(now["text"]) or row["transcript_chars"] != len(now["text"]):
            errors.append(f"{lid}: the transcript changed after the measurement")
        if row["audio_sha256"] != now["audio_sha256"] or row["audio_path"] != now["path"]:
            errors.append(f"{lid}: the recording changed after the measurement")
        expected = sentence_starts(now["text"])
        if [s[0] for s in row["starts"]] != expected:
            errors.append(f"{lid}: sentence offsets differ from the sentence rule")
        times = [s[1] for s in row["starts"]]
        if not times or times[0] != 0 or any(b <= a for a, b in zip(times, times[1:])) or times[-1] >= now["duration"]:
            errors.append(f"{lid}: starts must begin at 0, rise, and stay inside the recording")
        if any(s[2] not in ("silence", "predicted") for s in row["starts"]):
            errors.append(f"{lid}: unknown source of a start")
    return errors


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--check", action="store_true"); ap.add_argument("--piper"); ap.add_argument("--voice")
    args = ap.parse_args()
    if args.check:
        errors = check()
        for e in errors:
            print("FAIL:", e)
        if not errors:
            table = json.loads(OUT.read_text(encoding="utf-8"))["lessons"]
            n = sum(len(v["starts"]) for v in table.values())
            print(f"PASS: {len(table)} recordings, {n} sentence starts bound to today's transcripts and recordings (not checked by ear)")
        return 1 if errors else 0
    if not args.piper or not args.voice:
        ap.error("measuring needs --piper and --voice; use --check without them")
    table = measure(args.piper, args.voice)
    n = sum(len(v["starts"]) for v in table.values()); by_silence = sum(1 for v in table.values() for s in v["starts"] if s[2] == "silence")
    OUT.write_text(json.dumps({
        "schema": "hospodar-tts-sentence-starts-v1",
        "about_uk": "Початок кожного речення в синтетичних записах тем (секунди від початку запису). Потрібно, щоб після власних відповідей «Послухати, де це сказано» починало з потрібного речення.",
        "method": "Each sentence synthesised alone with a Piper voice of the same speaker; shares scaled to the real length; a silence ending within 0.5 s of a predicted start replaces it. scripts/measure_tts_sentence_starts.py",
        "measured_with": "Piper fi_FI-harri (low) for the shares; ffmpeg silencedetect -38 dB, 0.12 s on the recordings themselves",
        "checked_by_ear": False,
        "sentence_starts": n, "starts_at_a_detected_silence": by_silence,
        "lessons": table,
    }, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)}: {len(table)} recordings, {n} starts, {by_silence} at a detected silence")
    return 0


if __name__ == "__main__":
    sys.exit(main())
