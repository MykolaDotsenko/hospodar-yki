"""Regression cases for the content publication gate (review_card v1)."""
from pathlib import Path
import copy
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from validate_content_publication import check, content_hash, editor_rounds, load_files  # noqa: E402
import json
import tempfile


def item(**extra):
    base = {"id": "b1-cloze-001", "prompt_fi": "Asun ___ (Helsinki).", "answer_fi": "Helsingissä",
            "teacher_review": "pending_S2_teacher"}
    base.update(extra)
    return base


def card_for(it, **over):
    card = {"schema": "hospodar-review-card-v1", "status": "published", "level": "B1.1",
            "skills": ["grammar"], "communicative_outcome_uk": "Сказати, де я живу, з правильним місцевим відмінком.",
            "source": {"kind": "project_original", "license": "project_original"},
            "s2_review": {"decision": "approved", "reviewer_role": "S2_teacher", "reviewer_id": "s2-rev-01",
                          "reviewed_at": "2026-11-03"},
            "answer_variants_reviewed": True, "transcript_reviewed": None, "content_version": 1}
    card.update(over)
    published = dict(it, teacher_review="s2_approved")
    published["review_card"] = card
    card.setdefault("content_hash", content_hash(published))
    if "content_hash" not in over:
        card["content_hash"] = content_hash(published)
    return published


ROUND = {"id": "2026-12-19", "checked_at": "2026-12-19", "checker_role": "ai_language_editor",
         "human_s2_review": False, "accepted_by": "owner", "accepted_at": "2026-12-19",
         "scope": ["finnish", "answer_keys", "ukrainian"], "log": "learning/editor-check-2026-12-19.md"}
ROUNDS = {ROUND["id"]: ROUND}


def checked(it, **over):
    """The item with an editor-check marker bound to its current content."""
    marked = dict(it)
    marked["editor_check"] = {"schema": "hospodar-editor-check-v1", "round": "2026-12-19",
                              "content_hash": content_hash(it), **over}
    return marked


def run(*items):
    return check({"learning/exercises/test.json": {"exercises": list(items)}}, ROUNDS)


def registry(tmp, *rounds, log=True, schema="hospodar-editor-checks-v1"):
    root = Path(tmp)
    (root / "learning").mkdir()
    if log:
        (root / "learning/editor-check-2026-12-19.md").write_text("# log\n", encoding="utf-8")
    (root / "learning/editor-checks.json").write_text(json.dumps({"schema": schema, "rounds": list(rounds)}), encoding="utf-8")
    return editor_rounds(root)


class PublicationGateTests(unittest.TestCase):
    def test_repository_has_no_unbacked_claims(self):
        errors, stats = check(load_files())
        self.assertEqual(errors, [])
        self.assertGreater(stats["files"], 30)

    def test_pending_drafts_pass(self):
        self.assertEqual(run(item())[0], [])

    def test_approval_claim_without_card_fails(self):
        for value in ("approved", "s2_approved", "published"):
            errors, _ = run(item(teacher_review=value))
            self.assertTrue(errors and "without an s2_reviewed/published review_card" in errors[0], value)

    def test_negated_values_are_not_claims(self):
        for value in ("pending_S2_teacher", "not_approved", "original_source_text_draft_pending_editorial_approval"):
            self.assertEqual(run(item(review_status=value))[0], [], value)

    def test_complete_card_passes(self):
        self.assertEqual(run(card_for(item(teacher_review=None)))[0], [])

    def test_edit_after_review_breaks_hash(self):
        published = card_for(item(teacher_review=None))
        published["answer_fi"] = "Helsinkissä"
        errors, _ = run(published)
        self.assertTrue(any("content_hash does not match" in e for e in errors))

    def test_non_redistributable_or_missing_url_fails(self):
        it = item(teacher_review=None)
        for src, needle in (({"kind": "licensed", "license": "CC-BY-ND-4.0", "url": "https://x"}, "redistributable"),
                            ({"kind": "licensed", "license": "CC-BY-4.0"}, "source.url")):
            errors, _ = run(card_for(it, source=src))
            self.assertTrue(any(needle in e for e in errors), needle)

    def test_ai_or_missing_human_reviewer_fails(self):
        it = item(teacher_review=None)
        for rev in ({"decision": "approved", "reviewer_role": "AI", "reviewer_id": "model", "reviewed_at": "2026-11-03"},
                    {"decision": "pending", "reviewer_role": "S2_teacher", "reviewer_id": "x1", "reviewed_at": "2026-11-03"},
                    {"decision": "approved", "reviewer_role": "S2_teacher", "reviewed_at": "2026-11-03"}):
            self.assertTrue(run(card_for(it, s2_review=rev))[0], rev)

    def test_incomplete_card_fields_fail(self):
        it = item(teacher_review=None)
        for over in ({"level": "B1"}, {"skills": []}, {"communicative_outcome_uk": ""},
                     {"answer_variants_reviewed": False}, {"transcript_reviewed": False}, {"content_version": 0},
                     {"schema": "v0"}):
            self.assertTrue(run(card_for(it, **over))[0], over)

    def test_published_with_pending_or_script_only_field_fails(self):
        published = card_for(item(teacher_review=None, audio_status="script_only_no_recording_yet"))
        errors, _ = run(published)
        self.assertTrue(any("still says audio_status" in e for e in errors))

    def test_draft_card_may_be_partial_but_cannot_back_a_claim(self):
        draft = item(review_card={"schema": "hospodar-review-card-v1", "status": "draft"})
        self.assertEqual(run(draft)[0], [])
        claim = item(teacher_review="approved", review_card={"schema": "hospodar-review-card-v1", "status": "draft"})
        self.assertTrue(run(claim)[0])


class EditorCheckTests(unittest.TestCase):
    """Owner decision 19.12.2026: an AI language editor's pass is recorded — and is never a review."""

    def test_matching_marker_passes_and_is_counted_apart_from_reviews(self):
        errors, stats = run(checked(item()), item(id="b1-cloze-002"))
        self.assertEqual(errors, [])
        self.assertEqual((stats["editor_checked"], stats["cards"], stats["reviewed"], stats["published"]), (1, 0, 0, 0))

    def test_marker_does_not_change_the_item_hash(self):
        it = item()
        self.assertEqual(content_hash(checked(it)), content_hash(it))

    def test_edit_after_the_check_fails(self):
        marked = checked(item())
        marked["answer_fi"] = "Helsinkissä"
        errors, stats = run(marked)
        self.assertTrue(any("edited after the check" in e for e in errors), errors)
        self.assertEqual(stats["editor_checked"], 0)

    def test_unknown_round_or_schema_fails(self):
        for over, needle in (({"round": "2026-01-01"}, "is not registered"), ({"schema": "v0"}, "editor_check.schema")):
            errors, _ = run(checked(item(), **over))
            self.assertTrue(any(needle in e for e in errors), (over, errors))
        self.assertTrue(run(dict(item(), editor_check="2026-12-19"))[0])

    def test_marker_never_backs_an_approval_claim(self):
        for value in ("approved", "s2_approved", "published"):
            errors, stats = run(checked(item(teacher_review=value)))
            self.assertTrue(errors and "an editor_check is not a review" in errors[0], (value, errors))
            self.assertEqual(stats["editor_checked"], 0)

    def test_marker_cannot_carry_reviewer_or_status_fields(self):
        for extra in ({"reviewer_role": "S2_teacher"}, {"reviewer_id": "s2-rev-01"}, {"status": "published"}):
            errors, _ = run(checked(item(), **extra))
            self.assertTrue(any("holds only schema, round and content_hash" in e for e in errors), (extra, errors))

    def test_card_and_marker_do_not_disturb_each_other(self):
        published = card_for(item(teacher_review=None))
        both = checked(published)
        errors, stats = run(both)
        self.assertEqual(errors, [])
        self.assertEqual((stats["published"], stats["editor_checked"]), (1, 1))
        self.assertEqual(content_hash(both), content_hash(published))

    def test_nested_unit_with_a_marker_is_found(self):
        nested = {"id": "theme-07", "chunks": [checked(item(id="07-chunk-01"))]}
        nested["chunks"][0]["answer_fi"] = "muutettu"
        errors, _ = check({"learning/exercises/test.json": {"themes": [nested]}}, ROUNDS)
        self.assertTrue(any("edited after the check" in e for e in errors), errors)

    def test_registry_accepts_only_an_ai_editor_round_accepted_by_the_owner(self):
        with tempfile.TemporaryDirectory() as tmp:
            rounds, errors = registry(tmp, ROUND)
            self.assertEqual((sorted(rounds), errors), (["2026-12-19"], []))
        for over, needle in (({"checker_role": "S2_teacher"}, "never a teacher's review"),
                             ({"human_s2_review": True}, "never a teacher's review"),
                             ({"accepted_by": "ai"}, "accepted_by owner"),
                             ({"scope": ["everything"]}, "scope must be"),
                             ({"scope": []}, "scope must be"),
                             ({"checked_at": "yesterday"}, "checked_at"),
                             ({"id": "round-1"}, "unique YYYY-MM-DD")):
            with tempfile.TemporaryDirectory() as tmp:
                _, errors = registry(tmp, {**ROUND, **over})
                self.assertTrue(any(needle in e for e in errors), (over, errors))

    def test_a_later_round_may_name_its_units_only_in_its_own_files(self):
        later = {**ROUND, "id": "2026-12-19-media", "files": ["a.json"], "units": [{"file": "a.json", "id": "x"}]}
        with tempfile.TemporaryDirectory() as tmp:
            rounds, errors = registry(tmp, ROUND, later)
            self.assertEqual((sorted(rounds), errors), (["2026-12-19", "2026-12-19-media"], []))
        for units in ([], [{"file": "b.json", "id": "x"}], [{"file": "a.json"}], "x"):
            with tempfile.TemporaryDirectory() as tmp:
                _, errors = registry(tmp, {**later, "units": units})
                self.assertTrue(any("units, when given" in e for e in errors), (units, errors))

    def test_registry_needs_its_change_log_and_a_known_schema(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertTrue(any("log must be an existing file" in e for e in registry(tmp, ROUND, log=False)[1]))
        with tempfile.TemporaryDirectory() as tmp:
            rounds, errors = registry(tmp, ROUND, schema="v0")
            self.assertTrue(errors and not rounds)
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(editor_rounds(Path(tmp)), ({}, []))

    def test_repository_markers_all_match_their_items(self):
        errors, stats = check(load_files())
        self.assertEqual([e for e in errors if "editor_check" in e], [])
        self.assertGreaterEqual(stats["editor_checked"], 0)
        self.assertIn("learning/plans/course-v1.json", load_files())      # an edited course step needs a new marker too


if __name__ == "__main__":
    unittest.main()
