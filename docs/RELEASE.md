# Release and rollback runbook — current evidence vs future targets

**Status:** a **release checklist**, not proof that Web hosting or Android delivery exists. Read [TESTING](TESTING.md) before calling any gate passed.

## Current deliverable

Two runnable Web implementations coexist: the legacy `app/` browser prototype served with `python3 -m http.server 8080`, and `apps/web/` React/Vite/TypeScript with XState EXAM, Dexie LEARN/EXAM, optional media packs and service worker. The new Web app is buildable and tested in CI but **not a verified production deployment**. Its Web v1 JSON export can restore **LEARN only** into an empty profile; EXAM history/recording bytes are not recovered by that path. `native/android/prototype/` contains Kotlin sources, not an Android app/Gradle project. A 3–4GB media library ([R05 plan](23-android-offline-game-and-3gb-media-architecture.md#r05-follow-up-28102026--storage-ceiling-increased-implementation-unchanged): ≈3.6GB compressed, Play ceiling 4GB), Play install-time packs and signed AAB do not currently exist.

## Built-app hardening (2026-11-14)

- **CSP:** the built `index.html` carries a strict same-origin Content-Security-Policy and `no-referrer` (`apps/web/csp-plugin.ts`); `apps/web/e2e/csp.spec.ts` asserts the policy and zero violations across the main screens. A `<meta>` CSP cannot set `frame-ancestors`; a header-capable host is needed for that.
- **Release channel:** a release build is made with `VITE_HOSPODAR_CHANNEL=release`. Every learner pool then keeps only checked items — S2-`published` or carrying the owner-accepted language-editor check (owner decision 19.12.2026; an EXAM form only when all its tasks are checked) — a section with none says «Ще не перевірено» (speaking and listening then point to the licensed human recordings of the media library under «Поки що можна» — no draft, no key), draft labels disappear, and the reviewer workspace is not reachable (`apps/web/e2e/release.spec.ts`). Today 0 items are S2-published and 636 units are editor-checked, so a release build carries the editor-checked learning content (Home names the AI editor, never an S2 teacher) and withholds the units the round left unchecked. The JSON bundle still contains the draft files (filtering happens at runtime), so a release build must not be presented as having drafts removed from its download.
- **Single pre-release check (2026-11-22, docs/29 stage 8, R11-20):** `python3 scripts/release_readiness.py --run-tests --dist apps/web/dist-release --strict` reports every gate as PASS, FAIL, NOT_RUN or BLOCKED and exits 1 unless the verdict is READY: content publication (≥1 S2-published or editor-checked item, no unreviewed approval claim), forbidden claims (UI never the official YKI; no competitor efficacy ranking), the release build (no source maps, within the documented 500 MB budget) and the human rows of [operations/release-readiness-v1.json](operations/release-readiness-v1.json) — real-device accessibility sessions and the privacy/legal and hosting sign-offs. A human row says PASS only with a dated record (role, environment, an existing file or https link); green automated gates never make a release ready on their own. CI runs it in report mode. Today: NOT_READY (0 items published; no device session or sign-off recorded).
- **Source maps:** a release build (`VITE_HOSPODAR_CHANNEL=release`) emits none since 2026-11-22 (`vite.config.ts`; `e2e/release.spec.ts` «release build publishes no source maps»); the beta build keeps them.
- **No deployment pipeline exists.** Hosting and publication are an owner decision at the last stage of the [development plan](29-tz-development-plan.md#етап-8-випуск); source maps must not be published with a release.

## Web preview/release prerequisites (future)

1. Confirm exact commit/tag, scope, release owner, licenses and human content review.
2. Run all affected Node/Python/domain/Web tests and Chromium IndexedDB checks; React E2E already runs Chromium, Firefox, WebKit and axe in CI. Still require actual phones/screen readers, storage-pressure and offline/manual validation.
3. Before changing storage: test export/import, V1→V2 migration, incompatible content hash/version, idempotent retry, browser quota failure, offline/lost-ACK and rollback.
4. Build the existing Vite workspace from frozen pnpm dependencies and verify artifacts before rollout. Keep environment secrets server-only; validate CDN caching, HTTPS, CSP and cache invalidation.
5. Smoke test LEARN and EXAM in deployed Web, simulate storage/unavailable media, record exact version and results. Observe performance/errors without recording private raw answers.
6. Roll back static assets after failure, but note that **schema/data downgrade requires a separately tested compatibility path**. Never imply that swapping a CDN file reverts user IndexedDB data.

## Android Play release prerequisites (future G3/G4)

- Create and compile real Capacitor/Gradle project, register tested Room and media bridges, pin plugin/SDK versions and export schema migrations.
- Produce a signed **AAB**; Google Play install-time **Play Asset Delivery** packs are not a single 3–4GB standalone APK. Verify current Play size limits, compressed device size and installation/update disk headroom (including low-storage behavior) before shipping.
- Use an authorized **synthetic >1GB** asset pack for technical validation before licensing a large real media collection. Test `packId` resolution, traversal rejection, checksum, seek/pause, Media3 video surface, subtitles, audio focus and airplane mode on a **Play-installed** device.
- Record phone/Android versions, CPU/memory/thermal/frames, Play Console/bundletool size output, installation and upgrade/downgrade results.
- Confirm mic permission denial/recovery, process kill between writes, Room schema migration, export/delete and no phantom "saved" acknowledgments.
- Review copyright/source/redistribution licenses for each published pack, GDPR/privacy/store disclosure, screen reader/keyboard/contrast/reduced motion and cross-platform parity.
- Rollback may require a compatible forward patch; Play rollback is **not** automatic user-data rollback. Protect migrations with back-compat and portable backup.

## Go/no-go matrix

| Gate | Evidence necessary | Today |
| --- | --- | --- |
| Web MVP local smoke | Browser page + unit + IDB where relevant | **PARTIAL** — current source/CI, no prod release |
| Contract migration parity | Web/Kotlin fixtures + durable fault injection | **NOT VERIFIED** |
| Android install | Gradle build + AAB + real device logs | **NOT BUILT** |
| >1GB PAD assets | Play install, hash/seek/codec measurements | **NOT VERIFIED** |
| Finnish language & media rights | Human editorial + per-asset permission ledger | **REVIEW REQUIRED** |
| Official YKI fidelity | OPH-backed evidence + explicit unknowns | **NOT AN OFFICIAL CLONE** |
| Security/privacy and recovery | Verified controls and recorded review | **NOT RELEASE VERIFIED** |

## Incident handling after production exists

Triage scope/severity; stop rollout without erasing user data; preserve sanitized logs; reproduce on pinned commit; determine if migrations/content hashes were affected; document recovery/export path and communicate user-impact truthfully; add a regression test and post-incident action. Do not promise availability/support SLOs until they are instrumented and owned.

**Related:** [roadmap](25-implementation-vertical-slice-roadmap.md) · [security](SECURITY.md) · [architecture integration](27-stack-architecture-compatibility-and-implementation-gates.md).

**Release handoff:** use the task-specific [CI and release evidence matrix](operations/CI-QUALITY-GATES.md), the [Web/Android G1–G6 migration guide](guides/WEB-ANDROID-MIGRATION.md) and [licensing boundaries](../LICENSING.md). A passed docs/path check is necessary hygiene, not permission to publish an Android binary or distribute third-party media.
