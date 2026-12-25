# Recording brief: Finnish length pairs from several speakers (20.12.2026)

> **Closed 25.12.2026 (owner decision DEC-07): no recordings are commissioned.** Kept as a record; nothing in the app waits for it.

For: the owner or anyone recording for Hospodar YKI. Unblocks `finnish-quantity-dual-track`,
`phonemic-minimal-pairs`, `high-variability-phonetics`, `visual-acoustic-speech-feedback` (R05, research #32).
Why: Ukrainian has no phonemic vowel or consonant length, and in Finnish it changes the meaning (tuli «вогонь» —
tuuli «вітер» — tulli «митниця»). Training on **several voices** helps learners carry the distinction to new
speakers (high-variability training); one voice or a synthetic voice does not. Open sources have no such set
(see [SEARCH-ROUND-2026-12-20-AUDIO.md](SEARCH-ROUND-2026-12-20-AUDIO.md)).

## Speakers

- 4–6 adult native Finnish speakers; mixed gender and age, at least two regions if possible. No children.
- Each signs a short written release: recordings under **CC BY 4.0** (name or nickname credited) or **CC0**; the
  learner app may store and play them offline. Keep the signed releases outside Git.
- Read in normal standard Finnish (yleiskieli), calm pace — not over-articulated.

## What to record

Each word twice, alone, then once in the carrier sentence «Sanon nyt ___ uudelleen.» (keeps the word in a stable
sentence position). One file per word and take.

| Contrast | Words |
| --- | --- |
| vowel length | tuli – tuuli · tili – tiili · sika – siika · muta – muuta · pala – palaa · sana – sanaa · tee – te · jo – joo · tällä – täällä · päivä – päivää |
| consonant length | tuli – tulli · muta – mutta · kisa – kissa · mato – matto · kuka – kukka · laki – lakki · kato – katto · kansa – kanssa · kasa – kassa · kylä – kyllä · tuma – tumma |
| triplets | tuli – tuuli – tulli · kato – katto – kaato |

## Format

- Quiet room, the same phone or microphone for one speaker, 20–30 cm away; no music, no effects, no noise reduction.
- WAV 48 kHz 16-bit mono (or the phone's best lossless setting). The project converts to Opus (~20 kB per word):
  6 speakers × ~60 words × 3 takes ≈ **6 MB**, far below the 3–4 GB offline budget.
- File name: `<speaker-code>_<word>_<take>.wav`, e.g. `s3_tuuli_2.wav`. Speaker codes, not real names, in file
  names. A text file per speaker lists code, gender, age band, region and the licence chosen.

## What happens next (code, after the files exist)

Files go to `assets/audio/open/` with author, licence and sha256 in `sources/audio/recording-sources.json`.
The trainer: hear a word from a speaker not heard before → choose which word it was (first answer frozen) → feedback
→ the pair from another speaker; production (own recording) stays separate and ungraded. No speaker is presented as
more than one person, and no synthetic voice is mixed in.
