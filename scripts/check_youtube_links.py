#!/usr/bin/env python3
"""Are the YouTube videos the app links to still there? (YTP-14)

Asks YouTube's public oEmbed endpoint about each video id, one short request each: no page is opened, nothing is
downloaded, no account and no personal data are involved. Verdicts:
  200              the video is there
  401, 403         it is there, but its owner does not allow embedding; the app only links, so the link stays
  404, 400         YouTube does not know it any more (deleted or private): «unavailable»
  anything else    no verdict (network, a limit): the earlier verdict stays, and the run says so
A video is called unavailable only after three answers of that kind in one run.

    python3 scripts/check_youtube_links.py           # ask YouTube, write sources/youtube/link-status.json
    python3 scripts/check_youtube_links.py --check   # ask YouTube, write nothing; exit 1 when a verdict differs from the file
    python3 scripts/check_youtube_links.py --offline # ask nobody; the file is well formed and knows every linked video

The mission, the notes and the learner's answers are never removed: the app shows «відео зараз недоступне» beside them.
.github/workflows/check-youtube-links.yml runs --check every week, so a dead link turns the run red instead of staying unseen.
"""
from __future__ import annotations

import concurrent.futures as cf
import datetime as dt
import json
import pathlib
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
STATUS = ROOT / "sources/youtube/link-status.json"
#: every file whose YouTube links a learner can press
FILES = ("sources/youtube/youtube-video-missions-2026-12.json", "sources/youtube/youtube-catalog.json",
         "learning/exercises/b1/listening/video-scenes-v1.json", "sources/official/yki-mock-simulation-sources.json")
#: a link in any form, or a bare id in a youtube_… field (the filmed scenes)
VIDEO = re.compile(r'(?:youtube\.com/(?:watch\?v=|embed/|shorts/)|youtu\.be/|"youtube_(?:plain|subtitled|id|video_id)":\s*")([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])')
THERE, GONE, UNKNOWN = "available", "unavailable", "unknown"


def linked() -> list[str]:
    ids: set[str] = set()
    for name in FILES:
        ids.update(VIDEO.findall((ROOT / name).read_text(encoding="utf-8")))
    return sorted(ids)


def verdict(code: int | None) -> str:
    return THERE if code in (200, 401, 403) else GONE if code in (400, 404) else UNKNOWN


def ask(video: str) -> int | None:
    url = "https://www.youtube.com/oembed?format=json&url=" + urllib.parse.quote(f"https://www.youtube.com/watch?v={video}", safe="")
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "link-check/1.0"}), timeout=20) as r:
            return r.status
    except urllib.error.HTTPError as e:
        return e.code
    except (urllib.error.URLError, TimeoutError, OSError):
        return None


def look(video: str, asker=ask, pause: float = 1.0) -> str:
    said = UNKNOWN
    for attempt in range(3):
        said = verdict(asker(video))
        if said == THERE:
            return said
        if attempt < 2:
            time.sleep(pause)
    return said


def merge(old: dict, seen: dict[str, str], today: str) -> dict:
    """The new file: `since` of a video that is still gone is kept; without a verdict the earlier one stays."""
    before = {u["video_id"]: u for u in old.get("unavailable", [])}
    gone = [before.get(v, {"video_id": v, "since": today}) for v, s in sorted(seen.items()) if s == GONE or (s == UNKNOWN and v in before)]
    return {"schema_version": "1.0.0",
            "purpose": "YTP-14: videos the app links to that YouTube no longer knows. Written by scripts/check_youtube_links.py; the missions and notes stay.",
            "checked_at": today, "videos": sorted(seen), "no_answer": sorted(v for v, s in seen.items() if s == UNKNOWN), "unavailable": gone}


def problems(status: dict) -> list[str]:
    out = []
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(status.get("checked_at"))):
        out.append("checked_at is not a date")
    out += [f"{v} is linked but was never checked: run scripts/check_youtube_links.py" for v in linked() if v not in status.get("videos", [])]
    for u in status.get("unavailable", []):
        if set(u) != {"video_id", "since"} or u["video_id"] not in status.get("videos", []):
            out.append(f"bad entry {u}")
    return out


def main(argv: list[str]) -> int:
    status = json.loads(STATUS.read_text(encoding="utf-8")) if STATUS.is_file() else {}
    if "--offline" in argv:
        bad = problems(status)
        print("FAIL: " + "; ".join(bad) if bad else f"PASS: {len(status['videos'])} linked videos known, checked {status['checked_at']}, unavailable {len(status['unavailable'])} (offline: YouTube was not asked)")
        return 1 if bad else 0
    videos = linked()
    with cf.ThreadPoolExecutor(4) as pool:
        seen = dict(zip(videos, pool.map(look, videos)))
    if sum(s == UNKNOWN for s in seen.values()) > len(videos) // 2:
        print("NO VERDICT: YouTube did not answer for most videos; nothing changed")
        return 2
    new = merge(status, seen, dt.date.today().isoformat())
    gone, known = {u["video_id"] for u in new["unavailable"]}, {u["video_id"] for u in status.get("unavailable", [])}
    print(f"{len(videos)} videos: available {sum(s == THERE for s in seen.values())}, unavailable {len(gone)}, no answer {len(new['no_answer'])}")
    for v in sorted(gone - known):
        print(f"  newly unavailable: https://www.youtube.com/watch?v={v}")
    for v in sorted(known - gone):
        print(f"  back again: https://www.youtube.com/watch?v={v}")
    if "--check" in argv:
        if gone != known:
            print("CHANGED: run python3 scripts/check_youtube_links.py and commit sources/youtube/link-status.json")
            return 1
        return 0
    STATUS.write_text(json.dumps(new, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
