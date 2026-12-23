import pathlib
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
import validate_human_novellas as v  # noqa: E402

GOOD = "WEBVTT\n\n1.1\n00:00:00.500 --> 00:00:02.000\nPäivän yllätys\n\n2.1\n00:00:03.000 --> 00:00:06.000\nTulen kouluun aikaisin,\n\n2.2\n00:00:06.000 --> 00:00:08.000\nja ovi on kiinni.\n"


class HumanNovellas(unittest.TestCase):
    def test_repository_passes(self):
        self.assertEqual(v.problems(), [])

    def test_reads_lines_and_joins_paragraphs_as_the_app_does(self):
        lines = v.cues(GOOD)
        self.assertEqual(lines[1][:4], (2, 1, 3.0, 6.0))
        self.assertEqual(v.spoken(lines), "Päivän yllätys\n\nTulen kouluun aikaisin, ja ovi on kiinni.")
        self.assertEqual(v.caption_problems(lines, 8.2), [])

    def test_refuses_wrong_times_order_and_speed(self):
        self.assertTrue(v.caption_problems(v.cues(GOOD), 5))                                   # longer than the recording
        self.assertTrue(v.caption_problems(v.cues(GOOD.replace("2.2\n", "2.3\n")), 8.2))       # a line is missing
        self.assertTrue(v.caption_problems(v.cues(GOOD.replace("00:00:06.000 --> 00:00:08.000", "00:00:06.000 --> 00:00:06.200")), 8.2))
        self.assertTrue(v.caption_problems(v.cues(GOOD.replace("00:00:06.000 --> 00:00:08.000", "00:00:04.000 --> 00:00:08.000")), 8.2))

    def test_refuses_a_file_that_is_not_captions(self):
        with self.assertRaises(ValueError):
            v.cues("Päivän yllätys")
        with self.assertRaises(ValueError):
            v.cues(GOOD.replace(" --> ", " - "))


if __name__ == "__main__":
    unittest.main()
