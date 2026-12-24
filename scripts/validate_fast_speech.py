#!/usr/bin/env python3
"""Check the short passages of real talk in «Швидка розмовна фінська» (LEARN listening, never EXAM material).

assets/audio/human/nopea-puhe holds passages cut out of the publishers' own recordings (aoe.fi) and manifest.json with
source, licence and the time of each cut; the sets are learning/exercises/b1/exam-prep/fast-speech-v1.json.

This check needs no audio tools: files, sizes and hashes; page, licence and hash of each source as the lesson passages of
the same recording give them; no place used twice, here or in those lessons; and that every quote, explained word and
stop really stands in the text. It does not listen: the words come from speech recognisers, and nobody has
confirmed them by ear (checked_by_ear must stay false until somebody has).
"""
from __future__ import annotations

import hashlib
import json
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import validate_human_talk as talk  # noqa: E402

ROOT = talk.ROOT
FOLDER = "assets/audio/human/nopea-puhe"
BANK = "learning/exercises/b1/exam-prep/fast-speech-v1.json"
KIND = "human_fast_speech"
MAX_SECONDS = 40                 # the passage is short: the learner holds two questions in mind and meets every stop in it
load = talk.load


def words(text: str) -> str:
    return " ".join(re.findall(r"[^\W_]+", text.lower()))


def source_problems(source: dict, other: dict) -> list[str]:
    """The same recording must have the same page, licence, speakers and bytes here and in the lessons."""
    bad = [f"{key} differs from the lesson passages" for key in ("work", "source_page", "license", "license_url", "publisher", "credit_uk") if source.get(key) != other.get(key)]
    files = other.get("source_files") or [{"file": other["source_file"], "sha256": other["source_sha256"], "bytes": other["source_bytes"]}]
    if source["source_files"] != files:
        bad.append("another source file than the lesson passages name")
    return bad


def overlaps(cuts: list[tuple[str, int, float, float, bool]]) -> list[str]:
    """Cuts of one recording: (id, part, from, to, whether it is one of these passages). A lesson next to a lesson is checked elsewhere."""
    cuts = sorted(cuts, key=lambda c: (c[1], c[2]))
    return [f"{a[0]} and {b[0]} share a place of the recording" for i, a in enumerate(cuts) for b in cuts[i + 1:]
            if a[1] == b[1] and (a[4] or b[4]) and b[2] < a[3] - .5]


def clip_problems(clip: dict, seconds: float) -> list[str]:
    bad, text = [], clip["text_fi"]
    said = f" {words(text)} "
    if clip["seconds"] != seconds:
        bad.append("the bank and the manifest give different lengths")
    if re.search(talk.FILLER, text, re.I):
        bad.append("the text leaves out fillers")
    if len(text) / seconds > talk.MAX_CHARS_PER_SECOND:
        bad.append("more text than anybody can say in this time")
    bad += [f"the quote «{q['evidence_fi']}» must stand in the text exactly once" for q in clip["questions"] if text.count(q["evidence_fi"]) != 1]
    bad += [f"«{g['term_fi']}» is explained but not said" for g in clip["glosses"] if not talk.word_in(g["term_fi"], text)]
    before, at = 0.0, -1
    for stop in clip["stops"]:
        line = words(" ".join(w["said_fi"] for w in stop["words"]))
        place = said.find(f" {line} ")
        if place < 0:
            bad.append(f"«{line}» is not said")
        elif place <= at:
            bad.append(f"«{line}»: the stops follow the talk")
        if not before < stop["to"] <= seconds + .05 or stop["from"] >= stop["to"]:
            bad.append(f"«{line}»: the times do not follow one another inside the passage")
        before, at = stop["to"], place
    return bad


def problems() -> list[str]:
    bad: list[str] = []
    manifest, sets = load(f"{FOLDER}/manifest.json"), load(BANK)["sets"]
    sources, items = {x["id"]: x for x in manifest["sources"]}, {x["id"]: x for x in manifest["items"]}
    clips = [c for s in sets for c in (s["main"], s["place"], s["delayed_check"]["clip"])]
    if manifest["checked_by_ear"] is not False or not manifest["captions_note_uk"]:
        bad.append("say who checked the text; checked_by_ear only when a person has listened")
    if {p.name for p in (ROOT / FOLDER).iterdir()} != {"manifest.json"} | {f"{i}.mp3" for i in items}:
        bad.append("files of the folder and rows of the manifest differ")
    if sorted(c["audio"] for c in clips) != sorted(x["path"] for x in items.values()):
        bad.append("every passage belongs to exactly one place of one set")
    for s in sources.values():
        other = load(s["other_passages"])
        bad += [f"{s['id']}: {p}" for p in source_problems(s, other)]
        cuts = [(x["id"], x.get("part", 1), x["start_seconds"], x["end_seconds"], own) for own, rows in ((True, [i for i in items.values() if i["source"] == s["id"]]), (False, other["items"])) for x in rows]
        bad += [f"{s['id']}: {p}" for p in overlaps(cuts)]
    library = {x["path"]: x for x in load(talk.captions.LIBRARY)["entries"] if x["kind"] == KIND}
    if set(library) != {x["path"] for x in items.values()}:
        bad.append("library.json does not list exactly these passages")
    for i, row in items.items():
        data, listed = (ROOT / row["path"]).read_bytes(), library.get(row["path"])
        if len(data) != row["bytes"] or hashlib.sha256(data).hexdigest() != row["sha256"]:
            bad.append(f"{i}: the file is not the one in the manifest")
        if abs(row["end_seconds"] - row["start_seconds"] - row["duration_seconds"]) > .2 or row["duration_seconds"] > MAX_SECONDS:
            bad.append(f"{i}: length does not match the cut, or the passage is too long")
        if row["source"] not in sources:
            bad.append(f"{i}: whose recording is it?")
        elif listed and (listed["duration_seconds"] != row["duration_seconds"] or listed["license"].replace("-", " ").replace("BY SA", "BY-SA") != sources[row["source"]]["license"]):
            bad.append(f"{i}: library.json gives another length or licence")
    seconds = {x["path"]: x["duration_seconds"] for x in items.values()}
    bad += [f"{c['id']}: {p}" for c in clips if c["audio"] in seconds for p in clip_problems(c, seconds[c["audio"]])]
    if (len(items), round(sum(x["duration_seconds"] for x in items.values()), 1), sum(x["bytes"] for x in items.values())) != (len(clips), manifest["total_seconds"], manifest["total_bytes"]):
        bad.append("the totals of the manifest are not the sums of its rows")
    return bad


def main() -> None:
    bad = problems()
    if bad:
        raise SystemExit("FAIL fast speech:\n" + "\n".join(f"  {b}" for b in bad))
    m, sets = load(f"{FOLDER}/manifest.json"), load(BANK)["sets"]
    stops = sum(len(c["stops"]) for s in sets for c in (s["main"], s["place"], s["delayed_check"]["clip"]))
    print(f"PASS: {len(sets)} sets, {len(m['items'])} passages of {len(m['sources'])} recordings, {m['total_seconds'] / 60:.1f} min, {m['total_bytes'] / 1e6:.1f} MB, {stops} stops")


if __name__ == "__main__":
    main()
