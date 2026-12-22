#!/usr/bin/env python3
"""Voice the sentences of the form -> meaning sets with one synthetic voice (LEARN, never EXAM).

Every sentence the learner has to understand in learning/exercises/b1/grammar/structured-input-v1.json (five of the first
run and two of the day-7 check per set) becomes one short OGG/Vorbis file in assets/audio/structured-input/. The sentences the learner
completes are not voiced: a recording would give the key.

The voice is Piper fi-harri-low (one synthetic male voice, CC0 dataset); nobody has checked these recordings by ear.

    python3 scripts/render_input_audio.py            # render what is missing or whose sentence changed
    python3 scripts/render_input_audio.py --check    # verify files against the manifest and the sentences, render nothing
"""
from __future__ import annotations

import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import tts_lines  # noqa: E402
from tts_lines import ROOT, LineBank  # noqa: E402

SETS = "learning/exercises/b1/grammar/structured-input-v1.json"


def lines() -> list[dict]:
    """Every sentence to understand: key `<set>:<n>` (first run) or `<set>:d7:<n>` (check)."""
    out = []
    for s in json.loads((ROOT / SETS).read_text(encoding="utf-8"))["sets"]:
        for mark, items in (("", s["items"]), ("d7", s["delayed_check"]["items"])):
            for n, i in enumerate(items):
                out.append({"key": ":".join(x for x in (s["id"], mark, str(n)) if x), "file": "-".join(x for x in (s["id"], mark, str(n + 1)) if x) + ".ogg",
                            "text_fi": i["text_fi"]})
    return out


def entry(row: dict) -> dict:
    return {"id": "input-" + row["key"].replace(":", "-"), "level": "A2.2-B1", "topic": "form_to_meaning_sentence",
            "transcript_ref": SETS, "lesson_ref": SETS}


BANK = LineBank(
    kind="tts_structured_input", out_dir="assets/audio/structured-input", lines=lines, entry=entry, manifest_key="structured_input_manifest",
    noun="sentences", min_bytes=4000,
    about={"purpose": "Short sentences whose meaning one ending decides, read aloud, so the learner can answer by ear before seeing the text. Not an exam recording.",
           "sets": SETS},
    limits="One synthetic male voice: this is not multi-talker audio and does not replace recordings of several Finnish speakers. "
           "Nobody has listened to these files; an ending may sound less clear than in natural speech.")


if __name__ == "__main__":
    raise SystemExit(tts_lines.main(BANK, sys.argv[1:]))
