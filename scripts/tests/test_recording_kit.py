"""The kit for people who read the app's texts aloud: consent, unchanged texts, places of sentences, one take in and out."""
import base64
import json
import pathlib
import shutil
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
import recording_kit as kit  # noqa: E402

LINE = next(l for l in kit.sets()["phone-calls"]["lines"] if len(kit.render_brief_audio.sentences(l["text"])) == 2)


def pack(**over):
    take = {"id": LINE["replaces"], "text_sha256": kit.sha(LINE["text"]), "type": "audio/ogg", "audio": base64.b64encode((kit.ROOT / LINE["replaces"]).read_bytes()).decode()}
    return {"schema": kit.SCHEMA, "set": "phone-calls", "reader": "Testi Lukija", "adult": True, "native_speaker": True, "licence": kit.LICENCE, "consented_on": "2026-12-24", "takes": [take], **over}


class RecordingKit(unittest.TestCase):
    def test_repository_passes(self):
        self.assertEqual(kit.problems(), [])

    def test_every_text_of_the_kit_replaces_a_recording_that_exists(self):
        for name, chosen in kit.sets().items():
            self.assertTrue(chosen["lines"], name)
            for line in chosen["lines"]:
                self.assertTrue((kit.ROOT / line["replaces"]).is_file(), line["replaces"])

    def test_nothing_comes_in_without_a_name_and_a_complete_consent(self):
        for wrong in ({"licence": "CC BY-NC 4.0"}, {"adult": False}, {"native_speaker": False}, {"reader": "  "}, {"consented_on": ""}, {"schema": "x"}):
            with self.assertRaises(SystemExit, msg=str(wrong)):
                kit.bring_in(pack(**wrong))

    def test_a_take_of_a_changed_or_unknown_text_is_left_out(self):
        for change in ({"text_sha256": "0" * 64}, {"id": "assets/audio/phone-calls/../../x.ogg"}):
            p = pack()
            p["takes"][0].update(change)
            done, bad = kit.bring_in(p)
            self.assertEqual((done, len(bad)), ([], 1))

    def test_sentences_are_split_at_the_pauses_that_fit_their_lengths(self):
        text = "Lyhyt alku. Tämä toinen virke on selvästi pitempi kuin ensimmäinen."
        # a breath inside the second sentence is not a border
        places = kit.sentence_places(text, 6.0, [(0.0, .1), (1.0, 1.5), (3.6, 3.85)])
        self.assertEqual([round(places[0][1], 1), round(places[1][0], 1)], [1.1, 1.4])
        self.assertIsNone(kit.sentence_places(text, 6.0, []))
        self.assertEqual(kit.sentence_places("Yksi virke vain.", 2.0, [(.9, 1.2)]), [[0.0, 2.0]])

    @unittest.skipUnless(shutil.which("ffmpeg"), "needs ffmpeg")
    def test_a_take_goes_through_from_the_package_to_the_list_of_recordings(self):
        package = pack()
        with tempfile.TemporaryDirectory() as t:
            root = pathlib.Path(t)
            manifest, library = root / kit.OUT / "manifest.json", root / "library.json"
            manifest.parent.mkdir(parents=True)
            manifest.write_text(json.dumps({"items": []}), encoding="utf-8")
            library.write_text(json.dumps({"entries": [], "counts": {}}), encoding="utf-8")
            with mock.patch.object(kit, "ROOT", root), mock.patch.object(kit, "MANIFEST", manifest), mock.patch.object(kit, "LIBRARY", library), \
                    mock.patch.object(kit, "sets", lambda: {"phone-calls": {"title": "", "lines": [LINE]}}):
                done, bad = kit.bring_in(package)
                self.assertEqual((len(done), bad), (1, []))
                self.assertEqual(len(done[0]["sentences"]), 2)
                kit.save(done)
                self.assertEqual(kit.problems(), [])
                self.assertEqual(json.loads(library.read_text(encoding="utf-8"))["entries"][0]["author"], "Testi Lukija")
                (root / done[0]["path"]).write_bytes(b"other")
                self.assertTrue(kit.problems())


if __name__ == "__main__":
    unittest.main()
