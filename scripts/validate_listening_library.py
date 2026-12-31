#!/usr/bin/env python3
"""Validate the unified local-audio library and four-week reference plan."""
from __future__ import annotations
import json
import pathlib

ROOT=pathlib.Path(__file__).resolve().parents[1]
def load(path):return json.loads((ROOT/path).read_text(encoding="utf-8"))
def require(ok,msg):
    if not ok:raise AssertionError(msg)

def main():
    lib=load("assets/audio/library.json")
    plan=load("learning/plans/listening-4-weeks.json")
    tts=load("learning/exercises/b1/audio-training/index.json")
    audio=load("assets/audio/available.json")
    require(lib["counts"]["total_files"]>=63,"Total count")
    require(len(lib["entries"])==lib["counts"]["total_files"],"Actual number of files")
    seen=set()
    for x in lib["entries"]:
        rel=x["path"]
        require(rel not in seen,"Duplicate: "+rel)
        seen.add(rel)
        require((ROOT/rel).is_file(),"Missing audio: "+rel)
        require(x["synthetic"] != x["actual_human"],"Audio kind mismatch: "+rel)
        require((ROOT/rel).read_bytes().startswith(b"OggS") if rel.endswith((".ogg",".oga")) else (ROOT/rel).read_bytes()[:3]==b"ID3" or (ROOT/rel).read_bytes()[:1]==b"\xff","Bad format: "+rel)
    actual_sources={e["path"] for e in audio["items"]}
    actual_tts={v["path"] for item in tts["lessons"] for v in item["audio_versions"]}
    require(actual_sources.isdisjoint(actual_tts),"Overlapping source and TTS sets")
    librivox=set()
    mp=ROOT/"learning/exercises/b1/audio-training/librivox-human.json"
    if mp.is_file():
        human=load("learning/exercises/b1/audio-training/librivox-human.json")
        librivox={i["path"] for i in human["items"]}
    longfiles=set()
    lp2=ROOT/"learning/exercises/b1/audio-long/lessons.json"
    if lp2.is_file():
        longpack=load("learning/exercises/b1/audio-long/lessons.json")
        longfiles={e["path"] for e in longpack["lessons"]}
    course=ROOT/"learning/exercises/b1/audio-long/course-lessons-v1.json"
    if course.is_file():
        longfiles|={e["path"] for e in load("learning/exercises/b1/audio-long/course-lessons-v1.json")["lessons"]}
    start=ROOT/"learning/exercises/b1/diagnostics/start-step-v1.json"                                         # «Звідки почати курс»: the two recordings of its second step
    if start.is_file():
        longfiles|={e["path"] for e in load("learning/exercises/b1/diagnostics/start-step-v1.json")["lessons"]}
    checks=ROOT/"learning/exercises/b1/held-out/listening-checks-v1.json"                                    # only the delayed checks load these
    if checks.is_file():
        longfiles|={e["path"] for e in load("learning/exercises/b1/held-out/listening-checks-v1.json")["lessons"]}
    stories=set()
    story_manifest=ROOT/"learning/exercises/b1/audio-long/human-stories.json"
    if story_manifest.exists():
        stories={entry["audio_path"] for entry in load("learning/exercises/b1/audio-long/human-stories.json")["items"]}
    exam=set()
    exam_manifest=ROOT/"learning/exercises/b1/exam-patterns/practice-forms-v2.json"
    if exam_manifest.exists():
        exam={u["path"] for u in load("learning/exercises/b1/exam-patterns/practice-forms-v2.json")["listening"]}
    for full in sorted((ROOT/"learning/exercises/b1/exam-patterns/full-sets").glob("*.json")):                     # the ten full sets: their recordings and the lines of their conversations
        doc=load(str(full.relative_to(ROOT)))
        exam|={u["path"] for u in doc["listening"]}|{t["path"] for u in doc["speaking"] for t in u.get("turns",[]) if "path" in t}
    read_aloud=set()
    read_aloud_manifest=ROOT/"assets/audio/reading-library/manifest.json"
    if read_aloud_manifest.exists():
        read_aloud={r["path"] for r in load("assets/audio/reading-library/manifest.json")["items"]}
    lines=set()                                   # recordings of single lines: the dialogue partner, the form -> meaning sentences, the dictionary sentences, a partner on the phone; short voicemails and notices
    for folder in ("dialogues","structured-input","words","sentences","games","short-recordings","told-stories","phone-calls","task-answers","two-listeners","timed-answers","deals","matters","exam-voice"):
        if (ROOT/f"assets/audio/{folder}/manifest.json").exists():
            lines|={r["path"] for r in load(f"assets/audio/{folder}/manifest.json")["items"]}
    lines|={c["path"] for r in load("assets/audio/human/fleurs-fi/manifest.json")["items"] for c in r["clips"]}      # phrases by native speakers
    novellas={r["path"] for r in load("assets/audio/human/selkonovellit/manifest.json")["items"]}                 # short stories read by a person
    talk={r["path"] for folder in ("tamk-keskustelu","sotepeda-digitaidot","miestamo-mattila","matikkakummit","yrittajan-matematiikka","oppimisen-pelot","puheterapeutin-tyo","furman-taidot","lammassaari-harrastus","sinkkonen-lapset","pesonen-matkailu","peuhkuri-myynti","pajari-ymparisto","airaksinen-selkokieli","jatkotoimenpiteet","moskeija-vierailu","kirkko-vierailu","leipomo-maatilalla","muhonen-viljelija","hartikainen-mansikkatila","saavutettava-opetus","opiskelijan-nakokulma","kieli-opetuksessa","opiskelu-ennen-ja-nyt","siivousfirma","suomea-ammattiin","synagoga-vierailu","puheluita-toista","palvelutilanteita","tyoelaman-puhetilanteet","yrittajan-tarina","kestava-matkailu","matkailuinnovaatiot","matkailun-vaikutukset","tutkijan-tyo","oppimisvaikeus-aikuisena","nopea-puhe","asenne","real-finnish") for r in load(f"assets/audio/human/{folder}/manifest.json")["items"]}  # passages of real conversations
    require(seen==actual_sources|actual_tts|librivox|longfiles|stories|exam|read_aloud|lines|novellas|talk,"Index doesn't match actual recording manifests")
    require(len(plan["days"])==28,"Four week plan incomplete")
    ordered=[d["lesson_id"] for d in plan["days"] if d["lesson_id"]]
    require(len(ordered)==23 and len(set(ordered))==23,"Lesson coverage count")
    require(set(ordered)=={x["id"] for x in tts["lessons"]},"Unknown study lessons")
    for day in plan["days"]:
        require(sum(day["minutes"].values())==20,"Wrong duration: day "+str(day["day"]))
        require(day["controls"]["transcription_hidden_until_first_attempt"] is True,"Transcript leak")
        require(day["controls"]["first_listen_score_only_for_unseen_material"] is True,"Practice leakage")
    print(json.dumps({"status":"PASS","audio_files":len(seen),"study_days":28,"unique_lesson_ids":len(ordered)},ensure_ascii=False))

if __name__=="__main__":main()
