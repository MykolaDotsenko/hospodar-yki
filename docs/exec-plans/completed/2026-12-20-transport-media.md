# Execution plan: contemporary public-transport LEARN recordings

- Date: 20.12.2026
- Status: IMPLEMENTED_TESTED locally (unit/static), browser and S2 review pending.
- Baseline: main 9f89638bb6a5c93e9bac48edc0d89b7554b8a2f1; continuation of [PR 207](https://github.com/MykolaDotsenko/hospodar-yki/pull/207).
- Requirements: CURATED-09/10, QL-08; multimedia-dual-code, evidence-guided-listening, spaced-retrieval. Scope: rights-cleared original publisher teaching audio, learner-facing integration, external B1/B2 chapter links; not EXAM or Android delivery.

## Milestones

| Step | Evidence | Status |
| --- | --- | --- |
| Synchronize branch | 121 main files fetched via connector and individually Git-hash verified; single photo lessons conflict resolved preserving all actual editor cards | DONE |
| Source and compact assets | 6 MP3 downloads, CC BY 4.0 publisher and guide attribution, source and OGG hashes, ffprobe and full decode; 2 publisher video links, 24 chapter starts | DONE |
| Connect to existing flow | 6 A2 travel voice/photo missions; first answer frozen, publisher script examples after, source-free transfer, named-day delayed recall; no grade | DONE_TESTED |
| Publication gate | 9 new photo/voice tasks (including previous round) explicitly unchecked, S2 pending | DONE_TESTED |
| Browser | Targeted E2E added; browser launch blocked by missing Playwright Chromium binary | BLOCKED |
| Review | Independent acoustic/S2 review and measured delayed transfer | BLOCKED |

## Verification log

- Domain: 447 tests pass. Web: 270 tests pass. Python validators: 243 tests pass.
- Legacy Node: 269 tests pass; contracts: 14 pass. Historical 85-file floor preserved; inventory matches manifest.
- Typecheck and beta/release builds pass (large bundle warning remains). Folder, audio, video catalog, publication, traceability, doc integrity and material usage validators pass.
- Browser E2E attempted: executable missing; no actual browser flow or Android device verified.

## Risks and rollback

Local media hashes, no personal data, no network speech checking, no new grading or storage format. All new prompts are draft/ungraded. Revert this branch's media commit, not upstream editorial changes, to remove additions. See [source report](../../../sources/audio/SEARCH-ROUND-2026-12-20-TRANSPORT.md).
