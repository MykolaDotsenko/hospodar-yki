#!/usr/bin/env python3
"""Voice the sentences of «Ігри» with one synthetic voice (LEARN only): the ways, the requests, the clues, the explanations.

Every sentence a game says becomes one short OGG/Vorbis file in assets/audio/games/, described in
assets/audio/games/manifest.json (length, size, SHA-256, the hash of the printed sentence and of what was said) and listed
in assets/audio/library.json. A new way or a new room is put together only from the sentences of game-lines-v1.json, so it
has recordings too; a task whose sentence stands there word for word has no second file (apps/web/src/content/games.ts).

Printed sentences are never changed here. The voice is Piper fi-harri-low (one synthetic male voice, CC0 dataset); nobody
has checked these recordings by ear. A speech recogniser listened to each of them on 2026-12-26 and 27: where it misheard a word,
more takes were made and the clearest was kept. A new render is a new take: check it the same way, or by ear.

    python3 scripts/render_game_audio.py            # render what is missing or whose sentence / spoken form changed
    python3 scripts/render_game_audio.py --check    # verify files against the manifest and the sentences, render nothing
"""
from __future__ import annotations

import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import tts_lines  # noqa: E402
from tts_lines import ROOT, LineBank  # noqa: E402

FOLDER = "learning/exercises/games/"
COURIER, ROOM, FACES, CAFE, TOLD, LINES = (FOLDER + f for f in ("courier-v1.json", "room-v1.json", "faces-v1.json", "cafe-v1.json", "words-told-v1.json", "game-lines-v1.json"))


def lines() -> list[dict]:
    """Key and file name: the task and the place of the sentence in it (-t01); an explanation has the id of its word."""
    out: list[dict] = []
    read = lambda f: json.loads((ROOT / f).read_text(encoding="utf-8"))

    def add(bank: str, x: dict, sentences: list[str], known: set[str]) -> None:
        for n, fi in enumerate(sentences, 1):
            if fi not in known:
                key = f"{x['id']}-t{n:02d}"
                out.append({"key": key, "file": f"{key}.ogg", "text_fi": fi, "bank": bank, "level": x["level"]})

    parts = read(LINES)["sets"]
    known = {line["fi"] for x in parts for line in x["lines"]}
    for x in parts:
        add(LINES, x, [line["fi"] for line in x["lines"]], set())
    for x in read(COURIER)["trips"]:
        add(COURIER, x, x.get("lines_fi", []), known)
    for x in read(ROOM)["rooms"]:
        add(ROOM, x, [s["fi"] for s in x.get("steps", [])], known)
    for bank in (FACES, CAFE):  # every sentence stands in game-lines-v1.json, so nothing new comes from here
        for x in read(bank)["tasks"]:
            add(bank, x, x.get("lines_fi", []), known)
    told = read(TOLD)
    for x in told["riddles"]:
        add(TOLD, x, [c["fi"] for c in x["clues"]], known)
    for x in told["words"]:
        out.append({"key": x["id"], "file": f"{x['id']}.ogg", "text_fi": x["model_fi"], "bank": TOLD, "level": x["level"]})
    return out


ROWS = {x["key"]: x for x in lines()}


def entry(row: dict) -> dict:
    line = ROWS[row["key"]]
    return {"id": f"game-{row['key']}", "level": line["level"], "topic": "game", "transcript_ref": line["bank"], "lesson_ref": line["bank"]}


BANK = LineBank(
    kind="tts_game", out_dir="assets/audio/games", lines=lines, entry=entry, manifest_key="game_manifest",
    noun="game sentences", min_bytes=4000,
    about={"purpose": "What the games of «Ігри» say: ways through a town, requests in a room, how people look, orders in a café, clues to a word and explanations of one. Not an exam recording.",
           "banks": [COURIER, ROOM, FACES, CAFE, TOLD, LINES],
           "takes": "Checked with a speech recogniser on 2026-12-26 and 27: more takes where it misheard a word, the clearest kept."},
    limits="One synthetic male voice: this is not multi-talker audio and does not replace recordings of several Finnish speakers. "
           "Nobody has listened to these files; a mispronounced word is possible.")


if __name__ == "__main__":
    raise SystemExit(tts_lines.main(BANK, sys.argv[1:]))
