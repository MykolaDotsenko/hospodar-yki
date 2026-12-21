# Audio search round — 20.12.2026 (evening): multi-speaker Finnish for length training

Rule: AGENTS.md §8 (CURATED-09/10). Owner direction (20.12.2026): audio first — natural native-speaker recordings
from several speakers, because the length-training methods (`finnish-quantity-dual-track`, `phonemic-minimal-pairs`,
`high-variability-phonetics`, `visual-acoustic-speech-feedback`) and `shadowing` wait for them.
Client: generic `media-intake-bot/1.0` User-Agent, no personal data; pauses of 6–40 s between requests.

## What was searched

| Source | Result |
| --- | --- |
| Commons, Lingua Libre Finnish (`LL-Q1412 (fin)-…`, full list through the API) | **220 files, 184 words, 5 speakers**: Seqv 156, Susannaanas 38, Nurtsio 15, Anniina (WikiLucas00) 10, Uranus123451 1. Mostly frequent function words (ei, kun, mutta, nyt …). **No length minimal pair** with both members (tuli is there, tuuli/tulli are not), and almost every word has one speaker only. Not useful for the length trainer; not catalogued as candidates. Licences per file were not read (next point). |
| Commons, Wiktionary pronunciations (`Fi-<word>.ogg`) for 60 pair words (tuli/tuuli/tulli, muta/mutta, kisa/kissa, mato/matto, kuka/kukka, laki/lakki, kato/katto, tili/tiili, kansa/kanssa, kylä/kyllä …) | **Blocked**: the API answered HTTP 429 to every request for 10 min, and again after a 4-min pause. The round of 19.12.2026 had already found no classic pairs there (`commons-finnish-audio-candidates-2026-12-19.json`, `finding_uk`). |
| Commons originals of the 40 pair recordings catalogued on 19.12.2026 (tällä–täällä, siinä–sinä, jo–joo, päivä–päivää …) | **Blocked**: `upload.wikimedia.org` HTTP 429. They stay TO_CONNECT in the register. |
| Finna API (`api.finna.fi`, sound recordings, free use) | **Blocked**: Cloudflare challenge page instead of JSON (not bypassed). |
| GitHub repository search | Not usable for discovery here: it covers only repositories this session can reach. |

**Found 0 new usable files, added 0.** Nothing was downloaded into `assets/`.

## Conclusion

Open sources do not hold what the length trainer needs: the **same word pair from several speakers**. Two
routes remain, both outside code:

1. **Own recordings by people** (best value): the exact brief is
   [QUANTITY-PAIRS-RECORDING-BRIEF-2026-12.md](QUANTITY-PAIRS-RECORDING-BRIEF-2026-12.md) — 30 pairs/triplets,
   4–6 adult native speakers, CC BY 4.0 or CC0 release, about 6 MB in Opus. When the files exist, the trainer
   is code work (perception first, production separate and ungraded; R05).
2. **Retry Commons** when it stops answering 429: download the 40 catalogued pair recordings, check sha1, listen,
   connect `tällä–täällä`, `siinä–sinä`, `jo–joo`, `päivä–päivää` as a first small set.
