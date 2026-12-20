# Execution plan: everyday outdoor interaction media intake

- Date: 20.12.2026. Baseline: main 45fdf11559c7362b3ef2c05469d7dc0daeb241e3.
- Scope: CURATED-09/10, QL-08, evidence-guided-listening, multimedia-dual-code, spaced-retrieval; media expansion requested by owner, rather than blocked human review queue.
- Source report: [outdoor search round](../../../sources/audio/SEARCH-ROUND-2026-12-20-OUTDOORS.md).
- Milestones: verify source/permission and download; compact complete audio and JPEG with checksums; join rights-gated mission pools; explicit not-yet-proofread labels under the current release policy; verify content, domain, web, builds and browser availability.
- Non-goals: Android installation, new external grading, real 2027 EXAM replication, verbatim checked captions, measured delayed gains or approval by a Finnish teacher.
- Rollback: revert this branch's content/schema allowlist additions together. No learner data migration, storage version or EXAM change. Review newly authored prompts and independently listen to the recordings before editor approval; inspect video and subtitles before promoting tasks.

## Verification (actual local runs)

- Domain 450/450, Web 275/275, Python unittest 247/247, legacy Node 269/269, contracts 14/14; TypeScript check passed. All 38 distinct Python validators invoked from CI YAML passed; explicit visual-assets physical-file gate and material usage passed. On pre-sync branch, publication check was 670 editor-checked, zero S2/published. Existing test counts and lookup-by-ID fixtures updated; candidate tests still test the same deliberate failures.
- Beta and release Vite builds passed; existing >500 kB chunk warning remains.
- Targeted Chromium E2E attempted; browser server built, execution blocked by absent Playwright Chromium headless shell, so actual browser interaction/axe and 3-engine CI are pending. No Android device tested.
- Status: IMPLEMENTED_TESTED locally (unit/static/build); browser CI and independent source/content review pending.

## Synchronization with main (owner decision 20.12.2026)

- Main c98a16ac includes the final editor round and replaces the previous release gate: every task except withheld units is available, with a not-yet-proofread note if pending. Preserve all original editor markers and four named withheld units. The six new outdoor missions are explicitly pending, with no fabricated editor check.
- Five merge conflicts resolved by stable lesson IDs, registry rounds and exact traceability test names. Restore updated release tests and verify new media in release with its note.

- Post-sync local verification: 451 domain, 277 web, 247 Python unittest, 269 legacy and 14 contract tests passed (1,258 tests); 38 workflow Python validators, both TypeScript checks and both builds passed. A first simultaneous web test run hit a timeout and the new pending-ID test caught a typo; fixed the ID and reran the entire web suite successfully. The synchronized publication registry has 715 checked units, four named withheld units, and six explicitly pending new tasks; existing audio/photo items were compared byte-for-byte as JSON objects to main. Browser CI must rerun on the merged branch.
