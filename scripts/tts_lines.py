"""Voice short printed Finnish lines of a LEARN bank with one synthetic voice, one OGG/Vorbis file per line.

Shared by render_dialogue_audio.py (the partner's lines), render_input_audio.py (the sentences of the form -> meaning
sets) and render_word_audio.py (the example sentences of the dictionary). A bank names its lines, folder and texts; everything that keeps a recording honest is here: the printed line is
never changed (digits are read as written out in the folder's spoken-forms.json), the manifest carries the hash of the
printed line, of what was said and of the file, and every entry says synthetic, one speaker, not checked by ear.
"""
from __future__ import annotations

import dataclasses
import hashlib
import json
import pathlib
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from typing import Callable

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from render_library_audio import LIBRARY, MODEL_SHA, NOT_SPEAKABLE, PIPER, ROOT, VOICE, duration_of, run, sha  # noqa: E402


@dataclasses.dataclass(frozen=True)
class LineBank:
    kind: str                                    # library.json kind
    out_dir: str                                 # folder of the recordings, manifest and spoken forms
    lines: Callable[[], list[dict]]              # every line: key, file name and printed text
    about: dict                                  # the manifest's purpose and source files
    limits: str                                  # the manifest's limits
    manifest_key: str                            # library.json field that points to the manifest
    entry: Callable[[dict], dict]                # library.json fields of one recording: id, level, topic, refs
    noun: str = "lines"
    min_bytes: int = 6000

    @property
    def out(self) -> pathlib.Path:
        return ROOT / self.out_dir

    @property
    def manifest(self) -> pathlib.Path:
        return self.out / "manifest.json"

    @property
    def spoken_forms(self) -> pathlib.Path:
        return self.out / "spoken-forms.json"


def spoken(line: dict, forms: dict) -> str:
    value = line["text_fi"]
    for printed, said in forms.get(line["key"], []):
        if value.count(printed) != 1:
            raise ValueError(f"{line['key']}: «{printed}» must occur exactly once in the line (found {value.count(printed)})")
        value = value.replace(printed, said)
    bad = NOT_SPEAKABLE.findall(value)
    if bad:
        raise ValueError(f"{line['key']}: the line still has {sorted(set(bad))} — add a spoken form")
    return value


def load_inputs(bank: LineBank):
    all_lines = bank.lines()
    forms = json.loads(bank.spoken_forms.read_text(encoding="utf-8"))["items"]
    stray = set(forms) - {l["key"] for l in all_lines}
    if stray:
        raise ValueError(f"spoken-forms.json names lines that do not exist: {sorted(stray)}")
    return all_lines, forms


class OddTake(ValueError):
    """The take is much too fast, slow, short or long: the voice sometimes swallows or drags a line."""


def render(bank: LineBank, line: dict, said: str, tmp: pathlib.Path, takes: int = 5) -> dict:
    """One recording. An odd take is thrown away and made again; a line that stays odd gets no recording and fails the run."""
    for left in range(takes - 1, -1, -1):
        try:
            return one_take(bank, line, said, tmp)
        except OddTake:
            if left == 0:
                raise
    raise AssertionError("unreachable")


def one_take(bank: LineBank, line: dict, said: str, tmp: pathlib.Path) -> dict:
    wav = tmp / "line.wav"
    run([PIPER, "--model", str(VOICE), "--output_file", str(wav)], input=(said + "\n").encode("utf-8"), timeout=180)
    target = bank.out / line["file"]
    target.parent.mkdir(parents=True, exist_ok=True)
    run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(wav), "-vn", "-map_metadata", "-1",
         "-fflags", "+bitexact", "-flags:a", "+bitexact", "-c:a", "libvorbis", "-q:a", "4", "-serial_offset", "1", str(target)], timeout=180)
    data = target.read_bytes()
    if not data.startswith(b"OggS") or len(data) < bank.min_bytes:
        raise ValueError(f"{line['key']}: bad Ogg payload")
    seconds = duration_of(target)
    letters = sum(c.isalpha() for c in said)
    if not 0.8 <= seconds <= 20:
        raise OddTake(f"{line['key']}: {seconds:.1f}s is outside 0.8–20 s")
    # letters, not words: Finnish words differ too much in length. The recordings of this voice lie between 7.6 and 14.6 a second.
    if not 7.0 <= letters / seconds <= 16.0:
        raise OddTake(f"{line['key']}: {letters} letters in {seconds:.1f}s is not a speaking pace — check the synthesis")
    return {"key": line["key"], "path": f"{bank.out_dir}/{line['file']}", "duration_seconds": round(seconds, 2), "bytes": len(data),
            "sha256": hashlib.sha256(data).hexdigest(), "text_sha256": sha(line["text_fi"]), "spoken_sha256": sha(said)}


def check(bank: LineBank) -> list[str]:
    try:
        all_lines, forms = load_inputs(bank)
    except ValueError as e:
        return [str(e)]
    if not bank.manifest.is_file():
        return [f"{bank.out_dir}/manifest.json is missing"]
    errors = []
    manifest = json.loads(bank.manifest.read_text(encoding="utf-8"))
    if manifest.get("synthetic") is not True or manifest.get("speakers") != 1 or manifest.get("checked_by_ear") is not False:
        errors.append("manifest must say: synthetic, one speaker, not checked by ear")
    rows = {r["key"]: r for r in manifest["items"]}
    for line in all_lines:
        r = rows.get(line["key"])
        if not r:
            errors.append(f"{line['key']}: no recording in the manifest"); continue
        try:
            said = spoken(line, forms)
        except ValueError as e:
            errors.append(str(e)); continue
        if r.get("text_sha256") != sha(line["text_fi"]):
            errors.append(f"{line['key']}: the printed line changed after the recording was made — render it again")
        if r.get("spoken_sha256") != sha(said):
            errors.append(f"{line['key']}: the spoken form changed after the recording was made — render it again")
        p = ROOT / r["path"]
        if not p.is_file():
            errors.append(f"{line['key']}: {r['path']} is missing"); continue
        data = p.read_bytes()
        if hashlib.sha256(data).hexdigest() != r.get("sha256") or len(data) != r.get("bytes") or not data.startswith(b"OggS"):
            errors.append(f"{line['key']}: file does not match the manifest's sha256/bytes")
    errors += [f"manifest names a line that does not exist: {k}" for k in sorted(set(rows) - {l["key"] for l in all_lines})]
    on_disk = {p.name for p in bank.out.glob("*.ogg")}
    named = {pathlib.Path(r["path"]).name for r in manifest["items"]}
    errors += [f"{bank.out_dir}/{n}: no line uses it" for n in sorted(on_disk - named)]
    lib = {e["path"]: e for e in json.loads(LIBRARY.read_text(encoding="utf-8"))["entries"]}
    for r in manifest["items"]:
        e = lib.get(r["path"])
        if not e:
            errors.append(f"{r['key']}: no assets/audio/library.json entry")
        elif e.get("synthetic") is not True or e.get("actual_human") is not False or e.get("kind") != bank.kind:
            errors.append(f"{r['key']}: library entry must say synthetic, not human")
    return errors


def main(bank: LineBank, argv: list[str]) -> int:
    if "--check" in argv:
        errors = check(bank)
        for e in errors:
            print("FAIL:", e)
        if not errors:
            rows = json.loads(bank.manifest.read_text(encoding="utf-8"))["items"]
            print(f"PASS: {len(rows)} synthetic {bank.noun} match their printed text "
                  f"({sum(r['duration_seconds'] for r in rows):.0f} s, {sum(r['bytes'] for r in rows) / 1e6:.1f} MB; one voice, not checked by ear)")
        return 1 if errors else 0
    if not VOICE.is_file() or hashlib.sha256(VOICE.read_bytes()).hexdigest() != MODEL_SHA:
        raise SystemExit(f"Piper voice not found or SHA mismatch: {VOICE}")
    all_lines, forms = load_inputs(bank)
    old = {r["key"]: r for r in json.loads(bank.manifest.read_text(encoding="utf-8"))["items"]} if bank.manifest.is_file() else {}

    odd: list[str] = []

    def row(line: dict, said: str) -> tuple[dict | None, bool]:
        r = old.get(line["key"])
        target = bank.out / line["file"]
        fresh = r and target.is_file() and r.get("text_sha256") == sha(line["text_fi"]) and r.get("spoken_sha256") == sha(said) \
            and hashlib.sha256(target.read_bytes()).hexdigest() == r.get("sha256")
        if fresh:
            return r, False
        with tempfile.TemporaryDirectory() as t:
            try:
                return render(bank, line, said, pathlib.Path(t)), True
            except OddTake as e:                                           # the other lines are still written down: hours of takes are not lost
                odd.append(str(e))
                return None, False

    todo = [(x, spoken(x, forms)) for x in all_lines]                       # every line can be said before the first one is rendered
    with ThreadPoolExecutor(max_workers=3) as pool:                        # each line is its own piper process; the order of the rows stays
        done = list(pool.map(lambda x: row(*x), todo))
    rows, rendered = [r for r, _ in done if r], sum(new for _, new in done)
    for stale in {p.name for p in bank.out.glob("*.ogg")} - {pathlib.Path(r["path"]).name for r in rows}:
        (bank.out / stale).unlink()
    manifest = {
        "schema_version": "1.0.0", **bank.about, "spoken_forms": f"{bank.out_dir}/spoken-forms.json",
        "synthetic": True, "speakers": 1, "checked_by_ear": False,
        "voice": {"name": "Piper fi-harri-low", "model_sha256": MODEL_SHA, "sample_rate_hz": 16000,
                  "source": "https://github.com/rhasspy/piper/releases/tag/v0.0.2", "dataset_licence": "CC0-1.0"},
        "limits": bank.limits,
        "total_seconds": round(sum(r["duration_seconds"] for r in rows), 2),
        "total_bytes": sum(r["bytes"] for r in rows),
        "items": rows,
    }
    bank.manifest.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    lib = json.loads(LIBRARY.read_text(encoding="utf-8"))
    lib["entries"] = [e for e in lib["entries"] if e.get("kind") != bank.kind]
    for r in rows:
        own = bank.entry(r)
        lib["entries"].append({
            "id": own["id"], "kind": bank.kind, "path": r["path"], "synthetic": True, "actual_human": False,
            "license": "original_project_speech", "author": "Hospodar YKI / Piper Harri (low)",
            "source_page": "https://github.com/MykolaDotsenko/hospodar-yki", "duration_seconds": r["duration_seconds"],
            "level": own["level"], "topic": own["topic"], "transcript_ref": own["transcript_ref"],
            "lesson_ref": own["lesson_ref"], "qa": "machine_checked_not_checked_by_ear"})
    lib["counts"][bank.kind] = len(rows)
    lib["counts"]["total_files"] = len(lib["entries"])
    lib[bank.manifest_key] = f"{bank.out_dir}/manifest.json"
    LIBRARY.write_text(json.dumps(lib, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"done: {rendered} rendered, {len(rows)} {bank.noun}, {manifest['total_seconds']:.0f} s, {manifest['total_bytes'] / 1e6:.2f} MB, "
          f"{len(lib['entries'])} audio files in the library")
    for e in odd:
        print("FAIL:", e)
    return 1 if odd else 0
