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

import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import tts_lines  # noqa: E402
from tts_lines import ROOT, LineBank  # noqa: E402

DIALOGUES = "learning/exercises/b1/contextual/dialogues-v1.json"
MOVES = "learning/exercises/b1/contextual/negotiation-moves-v1.json"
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


def entry(row: dict) -> dict:
    return {"id": "dialogue-" + row["key"].replace(":", "-"), "level": "A2.2-B1", "topic": "dialogue_partner_line",
            "transcript_ref": MOVES if row["key"].startswith("clarify") else DIALOGUES, "lesson_ref": DIALOGUES}


BANK = LineBank(
    kind="tts_dialogue_partner", out_dir="assets/audio/dialogues", lines=lines, entry=entry, manifest_key="dialogue_manifest", noun="partner lines",
    about={"purpose": "The partner's lines of the LEARN dialogues, read aloud, so the learner can hear a line and answer it before seeing its text. Not an exam recording.",
           "dialogues": DIALOGUES, "moves": MOVES},
    limits="One synthetic male voice plays every partner: this is not multi-talker audio and does not replace recordings of several "
           "Finnish speakers. Nobody has listened to these files; a mispronounced word is possible.")


if __name__ == "__main__":
    raise SystemExit(tts_lines.main(BANK, sys.argv[1:]))
