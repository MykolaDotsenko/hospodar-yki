# Finnish B1 speech video library — Hospodar YKI

**Stage:** Licensed sources reviewed 2026-10-21. Binary import uses GitHub Actions; the **only evidence that a video was actually downloaded and committed** is a `.webm` file plus `open/available.json` with `state=verified_binary`, nonzero bytes and SHA-256. A metadata entry alone is **not** a downloaded video.

**Captions gate (03.11.2026, A11Y-03 / WCAG 1.2.2):** a video is played in `apps/web` **only** if its `open/available.json` entry has `captions_path` pointing to a WebVTT file under `assets/video/` (`open/<id>.fi.vtt`). Without it the video is listed as "unavailable" with a link to its source — never played uncaptioned (`admitVideo` in `packages/domain/src/media.ts`).

**Captions since 23.12.2026: 3 of 3 videos.** Jenni: the publisher's own transcript; Claes and Kinola: two speech recognisers, doubtful places compared with the sound; all proofread by the AI language editor. Times were measured by aligning the words with the sound. **Nobody has checked them by listening** (`captions_checked_by_listening: false`), and the app says so under the text. Cue ids are `paragraph.line`: a paragraph is where the video may stop for a question. Each video is a listening lesson ([video-lessons-v1.json](../../learning/exercises/video/video-lessons-v1.json)); how the captions were made: [round record](../../sources/audio/SEARCH-ROUND-2026-12-23-VIDEO.md).

### 🎯 YKI mock videos and official SOLKI intermediate demos (21.10.2026)

**[Mock source JSON: 3 timed/section-wise YouTube clips + 5 official organizer demo pages](../../sources/official/yki-mock-simulation-sources.json)** · **[Detailed video mock audit, risks and 8 acceptance requirements](../../sources/official/YKI-MOCK-VIDEO-SOURCES-2026-10.md)**.

**Highest-priority actual rehearsal source:** [YKI Harjoitus timed speaking video](https://www.youtube.com/watch?v=htrQhR-HGM4): 0:00–16:22 independent speaking prompts, samples only after 16:22. **Official source for constructing practice types:** [JYU/SOLKI keskitaso puhuminen](https://ykitesti.solki.jyu.fi/tutustu-testiin/testifin/keskitaso-puhuminen/) (audio examples), [listening](https://ykitesti.solki.jyu.fi/tutustu-testiin/testifin/keskitaso-puheen-ymmartaminen/). These **legacy demonstration sources are not** complete spring-2027 digital exam simulations or a license to redistribute recordings. The other two timed/situational YKI videos and exact model-answer timestamps are in JSON.

### YouTube — link-only curated material (NEW 2026-10-21)

**[64 YouTube watch links, 182 source-described chapter markers](../../sources/youtube/youtube-catalog.json)** · **[Round 5: B1/B2 listening, 8 individual Yle videos and 2 trusted new series](../../sources/youtube/YOUTUBE-AND-YLE-B1-HIGH-VALUE-ROUND5-2026-10.md)** · **[8 Yle episode URLs](../../sources/publishers/publisher-episode-catalog.json)** · **[Round 4: six prioritized B1/B2 / YKI speaking-writing / puhekieli links](../../sources/youtube/YOUTUBE-B1PLUS-HIGH-VALUE-ROUND4-2026-10.md)** · **[9 official publisher learning video series (publisher URLs, NOT YouTube IDs)](../../sources/publishers/publisher-series-catalog.json)** · **[Round 3: verified outgoing links, B1 Yle, housing, doctor, work](../../sources/youtube/YOUTUBE-AND-PUBLISHERS-HIGH-VALUE-ROUND3-2026-10.md)** · **[16 new high-value lessons: authentic dialogues, puhekieli, YKI writing](../../sources/youtube/YOUTUBE-HIGH-VALUE-ROUND2-2026-10.md)** · **[Human-readable selection and future player UX spec (YTP-01…14)](../../sources/youtube/YOUTUBE-LEARNING-CATALOG.md)** · **[Static validator](../../scripts/validate_youtube_video_catalog.py)**.

YouTube content is **NOT downloaded or copied** into this repository. Catalog entries store `youtube_video_id`, `watch_url`, creator/title, estimated level, skill, topic, why it helps, original pending-review exercise seeds, and study chapters. Playback/embedding, language quality and subtitles **are not yet verified**. Future player uses only official embed/IFrame API (when allowed), otherwise opens source in YouTube. No third-party audio extraction; creator branding/ads/player controls remain intact. The video lessons are **learn-only**, not unseen exam tasks.

### The first three candidates

| ID | Speaker/content | Length | Est. level | Source / licence | Value |
|---|---|---:|---|---|---|
| `jenni-puhekieli` | [Wikitongues Jenni](https://commons.wikimedia.org/wiki/File:WIKITONGUES-_Jenni_speaking_Finnish.webm): life abroad, conversational differences, spontaneous colloquial Finnish | 3:11 | B1+ | Wikitongues, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | puhekieli, gist + details; full unreviewed Finnish transcript is on Commons source |
| `kinola-helsinki` | [Elokuvateatteri Kinola](https://commons.wikimedia.org/wiki/File:Elokuvateatteri_Kinola.webm): Finnish narration about former Helsinki cinema | 1:35 | B1+ | Aprom, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | place / history, narration; photo credits/source included at Commons |
| `claes-esittely` | [Claes Andersson (fi)](https://commons.wikimedia.org/wiki/File:Claes_Andersson_fi.webm): self-introduction and professional experience | 1:17 | B1 | Holger Motzkau, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | self-presentation, work; source describes subtitles, independently unverified |

**Licensing and provenance:** Credit the named authors, link to the original Commons file and exact licence, say the 360p WebM is a Wikimedia transcode. For adapted/remixed derivative works licensed BY-SA, respect ShareAlike distribution requirements. Do not treat an apparent Commons license as permission to copy third-party *unrelated* video/audio/subtitle components. Do not present videos as official OPH/YKI content. All content level ratings are editor estimates; `teacher_review=pending`.

**Multimedia constraints:** These are genuine one-person native speech video clips, **not** modern two-person B1 YKI dialogues. They supplement, not replace, the planned native multi-speaker interview/dialogue corpus. No copied YouTube-only recordings are committed; a caption file names how its text was made.

### Layout

- `catalog.json`: intended media titles, original source, license, author, intended training use; no assertion that the asset is present.
- `open/*.webm`: **actual downloaded** lower-resolution Commons VP9/Opus transcoded source (if successful).
- `open/available.json`: importer-generated audit with playback codec, duration, bytes, SHA-256, error status.
- `open/*.fi.vtt`, `open/*.jpg`: captions and one still frame of each video.
- `learning/exercises/video/video-lessons-v1.json`: the listening lessons with keys; `learning/exercises/video/exercises.json`: open questions without keys.
- `../../scripts/import_open_finnish_videos.py`: restricted allowlist downloader and media quality gate.
- `../../.github/workflows/import-open-finnish-videos.yml`: CI downloads compact 360p sources, commits only validated video binary outputs; never writes learner data.

Run locally from repository root: `python3 scripts/import_open_finnish_videos.py` with `ffprobe` installed and network access. This script **does not modify** `app/**` or official exam item banks. Manually inspect source and verify rights before adding any future titles.

**Frontend lesson policy:** A natural first hearing without transcripts/embedded text when possible → question on gist → details → only then captions and text → different audio-only unseen transfer. If subtitles are hardcoded, note that listening-only assessment is compromised; use as learning scaffold, not the holdout.


## Canonical ownership and external-link separation (22.10.2026)

[Licensed local WebM binaries](README.md) · [YouTube link-only sources](../../sources/youtube/README.md) · [Publisher links](../../sources/publishers/README.md) · [Rights and catalog structure](../../docs/CONTENT-ARCHITECTURE.md). Real WebM assets are physically under `assets/video/open/`; YouTube/publisher/official links live separately in `sources/`. URL-only entries are NOT local downloadable videos.
