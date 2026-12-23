#!/usr/bin/env python3
"""Check the easy-Finnish short stories read aloud by a person (LEARN listening, never EXAM material).

assets/audio/human/selkonovellit holds the publisher's own MP3 files byte for byte (aoe.fi, material 5200, CC BY-SA 4.0),
captions made for this app and manifest.json with writers, reader, source and licence. The lessons are
learning/exercises/b1/audio-long/human-novellas-v1.json, their word explanations are in listening-glosses-v1.json.

This check needs no audio tools: files, sizes and hashes, credits, the order and speed of the caption lines, and that every
quote and explained word really stands in the captions. It does not listen: whether the words match the voice was measured
by automatic alignment, and nobody has confirmed it by ear (checked_by_ear must stay false until somebody has).
"""
from __future__ import annotations

import hashlib
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[1]
FOLDER = "assets/audio/human/selkonovellit"
BANK = "learning/exercises/b1/audio-long/human-novellas-v1.json"
GLOSSES = "learning/exercises/b1/audio-long/listening-glosses-v1.json"
LIBRARY = "assets/audio/library.json"
KIND = "human_easy_finnish_novella"
MAX_CHARS_PER_SECOND = 24        # a caption line faster than this is a wrong time, not fast reading
CUE = re.compile(r"(\d+)\.(\d+)\n(\d\d):(\d\d):(\d\d\.\d{3}) --> (\d\d):(\d\d):(\d\d\.\d{3})\n(.+)")


def load(path: str):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


def cues(text: str) -> list[tuple[int, int, float, float, str]]:
    blocks = text.strip().split("\n\n")
    if blocks[0] != "WEBVTT":
        raise ValueError("not a WEBVTT file")
    out = []
    for block in blocks[1:]:
        m = CUE.fullmatch(block)
        if not m:
            raise ValueError(f"caption line not readable: {block[:60]!r}")
        start = int(m[3]) * 3600 + int(m[4]) * 60 + float(m[5])
        end = int(m[6]) * 3600 + int(m[7]) * 60 + float(m[8])
        out.append((int(m[1]), int(m[2]), start, end, m[9]))
    return out


def spoken(lines) -> str:
    """The text of the captions as the app joins it: lines of a paragraph with a space, paragraphs with an empty line."""
    out: dict[int, list[str]] = {}
    for paragraph, _, _, _, text in lines:
        out.setdefault(paragraph, []).append(text)
    return "\n\n".join(" ".join(x) for x in out.values())


def caption_problems(lines, duration: float) -> list[str]:
    bad, before, last = [], (0, 0), 0.0
    for paragraph, line, start, end, text in lines:
        at = f"{paragraph}.{line}"
        if (paragraph, line) not in ((before[0], before[1] + 1), (before[0] + 1, 1)):
            bad.append(f"line {at} out of order")
        if start < last - .001 or end <= start or end > duration + .5:
            bad.append(f"line {at}: times do not follow one another inside the recording")
        elif len(text) / (end - start) > MAX_CHARS_PER_SECOND:
            bad.append(f"line {at}: too fast to be read")
        before, last = (paragraph, line), end
    return bad


def problems() -> list[str]:
    bad: list[str] = []
    manifest, lessons = load(f"{FOLDER}/manifest.json"), load(BANK)["lessons"]
    items = {x["id"]: x for x in manifest["items"]}
    if manifest["license"] != "CC BY-SA 4.0" or manifest["source_page"] != "https://aoe.fi/#/materiaali/5200":
        bad.append("licence or source page of the collection changed")
    if manifest["checked_by_ear"] is not False:
        bad.append("checked_by_ear: say so only when a person has listened")
    files = {p.name for p in (ROOT / FOLDER).iterdir()}
    if files != {"manifest.json"} | {f"{i}{ext}" for i in items for ext in (".mp3", ".fi.vtt")}:
        bad.append("files of the folder and rows of the manifest differ")
    if sorted(x["recording_id"] for x in lessons) != sorted(items):
        bad.append("every recording has exactly one lesson")
    library = {x["path"]: x for x in load(LIBRARY)["entries"] if x["kind"] == KIND}
    if set(library) != {x["path"] for x in items.values()}:
        bad.append("library.json does not list exactly these recordings")
    glosses = {x["lesson_id"]: x["glosses"] for x in load(GLOSSES)["items"]}
    texts: dict[str, str] = {}
    for i, row in items.items():
        data = (ROOT / row["path"]).read_bytes()
        if len(data) != row["bytes"] or hashlib.sha256(data).hexdigest() != row["sha256"]:
            bad.append(f"{i}: the recording is not the publisher's file")
        if not row["text_author"] or "reader" not in row:
            bad.append(f"{i}: writer or reader missing")
        if row["path"] in library and library[row["path"]]["duration_seconds"] != row["duration_seconds"]:
            bad.append(f"{i}: library.json gives another length")
        lines = cues((ROOT / row["captions_path"]).read_text(encoding="utf-8"))
        bad += [f"{i}: {p}" for p in caption_problems(lines, row["duration_seconds"])]
        texts[i] = spoken(lines)
    for lesson in lessons:
        i = lesson["recording_id"]
        row, text = items.get(i), texts.get(i, "")
        if not row:
            continue
        if (lesson["path"], lesson["subtitles_path"], lesson["duration_seconds"], lesson["title_fi"]) != \
                (row["path"], row["captions_path"], row["duration_seconds"], row["title_fi"]):
            bad.append(f"{i}: lesson and manifest disagree")
        at = -1
        for q in lesson["questions"]:
            if text.count(q["evidence_fi"]) != 1:
                bad.append(f"{q['id']}: the quote must stand in the captions exactly once")
            elif text.index(q["evidence_fi"]) <= at:
                bad.append(f"{q['id']}: questions follow the story")
            at = text.find(q["evidence_fi"])
            if len(set(q["options_fi"])) != 3 or not 0 <= q["correct_index"] < 3:
                bad.append(f"{q['id']}: three different options and one key")
        for g in glosses.get(lesson["id"], []):
            if not re.search(rf"(?<!\w){re.escape(g['term_fi'])}(?!\w)", text):
                bad.append(f"{i}: «{g['term_fi']}» is explained but not said")
        if not glosses.get(lesson["id"]):
            bad.append(f"{i}: no word explanations")
    return bad


def main() -> None:
    bad = problems()
    if bad:
        raise SystemExit("FAIL human novellas:\n" + "\n".join(f"  {b}" for b in bad))
    m = load(f"{FOLDER}/manifest.json")
    print(f"PASS: {len(m['items'])} easy-Finnish stories read by a person, {m['total_seconds'] / 60:.0f} min, "
          f"{m['total_bytes'] / 1e6:.1f} MB, {sum(len(x['questions']) for x in load(BANK)['lessons'])} questions")


if __name__ == "__main__":
    main()
