"""YTP-14: a dead video is named, a silent network is not a verdict, and nothing is forgotten. YouTube is never asked here."""
from pathlib import Path
import json
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import check_youtube_links as links  # noqa: E402


class YoutubeLinkTests(unittest.TestCase):
    def test_every_video_a_learner_can_press_is_known_to_the_status_file(self):
        self.assertEqual(links.problems(json.loads(links.STATUS.read_text(encoding="utf-8"))), [])
        self.assertGreater(len(links.linked()), 100)

    def test_verdicts(self):
        self.assertEqual([links.verdict(c) for c in (200, 401, 403)], [links.THERE] * 3)  # no embedding is not «gone»: the app only links
        self.assertEqual([links.verdict(c) for c in (404, 400)], [links.GONE] * 2)
        self.assertEqual([links.verdict(c) for c in (None, 429, 500, 503)], [links.UNKNOWN] * 4)

    def test_one_bad_answer_is_asked_again(self):
        answers = iter([404, 503, 200])
        self.assertEqual(links.look("abcdefghijk", lambda _: next(answers), 0), links.THERE)
        self.assertEqual(links.look("abcdefghijk", lambda _: 404, 0), links.GONE)
        answers = iter([404, 404, None])
        self.assertEqual(links.look("abcdefghijk", lambda _: next(answers), 0), links.UNKNOWN)

    def test_since_is_kept_silence_keeps_the_earlier_verdict_and_a_video_can_come_back(self):
        old = {"unavailable": [{"video_id": v, "since": "2026-01-01"} for v in ("a", "b", "c")]}
        new = links.merge(old, {"a": links.GONE, "b": links.UNKNOWN, "c": links.THERE, "d": links.GONE, "e": links.UNKNOWN}, "2026-02-02")
        self.assertEqual(new["unavailable"], [{"video_id": "a", "since": "2026-01-01"}, {"video_id": "b", "since": "2026-01-01"}, {"video_id": "d", "since": "2026-02-02"}])
        self.assertEqual(new["no_answer"], ["b", "e"])

    def test_a_new_link_without_a_check_is_a_problem(self):
        status = json.loads(links.STATUS.read_text(encoding="utf-8"))
        status["videos"] = status["videos"][1:]
        self.assertTrue(any("never checked" in p for p in links.problems(status)))


if __name__ == "__main__":
    unittest.main()
