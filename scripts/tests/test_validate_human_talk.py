import pathlib
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
import validate_human_talk as v  # noqa: E402

GOOD = "WEBVTT\n\n1.1\n00:00:00.500 --> 00:00:02.000\nTää on tosi tuttua,\n\n1.2\n00:00:02.000 --> 00:00:04.000\nku mä puhun töissä.\n"


class HumanTalk(unittest.TestCase):
    def test_repository_passes(self):
        self.assertEqual(v.problems(), [])

    def test_captions_keep_spoken_forms_but_no_fillers(self):
        self.assertEqual(v.caption_problems(v.captions.cues(GOOD), 4.1), [])
        self.assertTrue(v.caption_problems(v.captions.cues(GOOD.replace("ku mä", "ku niinku mä")), 4.1))
        self.assertTrue(v.caption_problems(v.captions.cues(GOOD.replace("ku mä", "ku tota mä")), 4.1))
        self.assertEqual(v.caption_problems(v.captions.cues(GOOD.replace("ku mä puhun", "ku mietin tota asiaa")), 4.1), [])

    def test_refuses_wrong_times_and_speed(self):
        self.assertTrue(v.caption_problems(v.captions.cues(GOOD), 3))
        self.assertTrue(v.caption_problems(v.captions.cues(GOOD.replace("00:00:04.000", "00:00:02.300")), 4.1))

    def test_a_word_is_found_only_as_a_whole_word(self):
        self.assertTrue(v.word_in("mä", "ku mä puhun"))
        self.assertFalse(v.word_in("mä", "tämä on"))

    def test_a_source_keeps_its_own_page_and_licence(self):
        for folder, (page, licence) in v.SOURCES.items():
            self.assertEqual(v.source_problems(folder, page, licence), [])
            other = "CC BY 4.0" if licence != "CC BY 4.0" else "CC BY-SA 4.0"
            self.assertTrue(v.source_problems(folder, page, other))


if __name__ == "__main__":
    unittest.main()
