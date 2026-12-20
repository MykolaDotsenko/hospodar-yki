# Execution record: preserve both December media intakes

- **Date / status:** 20.12.2026 — DONE_TESTED locally; combined browser CI required before merge.
- **Baseline:** [main #207](https://github.com/MykolaDotsenko/hospodar-yki/commit/16d7e9f65f65d9e617d7cd888b8689e459591008); [PR #208](https://github.com/MykolaDotsenko/hospodar-yki/pull/208), original head `ef58fc0`.
- **Requirements:** CURATED-09/10, QL-01/08, R7-10, R11-13; no new requirement IDs.

## Decisions and verification

- Reconstructed the 91 changed PR blobs in an isolated worktree, verifying every SHA against GitHub; three-way integrated with the exact tested main tree. Both lists merge by stable IDs rather than copying one over the other. The 25 JPEG files have matching source/availability rows and one ungraded mission each; 87 link-only YouTube records include 235 chapter markers. The new 97 audio candidates are still a catalog, not downloaded/local audio.
- Preserved both AI editor rounds and the 9 unchecked units from #207; removed only the four stale writing-clinic exceptions already checked by the later round. Release retains checked tasks; no fabricated S2 cards, no official YKI results, no new network dependency. EXAM rehearsals stay withheld in release while unchecked.
- Combined actual playback regression tests, safe seek boundary and playback-time fallback, not forced seeks or fake audio; retain the main Firefox software sink. No production learner data, schema or asset-pack changes.
- Local validations: visual assets, YouTube, content publication, material usage, traceability and doc integrity passed; all 38 validators passed; Python tests 246, domain 450, Web 273 (including new combined release regression), legacy/contract Node tests 283 passed (1,252 in total); strict TS and beta/release builds passed. Existing large-chunk warnings remain. Full three-engine CI and real Android checks not claimed locally.
- Rollback: original branches/commits retained, no force push; integration commit has both heads as parents. Human S2, full recording/video fit and caption checks and physical Android testing remain open.
