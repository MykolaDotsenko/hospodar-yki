#!/usr/bin/env python3
"""Visual media ownership, UTF-8 alt, SVG safety, truthful physical photo checks."""
from __future__ import annotations
import argparse
import hashlib
import json
from pathlib import Path
import sys
import xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parents[1]
# Open licences a photo may carry, each with its one canonical deed URL (AGENTS rule 8: CC0, CC BY, CC BY-SA, PD).
LICENSES={"CC BY-SA 4.0":"https://creativecommons.org/licenses/by-sa/4.0/","CC BY-SA 3.0":"https://creativecommons.org/licenses/by-sa/3.0/",
          "CC BY-SA 2.0":"https://creativecommons.org/licenses/by-sa/2.0/","CC BY 3.0":"https://creativecommons.org/licenses/by/3.0/",
          "CC BY 4.0":"https://creativecommons.org/licenses/by/4.0/","CC BY 2.0":"https://creativecommons.org/licenses/by/2.0/",
          "CC0":"https://creativecommons.org/publicdomain/zero/1.0/"}
# The allowlist: a new photo is added here on purpose, with its source record, binary row and ungraded mission.
EXPECTED_IDS={"kauppatori-turku","s-market-kauppa","kerava-kerrostalo","espoo-bussipysakki","turku-paakirjasto","intercity-junassa","maunula-terveysasema","qwensel-kahvila-turku",
    # search round 19.12.2026
    "tampere-kaupin-kampus-pysakki","tampere-raitiovaunu-hameenkatu","helsinki-raitiovaunu-13","oulu-apteekki","turku-pullonpalautus","vuosaari-hyvinvointikeskus-kela",
    "jyvaskyla-nova-paivystys","tampere-taloyhtion-jatepiste","jyvaskyla-lajittelupiste","helsinki-ekopiste-pysakointihalli","rovaniemi-lentoasema-ekopiste",
    "helsinki-malmin-poliisitalo","oulu-aanestyspaikka","vantaa-ilolan-koulu",
    # search round 20.12.2026
    "karkola-apteekki","seinajoki-kela","voisalmi-palvelut","tampere-isolammen-koirapuisto",
    "helsinki-herttoniemi-lainausautomaatti","tuuri-ruokapuodin-kassat","helsinki-pesutupa-1990","fiskars-pesutupa-1860",
    # search round 22.12.2026
    "tori-lihapiirakka-hinta","pirkkala-ei-talvikunnossapitoa","helsinki-valurinkatu-alikulku","jyvaskyla-siirtokehotus",
    # search round 22.12.2026
    "helsinki-lauttasaari-pumppu","helsinki-ruoholahti-penkki","helsinki-uusi-sauna-pukuhuone","kajaani-sairaala-opaste",
    "helsinki-pasila-pakettiautomaatti","piha-lapikulku-kielletty","helsinki-hameentie-katutyo","vantaa-vantaankoski-luokkahuone",
    "helsinki-postinjakaja","jarvenpaa-just-opasteet","helsinki-oodi-lukijat","helsinki-siivouspaiva-vaatteet",
    "helsinki-dallapenpuisto-kirpputori","helsinki-hakamaentie-tyomaa","vantaa-myyrmaki-kirjasto-varaukset","sorvaus-puutyo",
    "helsinki-herttoniemi-kuivausteline",
    # search round 26.12.2026
    "oulu-heikkoa-jaata","tampere-netti-nysse","jyvaskyla-yksityisalue-pysakointi","helsinki-hietalahti-lumityot",
    "helsinki-munkkiniemi-koirakyltti","jyvaskyla-ladut-suljettu","helsinki-sturenkatu-ammattiopisto","espoo-niittykummun-leikkipaikka",
    "helsinki-lahijuna-merkit","iisalmi-elokuvateatteri-kuvalipas","vantaa-kiviston-terveysasema-ovi","tampere-annala-kuljetusrobotti",
    "tikkurila-juna-asema-laituri","vantaa-hakunila-raitiotietyomaa","kerava-kirjojen-kierratyskarry","helsinki-hakaniemi-kierratysauto",
    "parikkala-ei-mopoille","kajaani-tavarakirppis","linja-autopysakin-merkit","lahti-launeen-kirjaston-lehtisali"}
WORDS_DIR="assets/images/words"
WORDS_BANK="knowledge/dictionaries/b1/object-words-v1.json"
def check_word_photos(root:Path=ROOT)->list[str]:
    """Photos of things for the dictionary's word sets: open licence, author, page, exact bytes; one photo = one word."""
    errors=[]
    try:
        manifest=json.loads((root/WORDS_DIR/"available.json").read_text(encoding="utf-8"))
        words=json.loads((root/WORDS_BANK).read_text(encoding="utf-8")).get("items",[])
    except (ValueError,OSError) as e:
        return [f"Invalid word photo manifest or bank: {e}"]
    rows=manifest.get("assets",[]);ids=set();paths=set()
    if manifest.get("verified_count")!=len(rows):errors.append("Word photo count mismatch")
    for row in rows:
        rid=str(row.get("id"));p=str(row.get("path",""))
        if rid in ids or p in paths:errors.append("Repeated word photo "+rid)
        ids.add(rid);paths.add(p)
        if not p.startswith(WORDS_DIR+"/") or not p.endswith(".jpg") or ".." in Path(p).parts:
            errors.append("Unsafe word photo path "+p);continue
        if row.get("license") not in LICENSES or row.get("license_url")!=LICENSES[row["license"]]:
            errors.append("Unapproved word photo license "+rid)
        if not all(str(row.get(k) or "").strip() for k in ("author","title","alt_uk","changes")) or not str(row.get("source_url","")).startswith("https://"):
            errors.append("Missing word photo attribution/alt "+rid)
        asset=root/p
        if not asset.is_file():errors.append("Word photo missing "+p);continue
        raw=asset.read_bytes()
        if not raw.startswith(b"\xff\xd8\xff") or not raw.endswith(b"\xff\xd9"):errors.append("Bad JPEG header/trailer "+p)
        if row.get("state")!="verified_binary" or len(raw)!=row.get("bytes") or hashlib.sha256(raw).hexdigest()!=row.get("sha256"):
            errors.append("Word photo byte count/hash mismatch "+p)
    for orphan in sorted({p.relative_to(root).as_posix() for p in (root/WORDS_DIR).glob("*.*") if p.suffix.lower() in (".jpg",".jpeg",".png",".webp")}-paths):
        errors.append("Unlisted word photo "+orphan)
    used=[w.get("image_id") for w in words]
    if len(used)!=len(set(used)) or set(used)!=ids:errors.append("Expected exactly one dictionary word per word photo")
    for w in words:
        mark=str(w.get("mark_fi") or "")
        if not mark or str(w.get("sentence_fi","")).count(mark)!=1:errors.append("Word form is not once in its sentence "+str(w.get("id")))
    return errors

def check(root:Path=ROOT,require_pictures:bool=False)->list[str]:
    errors=[]
    def load(rel):
        try:return json.loads((root/rel).read_text(encoding="utf-8"))
        except (ValueError,KeyError,OSError) as e:
            errors.append(f"Invalid manifest {rel}: {e}")
            return {}
    illustrations=load("assets/images/illustrations/library.json").get("items",[])
    ids=set();files=set()
    for item in illustrations:
        identifier=item.get("id")
        if identifier in ids: errors.append("Duplicate SVG ID "+str(identifier))
        ids.add(identifier)
        p=item.get("path","")
        if not p.startswith("assets/images/illustrations/") or ".." in Path(p).parts or not p.endswith(".svg"):
            errors.append("Unsafe SVG path "+p);continue
        path=root/p
        files.add(path)
        if not path.is_file():errors.append("Missing SVG "+p);continue
        try:
            raw=path.read_text(encoding="utf-8")
            parsed=ET.fromstring(raw)
            if parsed.tag!="{http://www.w3.org/2000/svg}svg":
                errors.append("Not SVG root "+p)
            ids_svg={e.attrib.get("id") for e in parsed.iter()}
            if not {"title","desc"}.issubset(ids_svg) or "aria-labelledby" not in parsed.attrib:
                errors.append("SVG inaccessible "+p)
            if "<script" in raw or "xlink:href" in raw or "<foreignObject" in raw or "href=\"http" in raw or "href=\u0027http" in raw:
                errors.append("Untrusted SVG active or remote content "+p)
        except (ET.ParseError,UnicodeError) as e:
            errors.append(f"Unparseable SVG {p}: {e}")
        if not item.get("alt_fi") or not item.get("alt_uk") or item.get("mode")!="LEARN_only":
            errors.append("Missing description/mode "+p)
        if item.get("license")!="project_original":
            errors.append("Unverified SVG licensing "+p)
    for f in (root/"assets/images/illustrations").glob("*.svg"):
        if f not in files:errors.append("Unlisted learning illustration "+str(f))
    sources=load("assets/images/pictures/sources.json").get("items",[])
    if {x.get("id") for x in sources}!=EXPECTED_IDS or len(sources)!=len(EXPECTED_IDS):
        errors.append("Picture source allowlist drift")
    source_by_id={x.get("id"):x for x in sources}
    by_path=set()
    for source in sources:
        p=source.get("path","")
        if not p.startswith("assets/images/pictures/") or not p.endswith(".jpg") or ".." in Path(p).parts or p in by_path:
            errors.append("Unsafe or repeated picture path "+p)
        by_path.add(p)
        if source.get("license") not in LICENSES or source.get("license_url")!=LICENSES[source.get("license")]:
            errors.append("Unapproved photo license "+p)
        if not all(source.get(k) for k in ("author","source_url","alt_fi","alt_uk","prompt_fi")):
            errors.append("Missing photo attribution/alt "+p)
        if source.get("offline_ready") is not False:
            errors.append("Sources are not a readiness record "+p)
    lessons=load("learning/exercises/a1/image-led/lessons.json").get("items",[])
    if {x.get("image_id") for x in lessons}!=set(source_by_id) or len(lessons)!=len(source_by_id):
        errors.append("Expected exactly one image-driven independent Finnish mission per photo")
    seen_lessons=set()
    for lesson in lessons:
        lid=lesson.get("lesson_id")
        if lid in seen_lessons:errors.append("Repeated image lesson "+str(lid))
        seen_lessons.add(lid)
        if lesson.get("image_id") not in source_by_id:
            errors.append("Image lesson has unknown source ID "+str(lid))
        if lesson.get("response_status")!="ungraded" or not lesson.get("initial_prompt_fi") or not lesson.get("transfer_prompt_fi"):
            errors.append("Unsafe unreviewed image lesson assessment "+str(lid))
    availability=root/"assets/images/pictures/available.json"
    ready=[]
    if availability.exists():
        data=load("assets/images/pictures/available.json")
        ready=data.get("assets",[])
        if data.get("verified_count")!=len(ready):errors.append("Photo manifest count mismatch")
        ids_ready=set();path_ready=set()
        for row in ready:
            rid=row.get("id")
            if rid not in source_by_id or rid in ids_ready:
                errors.append("Unknown or duplicate photo ID "+str(rid));continue
            ids_ready.add(rid)
            original=source_by_id[rid]
            path=row.get("path","")
            path_ready.add(path)
            if path!=original.get("path"):
                errors.append("Manifest/source path mismatch "+str(rid));continue
            asset=root/path
            if not asset.is_file():
                errors.append("Manifest photo missing "+path);continue
            raw=asset.read_bytes()
            if not raw.startswith(b"\xff\xd8\xff") or not raw.endswith(b"\xff\xd9"):
                errors.append("Bad JPEG header/trailer "+path)
            if len(raw)!=row.get("bytes") or hashlib.sha256(raw).hexdigest()!=row.get("sha256"):
                errors.append("JPEG byte count/hash mismatch "+path)
            if (row.get("state")!="verified_binary" or row.get("license")!=original.get("license") or row.get("license_url")!=original.get("license_url")
                    or not row.get("author") or row.get("author")!=original.get("author") or not row.get("alt_fi") or not row.get("alt_uk")):
                errors.append("Picture rights/QA incomplete "+path)
        if require_pictures and (len(ready)!=len(sources) or data.get("status")!="binary_sha256_validated"):
            errors.append("Not all photo binaries committed")
    elif require_pictures:
        errors.append("Photo availability missing: no verified pictures")
    actual={p.relative_to(root).as_posix() for p in (root/"assets/images/pictures").glob("*.jpg")}
    listed={x.get("path") for x in ready}
    for orphan in actual-listed:errors.append("Unlisted orphan picture "+orphan)
    if require_pictures and actual!=by_path:
        errors.append("Expected picture file paths incomplete")
    return errors

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--require-pictures",action="store_true")
    args=parser.parse_args()
    problems=check(require_pictures=args.require_pictures)+check_word_photos()
    for issue in problems:print("FAIL:",issue,file=sys.stderr)
    if problems:raise SystemExit(1)
    print(f"PASS visual: local lesson SVGs + {len(EXPECTED_IDS)} attributable open-licensed photos, one ungraded mission each; photo bytes checked when present.")
