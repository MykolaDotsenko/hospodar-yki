# Material search round — 19.12.2026

Rule: AGENTS.md §8 (CURATED-09/10) — a search round every 2–3 days, rights first. Previous round: 18.12.2026.
Owner direction for this round (19.12.2026): systematically fill Hospodar YKI with A1.3–B2.1 learning media —
realistic photos of Finnish life situations, natural native-speaker audio and dialogues, licensed video with checked
captions, YouTube material with chapters, timecodes and tasks — and connect every new item to a learning scenario.
Budget: the full offline app may grow to **3–4 GB compressed** (R05 plan); YouTube stays **online, link-only**; some
tasks may later be checked by external services (see §4).

Network this round: `commons.wikimedia.org`, `upload.wikimedia.org` (open-licensed media) and, newly allowed by the
owner, `www.youtube.com` (oEmbed: title and channel only). A YouTube watch page redirects to a consent page on a host
that is not allowed, so **chapters, length, captions and publication dates were not read** for any video.

## 1. YouTube — 17 new link-only videos (sources/youtube/youtube-catalog.json, round 7)

Every item: watch ID found by web search, then **title and channel confirmed through YouTube oEmbed**
(`source_verification: youtube_oembed_title_and_channel_seen`, new value in `scripts/validate_youtube_video_catalog.py`).
Playback, embeddability, Finnish captions, chapters and teacher review stay `pending`/`false`. Each item carries 1–2
original Finnish task prompts (no answer key, `original_draft_pending_teacher_review`), shown in beta builds under
the video card as «Питання до перегляду (чернетки)».

| Channel (oEmbed) | Videos | Level (editorial) | Use in Hospodar |
| --- | --- | --- | --- |
| Suomen kurssi | Kuuntele puhekieltä! Veera kertoo työstään (B1) | B1 | spoken-language listening, work talk |
| YKI Harjoitus | Puhuminen Kertominen 1; Puhuminen H2 keskustelu B; Kirjoittaminen Mielipide 2, 3, 4 | B1 | YKI-style speaking/writing practice. **The videos show model answers**: the card says «спершу виконай сам(а)» (LE-01: own attempt first, model only after). Third-party, not official, legacy format. |
| Laurea - RDI («Opi työelämän suomea») | Työvuoron vaihtaminen; Töistä myöhästyminen; Kuinka huomioida työkaverit tasavertaisesti | A2–B1 | workplace dialogues (YKI theme 07 työ). A search snippet says the series is CC-licensed; variant not seen → link-only. |
| Mateas App | Erikoissairaanhoito (selkosuomi); Hammashuolto (selkosuomi) | A2 | health-care services in plain Finnish (theme 05 terveys) |
| Selkotuubi | Selkokielen päivä: Essi Lehtinen, Kela; Riikka Törnroos, Satasairaala; Selkosanomat – Helppoja uutisia | A2–B1 | real speakers on Kela and hospital; easy news |
| Kielibuusti Språkboost | Ä [æ]; Y [y]; Ö [ø] pronunciation | A1.3–A2 | the front vowels Ukrainian speakers merge; pairs with the length/vowel work in `assets/audio/open` |

Left out: four «Opi suomea Katan kanssa» B1 videos (oEmbed HTTP 401 — not embeddable or not public; channel not
confirmed), weekly selkouutiset re-uploads by third parties, synthetic-voice podcasts and AI-voiced channels, and six
leads whose channel was never seen.

**Human task (chapters and timecodes):** watch each round-7 video, record chapters (`start_seconds`/`end_seconds`)
and the model-answer start for the YKI Harjoitus items, check Finnish captions, then add tasks per chapter.

## 2. Photos — 14 new open-licensed Commons photos, each with its own photo mission

Every licence was read from the file's own Commons page (extmetadata) and every photo was looked at full size against
its Finnish/Ukrainian description before import (no invented details). Stored as the unedited Commons 960 px JPEG
(one portrait file downscaled to 1200 px height). Rows: `assets/images/pictures/available.json` + `sources.json`;
allowlist and per-licence deed URL: `scripts/validate_visual_assets.py`.

| Photo | Licence · author | Mission (`learning/exercises/a1/image-led/lessons.json`) | Life place |
| --- | --- | --- | --- |
| Kaupin kampus tram/bus stop, Tampere | CC BY-SA 4.0 · Osmo Lundell | a2-picture-tram-stop (A2.1) | travel |
| Tram 3 Hervanta in winter, Tampere | CC BY-SA 4.0 · kallerna | a2-picture-tram-winter (A2.2) | travel |
| Tram 13, Helsinki | CC BY 4.0 · Tuula Sipilä | a1-picture-tram-13 (A1.3) | travel |
| Apteekki, Oulu | CC0 · Estormiz | a2-picture-pharmacy (A2.2) | health |
| Bottle return machines, Turku | CC BY-SA 4.0 · Miriginger | a2-picture-bottle-return (A2.1) | environment |
| Vuosaari health and family centre with Kela | CC BY-SA 3.0 · Paju | b1-picture-kela-centre (B1.1) | services |
| Päivystys entrance, Nova, Jyväskylä | CC BY-SA 3.0 · Tiia Monto | b1-picture-emergency (B1.1) | health |
| Housing-company waste point, Tampere | CC BY-SA 4.0 · Annhh | a2-picture-waste-yard (A2.2) | housing |
| Sorting bins at a forest edge, Jyväskylä | CC BY-SA 3.0 · Tiia Monto | a2-picture-recycling-bins (A2.1) | environment |
| Recycling point in a parking hall, Helsinki | CC BY-SA 4.0 · Aatu Dorochenko | a2-picture-ecopoint (A2.2) | environment |
| EKO-piste at Rovaniemi airport | CC BY 2.0 · Jann Kuusisaari | b1-picture-airport-recycling (B1.1) | environment |
| Malmi police station, Helsinki | CC BY-SA 4.0 · Kotivalo | b1-picture-police (B1.1) | society |
| Polling station sign, Oulu | CC0 · Estormiz | b1-picture-polling-station (B1.2) | society |
| Ilola school, Vantaa | CC BY 4.0 · Ximonic (Simo Räsänen) | a2-picture-school (A2.2) | work |

Each mission follows the existing photo-mission flow: own unassisted answer first (frozen), model sentences and the
Ukrainian description only after it, then a new situation without the photo; everything stays ungraded. The texts
were written by one AI and proofread by a separate AI language editor (round `2026-12-19-media`, below); no S2 review.
Rejected: photos outside Finland, historic photos, photos with children, a former post office, graffiti, duplicates of
scenes already in the app. Still missing: culture/free time, home life (laundry room, sauna), post/parcel lockers,
bank, ferry, ticket machine, office/TE services.

## 2b. Human audio and video

**97 candidate recordings** with checked open licences (CC0 46 incl. 2 PD, CC BY 3.0 26, CC BY-SA 3.0 24,
CC BY-SA 4.0 1) are catalogued in `sources/audio/commons-finnish-audio-candidates-2026-12-19.json`: 40 for length
contrasts, 57 everyday phrases (greetings, weekdays, months, questions, a written/spoken pair «Minä olen …» / «Mä oon …»).
**Not downloaded:** upload.wikimedia.org answered HTTP 429 to every request of this round. Registered TO_CONNECT in
`docs/material-usage-register.json`.

Finding: Commons has **no Finnish recordings of the classic length pairs** (tuli/tuuli/tulli, mato/matto, sika/siika,
laki/lakki …). Real pairs that exist: tällä–täällä (3 speakers), siinä–sinä (4 speakers, but each word by different
people), siitä–sitä, jo–joo, päivä–päivää. Recording complete pairs with 2–4 speakers is work only people can do.
Rejected: synthetic (TTS) files, profanity, name recordings, files whose spoken words are not stated, duplicates of
recordings already in the app. **Video:** none found in time (rate limit).

## 3. Size budget

`assets/` before this round: 43 MB. Planned ceiling for a full offline install: 3–4 GB compressed (base ≤ 500 MB,
asset packs ≤ 1.5 GB each — R05). Photos are stored at ≤ 1280 px JPEG; audio as Ogg Vorbis/Opus. YouTube adds
nothing to the package.

## 4. External checking services

Survey and decision: [research/architecture/external-checking-services-2026-12.md](../../research/architecture/external-checking-services-2026-12.md).
In short: on-device Voikko spelling/form flags after the frozen first answer (EXPERIMENT, licence review of the GPL
dictionary first); on-device Whisper «what the machine heard», opt-in (EXPERIMENT, size check against the budget);
cloud pronunciation/ASR (Azure, Google) only with per-recording consent, EU region and a DPA (RECHECK); no automatic
writing grade and never a YKI level (REJECT). Nothing integrated in this round.
