"""CURATED-09/10: every saved material is used by the app or registered with a reason; new-material search is logged."""
import json
import sys
import tempfile
import unittest
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import validate_material_usage as v  # noqa: E402


def repo(tmp: Path, register_items: list, log: list | None = None) -> Path:
    (tmp / "apps/web/src/content").mkdir(parents=True)
    (tmp / "apps/web/src/content/media.ts").write_text('import m from "../../../../assets/audio/available.json";\n', encoding="utf-8")
    (tmp / "assets/audio").mkdir(parents=True)
    (tmp / "assets/audio/available.json").write_text(json.dumps({"items": [{"path": "audio/used.ogg"}]}), encoding="utf-8")
    for n in ("used.ogg", "idle.ogg"):
        (tmp / "assets/audio" / n).write_bytes(b"OggS")
    (tmp / "docs").mkdir()
    (tmp / "sources").mkdir()
    (tmp / "sources/round.md").write_text("round", encoding="utf-8")
    (tmp / v.REGISTER).write_text(json.dumps({"search_every_days": 28, "search_log": log or [], "items": register_items}), encoding="utf-8")
    return tmp


IDLE = {"path": "assets/audio/idle.ogg", "reason": "TO_CONNECT", "note_uk": "готовий запис", "plan_uk": "етап 2: аудіювання"}


class MaterialUsage(unittest.TestCase):
    def test_material_usage_an_unused_saved_file_must_be_used_or_registered_with_a_reason(self):
        with tempfile.TemporaryDirectory() as t:
            root = repo(Path(t), [])
            errors = v.check(root)
            self.assertTrue(any("assets/audio/idle.ogg" in e and "not used by the app" in e for e in errors), errors)
            self.assertFalse(any("used.ogg" in e and "idle" not in e for e in errors), errors)   # the manifest's file counts as used
        with tempfile.TemporaryDirectory() as t:
            self.assertEqual(v.check(repo(Path(t), [IDLE])), [])

    def test_material_usage_the_register_stays_honest_used_or_deleted_items_and_missing_reasons_fail(self):
        with tempfile.TemporaryDirectory() as t:
            root = repo(Path(t), [IDLE, {"path": "assets/audio/used.ogg", "reason": "TO_CONNECT", "note_uk": "x", "plan_uk": "y"}])
            self.assertTrue(any("used.ogg is used by the app now" in e for e in v.check(root)))
        with tempfile.TemporaryDirectory() as t:
            root = repo(Path(t), [IDLE, {"path": "assets/audio/gone.ogg", "reason": "TO_CONNECT", "note_uk": "x", "plan_uk": "y"}])
            self.assertTrue(any("gone.ogg does not exist" in e for e in v.check(root)))
        with tempfile.TemporaryDirectory() as t:
            root = repo(Path(t), [{**IDLE, "plan_uk": ""}])
            self.assertTrue(any("TO_CONNECT needs plan_uk" in e for e in v.check(root)))
        with tempfile.TemporaryDirectory() as t:
            root = repo(Path(t), [{**IDLE, "reason": "LATER"}])
            self.assertTrue(any("reason must be one of" in e for e in v.check(root)))

    def test_material_usage_a_globbed_folder_counts_only_files_named_after_an_entry_the_app_imports(self):
        with tempfile.TemporaryDirectory() as t:
            root = repo(Path(t), [IDLE])
            (root / "assets/audio/words").mkdir()
            for n in ("tw-talo.ogg", "tw-nobody.ogg"):
                (root / "assets/audio/words" / n).write_bytes(b"OggS")
            (root / "assets/audio/words.json").write_text(json.dumps({"items": [{"id": "tw-talo"}]}), encoding="utf-8")
            (root / "apps/web/src/content/words.ts").write_text(
                'import w from "../../../../assets/audio/words.json";\nimport.meta.glob("../../../../assets/audio/words/*.ogg");\n', encoding="utf-8")
            errors = v.check(root)
            self.assertTrue(any("tw-nobody.ogg" in e and "not used by the app" in e for e in errors), errors)
            self.assertFalse(any("tw-talo.ogg" in e for e in errors), errors)

    def test_material_usage_a_recording_named_after_a_place_in_a_set_counts_only_while_the_set_has_that_sentence(self):
        with tempfile.TemporaryDirectory() as t:
            root = repo(Path(t), [IDLE])
            (root / "assets/audio/sets").mkdir()
            for n in ("gw-a-t01.ogg", "gw-a-t02.ogg", "gb-a-2-01.ogg", "gb-a-3-01.ogg"):
                (root / "assets/audio/sets" / n).write_bytes(b"OggS")
            (root / "assets/audio/sets.json").write_text(json.dumps({"sets": [{"id": "gw-a", "train": [{}], "fresh": []}, {"id": "gb-a", "forms": [[{}], [{}]]}]}), encoding="utf-8")
            (root / "apps/web/src/content/sets.ts").write_text(
                'import w from "../../../../assets/audio/sets.json";\nimport.meta.glob("../../../../assets/audio/sets/*.ogg");\n', encoding="utf-8")
            errors = " ".join(v.check(root))
            for unused in ("gw-a-t02", "gb-a-3-01"):
                self.assertIn(unused, errors)
            for used in ("gw-a-t01", "gb-a-2-01"):
                self.assertNotIn(used, errors)

    def test_material_search_is_logged_with_a_record_and_reported_when_due_never_failing_ci_for_time(self):
        log = [{"date": "2026-10-28", "scope_uk": "аудіо", "found": None, "added": None, "record": "sources/round.md"}]
        with tempfile.TemporaryDirectory() as t:
            root = repo(Path(t), [IDLE], log)
            self.assertEqual(v.check(root), [])
            self.assertIn("next in 9 days", v.search_status(root, date(2026, 11, 16)))
            self.assertIn("DUE NOW", v.search_status(root, date(2026, 12, 1)))      # reported, not an error
            self.assertEqual(v.check(root), [])
        with tempfile.TemporaryDirectory() as t:
            root = repo(Path(t), [IDLE], [{**log[0], "record": "sources/missing.md"}])
            self.assertTrue(any("does not exist" in e for e in v.check(root)))
        with tempfile.TemporaryDirectory() as t:
            self.assertIn("none recorded yet", v.search_status(repo(Path(t), [IDLE]), date(2026, 11, 16)))

    def test_material_usage_the_real_repository_passes(self):
        self.assertEqual(v.check(), [])


if __name__ == "__main__":
    unittest.main()
