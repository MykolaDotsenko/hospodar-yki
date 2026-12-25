"""Regression cases: the design traceability matrix cannot claim coverage it does not have."""
from pathlib import Path
import copy
import json
import re
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from validate_design_traceability import ID, MATRIX, ROOT, check, check_methods, human_queue, next_steps, scan_definitions, scan_mentions  # noqa: E402

DOC = json.loads(MATRIX.read_text(encoding="utf-8"))
REGISTRY = json.loads((ROOT / DOC["method_registry"]).read_text(encoding="utf-8"))["methods"]


def method(doc, mid):
    return next(m for m in doc["methods"] if m["id"] == mid)


def find(doc, rid):
    return next(r for r in doc["requirements"] if r["id"] == rid)


class TraceabilityTests(unittest.TestCase):
    def setUp(self):
        self.doc = copy.deepcopy(DOC)

    def test_repository_matrix_passes(self):
        self.assertEqual(check(self.doc), [])

    def test_missing_requirement_fails(self):
        self.doc["requirements"] = [r for r in self.doc["requirements"] if r["id"] != "COLOR-02"]
        self.assertTrue(any("missing from the matrix" in e and "COLOR-02" in e for e in check(self.doc)))

    def test_invented_requirement_fails(self):
        self.doc["requirements"].append({"id": "COLOR-99", "source": self.doc["sources"][0], "summary": "x", "status": "NOT_YET", "plan": "x"})
        self.assertTrue(any("not defined in any source" in e for e in check(self.doc)))

    def test_enforced_without_evidence_fails(self):
        r = find(self.doc, "UIO-01"); r.pop("evidence")
        self.assertTrue(any("UIO-01: ENFORCED needs at least one evidence" in e for e in check(self.doc)))

    def test_evidence_pointing_to_a_test_that_does_not_exist_fails(self):
        find(self.doc, "UIO-01")["evidence"] = [{"file": "apps/web/e2e/focus.spec.ts", "contains": "a test nobody wrote"}]
        self.assertTrue(any("evidence text not found" in e for e in check(self.doc)))
        find(self.doc, "UIO-01")["evidence"] = [{"file": "apps/web/e2e/missing.spec.ts", "contains": "x"}]
        self.assertTrue(any("evidence file missing" in e for e in check(self.doc)))

    def test_not_yet_cannot_carry_evidence_and_needs_plan(self):
        # ANDR-01 stays NOT_YET until an Android build exists (UIO-02, used here before, is PARTIAL since 22.12.2026).
        r = find(self.doc, "ANDR-01"); self.assertEqual(r["status"], "NOT_YET")
        r["evidence"] = [{"file": "README.md", "contains": "Hospodar"}]
        self.assertTrue(any("must not list evidence" in e for e in check(self.doc)))
        r.pop("evidence"); r.pop("plan")
        self.assertTrue(any("ANDR-01: NOT_YET needs a plan" in e for e in check(self.doc)))

    def test_partial_needs_gap_and_status_must_be_known(self):
        find(self.doc, "DESIGN-02").pop("gap")
        find(self.doc, "DESIGN-04")["status"] = "DONE"
        errors = check(self.doc)
        self.assertTrue(any("DESIGN-02: PARTIAL needs a gap" in e for e in errors))
        self.assertTrue(any("DESIGN-04: unknown status" in e for e in errors))

    def test_decisions_need_options_and_known_requirements(self):
        self.doc["decisions"][0]["options"] = ["only one"]
        self.doc["decisions"][1]["affects"] = ["NOPE-01"]
        self.doc["decisions"][2].update(status="DECIDED"); self.doc["decisions"][2].pop("decided", None)
        errors = check(self.doc)
        self.assertTrue(any("≥2 options" in e for e in errors))
        self.assertTrue(any("affects unknown requirement NOPE-01" in e for e in errors))
        self.assertTrue(any("DECIDED needs the chosen option" in e for e in errors))



class IdPatternTests(unittest.TestCase):
    def test_research_track_ids_do_not_swallow_gate_ids(self):
        text = "R11 gates R11-01…R11-20; R08-MOT; R03-E01; R4-14, R7-18, SD-G12 (SD-01 is a source row), MOT-07, MOT-E01, PSY-E01, QL-09"
        self.assertEqual(sorted(set(ID.findall(text))), sorted({"R11", "R11-01", "R11-20", "R08", "R03", "R4-14", "R7-18", "SD-G12", "MOT-07", "PSY-E01", "QL-09"}))

    def test_nested_acceptance_ids_are_not_split(self):
        text = "IV2-AC-01, IV-AC-15, IV2-12, IV-07, IV-REQ-05, AC-04–07, EXV-20, A11Y-03, UIE-01, VD-07"
        self.assertEqual(sorted(set(ID.findall(text))), sorted({"IV2-AC-01", "IV-AC-15", "IV2-12", "IV-07", "IV-REQ-05", "AC-04", "EXV-20", "A11Y-03"}))

    def test_short_architecture_ids_are_not_found_inside_longer_ones(self):
        text = "UC-01, AC-01, IV2-AC-01, C-05, REL-16, R11-S03 (an R11 source row, so only the track R11), E04-C1, UX-L02, UX-03, A10-14, A10-15, G-EX-04"
        self.assertEqual(sorted(set(ID.findall(text))), sorted({"UC-01", "AC-01", "IV2-AC-01", "C-05", "REL-16", "R11", "UX-L02", "UX-03", "A10-14", "G-EX-04"}))

    def test_study_ids_are_not_swallowed_by_track_ids(self):
        text = "R05-H01, R08-MOT-H01, R04-T06, SD-H03, UX-I02, UX-S04, PSY-E05, R05"
        self.assertEqual(sorted(set(ID.findall(text))), sorted({"R05-H01", "R08-MOT-H01", "R04-T06", "SD-H03", "UX-I02", "UX-S04", "PSY-E05", "R05"}))

    def test_catalogue_acceptance_ids_are_not_split(self):
        text = "IV4-AC-05, V3-AC-10, V5-AC-12, YTP-14, MOCK-VID-08, R10-20, R-L03, E06-G09, R10"
        self.assertEqual(sorted(set(ID.findall(text))), sorted({"IV4-AC-05", "V3-AC-10", "V5-AC-12", "YTP-14", "MOCK-VID-08", "R10-20", "R-L03", "E06-G09", "R10"}))

    def test_exam_pillar_is_not_read_as_exam(self):
        text = "EXAM-PILLAR-04 and EXAM-04, YKI-FID-09, LEARN-12, LE-08, SAMPLE-01, MVP-04, PER-07"
        self.assertEqual(sorted(set(ID.findall(text))), sorted({"EXAM-PILLAR-04", "EXAM-04", "YKI-FID-09", "LEARN-12", "LE-08", "MVP-04", "PER-07"}))

class CompletenessGateTests(unittest.TestCase):
    def test_new_requirement_family_in_any_doc_fails(self):
        errors = scan_definitions({"docs/new.md": "| **NEWREQ-01** | something must hold |"}, set(), set())
        self.assertEqual(len(errors), 1)
        self.assertIn("untraced requirement family", errors[0])

    def test_traced_family_id_missing_from_matrix_fails_even_outside_sources(self):
        errors = scan_definitions({"docs/other.md": "- **LEARN-17:** new learning rule"}, {"LEARN-01"}, {"docs/15.md"})
        self.assertEqual(errors, ["docs/other.md defines LEARN-17 but it is not in the matrix (file is not a listed source)"])

    def test_ranges_labelled_bold_and_json_ids_are_detected(self):
        texts = {"docs/a.md": "Acceptance NEWX-01…NEWX-12 (planned)", "docs/b.md": "**Study NEWY-01 (P0):** compare",
                 "research/c.json": '{"gates": [{"id": "NEWZ-G01", "criterion": "x"}]}'}
        found = {e.split(" defines ")[1].split(":")[0] for e in scan_definitions(texts, set(), set())}
        self.assertEqual(found, {"NEWX-01", "NEWY-01", "NEWZ-G01"})

    def test_an_id_mentioned_once_in_prose_must_still_be_traced(self):
        errors = scan_mentions({"docs/x.md": "As planned in NEWQ-07, the learner first answers."}, {"LEARN-01"})
        self.assertEqual(errors, ["docs/x.md mentions NEWQ-07: neither a traced requirement nor a listed non-requirement family"])

    def test_prose_mentions_of_traced_ids_ranges_and_file_names_pass(self):
        text = "See LEARN-01, R06-R10 and T01-T09, the ROUND4-2026-10 catalogue, finding R02-03 and HOUSING-B1-01."
        self.assertEqual(scan_mentions({"docs/x.md": text}, {"LEARN-01"}), [])

    def test_evidence_rows_and_registers_are_allowed_with_a_reason(self):
        text = "| VD-07 [source](x) |\n| UIE-03 |\n| R06-E01 |\n| R11-S03 |\n| SD-04 |\n| Q-05 | risk |\n| A10-15 |"
        self.assertEqual(scan_definitions({"research/x.md": text}, set(), set()), [])

class MethodCoverageTests(unittest.TestCase):
    """Research on learning effectiveness cannot silently stay unused: every registry method has a status."""

    def setUp(self):
        self.doc = copy.deepcopy(DOC)

    def test_repository_methods_pass_and_cover_the_whole_registry(self):
        self.assertEqual(check_methods(self.doc, REGISTRY), [])
        self.assertEqual(len(self.doc["methods"]), len(REGISTRY))

    def test_method_without_status_fails(self):
        self.doc["methods"] = [m for m in self.doc["methods"] if m["id"] != "spaced-retrieval"]
        self.assertTrue(any("without an implementation status" in e and "spaced-retrieval" in e for e in check_methods(self.doc, REGISTRY)))

    def test_new_registry_method_must_get_a_status(self):
        self.assertTrue(any("brand-new-method" in e for e in check_methods(self.doc, REGISTRY + [{"id": "brand-new-method", "priority": "P0", "score": 90}])))

    def test_invented_method_fails(self):
        self.doc["methods"].append({"id": "magic-method", "status": "NOT_YET", "plan": "x"})
        self.assertTrue(any("not in the canonical registry" in e for e in check_methods(self.doc, REGISTRY)))

    def test_enforced_needs_real_test_text(self):
        method(self.doc, "prompted-self-repair")["evidence"] = [{"file": "apps/web/e2e/mission.spec.ts", "contains": "a test title that does not exist"}]
        self.assertTrue(any("evidence text not found" in e for e in check_methods(self.doc, REGISTRY)))
        method(self.doc, "prompted-self-repair")["evidence"] = []
        self.assertTrue(any("needs at least one evidence item" in e for e in check_methods(self.doc, REGISTRY)))

    def test_partial_not_yet_and_excluded_need_their_text(self):
        del method(self.doc, "spaced-retrieval")["gap"]
        del method(self.doc, "fsrs-scheduler-chunks")["plan"]
        del method(self.doc, "ai-voice-roleplay")["reason"]
        errors = "\n".join(check_methods(self.doc, REGISTRY))
        for text in ("PARTIAL needs a gap", "NOT_YET needs a plan", "EXCLUDED needs a reason"):
            self.assertIn(text, errors)

    def test_blocker_must_be_known_and_only_on_open_methods(self):
        method(self.doc, "keyword-mnemonic-retrieval")["blocked_by"] = "LAZINESS"
        method(self.doc, "prompted-self-repair")["blocked_by"] = "OTHER_LEARNERS_OR_TEACHER"
        self.assertEqual(sum("blocked_by must be" in e for e in check_methods(self.doc, REGISTRY)), 2)

    def test_nothing_waits_for_raters_or_commissioned_recordings(self):
        """Owner decision 25.12.2026 (DEC-07)."""
        for old in ("LICENSED_HUMAN_AUDIO", "HUMAN_RATERS_OR_STUDY"):
            doc = copy.deepcopy(DOC); method(doc, "shadowing")["blocked_by"] = old
            self.assertTrue(any("shadowing: blocked_by must be" in e for e in check_methods(doc, REGISTRY)))
        for r in DOC["requirements"]:
            if r["status"] in ("NOT_YET", "STUDY_NOT_RUN"):
                self.assertNotRegex(r["plan"], r"(?i)rater calibration|calibrated|blinded|S2 review|native speakers|commissioned", r["id"])

    def test_dropped_needs_a_reason_and_a_recorded_decision(self):
        r = find(self.doc, "R4-04"); self.assertEqual(r["status"], "DROPPED")
        r["decision"] = "DEC-99"
        find(self.doc, "R4-05").pop("reason")
        errors = check(self.doc)
        for rid in ("R4-04", "R4-05"):
            self.assertIn(f"{rid}: DROPPED needs a reason and a DECIDED decision", errors)

    def test_next_lists_buildable_gaps_by_priority_and_hides_done_or_excluded(self):
        text = next_steps(self.doc, REGISTRY)
        free = text.split("LEARN methods waiting for")[0]
        self.assertIn("interleaving-grammar", free)
        self.assertIn("finnish-quantity-dual-track", free)               # DEC-07: finished on open recordings, waits for nobody
        self.assertNotIn("collaborative-writing", free)                   # needs another learner
        self.assertNotIn("prompted-self-repair", text)                    # enforced
        self.assertNotIn("hybrid-ai-teacher-loop", text)                  # excluded by product decision
        self.assertLess(free.index(" P0 "), free.index(" P1 "))
        self.assertIn("EXAM simulator requirements not fully met", text)
        self.assertIn("learning/exercises/b1/audio-long/source-lessons.json", text)   # a synthesis script source, no app loads it
        self.assertNotIn("themes/01-mina-ja-taustani.json", text)          # loaded through a folder glob
        self.assertNotIn("paraphrase-drills.json", text)                  # loaded by apps/web

    def test_human_queue_names_what_only_people_can_close(self):
        text = human_queue(self.doc, REGISTRY)
        self.assertNotIn("teacher review", text)                                     # owner decision 20.12.2026: no teacher-review gate
        self.assertFalse(any("S2" in line for line in text.splitlines() if re.match(r"\d\. ", line)), text[:300])
        self.assertNotIn("contextual-chunks-v1.json", text)                          # proofreading content is not human-only work
        self.assertNotIn("finnish-quantity-dual-track", text)                        # DEC-07: no recordings are waited for
        self.assertIn("collaborative-writing", text)
        self.assertIn("TZ-EXAM-01", text)                                            # the official demos still need a person
        self.assertNotIn("interleaving-grammar", text)                               # buildable by code → not a human task
        self.assertIn("Human studies not run", text)

    def test_no_finnish_files_agree_with_the_web_reviewer_registry(self):
        from validate_design_traceability import NO_FINNISH_FILES
        web = (ROOT / "apps/web/src/content/reviewBanks.ts").read_text(encoding="utf-8")
        block = web.split("export const NO_FINNISH_FILES = [", 1)[1].split("];", 1)[0]
        self.assertEqual(sorted(re.findall(r'"([^"]+)"', block)), sorted(NO_FINNISH_FILES))


if __name__ == "__main__":
    unittest.main()
