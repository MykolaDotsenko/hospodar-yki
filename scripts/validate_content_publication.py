#!/usr/bin/env python3
"""Content publication gate (docs/28 §10 task 1, QL-01, LE-13, AC-59).

A learning item may be treated as reviewed/published ONLY if it carries a complete
`review_card` (schema `hospodar-review-card-v1`, see docs/guides/CONTENT-AUTHORING.md):
human S2 decision, level, skill, communicative outcome, source + redistributable licence,
reviewed answer variants / transcript, version and a content hash of the reviewed item.

    python3 scripts/validate_content_publication.py           # check (CI)
    python3 scripts/validate_content_publication.py --hash FILE ITEM_ID   # print hash for a card
    echo '[{"file": F, "id": I}]' | python3 scripts/validate_content_publication.py --hash-items   # many, as JSON

Fails when:
  * any review/status field claims approval/publication without a valid card;
  * a card is incomplete, uses a non-redistributable licence, or its content_hash no longer
    matches the item (edited after review -> must be re-reviewed);
  * a card says published while a field on the same item still says pending / script-only /
    not valid for assessment;
  * a draft card records a reviewer's return without the reviewer, date, category or reason;
  * an item carries an `editor_check` marker (owner decision 19.12.2026: an AI language editor's pass, accepted by the
    owner — NOT an S2 review) whose round is not registered in learning/editor-checks.json with the role
    `ai_language_editor`, or whose content_hash no longer matches the item (edited after the check -> check it again
    or remove the marker). An editor check never backs an approval claim and never makes an item reviewed or published.
Static only: it cannot prove that the named reviewer exists or that the Finnish is correct.
"""
from __future__ import annotations

import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
# Mission catalogs in sources/ whose original Finnish task texts learners see (apps/web «Місії із зовнішніми джерелами»):
# reviewed and published like any content file. The publisher material they point to is never copied.
REVIEWABLE_SOURCE_CATALOGS = ("sources/audio/oph-adult-spoken-finnish-2026-10.json",
                              "sources/learning/a2-b1-verified-source-missions-2026-10.json",
                              "sources/audio/authentic-dialogues-2026-10.json",
                              "sources/youtube/youtube-video-missions-2026-12.json",
                              # Media library: the questions under each YouTube link and the task after each Yle episode
                              "sources/youtube/youtube-catalog.json",
                              "sources/publishers/publisher-episode-catalog.json")
CONTENT_GLOBS = ("learning/exercises/**/*.json", "knowledge/dictionaries/**/*.json",
                 "learning/plans/course-v1.json",      # the course by themes: its texts are proofread too, so an edited step needs a new marker
                 "learning/plans/yki-parts-v1.json",   # «Підготовка до YKI»: what is confirmed about each exam part, in the learner's words
                 *REVIEWABLE_SOURCE_CATALOGS)
SCHEMA = "hospodar-review-card-v1"
STATUSES = {"draft", "s2_reviewed", "published", "withdrawn"}
REVIEWED = {"s2_reviewed", "published"}
LEVELS = {"A1.3", "A2.1", "A2.2", "B1.1", "B1.2", "B2.1"}
SKILLS = {"reading", "listening", "writing", "speaking", "grammar", "vocabulary"}
SOURCE_KINDS = {"project_original", "licensed", "public_domain"}
REDISTRIBUTABLE = {"project_original", "CC0-1.0", "CC-BY-4.0", "CC-BY-SA-4.0", "CC-BY-3.0",
                   "CC-BY-SA-3.0", "public-domain"}
CLAIM = re.compile(r"(^|_)(approved|published|s2_reviewed|s2_approved|teacher_approved|reviewed_ok)($|_)", re.I)
NEGATION = re.compile(r"pending|not|never|unverified|draft|needs|without|until", re.I)
BLOCKING_VALUES = re.compile(r"pending|script_only|not_valid|unverified|needs_|draft", re.I)
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
# Editor check (owner decision 19.12.2026): see learning/editor-checks.json and docs/guides/CONTENT-AUTHORING.md.
EDITOR_CHECK_SCHEMA = "hospodar-editor-check-v1"
EDITOR_ROUNDS_SCHEMA = "hospodar-editor-checks-v1"
EDITOR_ROUNDS_FILE = "learning/editor-checks.json"
EDITOR_ROLE = "ai_language_editor"
EDITOR_SCOPES = {"finnish", "answer_keys", "ukrainian", "audio_text_match"}
EDITOR_ROUND_ID = re.compile(r"^\d{4}-\d{2}-\d{2}(-[a-z0-9]+)?$")
RETURN_CATEGORIES = {"key", "finnish", "meaning", "level", "ukrainian", "audio", "rights", "other"}
REVIEWER_ID = re.compile(r"[A-Za-z0-9_.-]{2,64}")


def _shared_numbers(v):
    """Integral floats are written as integers, as JavaScript does (the S2 reviewer workspace hashes in the browser:
    packages/domain/src/review.ts canonicalReviewJson). Non-integers below 1e-4 print differently in the two languages,
    so they are refused rather than hashed inconsistently."""
    if isinstance(v, float):
        if v != v or v in (float("inf"), float("-inf")):
            raise ValueError("non-finite number in content")
        if v.is_integer():
            return int(v)
        if abs(v) < 1e-4:
            raise ValueError(f"number {v!r} has no shared canonical form")
        return v
    if isinstance(v, dict):
        return {k: _shared_numbers(x) for k, x in v.items()}
    if isinstance(v, list):
        return [_shared_numbers(x) for x in v]
    return v


# An item's own review-status markers are metadata about the review, not content a learner sees. They are left out of
# the hash, so publishing (which turns "pending…" into the approved value) keeps the hash the S2 reviewer approved.
# Mirrored by REVIEW_MARKER_KEYS in packages/domain/src/review.ts.
REVIEW_MARKER_KEYS = ("teacher_review", "teacher_audio_review", "linguistic_review", "quality_status", "review_status",
                      "meaning_review_status", "answerKeyReviewed")


def content_hash(item: dict) -> str:
    body = _shared_numbers({k: v for k, v in item.items()
                            if k not in ("review_card", "editor_check") and k not in REVIEW_MARKER_KEYS})
    canonical = json.dumps(body, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return "sha256:" + hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def is_claim(key: str, value) -> bool:
    return (("review" in key or "status" in key) and isinstance(value, str)
            and bool(CLAIM.search(value)) and not NEGATION.search(value))


def card_errors(item: dict) -> list[str]:
    card = item.get("review_card")
    if not isinstance(card, dict):
        return ["missing review_card"]
    e: list[str] = []
    if card.get("schema") != SCHEMA:
        e.append(f"schema must be {SCHEMA}")
    status = card.get("status")
    if status not in STATUSES:
        e.append(f"status must be one of {sorted(STATUSES)}")
    if status not in REVIEWED:
        rev = card.get("s2_review") or {}
        if status == "draft" and rev.get("decision") == "returned":   # a reviewer's return must say who, when and why
            if rev.get("reviewer_role") != "S2_teacher" or not REVIEWER_ID.fullmatch(str(rev.get("reviewer_id", ""))):
                e.append("returned card needs s2_review.reviewer_role S2_teacher and a pseudonymous reviewer_id")
            if not DATE.match(str(rev.get("reviewed_at", ""))):
                e.append("returned card needs s2_review.reviewed_at YYYY-MM-DD")
            cats = rev.get("return_categories")
            if not isinstance(cats, list) or not cats or not set(cats) <= RETURN_CATEGORIES:
                e.append(f"returned card needs return_categories from {sorted(RETURN_CATEGORIES)}")
            if not isinstance(rev.get("reason_uk"), str) or len(rev["reason_uk"].strip()) < 10:
                e.append("returned card needs reason_uk (what to fix)")
            if not re.fullmatch(r"sha256:[0-9a-f]{64}", str(card.get("content_hash", ""))):
                e.append("returned card needs the content_hash the reviewer saw")
        return e  # other drafts/withdrawn may be partial
    if card.get("level") not in LEVELS:
        e.append("level must be one of A1.3…B2.1")
    skills = card.get("skills")
    if not isinstance(skills, list) or not skills or not set(skills) <= SKILLS:
        e.append("skills must be a non-empty list of known skills")
    if not isinstance(card.get("communicative_outcome_uk"), str) or len(card["communicative_outcome_uk"].strip()) < 10:
        e.append("communicative_outcome_uk is required")
    src = card.get("source") or {}
    if src.get("kind") not in SOURCE_KINDS:
        e.append("source.kind must be project_original, licensed or public_domain")
    if src.get("license") not in REDISTRIBUTABLE:
        e.append("source.license must be redistributable (no ND/NC/link-only) — use an SPDX-like id")
    if src.get("kind") != "project_original" and not str(src.get("url", "")).startswith("https://"):
        e.append("source.url (https) is required for non-original material")
    rev = card.get("s2_review") or {}
    if rev.get("decision") != "approved":
        e.append("s2_review.decision must be approved")
    if rev.get("reviewer_role") != "S2_teacher":
        e.append("s2_review.reviewer_role must be S2_teacher (human)")
    if not REVIEWER_ID.fullmatch(str(rev.get("reviewer_id", ""))):
        e.append("s2_review.reviewer_id is required (pseudonymous id, no personal data)")
    if not DATE.match(str(rev.get("reviewed_at", ""))):
        e.append("s2_review.reviewed_at must be YYYY-MM-DD")
    if card.get("answer_variants_reviewed") is not True:
        e.append("answer_variants_reviewed must be true")
    if card.get("transcript_reviewed") not in (True, None):
        e.append("transcript_reviewed must be true, or null when the item has no audio")
    if not isinstance(card.get("content_version"), int) or card["content_version"] < 1:
        e.append("content_version must be an integer ≥1")
    if card.get("content_hash") != content_hash(item):
        e.append("content_hash does not match the item (edited after review → re-review and re-hash)")
    if status == "published":
        for k, v in item.items():
            if k != "review_card" and ("review" in k or "status" in k) and isinstance(v, str) and BLOCKING_VALUES.search(v):
                e.append(f"published item still says {k}={v!r}")
    return e


def editor_rounds(root: Path = ROOT) -> tuple[dict[str, dict], list[str]]:
    """The registered editor-check rounds and what is wrong with the registry. No file -> no rounds (and no error)."""
    path = root / EDITOR_ROUNDS_FILE
    if not path.is_file():
        return {}, []
    try:
        doc = json.loads(path.read_text(encoding="utf-8"))
    except ValueError as exc:
        return {}, [f"{EDITOR_ROUNDS_FILE}: not JSON ({exc})"]
    errors: list[str] = []
    if not isinstance(doc, dict) or doc.get("schema") != EDITOR_ROUNDS_SCHEMA or not isinstance(doc.get("rounds"), list):
        return {}, [f"{EDITOR_ROUNDS_FILE}: schema must be {EDITOR_ROUNDS_SCHEMA} with a rounds list"]
    rounds: dict[str, dict] = {}
    for r in doc["rounds"]:
        rid = str(r.get("id", "")) if isinstance(r, dict) else ""
        label = f"{EDITOR_ROUNDS_FILE} round {rid or '?'}"
        if not isinstance(r, dict) or not EDITOR_ROUND_ID.fullmatch(rid) or rid in rounds:
            errors.append(f"{label}: id must be a unique YYYY-MM-DD[-suffix]"); continue
        if r.get("checker_role") != EDITOR_ROLE or r.get("human_s2_review") is not False:
            errors.append(f"{label}: checker_role must be {EDITOR_ROLE} and human_s2_review false — "
                          "an editor check is never a teacher's review (use the review_card for that)")
        if not DATE.match(str(r.get("checked_at", ""))):
            errors.append(f"{label}: checked_at must be YYYY-MM-DD")
        if r.get("accepted_by") != "owner" or not DATE.match(str(r.get("accepted_at", ""))):
            errors.append(f"{label}: accepted_by owner and accepted_at YYYY-MM-DD are required")
        scope = r.get("scope")
        if not isinstance(scope, list) or not scope or not set(scope) <= EDITOR_SCOPES:
            errors.append(f"{label}: scope must be a non-empty list from {sorted(EDITOR_SCOPES)}")
        log = r.get("log")
        if not isinstance(log, str) or ".." in log or not (root / log).is_file():
            errors.append(f"{label}: log must be an existing file with every change of the round")
        units = r.get("units")
        if units is not None and (not isinstance(units, list) or not units or not all(
                isinstance(u, dict) and u.get("file") in (r.get("files") or []) and isinstance(u.get("id"), str) and u["id"] for u in units)):
            errors.append(f"{label}: units, when given, list {{file, id}} of the round's own files")
        rounds[rid] = r
    return rounds, errors


def editor_check_errors(item: dict, rounds: dict[str, dict]) -> list[str]:
    m = item.get("editor_check")
    if not isinstance(m, dict):
        return ["editor_check must be an object"]
    e: list[str] = []
    if m.get("schema") != EDITOR_CHECK_SCHEMA:
        e.append(f"editor_check.schema must be {EDITOR_CHECK_SCHEMA}")
    if m.get("round") not in rounds:
        e.append(f"editor_check.round {m.get('round')!r} is not registered in {EDITOR_ROUNDS_FILE}")
    if set(m) - {"schema", "round", "content_hash"}:
        e.append("editor_check holds only schema, round and content_hash (no reviewer, status or approval fields)")
    if m.get("content_hash") != content_hash(item):
        e.append("editor_check.content_hash does not match the item (edited after the check → check again or remove the marker)")
    return e


def walk(node, path, out):
    if isinstance(node, dict):
        yield_item = "review_card" in node or "editor_check" in node or any(is_claim(k, v) for k, v in node.items())
        if yield_item:
            out.append((path, node))
        for k, v in node.items():
            if k not in ("review_card", "editor_check"):
                walk(v, f"{path}.{k}", out)
    elif isinstance(node, list):
        for i, v in enumerate(node):
            walk(v, f"{path}[{i}]", out)


def withheld_errors(files: dict[str, object], root: Path = ROOT) -> list[str]:
    """Owner decision 20.12.2026: a release build shows every LEARN unit except the ones a language editor withheld for a
    named defect (learning/editor-checks.json `withheld`). Each entry names an existing unit of a content file, gives a
    reason, and the unit carries no editor check (withheld and checked at once would contradict each other)."""
    path = root / EDITOR_ROUNDS_FILE
    if not path.is_file():
        return []
    doc = json.loads(path.read_text(encoding="utf-8"))
    entries = doc.get("withheld", [])
    if not isinstance(entries, list):
        return [f"{EDITOR_ROUNDS_FILE}: withheld must be a list"]
    errors: list[str] = []
    seen: set[tuple[str, str]] = set()
    for w in entries:
        f, i = (w.get("file"), w.get("id")) if isinstance(w, dict) else (None, None)
        label = f"{EDITOR_ROUNDS_FILE} withheld {f}#{i}"
        if not isinstance(f, str) or not isinstance(i, str) or (f, i) in seen:
            errors.append(f"{label}: needs a unique file and id"); continue
        seen.add((f, i))
        reason = w.get("reason_uk")
        if not isinstance(reason, str) or len(reason.strip()) < 25:
            errors.append(f"{label}: reason_uk must say why (at least 25 characters)")
        hits = items_with_id(files[f], i) if f in files else []
        if not hits:
            errors.append(f"{label}: no such unit in the content files")
        elif any("editor_check" in h for h in hits):
            errors.append(f"{label}: a withheld unit must not carry an editor check")
    return errors


def check(files: dict[str, object], rounds: dict[str, dict] | None = None) -> tuple[list[str], dict]:
    errors: list[str] = []
    if rounds is None:
        rounds, errors = editor_rounds()
    stats = {"files": len(files), "cards": 0, "reviewed": 0, "published": 0, "editor_checked": 0}
    for name, data in files.items():
        found: list = []
        walk(data, "$", found)
        for path, item in found:
            label = f"{name} {path} id={item.get('id', '?')}"
            card = item.get("review_card")
            if isinstance(card, dict):
                stats["cards"] += 1
                stats["reviewed"] += card.get("status") in REVIEWED
                stats["published"] += card.get("status") == "published"
            claims = [f"{k}={v!r}" for k, v in item.items() if is_claim(k, v)]
            if claims and not (isinstance(card, dict) and card.get("status") in REVIEWED):
                errors.append(f"{label}: claims review/publication ({', '.join(claims)}) without an s2_reviewed/published review_card"
                              + (" — an editor_check is not a review" if "editor_check" in item else ""))
                continue
            if isinstance(card, dict):
                errors.extend(f"{label}: {m}" for m in card_errors(item))
            if "editor_check" in item:
                problems = editor_check_errors(item, rounds)
                errors.extend(f"{label}: {m}" for m in problems)
                stats["editor_checked"] += not problems
    return errors, stats


def load_files() -> dict[str, object]:
    return {str(p.relative_to(ROOT)): json.loads(p.read_text(encoding="utf-8"))
            for g in CONTENT_GLOBS for p in sorted(ROOT.glob(g))}


ID_KEYS = ("id", "lesson_id", "task_id")        # an item's identity, as the content files name it


def items_with_id(node, item_id, out=None):
    """Every object in a content file whose id/lesson_id/task_id is item_id (review cards are never searched)."""
    out = [] if out is None else out
    if isinstance(node, dict):
        if any(node.get(k) == item_id for k in ID_KEYS):
            out.append(node)
        for k, v in node.items():
            if k not in ("review_card", "editor_check"):
                items_with_id(v, item_id, out)
    elif isinstance(node, list):
        for v in node:
            items_with_id(v, item_id, out)
    return out


def find_item(node, item_id):
    hits = items_with_id(node, item_id)
    return hits[0] if hits else None


def main(argv: list[str]) -> int:
    if argv[:1] == ["--hash"]:
        if len(argv) != 3:
            print("usage: --hash FILE ITEM_ID"); return 2
        item = find_item(json.loads(Path(argv[1]).read_text(encoding="utf-8")), argv[2])
        if item is None:
            print("item not found"); return 2
        print(content_hash(item)); return 0
    if argv[:1] == ["--hash-items"]:                     # parity check for the browser workspace and review tooling
        out = []
        cache: dict[str, object] = {}
        for req in json.loads(sys.stdin.read()):
            if req["file"] not in cache:
                cache[req["file"]] = json.loads((ROOT / req["file"]).read_text(encoding="utf-8"))
            hits = items_with_id(cache[req["file"]], req["id"])
            out.append({"file": req["file"], "id": req["id"], "matches": len(hits),
                        "hash": content_hash(hits[0]) if len(hits) == 1 else None})
        print(json.dumps(out, ensure_ascii=False)); return 0
    files = load_files()
    errors, s = check(files)
    errors += withheld_errors(files)
    if errors:
        print("FAIL content publication gate:\n  " + "\n  ".join(errors)); return 1
    print(f"PASS: {s['files']} content files; {s['cards']} review cards, {s['reviewed']} reviewed, "
          f"{s['published']} published; {s['editor_checked']} editor-checked (AI language editor, owner-accepted); "
          "no unchecked item claims approval (static check — does not prove Finnish quality)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
