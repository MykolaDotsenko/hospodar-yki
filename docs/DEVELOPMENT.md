# Developer guide — reproducible development without invented toolchains

**Scope:** currently runnable **plain-JS Web MVP**. The React/Vite/Capacitor/Phaser/TypeScript monorepo described by ADR-027 is a **future integration**, not the command set in this document.

## Prerequisites

- Node.js **22** (matches current GitHub Actions jobs; a compatible Node 20+ may run parts of the MVP).
- Python **3.12** recommended for validators and a local stdlib HTTP server.
- Chrome/Chromium only for the real-browser IndexedDB test; not required for Node/Python unit checks.
- No package install, Supabase key, native Android SDK or cloud account is required for current Web MVP.

## Work locally (repository root)

```sh
git clone https://github.com/MykolaDotsenko/hospodar-yki.git
cd hospodar-yki
python3 -m http.server 8080
```

Then open `http://localhost:8080/app/` for LEARN or `http://localhost:8080/app/exam.html` for the EXAM mini rehearsal. Use `http://` rather than `file://` so browser `fetch` can read JSON. The server is a development convenience, **not a production deploy**.

In a second terminal:

```sh
node --check app/core.mjs
node --check app/app.mjs
node --check app/exam-core.mjs
node --check app/exam.mjs
node --check app/attempt-storage.mjs
node --test app/tests/*.test.mjs
node --test packages/contracts/tests/*.test.mjs
python3 scripts/validate_ai_docs.py
```

Full validation by affected area is in [TESTING.md](TESTING.md). `gradlew` and Android release commands do not apply yet: there is no Android project. The pnpm workspace exists only for `apps/web` and `packages/domain`.

## New React/TypeScript web app (G2-a, 03.11.2026)

```sh
corepack enable && pnpm install --frozen-lockfile
pnpm --filter @hospodar/domain test      # parity with app/core.mjs, TZ=Europe/Helsinki
pnpm -r typecheck
pnpm --filter @hospodar/web test          # Dexie repository
pnpm --filter @hospodar/web dev           # http://localhost:5173/
cd apps/web && E2E_BROWSERS=chromium pnpm exec playwright test   # CI runs chromium,firefox,webkit
VITE_HOSPODAR_CHANNEL=release pnpm --filter @hospodar/web build    # release build: only S2-published or editor-checked content, no #review
```

**Build channels (14.11.2026):** without `VITE_HOSPODAR_CHANNEL` (or with any value other than `release`) the build is **beta**: every draft is shown and labelled «Чернетка: ще не перевірено S2-викладачем», and the S2 reviewer workspace `#review` is available. A **release** build keeps only items whose `review_card.status` is `published` in every learner pool, shows «Ще не перевірено» for a section with none, and has no reviewer workspace. Playwright builds both (ports 4173 and 4174; `e2e/release.spec.ts` uses the release one).

The legacy `app/` keeps working with the commands above; the two apps store progress separately until the planned G2-b import.

## Working on a change

1. Use [INDEX](INDEX.md) to find the owning requirement and accepted architecture policy. Inspect actual code and closest tests before editing.
2. Write a small acceptance checklist including failure paths. For material multi-file work use an [execution plan](exec-plans/README.md).
3. Edit the **smallest layer**; add tests before widening abstractions. Preserve `app/` UX while moving to a future Web scaffold.
4. Run the affected unit checks, then all directly related validators and, when persistence changes, the actual Chromium IndexedDB test (see [TESTING](TESTING.md)).
5. Update canonical docs, explicit target/implemented status, migrations/compatibility and known limitations with the same PR.
6. Fill [PR template](../.github/pull_request_template.md) with exact commands and result evidence; never mark unexecuted checks as green.

## Content authoring vs code

- Curriculum, human Finnish, keys, subtitles and media rights: follow [learning/CONTRIBUTING.md](../learning/CONTRIBUTING.md) and validations; do not let AI-generated text bypass language review.
- Official YKI exactness is not proven by a plausible-looking UI. Separate confirmed OPH evidence from simulations and unverified format assumptions.
- Secrets, personal voice recordings, consent data and unknown-license media must not be committed.

## Debugging and rollback

Reproduce with a minimal browser/test fixture. For IndexedDB changes, first export/backup available learner data, preserve stable keys and support idempotent migration. If an update fails, retain the working `app/` implementation and revert/redeploy the narrow PR rather than rewriting persistent data blindly. No browser backup guarantees apply after site data deletion or eviction.

## Future build-tool adoption (gated)

The Web migration adds a lockfile, strict TypeScript, scripts, package boundaries and E2E test runner **in a dedicated PR**; update this guide only after successful CI proves exact commands. Android Gradle/Capacitor and Play internal testing similarly require a real scaffold and device logs, not a copied command snippet.

## Practical guides for the next engineering steps

- [Current architectural decisions](architecture/README.md), including Room replacing early Android WebView IndexedDB ideas.
- [G1–G6 Web and native migration](guides/WEB-ANDROID-MIGRATION.md), with real test gates and no fake build commands.
- [Add licensed Finnish source content](guides/CONTENT-AUTHORING.md), including required attribution and S2 review.
- [CI path filter verification](operations/CI-QUALITY-GATES.md) and [licensing](../LICENSING.md).

## Add a new research-backed method or domain module

- The reviewed methods catalog **may grow beyond its historic 67-method baseline**, but additions must update source citations, an effectiveness score (expert estimate, not an effect size), detailed method Markdown card and matching count. See [research program](../research/RESEARCH-PROGRAM.md) and [method validator](../scripts/validate_learning_methods.py).
- Pure core and shared contract code must obey the [module dependency gate](architecture/MODULE-BOUNDARIES.md); run its Python regression suite before sending a PR.
- Prefer a **scoped** [research/AGENTS.md](../research/AGENTS.md), [app/AGENTS.md](../app/AGENTS.md) or [packages/contracts/AGENTS.md](../packages/contracts/AGENTS.md) for the area being edited. These point at canonical policies, not duplicate architecture specifications.

## G1 contract and AST architecture checks

See [precise G1 implementation state](architecture/G1-IMPLEMENTATION.md). Run `node --test app/tests/attempt-storage.test.mjs packages/contracts/tests/*.test.mjs`; for architecture run `npm ci --prefix tools/architecture --ignore-scripts --no-audit --no-fund && npm test --prefix tools/architecture`. Current Web exam uses legacy V1, portable V2 has a **separate tested experimental Web IndexedDB adapter**, not yet integrated with active LEARN/EXAM; Android compile and cross-language parity are NOT RUN.
