#!/usr/bin/env python3
"""Voice the sentences of «Цілі речення» and «Чи тримається основа» with one synthetic voice (LEARN only).

Every sentence the learner translates becomes one short OGG/Vorbis file in assets/audio/sentences/, described in
assets/audio/sentences/manifest.json (length, size, SHA-256, the hash of the printed sentence and of what was said) and
listed in assets/audio/library.json. The recording is heard only after the learner's own first answer, together with the
right sentence; in the check it is one of the sentences to understand by ear.

Printed sentences are never changed here. The voice is Piper fi-harri-low (one synthetic male voice, CC0 dataset); nobody
has checked these recordings by ear. A speech recogniser listened to each of them on 2026-12-26: where it misheard a word,
more takes were made and the clearest was kept. A new render is a new take: check it the same way, or by ear.

    python3 scripts/render_sentence_audio.py            # render what is missing or whose sentence / spoken form changed
    python3 scripts/render_sentence_audio.py --check    # verify files against the manifest and the sentences, render nothing
"""
from __future__ import annotations

import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import tts_lines  # noqa: E402
from tts_lines import ROOT, LineBank  # noqa: E402

SETS = "learning/exercises/grammar/sentences/whole-sentences-v1.json"
BASE = "learning/exercises/grammar/sentences/base-check-v1.json"


def lines() -> list[dict]:
    """Key and file name: set or stage, part (t = to learn, f = new, 1 / 2 = form of the check) and place in it."""
    out = []

    def add(bank: str, level: str, prefix: str, sentences: list[dict]) -> None:
        for n, s in enumerate(sentences, 1):
            key = f"{prefix}{n:02d}"
            out.append({"key": key, "file": f"{key}.ogg", "text_fi": s["fi"], "bank": bank, "level": level})

    for x in json.loads((ROOT / SETS).read_text(encoding="utf-8"))["sets"]:
        add(SETS, x["level"], f"{x['id']}-t", x["train"])
        add(SETS, x["level"], f"{x['id']}-f", x["fresh"])
    for x in json.loads((ROOT / BASE).read_text(encoding="utf-8"))["stages"]:
        for n, form in enumerate(x["forms"], 1):
            add(BASE, {"gb-a": "A2.2", "gb-b": "B1", "gb-c": "B2.1"}[x["id"]], f"{x['id']}-{n}-", form)
    return out


ROWS = {x["key"]: x for x in lines()}


def entry(row: dict) -> dict:
    line = ROWS[row["key"]]
    return {"id": f"sentence-{row['key']}", "level": line["level"], "topic": "whole_sentence", "transcript_ref": line["bank"], "lesson_ref": line["bank"]}


BANK = LineBank(
    kind="tts_whole_sentence", out_dir="assets/audio/sentences", lines=lines, entry=entry, manifest_key="whole_sentence_manifest",
    noun="whole sentences", min_bytes=4000,
    about={"purpose": "The sentences of «Цілі речення» and «Чи тримається основа», read aloud after the learner's own answer or for understanding by ear. Not an exam recording.",
           "banks": [SETS, BASE],
           "takes": "Checked with a speech recogniser on 2026-12-26: more takes where it misheard a word, the clearest kept."},
    limits="One synthetic male voice: this is not multi-talker audio and does not replace recordings of several Finnish speakers. "
           "Nobody has listened to these files; a mispronounced word is possible.")


if __name__ == "__main__":
    raise SystemExit(tts_lines.main(BANK, sys.argv[1:]))
