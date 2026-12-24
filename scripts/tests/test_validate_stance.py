import copy
import pathlib
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
import validate_stance as v  # noqa: E402

CLIP = {"id": "x", "seconds": 30, "parts": [{"from": 0, "to": 10, "text_fi": "Meillä on pieni leipomo."}, {"from": 10, "to": 20, "text_fi": "Me ei päästä kehumaan koneilla."}, {"from": 20, "to": 30, "text_fi": "Leipä tehdään käsin."}],
        "questions": [{"evidence_fi": "tehdään käsin"}], "glosses": [{"term_fi": "kehumaan"}], "cues": [{"fi": "Me ei päästä kehumaan"}], "place": {"right": [1]}}


class Stance(unittest.TestCase):
    def test_repository_passes(self):
        self.assertEqual(v.problems(), [])

    def test_parts_quotes_and_the_words_that_give_the_attitude_away(self):
        self.assertEqual(v.clip_problems(CLIP, 30), [])
        def wrong(change):
            clip = copy.deepcopy(CLIP)
            change(clip)
            return v.clip_problems(clip, 30)
        self.assertTrue(wrong(lambda c: c["parts"][1].update({"from": 11})))
        self.assertTrue(wrong(lambda c: c["questions"][0].update(evidence_fi="tehdään koneilla")))
        self.assertTrue(wrong(lambda c: c["glosses"][0].update(term_fi="kehua")))
        self.assertTrue(wrong(lambda c: c["place"].update(right=[2])))
        self.assertTrue(wrong(lambda c: c["parts"][2].update(text_fi="Leipä tehdään niinku käsin.")))

    def test_no_place_of_a_recording_is_used_twice(self):
        self.assertEqual(v.overlaps([("a", 0, 10), ("b", 10, 20)]), [])
        self.assertTrue(v.overlaps([("a", 0, 60), ("b", 30, 40)]))

    def test_a_source_has_an_open_licence_and_a_full_credit(self):
        source = v.load(f"{v.FOLDER}/manifest.json")["sources"][0]
        self.assertEqual(v.source_problems(source), [])
        for change in ({"license": "CC BY-NC 4.0"}, {"speakers": "Joku Muu"}, {"source_page": "https://example.org/"}, {"source_files": []}):
            self.assertTrue(v.source_problems({**source, **change}), change)


if __name__ == "__main__":
    unittest.main()
