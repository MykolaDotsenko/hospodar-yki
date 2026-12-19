#!/usr/bin/env python3
"""Phrase cues for the echo player (method `shadowing`, docs/29 stage 5) on already-licensed human recordings.

The cues are found automatically at pauses in the recording (ffmpeg silencedetect); nobody has checked them by ear,
so the output says `boundaries_reviewed: false` and the app says so to the learner. No transcript is guessed and no
audio is changed. Only recordings whose pauses separate phrases clearly are listed: the two read-aloud monologues
run up to 10 s without a pause of 0.2 s, and a shorter "pause" there may be the closure of a Finnish double
consonant (kk, tt), which would cut a word in two.

Run from the repository root (needs ffmpeg/ffprobe); the output is committed and checked by apps/web tests.
"""
from __future__ import annotations

import hashlib
import json
import pathlib
import re
import subprocess

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "audio" / "echo" / "cues.json"
SOURCES = (
    ("metro_dialogue", "assets/audio/open/dialogues/tapaaminen_metroasemalla.ogg"),
    ("numbers_1_24", "assets/audio/open/listening/numerot_1_24.ogg"),
)
NOISE_DB, MIN_SILENCE = -35, 0.2          # what counts as a pause
STRONG = 0.35                             # a pause this long ends a phrase; a shorter one may be a double consonant
LONGEST = 10.0                            # only a longer stretch is cut, at its longest inner pause (last resort)
SHORTEST = 0.6                            # a shorter piece joins its nearer neighbour
PAD_BEFORE, PAD_AFTER = 0.10, 0.15
METHOD = (f"ffmpeg silencedetect noise={NOISE_DB}dB d={MIN_SILENCE}; cut at pauses >= {STRONG} s; a stretch over "
          f"{LONGEST} s is cut at its longest inner pause; pieces under {SHORTEST} s join the nearer neighbour; "
          f"padded {PAD_BEFORE} s before and {PAD_AFTER} s after, never into the next phrase")


def duration(path: pathlib.Path) -> float:
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of",
                        "default=noprint_wrappers=1:nokey=1", str(path)], capture_output=True, text=True, check=True)
    return float(r.stdout.strip())


def silences(path: pathlib.Path) -> list[tuple[float, float]]:
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostdin", "-i", str(path), "-af",
                        f"silencedetect=noise={NOISE_DB}dB:d={MIN_SILENCE}", "-f", "null", "-"], capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError("ffmpeg silencedetect failed: " + r.stderr[-400:])
    starts = [float(v) for v in re.findall(r"silence_start:\s*(-?[0-9.]+)", r.stderr)]
    ends = [float(v) for v in re.findall(r"silence_end:\s*([0-9.]+)", r.stderr)]
    merged: list[tuple[float, float]] = []
    for a, b in zip(starts, ends):
        a = max(0.0, a)
        if merged and a - merged[-1][1] < 0.02:            # back-to-back silences are one pause
            merged[-1] = (merged[-1][0], b)
        elif b > a:
            merged.append((a, b))
    return merged


def cues_for(total: float, quiet: list[tuple[float, float]]) -> list[tuple[float, float]]:
    # Speech stretches between pauses, each with the pause that follows it.
    speech: list[list[float]] = []
    t = 0.0
    for a, b in quiet:
        if a - t > 0.05:
            speech.append([t, a, b - a])
        t = b
    if total - t > 0.05:
        speech.append([t, total, 0.0])
    # 1. Phrases end at strong pauses.
    phrases: list[list[list[float]]] = [[]]
    for s in speech:
        phrases[-1].append(s)
        if s[2] >= STRONG:
            phrases.append([])
    phrases = [p for p in phrases if p]

    # 2. A long phrase is cut at its longest inner pause, again and again.
    def split(p: list[list[float]]) -> list[list[list[float]]]:
        if p[-1][1] - p[0][0] <= LONGEST or len(p) < 2:
            return [p]
        k = max(range(len(p) - 1), key=lambda i: p[i][2])
        return split(p[:k + 1]) + split(p[k + 1:])
    phrases = [q for p in phrases for q in split(p)]
    spans = [[p[0][0], p[-1][1]] for p in phrases]

    # 3. A very short piece joins the neighbour it is closer to.
    i = 0
    while i < len(spans):
        a, b = spans[i]
        if b - a < SHORTEST and len(spans) > 1:
            gap_before = a - spans[i - 1][1] if i > 0 else float("inf")
            gap_after = spans[i + 1][0] - b if i + 1 < len(spans) else float("inf")
            j = i - 1 if gap_before <= gap_after else i + 1
            spans[j] = [min(spans[j][0], a), max(spans[j][1], b)]
            del spans[i]
            i = max(0, i - 1)
            continue
        i += 1

    # 4. A little air around each phrase, never into its neighbours.
    out: list[tuple[float, float]] = []
    for k, (a, b) in enumerate(spans):
        lo = max(0.0, a - PAD_BEFORE, out[-1][1] if out else 0.0)
        hi = min(total, b + PAD_AFTER, spans[k + 1][0] if k + 1 < len(spans) else total)
        out.append((round(lo, 2), round(hi, 2)))
    return out


def main() -> None:
    items = []
    for rid, rel in SOURCES:
        path = ROOT / rel
        total = duration(path)
        cues = cues_for(total, silences(path))
        items.append({"id": rid, "path": rel, "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
                      "duration_seconds": round(total, 2), "cues": [list(c) for c in cues]})
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({
        "schema_version": 1,
        "generated_by": "scripts/build_echo_cues.py",
        "method": METHOD,
        "boundaries_reviewed": False,
        "warning_uk": "Межі фраз знайдено автоматично за паузами в записі; редактор їх ще не перевіряв — фраза може обірватися.",
        "items": items,
    }, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    for it in items:
        lengths = [round(b - a, 2) for a, b in it["cues"]]
        print(it["id"], len(it["cues"]), "cues; shortest", min(lengths), "longest", max(lengths))


if __name__ == "__main__":
    main()
