import copy
import pathlib
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
import validate_fast_speech as v  # noqa: E402

CLIP = {"id": "x", "audio": "x", "seconds": 12, "text_fi": "Sit ku mä tuun töistä, ni mä meen suoraan kauppaan.",
        "questions": [{"evidence_fi": "suoraan kauppaan"}], "glosses": [{"term_fi": "suoraan"}],
        "stops": [{"from": 0, "to": 3, "words": [{"said_fi": w} for w in ("mä", "tuun", "töistä")]}, {"from": 3, "to": 6, "words": [{"said_fi": w} for w in ("meen", "suoraan", "kauppaan")]}]}


class FastSpeech(unittest.TestCase):
    def test_repository_passes(self):
        self.assertEqual(v.problems(), [])

    def test_quotes_stops_and_explained_words_stand_in_the_text(self):
        self.assertEqual(v.clip_problems(CLIP, 12), [])
        def wrong(change):
            clip = copy.deepcopy(CLIP)
            change(clip)
            return v.clip_problems(clip, 12)
        self.assertTrue(wrong(lambda c: c["questions"][0].update(evidence_fi="suoraan kotiin")))
        self.assertTrue(wrong(lambda c: c["glosses"][0].update(term_fi="suora")))
        self.assertTrue(wrong(lambda c: c["stops"][0]["words"][0].update(said_fi="minä")))
        self.assertTrue(wrong(lambda c: c["stops"].reverse()))
        self.assertTrue(wrong(lambda c: c.update(text_fi=c["text_fi"].replace("Sit ku", "Sit niinku ku"))))

    def test_no_place_of_a_recording_is_used_twice(self):
        self.assertEqual(v.overlaps([("a", 1, 0, 10, True), ("b", 1, 10, 20, False), ("c", 2, 5, 9, True)]), [])
        self.assertTrue(v.overlaps([("a", 1, 0, 10, True), ("b", 1, 8, 20, False)]))
        self.assertTrue(v.overlaps([("long", 1, 0, 60, False), ("next", 1, 61, 70, False), ("inside", 1, 30, 40, True)]))

    def test_a_source_is_the_one_the_lessons_name(self):
        source = v.load(f"{v.FOLDER}/manifest.json")["sources"][0]
        other = v.load(source["other_passages"])
        self.assertEqual(v.source_problems(source, other), [])
        self.assertTrue(v.source_problems({**source, "license": "CC BY-SA 4.0"}, other))


if __name__ == "__main__":
    unittest.main()
