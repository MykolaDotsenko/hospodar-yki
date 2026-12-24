#!/usr/bin/env python3
"""Check the longer passages of «Ставлення й натяк» (LEARN listening, never EXAM material).

assets/audio/human/asenne holds passages cut out of the publishers' own recordings (aoe.fi) and manifest.json with
source, licence and the time of each cut; the sets are learning/exercises/b1/exam-prep/stance-v1.json.

This check needs no audio tools: files, sizes and hashes; page, licence and credit of each source; no place of a
recording used twice; parts that follow one another to the end; that every quote and explained word stands in the text; and
that the words shown as «here the attitude is heard» stand only in the parts the key names. It does not listen: the words
come from speech recognisers, and nobody has confirmed them by ear (checked_by_ear must stay false until somebody has).
"""
from __future__ import annotations

import hashlib
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import validate_human_talk as talk  # noqa: E402

ROOT = talk.ROOT
FOLDER = "assets/audio/human/asenne"
BANK = "learning/exercises/b1/exam-prep/stance-v1.json"
KIND = "human_attitude_talk"
SECONDS = (25, 120)              # longer than a passage of «Швидка розмовна фінська», short enough for one attentive listening
load = talk.load


def source_problems(source: dict) -> list[str]:
    bad = []
    if not re.fullmatch(r"CC BY(-SA)? 4\.0", source["license"]) or source["license_url"] != f"https://creativecommons.org/licenses/{source['license'][3:-4].lower()}/4.0/":
        bad.append("a file is kept only under an open licence, with its address")
    if not re.fullmatch(r"https://aoe\.fi/#/materiaali/\d+", source["source_page"]):
        bad.append("which page is it from?")
    bad += [f"the credit does not name {what}" for what in (source["speakers"], source["publisher"], source["work"][:-7]) if what not in source["credit_uk"]]
    if not source["source_files"] or not all(re.fullmatch(r"[0-9a-f]{64}", f["sha256"]) and f["bytes"] > 0 for f in source["source_files"]):
        bad.append("which file was it cut from?")
    return bad


def overlaps(cuts: list[tuple[str, float, float]]) -> list[str]:
    """Cuts of one recording: (id, from, to). The learner meets no place twice."""
    cuts = sorted(cuts, key=lambda c: c[1])
    return [f"{a[0]} and {b[0]} share a place of the recording" for i, a in enumerate(cuts) for b in cuts[i + 1:] if b[1] < a[2] - .5]


def clip_problems(clip: dict, seconds: float) -> list[str]:
    bad, parts = [], clip["parts"]
    text = " ".join(p["text_fi"] for p in parts)
    if clip["seconds"] != seconds or parts[0]["from"] != 0 or parts[-1]["to"] != seconds or any(a["to"] != b["from"] for a, b in zip(parts, parts[1:])):
        bad.append("the parts do not cover the recording from its start to its end")
    if re.search(talk.FILLER, text, re.I):
        bad.append("the text leaves out fillers")
    bad += [f"part {i}: more text than anybody can say in this time" for i, p in enumerate(parts, 1) if len(p["text_fi"]) / (p["to"] - p["from"]) > talk.MAX_CHARS_PER_SECOND]
    bad += [f"the quote «{q['evidence_fi']}» must stand in the text exactly once" for q in clip["questions"] if text.count(q["evidence_fi"]) != 1]
    bad += [f"«{g['term_fi']}» is explained but not said" for g in clip["glosses"] if not talk.word_in(g["term_fi"], text)]
    for cue in clip["cues"]:
        if [i for i, p in enumerate(parts) if cue["fi"] in p["text_fi"]] not in [[i] for i in clip["place"]["right"]]:
            bad.append(f"«{cue['fi']}» must stand in one part, and the key must name that part")
    return bad


def problems() -> list[str]:
    bad: list[str] = []
    manifest, sets = load(f"{FOLDER}/manifest.json"), load(BANK)["sets"]
    sources, items = {x["id"]: x for x in manifest["sources"]}, {x["id"]: x for x in manifest["items"]}
    clips = [c for s in sets for c in (s["main"], s["delayed_check"]["clip"])]
    if manifest["checked_by_ear"] is not False or not manifest["captions_note_uk"]:
        bad.append("say who checked the text; checked_by_ear only when a person has listened")
    if {p.name for p in (ROOT / FOLDER).iterdir()} != {"manifest.json"} | {f"{i}.mp3" for i in items}:
        bad.append("files of the folder and rows of the manifest differ")
    if sorted(c["audio"] for c in clips) != sorted(x["path"] for x in items.values()):
        bad.append("every passage belongs to exactly one place of one set")
    for s in sources.values():
        bad += [f"{s['id']}: {p}" for p in source_problems(s) + overlaps([(x["id"], x["start_seconds"], x["end_seconds"]) for x in items.values() if x["source"] == s["id"]])]
    path = {x["path"]: x for x in items.values()}
    for s in sets:
        who = [sources[path[c["audio"]]["source"]]["speakers"] for c in (s["main"], s["delayed_check"]["clip"]) if c["audio"] in path]
        if len(set(who)) != 2:
            bad.append(f"{s['id']}: a week later another person speaks")
    library = {x["path"]: x for x in load(talk.captions.LIBRARY)["entries"] if x["kind"] == KIND}
    if set(library) != set(path):
        bad.append("library.json does not list exactly these passages")
    for i, row in items.items():
        data, listed = (ROOT / row["path"]).read_bytes(), library.get(row["path"])
        if len(data) != row["bytes"] or hashlib.sha256(data).hexdigest() != row["sha256"]:
            bad.append(f"{i}: the file is not the one in the manifest")
        if abs(row["end_seconds"] - row["start_seconds"] - row["duration_seconds"]) > .2 or not SECONDS[0] <= row["duration_seconds"] <= SECONDS[1]:
            bad.append(f"{i}: length does not match the cut, or is not that of a longer passage")
        if row["source"] not in sources:
            bad.append(f"{i}: whose recording is it?")
        elif listed and (listed["duration_seconds"] != row["duration_seconds"] or listed["license"].replace("-", " ").replace("BY SA", "BY-SA") != sources[row["source"]]["license"]):
            bad.append(f"{i}: library.json gives another length or licence")
    bad += [f"{c['id']}: {p}" for c in clips if c["audio"] in path for p in clip_problems(c, path[c["audio"]]["duration_seconds"])]
    if (len(items), round(sum(x["duration_seconds"] for x in items.values()), 1), sum(x["bytes"] for x in items.values())) != (len(clips), manifest["total_seconds"], manifest["total_bytes"]):
        bad.append("the totals of the manifest are not the sums of its rows")
    return bad


def main() -> None:
    bad = problems()
    if bad:
        raise SystemExit("FAIL attitude talks:\n" + "\n".join(f"  {b}" for b in bad))
    m, sets = load(f"{FOLDER}/manifest.json"), load(BANK)["sets"]
    print(f"PASS: {len(sets)} sets, {len(m['items'])} passages of {len(m['sources'])} recordings, {m['total_seconds'] / 60:.1f} min, {m['total_bytes'] / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
