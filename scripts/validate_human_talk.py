#!/usr/bin/env python3
"""Check the passages of real conversations (LEARN listening, never EXAM material).

Each folder of SOURCES holds passages cut out of a publisher's own recording (aoe.fi), captions made for this app and
manifest.json with speakers, source, licence and the time of each cut. The lessons are
learning/exercises/b1/audio-long/human-talk-v1.json, their word explanations are in listening-glosses-v1.json.

This check needs no audio tools: files, sizes and hashes, credits, cuts that do not overlap, the order of the caption lines,
and that every quote, explained word and spoken form really stands in the captions. It does not listen: the words
come from speech recognisers, and nobody has confirmed them by ear (checked_by_ear must stay false until
somebody has).
"""
from __future__ import annotations

import hashlib
import json
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import validate_human_novellas as captions  # noqa: E402

ROOT = captions.ROOT
# folder -> page of the material and its licence, as the publisher gives them
SOURCES = {
    "assets/audio/human/tamk-keskustelu": ("https://aoe.fi/#/materiaali/4870", "CC BY 4.0"),
    "assets/audio/human/sotepeda-digitaidot": ("https://aoe.fi/#/materiaali/657", "CC BY-SA 4.0"),
    "assets/audio/human/miestamo-mattila": ("https://aoe.fi/#/materiaali/2606", "CC BY-SA 4.0"),
    "assets/audio/human/matikkakummit": ("https://aoe.fi/#/materiaali/1927", "CC BY-SA 4.0"),
    "assets/audio/human/yrittajan-matematiikka": ("https://aoe.fi/#/materiaali/1903", "CC BY-SA 4.0"),
    "assets/audio/human/oppimisen-pelot": ("https://aoe.fi/#/materiaali/1977", "CC BY-SA 4.0"),
    "assets/audio/human/puheterapeutin-tyo": ("https://aoe.fi/#/materiaali/6103", "CC BY 4.0"),
    "assets/audio/human/furman-taidot": ("https://aoe.fi/#/materiaali/2462", "CC BY 4.0"),
    "assets/audio/human/lammassaari-harrastus": ("https://aoe.fi/#/materiaali/2462", "CC BY 4.0"),
    "assets/audio/human/sinkkonen-lapset": ("https://aoe.fi/#/materiaali/2462", "CC BY 4.0"),
    "assets/audio/human/pesonen-matkailu": ("https://aoe.fi/#/materiaali/5297", "CC BY 4.0"),
    "assets/audio/human/peuhkuri-myynti": ("https://aoe.fi/#/materiaali/3124", "CC BY 4.0"),
    "assets/audio/human/pajari-ymparisto": ("https://aoe.fi/#/materiaali/4066", "CC BY 4.0"),
    "assets/audio/human/airaksinen-selkokieli": ("https://aoe.fi/#/materiaali/2946", "CC BY-SA 4.0"),
    "assets/audio/human/jatkotoimenpiteet": ("https://aoe.fi/#/materiaali/1061", "CC BY 4.0"),
    "assets/audio/human/moskeija-vierailu": ("https://aoe.fi/#/materiaali/4189", "CC BY-SA 4.0"),
    "assets/audio/human/kirkko-vierailu": ("https://aoe.fi/#/materiaali/4190", "CC BY-SA 4.0"),
    "assets/audio/human/leipomo-maatilalla": ("https://aoe.fi/#/materiaali/1406", "CC BY-SA 4.0"),
    "assets/audio/human/muhonen-viljelija": ("https://aoe.fi/#/materiaali/1420", "CC BY-SA 4.0"),
    "assets/audio/human/hartikainen-mansikkatila": ("https://aoe.fi/#/materiaali/1315", "CC BY-SA 4.0"),
    "assets/audio/human/saavutettava-opetus": ("https://aoe.fi/#/materiaali/5533", "CC BY-SA 4.0"),
    "assets/audio/human/opiskelijan-nakokulma": ("https://aoe.fi/#/materiaali/5532", "CC BY-SA 4.0"),
    "assets/audio/human/kieli-opetuksessa": ("https://aoe.fi/#/materiaali/5801", "CC BY-SA 4.0"),
    "assets/audio/human/opiskelu-ennen-ja-nyt": ("https://aoe.fi/#/materiaali/5802", "CC BY-SA 4.0"),
    "assets/audio/human/siivousfirma": ("https://aoe.fi/#/materiaali/1991", "CC BY-SA 4.0"),
    "assets/audio/human/suomea-ammattiin": ("https://aoe.fi/#/materiaali/3141", "CC BY-SA 4.0"),
    "assets/audio/human/synagoga-vierailu": ("https://aoe.fi/#/materiaali/1694", "CC BY-SA 4.0"),
    "assets/audio/human/puheluita-toista": ("https://aoe.fi/#/materiaali/4333", "CC BY 4.0"),
    "assets/audio/human/palvelutilanteita": ("https://aoe.fi/#/materiaali/595", "CC BY-SA 4.0"),
    "assets/audio/human/tyoelaman-puhetilanteet": ("https://aoe.fi/#/materiaali/2380", "CC BY-SA 4.0"),
    "assets/audio/human/yrittajan-tarina": ("https://aoe.fi/#/materiaali/1683", "CC BY-SA 4.0"),
    "assets/audio/human/kestava-matkailu": ("https://aoe.fi/#/materiaali/6280", "CC BY-SA 4.0"),
    "assets/audio/human/matkailuinnovaatiot": ("https://aoe.fi/#/materiaali/6281", "CC BY-SA 4.0"),
    "assets/audio/human/matkailun-vaikutukset": ("https://aoe.fi/#/materiaali/5132", "CC BY 4.0"),
    "assets/audio/human/tutkijan-tyo": ("https://aoe.fi/#/materiaali/6326", "CC BY-SA 4.0"),
    "assets/audio/human/oppimisvaikeus-aikuisena": ("https://aoe.fi/#/materiaali/1974", "CC BY-SA 4.0"),
}
BANK = "learning/exercises/b1/audio-long/human-talk-v1.json"
KIND = "human_spontaneous_conversation"
OLD_NEAR_WRITTEN = {"sama-juttu", "lahipiiri-mukaan", "yllattava-tyopaikka", "mika-innostaa"}   # before the lessons carried near_written
MAX_SECONDS = 75                 # an unscripted passage is heard several times, so it stays short
MAX_CHARS_PER_SECOND = 30        # ordinary speech is faster than a story read slowly
FILLER = r"(?<!\w)(niinkun?(?! pappi)|tota(?! (asiaa|tekstin|puolta|seinää)))(?!\w)"   # «tota asiaa» is the pronoun (tuota asiaa), «niinku pappi» is "like a priest"; neither is a filler
load = captions.load


def word_in(term: str, text: str, flags: int = 0) -> bool:
    return re.search(rf"(?<!\w){re.escape(term)}(?!\w)", text, flags) is not None


def caption_problems(lines, duration: float) -> list[str]:
    bad, before, last = [], (0, 0), 0.0
    for paragraph, line, start, end, text in lines:
        at = f"{paragraph}.{line}"
        if (paragraph, line) not in ((before[0], before[1] + 1), (before[0] + 1, 1)):
            bad.append(f"line {at} out of order")
        if start < last - .001 or end <= start or end > duration + .1:
            bad.append(f"line {at}: times do not follow one another inside the recording")
        elif len(text) / (end - start) > MAX_CHARS_PER_SECOND:
            bad.append(f"line {at}: too fast to be read")
        if re.search(FILLER, text, re.I):
            bad.append(f"line {at}: the captions leave out fillers")
        before, last = (paragraph, line), end
    return bad


def source_problems(folder: str, page: str, licence: str) -> list[str]:
    """One recording: rights, files of its folder, passages that do not overlap within one part of the recording."""
    bad, manifest = [], load(f"{folder}/manifest.json")
    items = manifest["items"]
    if manifest["license"] != licence or manifest["source_page"] != page or not manifest["speakers"]:
        bad.append("licence, source page or speakers of the conversation changed")
    if not all(manifest.get(k) for k in ("about_uk", "voice_uk", "credit_uk", "captions_note_uk")):
        bad.append("the learner must see whose voice it is and where the text comes from")
    if manifest["checked_by_ear"] is not False:
        bad.append("checked_by_ear: say so only when a person has listened")
    if {p.name for p in (ROOT / folder).iterdir()} != {"manifest.json"} | {f"{x['id']}{ext}" for x in items for ext in (".mp3", ".fi.vtt")}:
        bad.append("files of the folder and rows of the manifest differ")
    ordered = sorted(items, key=lambda x: (x.get("part", 1), x["start_seconds"]))
    for a, b in zip(ordered, ordered[1:]):
        if a.get("part", 1) == b.get("part", 1) and b["start_seconds"] < a["end_seconds"] - .5:
            bad.append(f"{a['id']} and {b['id']} overlap")
    return bad


def problems() -> list[str]:
    bad: list[str] = []
    lessons = load(BANK)["lessons"]
    items: dict[str, dict] = {}
    licence_of: dict[str, str] = {}
    voice_of: dict[str, str] = {}
    for folder, (page, licence) in SOURCES.items():
        bad += [f"{folder}: {p}" for p in source_problems(folder, page, licence)]
        for x in load(f"{folder}/manifest.json")["items"]:
            if x["id"] in items:
                bad.append(f"{x['id']}: two passages share an id")
            items[x["id"]], licence_of[x["path"]] = x, licence
            voice_of[x["path"]] = x.get("voice_uk") or load(f"{folder}/manifest.json")["voice_uk"]
    if sorted(x["recording_id"] for x in lessons) != sorted(items):
        bad.append("every passage has exactly one lesson")
    library = {x["path"]: x for x in load(captions.LIBRARY)["entries"] if x["kind"] == KIND}
    if set(library) != {x["path"] for x in items.values()}:
        bad.append("library.json does not list exactly these passages")
    bad += [f"library.json gives another licence for {path}" for path, row in library.items()
            if path in licence_of and row["license"].replace("-", " ").replace("BY SA", "BY-SA") != licence_of[path]]
    glosses = {x["lesson_id"]: x["glosses"] for x in load(captions.GLOSSES)["items"]}
    texts: dict[str, str] = {}
    for i, row in items.items():
        data = (ROOT / row["path"]).read_bytes()
        if len(data) != row["bytes"] or hashlib.sha256(data).hexdigest() != row["sha256"]:
            bad.append(f"{i}: the file is not the one in the manifest")
        if abs(row["end_seconds"] - row["start_seconds"] - row["duration_seconds"]) > .2 or row["duration_seconds"] > MAX_SECONDS:
            bad.append(f"{i}: length does not match the cut, or the passage is too long")
        if row["path"] in library and library[row["path"]]["duration_seconds"] != row["duration_seconds"]:
            bad.append(f"{i}: library.json gives another length")
        lines = captions.cues((ROOT / row["captions_path"]).read_text(encoding="utf-8"))
        bad += [f"{i}: {p}" for p in caption_problems(lines, row["duration_seconds"])]
        texts[i] = captions.spoken(lines)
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
                bad.append(f"{q['id']}: questions follow the conversation")
            at = text.find(q["evidence_fi"])
            if len(set(q["options_fi"])) != 3 or not 0 <= q["correct_index"] < 3:
                bad.append(f"{q['id']}: three different options and one key")
        if len(lesson["spoken_forms"]) < 3 and lesson.get("near_written") is not True and i not in OLD_NEAR_WRITTEN:
            bad.append(f"{i}: fewer than three spoken forms; say near_written when the speaker talks almost as one writes")
        for f in lesson["spoken_forms"]:
            if not word_in(f["said_fi"], text, re.I) or f["said_fi"] == f["written_fi"]:
                bad.append(f"{i}: «{f['said_fi']}» is not said, or is written the same way")
        acted = lesson["material_type"] == "rehearsed_conversation"
        if acted != bool(library.get(row["path"], {}).get("rehearsed")) or acted != ("розігран" in voice_of[row["path"]]):
            bad.append(f"{i}: a talk acted for a course is called acted in the lesson, the library and the line the learner reads")
        if not glosses.get(lesson["id"]):
            bad.append(f"{i}: no word explanations")
        bad += [f"{i}: «{g['term_fi']}» is explained but not said" for g in glosses.get(lesson["id"], []) if not word_in(g["term_fi"], text)]
    return bad


def main() -> None:
    bad = problems()
    if bad:
        raise SystemExit("FAIL human talk:\n" + "\n".join(f"  {b}" for b in bad))
    ms = [load(f"{f}/manifest.json") for f in SOURCES]
    print(f"PASS: {sum(len(m['items']) for m in ms)} passages of {len(ms)} real conversations, {sum(m['total_seconds'] for m in ms) / 60:.1f} min, "
          f"{sum(m['total_bytes'] for m in ms) / 1e6:.1f} MB, {sum(len(x['questions']) for x in load(BANK)['lessons'])} questions")


if __name__ == "__main__":
    main()
