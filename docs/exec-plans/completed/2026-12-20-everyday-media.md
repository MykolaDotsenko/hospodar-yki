# Execution plan: everyday media intake, library, shops, home and work

- Date: 20.12.2026
- Status: IMPLEMENTED_TESTED locally (unit/static/build); browser blocked in the executor.
- Baseline main: 6a104c0c2c31371689a0fcaefaa047099d0e862f.
- Scope: CURATED-09/10, QL-08; multimedia-dual-code, evidence-guided-listening, spaced-retrieval. Owner-prioritised media intake instead of the higher-ranked scheduling work.
- Source report: [everyday search round](../../../sources/audio/SEARCH-ROUND-2026-12-20-EVERYDAY.md).

## Milestones

| Step | Evidence | Status |
| --- | --- | --- |
| Source and rights | 4 visually inspected Commons JPEGs; 4 individual Commons OGG recordings with matching source SHA-1, metadata and successful FFmpeg decode; 4 YouTube oEmbed title/channel confirmations | DONE |
| Learner integration | 12 new ungraded missions across A1.3–B2.1; first own answer, reflection or model after, source-free transfer, named delayed recall, explicit life-place mapping | DONE_TESTED |
| Publication | All 12 explicitly pending language-editor proofreading, no invented approval or automatic grade | DONE_TESTED |
| Browser | Two focused E2E tests authored; Chromium could not launch (missing binary) and Playwright's download failed. CI must run the tests. | BLOCKED |
| Independent evidence | Acoustic and subtitle review, matched-time delayed outcome trial, Android pack delivery | NOT RUN |

## Verification log

- Domain 457/457, Web 281/281, Python unittest 247/247, legacy Node 269/269, contracts 14/14: 1,268 tests passed. Initial stale count fixtures and an overloaded simultaneous-run timeout were corrected or rerun without parallel load.
- TypeScript check passed; beta and release builds passed (large chunk warning remains).
- Visual physical file validator, audio manifests, A1 audio-visual, YouTube catalog, publication, material usage, traceability, folder layout, AI docs and documentation integrity passed.
- Browser E2E: two tests attempted; blocked before page interaction because /usr/lib/chromium/chromium was absent, and Playwright install failed. No actual browser behaviour, caption playback, Android device or packaged offline size verified.

## Risks and rollback

Local binaries total 792,722 bytes. No learner-data migration, network speech upload, outside assessment or EXAM change. YouTube is link-only. Isolated phrase recordings are not verified native conversation; no caption/voice alignment claims. Revert the media commit as a whole if necessary to remove these assets, manifests, prompts and tests consistently.
