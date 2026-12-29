#!/usr/bin/env python3
"""Recordings by people instead of the synthetic voice: one page to read from, one command to bring the takes in (LEARN).

Most recordings of the app are read by one synthetic voice. A person who speaks Finnish natively can replace them without
installing anything: `build` writes one HTML file with the texts, a recorder and the consent form; the page sends nothing
and saves one file, which the reader hands over. `import` checks the consent and the texts, cuts the silent ends, brings
every take to one speech level and writes it to assets/audio/human/readers/. The app then plays the person instead of the
synthetic voice wherever that text is heard, names the reader and the licence, and falls back to the synthetic recording
for the rest. The synthetic files stay as they are.

    python3 scripts/recording_kit.py list                               # the sets of texts, and how many a person has read
    python3 scripts/recording_kit.py build phone-calls --out kit.html   # the page for one set (--missing: only what nobody has read)
    python3 scripts/recording_kit.py import luettu-phone-calls-….json   # bring the takes in (needs ffmpeg)
    python3 scripts/recording_kit.py --check                            # files, hashes, texts, consent, credits (CI)
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import html
import json
import pathlib
import re
import subprocess
import sys
import tempfile

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import render_brief_audio  # noqa: E402
import render_dialogue_audio  # noqa: E402
import render_input_audio  # noqa: E402
import render_word_audio  # noqa: E402
import render_library_audio  # noqa: E402
from render_library_audio import LIBRARY, ROOT, sha  # noqa: E402

OUT = "assets/audio/human/readers"
MANIFEST = ROOT / OUT / "manifest.json"
TEMPLATE = ROOT / "scripts/recording-kit-template.html"
SCHEMA = "hospodar-reader-takes-v1"
KIND = "human_reader_take"
LICENCE = "CC BY 4.0"
LEVEL_DB, FADE = -20, .02
#: letters a second a person reads aloud; outside of it something was cut, added or left out
PACE = (6.0, 22.0)
#: the app plays single sentences of these recordings again, so a take must have a pause between them
BY_SENTENCE = ("assets/audio/short-recordings/", "assets/audio/told-stories/")


def sets() -> dict[str, dict]:
    """Every set of texts a person can read: the recordings that stand alone, line by line."""
    lines = lambda bank: [{"replaces": f"{bank.out_dir}/{l['file']}", "text": l["text_fi"]} for l in bank.lines()]  # noqa: E731
    out = {"dialogues": {"title": "keskustelukumppanin repliikit", "lines": lines(render_dialogue_audio.BANK)},
           "sentences": {"title": "lyhyet virkkeet", "lines": lines(render_input_audio.BANK)},
           "words": {"title": "sanakirjan esimerkkivirkkeet", "lines": lines(render_word_audio.BANK)},
           "reading-library": {"title": "lyhyet tekstit", "lines": [{"replaces": f"{render_library_audio.OUT_DIR}/{i['id']}.ogg", "text": i["title_fi"] + ("" if i["title_fi"][-1] in "?!." else ".") + "\n\n" + i["text_fi"]}
                               for i in json.loads((ROOT / render_library_audio.TEXTS).read_text(encoding="utf-8"))["items"]]}}
    titles = {"short-recordings": "viestit, kuulutukset ja uutiset", "told-stories": "kerrotut tapahtumat", "phone-calls": "puhelinkeskustelujen repliikit",
              "task-answers": "vastaukset puhetehtäviin", "two-listeners": "repliikit kahdelle kuulijalle", "timed-answers": "vastaukset ajastettuihin puhetehtäviin", "deals": "sopimiskeskustelujen repliikit", "matters": "pitkien asioiden viestit ja repliikit",
              "exam-voice": "harjoituskokeen ohjeet ja lyhyet kehotukset"}
    for c in render_brief_audio.COLLECTIONS:
        name = c.out_dir.rsplit("/", 1)[1]
        out[name] = {"title": titles[name], "lines": [{"replaces": f"{c.out_dir}/{r['id']}.ogg", "text": r["text_fi"]} for r in c.recordings()]}
    return out


def load_manifest() -> dict:
    return json.loads(MANIFEST.read_text(encoding="utf-8"))


def build(name: str, target: pathlib.Path, missing: bool) -> int:
    chosen = sets()[name]
    read = {i["replaces"] for i in load_manifest()["items"]} if missing else set()
    lines = [{"id": l["replaces"], "sha": sha(l["text"]), "text": l["text"]} for l in chosen["lines"] if l["replaces"] not in read]
    data = json.dumps({"set": name, "lines": lines}, ensure_ascii=False).replace("</", "<\\/")
    page = TEMPLATE.read_text(encoding="utf-8").replace("__TITLE__", html.escape(chosen["title"])).replace("__SCHEMA__", SCHEMA).replace("__DATA__", data)
    target.write_text(page, encoding="utf-8")
    return len(lines)


def ffmpeg(*args: str) -> str:
    return subprocess.run(["ffmpeg", "-hide_banner", "-nostdin", *args], capture_output=True, text=True, check=True, timeout=120).stderr


def silences(path: pathlib.Path, length: float) -> list[tuple[float, float]]:
    log = ffmpeg("-i", str(path), "-af", "silencedetect=noise=-38dB:d=0.18", "-f", "null", "-")
    starts = [max(0.0, float(x)) for x in re.findall(r"silence_start: (-?[\d.]+)", log)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", log)]
    return list(zip(starts, [*ends, length][: len(starts)]))


def sentence_places(text: str, length: float, pauses: list[tuple[float, float]]) -> list[list[float]] | None:
    """Where each sentence sounds: the pauses that split the take most like the lengths of its sentences. None when there are too few."""
    parts = render_brief_audio.sentences(text)
    inner = [p for p in pauses if p[0] > .3 and p[1] < length - .3]
    if len(parts) == 1:
        return [[0.0, round(length, 2)]]
    if len(inner) < len(parts) - 1:
        return None
    letters = [sum(c.isalpha() for c in p) for p in parts]
    pace = length / sum(letters)
    best: dict[int, tuple[float, list[int]]] = {-1: (0.0, [])}
    for n in range(len(parts) - 1):
        step: dict[int, tuple[float, list[int]]] = {}
        for i, (a, b) in enumerate(inner):
            options = [(cost + (a - (inner[j][1] if j >= 0 else 0) - letters[n] * pace) ** 2 - (b - a), path + [i]) for j, (cost, path) in best.items() if j < i]
            if options:
                step[i] = min(options)
        best = step
        if not best:
            return None
    cost, path = min(((c + (length - inner[i][1] - letters[-1] * pace) ** 2, p) for i, (c, p) in best.items()))
    # the ear of silencedetect is late: a sentence starts a moment before the pause is over, and rings on a moment into the next
    edges = [0.0, *[x for i in path for x in (min(inner[i][0] + .06, sum(inner[i]) / 2), max(inner[i][1] - .12, sum(inner[i]) / 2))], length]
    return [[round(edges[k], 2), round(edges[k + 1], 2)] for k in range(0, len(edges), 2)]


def duration(path: pathlib.Path) -> float:
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)], capture_output=True, text=True, check=True, timeout=60).stdout)


def bring_in(pack: dict) -> tuple[list[dict], list[str]]:
    """The takes that can be used, written to disk, and what was wrong with the rest."""
    if pack.get("schema") != SCHEMA or pack.get("licence") != LICENCE or pack.get("adult") is not True or pack.get("native_speaker") is not True:
        raise SystemExit("not a package of this kit, or the reader did not agree to the licence")
    reader = str(pack.get("reader", "")).strip()
    if not 1 <= len(reader) <= 60 or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(pack.get("consented_on"))):
        raise SystemExit("the reader's name or the date of the consent is missing")
    known = {l["replaces"]: l["text"] for s in sets().values() for l in s["lines"]}
    slug = "r" + hashlib.sha256(reader.encode()).hexdigest()[:8]
    done, bad = [], []
    for take in pack["takes"]:
        where = take.get("id")
        text = known.get(where)
        if text is None or take.get("text_sha256") != sha(text):
            bad.append(f"{where}: the text is not in the app any more, or it changed after it was read")
            continue
        with tempfile.TemporaryDirectory() as t:
            raw, wav = pathlib.Path(t) / "take", pathlib.Path(t) / "take.wav"
            raw.write_bytes(base64.b64decode(take["audio"], validate=True))
            try:
                # silent ends off; what is left keeps a breath before and after
                ends = "silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.12"
                ffmpeg("-loglevel", "error", "-y", "-i", str(raw), "-map", "0:a:0", "-ac", "1", "-ar", "24000", "-af", f"highpass=f=60,{ends},areverse,{ends},areverse", str(wav))
                length = duration(wav)
            except (subprocess.CalledProcessError, ValueError):
                bad.append(f"{where}: the take cannot be played")
                continue
            pace = sum(c.isalpha() for c in text) / max(length, .01)
            if not PACE[0] <= pace <= PACE[1]:
                bad.append(f"{where}: {length:.1f} s for this text — something was left out, added or the take is silent")
                continue
            log = ffmpeg("-i", str(wav), "-af", "volumedetect", "-f", "null", "-")
            mean, peak = (float(re.search(rf"{k}_volume: (-?[\d.]+) dB", log).group(1)) for k in ("mean", "max"))
            gain = round(min(LEVEL_DB - mean, -1 - peak), 2)
            path = f"{OUT}/{slug}/{where.removeprefix('assets/audio/')}"
            (ROOT / path).parent.mkdir(parents=True, exist_ok=True)
            ffmpeg("-loglevel", "error", "-y", "-i", str(wav), "-af", f"volume={gain}dB,afade=t=in:d={FADE},afade=t=out:st={max(0, length - FADE):.3f}:d={FADE}",
                   "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", "-c:a", "libvorbis", "-q:a", "4", str(ROOT / path))
            places = sentence_places(text, length, silences(ROOT / path, length))
        if places is None and where.startswith(BY_SENTENCE):
            bad.append(f"{where}: no pauses between the sentences, so a sentence could not be played again on its own")
            (ROOT / path).unlink()
            continue
        data = (ROOT / path).read_bytes()
        done.append({"replaces": where, "path": path, "reader": reader, "licence": LICENCE, "consented_on": pack["consented_on"], "text_sha256": sha(text),
                     "duration_seconds": round(length, 2), "sentences": places or [], "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()})
    return done, bad


def save(new: list[dict]) -> None:
    manifest = load_manifest()
    replaced = {i["replaces"] for i in new}
    for old in manifest["items"]:                                    # a second reading of a text takes the place of the first
        if old["replaces"] in replaced and old["path"] not in {i["path"] for i in new}:
            (ROOT / old["path"]).unlink(missing_ok=True)
    manifest["items"] = sorted([i for i in manifest["items"] if i["replaces"] not in replaced] + new, key=lambda i: i["replaces"])
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    lib = json.loads(LIBRARY.read_text(encoding="utf-8"))
    lib["entries"] = [e for e in lib["entries"] if e.get("kind") != KIND] + [{
        "id": f"reader-{hashlib.sha256(i['path'].encode()).hexdigest()[:12]}", "kind": KIND, "path": i["path"], "synthetic": False, "actual_human": True, "license": "CC-BY-4.0",
        "author": i["reader"], "source_page": "https://github.com/MykolaDotsenko/hospodar-yki", "duration_seconds": i["duration_seconds"], "level": "A2.2-B1",
        "topic": i["replaces"].split("/")[2], "transcript_ref": i["replaces"], "qa": "length_and_level_checked_by_machine"} for i in manifest["items"]]
    lib["counts"][KIND], lib["counts"]["total_files"], lib["readers_manifest"] = len(manifest["items"]), len(lib["entries"]), f"{OUT}/manifest.json"
    LIBRARY.write_text(json.dumps(lib, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def problems() -> list[str]:
    known = {l["replaces"]: l["text"] for s in sets().values() for l in s["lines"]}
    bad, items = [], load_manifest()["items"]
    lib = {e["path"]: e for e in json.loads(LIBRARY.read_text(encoding="utf-8"))["entries"]}
    if len({i["replaces"] for i in items}) != len(items):
        bad.append("one text has two readings")
    for i in items:
        p = ROOT / i["path"]
        if i["replaces"] not in known or i["text_sha256"] != sha(known.get(i["replaces"], "")):
            bad.append(f"{i['path']}: its text changed or is gone — read it again or remove the take")
        if not p.is_file() or hashlib.sha256(p.read_bytes()).hexdigest() != i["sha256"]:
            bad.append(f"{i['path']}: the file is missing or is not the one that was brought in")
        if i["licence"] != LICENCE or not i["reader"].strip() or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", i["consented_on"]):
            bad.append(f"{i['path']}: reader, licence or consent is missing")
        if not (lib.get(i["path"]) or {}).get("actual_human"):
            bad.append(f"{i['path']}: assets/audio/library.json must list it as a person's recording")
    on_disk = {p.relative_to(ROOT).as_posix() for p in (ROOT / OUT).rglob("*.ogg")}
    bad += [f"{p}: not in the manifest" for p in sorted(on_disk - {i["path"] for i in items})]
    return bad


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--check", action="store_true")
    sub = ap.add_subparsers(dest="do")
    sub.add_parser("list")
    b = sub.add_parser("build"); b.add_argument("set", choices=sorted(sets())); b.add_argument("--out", type=pathlib.Path, required=True); b.add_argument("--missing", action="store_true")
    i = sub.add_parser("import"); i.add_argument("package", type=pathlib.Path)
    args = ap.parse_args()
    if args.do == "list":
        read = {i["replaces"] for i in load_manifest()["items"]}
        for name, s in sets().items():
            print(f"{name:18} {len(s['lines']):5} texts, {sum(l['replaces'] in read for l in s['lines']):4} read by a person — {s['title']}")
        return 0
    if args.do == "build":
        print(f"{args.out}: {build(args.set, args.out, args.missing)} texts")
        return 0
    if args.do == "import":
        done, bad = bring_in(json.loads(args.package.read_text(encoding="utf-8")))
        save(done)
        print("\n".join(f"left out — {x}" for x in bad))
        print(f"brought in {len(done)} of {len(done) + len(bad)} takes")
    bad = problems()
    print("\n".join(f"FAIL: {x}" for x in bad) if bad else f"PASS: {len(load_manifest()['items'])} texts read by people")
    return 1 if bad else 0


if __name__ == "__main__":
    raise SystemExit(main())
