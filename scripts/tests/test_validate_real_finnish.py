"""The check of «Справжня фінська» refuses what it should refuse (CURATED-09, evidence-guided-listening)."""
import copy
import pathlib
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
import validate_real_finnish as v  # noqa: E402


class RealFinnish(unittest.TestCase):
    def setUp(self):
        theme = v.load(v.BANK)["themes"][0]
        self.read, self.heard = copy.deepcopy(theme["pieces"][0]), copy.deepcopy(theme["pieces"][1])

    def test_the_repository_passes(self):
        self.assertEqual(v.problems(), [])

    def test_a_question_about_a_recording_names_a_place_inside_it(self):
        self.assertEqual(v.piece_problems(self.heard, 60), [])
        self.assertTrue(v.piece_problems(self.heard, 5))
        del self.heard["questions"][0]["span"]
        self.assertTrue(v.piece_problems(self.heard, 60))

    def test_the_quote_stands_in_the_text_and_fillers_do_not(self):
        self.assertEqual(v.piece_problems(self.read, None), [])
        self.read["questions"][0]["evidence_fi"] = "tätä ei ole"
        self.assertTrue(v.piece_problems(self.read, None))
        self.heard["text_fi"] += " Niinku näin."
        self.assertTrue(v.piece_problems(self.heard, 60))

    def test_other_folders_of_the_same_recordings_are_really_compared(self):
        files, cuts = v.elsewhere()
        own = {x["source_file"]["file"] for x in v.load(f"{v.FOLDER}/manifest.json")["items"]}
        self.assertGreater(len(own & set(files)), 8)
        self.assertGreater(len([c for c in cuts if c[1] in own]), 30)


if __name__ == "__main__":
    unittest.main()
