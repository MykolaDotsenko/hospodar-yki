#!/usr/bin/env python3
"""Write (or refresh) the editor-check markers of one round (owner decision 19.12.2026, learning/editor-checks.json).

An editor check is a language editor's proofreading round that the owner accepted — never an S2 teacher's review. Its
marker on a stored unit is only {schema, round, content_hash}: the unit then has no draft note and reaches release builds
(owner decisions 19.12.2026), it never becomes `s2_reviewed`/`published`, and any later edit of the unit makes the hash stale
(scripts/validate_content_publication.py fails until the unit is checked again or the marker is removed).

A unit gets the marker when its file is in the round's `files` (and, if the round lists `units`, it is one of them), it
is not in the round's `unchecked` list, it is not an
EXAM item (owner decision 20.12.2026: R08 drafts are proofread like any other LEARN unit). Units of the synthetic training
recordings get it only when their transcript and questions are word for word the theme or reading-bank text that was
checked. Markers of this round on units that no longer qualify are removed.

Usage: python3 scripts/apply_editor_check.py --round 2026-12-19 [--dry-run]
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from validate_content_publication import EDITOR_CHECK_SCHEMA, EDITOR_ROUNDS_FILE, content_hash, editor_rounds  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
B1 = "learning/exercises/b1"
EXAM_FILE = f"{B1}/exam-patterns/mini-rehearsals-v1.json"
NEVER: set[str] = set()          # owner decision 20.12.2026: every LEARN file may be proofread, R08 included
TRAINING = f"{B1}/audio-training/index.json"

# Mirrors the banks of apps/web/src/content/reviewBanks.ts (editor-check.test.ts checks that every LEARN unit there is
# either marked or listed as unchecked, so a drift between the two lists fails a test).
ROWS: dict[str, object] = {
    f"{B1}/grammar/contextual-cloze.json": "exercises",
    f"{B1}/grammar/r08-meaning-stems-original-drafts.json": "exercises",
    f"{B1}/grammar/r08-new-sentences-v1.json": "items",
    f"{B1}/grammar/structured-input-v1.json": "sets",
    f"{B1}/grammar/stem-forms-v1.json": "sets",
    "learning/exercises/grammar/path/grammar-path-v1.json": "rules",
    "learning/exercises/grammar/path/grammar-path-again-v1.json": "rules",
    "learning/exercises/grammar/near/near-sets-v1.json": "sets",
    "learning/exercises/grammar/sentences/whole-sentences-v1.json": "sets",
    "learning/exercises/grammar/sentences/base-check-v1.json": "stages",
    "learning/exercises/games/courier-v1.json": "trips",
    "learning/exercises/games/room-v1.json": "rooms",
    "learning/exercises/games/faces-v1.json": "tasks",
    "learning/exercises/games/cafe-v1.json": "tasks",
    "learning/exercises/games/who-is-who-v1.json": "puzzles",
    "learning/exercises/games/words-told-v1.json": ["riddles", "words"],
    "learning/exercises/games/game-lines-v1.json": "sets",
    f"{B1}/grammar/verb-government-v1.json": "sets",
    f"{B1}/grammar/object-case-v1.json": "sets",
    f"{B1}/grammar/place-cases-v1.json": "sets",
    f"{B1}/grammar/again-words-v1.json": "sets",
    f"{B1}/grammar/link-ideas-v1.json": "sets",
    f"{B1}/grammar/word-parts-v1.json": "sets",
    f"{B1}/listening/sound-length-v1.json": "sets",
    f"{B1}/listening/voice-sentences-v1.json": "sets",
    f"{B1}/listening/short-recordings-v1.json": "sets",
    f"{B1}/speaking/told-stories-v1.json": "sets",
    f"{B1}/speaking/phone-calls-v1.json": "sets",
    f"{B1}/speaking/deals-v1.json": "sets",
    f"{B1}/scenarios/matters-v1.json": "items",
    f"{B1}/exam-prep/writing-tasks-v1.json": "sets",
    f"{B1}/exam-prep/letter-phrases-v1.json": "sets",
    f"{B1}/exam-prep/from-own-to-general-v1.json": "sets",
    f"{B1}/exam-prep/speaking-tasks-v1.json": "sets",
    f"{B1}/exam-prep/listen-twice-v1.json": "sets",
    f"{B1}/exam-prep/several-texts-v1.json": "sets",
    f"{B1}/exam-prep/two-views-v1.json": "sets",
    f"{B1}/exam-prep/thought-line-v1.json": "sets",
    f"{B1}/mixed/real-finnish-v1.json": "themes",
    f"{B1}/exam-prep/fast-speech-v1.json": "sets",
    f"{B1}/exam-prep/stance-v1.json": "sets",
    f"{B1}/exam-prep/two-listeners-v1.json": "sets",
    f"{B1}/exam-prep/timed-training-v1.json": "sets",
    f"{B1}/listening/video-scenes-v1.json": "scenes",
    f"{B1}/long-texts/long-texts-v1.json": "items",
    f"{B1}/grammar/corpus-discovery-v1.json": "sets",
    f"{B1}/grammar/corpus-collocations-v1.json": "sets",
    f"{B1}/grammar/corpus-spoken-v1.json": "sets",
    f"{B1}/high-yield/paraphrase-drills.json": "items",
    f"{B1}/high-yield/speaking-reaction-bank.json": "items",
    f"{B1}/high-yield/speech-acts-v1.json": "items",
    f"{B1}/high-yield/opinion-argumentation-v1.json": "items",
    "knowledge/dictionaries/b1/contextual-chunks-v1.json": "items",
    "knowledge/dictionaries/b1/rektio-v1.json": "items",
    "knowledge/dictionaries/b1/object-words-v1.json": "items",
    "knowledge/dictionaries/b1/theme-words-v1.json": "items",
    "knowledge/dictionaries/b1/instruction-words-v1.json": "items",
    "knowledge/dictionaries/b1/core-words-v1.json": "items",
    "knowledge/dictionaries/b1/live-phrases-v1.json": "items",
    "knowledge/dictionaries/fi/form-meanings-v1.json": "items",
    "knowledge/dictionaries/fi/short-meanings-v1.json": "items",
    f"{B1}/contextual/dialogues-v1.json": "items",
    f"{B1}/contextual/negotiation-moves-v1.json": None,
    f"{B1}/contextual/reading-pack-v1.json": "items",
    f"{B1}/contextual/reading-glosses-v1.json": "items",
    f"{B1}/reading-library/graded-reading-v1.json": "items",
    f"{B1}/high-yield/writing-repair-clinic.json": "items",
    f"{B1}/high-yield/own-text-cues-v1.json": "items",
    f"{B1}/high-yield/text-check-notes-v1.json": "items",
    f"{B1}/high-yield/peer-review-prompts-v1.json": None,
    f"{B1}/audio-long/lessons.json": "lessons",
    f"{B1}/audio-long/course-lessons-v1.json": "lessons",
    f"{B1}/held-out/listening-checks-v1.json": "lessons",
    f"{B1}/held-out/grammar-checks-v1.json": "items",
    f"{B1}/audio-long/human-novellas-v1.json": "lessons",
    f"{B1}/audio-long/human-talk-v1.json": "lessons",
    "learning/plans/course-v1.json": "items",
    "learning/plans/yki-parts-v1.json": "items",
    f"{B1}/audio-long/listening-glosses-v1.json": "items",
    "learning/exercises/grammar/tenses/lessons.json": ["exercises", "lessons"],
    "learning/exercises/grammar/time-and-clock/lessons.json": ["exercises", "examples"],
    "learning/exercises/video/exercises.json": "items",
    "learning/exercises/video/video-lessons-v1.json": "lessons",
    f"{B1}/masterclasses/lessons.json": "lessons",
    "sources/audio/oph-adult-spoken-finnish-2026-10.json": "items",
    "sources/learning/a2-b1-verified-source-missions-2026-10.json": "items",
    "sources/audio/authentic-dialogues-2026-10.json": "items",
    "sources/youtube/youtube-video-missions-2026-12.json": "items",
    "sources/youtube/youtube-catalog.json": "items",
    "sources/publishers/publisher-episode-catalog.json": "items",
    f"{B1}/grammar/ftb-frequency-cloze-v1.json": "items",
    TRAINING: "lessons",
    f"{B1}/audio-long/human-stories.json": "items",
    "learning/exercises/a1/image-led/lessons.json": "items",
    "learning/exercises/a1/image-led/photo-words-v1.json": "items",
    "learning/exercises/a1/image-led/photo-situations-v1.json": "items",
    f"{B1}/diagnostics/baseline-v1.json": ["reading", "listening", "writing", "speaking"],
    f"{B1}/diagnostics/start-step-v1.json": ["texts", "lessons"],
    f"{B1}/exam-patterns/practice-forms-v2.json": ["reading", "listening", "writing", "speaking"],
    f"{B1}/exam-patterns/answer-review-v1.json": "items",
    f"{B1}/exam-patterns/exam-voice-v1.json": "items",
    **{f"{B1}/exam-patterns/full-sets/set-{n:02d}.json": ["reading", "listening", "writing", "speaking"] for n in range(1, 11)},
    f"{B1}/grammar/delayed-transfer-v1.json": "items",
    f"{B1}/high-yield/reading-inference-bank.json": "items",
    f"{B1}/audio-training/librivox-human.json": "items",
    "learning/exercises/a1/audio-visual/lessons.json": "items",
}
THEME_PARTS = ("reading", "listening", "speaking", "writing", "chunks")
# Nodes a learner sees beside a unit although they carry no id of their own (the clock examples): marked by position.
ID_FREE_KEYS = {"examples"}


def load(rel: str):
    return json.loads((ROOT / rel).read_text(encoding="utf-8"))


def unit_id(x) -> str:
    return str(x.get("id") or x.get("lesson_id") or x.get("task_id") or "") if isinstance(x, dict) else ""


EXAM_IDS = {s["item_id"] for b in load(EXAM_FILE)["blueprints"] for s in b["skill_blocks"]}


def has_exam(v) -> bool:
    if isinstance(v, list):
        return any(has_exam(x) for x in v)
    if not isinstance(v, dict):
        return False
    if any(isinstance(v.get(k), str) and v[k] in EXAM_IDS for k in ("id", "lesson_id", "task_id", "item_id")):
        return True
    return any(has_exam(x) for x in v.values())


def units_of(rel: str, doc, keep_exam: bool = False) -> list[tuple[str, dict]]:
    """(label, node) of every stored unit of a file — label is the unit id, or key[index] for an id-free node. EXAM
    rehearsal items are left out unless `keep_exam` (a round marks them only when its `units` names them)."""
    skip = (lambda x: False) if keep_exam else has_exam
    if "/themes/" in rel:
        cands = [doc[k] if not isinstance(doc[k], list) else None for k in ("reading", "listening")]
        out = [x for x in cands if x]
        for k in ("speaking", "writing", "chunks"):
            out += doc[k]
        return [(unit_id(x), x) for x in out if isinstance(x, dict) and unit_id(x) and not skip(x)]
    key = ROWS[rel]
    keys = [key] if isinstance(key, str) else key if isinstance(key, list) else []
    out: list[tuple[str, dict]] = []
    if key is None:
        return [(unit_id(doc), doc)] if not skip(doc) else []
    for k in keys:
        v = doc.get(k)
        rows = v if isinstance(v, list) else [v]
        for i, x in enumerate(rows):
            if not isinstance(x, dict) or skip(x):
                continue
            label = unit_id(x) or (f"{k}[{i}]" if k in ID_FREE_KEYS else "")
            if label:
                out.append((label, x))
    return out


def theme_texts() -> dict[str, dict]:
    """Theme file id -> {notice, dialogue} transcript and questions, to compare the training recordings against."""
    out = {}
    for p in sorted((ROOT / B1 / "themes").glob("*.json")):
        t = json.loads(p.read_text(encoding="utf-8"))
        out[f"{B1}/themes/{p.name}"] = {
            "informational_monologue": (t["reading"]["text_fi"], t["reading"]["questions"]),
            "one_voice_dialogue_script": ("\n\n".join(x["text_fi"] for x in t["listening"]["turns"]), t["listening"]["questions"]),
        }
    return out


def same_questions(a: list, b: list) -> bool:
    keep = ("id", "prompt_fi", "statement_fi", "options", "options_fi", "correct_index", "answer", "explanation_uk", "evidence_fi")
    return [{k: q.get(k) for k in keep} for q in a] == [{k: q.get(k) for k in keep} for q in b]


def training_matches(lesson: dict, themes: dict, inference: dict) -> bool:
    src = lesson.get("original_content_path", "")
    if src in themes:
        pair = themes[src].get(lesson.get("category"))
        return bool(pair) and lesson.get("transcript_fi") == pair[0] and same_questions(lesson.get("questions", []), pair[1])
    if src.endswith("reading-inference-bank.json"):
        item = inference.get(lesson["id"].removesuffix("-audio"))
        return bool(item) and lesson.get("transcript_fi") == item.get("text_fi")
    return False


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--round", required=True)
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    rounds, errors = editor_rounds(ROOT)
    if errors or a.round not in rounds:
        print("\n".join(errors) or f"round {a.round} is not in {EDITOR_ROUNDS_FILE}", file=sys.stderr)
        return 1
    r = rounds[a.round]
    covered = set(r.get("files", []))
    unchecked = {(u["file"], u["id"]) for u in r.get("unchecked", [])}
    # A round may name the units it checked (a later round over a few new units of a file an earlier round covered);
    # then only those are marked and the earlier round's markers in the same file stay as they are.
    only = {(u["file"], u["id"]) for u in r["units"]} if isinstance(r.get("units"), list) else None
    # Units a later round names belong to that round: re-running an earlier round never relabels them. A later round
    # (lower in the file) that names a unit again — a re-check after an edit — takes the unit over.
    order = list(rounds)
    later = order[order.index(a.round) + 1:]
    claimed = {(u["file"], u["id"]) for rid in later for o in [rounds[rid]] if isinstance(o.get("units"), list) for u in o["units"]}
    themes = theme_texts()
    inference = {x["id"]: x for x in load(f"{B1}/high-yield/reading-inference-bank.json")["items"]}
    files = sorted(set(ROWS) | set(themes))
    marked = removed = 0
    for rel in files:
        if rel in NEVER:
            continue
        doc = load(rel)
        changed = False
        for label, node in units_of(rel, doc, keep_exam=True):
            # An EXAM rehearsal item is marked only by a round that names it (never by a whole-file round).
            exam_ok = not has_exam(node) or (only is not None and (rel, label) in only)
            want = exam_ok and rel in covered and (only is None or (rel, label) in only) and (rel, label) not in claimed and (rel, label) not in unchecked and (rel != TRAINING or training_matches(node, themes, inference))
            mine = isinstance(node.get("editor_check"), dict) and node["editor_check"].get("round") == a.round
            if want:
                mark = {"schema": EDITOR_CHECK_SCHEMA, "round": a.round, "content_hash": content_hash(node)}
                if node.get("editor_check") != mark:
                    node["editor_check"] = mark; changed = True; marked += 1
            elif mine:
                del node["editor_check"]; changed = True; removed += 1
        if changed and not a.dry_run:
            write(rel, doc)
    print(f"round {a.round}: {marked} markers written or refreshed, {removed} removed{' (dry run)' if a.dry_run else ''}")
    return 0


def write(rel: str, doc) -> None:
    """Keep the file's own layout: indent-2 files are rewritten; a file in another layout gets its root marker as one line."""
    path = ROOT / rel
    raw = path.read_text(encoding="utf-8")
    nl = "\n" if raw.endswith("\n") else ""
    if json.dumps(json.loads(raw), ensure_ascii=False, indent=2) + nl == raw:
        path.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + nl, encoding="utf-8")
        return
    # Only a root unit can be marked in a hand-formatted file (peer-review-prompts-v1.json): one line after its id.
    mark = doc.get("editor_check")
    without = re.sub(r'\n  "editor_check": \{[^\n]*\},', "", raw)
    if mark is not None:
        line = '\n  "editor_check": ' + json.dumps(mark, ensure_ascii=False) + ","
        without = re.sub(r'(\n  "id": "[^"\n]+",)', lambda m: m.group(1) + line, without, count=1)
    if json.loads(without) != doc:
        raise SystemExit(f"{rel}: hand-formatted file has a marker below its root; refusing to rewrite")
    path.write_text(without, encoding="utf-8")


if __name__ == "__main__":
    raise SystemExit(main())
