# Material search round — 18.12.2026

Rule: AGENTS.md §8 (CURATED-09/10) — a search round every 2–3 days, rights first. The previous round was 19.11.2026
(29 days earlier), so this one was overdue. Done with a web search only. **Direct reads failed:** a fetch of four
www.oph.fi pages returned `ENOTFOUND www.oph.fi` (the host is not reachable from this environment), so **no OPH page
below was opened**. Every entry is a candidate for a person to check. **Nothing was downloaded; no file was added to
`assets/`.** Licences are as reported in search results and must be confirmed on the source page before any use
beyond a link.

Queries (18.12.2026): OPH digital YKI pilot November 2026 results; spacing / distributed practice in L2 speaking and
writing (2024–2025); aoe.fi open S2 B1 listening material; Wikimedia Commons photos of Finnish service places (Kela,
apteekki); Yle Uutiset selkosuomeksi audio 2026.

## 1. Official YKI — still no post-pilot publication (YKI-FID-10, EXV-20)

The search index shows **no OPH page about the outcome of the November 2026 digital pilot** (Finnish intermediate
7.11.2026, Swedish 14.11.2026, seven test centres — already in `research/yki/yki-digital-fidelity-evidence-2026-10.json`).
Its `latest_official_post_pilot_confirmation` stays `false`; the simulator changes nothing.

Two OPH pages that are **not yet in the evidence ledger** (pages not opened):

| Title (as indexed) | URL | Why it matters |
| --- | --- | --- |
| Suomen ja ruotsin kielen YKI-testit muuttuvat digitaalisiksi (2026; also EN/SV versions) | https://www.oph.fi/fi/uutiset/2026/suomen-ja-ruotsin-kielen-yki-testit-muuttuvat-digitaalisiksi · https://www.oph.fi/en/news/2026/yki-tests-finnish-and-swedish-going-digital | the snippet says Finnish and Swedish YKI become digital «at the beginning of 2027»; the page may name levels, test centres or a candidate-facing description that the ledger does not hold |
| Kielitestit digitalisoituvat vaiheittain (2025) | https://www.oph.fi/fi/uutiset/2025/kielitestit-digitalisoituvat-vaiheittain | staged digitalisation (the snippet mentions a queueing option for test places); background, probably no simulator behaviour |

Action for a person: open both pages, record date and content in the ledger (claim format of
`research/yki/yki-digital-fidelity-evidence-2026-10.json`), and look for a post-pilot news item on oph.fi/ajankohtaista.
Until then strict-2027 stays OFF.

## 2. Link-only learner material

| Candidate | URL | Note |
| --- | --- | --- |
| Yle Uutiset selkosuomeksi — programme page with three formats: «Selkouutiset» (TV/web, daily), «Uutisviikko selkosuomeksi» (radio, weekly), «Viikon uutinen selkosuomeksi» | https://yle.fi/p/56-74-719/fi | Yle is already a link-only learning host. A weekly radio round-up is easier listening than daily TV news and suits the media library's «Слухати щотижня» idea. Newest indexed items are from August 2026 — check that the formats still run. Link-only, never embedded. |
| Yle learning pack on understanding text and speech, level B1 | the indexed address was on an unfamiliar host (`yddrasil.yle.fi/a/74-20085882`) | **do not use this address.** A person should look up the same pack on yle.fi (article 74-20085882) and confirm it exists and is not already catalogued (`yle-2024-b1`). |
| Podcast «07. YKI-testi. Tips, tricks & stories» (Audible listing) | https://www.audible.com.au/podcast/07-YKI-testi-Tips-tricks-stories/B0FQBN2DR7 | unknown author and content; likely English talk about the test, not Finnish listening. Low priority; listen before cataloguing. |

Already catalogued or not usable: «Puhutsä suomee?» spoken-Finnish course (already in `sources/audio/authentic-dialogues-2026-10.json`; the site states a non-commercial CC licence — link-only, never a file in `assets/`); Kuparinen «Hyvin kuuluu!» B1 listening book with CD (commercial, not open).

## 3. Pictures for photo missions (CC BY / CC BY-SA only)

| Candidate | Where | Status |
| --- | --- | --- |
| Kela's main office, Helsinki (Alvar Aalto; listed in UNESCO's Aalto Works) | Wikimedia Commons — no specific file was found by the search | a person should search Commons for «Kansaneläkelaitos» / «Kela main office» and read each file's own licence and author. A Kela service point (not the monument) would fit a services photo mission better. |
| A Finnish pharmacy («apteekki») street view | Commons category for pharmacies in Finland — not found by the search | same: search Commons directly; check that no person is identifiable and no brand dominates. |

## 4. Research (for research/, not for learners)

| Item | Where | Note |
| --- | --- | --- |
| Kakitani & Kormos 2024, «The effects of distributed practice on second language fluency development», *Studies in Second Language Acquisition* 46(3), 770–794, doi:10.1017/S0272263124000251 (open access, CC — as reported) | https://eprints.lancs.ac.uk/id/eprint/219117 | as reported in search snippets: 116 Japanese EFL learners; four fluency-training sessions 1 day vs 7 days apart, with a control group. Relevant to the external missions' own recall after 1–7 days (spaced-retrieval). See research/pedagogy/27 §8. |
| Rogers & Li 2025, «The time between tasks in task repetition research: A systematic review», *Language Teaching Research* | https://ira.lib.polyu.edu.hk/handle/10397/113277 | 107 oral task-repetition studies 1996–2023; calls for theory-based spacing choices and transparent reporting of the actual interval. See research/pedagogy/27 §8. |

Kim & Webb 2022 (the main L2 spacing meta-analysis, mostly vocabulary and grammar) is already cited in
`sources/learning/06-sources-and-verification.md`.

## Result

- Found: 8 new candidates (2 official pages, 3 link-only learner items, 1 picture lead, 2 research items); 2 more were
  already catalogued or not open.
- Added to the app or `assets/`: 0 (no licence verified on its own page; www.oph.fi not reachable).
- Not opened either: the two research papers (`eprints.lancs.ac.uk` and `ira.lib.polyu.edu.hk` did not resolve);
  everything said about them comes from abstracts and search snippets.
- Used now: the two research items inform research/pedagogy/27 §8 (no new method or requirement ID).
- Next round: open the OPH pages first (section 1) once www.oph.fi is reachable; then the Yle radio format (section 2).
