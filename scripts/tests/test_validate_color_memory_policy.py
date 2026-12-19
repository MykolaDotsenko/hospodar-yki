"""AC-45 regression cases: a signalling ensemble is never retold as colour alone, and an effect size is never a percentage."""
from pathlib import Path
import copy
import json
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from validate_color_memory_policy import (  # noqa: E402
    ROOT, cue_scope_errors, effect_percent_errors, effect_percents, repository_texts,
)

EVIDENCE = json.loads((ROOT / "research/design/color-memory-evidence-v1.json").read_text(encoding="utf-8"))
POLICY = json.loads((ROOT / "research/design/color-attention-design-policy-v2.json").read_text(encoding="utf-8"))


class ColourClaimTests(unittest.TestCase):
    def setUp(self):
        self.sources = copy.deepcopy(EVIDENCE["sources"])
        self.policy = copy.deepcopy(POLICY["science_constraints"]["data_sources"])
        self.percents = effect_percents(self.sources)

    def by_id(self, sid):
        return next(s for s in self.sources if s["id"] == sid)

    def test_repository_state_passes(self):
        self.assertEqual(cue_scope_errors(self.sources, self.policy), [])
        found = [e for p in repository_texts() for e in effect_percent_errors(p.name, p.read_text(encoding="utf-8"), self.percents)]
        self.assertEqual(found, [])

    def test_the_visual_cue_effect_g_0_261_is_never_26_percent(self):
        self.assertIn("26", self.percents)
        self.assertIn("26.1", self.percents)
        self.assertTrue(effect_percent_errors("x.md", "Колір покращує пам'ять на 26%.", self.percents))
        self.assertTrue(effect_percent_errors("x.md", "Coloured highlights improve memory by 26.1 %.", self.percents))
        self.assertTrue(effect_percent_errors("x.md", "Візуальні сигнали дають g=0.261%.", self.percents))
        self.assertTrue(effect_percent_errors("x.md", "Сигналізація: +53% до запам'ятовування.", self.percents))

    def test_a_sentence_that_forbids_the_percentage_wording_passes(self):
        self.assertEqual(effect_percent_errors("x.md", "Не рекламувати як `колір покращує пам'ять на 26%`; у комбінованих підказок інакше.", self.percents), [])
        self.assertEqual(effect_percent_errors("x.md", "Це ефекти всіх форм сигналізації, а не «53% краща пам'ять від кольору».", self.percents), [])

    def test_unrelated_percentages_pass(self):
        self.assertEqual(effect_percent_errors("x.md", "Кольоровий контраст 4.5:1 і масштаб 200 % у WCAG.", self.percents), [])
        self.assertEqual(effect_percent_errors("x.md", "95% CI [0.078, 0.444] для візуальних сигналів.", self.percents), [])
        self.assertEqual(effect_percent_errors("x.md", "Recognition of natural coloured scenes was 5–10% better.", self.percents), [])
        self.assertEqual(effect_percent_errors("x.md", "Battery at 26% after the listening lesson.", self.percents), [])

    def test_a_signalling_ensemble_effect_must_not_read_as_colour_alone(self):
        ma = self.by_id("ma2026")
        ma["finding"] = "Colour improves online learning, g=0.261."
        ma["scope"] = "online teaching"
        errors = cue_scope_errors(self.sources, self.policy)
        self.assertTrue(any(e.startswith("ma2026:") for e in errors), errors)

    def test_every_quantitative_source_declares_its_cue_scope(self):
        del self.by_id("schneider2018")["cue_scope"]
        self.assertTrue(any("schneider2018" in e for e in cue_scope_errors(self.sources, self.policy)))
        self.by_id("schneider2018")["cue_scope"] = "colour"
        self.assertTrue(any("schneider2018" in e for e in cue_scope_errors(self.sources, self.policy)))

    def test_a_colour_alone_effect_states_its_limit(self):
        w = self.by_id("wichmann2002")
        self.assertEqual(w["cue_scope"], "color_alone")
        w["finding"] = "Natural colour makes scenes 5–10% easier to recognise."
        w["scope"] = "image recognition memory"
        self.assertTrue(any(e.startswith("wichmann2002:") for e in cue_scope_errors(self.sources, self.policy)))

    def test_the_policy_note_of_an_ensemble_source_says_so(self):
        note = next(s for s in self.policy if s["id"] == "schneider2018")
        note["note"] = "multimedia signaling"
        self.assertTrue(any(e.startswith("policy schneider2018") for e in cue_scope_errors(self.sources, self.policy)))


if __name__ == "__main__":
    unittest.main()
