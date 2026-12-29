#!/usr/bin/env python3
"""Check «Справжня фінська» (LEARN, never EXAM material): short passages of real speech and real texts, two questions each.

assets/audio/human/real-finnish holds passages cut out of the publishers' own recordings (aoe.fi) and manifest.json with
source, licence, credit and the time of each cut; the themes are learning/exercises/b1/mixed/real-finnish-v1.json.

Needs no audio tools: files, sizes and hashes; the source of each cut is described as every other folder of the same
recording describes it; no place of a recording used twice anywhere in the app; every quote stands in its text and its
time lies inside the recording. It does not listen: nobody has confirmed the words by ear (checked_by_ear stays false).
"""
from __future__ import annotations

import hashlib
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import validate_human_talk as talk  # noqa: E402
from validate_fast_speech import overlaps  # noqa: E402

ROOT, load = talk.ROOT, talk.load
FOLDER = "assets/audio/human/real-finnish"
BANK = "learning/exercises/b1/mixed/real-finnish-v1.json"
KIND = "human_real_finnish"
LICENCES = {"CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/", "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/"}


def elsewhere() -> tuple[dict[str, dict], list[tuple[str, str, float, float, bool]]]:
    """What the other folders of human speech say: each source file with its licence and page, and every cut of it."""
    files, cuts = {}, []
    for path in sorted((ROOT / "assets/audio/human").glob("*/manifest.json")):
        folder = path.parent.relative_to(ROOT).as_posix()
        if folder == FOLDER:
            continue
        m = load(f"{folder}/manifest.json")
        for s in m.get("sources") or [m]:
            named = s.get("source_files") or []
            for f in named:
                files[f["file"]] = {**f, "license": s.get("license"), "page": s.get("source_page")}
            for x in m.get("items", []):
                if m.get("sources") and x.get("source") != s["id"] or "start_seconds" not in x or not named:
                    continue
                cuts.append((x["id"], named[x.get("part", 1) - 1]["file"], x["start_seconds"], x["end_seconds"], False))
    return files, cuts


def piece_problems(piece: dict, seconds: float | None) -> list[str]:
    bad, text = [], piece["text_fi"]
    if seconds is not None and re.search(talk.FILLER, text, re.I):
        bad.append("the text leaves out fillers")
    if seconds is not None and len(text) / seconds > talk.MAX_CHARS_PER_SECOND:
        bad.append("more text than anybody can say in this time")
    for q in piece["questions"]:
        if text.count(q["evidence_fi"]) != 1:
            bad.append(f"the quote «{q['evidence_fi']}» must stand in the text exactly once")
        if (seconds is None) != ("span" not in q):
            bad.append("a place in time belongs to a recording, and every question about one has it")
        elif seconds is not None and not 0 <= q["span"][0] < q["span"][1] <= seconds + .05:
            bad.append(f"the place {q['span']} is not inside the recording")
    bad += [f"«{g['term']}» is explained but not said" for g in piece["glosses"] if not talk.word_in(g["term"], text)]
    return bad


def problems() -> list[str]:
    bad: list[str] = []
    manifest, bank = load(f"{FOLDER}/manifest.json"), load(BANK)
    items = {x["id"]: x for x in manifest["items"]}
    pieces = [p for t in bank["themes"] for p in t["pieces"] + t["delayed_check"]["pieces"]]
    heard = [p for p in pieces if p["kind"] == "hear"]
    if manifest["checked_by_ear"] is not False:
        bad.append("checked_by_ear only when a person has listened")
    if {p.name for p in (ROOT / FOLDER).iterdir()} != {"manifest.json"} | {f"{i}.mp3" for i in items}:
        bad.append("files of the folder and rows of the manifest differ")
    if sorted(p["source_id"] for p in heard) != sorted(items):
        bad.append("every recording belongs to exactly one piece")
    if bank["texts_source"]["license"] not in LICENCES or bank["texts_source"]["license_url"] != LICENCES[bank["texts_source"]["license"]]:
        bad.append("the texts need an open licence and its address")
    files, cuts = elsewhere()
    library = {x["path"]: x for x in load(talk.captions.LIBRARY)["entries"] if x["kind"] == KIND}
    if set(library) != {x["path"] for x in items.values()}:
        bad.append("library.json does not list exactly these passages")
    for i, x in items.items():
        data, listed, known = (ROOT / x["path"]).read_bytes(), library.get(x["path"]), files.get(x["source_file"]["file"])
        if len(data) != x["bytes"] or hashlib.sha256(data).hexdigest() != x["sha256"]:
            bad.append(f"{i}: the file is not the one in the manifest")
        if abs(x["end_seconds"] - x["start_seconds"] - x["duration_seconds"]) > .2:
            bad.append(f"{i}: length does not match the cut")
        if LICENCES.get(x["license"]) != x["license_url"] or not x["credit_uk"] or not x["source_page"].startswith("https://aoe.fi/"):
            bad.append(f"{i}: licence, credit or page of the source is missing")
        if known and (known["license"], known["page"], known["sha256"], known["bytes"]) != (x["license"], x["source_page"], x["source_file"]["sha256"], x["source_file"]["bytes"]):
            bad.append(f"{i}: another folder describes the same recording differently")
        if listed and (listed["duration_seconds"], listed["license"]) != (x["duration_seconds"], x["license"].replace(" ", "-")):
            bad.append(f"{i}: library.json gives another length or licence")
    own = [(i, x["source_file"]["file"], x["start_seconds"], x["end_seconds"], True) for i, x in items.items()]
    bad += overlaps([c for c in cuts if c[1] in {o[1] for o in own}] + own)
    bad += [f"{p['id']}: {b}" for p in pieces for b in piece_problems(p, items[p["source_id"]]["duration_seconds"] if p["kind"] == "hear" else None)]
    if (round(sum(x["duration_seconds"] for x in items.values()), 2), sum(x["bytes"] for x in items.values())) != (manifest["total_seconds"], manifest["total_bytes"]):
        bad.append("the totals of the manifest are not the sums of its rows")
    return bad


def main() -> None:
    bad = problems()
    if bad:
        raise SystemExit("FAIL real Finnish:\n" + "\n".join(f"  {b}" for b in bad))
    m, themes = load(f"{FOLDER}/manifest.json"), load(BANK)["themes"]
    print(f"PASS: {len(themes)} themes, {len(m['items'])} passages of {len({x['source_file']['file'] for x in m['items']})} recordings, {m['total_seconds'] / 60:.1f} min, {m['total_bytes'] / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
