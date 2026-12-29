#!/usr/bin/env python3
"""Voice «Коротко на слух», the stories of «Розкажи, як було» and the partners of «Розмова телефоном», «Домовитися» and «Справа на 20 хвилин» with one synthetic voice (LEARN, never EXAM).

Every text is synthesized sentence by sentence and joined with short silences at an unchanged speed: one OGG/Vorbis file
per recording in assets/audio/short-recordings/ and assets/audio/told-stories/, one per line of a call in
assets/audio/phone-calls/, and the same in assets/audio/task-answers/, assets/audio/two-listeners/, assets/audio/timed-answers/, assets/audio/deals/, assets/audio/matters/ and assets/audio/exam-voice/. The manifest of each folder keeps where
each sentence starts and ends, so a learner who missed something hears that sentence again and not the whole recording.
The banks write numbers as words, so what is printed is what is said.

The voice is Piper fi-harri-low, one synthetic voice; nobody has checked these recordings by ear. It is not multi-talker
audio.

    python3 scripts/render_brief_audio.py            # render what is missing or whose text changed
    python3 scripts/render_brief_audio.py --check    # verify files against the manifest and the bank, render nothing

Environment: HOSPODAR_PIPER_VOICE (path to fi-harri-low.onnx), HOSPODAR_PIPER_BIN (default "piper").
"""
from __future__ import annotations

import hashlib
import json
import pathlib
import re
import sys
import tempfile
import wave
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from typing import Callable

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from render_library_audio import LIBRARY, MODEL_SHA, NOT_SPEAKABLE, PIPER, ROOT, SENTENCE_GAP, VOICE, duration_of, run, sha  # noqa: E402

LIMITS = "this is not multi-talker audio and has no background noise. Nobody has listened to these files; a mispronounced word is possible."


@dataclass(frozen=True)
class Collection:
    bank: str
    out_dir: str
    kind: str
    noun: str
    suffix: str                                 # of the id in assets/audio/library.json
    seconds: tuple[float, float]
    purpose: str
    limits: str
    texts: Callable[[dict], list[dict]]         # the recordings of one set

    @property
    def out(self) -> pathlib.Path:
        return ROOT / self.out_dir

    @property
    def manifest(self) -> pathlib.Path:
        return self.out / "manifest.json"

    def recordings(self) -> list[dict]:
        bank = json.loads((ROOT / self.bank).read_text(encoding="utf-8"))
        return [{**t, "level": s["level"], "place": s["place"]} for s in bank.get("sets") or bank["items"] for t in self.texts(s)]


BRIEFS = Collection("learning/exercises/b1/listening/short-recordings-v1.json", "assets/audio/short-recordings", "tts_short_recordings", "short recordings", "short-recording", (8, 45),
                    "Voicemails, notices, news items and advertisements of 8-45 seconds for LEARN «Коротко на слух». Not an exam recording.",
                    f"One synthetic voice reads every caller, station and radio item: {LIMITS}", lambda s: s["briefs"] + s["delayed_check"]["briefs"])
STORIES = Collection("learning/exercises/b1/speaking/told-stories-v1.json", "assets/audio/told-stories", "tts_told_stories", "told stories", "told-story", (25, 60),
                     "Stories of 25-60 seconds that people tell about something that happened, for LEARN «Розкажи, як було». Not an exam recording.",
                     f"One synthetic voice reads every teller, women and men alike: {LIMITS}", lambda s: [s["story"]])
CALLS = Collection("learning/exercises/b1/speaking/phone-calls-v1.json", "assets/audio/phone-calls", "tts_phone_calls", "lines of phone calls", "phone-line", (0.8, 25),
                   "The partner's lines of the phone calls of LEARN «Розмова телефоном», one recording for each line. Not an exam recording.",
                   f"One synthetic voice speaks for every partner: {LIMITS}",
                   lambda s: [{"id": f"{c['id']}-r{n}", "text_fi": t["partner_fi"]} for c in (s["call"], s["delayed_check"]["call"]) for n, t in enumerate(c["turns"], 1)])
ANSWERS = Collection("learning/exercises/b1/exam-prep/speaking-tasks-v1.json", "assets/audio/task-answers", "tts_task_answers", "possible answers to speaking tasks", "task-answer", (12, 60),
                     "A possible answer to each speaking situation of LEARN «Від завдання до відповіді», heard only after the learner's own. Not an exam recording and not a sample of a YKI level.",
                     f"One synthetic voice speaks for every learner's answer: {LIMITS}",
                     lambda s: [{"id": t["id"], "text_fi": t["model_fi"]} for t in (s["task"], s["delayed_check"]["task"])])
LISTENERS = Collection("learning/exercises/b1/exam-prep/two-listeners-v1.json", "assets/audio/two-listeners", "tts_two_listeners", "lines and possible answers for two listeners", "listener-line", (0.8, 45),
                       "How each of the two listeners opens the talk, the one question, and a possible answer to each, for LEARN «Двом слухачам». Not an exam recording and not a sample of a YKI level.",
                       f"One synthetic voice speaks for every listener and every possible answer: {LIMITS}",
                       lambda s: [{"id": f"{m['id']}-{what}", "text_fi": text} for m in (s["main"], s["delayed_check"]["matter"]) for what, text in (
                           ("opens-a", m["a"]["opens_fi"]), ("opens-b", m["b"]["opens_fi"]), ("ask", m["ask"]["fi"]),
                           ("model-a", m["models"]["a_fi"]), ("model-b", m["models"]["b_fi"]), ("model-ask", m["models"]["ask_fi"]))])
TIMED = Collection("learning/exercises/b1/exam-prep/timed-training-v1.json", "assets/audio/timed-answers", "tts_timed_answers", "possible answers of the timed trainings", "timed-answer", (8, 90),
                   "A possible answer to each spoken task of LEARN «На час», heard only after the learner's own. Not an exam recording and not a sample of a YKI level.",
                   f"One synthetic voice speaks for every learner's answer: {LIMITS}",
                   lambda s: [{"id": t["id"], "text_fi": t["model_fi"]} for r in (s["run"], s["delayed_check"]["run"]) for t in r["tasks"]] if s["skill"] == "speaking" else [])
DEALS = Collection("learning/exercises/b1/speaking/deals-v1.json", "assets/audio/deals", "tts_deals", "lines of talks with own facts", "deal-line", (0.8, 25),
                   "The partner's lines of the talks of LEARN «Домовитися», one recording for each line of every way through a talk. Not an exam recording.",
                   f"One synthetic voice speaks for every partner: {LIMITS}",
                   lambda s: [{"id": f"{t['id']}-{line['id']}", "text_fi": line["partner_fi"]} for t in (s["talk"], s["delayed_check"]["talk"]) for line in t["nodes"] + t["ends"]])
MATTERS = Collection("learning/exercises/b1/scenarios/matters-v1.json", "assets/audio/matters", "tts_matters", "messages and lines of longer matters", "matter-line", (0.8, 30),
                     "The voice message of each matter of LEARN «Справа на 20 хвилин» and the partner's lines of its talk, one recording for each line of every way. Not an exam recording.",
                     f"One synthetic voice speaks for every caller and partner: {LIMITS}",
                     lambda m: [{"id": f"{m['id']}-voice", "text_fi": m["voice"]["text_fi"]}] + [{"id": f"{m['talk']['id']}-{line['id']}", "text_fi": line["partner_fi"]} for line in m["talk"]["nodes"] + m["talk"]["ends"]])
EXAM_VOICE = Collection("learning/exercises/b1/exam-patterns/exam-voice-v1.json", "assets/audio/exam-voice", "tts_exam_voice", "sentences of the simulation's voice", "exam-voice", (0.4, 25),
                        "The voice of the simulation: its instructions before a part and its short commands inside listening and speaking (scripts/list_exam_voice.mjs lists the sentences). The app's own words, not the official instructions.",
                        f"One synthetic voice reads every sentence: {LIMITS}", lambda s: [s])
COLLECTIONS = (BRIEFS, STORIES, CALLS, ANSWERS, LISTENERS, TIMED, DEALS, MATTERS, EXAM_VOICE)


def sentences(text: str) -> list[str]:
    """The same split as briefSentences in packages/domain/src/briefs.ts."""
    return [m.group(0) for m in re.finditer(r"\S.*?(?:[.!?](?=\s|$)|$)", text)]


def render(c: Collection, item: dict, tmp: pathlib.Path) -> dict:
    parts = sentences(item["text_fi"])
    if NOT_SPEAKABLE.search(item["text_fi"]):
        raise ValueError(f"{item['id']}: write numbers and signs as words")
    joined, spans, at, fmt, out = tmp / "joined.wav", [], 0, None, None
    for n, text in enumerate(parts):
        wav = tmp / f"s{n:02d}.wav"
        run([PIPER, "--model", str(VOICE), "--output_file", str(wav)], input=(text + "\n").encode("utf-8"), timeout=180)
        with wave.open(str(wav), "rb") as f:
            this, frames = (f.getnchannels(), f.getsampwidth(), f.getframerate()), f.readframes(f.getnframes())
        if fmt is None:
            fmt = this
            if fmt[:2] != (1, 2):
                raise ValueError("Unexpected Piper audio format")
            out = wave.open(str(joined), "wb")
            out.setnchannels(fmt[0]); out.setsampwidth(fmt[1]); out.setframerate(fmt[2])
        elif this != fmt:
            raise ValueError("Inconsistent sentence format")
        length = len(frames) // fmt[1]
        if length < fmt[2] * 0.3:
            raise ValueError(f"{item['id']}: sentence {n + 1} is shorter than 0.3 s — nothing was spoken?")
        out.writeframes(frames)
        spans.append([round(at / fmt[2], 2), round((at + length) / fmt[2], 2)])
        at += length
        if n < len(parts) - 1:
            gap = round(fmt[2] * SENTENCE_GAP)
            out.writeframes(b"\x00" * (gap * fmt[1])); at += gap
    out.close()
    target = c.out / f"{item['id']}.ogg"
    target.parent.mkdir(parents=True, exist_ok=True)
    run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(joined), "-vn", "-map_metadata", "-1",
         "-fflags", "+bitexact", "-flags:a", "+bitexact", "-c:a", "libvorbis", "-q:a", "4", "-serial_offset", "1", str(target)], timeout=180)
    data, seconds, words = target.read_bytes(), duration_of(target), len(item["text_fi"].split())
    if not data.startswith(b"OggS") or not c.seconds[0] <= seconds <= c.seconds[1] or not (0.6 if words < 4 else 1.0) <= words / seconds <= 3.2:  # a name on the phone is one long word
        raise ValueError(f"{item['id']}: {words} words in {seconds:.1f} s, {len(data)} bytes — check the synthesis")
    return {"id": item["id"], "level": item["level"], "path": f"{c.out_dir}/{item['id']}.ogg", "duration_seconds": round(seconds, 2), "bytes": len(data),
            "sha256": hashlib.sha256(data).hexdigest(), "text_sha256": sha(item["text_fi"]), "sentences": spans}


def fresh(c: Collection, item: dict, row: dict | None) -> bool:
    p = c.out / f"{item['id']}.ogg"
    return bool(row) and p.is_file() and row.get("text_sha256") == sha(item["text_fi"]) and hashlib.sha256(p.read_bytes()).hexdigest() == row.get("sha256")


def check(c: Collection) -> list[str]:
    if not c.manifest.is_file():
        return [f"{c.out_dir}/manifest.json is missing"]
    items, manifest, errors = c.recordings(), json.loads(c.manifest.read_text(encoding="utf-8")), []
    if manifest.get("synthetic") is not True or manifest.get("speakers") != 1 or manifest.get("checked_by_ear") is not False:
        errors.append(f"{c.out_dir}/manifest.json must say: synthetic, one speaker, not checked by ear")
    rows = {r["id"]: r for r in manifest["items"]}
    lib = {e["path"]: e for e in json.loads(LIBRARY.read_text(encoding="utf-8"))["entries"]}
    for item in items:
        r = rows.get(item["id"])
        if not fresh(c, item, r):
            errors.append(f"{item['id']}: no recording of this text — render it again"); continue
        spans = r["sentences"]
        if len(spans) != len(sentences(item["text_fi"])) or any(a >= b for a, b in spans) or any(x[1] > y[0] for x, y in zip(spans, spans[1:])) or spans[-1][1] > r["duration_seconds"] + 0.1:
            errors.append(f"{item['id']}: the places of the sentences do not fit the text")
        if r["level"] != item["level"]:
            errors.append(f"{item['id']}: level differs from the bank")
        e = lib.get(r["path"])
        if not e or e.get("synthetic") is not True or e.get("actual_human") is not False or e.get("kind") != c.kind:
            errors.append(f"{item['id']}: assets/audio/library.json must list it as synthetic, not human")
    named = {i["id"] for i in items}
    errors += [f"{i}: in the manifest, not in the bank" for i in sorted(set(rows) - named)]
    errors += [f"{c.out_dir}/{p.name}: no recording of the bank uses it" for p in sorted(c.out.glob("*.ogg")) if p.stem not in named]
    return errors


def render_all(c: Collection) -> None:
    items = c.recordings()
    old = {r["id"]: r for r in json.loads(c.manifest.read_text(encoding="utf-8"))["items"]} if c.manifest.is_file() else {}

    def one(item: dict) -> dict:
        if fresh(c, item, old.get(item["id"])):
            return {**old[item["id"]], "level": item["level"]}
        with tempfile.TemporaryDirectory() as t:
            r = render(c, item, pathlib.Path(t))
        print(f"rendered {r['id']}: {r['duration_seconds']} s, {r['bytes']} bytes", flush=True)
        return r

    with ThreadPoolExecutor(3) as pool:
        rows = list(pool.map(one, items))
    for p in c.out.glob("*.ogg"):
        if p.stem not in {r["id"] for r in rows}:
            p.unlink()
    c.manifest.write_text(json.dumps({
        "schema_version": "1.0.0",
        "purpose": c.purpose,
        "texts": c.bank, "synthetic": True, "speakers": 1, "checked_by_ear": False,
        "voice": {"name": "Piper fi-harri-low", "model_sha256": MODEL_SHA, "sample_rate_hz": 16000,
                  "source": "https://github.com/rhasspy/piper/releases/tag/v0.0.2", "dataset_licence": "CC0-1.0"},
        "limits": c.limits,
        "sentences": "[start, end] of each sentence in seconds, in the order of the text",
        "total_seconds": round(sum(r["duration_seconds"] for r in rows), 2), "total_bytes": sum(r["bytes"] for r in rows), "items": rows,
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    place = {i["id"]: i["place"] for i in items}
    lib = json.loads(LIBRARY.read_text(encoding="utf-8"))
    old = [e.get("kind") for e in lib["entries"]]
    at = old.index(c.kind) if c.kind in old else len(old)                                       # the collection keeps its place in the file
    rest = [e for e in lib["entries"] if e.get("kind") != c.kind]
    lib["entries"][:] = rest[:at] + [{
        "id": f"{r['id']}-{c.suffix}", "kind": c.kind, "path": r["path"], "synthetic": True, "actual_human": False,
        "license": "original_project_speech", "author": "Hospodar YKI / Piper Harri (low)", "source_page": "https://github.com/MykolaDotsenko/hospodar-yki",
        "duration_seconds": r["duration_seconds"], "level": r["level"], "topic": place[r["id"]], "transcript_ref": c.bank, "lesson_ref": c.bank,
        "qa": "machine_checked_not_checked_by_ear"} for r in rows] + rest[at:]
    lib["counts"][c.kind] = len(rows)
    lib["counts"]["total_files"] = len(lib["entries"])
    lib[c.kind.removeprefix("tts_") + "_manifest"] = f"{c.out_dir}/manifest.json"
    LIBRARY.write_text(json.dumps(lib, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"done: {len(rows)} {c.noun}, {sum(r['duration_seconds'] for r in rows) / 60:.1f} min, {sum(r['bytes'] for r in rows) / 1e6:.1f} MB, {len(lib['entries'])} audio files in the library")


def main(argv: list[str]) -> int:
    if "--check" in argv:
        failed = False
        for c in COLLECTIONS:
            errors = check(c)
            for e in errors:
                print("FAIL:", e)
            failed = failed or bool(errors)
            if not errors:
                rows = json.loads(c.manifest.read_text(encoding="utf-8"))["items"]
                print(f"PASS: {len(rows)} synthetic {c.noun} match the bank ({sum(r['duration_seconds'] for r in rows) / 60:.0f} min, "
                      f"{sum(r['bytes'] for r in rows) / 1e6:.1f} MB; one voice, not checked by ear)")
        return 1 if failed else 0
    if not VOICE.is_file() or hashlib.sha256(VOICE.read_bytes()).hexdigest() != MODEL_SHA:
        raise SystemExit(f"Piper voice not found or SHA mismatch: {VOICE}")
    for c in COLLECTIONS:
        render_all(c)
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
