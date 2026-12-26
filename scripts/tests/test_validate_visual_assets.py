import json
from pathlib import Path
import shutil
import sys
import tempfile
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from validate_visual_assets import check,check_word_photos,ROOT,WORDS_BANK,WORDS_DIR

class VisualAssetTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name)
        for globpath in ("assets/images/illustrations/*.svg","assets/images/illustrations/library.json","assets/images/pictures/sources.json","learning/exercises/a1/image-led/lessons.json"):
            for p in ROOT.glob(globpath):
                target=self.root/p.relative_to(ROOT)
                target.parent.mkdir(parents=True,exist_ok=True)
                shutil.copy2(p,target)
    def test_real_svg_and_photo_sources_valid(self):
        self.assertEqual(check(self.root),[])
    def test_photo_source_is_not_photo_binary(self):
        self.assertTrue(any("not all" in e.lower() or "missing" in e.lower()
                            for e in check(self.root,require_pictures=True)))
    def test_orphan_svg_detected(self):
        p=self.root/"assets/images/illustrations/unowned.svg"
        p.write_text("<svg/>")
        self.assertTrue(any("Unlisted" in e for e in check(self.root)))
    def test_missing_alt_detected(self):
        p=self.root/"assets/images/illustrations/library.json"
        x=json.loads(p.read_text())
        x["items"][0]["alt_fi"]=""
        p.write_text(json.dumps(x))
        self.assertTrue(any("description" in e for e in check(self.root)))
    def test_all_new_photo_ids_have_ungraded_lessons(self):
        data=json.loads((self.root/"assets/images/pictures/sources.json").read_text())
        lessons=json.loads((self.root/"learning/exercises/a1/image-led/lessons.json").read_text())
        self.assertEqual(len(data["items"]),71)
        self.assertEqual(len(lessons["items"]),71)
        self.assertEqual(set(x["id"] for x in data["items"]),
                         set(x["image_id"] for x in lessons["items"]))
        self.assertTrue(all(x["response_status"]=="ungraded" for x in lessons["items"]))

    def test_ungraded_picture_mission_cannot_reference_unknown_image(self):
        p=self.root/"learning/exercises/a1/image-led/lessons.json"
        data=json.loads(p.read_text())
        data["items"][0]["image_id"]="not-existing"
        p.write_text(json.dumps(data))
        self.assertTrue(any("unknown source ID" in e for e in check(self.root)))
    def test_svg_script_is_rejected(self):
        p=self.root/"assets/images/illustrations/clock-15-30.svg"
        text=p.read_text()
        p.write_text(text.replace("</svg>","<script>alert(1)</script></svg>"))
        self.assertTrue(any("Untrusted SVG" in e for e in check(self.root)))

    def test_photo_license_cannot_be_silently_changed(self):
        path=self.root/"assets/images/pictures/sources.json"
        data=json.loads(path.read_text())
        data["items"][4]["license"]="all-rights-reserved"
        path.write_text(json.dumps(data))
        self.assertTrue(any("license" in e.lower() for e in check(self.root)))

    def test_image_missions_never_auto_grade_speaking(self):
        path=self.root/"learning/exercises/a1/image-led/lessons.json"
        data=json.loads(path.read_text())
        data["items"][7]["response_status"]="official_YKI_B1"
        path.write_text(json.dumps(data))
        self.assertTrue(any("assessment" in e.lower() for e in check(self.root)))

    def test_photo_license_url_must_match_its_licence(self):
        path=self.root/"assets/images/pictures/sources.json"
        data=json.loads(path.read_text())
        row=next(x for x in data["items"] if x["license"]=="CC BY 2.0")
        row["license_url"]="https://creativecommons.org/licenses/by-nc/2.0/"
        path.write_text(json.dumps(data))
        self.assertTrue(any("license" in e.lower() for e in check(self.root)))

    def test_photo_without_its_own_mission_is_rejected(self):
        p=self.root/"learning/exercises/a1/image-led/lessons.json"
        data=json.loads(p.read_text())
        data["items"]=[x for x in data["items"] if x["image_id"]!="oulu-apteekki"]
        p.write_text(json.dumps(data))
        self.assertTrue(any("one image-driven" in e for e in check(self.root)))

class WordPhotoTests(unittest.TestCase):
    """Photos of things for the dictionary's word sets (assets/images/words)."""
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name)
        manifest=json.loads((ROOT/WORDS_DIR/"available.json").read_text(encoding="utf-8"))
        bank=json.loads((ROOT/WORDS_BANK).read_text(encoding="utf-8"))
        manifest["assets"]=manifest["assets"][:3];manifest["verified_count"]=3
        ids={a["id"] for a in manifest["assets"]}
        bank["items"]=[i for i in bank["items"] if i["image_id"] in ids]
        (self.root/WORDS_DIR).mkdir(parents=True);(self.root/WORDS_BANK).parent.mkdir(parents=True)
        for a in manifest["assets"]:shutil.copy2(ROOT/a["path"],self.root/a["path"])
        self.manifest=manifest;self.bank=bank
        self.write()
    def write(self):
        (self.root/WORDS_DIR/"available.json").write_text(json.dumps(self.manifest),encoding="utf-8")
        (self.root/WORDS_BANK).write_text(json.dumps(self.bank),encoding="utf-8")
    def problems(self):
        self.write()
        return " | ".join(check_word_photos(self.root))
    def test_the_repository_and_a_small_copy_of_it_are_valid(self):
        self.assertEqual(check_word_photos(),[])
        self.assertEqual(check_word_photos(self.root),[])
    def test_a_photo_needs_an_open_licence_an_author_and_its_page(self):
        self.manifest["assets"][0]["license"]="CC BY-NC 2.0"
        self.manifest["assets"][1]["author"]=" "
        self.manifest["assets"][2]["source_url"]=""
        found=self.problems()
        self.assertIn("Unapproved word photo license",found)
        self.assertEqual(found.count("Missing word photo attribution"),2)
    def test_changed_bytes_and_an_unlisted_file_are_found(self):
        path=self.root/self.manifest["assets"][0]["path"]
        path.write_bytes(path.read_bytes()[:-2]+b"\x00\xff\xd9")
        shutil.copy2(self.root/self.manifest["assets"][1]["path"],self.root/WORDS_DIR/"extra.jpg")
        found=self.problems()
        self.assertIn("hash mismatch",found);self.assertIn("Unlisted word photo",found)
    def test_one_photo_is_one_word_that_stands_in_its_sentence(self):
        self.bank["items"][0]["mark_fi"]="puuttuu"
        self.bank["items"][1]["image_id"]=self.bank["items"][2]["image_id"]
        found=self.problems()
        self.assertIn("Word form is not once in its sentence",found);self.assertIn("exactly one dictionary word per word photo",found)

if __name__=="__main__":
    unittest.main()
