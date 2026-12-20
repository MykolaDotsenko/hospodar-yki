# Execution plan: everyday outdoor interaction media intake

- Date: 20.12.2026. Baseline: main 45fdf11559c7362b3ef2c05469d7dc0daeb241e3.
- Scope: CURATED-09/10, QL-08, evidence-guided-listening, multimedia-dual-code, spaced-retrieval; media expansion requested by owner, rather than blocked human review queue.
- Source report: [outdoor search round](../../../sources/audio/SEARCH-ROUND-2026-12-20-OUTDOORS.md).
- Milestones: verify source/permission and download; compact complete audio and JPEG with checksums; join rights-gated mission pools; explicit unchecked release gates; verify content, domain, web, builds and browser availability.
- Non-goals: Android installation, new external grading, real 2027 EXAM replication, verbatim checked captions, measured delayed gains or approval by a Finnish teacher.
- Rollback: revert this branch's content/schema allowlist additions together. No learner data migration, storage version or EXAM change. Review newly authored prompts and independently listen to the recordings before editor approval; inspect video and subtitles before promoting tasks.

## Verification (actual local runs)

- Domain 450/450, Web 275/275, Python unittest 247/247, legacy Node 269/269, contracts 14/14; TypeScript check passed. All 38 distinct Python validators invoked from CI YAML passed; explicit visual-assets physical-file gate and material usage passed. Publication check still 670 editor-checked, zero S2/published. Existing test counts and lookup-by-ID fixtures updated; candidate tests still test the same deliberate failures.
- Beta and release Vite builds passed; existing >500 kB chunk warning remains.
- Targeted Chromium E2E attempted; browser server built, execution blocked by absent Playwright Chromium headless shell, so actual browser interaction/axe and 3-engine CI are pending. No Android device tested.
- Status: IMPLEMENTED_TESTED locally (unit/static/build); browser CI and independent source/content review pending.
