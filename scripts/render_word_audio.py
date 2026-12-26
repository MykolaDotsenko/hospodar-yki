#!/usr/bin/env python3
"""Voice the example sentences of the ready word sets of «Мій словник» with one synthetic voice (LEARN only).

Every entry of the six dictionary banks becomes one short OGG/Vorbis file in assets/audio/words/, described in
assets/audio/words/manifest.json (length, size, SHA-256, the hash of the printed sentence and of what was said) and listed
in assets/audio/library.json. The app plays a recording only for a word that still has exactly this sentence, so a
sentence the learner has changed is never paired with another recording.

Printed sentences are never changed here. Digits, dates and abbreviations are read as written out in
assets/audio/words/spoken-forms.json.

The voice is Piper fi-harri-low (one synthetic male voice, CC0 dataset); nobody has checked these recordings by ear. A
speech recogniser listened to each of them (23–26.12.2026): where it misheard the asked word, up to eight more takes were made
and the clearest was kept; words it still could not make out are listed in assets/audio/words/not-by-ear.json and are never
asked by ear. A new render is a new take: check it the same way, or by ear.

    python3 scripts/render_word_audio.py            # render what is missing or whose sentence / spoken form changed
    python3 scripts/render_word_audio.py --check    # verify files against the manifest and the sentences, render nothing
"""
from __future__ import annotations

import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import tts_lines  # noqa: E402
from tts_lines import ROOT, LineBank  # noqa: E402

FOLDER = "knowledge/dictionaries/b1"
#: bank file -> the field that holds the sentence
BANKS = {"theme-words-v1.json": "sentence_fi", "object-words-v1.json": "sentence_fi", "instruction-words-v1.json": "sentence_fi",
         "contextual-chunks-v1.json": "context_fi", "rektio-v1.json": "example_fi", "core-words-v1.json": "sentence_fi"}


def lines() -> list[dict]:
    """Every sentence once: key and file name are the id of its entry."""
    out, seen = [], set()
    for bank, field in BANKS.items():
        for i in json.loads((ROOT / FOLDER / bank).read_text(encoding="utf-8"))["items"]:
            if i[field] not in seen:
                seen.add(i[field])
                out.append({"key": i["id"], "file": f"{i['id']}.ogg", "text_fi": i[field], "bank": f"{FOLDER}/{bank}"})
    return out


SOURCE = {x["key"]: x["bank"] for x in lines()}


def entry(row: dict) -> dict:
    return {"id": f"word-{row['key']}", "level": "A2.2-B1", "topic": "dictionary_sentence", "transcript_ref": SOURCE[row["key"]], "lesson_ref": SOURCE[row["key"]]}


BANK = LineBank(
    kind="tts_word_sentence", out_dir="assets/audio/words", lines=lines, entry=entry, manifest_key="word_sentence_manifest",
    noun="dictionary sentences", min_bytes=4000,
    about={"purpose": "The example sentence of each word in the ready sets of «Мій словник», read aloud, so a word can be met by ear before it is read. Not an exam recording.",
           "banks": [f"{FOLDER}/{b}" for b in BANKS],
           "takes": "Checked with a speech recogniser on 2026-12-23, 2026-12-24 and 2026-12-26: up to eight more takes where it misheard the asked word, the clearest kept; words still not made out are in not-by-ear.json."},
    limits="One synthetic male voice: this is not multi-talker audio and does not replace recordings of several Finnish speakers. "
           "Nobody has listened to these files; a mispronounced word is possible.")


if __name__ == "__main__":
    raise SystemExit(tts_lines.main(BANK, sys.argv[1:]))
