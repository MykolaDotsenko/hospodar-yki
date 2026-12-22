# Architecture map — real implementation and approved target

**Status:** source map updated for the 2026-11-07 G2 Web progress-recovery slice; release targets remain separate from implemented code. [Authority/index](INDEX.md) · [ADR-027](27-stack-architecture-compatibility-and-implementation-gates.md).

See the [ADR lifecycle and current decision map](architecture/README.md) for explicit precedence, and the [Web/Android migration how-to](guides/WEB-ANDROID-MIGRATION.md) for implementation sequencing. These navigation pages do not replace the canonical contracts in [CONTRACTS](CONTRACTS.md).

**Module boundaries are actively checked:** [independent domain and contracts rule](architecture/MODULE-BOUNDARIES.md) runs in CI. React/Phaser/Dexie/Room are platform-specific TARGET choices, not dependencies of pure domain logic.

## Implemented now (source exists)

```text
app/index.html ── app/app.mjs ── app/core.mjs ── learning/exercises/**/*.json
     │                                 └── LEARN progress: localStorage
     └── app/exam.html ── app/exam.mjs ── app/exam-core.mjs
                                  └── app/attempt-storage.mjs
                                       └── IndexedDB (exam event + checkpoint)
app/session-v2-idb.mjs ── isolated experimental V2 Web adapter (not active app storage)
apps/web (React 19 + Vite 8 + TS) ── packages/domain (pure TS, parity with app/core.mjs)
     └── Dexie DB hospodar-yki:web:v1 (LEARN progress, legacy import and Web JSON LEARN-only restore; v3 separate cloze draft)
     └── S2 reviewer: throwaway Dexie DBs hospodar-yki:review-sandbox:<time>-<id> (deleted after each walk) + localStorage hospodar-yki:review-decisions:v1
     └── private real-life deed marks: localStorage hospodar-yki:web:deeds:v1 (not progress, not exported; erased with LEARN)
     └── research mode (opt-in): localStorage hospodar-yki:web:research:{enrollment,time}:v1 (not progress; erased with LEARN or on withdrawal)
app/media-platform.mjs ── browser/native media contract prototype
packages/contracts/src/{index,media}.mjs ── first-attempt & rights contracts
native/android/prototype/*.kt ── Kotlin SOURCE ONLY: Room + Media bridge
```

**Runnable Web MVP:** plain JavaScript ES modules; browser pages served via a local HTTP server (not a build step). UI, progression, sample exam and limited audio exist. Browser exam V1 IndexedDB uses event+snapshot transactions with event-receipt recovery and a Chromium integration check; an **isolated** V2 adapter separately proves first-attempt uniqueness. The live learning SRS still uses `localStorage`.

**G2-a…G2-d (03.11.2026):** `apps/web` React/Vite/TS app with Dexie persistence and `packages/domain` strict-TS policies with parity tests ([plan](exec-plans/active/2026-11-03-g2-web-react-scaffold.md)). **IMPLEMENTED (tested, S2 content pending):** LEARN missions (cloze, R08 reviewer preview, listening, reading, writing clinic, dialogues, picture missions, diagnostic, 7/14/30 delayed checks, media library), legacy progress import, «Мої дані» (verified JSON export + per-scope typed-confirmation erase + fail-closed LEARN-only restore from Web v1 backup into an empty profile, LEARN-16/WEB-07), and an EXAM practice rehearsal on an **XState** machine with its own IndexedDB (`hospodar-yki:web-exam:v1`: checkpoint + attempt history), full or skill-subset sessions, draft autosave and consented local voice recording (E06 receipts, separate `hospodar-yki:web-exam-voice:v1`), plus E07 IME-safe writing (composition gate and exact Unicode readback), and an offline app shell and explicit offline media packs with an exam-safe update guard (service worker, WEB-05/06). installable as a PWA (web app manifest). **Not implemented:** `apps/android` Capacitor/Gradle app, Phaser gameplay, cross-platform Kotlin/TypeScript V2 persistence parity, durable Android Room binary, real Play Asset Delivery (planned ≈3.6GB compressed within the 4GB Play ceiling, [R05](23-android-offline-game-and-3gb-media-architecture.md#r05-follow-up-28102026--storage-ceiling-increased-implementation-unchanged)), full online sync, verified official YKI 2027 reproduction. See [implementation status](25-implementation-vertical-slice-roadmap.md).

## Planned modular monolith (direction, **not** current paths)

```text
                  Pure TypeScript domain/contracts
                ↗           ↑               ↖
React/Vite Web UI       XState exam policy     Phaser 2D scenes
       │                       │                       │
       └──────── application use cases ────────────────┘
                         │
       ┌─────────────────┴──────────────────┐
 Web: Dexie / IndexedDB                Android: Capacitor bridge
 Web: CDN + selected cache                    Kotlin Room + Media3
                                        Google Play AAB / install-time PAD
                         │
          Optional future EU sync/AI gateway
```

**Dependency rule:** domain may depend on pure validation/schema utilities, never React, Phaser, Capacitor, browser globals, platform DB or Supabase. UI and native adapters depend on the shared contracts. Domain and application decisions must be deterministic and unit-testable with mock ports.

## Critical flows

1. **EXAM:** `start → edit checkpoint → atomic durable commit → next/finish`. A save failure blocks progression. Mark typed event evidence separately from editable drafts. On lost ACK confirm actual **event ID plus fingerprint**, not just matching snapshot. Never expose correct answers/coaching before appropriate submission.
2. **LEARN:** independent first response → immutable `FirstAttemptEvent` → corrections/transfer events → SRS update. A draft isn't evidence of independent recall. Do not silently migrate learning `localStorage` without export and repeatable migration tests.
3. **CONTENT:** identity = `itemId + version + sha256`; freeze content identity in an in-flight attempt. Rights/source validation comes before media bundling; never copy multi-GB media assets into IndexedDB/Room.
4. **ANDROID MEDIA:** install-time pack is target, not shipped. A provided `packId` must actually select a verified pack; native seek/subtitles/video and path traversal controls require compiled-device evidence.
5. **AI/VOICE:** core offline first; optional remote feedback only after explicit opt-in, with minimal data and no default voice upload.

## Where to change what

| Feature change | Current owner | Documentation / tests |
| --- | --- | --- |
| LEARN flow/SRS | `app/app.mjs`, `app/core.mjs` | [MVP spec](11-mvp-product-requirements.md), `app/tests/` |
| EXAM behavior | `app/exam.mjs`, `app/exam-core.mjs` | [21 — exam contract](21-digital-yki-exam-simulator-executable-spec.md), `app/tests/` |
| Exam persistence | `app/attempt-storage.mjs` | [CONTRACTS](CONTRACTS.md), IDB real-browser test |
| Immutable attempts | `packages/contracts/src/index.mjs` | [CONTRACTS](CONTRACTS.md), `packages/contracts/tests/` |
| Media/rights | `app/media-platform.mjs`, `packages/contracts/src/media.mjs` | [SECURITY](SECURITY.md), media tests |
| Kotlin source prototype | `native/android/prototype/` | [native README](../native/android/prototype/README.md); compile gate still absent |
| Curriculum and audio | `learning/exercises/`, `assets/audio/`, `assets/video/` | [content authoring](../learning/CONTRIBUTING.md) |

## Change protocol

When design and source disagree, keep both statuses visible and open a scoped fix with a regression test. Treat [ADR-024](24-reliability-hardened-architecture-web-android.md) and [ADR-027](27-stack-architecture-compatibility-and-implementation-gates.md) as the latest architecture integration decisions; do not edit old ADRs as if they were live source code. Read [TESTING](TESTING.md) before reporting "implemented".

## 2026-11-08: recoverable cloze LEARN draft (separate store, same Web DB)

The React LEARN cloze now uses the additive Dexie **v3 `missionDraft` table** with optimistic draft revision and learner-state revision. Step submission is checkpointed and reread before updating the UI. A frozen first attempt is kept separate from guided repair. A short idle debounce saves unfinished typing; **Зберегти та вийти** flushes immediately; reload validates the saved phase by re-running the pure mission reducer against the current editorial content fingerprint. A stale, malformed or old-content draft blocks silent continuation and requires deliberate discard; EXAM store and feedback rules are untouched. Finishing a mission updates the LEARN history and removes the matching draft **in one transaction**, verified afterward. LEARN deletion removes draft too; an unfinished draft blocks new-profile restore and legacy import rather than being overwritten. The existing Web JSON export remains **completed-records-only** and cannot be called a full paused-draft backup; UI says so explicitly. A physical power-kill/IDB eviction/Android resilience matrix and expanded autosave on the other LEARN skill screens are **NOT RUN**.

## 2026-11-08: WEB-05 offline cached-media integrity and fail-closed status

**Code:** `apps/web/src/pwa/offline.ts`, `apps/web/src/screens/OfflineScreen.tsx`; **evidence:** `apps/web/src/pwa/offline.test.ts`, `apps/web/e2e/offline.spec.ts`. Content URLs may remain the same after a build, so a Cache Storage hit is *not* proof that an offline file matches the current manifest. Both status and explicit repeat-download now verify each cached response's actual byte count and SHA-256; a stale, truncated, unreadable or hashless match never counts as ready. Re-download removes invalid bytes before network repair, and a fresh cache readback must match after writing before the UI reports success. A verification failure clears previously displayed ready rows rather than implying offline availability. This does **not** add content, install media automatically, touch LEARN/EXAM/voice records, prove resilience under physical device eviction, or guarantee future multi-gigabyte pack performance.

**Performance/standards trade-off:** Web Crypto `SubtleCrypto.digest` does not support incremental streaming, so every status check reads and hashes one media file in memory at a time; run real-device memory/latency measurements and evaluate an incremental hash strategy before deploying any 3–4GB Android/browser media catalogue. Reference: [MDN Cache.match](https://developer.mozilla.org/en-US/docs/Web/API/Cache/match), [MDN SubtleCrypto.digest](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/digest). This is a reliability fix under existing WEB-05 / QL-08, **not** a claim of new language-learning outcomes or official YKI fidelity.

## 2026-11-08: EXAM C-04 navigation ACK gate (durable before visible)

On the React/XState EXAM Web rehearsal, a prior implementation changed `session.index` to the destination before its IndexedDB transaction/readback completed. E2E could observe `Tehtävä 2 / 9` and reload while the saved checkpoint still pointed at item 1. A new internal `pendingNavigation` keeps the visible session/index unchanged during `saving` and across `saveError`/`RETRY` until the repository confirms exact readback. Next item appears only in the `persist.onDone` transition. The Finnish status text now says `Tallennetaan siirtymää…` while pending and `Tallennus epäonnistui.` after refusal, not `Tallennettu.`. The pending state is in memory only and never exported or scored.

**Acceptance:** domain Vitest uses a deferred repository commit to prove old index before ACK / new index after ACK, restores an independent IndexedDB reader on both sides; failure+retry regression asserts old task remains visible. Existing three-engine Playwright EXAM reload checks the new item is displayed only after the save receipt. No official YKI UI/timing fidelity claim. This addresses the failed post-merge main CI run 42510644046, which observed the next task on-screen before a persisted reload; S2/Android/device validation remain separate gates.

## 2026-11-09 — LEARN Writing Clinic checkpoints (IndexedDB v4)

An additive clinicDraft table, separate from cloze missionDraft and completed learner evidence, holds the unfinished stage, exact editable Finnish text and a content fingerprint. Checkpoints are serialized, version-guarded by both learner and draft revisions, and confirmed by fresh readback. Each phase is reconstructed with the pure clinic reducer before the UI can show a model. The first independent writing submission is committed atomically with the spot-stage checkpoint; final guided rewrite and new independent transfer are committed atomically with checkpoint deletion.

A second tab cannot replace or erase stale work. LEARN wipe clears this store under a revision check; legacy import and JSON restore fail closed if it is populated. The existing portable JSON export intentionally omits unfinished cloze and clinic drafts, which the data screen now discloses. No EXAM/YKI grade, S2 approval, true power-loss recovery, Android persistence or measured learning effect is claimed.

Evidence: apps/web/src/storage/clinicDraft.test.ts; clinicDraft.repository.test.ts; apps/web/e2e/writing-clinic-restore.spec.ts; plus unchanged full Playwright and architecture gates.

## 2026-11-09 — LEARN Reading checkpoint (Web Dexie v5)

The React LEARN Reading screen previously had no durable stage/input state. The new additive `readingDraft` table (Dexie v5) holds first-choice/open answers, editable Finnish input, self-judgements and the transfer stage, independent of completed diagnostics, cloze drafts, Writing Clinic, EXAM and voice. Content fingerprints and exact `readingReducer` replay reject stale or impossible phases before exposing answer keys/highlights. Serialized, CAS-checked writes with fresh readback gate each visible stage transition; final evidence and deletion of the matching checkpoint share one transaction. Stale tabs cannot overwrite a newer answer, and LEARN erase/import/restore handle the paused draft without destructive merging. Explicit Save & Exit flushes, whereas a sudden tab/process kill before idle autosave and device storage eviction remain **unverified**.

**Implementation / test owner:** `apps/web/src/storage/{readingDraft.ts,learnerRepository.ts}`, `apps/web/src/screens/{ReadingScreen.tsx,DataScreen.tsx}`, `apps/web/src/storage/readingDraft*.test.ts`, `apps/web/e2e/reading-restore.spec.ts`; [execution plan](exec-plans/active/2026-11-09-durable-reading-draft.md). **Status at authoring:** coded, awaiting independent CI. No S2 approval, Android or YKI fidelity claim.

## 2026-11-10 — LEARN Listening checkpoint (Web Dexie v6)

React Listening gains a separate additive `listeningDraft` store for current prediction/question text, frozen answers, audio-start count, and slow/transcript accessibility support flags. The exact lesson fingerprint and pure `listeningReducer` replay gate every resumed phase, preventing early answer-key reveal and stale-version restoration. Queued CAS/readback writes gate visible progression; support remains sticky and makes affected session evidence ungraded. Final diagnostic write plus draft removal is one IndexedDB transaction. LEARN erase/legacy import/JSON restore protect these drafts; the portable JSON export excludes unfinished drafts and says so.

Evidence owner: `apps/web/src/storage/listeningDraft*.ts`, `apps/web/src/storage/learnerRepository.ts`, `apps/web/src/screens/ListeningScreen.tsx` and `apps/web/e2e/listening-restore.spec.ts`. [Execution and validation plan](exec-plans/active/2026-11-10-durable-listening-draft.md). **Code authored; CI not yet asserted.** Audio kill/replay, disk eviction, full mobile a11y and native Android remain separate blockers.

## 2026-11-11 — LEARN «Практика без підказки»: existing banks connected (G2 Web)

Five already-authored banks that no app loaded are now playable in `apps/web`: 24 paraphrase drills and 18 opinion prompts and 18 speaking reactions (`learning/exercises/b1/high-yield/`), 132 contextual chunks and 40 rektio items (`knowledge/dictionaries/b1/`). One pure phase machine `packages/domain/src/practice.ts` (attempt → reveal → [paraphrase recall] → transfer → done) and adapters keep each file its single physical owner. Only the editor-keyed paraphrase choice is scored; every Finnish text is ungraded with an explicit learner self-comparison — no string matching of free answers (R03: valid variants). A validator refuses a card whose first screen already prints the expected Finnish answer, and any id used by an EXAM blueprint is excluded. A finished card is written as `diagnostics` evidence through the existing CAS commit + exact readback; **no new Dexie store and no paused-card checkpoint** (cards are short; the UI says an unfinished card is not kept across reload). A chunk/rektio card enters the existing 1/3/7/14/30 `cards` schedule **only** when the learner judged the first answer «частково/інакше» (the bank's own usage rule; never the whole bank); a later «те саме» moves it up one stage, anything else back to day 1; due cards are offered first («Сьогодні на повторення»). The signal is a self-report that schedules practice — never a score. All cards remain S2-pending drafts; no learning-effect claim.

Evidence: `packages/domain/test/practice.test.ts`, `apps/web/e2e/practice.spec.ts`. Not connected in this slice: the 9 theme files (readings lack evidence spans), `reading-inference-bank.json` (no transfer prompts — would require new Finnish authoring), masterclasses, tenses, time-and-clock.

## 2026-11-11 — research → code gate for AI-assisted development

`docs/design/design-traceability-v1.json` now also holds `methods`: one status for each of the 70 methods of `research/pedagogy/learning-methods-v1.json` (today ENFORCED 20, PARTIAL 25, NOT_YET 21, EXCLUDED 4), with test evidence, gap/plan and an optional `blocked_by` human dependency. `scripts/validate_design_traceability.py` fails on a registry method without status or with non-existent evidence; `--next` prints the prioritized open methods, open EXAM-simulator requirements and authored content no app loads. Procedure: top of [AGENTS.md](../AGENTS.md) and step 0 of [AI-WORKFLOW](AI-WORKFLOW.md). Static evidence only; not a learning-effect claim.

## 2026-11-11 — delayed 7/14/30 checks for all four skills (GL-03)

`packages/domain/src/skillRetention.ts` adds per-skill delayed checks next to the unchanged grammar bank (`retention.ts`). Each skill counts from the learner's first LEARN evidence in it (a `diagnostics` entry that is not itself a delayed check). On real elapsed day 7/14/30 one **new** item is due: reading — three withheld texts from `reading-inference-bank.json`; writing and speaking — three withheld prompts each from the 9 theme files (no LEARN screen loads these files); listening — the first lesson this learner has not met yet (first exposure), never an EXAM blueprint lesson, and honestly "unavailable" when none is left. Objective questions are answered one at a time with frozen first answers; listening needs a started audio, and showing the text for accessibility saves the attempt ungraded. Keys, explanations and the task points (self-check) appear **only after** a CAS commit + exact readback. Missed windows stay missed; a late check records `lateByDays`. Storage uses existing V1 shapes only: one `retention` entry (`taskId: skill-<skill>`) and `diagnostics` with `d<day>-<questionId>` for each objective answer; Progress shows delayed results separately from immediate ones. No schema change, no grade for production, no learning-effect claim.

Evidence: `packages/domain/test/skill-retention.test.ts`, `apps/web/e2e/skill-retention.spec.ts`. Gaps: speaking is a typed plan (no voice), the listening pool is small, all items are S2-pending.

## 2026-11-11 — dialogues with a clarification request and a changed condition

`packages/domain/src/dialogue.ts` gains an optional `negotiation` per dialogue (method `negotiation-repair-dialogues`). At one learner turn the partner "did not understand": the learner must say it again in other words **before** the script line is shown, then confirms by self-report whether the second wording carried the meaning; a skipped reply gets no clarification. After the comprehension questions the learner first role-plays the new situation (`roleplay` phase), and only then the condition changes (`transfer` phase) and they adapt. Moves and their pairing to the 9 dialogues live in `learning/exercises/b1/contextual/negotiation-moves-v1.json` (S2-pending draft: task instructions, not answer keys). The existing Dexie v7 dialogue checkpoint replays the new steps exactly (no script, continuation or changed condition without the learner's own text); the content fingerprint includes the moves, so an older paused dialogue is blocked for explicit discard instead of being silently continued. All productions are saved ungraded (`-repair`, `-roleplay`, `-change`). The partner's lines are fixed editorial moves, not reactions to the learner's text.

Evidence: `packages/domain/test/dialogue.test.ts`, `apps/web/src/storage/dialogueDraft.test.ts`, `apps/web/e2e/dialogue.spec.ts`.

## 2026-11-11 — two work queues: `--next` (code) and `--human` (people)

`scripts/validate_design_traceability.py --human` prints what code cannot close, in order: the S2 review queue (every content file learners already see, with item counts — 0 approved today), methods waiting for licensed human audio, raters or partners, EXAM gates that need a person, and the number of human studies not run. Together with `--next` it is the operating loop described in [AI-WORKFLOW](AI-WORKFLOW.md#operating-loop-two-queues-one-definition-of-better). `--next` now detects loaded content by `folder/file`, so files that merely share a basename (`lessons.json`) are no longer reported as used.

## 2026-11-11 — EXAM profile as data, three profiles, fidelity panel (TZ-EXAM-02…04)

`packages/domain/src/examProfile.ts` + `learning/exercises/b1/exam-patterns/exam-profiles-v1.json`. Each of 18 critical exam parameters (docs/21 §9 and the §10.3 observation form) is a record `value | null` with source URL, date, scope (`legacy_paper` / `oph_digital_demo` / `live_2027`), confidence, reviewer and — for live 2027 — an E2E test title. A value without its source is refused; an unknown is written as `null`. Three profiles: `PRACTICE` (selectable; learner-chosen practice settings, no claims), `OPH_DEMO_OBSERVED` (selectable only after at least one human observation; stale after 30 days without a recheck), `LIVE_2027_VERIFIED` (disabled until all 18 parameters have a live-2027 first-party source and a test). Today every value is `null`, so only `PRACTICE` can be chosen. The setup screen shows a fidelity panel: F1–F6 as six separate statuses (F4/F5 computed from the chosen profile's verified records; F1/F2/F3/F6 declared in the file, with F3/F6 never allowed to be "verified" without human evidence), the verified count (0 of 18) and the list of gaps — never one percentage. A new attempt is pinned to the profile id + content hash (`ExamSession.profileId/profileHash`, optional fields, legacy parity unchanged); the pin survives reload, is written to attempt history, and the profile name ("Profiili: Harjoitus") is shown on every exam screen. Exam behaviour itself (timers, navigation, playback) is **not yet** driven by the profile — that is TZ-EXAM-07/08/10–13.

Evidence: `packages/domain/test/exam-profile.test.ts`, `apps/web/src/exam/examMachine.test.ts`, `apps/web/e2e/exam.spec.ts`.

## 2026-11-12 — front end: "Сьогодні" home, shared mission chrome, own icons

Goal: replace the generic "wall of buttons + emoji + white cards" with the brand's own screen grammar (brand v0.3 «Поріг → Маршрут → Дія») and the research rules for interfaces (UIO-01 one main action, UIO-08 actionable progress, DESIGN-03 skill colour with icon and name, DESIGN-11 anti-sameness, COG-07 no decoration).

- **Home** (`apps/web/src/screens/HomeScreen.tsx`): one recommended next step with a visible reason, chosen by the pure `todayPlan` in `packages/domain/src/today.ts` (due delayed check → phrases missed last time → grammar scheduled today → starting diagnostic for a new learner → a never-practised, otherwise the least-practised skill). Then the two mode entries, four skill tiles (constant colour + own icon + Ukrainian and Finnish name + text state, never a percentage), other exercises, and service links (progress, data, offline, import) moved out of the way.
- **Mission chrome** (`apps/web/src/ui/MissionChrome.tsx`): one `Eyebrow` (skill icon + colour) and one `ThresholdRoute` used by every mission type — grammar, practice, dialogue, reading, listening, writing clinic, picture mission, diagnostic — showing the real steps of that task with a text state for screen readers. The panel carries the skill colour as a top rule.
- **Icons** (`apps/web/src/ui/icons.tsx`): one hand-drawn SVG family (24 px grid, round 1.75 px stroke, `currentColor`, decorative with text labels). All emoji are removed; a test fails if one returns, and an E2E check rejects gradients, glass blur and animation loops.
- Practice cards show Ukrainian theme names instead of internal keys; the exam-profile radio list no longer breaks its labels.

No logic of tasks, storage or scoring changed. Not done yet: Finnish-first typography, a distinct exam skin, per-skill progress rows, entry by life situations (the remaining points of the plan). Whether the product became more recognisable needs a user test (DESIGN-06, DESIGN-15) — not run.

Evidence: `packages/domain/test/today.test.ts`, `apps/web/e2e/home.spec.ts`, `apps/web/src/ui/noEmoji.test.ts`, `apps/web/src/content/practice.test.ts`; unchanged suites still pass.

## 2026-11-12 — Finnish-first typography and a distinct exam skin

- **Finnish first** (brand §3.4, PSY-03): the Finnish task (`.prompt[lang=fi]`) is the largest and calmest text on the screen and carries the threshold rule in the skill's colour; Finnish answer fields, options and dialogue lines are a step above body size; Ukrainian field labels step back; long Finnish compounds hyphenate on narrow screens (`hyphens: auto` on `[lang=fi]` inside `main`). Reading passages get a comfortable measure (≤ 42em).
- **Exam skin** (DESIGN-12): `App` sets `html[data-mode="exam"|"learn"]`. The exam uses a cool neutral page instead of cream, a navy top rule, no gold signature and no skill colours; the threshold route shows the **subtests of the session** (Tekstin ymmärtäminen → Puheen ymmärtäminen → Kirjoittaminen → Puhuminen), never learning steps. The fidelity panel becomes a compact strip of six labelled cells with the status in text; the basis of each status and the list of unverified parameters are behind two disclosure toggles.

Presentation only — no exam rule, timing, navigation or data changed. Evidence: `apps/web/e2e/design.spec.ts`.

## 2026-11-12 — design research conformance on every rendered screen

- **Rendered guards, every screen** (`apps/web/e2e/research-design.spec.ts`, 16 screen states from home to an exam item, 3 engines in CI):
  - landmarks, skip link and `lang`: the page is `uk`, and every Finnish surface is `fi`;
  - axe WCAG 2.2 A/AA;
  - targets: at least 24 px, main actions at least 44 px;
  - reflow at 390/360/320 px and at 320 px with 200 % text;
  - focus is never covered or off screen (WCAG 2.4.11);
  - under `prefers-reduced-motion` nothing moves;
  - only token micro-transitions run, never keyframe or looping animation;
  - no streaks, XP, standings or loss framing, no notification prompt, no request to another origin;
  - in forced colours (Chromium), controls keep their edges and focus stays visible;
  - after feedback, the single form cue never uses a skill colour.
- **Dark theme** (SD-G08, SD-06):
  - `brand/tokens.json` `colors_dark` defines the same roles with lighter tints of the same hues;
  - `validate_design_tokens.py` re-checks every contrast pair on it and emits the palette only for pages that opt in with `html[data-theme-support="dark"]`, so the legacy `app/` stays light;
  - the theme follows the system or the learner's choice (footer: «Тема»), stored per viewer as a convenience.
- **One place for status disclaimers:** `ui/TrustNote.tsx` replaces 15 hand-written notes with one wording, look and position, at most one per screen state, never in EXAM.
- **Fixed by the new guards:**
  - `body` font size in `rem`, so the browser's own text size wins;
  - a long Finnish word no longer widens the page (`fieldset` min-width, `overflow-wrap` in `main`);
  - the mobile fidelity-strip rule was declared before its base rule and never applied;
  - the file picker on «Мої дані» widened the page at 360 px;
  - an R08 transfer prompt lacked `lang="fi"`.

Not covered by automation: screen readers (TalkBack/VoiceOver/NVDA), real devices, and a manual 400 % zoom and contrast review (R10-17/R10-18).

### «Моє господарство» — the name made visible, with research-bounded game elements

- **Meaning:** Hospodar = self-reliance in your own daily life (brand platform), so LEARN is organised as **nine everyday places**, one per YKI keskitaso theme (Я і моє життя … Суспільство). Each place has:
  - a real-life goal («Бути тут господарем: …»);
  - its real missions: reading, dialogue, writing and practice cards from LEARN pools that already exclude EXAM items;
  - one optional real-life deed that the app never tracks.
- **Game elements, only where research allows** (R08-MOT MOT-01…09, MOT-E03/E06/E09, GAM-01, UIO-09):
  - places are never locked;
  - the **door** opens after the first own attempt (the brand threshold with its golden step);
  - a **key** is given only for a correct first independent answer, never for a later retry or guided repair;
  - ungraded Finnish writing and speaking show as practice, never as a score;
  - nothing decays or resets;
  - no XP, streak, level, rank, percentage, mascot or sound;
  - never in EXAM.
- **Code:**
  - pure logic in `packages/domain/src/places.ts`, tested in `test/places.test.ts`;
  - content in `apps/web/src/content/places.ts`;
  - UI in `screens/PlaceScreen.tsx` and `ui/PlaceGlyph.tsx`;
  - E2E in `e2e/places.spec.ts`.
- **Media budget:** the planned 3–4 GB offline packs (R05) are for licensed human audio and video. The game layer is static SVG (kilobytes). Richer illustration waits for one human-made style with cleared rights (DESIGN-07); no generated art.
- **Not measured:** whether the place layer changes delayed independent Finnish outcomes (UIO-09 comparison, R08-MOT-H01) — NOT RUN.
- **Persona «Господар»** (DEC-06 revised by the owner on 12.11.2026): a **master and mentor** (сенсей, владник) of his own life in Finland and of YKI. He is drawn as a semi-realistic half-length portrait of a village householder (original design, not a cartoon or caricature): human proportions, a kind weathered face with a grey moustache, a straw hat, a linen вишиванка with shoulder bands, a кептар and a крайка belt in brand colours; he holds a ring of keys. The illustration uses the `persona_*` colour tokens, which are the same in the light and dark palettes.
  - **Where he appears:** only on Home («Моє господарство») and on place screens. He is never shown during an answer or in feedback, and never in EXAM.
  - **What he says:** a greeting, a guilt-free welcome back after a break of 3 or more days, a daily «наука майстра», and how doors and keys work. Each «наука» names a rule the app enforces (retrieval before the model, spacing, self-repair, speaking aloud, delayed new-situation checks). He never praises or rates an answer and never promises a YKI pass.
  - **Presentation:** static and silent. The learner can hide him in the footer, and calm mode also hides him.
  - **Code:** `packages/domain/src/hospodar.ts` (`test/hospodar.test.ts`) and `apps/web/src/ui/Hospodar.tsx`. The drawing is a **temporary code silhouette** until a human illustrator delivers the final character (DESIGN-07).

## 2026-11-12 — «Майстерня слабких місць»: deliberate practice with interleaving and a delayed check

- **What it does** (methods error-bottleneck-deliberate, interleaving-grammar; PSY-06, COG-10, AC-50, GL-03):
  - **Weak spot:** a family of confusable forms (location cases, rektio, past tense, verb forms, nominal forms) becomes a weak spot when the learner's **first** answer was wrong on two or more different tasks. A later correct retry or a guided repair never clears it.
  - **Practice set:** up to 5 tasks the learner has **never seen**, mixed across the family's forms — the most-missed form first, then round-robin.
  - **Delayed check:** seven days after the last practice in a family, the next new task is a delayed check without hints. Its first answer is shown as delayed evidence («через N дн. на новому завданні: правильно з першої спроби / ще не так»), never as mastery, a level or a YKI estimate.
- **Code:**
  - pure logic in `packages/domain/src/bottleneck.ts` (`test/bottleneck.test.ts`);
  - families of forms and learner-facing names (Finnish grammar terms stay Finnish, the rest is Ukrainian) in `apps/web/src/content/workshop.ts`;
  - the screen in `screens/WorkshopScreen.tsx`, with Господар outside the task;
  - the mission opens a given new task and returns to the workshop (`MissionScreen` `initialTaskId` / `workshop`);
  - E2E in `e2e/workshop.spec.ts`; the screen is also part of the design audit.
- **Data:** no schema change. Everything is derived from existing `attempts` (first attempt per task, local calendar days).
- **Limits:**
  - The families draw on the 28 S2-pending cloze tasks (3–8 per family), so sets run out quickly. No Finnish task or key was written for this; when fewer than three new tasks remain, the set is marked thin.
  - Rektio practice cards (18.11) and ordinary R06 cloze missions (19.11) are now interleaved too; see below.
  - The equal-time blocked-vs-interleaved comparison (PSY-E04) is NOT RUN.

## 2026-11-12 — pre-task planning before an opinion monologue

- **What it does** (methods pre-task-planning, learner-concept-map):
  - Before answering an opinion card, the learner may write a short own plan: main idea, two reasons, an example from life. Optional, untimed, ungraded.
  - The plan **disappears while answering**, so the learner speaks from memory and does not read notes, and it comes back only next to the model for self-comparison.
  - The plan text is never stored; the evidence only notes that a plan was used.
  - Quick reactions stay spontaneous, without a plan.
- **Code:**
  - phase `plan` and events `START_PLAN` / `SUBMIT_PLAN` in `packages/domain/src/practice.ts`, tests in `test/practice.test.ts`;
  - UI in `PracticeScreen`;
  - E2E in `practice.spec.ts`; the screen is also in the design audit.
- **Not yet:** the effect on fluency or complexity is not measured. Planning before the dialogue role-play (13.11) and in the writing clinic now exist; see below.
- **Argument map (learner-concept-map, 19.11.2026):**
  - The opinion plan is now five optional short nodes: opinion → reason 1 → reason 2 → example → conclusion.
  - `ARGUMENT_MAP_SLOTS` and `argumentMapPlan` keep it as plan text, so the session and its evidence label are unchanged.
  - `readArgumentMap` draws it back as the map next to the model; an old free-text plan shows as text.
  - Not a draggable diagram.

## 2026-11-12 — exam conditions: Finnish-only attempt, no writing aids, no "official" claims

- **Inside an attempt** (`section[data-exam-attempt]`, `translate="no"`):
  - task text, buttons, route step states and the recording controls are Finnish;
  - Ukrainian is allowed only in marked system notices (`data-system-notice`: privacy, voice consent, save failures), which the learner must understand for their data's sake;
  - `e2e/exam-conditions.spec.ts` checks every task of a full rehearsal (EXV-14, TZ-EXAM-09, EXAM-05).
- **Answer fields** switch off spellcheck, autocorrect, autocapitalize, autocomplete, browser translation and common writing-assistant hooks (TZ-EXAM-12, EXAM-PILLAR-04). IME composition and exact Unicode are unchanged.
- **Claims:** `src/ui/claims.test.ts` fails on any UI sentence that calls the app or its result the official YKI without a negation (TZ-EXAM-20, automated part).
- **Not done:**
  - S2 review of the Finnish interface strings;
  - a Finnish instruction screen before the start;
  - paste and counter policy, which waits for the OPH demo walkthrough (TZ-EXAM-01);
  - the legal review.

## 2026-11-12 — the YKI preparation cycle around the rehearsal

- **Exposure** (TZ-EXAM-14 exposure part, EXV-03, EXAM-09/11):
  - exposure is tracked per set **and** skill, derived from the finished-attempt history (no schema change);
  - setup defaults to a set never seen for the chosen skills and labels each set as unseen or already seen;
  - a repeat is allowed, but the setup and the history name it as a repeat of familiar material, never as a new check;
  - when no unseen set is left, the app says so instead of recycling tasks.
- **Interrupted, not failed** (EXAM-10): an unfinished attempt found on opening continues with the Finnish notice «Jatkat keskeytynyttä harjoitusta. Vastauksesi on tallennettu.».
- **After the rehearsal** (TZ-EXAM-19, AC-20):
  - «Що далі» lists, per skill, wrong and unanswered keyed tasks and ungraded productions, with a button into the matching LEARN area — on other material, since exam tasks never appear in LEARN;
  - 14 days after the latest rehearsal, an unseen set is offered as the delayed re-check;
  - counts only, never a level, a grade or a pass prediction.
- **Code:**
  - `packages/domain/src/examPrep.ts` (`test/examPrep.test.ts`);
  - `ExamScreen` (setup, history, `NextSteps`, resume notice);
  - `e2e/exam-prep.spec.ts`.
- **Limits:** only two mini sets exist. A real cycle needs the held-out bank of original full forms reviewed by two S2 teachers (TZ-EXAM-14, human).


## 2026-11-12 — speaking as in the exam: timed task (TZ-EXAM-11, MOCK-VID-07, E06-G08)

- **Flow** in `ExamVoice`: «Aloita ajastettu tehtävä» → preparation countdown «Valmistautumisaika m:ss» → short signal (Web Audio, silent if unavailable; the countdown text is the primary cue) → recording starts by itself → «Vastausaika» countdown → the recording stops by itself.
  - The learner may cancel during preparation or stop the recording early; a denied or missing microphone ends the timed task with the existing honest notice.
  - The microphone still starts only because of the learner's own action (starting the timed task); the Ukrainian privacy notice says so.
  - Consent, verified local storage and «ungraded» stay exactly as in E06; the manual record button stays.
- **Windows:** `packages/domain/src/examSpeaking.ts` (`speakingWindows`, `speakingPhase`) take `speaking.prep_seconds` / `speaking.response_seconds` from the pinned exam profile only when those records are verified; otherwise practice windows 30 s / 60 s, shown as «Harjoitusajat — virallisia vuoden 2027 aikoja ei ole vahvistettu». No OPH 2027 value is invented.
- **Evidence:** `packages/domain/test/examSpeaking.test.ts`; `apps/web/e2e/exam-voice.spec.ts` (fake recorder + Playwright clock: countdown, auto-start, auto-stop, cancel, early stop, denied mic).
- **Not done:** mic/headphone check before the start (TZ-EXAM-17); per-task windows; real-device microphone and codec testing (CI uses a stubbed recorder); verified OPH 2027 windows (human walkthrough).

## 2026-11-13 — device check before the rehearsal (TZ-EXAM-17, headphone/mic part)

- **Where:** the rehearsal setup, block «Перевірка пристрою · Laitetarkistus», shown only for the devices the chosen skills need (listening → headphones, speaking → microphone).
- **Headphones:** a 1.5 s test tone, then the learner reports «Чую звук» / «Не чую»; the app cannot hear the room, so it never claims more.
- **Microphone:** 3 s loudness metering (`AnalyserNode` → `byteRms` → `micResult`), then the tracks are stopped. Nothing is recorded, stored or sent (the E2E asserts no `MediaRecorder` and one stopped track).
- **Advisory:** it never blocks the start; unconfirmed devices are listed next to the start button. Without a microphone the typed plan remains the speaking answer path. No OPH device-check procedure is claimed.
- **Code:** `packages/domain/src/deviceCheck.ts` (`test/deviceCheck.test.ts`), `apps/web/src/screens/ExamDeviceCheck.tsx`, `apps/web/e2e/exam-device.spec.ts` (Web Audio fake microphone; the two metered tests skip only where the engine cannot run Web Audio, e.g. Firefox on a CI machine without an audio device; a separate test covers that suspended-engine path on every engine).
- **Robustness:** `AudioContext.resume()` is never awaited unbounded (it stays pending forever without an audio device); a tone that cannot play still leads to the learner's report, and a suspended engine is reported as «could not measure», never as silence.
- **Not done:** focus mode without app navigation; real-device microphone/headphone testing; the official 2027 device check (OPH demo walkthrough, human).

## 2026-11-13 — YKI preparation map: 9 themes × 4 skills (yki-constructive-alignment)

- **Map:** «Мій прогрес» shows a table of the nine YKI keskitaso themes (the «Господарство» places) × reading, listening, writing, speaking. A cell shows LEARN tasks tried / available (`1/3`) and keys (correct first answers). Counts only — no percentage, level, grade or pass prediction. Exam tasks never count (they are not in LEARN pools).
- **Skill per item:** `PlaceItem.skill` — reading texts and paraphrase cards → reading; long listening lessons → listening; writing clinic → writing; dialogues, reactions and opinions → speaking (typed today). Vocabulary and rektio cards train no single skill and stay off the map.
- **Found and fixed:** the six long listening lessons belonged to no place (their combined topic keys were unknown). They are now quests in their places and open the lesson directly.
- **Coverage check:** `apps/web/src/content/places.test.ts` keeps the content gaps as an explicit register (9 of 36 cells since the EXAM listening hold-out below) that may only shrink, and requires every place to have a receptive and a productive skill. An empty cell is shown as missing material, never as the learner's weakness.
- **Code:** `packages/domain/src/coverage.ts` (`coverageMap`, `SKILL_CAN_DO_UK`; `test/coverage.test.ts`), `apps/web/src/screens/YkiMap.tsx`, `apps/web/e2e/yki-map.spec.ts`.
- **Not done:** filling the 7 gaps (S2-authored listening/writing material); can-do per genre measured on unseen tasks (held-out S2 bank); recorded speech in LEARN speaking cells.

## 2026-11-13 — EXAM listening lessons held out of LEARN; «Ціла справа» (task-based)

- **Integrity fix (EXAM-11):** the two long listening lessons used by the EXAM mini rehearsals (`b1long-01`, `b1long-02`) were also offered in LEARN (the listening list and, since the YKI map, two places). `content/listening.ts` now exports the LEARN pool `listeningLessons` without any EXAM blueprint item; `allListeningLessons` stays for the delayed-check bank, which drops exam ids itself. The place test now checks the items quests open, not only index keys (the old check compared `b1long-1` prefixes and missed it). A learner's unfinished draft on a held-out lesson is shown as incompatible (fail closed), never resumed into LEARN. E2E fixtures moved to `b1long-03`.
- **«Ціла справа»:** on a place screen, one life situation as ordered steps: understand (reading → listening) → say (dialogue) → write (writing clinic), one existing LEARN item per skill, offered only where all three exist (services, travel, work, society). A step is done after the learner's own attempt; listening done only with text support shows as "with support". Completing it means "done yourself" — never a grade.
- **The 20-minute run (16.11.2026, task-based):** `learning/exercises/b1/scenarios/whole-task-v1.json` holds Ukrainian editorial drafts with no Finnish key. It is in `NO_FINNISH_FILES`. For each of the 5 places it gives:
  - a role, a goal and about 20 minutes;
  - per step, a condition: a purpose before understanding, or «Зміна: …» before each own production;
  - 2–3 task-success criteria per step.
  - `scriptedScenario` in `packages/domain/src/scenario.ts` uses a script only when it matches the place's steps skill by skill.
  - `PlaceScreen` shows the role, the next step's condition and, after an own attempt, the criteria as a self-check (`StepCheck`).
  - The condition travels with the opened step: `App` shows it as a «Ціла справа · …» note above the task screen, with «Назад до справи».
  - Checks live in `storage/scenarioChecks.ts` (key `hospodar-yki:web:scenario-checks:v1`, readback-verified). They are never exported or counted and are erased with LEARN data on «Мої дані».
  - Tests: `scenario.test.ts`, E2E «whole task run (task-based)…».
  - **Not done:** the changed condition is not built into the item itself, and no human checks task success.
- **Code:** `packages/domain/src/scenario.ts` (`buildScenario`, `scenarioProgress`; `test/scenario.test.ts`), `content/places.ts` (`Place.scenario`), `PlaceScreen`, `e2e/scenario.spec.ts`.
- **Not done:** 20-minute scenarios with roles and conditions that change across steps; per-step task-success criteria for writing/speaking (needs human raters); new non-exam listening for housing and work.

## 2026-11-13 — own plan before writing in the writing clinic (pre-task-planning)

- **Flow:** in the clinic's first step the learner may open «Спершу скласти план (за бажанням)»: a short Ukrainian frame (addressee and purpose; each task point in 1–3 words; opening and closing) and a free plan box. «Без плану» skips it; it is offered once.
- **Writing is not speaking:** unlike the opinion monologue, the plan stays in view while writing (an outline), disappears during self-check and spotting, and comes back next to the model for self-comparison. It is never offered in the new-situation transfer, which stays independent.
- **Privacy and evidence:** the plan lives in the screen session only — not in the persisted clinic draft (whose shape is strictly validated) and not in exports. The draft evidence is labelled "after an own plan"; still ungraded.
- **Code:** `packages/domain/src/writingClinic.ts` (`CLINIC_PLAN_FRAME_UK`, `clinicEvidence(..., { planned })`), `WritingClinicScreen`, `e2e/writing-clinic.spec.ts`.
- **Dialogue role-play (2026-11-13):** the same optional plan before the learner's first own role-play reply, with a frame line for a repair move («Що скажеш, якщо тебе не зрозуміють»). Speaking-like: hidden while replying, back after the reply next to what they said; the role-play evidence is labelled "after an own plan". Code: `dialogue.ts` (`DIALOGUE_PLAN_FRAME_UK`, `dialogueEvidence(..., { planned })`), `DialogueScreen`, `e2e/dialogue.spec.ts`.
- **Not done:** any measured effect on fluency or complexity.

## 2026-11-13 — graduated task sequencing on practice cards (graduated-task-sequencing)

- **Flow:** after a reaction or opinion card is saved, «Ускладнити (за бажанням)» repeats the same situation in up to three steps, adding one constraint per step and keeping the earlier ones: reaction — brief → polite to an unknown official → specific (time, place or reason); opinion — a second reason → another view and why you still disagree → an own example.
- **No new keys:** constraints are Ukrainian instructions over the card's existing situation; no Finnish model or answer key is added.
- **Evidence:** each step is the learner's own Finnish text, saved ungraded (`<card>-step-<constraint>`) with their self-check (yes / partly / not yet) through the usual commit + verified readback. Optional and stoppable at any step; nothing locks or counts as a level.
- **Code:** `packages/domain/src/graduated.ts` (`stepUpFor`, `activeConstraints`, `stepUpEvidence`; `test/graduated.test.ts`), `PracticeScreen` (`StepUp`), `e2e/practice.spec.ts`.
- **Not done:** graduated steps on dialogues and writing; adapting the next constraint to the learner's own performance (needs a grader/human rater).

## 2026-11-13 — strategic audio notes in the listening mission (strategic-audio-notes)

- **Flow:** while listening and answering, «Мої нотатки під час слухання (за бажанням)» opens three short fields: when, where, what is happening or has to be done. Any language. The notes stay in view while answering and come back next to the keys for self-comparison; they are not editable after the answers.
- **Independence:** the notes are the learner's own processing, like note paper in an exam — not outside support — so the answers stay independent and scored (unlike transcript or slower speed).
- **Privacy:** session only; not in the persisted listening draft, exports or scores.
- **Code:** `packages/domain/src/listening.ts` (`AUDIO_NOTE_FIELDS_UK`), `ListeningScreen`, `e2e/listening.spec.ts`.
- **Not done:** notes in the EXAM rehearsal (OPH 2027 note-taking rules are unverified, so nothing is added there) and in the delayed checks.

## 2026-11-13 — dictogloss on listening lessons (dictogloss)

- **Flow:** «Диктоглос: відтвори уривок» on the listening screen. One ~10 s segment of a LEARN listening lesson (its own subtitle cue): heard at most twice → reconstructed in Finnish from memory → only then the transcript of that segment. Next time the next segment of the lesson.
- **Feedback, not a score:** words of the original that occur in the learner's text in the identical form are marked; a different but valid form or a synonym is not marked, and the screen says so. No number, percentage or level. The learner judges how much of the content they reconstructed (most / main / little).
- **Evidence:** saved ungraded (`dictogloss-<lesson>-<n>`, listening) through commit + verified readback. Exam lessons are excluded (LEARN pool only).
- **Fix found on the way:** listening E2E selectors are now scoped to the «Аудіозаписи» list, since a lesson title now also appears in the dictogloss list.
- **Code:** `packages/domain/src/dictogloss.ts` (`parseVttCues`, reducer, `markShared`, `nextDictoglossCue`; `test/dictogloss.test.ts`), `content/listening.ts` (`cuesFor`), `screens/DictoglossRun.tsx`, `e2e/dictogloss.spec.ts`.
- **Not done:** pair or group reconstruction (classic dictogloss), multi-talker human audio, teacher feedback.

## 2026-11-13 — repeated telling 4/3/2 after opinion cards (fluency-432)

- **Flow:** after a saved «Моя думка» card, «Розповісти тричі, щоразу коротше (4/3/2)»: the same opinion aloud three times with shrinking time — practice windows 120 / 90 / 60 s (a shortened 4/3/2 for B1 monologues, labelled practice). A countdown per round; «Я закінчив(ла) раніше» ends a round early; the learner may stop after any round.
- **Nothing recorded:** the microphone is not used. Only the learner's report of how the last round felt (easier / same / harder) is saved, ungraded (`<card>-fluency-432`).
- **Code:** `packages/domain/src/fluency.ts` (`FLUENCY_ROUNDS_SECONDS`, `fluencySecondsLeft`, `fluencyEvidence`; `test/fluency.test.ts`), `PracticeScreen` (`RepeatedTelling`), `e2e/practice.spec.ts` (frozen Playwright clock).
- **Not done:** a different listener each round (classic 4/3/2), any fluency measure, a measured effect.

## 2026-11-13 — mediation after reading and listening (cefr-mediation-paraphrase)

- **Flow:** after a LEARN reading text is saved, «Поясни комусь, що тут написано» (optional): choose the audience — in Ukrainian to a friend who reads no Finnish, or in simpler Finnish to a neighbour — and write the explanation with the text available again behind «Текст ще раз». A three-question self-check (who/what, when/where, what to do).
- **No model, no key:** nothing is compared automatically. Evidence is saved ungraded (`<item>-mediation`): a Ukrainian relay as reading comprehension, simpler Finnish as writing; commit + verified readback. EXAM texts never appear (LEARN pool only).
- **Code:** `packages/domain/src/mediation.ts` (`MEDIATION_MODES`, `MEDIATION_CHECK_UK`, `mediationEvidence`; `test/mediation.test.ts`), `screens/MediationStep.tsx`, `ReadingScreen`, `e2e/reading.spec.ts`.
- **After a dialogue (16.11.2026):** source `dialogue` with its own listeners and checks: `MEDIATION_MODES_DIALOGUE` (a friend who was not there; a neighbour) and `MEDIATION_CHECK_DIALOGUE_UK` (who talked and why, what was agreed, what happens next), via `mediationModes` and `mediationChecks`.
  - The conversation script opens only on request.
  - A Ukrainian relay of the written script is ungraded reading; simpler Finnish is ungraded writing.
  - `DialogueScreen` shows the step after a finished dialogue, before the graduated steps and the interlocutor ladder.
  - Test: E2E «mediation after a dialogue…».
- **Not done:** human feedback on the accuracy of the relay.

**Update 2026-11-15 — after listening.** The same step follows a saved LEARN listening lesson: «Поясни комусь, що ти почув(-ла)». The learner relays what was *heard*: the step shows no transcript, and the lesson's recording stays on the screen for a replay the learner starts. The wording follows the source (`mediationModes("listening")`: a friend who does not understand Finnish; simpler than the recording). A Ukrainian relay is stored as ungraded **listening** evidence, simpler Finnish as writing (`mediationEvidence(…, "listening")`); the checked answers of the lesson are untouched. Code: `ListeningScreen` done phase, `e2e/listening.spec.ts`. Not done: mediation after a dialogue or a multi-speaker recording.

## 2026-11-14 — strict CSP in the built web app; E2E entry helper

- **CSP:** `apps/web/csp-plugin.ts` adds a same-origin Content-Security-Policy and `no-referrer` as `<meta>` to the **built** `index.html` (the dev server is exempt: Vite HMR inlines scripts). No inline or eval code, no third-party origins; `blob:` only for images and media such as local recordings. `e2e/csp.spec.ts` asserts the policy and zero violations across the main screens. Tests that need 200 % text use CSSOM instead of injected `<style>`.
- **E2E helper:** `e2e/helpers.ts` `openLearn()` waits for Home's loaded progress before clicking «Навчання» (Home re-lays out when progress loads; an early click raced on CI Firefox).
- **Plan:** the ordered development plan lives in [29 — ТЗ](29-tz-development-plan.md). No deployment pipeline exists.

## 2026-11-14 — S2 reviewer workspace for every LEARN bank (docs/29 stage 1, code queue 1)

- **What:** `#review` is now a workspace for all 20 LEARN banks (449 review units: cloze, R08 drafts, the five practice banks incl. 132 chunks and 40 rektio, dialogues and partner moves, reading, writing clinic, listening lessons and the human story, picture missions, the diagnostic reading and listening (its writing and speaking prompts belong to EXAM and are held out), delayed-check banks, the nine theme files, LibriVox excerpts, legacy A1 audio-visual). A gate warns learners first, because the unit page shows keys, accepted variants and models.
- **Walk as a learner without touching progress:** «Пройти як учень» renders the real learner screen (MissionScreen, PracticeScreen, ReadingScreen …) on the real repository code, but on a throwaway IndexedDB database per walk (`storage/reviewSandbox.ts`), deleted when the walk ends; leftovers older than 12 h are cleaned. The learner database is never opened by the workspace (E2E reads it before and after).
- **Decision:** approve only with a complete review card (level, skills, communicative outcome, redistributable source, key and variants checked, transcript checked when there is audio, version, pseudonymous reviewer id, date) or return with categories and a reason — `packages/domain/src/review.ts` mirrors `scripts/validate_content_publication.py`. Decisions stay in this browser (read back after every write) until downloaded as `hospodar-review-decisions-v1`.
- **Into the repository:** `python3 scripts/apply_review_decisions.py FILE [--dry-run]` — all or nothing: known content file, exactly one item with the id, item hash still the one the reviewer saw; approve → card `s2_reviewed` with the item untouched; return → `draft` card with who/when/why; the whole publication gate must pass afterwards or every file is restored. The browser hash (`canonicalReviewJson` + `crypto.subtle`) equals the Python hash for every unit in every engine (E2E); integral floats are written as integers on both sides and sub-1e-4 decimals are refused on both.
- **Gate widened:** the publication gate now also covers `knowledge/dictionaries/**` (chunks, rektio); a returned draft card must name reviewer, date, categories and reason. `negotiation-moves-v1.json` got a root `id` so it can carry a card.
- **Not done:** no item is reviewed (needs a human S2 teacher); `published` and the release mode «learners get only published» are the next step (code queue 2); EXAM items are excluded here and reviewed in their own sealed process (stage 4); the app cannot verify that a reviewer is a qualified S2 teacher.

## 2026-12-19 — release channel: editor-checked content reaches learners (owner decision)

- **Decision:** the owner removed the S2-only release gate: «достатньо, що штучний інтелект перевірив і виправив помилки». This replaces the 2026-11-14 rule below and the clause of AGENTS.md rule 5 that kept release builds S2-`published`-only.
- **Code:** `packages/domain/src/release.ts` `isReleasableItem` = S2-`published` or a valid `editor_check`; `releasePool`, `needsDraftNote`, the session plan (`SessionTask.releasable`), the R06 ranker (`reviewStatus: "editor_checked"`), partner moves, the peer sheet and the cloze selection follow it. Home, the footer and the delayed-check screen name the AI language editor, never an S2 teacher; units the round left unchecked (22) stay out of the release build.
- **Unchanged:** an editor check never writes `s2_reviewed`/`published` or a reviewer identity; any edit invalidates it; EXAM forms are offered only when every task they use is checked; R08 drafts were not in the round and stay withheld; `#review` stays beta-only.
- **Tests:** domain `release.test.ts`, web `content/release.test.ts`, `e2e/release.spec.ts`; `scripts/release_readiness.py` RG-CONTENT now passes with ≥1 checked item.

## 2026-11-14 — release channel: learners get only S2-published content (docs/29 stage 1, code queue 2) — superseded 2026-12-19

- **Channel:** `VITE_HOSPODAR_CHANNEL=release` at build time makes a release build; anything else is the beta build used today (`packages/domain/src/release.ts` `releaseChannelOf`, `releasePool`; `apps/web/src/content/release.ts`).
- **Pools:** every learner pool goes through `learnerPool` in its content module: cloze, the five practice banks, dialogues (partner moves join only when that file is published), reading, writing clinic, listening lessons and the human story, picture missions, delayed grammar transfer, delayed skill checks (no checks at all if too few are published), LibriVox excerpts, the diagnostic (only when its reading block, first writing and first speaking task are published) and EXAM forms (only when every task they use is published). R08 stays published-only in every build. In a release build the R06 ranker no longer accepts labelled drafts.
- **App:** a learner view whose pool is empty shows «Ще не перевірено» (`screens/NotReviewedYet.tsx`) instead of the screen; Home says how many published tasks the build carries; `TrustNote` drops the draft prefix but keeps notes such as "no automatic grading"; `#review` and its footer link do not exist; draft video question seeds are hidden.
- **Beta:** unchanged content, every unpublished task labelled; the dialogue and listening labels now read the review card instead of legacy fields.
- **Publishing:** `scripts/publish_reviewed.py` moves `s2_reviewed` → `published` and approves the item's own pending markers; review-status markers are excluded from the content hash in both languages (`REVIEW_MARKER_KEYS`), so the card still certifies the reviewed content. Items with `script_only`/`NOT_VALID` markers (text-only dialogues, script-only listening) cannot be published until recorded or editorially changed and reviewed again.
- **Not done:** the release bundle still contains draft JSON (runtime filter); Ukrainian guidance texts (repair cues, place deeds, can-do lines) are editorial UI copy, not per-item reviewed content.

## 2026-11-14 — EXAM-11: the starting diagnostic no longer shows EXAM prompts

- **Problem:** the LEARN starting diagnostic showed the baseline file's writing and speaking tasks `d-w1`/`d-s1`, which EXAM mini rehearsal A uses (and `d-w2`/`d-s2` belong to rehearsal B), so a learner met the exam prompt before the exam.
- **Fix:** `apps/web/src/content/diagnostic.ts` keeps the baseline's reading block and takes the writing and speaking tasks from the theme files (`DIAGNOSTIC_PRODUCTION_IDS`: a formal message about language courses, a call to move an appointment) — neither is used by an EXAM blueprint or by the withheld delayed checks (`content/diagnostic.test.ts`, which fails on the old diagnostic). The draft fingerprint covers the whole diagnostic, so an unfinished draft from before is reported incompatible and offered for explicit discard; saved diagnostic records keep their old task ids.
- **Legacy app (18.11.2026):** `app/diagnostic-tasks.mjs` (`learnDiagnosticBaseline`) gives `app/app.mjs` the same theme tasks. It fetches the two theme files, fails closed when a task is missing, and `app/tests/diagnostic-tasks.test.mjs` checks the ids match `apps/web`. The legacy LEARN diagnostic no longer shows `d-w1`/`d-s1`. The legacy EXAM rehearsal (`app/exam.mjs`) still uses them, as it should.

## 2026-11-14 — interlocutor change in speech acts (pragmatic-speech-acts)

- **Flow:** after a saved «Реакція в ситуації» card, «Різні співрозмовники (за бажанням)»: the card's own situation for a friend, a neighbour the learner barely knows, and an official or employer, in turn. Each step: a Ukrainian cue for that listener, the learner's own Finnish reply, then a separate appropriateness self-check (three register questions, not content); saved ungraded through commit + verified readback before the next listener; stoppable. At the end the learner's own replies are shown side by side to notice what changed.
- **No invented rule:** the screen says many people in Finland use «sinä» with officials too; cues are an editorial draft pending S2 review. No model answer, no key, no score; the self-check is stored as a count (`<card>-register-<listener>`).
- **Code:** `packages/domain/src/pragmatics.ts` (`INTERLOCUTOR_LADDER`, `interlocutorEvidence`; `test/pragmatics.test.ts`), `screens/InterlocutorShift.tsx`, `PracticeScreen`, `e2e/practice.spec.ts`.
- **On dialogues (16.11.2026):** after every finished dialogue the same ladder takes the learner's role-play situation (`roleplay_transfer_fi`). It sits below the graduated steps and runs the same flow: three listeners, separate self-checks, replies side by side, each saved ungraded as speaking with the task id `<dialogue>-register-<listener>`. `hasInterlocutorLadder` accepts reaction cards and dialogues.
- **Not done:** the ladder on dialogues; human feedback on appropriateness.

## 2026-11-14 — graduated steps in the writing clinic and dialogues

- **Flow:** the optional «Ускладнити (за бажанням)» that followed practice cards now also follows a saved writing-clinic task (the same message: a concrete detail → linked ideas with conjunctions → a clear next step for the reader) and a saved dialogue (the own role-play: a reason → a question to the partner → a proposed next step). Constraints accumulate; each step is the learner's own Finnish, saved ungraded with a yes/partly/not-yet self-check (`<item>-step-<constraint>`); stoppable; no model or key appears.
- **Code:** `packages/domain/src/graduated.ts` (`StepUpTarget`, sequences `clinic` and `dialogue`; `test/graduated.test.ts`), `screens/StepUp.tsx` (extracted from `PracticeScreen`), `WritingClinicScreen`, `DialogueScreen`, `e2e/writing-clinic.spec.ts`, `e2e/dialogue.spec.ts`.
- **Not done:** constraints adapted to the learner's own performance; human assessment of the harder versions.

## 2026-11-15 — private real-life deed marks (real-world-interaction)

- **Flow:** under «Справа в реальному житті» on each place, «Я зробив(ла) це в житті» records a private mark (the local date); «Зняти позначку» removes it. Nothing is marked by default (MOT-03: opt-in with revoke).
- **Private and never graded:** stored in `localStorage` key `hospodar-yki:web:deeds:v1`, separate from learner progress (`LearnerState` is unchanged, so export/restore and the legacy-parity reader are untouched); never exported, counted, scored or turned into a door, key, streak or level. Erasing LEARN data on «Мої дані» also erases the marks (the option is enabled by marks alone); the data screen says marks are not in the backup.
- **Two tabs:** every change is applied to what is stored at that moment (`updateDeeds`), and open place screens refresh on the `storage` event, so a second tab never overwrites another tab's mark and an erase is never resurrected.
- **Code:** `packages/domain/src/deeds.ts` (`parseDeedLog`, `markDeed`, `unmarkDeed`; `test/deeds.test.ts`), `storage/deeds.ts` (readback-verified write, verified clear, `updateDeeds`, `onDeedsChanged`), `PlaceScreen` (`DeedMark`), `DataScreen`, `e2e/places.spec.ts`.
- **Reflection (16.11.2026):** after a mark, an optional private note can record how it went («Вдалося», «Частково», «Було важко») and what to say or do differently next time. The note holds at most 300 characters, in any language.
  - It is stored as `notes` in the same key and comes back at the top of that place on the next visit. When the deed did not go well, the place points to practising the situation first (self-regulated learning: plan → do → reflect → plan).
  - It can be changed, deleted, or removed together with the mark. The reader drops a note without its mark.
  - It is never scored, counted or exported. Code: `setDeedNote`, `clearDeedNote`, `deedNote`; `PlaceScreen` shares one deed state for the reminder and `DeedMark`.
- **Not done:** any measure of transfer to real communication; no human feedback on the note.


## 2026-11-15 — own memory cue on a problem phrase (keyword-mnemonic-retrieval)

- **Flow:** after a phrase or rektio card is judged «Частково» or «Інакше» (so it enters the 1/3/7/14/30 schedule), «Своя зачіпка для пам'яті (за бажанням)» lets the learner write a sound-alike word, an image or a situation, in any language. A phrase judged «Те саме» on first sight gets no field: the method's limitation says not to make a mnemonic for every word. On the next review the cue stays hidden. «Показати мою зачіпку (за бажанням)» shows it before answering, and the text the learner has already typed is kept. After the phrase is shown again the cue can be edited or cleared. Then comes the existing new-sentence transfer.
- **Honest evidence:** the cue is the learner's own note. It is never a key, never scored, and never changes the schedule. A first answer given after opening the cue is saved as `[own first answer, after opening own memory cue; …]`, still ungraded and self-compared.
- **Safe schema change:** `Card.ownCue?: string`. The field is optional, normalised (one line, 1–200 characters, no surrounding spaces) and has no version bump.
  - `readState` keeps a valid cue and drops a malformed one; the card and its schedule are always kept.
  - `updateCard` carries the cue through every review.
  - States and exports from before the change read and restore unchanged.
  - Export → restore is lossless.
  - `inspectWebLearnBackup` admits `ownCue` as the only extra card field, and only in normalised form. Anything else fails closed (`UNSAFE_LEARN_DATA`).
  - The legacy `app/core.mjs` never writes the field and its reader drops it; the parity divergence is pinned in `test/own-cue.test.ts`.
  - The V1 legacy import stays strict: legacy data has no cue.
  - Erasing LEARN data erases the cues with the cards.
- **Code:** `packages/domain/src/learner.ts` (`OWN_CUE_MAX_CHARS`, `isOwnCue`, `normaliseOwnCue`, `withOwnCue`), `practice.ts` (`SHOW_CUE`, `SET_CUE`, `completePractice`), `dataRestore.ts`, `test/own-cue.test.ts`, `screens/PracticeScreen.tsx`, `e2e/practice.spec.ts`, `e2e/restore.spec.ts`.
- **Not done:**
  - cues for grammar-mission cards or for words met in reading;
  - guidance on cue quality;
  - fading: opening the cue does not change scheduling;
  - the 14-day recall/use study (the evidence is one EFL experiment).

## 2026-11-15 — «План заняття» on 10, 20 or 30 minutes (docs/29 stage 3; DEC-01)

- **Flow:** under the next-step card on Home, «Або склади план заняття: 10 / 20 / 30 хв». Choosing a length replaces the card with the plan, so Home still has one main action (UIO-01). Each block shows:
  - what to do and roughly how long it takes («≈ N хв»);
  - why now;
  - how much is done since the plan was made;
  - a «Почати»/«Продовжити» button that opens the exact task: a due phrase card, a due grammar task, the delayed checks, «Майстерня», or a specific reading text, recording, writing task or dialogue.
  - Only the current block's button is primary.
  - The learner may change the length, choose the skill and the place (topic) for new tasks, skip any block, or close the plan.
- **Order (pure, deterministic — `packages/domain/src/sessionPlan.ts`):**
  1. Повторення: due delayed 7/14/30 checks → phrases not recalled → scheduled grammar, at most 10 minutes. The rest is shown as «іншим разом, надолужувати не треба», never as a catch-up quota (MOT-04).
  2. Слабке місце: the «Майстерня» set of a family with repeated first-answer errors; a re-test comes first.
  3. Нова справа: never-tried LEARN tasks ranked by the parity-tested R06 ranker over the four YKI skills. Equal scores follow the «Сьогодні» skill order. Several new tasks go to different skills unless the learner chose one.
  - From 20 minutes on, 10 minutes are kept for something new.
  - No task longer than the time left is offered (R6-04). A choice that cannot fit is said honestly («не вміщується в час, що лишився»).
  - Minutes are editorial estimates (reading/listening 8, dialogue 10, writing 15), not measurements.
- **Honest signals:**
  - Reasons cite only saved evidence or the learner's own choice: never practised / least practised (saved answers, i.e. exposure), due today, re-test due, chosen skill/place.
  - No level, score, readiness, streak, timer or notification.
  - Writing and speaking stay ungraded.
  - A block counts as done only from evidence saved after the plan was made, and only from the task's final evidence (reading `-transfer`, writing-clinic `-transfer`, dialogue `-roleplay`, listening questions written at the end). A writing draft saved before the model and rewrite marks the task as tried, never as done.
- **Storage:** none. The plan lives in App memory for the page visit (MOT-11); a reload forgets it; erasing or importing LEARN data closes it. Candidates come only from LEARN pools that already exclude EXAM items and, in a release build, unpublished items.
- **Code:** `packages/domain/src/sessionPlan.ts` (`planSession`, `blockProgress`, `skillExposure`; `test/session-plan.test.ts`), `apps/web/src/content/session.ts` (+ `session.test.ts`), `screens/SessionPlanPanel.tsx`, `HomeScreen`, `App`, `e2e/session-plan.spec.ts`.
- **Not done:**
  - the R08-MOT if-then plan with a personal cue;
  - opt-in reminders (none exist);
  - skill prerequisite chains;
  - any measured effect of plans on delayed Finnish outcomes.

## 2026-11-15 — form language «Господарська книга»: no generated-UI sameness (DESIGN-11, DESIGN-02)

- **What changed (apps/web only; the legacy `app/` keeps its earlier look):** the stylesheet's form language, two bundled typefaces, and nothing else. No screen structure, copy, colour token, answer policy or storage changed.
- **Removed, because they are the stock forms of generated interfaces:**
  - grids of identical rounded cards;
  - an accent stripe down the left edge of a box (15 uses);
  - pill badges;
  - small uppercase tracked labels;
  - the system font as the only voice;
  - the guide's speech bubble.
- **Instead (rules in [brand identity §9](../brand/identity-v03-screen-system.md#9-мова-форми-v04--господарська-книга-15112026)):**
  - Sheets are square and hang from rules. Lists are ruled register rows with a chevron: places, skills, exercises, a place's tasks, text lists.
  - Skill or state colour sits on the rule above a block and on the icon.
  - One signature per screen: the H-mark's bottom-right cut with the gold step along it. It sits on the next-step / plan sheet on Home and on the task sheet elsewhere. The exam, calm mode and the reviewer's nested sheet have no gold; forced colours get a real border and no cut.
  - Two voices: Ukrainian in Arsenal, Finnish always in Finlandica (`[lang="fi"]`), so the target language is visible at a glance.
- **Fonts:**
  - `apps/web/src/fonts.css` declares six woff2 files (about 92 KB) from `@fontsource/arsenal` and `@fontsource-variable/finlandica` (SIL OFL 1.1, see [LICENSING](../LICENSING.md)).
  - Vite emits them into the build; the offline shell already precaches `woff2`; CSP stays `font-src 'self'`.
  - `font-display: swap`, with the system font as fallback.
- **Guards:**
  - `apps/web/src/design-language.test.ts` (static): stripes, radius, uppercase, shadows, gradients, where the cut may be, fonts from the package only.
  - `apps/web/e2e/design.spec.ts` «DESIGN-11 authored form language…» (rendered Home, a task and the exam): both faces really loaded, no rounded element or left stripe, exactly one cut per screen, no request to another origin.
  - Two existing tests now read the skill colour from the rule above the block (`border-top-color`) instead of the removed left stripe.
- **Not done / not claimed:**
  - no review by a human designer;
  - no recognisability study (DESIGN-06/15);
  - no screen-reader or real-device check of the new faces;
  - the nine places still share one door glyph;
  - illustrations in one human-made style (DESIGN-07) are still to come.

**Update 2026-11-16 — the form language checked against learning research ([research/design №20](../research/design/20-form-language-typography-evidence-2026-11.md)).** The owner asked that the design follow the evidence on learning, not only look authored. Eight claims were checked with their counter-evidence; five changes followed:

- **No decoration on a task sheet (COG-07, ATT-01, COLOR-20).** The gold step added to every task sheet in the first version was a seductive detail. It is removed: gold now appears only on Home; a task sheet keeps the quiet cut with no colour.
- **One apparent size.** `font-size-adjust: 0.53` scales every face to the same x-height (measured: Arsenal 0.50, Finlandica 0.50, Arial 0.53), so Arsenal is no longer about 9 % smaller than the fallback and a font swap does not move the layout. Body text is 17 px in `rem`.
- **Readable measure.** Long Finnish text is limited to 31em (about 65–70 characters) at regular weight.
- **Rows look clickable.** Every row that opens a place, skill, exercise or task carries the same chevron.
- **The learner's own font.** «Шрифт» in the footer switches both languages to the device font (`appearance.ts`, `localStorage` key `hospodar-yki:web:font`, presentation only).

Kept after checking: Finlandica for Finnish, because it tells I, l and 1 apart ("Illalla", "Ilta"), which the system font of the test environment does not. Rejected: hard-to-read fonts as a memory aid. Not claimed: that any of this improves learning — no user study was run. Guards: three new static tests and two E2E tests in `design-language.test.ts` and `e2e/design.spec.ts`.

## 2026-11-16 — «Перший запуск»: two modes, an optional real-life goal, an optional diagnostic (docs/29 stage 3, code queue 8; MOT-02, MOT-11)

- **When:** only for a learner with nothing saved on the device: no attempts, diagnostics or retention checks, and no goal record. A learner who already has data never sees it, even if the goal record is lost (`shouldWelcome` in `packages/domain/src/goals.ts`). The welcome takes the place of the next-step card, so Home still has one main action (UIO-01), and focus moves to its heading.
- **What it says:**
  - what the app is: no account, everything stays on this device;
  - the two modes in plain words: LEARN (own answer first, then help, self-repair, a new situation; review after 1/3/7/14/30 days) and the YKI rehearsal (no hints, results only at the end, «Це не офіційний YKI»; the 2027 digital rules are not confirmed).
- **What it asks:** «Що тобі треба робити фінською?». Optional, several allowed: the nine life places or «Скласти іспит YKI». It never asks for a level, age or country, and it never shows a level. Two buttons:
  - «Почати з короткого знайомства» opens the existing starting diagnostic;
  - «Без знайомства — одразу до справ» goes straight to Home.
- **Storage:**
  - Nothing is stored until a button is pressed.
  - Then `localStorage` gets `hospodar-yki:web:goals:v1` = `{version:1, goals, seen}`, with readback; a refused write is reported and the welcome shows again next time.
  - A damaged record reads as no record. Unknown goals are dropped and the order is fixed.
  - Other tabs follow via the `storage` event.
  - The record is not part of the export: like the deed marks, it is a preference, not learning evidence.
  - «Мої дані» → erase LEARN clears it with the progress (verified), so the device is new again.
- **Effect:** «Моя мета» on Home shows the goals, with «Змінити мету» (save or cancel). Place rows say «твоя мета». In «План заняття» the goal places are preferred among new tasks with equal skill balance (+2 preference in the R06 ranker), with the visible reason «це місце — твоя мета». A place the learner chooses explicitly wins over goals. Skill balance and «review first» are unchanged. The YKI goal changes no ranking, so it opens no EXAM item in LEARN.
- **Code:** `packages/domain/src/goals.ts` (+ `test/goals.test.ts`), `sessionPlan.ts` (`goals`, `GOAL_PLACE`), `apps/web/src/storage/goals.ts`, `screens/Welcome.tsx` (`Welcome`, `MyGoals`), `HomeScreen`, `SessionPlanPanel`, `DataScreen`, `App`.
- **E2E:**
  - `e2e/first-run.spec.ts` covers the new learner.
  - All other specs start from `e2e/state/returning-learner.json`, an empty goal record set as the global Playwright `storageState`, so they open Home as before.
  - `data.spec` now expects the welcome after a LEARN erase.
- **Not done:**
  - the R08-MOT if-then plan with a personal cue («коли …, я …»);
  - a weekly time goal;
  - opt-in reminders;
  - any measured effect of a goal on practice or delayed Finnish outcomes (MOT-STUDY not run).


## 2026-11-16 — one set of media rules on every screen with audio or video (docs/29 stage 3; R7-05, R7-03, AUD-03, UIO-10)

- **Rules (pure, `packages/domain/src/mediaRules.ts`):**
  1. The learner starts the sound: nothing autoplays; a task loads nothing ahead.
  2. Own answer first: text appears after the answer, or on request as help.
  3. Help makes the attempt ungraded: in a LEARN task, text or a slower speed before answering is allowed for accessibility; the answers are then saved as supported, never as a failure or independent evidence.
- **Contexts (`mediaRules(context)`, `rateVerdict(context, rate, supportRecorded)`):**
  - `learn-task`: before the answer is saved.
  - `learn-after`: review, mediation, after the answers.
  - `exam`: no help at all; the speed is locked at 1× because a speed aid is not an OPH-verified 2027 feature. Replay stays unlimited and labelled practice.
  - `own-recording`, `library`: rule 1 only.
- **One task player (`apps/web/src/ui/TaskAudio.tsx`)** is used by the listening mission, the delayed listening check and the EXAM rehearsal:
  - `preload="none"`, no autoplay;
  - the browser's own speed menu is hidden (`controlsList="nodownload noplaybackrate"`);
  - a speed changed by any other route (browser, shortcut, extension) is checked on `ratechange`. In a LEARN task a slower speed is put back to 1× and handed to the screen, which records the help durably first and only then plays at 0.75×. In the EXAM any change goes back to 1×.
  - Before this, a slower speed chosen in Chrome's own player menu was not recorded as help.
  - Also fixed: after the answers (review), «0,75×» used to fail with «Цей крок зараз недоступний», because it tried to record help that is no longer possible. It now just plays slower and is no longer labelled «(підтримка)».
- **Delayed listening check (`skillRetention.ts`):**
  - The same 1× / 0.75× choice as the mission. Slower is recorded as `support: ["slow"]` and the diagnostics say `[supported: slower]`; text keeps its earlier label `[supported: text shown]`; both give `text shown + slower`. All of these are ungraded.
  - Fixed while doing this: any support used to switch on the text and allow answering without listening. Now only the text does that; a slower speed still has to be listened to.
  - The session object is never stored, so no migration is needed.
- **Guards:**
  - `apps/web/src/media-rules.test.ts` (static) registers every `<audio>`, `<video>` and `<TaskAudio>` in the source with its context and its E2E test. A new media element fails until it is registered. It also forbids `autoplay` and any `.play()` outside a handler of the learner's own button (a dictogloss or echo segment, a counted exam play, «Послухати, де це сказано» in the review, «Спробувати ще раз» after a failed load). Mutation-checked: autoplay, a raw `<audio>` in a task, or a visible speed menu each fail it.
  - `e2e/media-rules.spec.ts` checks every surface rendered: the listening mission (before and after the answers), the delayed check, dictogloss, the EXAM listening item and the media library.
  - `packages/domain/test/media-rules.test.ts` covers the pure rules and the delayed check.
- **Not done:**
  - UIO-02 (pause at a semantic boundary before a question): it needs human-verified segment boundaries;
  - verified OPH 2027 replay/pause/seek rules for the EXAM;
  - screen-reader and real-device checks of the players.

## 2026-11-16 — UIO-06: one picture of a place for the inner location cases (docs/29 stage 3 exit: UIO rules under test)

- **What:** in the LEARN cloze mission's feedback, after the first attempt, a closed «Схема: де? звідки? куди?».
  - Opened on request, it shows a square house and the task's own relation: a dot inside (`missä?`, -ssa/-ssä), an arrow out (`mistä?`, -sta/-stä) or an arrow in (`mihin?`, -Vn/-hVn/-seen).
  - The learner may pick another relation to compare.
  - An equivalent static table with all three relations and the task's own form sits beside the picture.
- **When:** only for a task whose tag is inessive, elative or illative and whose editor wrote a spatial meaning (`semantic_relation_uk`). Today that is three items (kirjastoon, kaupasta, koulussa). "bussilla" (adessive of means) and an elative without a place meaning get no picture, so the picture never teaches a wrong meaning. Never while answering, in repair or in the new-situation step (R7-06); never in EXAM.
- **Rules kept:**
  - no motion at all;
  - keyboard buttons with `aria-pressed`;
  - the SVG has a text description that changes with the choice;
  - colours from tokens, square shapes, no gold on the task sheet;
  - the only Finnish shown is the task's own key, plus question words and endings (grammar metadata, not new answer keys).
- **Code:** `packages/domain/src/locationCases.ts` (+ `test/location-cases.test.ts`), `apps/web/src/ui/LocationScheme.tsx`, `MissionScreen` feedback, `e2e/location-scheme.spec.ts`.
- **Not done:**
  - outer cases (-lla/-lta/-lle);
  - pictures for other grammar families;
  - UX-I03, the controlled comparison of picture vs static explanation (not run).

## 2026-11-16 — the exam runs by rules from its profile, each with its status on screen; focused mode (docs/29 stage 4, queue 9 part 1)

- **Rules as data (`packages/domain/src/examRules.ts`):** for each of the 18 critical parameters, `resolveExamRules(profile)` returns:
  - **verified:** the pinned profile has a verified record (source, date, reviewer, scope) with a value of the right type. That value is used and shown with its date.
  - **practice:** otherwise. `PRACTICE_RULES` says what the simulator does today, labelled practice. An unknown rule is never guessed.
  - **applied:** `ENGINE_APPLIES` lists the parameters whose verified value the engine reproduces today: going back, spellcheck, paste, counter and the speaking windows. A verified value for any other parameter is shown as «спостережено…, симулятор ще не відтворює — діє тренувальне», never as reproduced.
- **Profile check:** `validateExamProfile` now refuses a verified value of the wrong type (`INVALID_VALUE`, e.g. "maybe" for a yes/no rule). `PARAMETER_TYPES` lives in `examProfile.ts`.
- **Engine (`ExamScreen`):**
  - «Edellinen» appears only if going back is allowed.
  - The writing editor takes spellcheck, paste blocking and a word/character counter from the rules.
  - The rules panel «Правила цієї спроби: N з 18 підтверджено, M тренувальних» lists every rule with its value and status. It is a closed Ukrainian system notice outside the Finnish exam content.
  - Today all 18 are practice: no OPH demo walkthrough has been recorded (human queue, TZ-EXAM-01).
- **Focused mode (TZ-EXAM-17):** while an attempt is open, App shows the brand as plain text («Зосереджений режим репетиції») and hides the calm toggle, theme, font, guide and reviewer links. The footer keeps the "not official YKI" line. The way out is the exam's own «Keskeytä ja jatka myöhemmin», enabled only when everything is saved; the attempt resumes as interrupted (EXAM-10). Results end the focus.
- **Tests:**
  - `packages/domain/test/exam-rules.test.ts`: today's profiles, a verified and applied rule, a verified but not applied rule, a wrong type, practice/live never claiming;
  - `e2e/exam-rules.spec.ts`: rules list, editor rules, focused mode with leave and resume;
  - `design.spec` DESIGN-12 now leaves the attempt via «Keskeytä».
- **Not done:**
  - per-subtest timers and on-expiry from the profile;
  - number of listening plays and pause/seek from the profile;
  - the review screen and section locks;
  - recording start and re-record rules;
  - the values themselves, which need the OPH demo walkthrough by a person.

**Update 2026-11-16 — part 2: listening plays, pause/seek and a review screen from the profile or the learner's practice choice.**

- **Practice choices:** the PRACTICE profile is the learner's own settings (docs/21). Before starting, «Тренувальні правила» lets the learner choose:
  - how many times a recording may be played: no limit, 2 or 1;
  - whether going back is allowed;
  - whether a review screen of all answers comes before finishing.
  - They are stored in the session (`practiceChoices`) and listed in the rules panel as «тренувальне правило, яке ти обрав(ла) перед стартом». A verified profile value always wins over a choice.
- **Listening plays:** `recordPlay` counts plays per recording (`session.plays`) and refuses one when they are used up. The machine's `AUDIO_PLAYED` persists the count before anything else changes, so a reload never gives a play back. A damaged count reads as used up (99).
- **Counted player:** with limited plays or pause/seek off, the exam uses its own player with no seek bar: «Kuuntele äänite (jäljellä N)», plus «Tauko/Jatka» if pausing is allowed. The play is counted first. The static media test now allows `.play()` only in that button handler and in dictogloss.
- **Review screen:** with a review screen, «Lopeta koe» first lists every task as vastattu/vastaamatta. Jumping to a task works only when going back is allowed.
- **Rules now applied:** `ENGINE_APPLIES` adds `listening.plays_allowed`, `listening.pause_seek` and `navigation.review_screen`.
- **Old sessions:** sessions without the new fields load unchanged (legacy parity kept).
- **Not done:**
  - per-subtest timers and on-expiry;
  - section locks;
  - recording start and re-record rules;
  - human multi-speaker audio.

## 2026-11-16 — saved synthetic recordings become LEARN listening (CURATED-09, code queue 10 part 1)

- **What:** `learning/exercises/b1/audio-training/index.json` (23 lessons, 37 Piper TTS files that no screen used) feeds `trainingLessons` in `apps/web/src/content/listening.ts`. These lessons are now part of `allListeningLessons`, the listening list and the places:
  - the nine theme dialogues and nine theme notices sit in their place (topic by theme number);
  - the inference texts 004 and 005 appear in the listening list with no place.
- **Rules kept:** the same mission and media rules as every lesson:
  - audio first; transcript only after the answers;
  - labelled synthetic, one voice; S2-pending draft label in beta; release builds keep only published items.
- **Question mapping:** true/false questions become «Oikein/Väärin» choices. Open questions are left out, because the mission is choice-only.
- **Other tempos:** the notice's slower recording (0.87×) and the inference text's faster recording (1.12×) are offered only after the answers, as «Повільніший/Швидший запис» in review. During the task, slower is still recorded help (media rules).
- **Held out:** the inference texts 001–003 are the delayed reading checks (`heldOutReadingIds`, now one shared domain function used by `buildSkillRetentionBank`). Their recordings never become LEARN listening and are registered as `HELD_OUT`. The reviewer workspace bank «Аудіювання: короткі записи…» lists only what learners can see.
- **Effects:**
  - the YKI map's listening gaps are closed (9 gaps → 4, all writing; 27 → 32 cells with material);
  - «Житло» gets a full «Ціла справа»;
  - the delayed listening check has more unseen lessons.
  - Places, reviewer and map tests were updated to these numbers deliberately.
- **Tests:** `apps/web/src/content/listening.test.ts`, the E2E «saved theme recording (CURATED-09)…» in `e2e/listening.spec.ts`, updated `places.test.ts` / `yki-map.spec.ts`; `scripts/validate_material_usage.py` (register: 26 entries).
- **Not done:**
  - open questions of the inference texts as a listening task;
  - several voices: still one synthetic speaker, not a substitute for licensed multi-talker audio (R05).

**Update 2026-11-16 — part 2: corpus sentences as «Форма слова в реченні» practice cards.**

- **Source:** `learning/exercises/b1/grammar/ftb-frequency-cloze-v1.json`, 120 sentences from UD Finnish FTB (CC BY 4.0) with one word form removed, loaded by no screen. They are now the practice kind `form` (`formCard` in `packages/domain/src/practice.ts`).
- **The card:** the sentence with a gap and the lemma in brackets. After the own attempt it shows:
  - the corpus form and the whole sentence;
  - the note that another natural form may be right;
  - the source line: «UD Finnish FTB … CC BY 4.0 · адаптовано: одне слово замінено пропуском».
- **Not scored:** the corpus keeps one form, so the first answer is self-compared, never scored (the data set's own limits: alternative forms exist; S2 curation before release, and release builds keep only published items). A card whose form would already be visible in the prompt is filtered by the leak guard.
- **Elsewhere:** the reviewer workspace has the bank «Форма слова в реченні», 22 banks in all.
- **Tests:** `practice.test.ts` (source named, no score, Finnish grammar terms as group names) and the E2E «corpus form card (CURATED-09)…».
- **Not done:** S2 curation of literary or archaic sentences; not spaced like chunk/rektio cards.

**Update 2026-11-16 — part 3: tense and clock lessons as «Час дієслова й годинник» practice cards.**

- **Source:** `learning/exercises/grammar/tenses/lessons.json` (4 tense explanations, 8 choices and 1 open item) and `time-and-clock/lessons.json` (4 examples, 3 choices). No screen loaded them.
- **The cards:** they are now the practice kind `time` (`tenseCard`, `clockCard`). The learner chooses first; that choice is scored like any keyed choice, as reading. Then comes the explanation:
  - for tenses: the tense's form and examples;
  - for clock items: the matching example.
- **Pictures:** a card may carry an `illustrationId`. `PracticeScreen` shows that picture from the illustration library with its credit, only in the reveal, because it shows the answer:
  - the tense timeline for tenses;
  - the clock face whose time is the answer for clock items. No picture is invented for 9.45.
- **Open item:** the open pluperfect item becomes the new-situation prompt of the pluperfect cards. The own sentence stays ungraded.
- **Elsewhere:** reviewer banks «Часи дієслова» and «Годинник і час» (24 banks). Release builds keep only published items.
- **Tests:** `practice.test.ts` (counts, scored choice, ungraded rest, picture only after the attempt) and the E2E «clock card (CURATED-09)…».

**Video questions and writing criteria (CURATED-09 part 4, 16.11.2026):**
- `content/media.ts` loads `learning/exercises/video/exercises.json`. In the media library each open video, playable or link-only, shows its questions in Finnish (gist, detail, opinion), with the Ukrainian wording in a `<details>` on request. There is no answer key, and the note under a playable video is the learner's own Finnish answers, ungraded. Reviewer bank «Питання до відео» (25 banks).
- `content/writingClinic.ts` loads `feedback-rubrics.json` for the criteria **labels only**. The rewrite step of the writing clinic shows them as a wider self-check «не бал і не шкала YKI». The internal weights are heuristic, not OPH, and never shown. The file holds no Finnish, so it is in `NO_FINNISH_FILES`, not a reviewer bank.
- **Tests:** E2E «video questions (CURATED-09)…» and «writing criteria (CURATED-09)…».

**Masterclasses (CURATED-09 part 5, 16.11.2026):**
- `packages/domain/src/masterclass.ts`: `toMasterclass` (refuses a lesson without two keyed questions, a repair, a response and a transfer, or whose text already prints the better version or the model), the phase machine check → checked → repair → repaired → respond → model → transfer → done, `masterclassView` (keys after both answers, better version after the own repair, model after the own answer, no text or model in the transfer) and `masterclassEvidence`. Only the two keyed questions are scored, as **reading**: the listening masterclasses show a teaching text, not a transcript, so they never count as listening. Repair, response and transfer are ungraded; the comparison list is the file's feedback dimensions as Ukrainian labels, never weights.
- `apps/web`: `content/masterclasses.ts` (release builds keep only S2-published lessons), `MasterclassScreen` (Home → «Майстер-класи»; verified save of the finished lesson only). A listening masterclass offers its recording's own listening lesson first. Reviewer bank «Майстер-класи» (26 banks).
- **Tests:** `packages/domain/test/masterclass.test.ts`, E2E `e2e/masterclass.spec.ts`.

**Where to learn next (CURATED-09 part 6, 16.11.2026):**
- `admitCatalogLink` in `packages/domain/src/media.ts`: https only, no credentials or port, host on `CATALOG_LINK_HOSTS` (Yle, Yle Areena, Kielibuusti, Finna, Suomi-koulut, OPH, aoe.fi), never official YKI material. Competitor platforms are not on the list, so the comparison-only entries of `independent-sources.json` never reach learners.
- `content/learnMore.ts` builds three groups from `sources/publishers/publisher-series-catalog.json`, `publisher-episode-catalog.json` and `independent-sources.json` (Ukrainian `why_uk` in each catalog). The media library tab «Зовнішні джерела» shows them as ruled link rows above the YouTube cards. Nothing is downloaded, copied or embedded; draft Finnish prompts appear only in beta builds. `independent-sources.json` holds no authored Finnish, so it is in `NO_FINNISH_FILES`.
- **Tests:** `media.test.ts` «where to learn next…», E2E «where to learn next (CURATED-09)…».

**Missions with an external source (CURATED-09 part 7, 16.11.2026):**
- `packages/domain/src/externalMission.ts`: `toExternalMission` reads the three mission catalogs in `sources/`. A mission is refused if it is official YKI, not marked usable, missing a task field, or its link fails `admitCatalogLink`. Audio and video kinds are listening; slides, PDFs and written dialogues are reading.
- Phases: open → reflect → transfer → done, or `not_found` with nothing saved. Where the publisher's teacher page shows the answers, only the audio index is linked before the learner's own answer; the teacher page comes after it.
- Evidence: two ungraded records. The app never hears the recording the learner chose, so nothing is scored.
- `apps/web`: `content/externalMissions.ts` (release: published only) and `ExternalMissionScreen` (Home → «Місії із зовнішніми джерелами»).
- **S2 review:** the three mission catalogs are `REVIEWABLE_SOURCE_CATALOGS` in `scripts/validate_content_publication.py`, mirrored in `reviewBanks.ts` and kept in sync by a unittest. The publication gate, `apply_review_decisions.py` and `publish_reviewed.py` treat them like content files; any other `sources/` file is refused. The reviewer workspace has three banks for them, «Місії: …» (29 banks). A release build shows a mission only after it is published.
- **Tests:** `packages/domain/test/external-mission.test.ts`, E2E `e2e/external-missions.spec.ts`.

**Package for a human rater (TZ-EXAM-16, 19.11.2026):**
- `packages/domain/src/raterPackage.ts` builds the package from a finished rehearsal's writing and typed speaking answers and their prompts.
- It adds `OPH_CRITERIA`: the dimension names from the official OPH speaking and writing PDFs as documented in research №31, with links, and the note that rating is holistic.
- It adds `RATER_LEVEL_CHOICES` for the rater to tick; the app never fills a rating.
- `raterPackageHtml` makes a self-contained, printable HTML file with every learner text escaped. Voice recordings stay on the device and are only mentioned.
- `RaterPackageButton` on the results screen appears only when there is something to rate. The file is created locally and sent nowhere.
- Tests: `rater-package.test.ts`, E2E «rater package…».

**Exam form coverage (TZ-EXAM-15/06, 19.11.2026):**
- `packages/domain/src/examCoverage.ts`: `formCoverage` derives task families from the form's own item and question ids through the E03 family mapping (`research/yki/e03-construct-task-coverage-audit-2026-10.json`). Topics (T01–T09) and functions (F01–F06) from `yki-official-patterns-v2.json` count only when the form declares them.
- `admitExamForm` refuses a form that claims «full» while anything is missing.
- `ExamCoverage` on the rehearsal set-up screen (never in the attempt) shows what the chosen set covers: today 6 of 13 task types, «тренувальна міні-форма, не повний іспит»; topics and functions are not yet tagged.
- Structural only: says nothing about S2 quality or 2027 fidelity.
- Tests: `exam-coverage.test.ts`, E2E «exam coverage…».

**Audio notes in delayed listening checks (strategic-audio-notes, 18.11.2026):** `ui/AudioNotes.tsx` (`AudioNotesBox`, `AudioNotesBack`) is now shared by the LEARN listening lesson and the delayed listening check (`SkillChecks`).
- The same rules apply in both: own when/where/what notes, which are own processing rather than support, so answers stay scored.
- The notes come back next to the keys after saving and live in session state only.
- They are still not offered in the EXAM rehearsal.
- Test: E2E «strategic audio notes in the delayed listening check…».

**Model-answer exposure (MOCK-VID-08, 18.11.2026):**
- `packages/domain/src/videoExposure.ts`: `markModelAnswersSeen` (the first day stays), `unmarkModelAnswersSeen`, `videoCheckStatus` (fresh / seen) and a tolerant parser.
- On «Як виглядає іспит», each practice video with a model-answer start offers «Я вже бачив(ла) зразки відповідей». After the mark the video says it is an example now, not a new check, and the mark can be removed.
- It is the learner's own mark: the app cannot observe YouTube.
- Storage: `storage/videoExposure.ts`, key `hospodar-yki:web:video-exposure:v1`, readback-verified. The marks are erased with the exam rehearsal data (the «Мої дані» option names them).
- Tests: `video-exposure.test.ts`, E2E «model-answer exposure…».

**Rektio interleaving (interleaving-grammar, 18.11.2026):**
- `interleaveByGroup` keeps oldest-first order but picks next the oldest card whose case differs from the previous card's.
- `practiceDue` applies it to due rektio cards only; chunks keep their order, because research #27 found forced interleaving of plain word lists unhelpful.
- `nextPracticeCard`: after a rektio card the next new card asks for a different case, falling back to the same case when no other is left.
- Tests: `practice.test.ts`, E2E «rektio interleaving…».

**Pause and resume practice cards (COG-11, 19.11.2026):**
- `packages/domain/src/practice.ts` adds `practiceDraft` and `restorePracticeDraft`.
  - The draft keeps the card session plus the text being typed.
  - `practiceDraft` keeps nothing while planning, after an own plan (it is never stored), or once finished.
  - `restorePracticeDraft` refuses a foreign, damaged or inconsistent record. For example, a later step without a frozen first answer, an option that does not exist, or a phase the card cannot have.
- `apps/web/src/storage/practiceDrafts.ts` stores one record per card (at most 20) in localStorage, with readback.
- `PracticeRun` restores the card at the same step. A reload after the model was shown can no longer give a second «first» answer.
- The list marks the card «незавершена». «Мої дані» lists the drafts, and LEARN erase removes them. They are not exported.
- Tests: `practice-draft.test.ts`, E2E «pause and resume (COG-11)…».
- Masterclasses and external-source missions use the same pattern:
  - `masterclassDraft`/`restoreMasterclassDraft` and `externalDraft`/`restoreExternalDraft`;
  - a shared `storage/draftStore.ts` with three keys.
- Tests: `lesson-drafts.test.ts` and two E2E tests.

**Audio guide for YKI listening preparation (CURATED-09, 19.11.2026):**
- `packages/domain/src/ykiAudioGuide.ts` reads `sources/audio/yki-targeted-sources-2026-10.json` and keeps only link-only publisher pages:
  - from the learning-link hosts plus Sitra, Selkosanomat and Papunet;
  - labelled `not_exam_simulation`;
  - not official samples and not direct file downloads.
- It bands them warm-up / B1 / stretch by their level label.
- `YkiAudioGuide` shows them on the rehearsal set-up screen when listening is chosen, never inside an attempt, with the catalog's listening routine.
- The register entry «TO_CONNECT» was removed.
- Tests: `yki-audio-guide.test.ts`, E2E «audio guide for YKI listening…».

**External-source missions in their places (docs/29 queue 10, 19.11.2026):**
- `apps/web/src/content/externalMissionPlaces.ts` is an editorial map from mission to place (or `null` for a general mission). It is kept in the app so the `sources/` catalogs and their review hashes stay unchanged.
- `places.ts` adds «Місія з джерелом» quests (`view: "external"`). They carry no skill and stay out of the place index: no door, key, YKI map cell or whole-task step.
- `ExternalMissionScreen` opens the mission directly (`initialId`).
- Tests: `externalMissionPlaces.test.ts` (every loaded mission is listed); E2E «external missions in their places…».

**Deadline and finish enforced in storage (E07-G05, 19.11.2026):**
- `createExamRepository(dbName, now)` runs `guardFinal` inside the IndexedDB `commit` and `finish` transactions. For the same attempt:
  - a finished stored attempt is never changed again (`ALREADY_FINISHED`);
  - after the practice deadline, no answer may change (`DEADLINE_PASSED`). The check uses the stored or incoming high-watermark, so moving the clock back does not help.
- **Unsaved answers at the deadline:** an answer typed before the deadline but not yet autosaved still finishes. The exam machine stamps `lastAnswerAt` on every answer write, and `writeAnswer` is refused after the deadline. `writeAnswer` itself is unchanged, for parity with legacy exam-core.
- E07-G03 (exact Unicode readback, already in `verifyCommitted`) is now traced as enforced.
- Tests: `examRepository.test.ts`.

**Keyboard check before the rehearsal (digital-task-literacy, 19.11.2026):**
- `packages/domain/src/keyboardCheck.ts` provides `keyboardCheck(typed)`. After NFC normalisation, a combining ¨ counts as ä.
- **Verdicts:**
  - `ok`;
  - `cyrillic`: the Ukrainian layout is on, so look-alike letters are listed;
  - `umlauts`: ä/ö came out as a/o;
  - `different`: a typo, not the keyboard.
- `ExamKeyboardCheck` appears on the set-up screen when writing or speaking is chosen, with how-to tips per system.
- It advises and never blocks. Nothing is stored, and it never appears inside the attempt.
- Tests: `keyboard-check.test.ts`, E2E «keyboard check…».
- **Limit:** the OPH 2027 editor is unverified.

**Per-part timers in the EXAM rehearsal (TZ-EXAM-07, 19.11.2026):**
- **Where the times come from:** `timing.<part>_minutes` is now applied (`ENGINE_APPLIES`). A verified record wins; otherwise `PracticeChoices.partMinutes` holds the learner's own minutes per part (10–60).
- **Engine** (`packages/domain/src/exam.ts`):
  - `startPartClock`, `partRemainingSeconds`, `isPartTimeUp`, `withPartHighWater`;
  - `expirePart` closes the part and moves to the next open part, starting that part's clock.
  - The clock runs on the wall clock with a high-watermark. `partClock` is persisted, and a damaged clock fails closed.
- **XState machine:**
  - TICK applies `timing.on_expiry`: practice «lock» closes the part and moves on, or goes to the expired state when no part is left; a verified «submit» finishes the attempt.
  - It refuses answers in a closed or timed-out part.
- **Screen:** «Osan aika» in the attempt bar, and a Finnish notice after a part ended.
- Tests: `exam-rules.test.ts`, E2E «part timers (TZ-EXAM-07)…».
- **Limit:** no OPH 2027 part times are verified.

**Section lock in the EXAM rehearsal (TZ-EXAM-08, 19.11.2026):**
- `navigation.section_lock` is a 19th critical parameter (F5). It is `null` in all three profiles, and the practice default is off.
- The learner may switch it on for a practice attempt via `PracticeChoices.sectionLock`. The choice is optional, so older choices stay valid.
- **Engine** (`packages/domain/src/exam.ts`):
  - `navigateTo` closes every part passed when moving forward across a part boundary.
  - A closed part is never entered again (`PartClosedError`). `closedParts` is persisted, and a damaged list fails closed.
  - The XState machine ignores a jump into a closed part.
- **Screen:**
  - «Edellinen» and the review jump are off for a closed part;
  - a Finnish note at the last item of a part says so before moving on.
- A verified value would be applied (`ENGINE_APPLIES`). OPH 2027 behaviour is unknown.
- Tests: `exam-rules.test.ts`, E2E «section lock (TZ-EXAM-08)…».

**Where the answer is said, in listening (evidence-guided-listening, 19.11.2026):**
- `answerPlaces` and `answerPlaceSegments` live in `packages/domain/src/listening.ts`.
- **What the learner sees:** only in the review with the text, after the answers.
  - The transcript marks each question's verbatim evidence, used only when it occurs exactly once.
  - A button replays from about the start of that sentence: «приблизно», mapped by the sentence's share of the transcript, because there is no word timing.
- **Where it applies:** lessons whose questions carry `evidence_fi`; today these are the two LEARN inference-text recordings.
- Tests: `listening-evidence.test.ts`, E2E «evidence-guided-listening…».

**«Перед справою» warm-up (mobile-contextual-micropractice, 19.11.2026):**
- `packages/domain/src/warmUp.ts` holds two pure pieces:
  - `warmUpCards` picks up to three phrase cards of a place: due reviews first, then phrases not met yet;
  - `warmUpReducer` runs try → shown → first_line → done. The own try is frozen, and «не пригадую» is not a wrong answer.
- `apps/web/src/screens/WarmUp.tsx` shows it on the place screen next to the real-life deed, with the learner's own note from the last deed first.
- Nothing is stored, scheduled or scored, and there is no reminder.
- A release build has no published phrases, so it shows no warm-up.
- Tests: `warm-up.test.ts`, E2E ««Перед справою»…» in `places.spec.ts`.
- **Limit:** no study of delayed productive use.

**R06 mission interleaving (interleaving-grammar, 19.11.2026):**
- `interleaveByGroup(items, after)` takes the group of the task just finished.
- `apps/web/src/content/selection.ts` `recommend` keeps the R06 order, except that the next cloze mission is never a second block of the grammar form finished last today. The R06 top task moves one place, and «Чому це завдання зараз?» says why.
- A new day starts with the plain R06 order. `r06.ts` is untouched, so parity with `app/adaptation-core.mjs` holds.
- Tests: `selection.test.ts`, `practice.test.ts`.
- **Limits:**
  - with 1–2 tasks per form such blocks are rare;
  - PSY-E04 is NOT RUN.

**If-then plan (micro-missions, R08-MOT, 18.11.2026):**
- `packages/domain/src/studyPlan.ts` ports the R08 reference `createR08StudyPlan`: the learner's own cue (at most 150 characters), a skill, and 5/10/20 minutes, rendered as «Коли …, я N хв …».
- The reader is tolerant: a damaged record is "no plan", never a guess.
- `StudyPlanBox` on Home, next to the goals, is optional. «Почати зараз» opens the chosen skill; the plan can be changed or deleted.
- Storage: `storage/studyPlan.ts`, key `hospodar-yki:web:study-plan:v1`, readback-verified, written only on «Зберегти план» (MOT-11). It is never exported and is erased with LEARN data.
- No reminder, notification, streak or count (MOT-03, MOT-04).
- Evidence is mixed (MOT-E11 vs MOT-E12), so the copy promises nothing.
- Tests: `study-plan.test.ts`, E2E «if-then plan…».

**What the exam looks like (CURATED-09 part 8, docs/29 stage 4, 16.11.2026):**
- `packages/domain/src/examLook.ts` builds three groups from `sources/official/yki-mock-simulation-sources.json`:
  - two OPH pages;
  - five SOLKI organizer example pages;
  - five practice videos.
- Link rules: https on `EXAM_LOOK_HOSTS` only; Ukrainian `title_uk`/`note_uk` required; a "verified 2027 mock" claim is refused.
- A video with model answers says the time they start, so the learner answers first. The A1–A2 story videos are left out because they are not exam simulations.
- `ExamLook` is a `<details>` on the rehearsal set-up screen only, never inside an attempt. It says that examples are not past exam items and that old formats are not the 2027 digital exam.
- **Tests:** `exam-look.test.ts`, E2E «exam look (CURATED-09)…» in `exam-rules.spec.ts`.

## 2026-11-22 — research mode: consent, study time, de-identified export (docs/29 stage 6, code queue 13; R01)

- **Purpose:** prepares the R01 pilot (equal learning time between arms, day-14/30 outcomes on actual elapsed days). It is not a study: the protocol is a draft, the pilot is NOT RUN, and nothing recorded here is evidence of a learning effect. Plan: [exec-plans/completed/2026-11-22-research-mode.md](exec-plans/completed/2026-11-22-research-mode.md).
- **Opt-in:** «Участь у дослідженні» on «Мої дані». Needs a study code from the researcher (`A–Z` and digits, both required, one optional dash — an e-mail, a plain name, a phone number or spaces are refused) and three consent ticks. Before that nothing is counted and nothing can be exported.
- **Study time:** `ui/useStudyMeter.ts` runs only while enrolled and on a study screen (grammar missions, practice, reading, listening, writing, dialogues, pictures, masterclasses, external missions, media, diagnostic, delayed checks, exam). A 5-second tick counts time only when the page was visible for that interval and either audio/video plays or the window has focus and the learner acted within 2 minutes (a second window side by side does not count by input); a missed tick (sleep, background tab) counts nothing (`activeMs`). Flushed every 30 s, on hide, page close, screen change and at local midnight. Enrolling or withdrawing in another tab restarts the meter; time counted under one enrolment is never added to a later one. An approximation of time on task, not attention.
- **Export:** «Завантажити файл для дослідника» builds `hospodar-research-<code>.json` (`buildResearchExport`): first answers per task (scored or ungraded, correctness only where a key exists), grammar missions (first answer, guided repair), delayed checks with real elapsed days and counts of scored answers, seconds per day and area — all days relative to enrolment. Never: learner text, voice, calendar dates, names, exam answers. Evidence from before the moment of enrolment (also earlier the same day) is kept and flagged as prior exposure; delayed checks count only the first answer per question; `history.may_be_trimmed` says when the device's 120-record history is full, so an earliest kept answer may be a later review. Only content-id-shaped task ids and the four skills are exported. Nothing is sent; the learner hands the file over.
- **Storage:** `storage/research.ts`, keys `hospodar-yki:web:research:enrollment:v1` and `…:time:v1`, readback-verified; a late tick after a withdrawal in another tab writes nothing. «Вийти з дослідження» and the LEARN erase remove both, verified; the erase clears research first and each store on its own, and names any store the browser refused to clear. `LearnerState`, the backup and the legacy reader are unchanged.
- **Tests:** `packages/domain/test/research.test.ts`, `apps/web/src/storage/research.test.ts`, `apps/web/e2e/research.spec.ts`. An independent code review (22.11.2026) found the same-day prior-exposure, repeated-answer, history-trim, erase-order, study-code and meter-edge issues; all fixed with tests.
- **Not done (human or later):** consent text review by a privacy owner, arm assignment, questionnaires, the pilot itself.

## 2026-11-22 — screens loaded on demand (first-load size)

- The exam engine and screens (XState, `ExamScreen`), the media library (`MediaScreen` + the YouTube link catalog, now `content/externalLinks.ts`) and the S2 reviewer workspace load with `React.lazy` when opened. The rehearsal history list moved to `screens/ExamHistoryList.tsx` so «Мій прогрес» does not pull in the exam engine.
- Measured on a beta build: the entry script went from 2.05 MB (484 KB gzip) to 1.54 MB (354 KB gzip; about 400 KB gzip with the shared React chunk) before the first screen.
- The offline shell still precaches every chunk (`offline-manifest.json`), so the exam opens offline after one online visit.
- **Tests:** `e2e/offline.spec.ts` «the first screen does not load the exam, media or reviewer code; the exam still opens offline». Not measured: real-device load time (R7-14 stays NOT_YET).
- **19.12.2026 — no blank first screen.** On an emulated slow phone connection (1.6 Mbit/s, 150 ms, 4× CPU slowdown) the first visit was a blank page for about 3 s (first paint 3.06 s) while the entry script (378 KB gzip) arrived and ran. `index.html` now carries the same header and «Відкриваю…» the app draws while it reads the progress; React replaces it in place (a lone brand stays left: `.topbar-inner > :last-child:not(:first-child)`). First paint 0.54 s on the same profile; Home itself still appears at about 3.6 s — the entry script is unchanged. Test: `e2e/home.spec.ts` «before the app's script has arrived the page already shows the brand…» (the shell, no shift when the app takes over, one `main`). A learner's stored light/dark choice applies when the app starts; until then the shell follows the system theme. Still not measured on a real device.

## 2026-11-27 — own confidence mark before the first answer (LE-11, AC-57)

- **Flow (cloze missions only):** before «Перевірити» the learner may mark «Знаю» / «Не впевнений(а)» / «Вгадую»; skipping changes nothing. The mark travels with `SUBMIT_FIRST`, is frozen with the first answer and survives a reload (the mission draft admits it only after the first answer). After the key one calm sentence relates mark and answer (`confidenceNote`): a confident miss invites a careful comparison (hypercorrection), a right answer while unsure is named as one to check again.
- **Schedule:** a right answer marked «Вгадую» comes back the next day without counting a failure; everything else keeps the 1/3/7/14/30 rule.
- **Progress:** «Твоє відчуття і перші відповіді» — per used mark, how many first answers were right (`calibrationSummary`); counts only, never a %, level or YKI result; hidden when no mark was used.
- **Schema:** optional `confidence` on a `MissionAttempt` (web only; legacy `app/core.mjs` never writes it and keeps such records). Backup restore admits exactly this one extra attempt field with a known value; an older export restores unchanged. Not in the research export.
- **Evidence and limits:** [research #27 §7](../research/pedagogy/27-cognitive-memory-attention-psychology-2026-10.md); no effect is claimed until the R01 pilot. Not in EXAM or free production.
- **Tests:** `packages/domain/test/confidence.test.ts`, `e2e/mission.spec.ts` (LE-11 tests).

## 2026-12-18 — learner-view render review (phone width, 390 px)

Screens were rendered as a learner preparing for YKI would see them; what looked wrong was fixed and guarded:
- **Dialogues gave no task.** All 9 open with the learner's turn, but nothing said who the learner is, whom they talk to or what they want. Each item now carries `situation_uk` («Мета: …») and each own turn an `intent_uk` (what to do, never the Finnish words); `validateDialogue` refuses a leak of a Finnish word of the scripted line. Ukrainian editorial drafts, pending S2 like the rest of the item.
- **Goal labels broke words** («Yhteiskunt / a») because label parts were separate flex items with `overflow-wrap: anywhere`; the text now flows as one element (first-run E2E checks no word spans two lines).
- **Disabled secondary buttons looked active** (`.btn.secondary` overrode `.btn:disabled`).
- **Sentences glued together** where JSX dropped a line break («вийти».Чернетка); a static test (`src/ui/jsxSpacing.test.ts`) scans every screen.
- A script-focused heading no longer shows a focus ring; «Відкинути чернетку» is hidden while there is nothing to discard; the learner's pending turn says «твоя черга — нижче».
- **Exam set-up was ~5 phone screens before «Aloita».** Set and skills come first; the practice conditions (profile, timer, practice rules, part times) sit in a collapsed «Умови репетиції» whose summary line always shows the current choice; the optional keyboard check is collapsed too. The F1–F6 fidelity strip and the device check stay in view. «Aloita» is now at about 2.6 screens on a 390×844 phone (E2E guard: within three).
- **Each answer sent the learner back above the whole text.** Reading, listening and dialogue focused their H1 on every question or turn, so a phone scrolled to the top each time. The heading now takes the focus only when a phase starts; inside it, the next question (reading, listening) or the newest line (dialogue) takes it in place (E2E: reading and dialogue on 390 px).
- **Self-checks without a visible question** (practice cards, masterclasses): the three buttons now sit under the legend «Твоя відповідь передає те саме, що й зразок? (оцінюєш ти — це не бал)», as in dialogues and dictogloss.
- **«Відновлено» without a return.** Saving a step re-read the kept draft (new learner revision) and passed it into the open screen as `initialDraft`, so the writing clinic (and dialogue, reading, listening, picture mission) said «…відновлено з цього пристрою» right after a normal step. The notice now depends on whether the screen OPENED from a draft (E2E: writing clinic).
- **Untried skills in «Мій прогрес»** show one sentence about when new-task checks start instead of four «ще попереду» lines.
- The starting diagnostic had the same jump to the top between its reading questions; fixed the same way. The writing clinic shows a neutral «Слів: N» under the own text (no target, score or YKI claim; the EXAM editor's counter stays profile-driven).
- **Practice card lists said only «Картка 127».** 132 phrase and 120 form cards could not be told apart. Each row now names what the card is about: `practicePreview` reads only `prompt` (the text shown before answering — the learner's Ukrainian where the card has it, else the first Finnish line, cut at a word), never `reveal`/`choice`/`transfer`; a domain test checks no real card's preview contains its answer. A list of more than 12 cards in more than one theme gets the learner's own filters — «Тема карток» and «Лише ще не пройдені» — and card numbers keep their place in the whole list.
- **External missions were Finnish titles only, each row repeating «Opetushallitus (Finnish National Agency for Education)».** Every one of the 27 now carries a Ukrainian situation name (`title_uk`; 15 added to the `sources/` catalogs as editorial drafts, a leading skill word such as «Слухання ·» is dropped by `toExternalMission` because the row already says the skill). A group with a single publisher names it once under its heading.
- **Seven external missions asked the learner to write but said «Читання»/«Аудіювання»** (an email to a phone operator, a complaint, polite questions…) and saved the ungraded text as reading or listening exposure. The catalog now marks them `mission.response_skill: "writing"`; `ExternalMission.responseSkill` drives the label («Письмо · джерело: запис»), accent and the skill of the ungraded first-answer record, while `skill` still says how the source is taken in.
- **Reading texts had no help for a blocking word.** Method `glosses` / IV2-01: marked words of each LEARN reading text open one Ukrainian meaning at a time (dictionary form on request, pinned to the bottom of a phone screen). From the question on screen at the first gloss, answers are saved `supported:gloss` and ungraded; the record is written to the draft at once and survives a reload. Glossary `reading-glosses-v1.json` is an S2-pending draft; release builds show none. Plan: [exec-plans/completed/2026-12-18-reading-word-glosses.md](exec-plans/completed/2026-12-18-reading-word-glosses.md).
- **On a laptop the reading question sat below the text, off the first screen, with empty space beside it.** From 1100 px the reading screen uses two columns (text left with its glosses, question or check right; the text column is sticky); the page width grows only on that screen (`body:has(.panel[data-layout="split"])`). EXAM layout is untouched.
- **Numbers read like a spreadsheet.** Clip lengths said «0.4 хв» (decimal point, fraction of a minute) and counts ignored Ukrainian agreement («2 місій, 2 карток»). `apps/web/src/ui/formatUk.ts` gives «24 с» / «2 хв 24 с» and `Intl.PluralRules("uk")` forms («5 питань», «2 картки»); used in listening, media, reading, dialogue, warm-up, place and import screens.
- **«Always the first option» was right.** The long listening lessons put the key first in 20 of 24 questions, the tense cards in 6 of 8 and the clock cards in 3 of 3, so a learner who always tapped the first option got «Правильно» and a scored first-answer record. `shownChoices` (domain, `media.ts`) shows the options of a keyed choice in a fixed per-question order (the key now first in 5 of 24, 3 of 8, 1 of 3); the answer still stores the option's place in the file, so drafts with their content fingerprint, the evidence and the S2 reviewer's view do not move. «Oikein / Väärin» keep their usual order. Used by the listening mission, the practice cards and the delayed checks; The practice exam got the same order afterwards: its authored choice items put the key first in 6 of 10 and never third, so «always the first» scored 60 %; option order is a property of our authored items, not an OPH rule, and the stored answer keeps its file index (checkpoints and scoring unchanged). On 19.12.2026 the LEARN reading texts, the masterclasses and the starting diagnostic followed: the reading pack never puts its key last of three (9 of 9), so «not the last one» doubled a guess; as shown the key is now first 2, second 5 and last 2 times. Masterclass question ids repeat across lessons («check-1»), so their order is seeded with the lesson id. The files keep their bias for the S2 reviewer to rebalance; nothing a learner saved moves. To help with that, the reviewer workspace names two item-writing cues beside a key (`keyCues`, apps/web `reviewFields.ts`): the key clearly the longest option (≥ 25 % and ≥ 5 characters longer than each other option: 57–58 % of the keys in long listening, the reading pack and the masterclasses are the longest at all), and the only option found word for word in the text (found by scanning). A cue is for the reviewer to judge, never a verdict or a block. Listening also says the recording's length beside the player, which reads «0:00 / 0:00» until played (`preload="none"` stays).
- **The grammar mission opened with a save notice and a «Відкинути чернетку та почати заново» button before anything was typed.** The notice now sits under «Перевірити» / «Зберегти та вийти», so the Finnish task and its answer field come first on a phone; the discard button appears only when there is something to discard (a kept draft, a typed answer, or a mission past its first answer).
- **The YKI map in «Мій прогрес» broke words mid-letter on a phone** («Чит/анн/я», «Пис/ьмо»): `main`'s `overflow-wrap: anywhere` let the table squeeze its columns. Table cells now never break inside a word; below 560 px the skill columns show the skill icon and a short name («Чит.», «Ауд.», «Пис.», «Гов.», with a legend under the table) while the header keeps the full name for screen readers; a key count is a key icon and a number. E2E checks every word sits on one line at 390 px.
- **The location-case table split Finnish forms** («mih/in?», «kirjasto/on», «-ssa / -/ssä») on a phone — in a grammar table that reads like a morpheme boundary (COLOR-04 forbids unreviewed segmentation). Its 320 px test passed only because words were broken. The table now has three columns (the sentence's own form sits in its relation's row: «у цьому реченні: kirjastoon»), cells never break inside a word and each ending stays whole (a browser may break after the hyphen of «-ssä»). The shared E2E helper `brokenWords` checks it at 320 px.
- **An internal requirement id reached the learner.** The exam set-up explained a disabled profile with «(потрібен ручний перегляд, TZ-EXAM-01)». It now says what is missing in plain words («людина має вручну пройти демо й записати, що там відбувається»); the «every screen» E2E fails on any requirement-id pattern in a screen's text, collapsed sections and screen-reader text included (CEFR ranges such as «A2-B1» excepted). The same E2E opened the lazily loaded exam and media screens with a 50 ms pause, so its axe, target-size and reflow checks could run on the «Відкриваю…» placeholder; it now waits for the screen's heading.
- **On a laptop the photo mission's photo filled the first screen and scrolled away while the learner wrote about it.** From 1100 px the photo sits left (sticky) and the task, field and models right, as in reading; the new situation without a photo stays one column. The writing clinic got the grammar mission's fix: its save notice sits under the task's buttons and «Відкинути незавершену чернетку» appears only when there is something to discard.
- **Masterclass keys only quoted the evidence below the text.** Reading and listening mark the place of each answer in the text itself; a masterclass said «Де це в тексті: «…»» under the questions, so the learner had to find it again. With the keys (after both own answers, never before) the masterclass text now marks both quotes with «← питання N» — all 24 quotes are verbatim in their text (domain test on the real bank); the mark leaves with the keys. One masterclass goal read «не переносити їх механічно у formal writing»; it is Ukrainian now («в офіційний лист»).
- **Sizes and the weak-spot workshop still read like a spreadsheet.** «Офлайн-доступ» showed «2.2 МБ» and a browser quota of «10242 МБ», and its file counts and the workshop's «3 нових завдань» ignored agreement. `sizeUk` (decimal comma, ГБ from 1024 МБ) and `countUk` now give «2,2 МБ», «10 ГБ», «85 файлів», «3 нові завдання»; a backup limit said «8 MB». A rendered sweep of 25 learner screens for number–noun agreement found no other case.
- **«Мої дані» listed 15 counters, most of them zero, in spreadsheet order** («місій 0, … незавершених майстер-класів 0»), and used «best-effort», «LEARN», «EXAM», «МіБ», «папка app/» and the formal «Оберіть». It now names only what is stored, each with an agreeing noun («Навчання: 1 місія, 4 картки повторення»; unfinished work in its own row; «ще нічого не збережено» when empty), sizes via `sizeUk`, «Звичайний режим: …», «навчання» / «пробні іспити», «Обери». The restore preview and the researcher-file receipt use the same counts.
- **Curator notes reached the learner.** The audio guide on the exam set-up printed the catalog's `notes` («попередня автоматична спроба завантажити дала 403. Не зараховувати як імпорт», «A2.2 warm-up, НЕ B1 mock», «gist»). Each of the 16 entries now has its own `learner_note_uk`; an entry without one is not shown (the curator note never is). The set names said «Mini-rehearsal A/B» → «Міні-репетиція A/B»; the research code hint said «e-mail». A rendered sweep for Latin words inside Ukrainian text on 25 screens finds only names, Finnish terms and keyboard keys now.
- **The starting diagnostic said «Ще не так · Tapaamispäivä»** after a wrong reading answer: a bare form, read as the learner's own choice. It now says «твоя відповідь: … · ключ: …» (as the masterclass does), and «Відкинути чернетку» appears only once something is picked, typed or saved.
- **The delayed grammar check named the form it tests.** It promised «без підказки» and printed «День 7 · тема: illatiivi» above the task (and «наступна перевірка … (illatiivi)» ahead of time), which tells the learner which ending to use. During the attempt it now says «яку форму вжити, вирішуєш сам(а)»; the topic is named after the durable save (IV-AC-01). Untried skills in the skill-check list share one line instead of one identical «Почнеться через 7 днів…» each.
- **Media library titles came from file names**: «Numbers 1 to 24», «Finnish dialogue - Tapaaminen metroasemalla», «Murrenäyte: Artjarvi» (the place is Artjärvi). `assets/audio/available.json` entries may carry `title_fi`, which the library shows instead (credit and source link unchanged); the three are «Luvut 1–24», «Tapaaminen metroasemalla», «Murrenäyte: Artjärvi».
- **The listening transcript ran ~114 characters a line on a laptop** (100 on a tablet), against the brand's ~70 for long Finnish text that reading and the exam passage already keep. `.transcript` now has a 30em measure (69 measured at 1280 px); the listening E2E checks it with a shared `charsPerLine` helper. Masterclass and diagnostic texts measure 71–72.
- **Exam results named only the key.** After the submission a wrong item said «Неправильно · ключ: Kellarissa» without what the learner chose; it now says «твоя відповідь: Pihalla · ключ: Kellarissa» (nothing is shown before «Lopeta koe»). «Що далі» repeated «Тренуй у Навчанні на інших завданнях…» under every skill and counted «неправильно: 2»; the sentence is said once and the counts agree («2 неправильні відповіді», «1 відповідь без оцінки»).
- **Ukrainian labels were marked as Finnish.** In every dialogue «У сценарії:», «(пропущено)» and «← тут це сказано» sat inside the `lang="fi"` line, so a screen reader read them with Finnish pronunciation and Finlandica, which has no Cyrillic, handed them to a fallback face; the rektio heading «partitiivi (залежить від змісту)» and the R08 «Основа:» did the same. The labels now stand outside the Finnish span, `[lang="fi"] [lang="uk"]` keeps Arsenal, and the R08 drafts whose `transfer_prompt_fi` is Ukrainian are flagged to the S2 reviewer instead of being announced as Finnish (R10-01, WCAG 3.1.2). Guard: every E2E test now runs through `e2e/fixtures.ts`, which fails on any Cyrillic text whose nearest `lang` is Finnish — a temporary relapse of the dialogue fix failed «task-based…» with the exact node — and `src/content/language-fields.test.ts` refuses Ukrainian in any `*_fi` content field outside the 14 pending R08 drafts.
- **A rektio card named its answer before the learner gave one.** The heading of every rektio and corpus-form card was its case («partitiivi», «genetiivi») and each rektio row in the list said the same, while the task was «скажи з правильним відмінком»: the first try was not independent and interleaving had nothing left to discriminate. The heading now reads «Відмінок вирішуєш сам(а)» / «Форму вирішуєш сам(а)» until the own answer and names the case after it; rows show only the status; a learner may still pick one case on purpose («Один відмінок (за бажанням; інакше — вперемішку)»). The same walk showed the raw file key «partitiivi_context» under «Відмінок / модель» and a partitiivi card followed by a «different» partitiivi card, because `partitiivi` and `partitiivi_context` counted as two cases: `rektioPatternName` now gives the learner-facing name, the note «Відмінок тут залежить від змісту речення» stands apart in Ukrainian, and `nextPracticeCard`/`practiceDue` interleave by that name (IV-AC-01, interleaving-grammar).
- **The weak-spot workshop listed the answers of its set in order.** Each family said «У наборі: 5 нових завдань — inessiivi → elatiivi → illatiivi → adessiivi → allatiivi», and the set is served in that order, so the first gap «Olen nyt ___ (koulu)» came pre-labelled inessiivi — the one decision the family text asks the learner to make («щоразу треба вирішити, яке питання ставить ситуація»). It now says «5 нових завдань упереміш (5 форм цієї родини) — яку де вжити, вирішуєш сам(а)»; the family's members stay listed, and a delayed check names its form only after the answer (IV-AC-01, interleaving-grammar). «Обрати інше завдання» was checked and shows prompts only.
- **Dictogloss «підсвічено» words were a 1.3:1 hairline.** After writing from memory the learner is told «Підсвічено слова, які є і у твоєму тексті», but a shared word differed from the box only by a 2 px `--stroke` underline (1.26:1, below the 3:1 of WCAG 1.4.11), so on a phone the comparison showed nothing. The underline is now the listening accent (6:1 light, 8:1 dark) and the line says «Підкреслено…», what the screen shows; the E2E computes the contrast of the rendered mark against its box (R10-04).
- **Four buttons and notes made a non-word for half the learners.** The app writes «обрав(ла)» for an unknown «ти», which works only when the feminine is the masculine stem + «ла»; «Не знайшов(ла) запису», «Ти вийшов(ла) з дослідження», «Я зберіг(-ла) копію оригіналу» and the dialogue situation «Ти вперше прийшов(ла)» give «знайшовла», «вийшовла», «зберігла», «прийшовла» (знайшла, вийшла, зберегла, прийшла). They are now phrased without a gendered verb («Не можу знайти запис чи матеріал», «Участь у дослідженні завершено», «У мене вже є копія оригіналу», «Ти вперше в мовному кафе»); `src/gender-forms.test.ts` scans the screens, the domain and learning/ for such stems (R10-06). The 66 «(ла)» / 8 «(-ла)» brackets on regular verbs are both readable and were left as they are.
- **Mission feedback showed the key as a bare word, away from the learner's own tries.** After a wrong first try and a repair, the cloze feedback said «Ключ: kirjastoon» while the learner's two tries were no longer on screen, so the comparison the feedback exists for (own form ↔ key, in the sentence) had to happen from memory. `completedSentence(prompt, answer)` in `packages/domain/src/mission.ts` now rebuilds the task sentence with the gap filled and the «(kirjasto)» base-form hint removed; `MissionScreen` shows it in Finlandica with the key as the one underlined cue (COLOR-02), and, after a wrong first try, «Твоя перша спроба: kirjasto · друга: kirjastossa» beside it. A domain test runs it over every task of `contextual-cloze.json`; `e2e/mission.spec.ts` checks both lines (MVP-04, LE-01).
- **Two collapsed sections had no disclosure marker.** «Правила цієї спроби» in the exam item and the location scheme summary are `<details>` with `list-style: none`, so at phone width they read as plain text and nothing said they open. Both now carry ▶/▼ (CSS `content: "▶" / ""`, so screen readers keep only the native expanded state); `e2e/research-design.spec.ts` fails any `<summary>` on any screen without a marker, `e2e/location-scheme.spec.ts` checks the change on open (R10-06).
- **Reading and listening said «Ще не так · Ei tarvitse» — a bare key the learner reads as their own answer.** The diagnostic and the master classes already name both («Ще не так · твоя відповідь: … · ключ: …»; the comment in `DiagnosticScreen` says why), but the two main skill screens showed only the key after a miss, so the comparison own choice ↔ key had to be made from memory, three questions later. `readingView` and `listeningView` now return `chosen_fi` (the option text as it was on screen, «Oikein»/«Väärin» for a statement), and both screens name the own choice beside the key after a miss; a hit still names only the key. Domain tests and `e2e/reading.spec.ts`/`e2e/listening.spec.ts` check it (LE-01, IV-REQ-04/05).
- **A discard after the key let a retry stand as the first attempt.** The grammar mission offered «Відкинути чернетку та почати заново» in every phase — in repair and even with the key on screen — and it restarted the *same* task, so the next try was saved as the first one; reading and listening offered «Відкинути чернетку» on the feedback step, after which the same text could be answered again with the keys known, scored as first answers and earn a place key (keys are the first scored answer, MOT-07). A discarded draft leaves no evidence, so nothing caught the replay. `missionView`, `readingView` and `listeningView` now return `discardable` — true only while nothing is frozen and no key is shown (mission: before the first answer; reading/listening: before the keys) — and the screens offer discard only then; past it a short note says the first answer stays the learner's and the draft waits (it already survives leaving). The incompatible-draft path keeps its own discard. Domain tests per screen; `e2e/mission.spec.ts` «AC-47 first answer frozen…» fails if the button comes back (checked by reverting the rule), reading/listening specs check both sides (AC-47, R7-02, MOT-07).
- **«Мій прогрес» said «Немає запланованих повторень» the day after a miss, and every future check only «ще попереду».** A missed mission is planned for tomorrow, so «no reviews planned» was false; the 7/14/30 rows gave no day to plan for. `nextReviewDay(state, known, today)` (domain) returns the nearest later day with planned reviews and their count — only cards the app still has content for; «Сьогодні» now says «Сьогодні повторювати нічого. Наступне повторення — завтра (19.12.2026): 1 завдання.» and keeps «Запланованих повторень немає» for the truly empty case. `independentCheckTimeline` gives upcoming points an `opens` day (start day + 7/14/30; none without a start), shown as «ще попереду — відкриється 25.12.2026»; the field whitelist test admits it as a calendar day, not a measure. Domain tests; `e2e/mission.spec.ts` and `e2e/skill-retention.spec.ts` check the text (UIO-05, UIO-08).
- **Finnish quoted inside Ukrainian was read with Ukrainian pronunciation.** Explanations, place tasks, practice titles and the interlocutor ladder quote Finnish — «monta päivää», «sinä», «(ilmoitustaulu)», «Керування дієслів (rektio)» — as plain Ukrainian text, so a screen reader kept the Ukrainian voice and Finlandica never applied (WCAG 2.2 SC 3.1.2). `ui/UkWithFi.tsx` marks exactly the «…» quotes without Cyrillic and a one/two-word lower-case term in brackets as `lang="fi"` (nothing else is guessed); it now renders every Ukrainian content field that can quote Finnish (why/explanation/goal/deed/note/title fields across 16 screens), and the S2 reviewer's unit labels carry the language of the field they come from. The global E2E fixture checks both directions on every test — Ukrainian under `lang="fi"` and Finnish quoted in Ukrainian left unmarked — reading runs of adjacent text nodes, since React splits «a{b}c» into several (the per-node version missed a reverted `UkWithFi`; the run version fails it). Two English strings reached learners and are now Ukrainian: the reviewer bank «(cloze)» and the media library's raw catalog level notes («A1-A2 publisher stated / bridge into B1») — `levelUk()` shows «орієнтовно A1–A2 (за словами автора)» or «(оцінка редакції)» (R10-01).
- **The photo mission called the photo's description a «Переклад».** After the learner's own description the step showed two example sentences («Tässä on tori. Torilla voi ostaa ruokaa.») and, under «Переклад (лише на цьому кроці)», the photo's Ukrainian alt text — which translates neither sentence, and for the market photo was an editor's note («міський простір для вправ про покупки та місця»). The line is now «Що на фото, українською (лише на цьому кроці)», the step «Приклади й опис фото», the transfer «без фото й підказок»; the market photo's `alt_uk` (both `assets/images/pictures/available.json` and `sources.json`) now matches its `alt_fi` («Ринкова площа Турку просто неба. Тут можна робити покупки.»). `e2e/picture-mission.spec.ts` checks the label and that no «Переклад» line remains (IV-REQ-06).
- **External missions told the learner to answer again «in three days» and then forgot.** The last step said «Через кілька днів, без зразка (за бажанням)» with a Finnish task such as «Muodosta kolmen päivän päästä …», but nothing came back. `externalMission.ts` now reads the delay from the task's own words (`laterRecallDays`: huomenna = 1 … ensi viikolla = 7; no unambiguous day → stays a suggestion), and `externalRecall` opens the recall on that day from the mission's saved `-transfer` record. It shows as a «Сьогодні» step (`todayPlan` kind `own_recall`, after scheduled grammar), in the «План заняття» review block (`PlanItem` kind `recall`, ≈3 min; «Почати» opens the recall itself), in the mission's life place (the row names the day, then opens the recall), in «Мій прогрес» (an action on the day; before it, the recall counts toward «Наступне повторення») and at the top of «Місії із зовнішніми джерелами»; the recall screen has no source link, model or earlier answer, keeps the typed text over a break (`external-recall-drafts:v1`, erased with all drafts), saves one ungraded `-later` record, and only then shows the new text beside the earlier one. A mission evicted from the bounded history is not rescheduled. Tests: `packages/domain/test/external-recall.test.ts`, E2E «external recall (spaced retrieval, MEM-01) …».
- **Self-checks lost what they were checking against.** After a dialogue question was answered, the box asked «Твоя відповідь означає те саме?» under the learner's answer and the model, but the question itself («Miksi Oksana tuli kielikahvilaan?») had gone with the form. A masterclass did the same twice: the model step dropped the task its comparison points are about («Чи зроблено те, що просить завдання»), and «Краща версія» dropped the weak answer its explanation talks about. Each comparison now keeps its question, task or weak answer above the two versions (display only: the domain views already exposed them at those steps; nothing is shown earlier than before). Guarded in the dialogue and masterclass E2E (`dlg-q-compare`, `mc-task-again`, `mc-bad-again`); COG-02.
- **The mediation step forgot whom the learner was talking to, and «Інший співрозмовник» erased the text.** After «Українською — другові, якого там не було» the button disappeared and the field said only «Твоя розповідь українською»; the way back was «Інший співрозмовник», right above the unrelated «Різні співрозмовники», and it cleared what had been typed. Each field label now names the listener («… українською — другові, якого там не було», «… фінською — сусідові, простіше, ніж у розмові»); the way back is «Розповісти іншій людині» / «Пояснити іншій людині» and each listener keeps its own unsaved text and self-check. After a dialogue the step says «розповідь» throughout (legend, save button, notice), not «пояснення». Domain test (every source, both listeners) and the dialogue mediation E2E guard it.
- **«Ускладнити» claimed texts were saved when none were.** Opening the step-up and pressing «Досить на сьогодні» at once said «Ускладнень пройдено: 0 з 3. Тексти збережено без оцінки», and a text typed into the open step but not saved vanished without a word. The closing line now says «Ускладнення пропущено — нічого не збережено.» for 0, agrees in number for 1 («Текст збережено»), and adds «Текст останнього кроку не збережено: «Зберегти крок» не натиснуто.» when a typed step is left. Practice and dialogue E2E check the exact line.
- **«Скажи те саме різним людям» after a dialogue talked about a card, and stopping made it vanish.** Its note said «Дія та сама, що в картці…», but a dialogue has no card; it now says «Ситуація та сама, що у твоїй розмові, і мета та сама…» (`sameActUk(kind)`). «Досить на сьогодні» before the first save removed the whole section (focus fell to the page) — it now leaves «Різні співрозмовники пропущено — нічого не збережено.», and either closing line names a typed reply that was not saved. Domain, practice and dialogue tests.
- **A screen opened from low on Home showed its middle.** The app swaps screens without a page load and kept the scroll offset: a place, «Місії із зовнішніми джерелами», «Мій прогрес» or «Мої дані» opened from the lower half of Home landed 1000–3200 px down, heading off-screen, focus on `<body>` (a screen reader heard nothing). `App.tsx` now scrolls to the top on every screen change (view, place or opened item; not on the first render) and focuses the new screen's `h1` unless the screen already moved focus inside `<main>` itself. The home E2E opens four screens from low on Home and checks scroll 0, heading in view and focused; it fails without the change (scroll 3207). Full Chromium suite 240/240 with it.
- **A skill check shared its screen with an unrelated empty grammar block, and named its key bare.** «Через 7 / 14 / 30 днів» put «Граматика в новій ситуації … Відкладені перевірки з'являться через 7 днів…» above the due skill checks, and kept it above the reading text while the check ran. Now the grammar part goes below the skill checks when nothing in it is due or saved, and is hidden while a skill check runs (`SkillChecks onRunning`). Results said «Ще не так · Väärin» (read as the learner's answer) and repeated a right answer; a wrong one now says «Ще не так · ключ: Väärin» under «Твоя відповідь», a right one only «Правильно з першої спроби». «через 7 дн.» became «через 7 днів». Skill-retention E2E checks the order, the hidden block and the key line.
- **The import screen offered «Або …» with no first way.** With no previous-version data in the browser, «1. Звідки перенести» showed only «Або обери файл резервної копії…» under an empty row, so the learner could not tell whether the app had looked. It now says «У цьому браузері даних попередньої версії не знайдено.» and «Обери файл…»; «Або обери…» stays when the found data is offered first. Import E2E covers both.
- **Task screens named a file format.** Under the writing task: «Незавершена майстерня не входить до JSON-копії прогресу»; in the storage-full advice shown on any task screen: «Незавершені чернетки не входять у JSON-копію». Both now point to the place the learner knows: «…у копію даних («Мої дані»)». `src/ui/learnerWords.test.ts` scans screens and the advice; only «Мої дані» and the research panel, which are about files, may say JSON.
- **The writing clinic hid its task once the own draft was in.** «Знайди проблеми в чужій чернетці» asked to judge a weak draft «на те саме завдання», then the model and the rewrite followed — all without the task or its «Що має бути в тексті» points, which are exactly what decides whether a draft says enough. The spot, model and rewrite steps now carry one muted line «Завдання: … · що має бути в тексті: …» (the new situation keeps its own prompt only). Writing-clinic E2E; FEED-01 (content and task first), COG-02.
- **The exam set-up spent the delayed re-check without saying so.** After one rehearsal the set-up pre-selects the only unseen set (TZ-EXAM-14) while it also says the re-check on that unseen set is due in 14 days (TZ-EXAM-19). Starting it today leaves the re-check nothing new, and the learner only found out afterwards. Now, before the re-check date, choosing the last unseen set says so next to the choice; a repeat of the familiar set, a due re-check or a spare unseen set shows nothing. Start is never blocked. `usesUpRetest` in `packages/domain/src/examPrep.ts`; domain test and the exam-prep E2E.
- **Reading's self-check was three bare buttons.** After the key, an open reading answer showed «Те саме за змістом / Частково / Інше» with no question on screen (only a screen-reader label), so a learner had to guess that they were judging their own answer against the example — dialogues and practice already ask it. The buttons now sit in a fieldset whose legend asks «Твоя відповідь означає те саме, що й приклад? (оцінюєш ти — це не бал)»; the pressed choice stays marked. Reading E2E; R10-06 (visible instructions), PER-03 (own check, ungraded).
- **The diagnostic dropped quick self-check ticks and then blamed the learner.** Each tick went through the step-saving path, which ignores input while a save is in flight. A second tick given while the first was still being written (IndexedDB CAS + readback) was dropped, the box sprang back, and the summary said «Ти не позначив(ла): …» about a point the learner had ticked. A tick now changes at once, like typing, toggles one point against the latest state and is saved through the same queued checkpoint; the boxes are disabled only while a step change is saving. The new diagnostic-restore E2E fires three ticks in one burst on both self-checks, reloads and reads the summary; it fails without the change (the second tick is lost). PER-03, M3-10.
- **A text read again counted as new first answers.** Reading the same text a second time (or listening again, repeating a masterclass, running the diagnostic «ще раз») saved the keyed answers as scored again — with the keys known from the first time — and the second screen said «Правильно з першої спроби». «Мій прогрес» then showed «4 з 4 перевірених відповідей правильні» for two questions. The practice cards already keep a review as ungraded practice; now every keyed mission does: `keepFirstAttempts` (`packages/domain/src/learner.ts`) stores an answer to an item answered before as `ungraded` with «[repeat: … matched the key: yes/no]», the screens say «повторення, без балу» before the questions, at the key («Збігається з ключем») and when saved, and counts stay first exposures. The diagnostic also had «Відкинути чернетку» with its reading keys on screen — a restart would have scored the same questions with the keys known (MOT-07, as reading and listening already do): it is gone at that step. Domain tests (reading, diagnostic) and E2E for reading, listening, masterclass and the diagnostic. LE-01, MOT-07.
- **Open recordings had no task and started with six dialect samples.** The media library's «Відкриті записи» listed 14 players in manifest order: six B1+–B2 dialect samples first, levels written «B1+-B2», and no task at all. Now they are listed easiest first (lower bound of the editor's level estimate), dialect samples form their own «Діалекти» group after them with a one-line note that a dialect is not general spoken Finnish, ranges are written with an en dash that never splits (`levelRange`, `.level-range`), and every recording has a task: «Послухай і повтори вголос» for a short phrase or the numbers, an ungraded «Про що запис?» note for talk (COG-04). Test: media.spec «open recordings (COG-04)…».
- **A tick box floated in the middle of a long statement.** Every `.radio` row centred its control vertically, so on a phone the research-consent boxes and the erase choices sat beside the third line of a four-line statement. Rows now align to the top with 9 px padding and the box sits on the first line; one-line rows keep their 44 px height and look as before (full Chromium E2E unchanged). Test: design.spec «a tick box sits on the first line of a long statement…» (fails before: centre 76.5 px vs first line ending at 25.5 px).
- **A «Ціла справа» step dropped the learner out of the task.** Finishing the listening step of a place's whole task offered «До списку записів» (the general list, with the scenario banner still above it), and «Зберегти та вийти» went to Home — the step's self-check and the next step's changed condition waited unseen on the place. A step opened from a place now gets `back` (App `scenarioBack`): done, save-and-exit and discard return to the place, and the done button reads «Назад до справи»; the four task screens a step can open (reading, listening, dialogue, writing clinic) take it; outside a whole task nothing changes. Test: scenario.spec «a step leads back to its whole task…» (fails before: save-and-exit lands on Home).
- **The housing whole task told three different stories.** Its role said «a dark spot on the bathroom wall», the recording is about a leaking tap, the dialogue about a draughty kitchen window and the writing task about damp; the listening purpose also asked «what to do before the visit», which the recording never says, and the travel and work writing conditions asked for a different text than their writing tasks (advice vs an opinion with two examples and a drawback; confirming a swap vs proposing two alternatives). The Ukrainian editorial drafts in `learning/exercises/b1/scenarios/whole-task-v1.json` now fit the items they open (still pending S2). A private self-check ticked before this change keeps its position next to the reworded criterion. Test: scenario.test «whole task: the story fits the tasks its steps open…» (fails on the old drafts).
- **One gendered-ending spelling (R10-06).** The plan panel, the mediation step, the R06 reason lines and one tense example wrote «обрав(-ла)» while the rest of the app writes «обрав(ла)»; a learner saw both on one screen. All now use «(ла)», and `apps/web/src/gender-forms.test.ts` fails when a hyphenated «(-ла)»/«(-а)» comes back in `apps/web/src`, `packages/domain/src` or `learning/` (the legacy `app/` keeps its own copy).
- **A bracket only appends an ending (R10-06).** «Повторити 2 заплановане(-их) завдання» on the progress screen, «повернувся(лася)» on Home, «не був(ла) певен(на)» after a lucky guess, and «мешканець(ка)», «він(вона)», «записався(лася)», «дізнався(лася)» in dialogue and whole-task drafts made the reader build a non-word. Counts now use `countUk` («2 заплановані завдання»), the rest is reworded without the gendered word («Ти знову тут», «хоча впевненості не було», «ти живеш у цьому будинку», «подав(ла) заявку»). `gender-forms.test.ts` allows only the plain appends «(ла)», «(а)», «(ка)».
- **A recording that cannot play here is said so (R7-10, R11-13).** Offline without the audio pack, a format the browser cannot decode (`canPlayType` answers ""), or a failed load used to leave a silent player: in LEARN listening the learner pressed ▶, nothing sounded, and «Спершу прослухай запис» pointed back at the same dead button; in the exam rehearsal a counted listen was spent. `apps/web/src/ui/recording.ts` checks format and «offline and not in the media cache» without loading or counting anything, re-checks on `online`/`offline`, and `TaskAudio` names the problem under the player — what happened, the screen's honest way on now (the transcript as support, ungraded), how to avoid it next time — with «Спробувати ще раз» after a failed load. The exam's counted player keeps its button off with a system notice (no listen spent); a load that fails after the start stays counted, as before, and the notice says so. LEARN now treats a recording as started on the media `playing` event, not on the play request, so a ▶ that never sounded no longer opens the questions as an independent first attempt. Not yet: an exam answer given while its recording could not play still counts in the practice result.
- **Every screen names itself in the tab title (A10-12, WCAG 2.4.2).** All 21 screens were «Hospodar YKI», so a screen reader announced the same page title on every move and the browser history was a column of identical entries. `App.tsx` now sets «Аудіювання — Hospodar YKI», «Житло та побут · Моє господарство — Hospodar YKI» and so on; the A10-12 test in `research-design.spec.ts` checks every screen of the design suite for its title, one h1 and an outline without skipped heading levels.
- **The traceability registry caught up with the code.** About thirty requirements still said «not built» for features that exist and are tested — «apps/web has no EXAM yet», «export/delete UI not built», «delayed checks only for grammar writing», «session length choice not built», «no automated test asserts zero network requests». They now cite the real tests (exam no-aids and Finnish-only screens, «Мої дані» export and erase, quota-abort rollbacks, storage-health notices, the session plan, per-skill delayed checks, the same-origin CSP and no-third-party-request checks); 23 moved to ENFORCED, LEARN-01, AC-02 and MODE-02 to PARTIAL, and REL-14 and GL-02 keep PARTIAL with a gap that names what is really missing (no secret scan of the built bundle; no persistent mixed-skill mode). ENFORCED means a guarded rule, not a measured learning effect.
- **An exam answer to a recording that never sounded counted as wrong or right (R11-13).** A learner whose listening recording failed to load, could not be decoded or was offline without the audio pack could still pick answers, and the practice result counted the guesses («2 з 4 із ключем правильні»). The attempt now remembers, per recording, whether it sounded on this device (the media `playing` event, final) or which problem the learner was shown (`ExamSession.audio`, saved with the checkpoint, so a reload keeps it). `scoreAttempt` (`packages/domain/src/examAudio.ts`) takes such answers out of the keyed count as «не враховано» — never wrong, never unanswered — and the results, «Що далі» and the history say why, with the key after finish; `scoreSession` stays the legacy-parity function and equals `scoreAttempt` whenever nothing went wrong. A learner who simply did not press play gets no mark. A partial rehearsal now lists only its own parts in the results, not three dashes. Practice scoring only, not an OPH rule.
- **The exam's Finnish was spoken with Ukrainian pronunciation (WCAG 3.1.2).** Inside an attempt the task texts carried `lang="fi"`, but the bar («Harjoituskoe · epävirallinen», «Tehtävä 3 / 9»), the save status («Tallennettu.»), the buttons («Edellinen», «Seuraava», «Lopeta koe», «Keskeytä ja jatka myöhemmin»), the confirm dialog and the recording controls sat under the page's `lang="uk"`, so a screen reader read «Seuraava» as Ukrainian. The attempt is now `lang="fi"` as a whole and every Ukrainian system notice inside it (privacy, consent, save failures, the rules list, a recording that cannot play) is `lang="uk"`; the EXV-14 test walks every text node of all nine tasks and fails on any word under the wrong language, and the standing language-of-parts guard catches a Ukrainian notice left under Finnish anywhere in the suite. The Finnish block's auto-hyphenation was then inherited by those notices and the browser's Ukrainian dictionary broke «кно-пки», «тай-мером»; `main [lang="uk"]` now wraps whole words, and the same test fails on hyphenated Ukrainian. Outside the attempt the bilingual labels «Aloita · Почати», «Tulokset · Результати» and the results' «harjoituskoe» now mark their Finnish word too (exam.spec).
- **S2 reviewer workspace, read as a teacher would (QL-01).** A stored `correct_index` counts from 0, so a teacher counting the options from 1 reads the wrong one; 158 key indexes in nine banks now show the words of the option they point at («1 → «Ei tarvitse»»), and a key that points at no option, or an answer missing from its choices, is named (`apps/web/src/screens/reviewFields.ts`). Settings that only looked like keys — 276 `model_visibility` rows, TTS voice names, playback speeds, flags such as `model_hidden_until_attempt` — are no longer marked «ключ / зразок». The author's level is shown beside the reviewer's own choice, never chosen for them. «Наступна одиниця» used to open the next unit at its decision form, the new task off-screen above; each view now opens at its title with the focus on it, a decided unit offers the next one without a decision, a fully decided bank points to the decisions file, and back in a list the row the reviewer came from keeps the focus. Guarded by `reviewFields.test.ts` and the reviewer E2E; S2 review itself is still 0 of 652.
- **A partner reads the learner's own text (peer-writing-with-prompts, P0 93; research/pedagogy/08: peerwrite25, surface-deep24).** The product is single-user and local-first, so the partner is a person the learner chooses. Once the own text is frozen in the writing clinic, `PeerShare` builds a plain-text sheet (`peerReviewSheet` in `packages/domain/src/peerReview.ts`): the task, its points, the own text and six questions in Ukrainian and Finnish — content, then form, then what worked; mark places, do not correct, no score. The learner sends it through the device's share sheet or clipboard; the app sends nothing, and the sheet carries no model, key or name. At the rewrite, `PeerFeedback` holds the partner's pasted answer beside the own text for that session only — never stored (the E2E scans every IndexedDB store and localStorage) — with a reminder that peer advice can be wrong; the new situation stays independent. The questions are an S2-pending draft (`learning/exercises/b1/high-yield/peer-review-prompts-v1.json`, a reviewer bank of its own); a release build offers no sheet until they are published. The partner, the accuracy of their advice and the 7–14-day independent rating remain human work.
- **A blocking word in a listening transcript had no help (method `glosses`, IV2-01).** The gloss UI is now shared (`apps/web/src/ui/WordGlosses.tsx`: `useWordGlosses` + `GlossBox`) by reading texts and listening transcripts. In the 4 long LEARN listening lessons, marked words of the transcript open one Ukrainian meaning at a time, the dictionary form on request, pinned to the bottom of a phone screen — only in the review after the learner's own answers, so no answer or score changes; the support transcript before the answers carries none. `listening-glosses-v1.json` (S2-pending, a reviewer bank of its own) is checked at load: every set must fit its own transcript (`validWordGlosses`) and a set for a lesson an EXAM rehearsal uses stops the app; a release build shows none until published. The draft label now follows the set's own review status in both screens.
- **Home tiles slid away under the finger while the progress was being read (R10-07).** Home used to be drawn before the device's progress arrived; the plan, the guide and the goal then appeared above the tiles, and at 320 px the «Медіа» tile moved from y = 2886 to y = 5257 px (measured with a 1.2 s IndexedDB read). A tap meant for one tile hit another or nothing — the WebKit CI flake in `media.spec.ts` was this. Home now waits for the read (or its error) behind «Відкриваю…» and appears whole; the E2E defers every IndexedDB open by 1.2 s and checks that the tile does not move after it appears.
- **A word looked up in a text was gone once the text was finished (methods `glosses`, `spaced-retrieval`, `keyword-mnemonic-retrieval`; research #27 COG-01/COG-08/PSY-04).** In the gloss box the learner may tick «Повторити це слово згодом» (reading: while the text is shown; listening: only in the review after the own answers). The mark is no support and changes no answer or evidence (`MARK_WORD` in `packages/domain/src/reading.ts` and `listening.ts`); it is part of the paused draft (checked against the text's own glosses) and the text's final save schedules the word in the same atomic write (`scheduleMarkedWords` in `packages/domain/src/words.ts`: back the next day, then 1/3/7/14/30; marking counts no failure). `apps/web/src/content/words.ts` builds one card per glossed word of a LEARN text (76 on 19.12.2026, never from an EXAM text): the word only inside its own sentence (registry «isolated-word-lists-only»), its meaning recalled in Ukrainian first, the gloss and dictionary form only after, then an own new Finnish sentence — all ungraded, with the optional own memory cue of phrase cards. «Практика» lists them as «Мої слова» only once a word is marked and serves them only when due; Home and the session plan name them. The glosses are S2-pending drafts, so are the cards: a release build has none. Not measured: whether this improves delayed Finnish vocabulary use.
- **A photo mission taught no words the learner could keep (methods `multimedia-dual-code`, `glosses`, `spaced-retrieval`; 20.12.2026).** After the own description, the support step of every photo and live-voice mission now shows «Слова з цього фото»: five things really visible on that photo, each in a short Finnish sentence about it, with the meaning of the word as it stands there and its dictionary form (shown only when it adds something), the photo still in view (`learning/exercises/a1/image-led/photo-words-v1.json`, 30 photos, 150 words, domain `photoWords.ts`). The learner may mark a word «Повторити згодом» (`pictureReducer` MARK_WORD, support step only, at most 8; kept in the mission draft and replayed by `validPictureDraft`); the mission's final save schedules the marked words in the same atomic write. The word comes back the next day in «Практика» → «Мої слова» as an ordinary word card: its sentence about the photo, without the photo and without the meaning, the own meaning first, then the key, then an own sentence (ungraded) — the method's own measure, recall without the image. `validatePhotoWords` fails closed when a word is not a whole word of its own sentence or first appears in another one. An AI language editor looked at every photo and checked every sentence against it (round `2026-12-20-photowords`: 6 sentences that did not match the photo and 17 improvements fixed; round `2026-12-21-photowords215` for the 4 photos of PR #215: 1 error, 1 improvement). Tests: «every photo has its words…», «a word card asks for the meaning in the sentence about the photo…», «words of this photo: only after the own description…». Not measured: whether learners keep the words better than without the photo.
- **A photo was only described, never used for a decision (methods `information-gap-decisions`, `task-based`, `yki-constructive-alignment`; 20.12.2026).** «Фото-місії» → «Фото → ситуація YKI»: 7 original situations on admitted real photos (A2.1–B1.1; `learning/exercises/a1/image-led/photo-situations-v1.json`, domain `photoSituation.ts`, screen `PhotoSituationRun.tsx`). The photo holds the fact the task needs (which hatch takes clothes, which bottle machines work, which code is the tram stop, where the tram goes, which service is not on the wall, what the sign at the door says, which entrance). The learner answers a Finnish question about it first (three options, frozen, scored once — a repeat is practice via `keepFirstAttempts`), then sees where on the photo the answer is; writes a message for a YKI-style task with three content points beside the photo; ticks which points the own text covers (self-report, no score); only then sees a model; then the situation changes (a reply, a new condition) and the learner answers without photo or model (ungraded). The run is kept on the device (`situationDrafts`, replayed by `restoreSituationDraft`, refused when older than a saved finish) and saved at the end with exact readback. The task text never contains the key (`the task text never gives away the fact the photo holds…`). The screen says the photo is real and the people and replies are invented. Every situation carries `photo_text_fi`, the photo's signs as text: the image's accessible description and a closed «Написи на фото — текстом» for anyone (WCAG 1.1.1); `photoTextAnswers` fails closed when the question cannot be answered from that text, so a learner who cannot see the photo never has a blind guess frozen as reading evidence (found by the Codex review). AI language-editor round `2026-12-20-photosituations`: 16 improvements, keys confirmed against the photos; a second pass over the sign transcriptions fixed 2 errors and 4 improvements. Not built: a two-learner information gap or a branch chosen by the learner's decision; not measured: transfer to new photos and real places.
- **Repeating after a live voice had no phrase-by-phrase player (method `shadowing`, docs/29 stage 5).** `apps/web/src/ui/EchoPlayer.tsx` plays one phrase of a licensed human open recording at a time, only from the learner's own button (a `.play()` the media-rules test allows only there), stopping at the phrase end (animation-frame check of `currentTime`, also on `timeupdate`), as often as wanted and with no time pressure; an own take is recorded only after consent, kept as a blob URL in the tab and dropped with the phrase — nothing is stored or scored. Phrase cues are computed once by `scripts/build_echo_cues.py` (ffmpeg silencedetect; cut only at pauses ≥ 0.35 s, since a shorter gap may be a Finnish double-consonant closure) into `assets/audio/echo/cues.json`, tied to each file's sha256 and checked by `validEchoCues` (`packages/domain/src/echo.ts`); a recording whose cues fail shows no player. Two recordings qualify today (numbers 1–24, a metro-station dialogue); the two read-aloud monologues do not (up to 10 s without a pause). Boundaries are unchecked by ear and the player says so; no transcript is guessed.
- **The phone's Back gesture left the app (R10-02, TZ-EXAM-17; ANDR-08 stays NOT_YET).** Screens were swapped without writing to the browser history, so Back — on Android the usual way back — left Hospodar (or opened the site visited before it) from any screen, even a list one level below Home. `apps/web/src/ui/useAppHistory.ts` makes each screen change one history entry that names only the screen: view, place, the item a place or plan opened, the «Ціла справа» condition — never learner text, answers or results (`readEntry` reads back only these five fields and refuses an entry that does not fit the build). Back and Forward reopen that screen as any visit does (a task resumes its own autosaved draft), at the scroll position where the learner left it, with the focus on its heading; each entry keeps its own screen title. Inside an exam attempt Back does not leave: the entry is put back and a marked Ukrainian system notice outside the Finnish attempt names «Keskeytä ja jatka myöhemmin», the attempt's own way out (enabled once everything is saved). Leaving the reviewer workspace is a new entry without `#review` (a reload stays on Home; Back returns to the workspace). History writes are wrapped (Safari refuses more than 100 in 30 s): that step then simply gets no entry. Limits: inside one screen Back does not step through the screen's own states (from a text opened from a list it returns to the screen before the list); Android system Back in a packaged app is not built. Evidence: `e2e/back-navigation.spec.ts`, `src/ui/useAppHistory.test.ts`.
- **«Перейти до змісту» sent the learner Home from any screen (R10-01, WCAG 2.4.1).** The skip link (`#main`, the first Tab stop) changes the address hash, and the app treated every hash change as a route: anything but `#review` meant Home, so a keyboard user who skipped the header mid-task was thrown out of the task (reproduced on the previous build: writing task → skip link → «Що сьогодні робимо?»). Only `#review` is a route now; the skip link moves the focus to the content and the screen stays.
- **The last words typed before leaving a task were lost (PSY-07, R10-13).** Each task screen saves its draft after a 650 ms pause in typing (the exam editor after 1.2 s), and the pause timer died with the screen. Measured on the previous build: « Voitteko tulla?» typed 0.3 s before Back or the header link was gone when the learner came back, and a first text typed and left at once was not saved at all (the task reopened empty). `apps/web/src/ui/leaveFlush.ts` keeps each waiting save; the app runs them just before it changes the screen (in-app navigation, Back/Forward) and when the page is hidden or closed. Each save runs once — at the end of its pause or on leaving — and the screens' own guards (edit generation, a step in progress, discard) still decide whether anything is written. When the page is hidden (another app, the phone locks) the save completes before a later discard of the tab (5 of 5 runs kept; 0 on the previous build). A save started only while the page is being closed or reloaded does not complete in Chromium (0 of 5 kept on an immediate reload): the browser stops it, so that case stays a known limit. Evidence: `e2e/back-navigation.spec.ts` «what was typed in the last moment before Back or the header link is saved…» and «a task's waiting save runs when the page is hidden…» (both fail on the previous build), `src/ui/leaveFlush.test.ts`.
- **A learner without ä/ö on the keyboard was marked wrong for a form they knew (SD-G08, E07-G04, R8-07; FEED).** A keyed cloze answer is matched exactly, and 46 of the 162 typed keys contain ä or ö; on a computer with only a Ukrainian + English layout ä/ö cannot be typed at all, so «lääkärille» came out as «laakarille», was recorded as a wrong first attempt and was followed by a grammar question about a case the learner had chosen correctly. `apps/web/src/ui/FinnishLetters.tsx` puts a row of four square 44 px keys — ä ö Ä Ö, the same under every field whatever the key — right below each of the 35 LEARN Finnish answer fields (a static test fails when a new Finnish field comes without it). A key types at the field's cursor through the field's own input path (`setRangeText` + an input event, so the screen's state, the debounced draft save and `maxLength` see an ordinary edit); a mouse or touch press does not take the focus, so a phone keyboard stays open, and a keyboard user (Tab, Enter) returns to the text at the same place; an unfinished IME word is committed first. The footer choice «Кнопки ä ö під полями для фінської» hides the row for the whole app (presentation only, per viewer). The key stays exact — a and ä are different sounds — but `onlyDotsDiffer` (domain) lets the repair say what kind of slip it was (the dots, with vowel harmony as the reason to look at the ending too), never the key, and the feedback names it beside the own try. The exam has no row: the OPH 2027 editor is not verified (TZ-EXAM-12), and the exam's keyboard check now says the row exists only in learning. Not tested: real phone keyboards (long-press, predictive text) and screen readers.
- **Speaking practice was typed: the learner never heard their own answer (LEARN-10, AC-53, WEB-08; research #31 R04-L2).** The reaction and opinion cards say «Скажи вголос і запиши свої репліки», and the dialogue role-play asks for own turns, but only text was possible — the one recorder in LEARN outside the diagnostic sat inside the echo player. `apps/web/src/ui/OwnTake.tsx` (moved out of the echo player, which now uses it) records an own take only after the learner's own consent tick, only in this tab — never stored, sent or scored; no ASR, no pronunciation judgement (R04: without raw-audio access, do not assess) — releases the microphone after each take, and removing the tick removes the take at once. In a speaking practice card the take made with the first answer is played again beside the model (to hear what was said the same and what differently), and the new situation gets its own take; in a dialogue the role-play take is played again beside «Ти сказав(ла)» when the condition changes, and the changed reply gets its own. The typed text stays the saved answer and the self-comparison is unchanged; a refused microphone says so and the text path works the same; «Голос у навчанні не зберігається» («Мої дані») stays true (E2E reads every IndexedDB store and localStorage after the save). Not built: audio replies from the partner, any feedback on the recording, real-device microphone tests.
- **The five A1.3–A2.2 live-voice + photo lessons ran only in the legacy prototype (IV-REQ-06, QL-03, R7-03/05/06, AUD-03, RANGE-01; method `multimedia-dual-code`).** `learning/exercises/a1/audio-visual/lessons.json` paired four admitted human Commons recordings with five rights-admitted photos, but only `app/real-life.html` played them, without saving anything. They now run in `apps/web` as picture missions («Фото-місії → З живим голосом», listed first): `voiceAsPicture` (`apps/web/src/content/pictureMissions.ts`) maps a lesson onto the picture-mission model (`packages/domain/src/pictureMission.ts`, new optional fields `audio_id`, `listen_fi`, `audio_relation_uk`, `task_uk`, `transfer_uk`, `repair_fi`, `later_fi`, `scaffold_illustration_id`, `title_uk`; a lesson with only half of `audio_id`/`listen_fi` is refused). The learner starts the voice (`TaskAudio`, context `learn-task`: quiet until started, no browser speed menu) and answers the listening question before any model; a slower voice before the answer is help — a `SLOWER` event saved durably before the voice slows, kept on reload and named beside the first answer in the evidence. Models, a self-check question and the solution illustration (e.g. the repair ladder) appear only after; the new situation has no photo, no voice, no listening question and no translation; an idea for another day appears only at the end, with no reminder. A Ukrainian line says how the recording relates to the photo, because three of the five recordings are not the photographed scene. The voice draft's fingerprint includes the recording, so a changed recording makes an old draft stale; a photo mission's fingerprint is unchanged, so existing drafts stay valid. The credit line (`apps/web/src/ui/CreditLine.tsx`, shared with the media library) now says «власний матеріал проєкту» / «суспільне надбання» instead of raw licence codes. All five lessons are S2-pending drafts: beta builds label them, release builds show none. Not built: the five source-only drafts (their Commons recordings are not imported yet), any judgement of the answer, a reminder.
- **The later task of a live-voice mission was only a suggestion (method `spaced-retrieval`, MEM-01, UIO-08; research #27 §8).** The five audio-visual lessons carry a Finnish later task and review days, but the app ended with «Ідея на інший день … Нагадування не буде». External-source missions already came back on the day their task names; that rule now lives in one place, `packages/domain/src/laterRecall.ts` (`laterRecallDays`, `laterRecallSkill`, `missionRecall`, `recallsOpenToday`, `nextRecallDay`), used by `externalMission.ts` unchanged in behaviour and by `pictureMission.ts` (`pictureRecall`, `pictureRecallsDue`, `nextPictureRecallDay`, `pictureRecallEvidence`, `pictureEarlierTransfer`). A lesson whose later task names its day (3 of 5: «huomenna» = 1, «viikon päästä / kuluttua» = 7; «myöhemmin» or no day stays a suggestion) comes back from that day until answered once: at the top of «Фото-місії», as a «Сьогодні» step (after a due delayed check), in the «План заняття» review block (which now names which kind of mission the recall comes from) and as the nearest day in «Мій прогрес». The recall screen (`apps/web/src/ui/LaterRecallRun.tsx`, now shared by both mission kinds) shows only the Finnish task — no photo, recording, model or earlier answer — keeps the typed text across a reload (`hospodar-yki:web:picture-recall-drafts:v1`, counted with picture missions in «Мої дані» and erased with LEARN data), saves one ungraded record (`<id>-later`, «[own recall N days after the mission, no photo, recording or model]», writing for «Kirjoita …», otherwise speaking) and only then shows the earlier answer beside it. A mission whose record left the bounded history is not rescheduled. Nothing is reminded outside the app; whether it improves delayed Finnish production is not measured.
- **Home said «Виконано місій: 0» after photo, external and practice work (UIO-08, MOT-08).** The line counted only grammar attempts, repeats included, and stopped at the 120-record history. It now reads «Граматичні місії: пройдено N з M · на повторення сьогодні: K»: `missionsFinished` (`packages/domain/src/learner.ts`) counts each offered grammar mission once, from its review card (never evicted) plus the bounded attempts; other work keeps its own counters on the skill, photo and external tiles. A build that offers no grammar missions (release before S2 publication) shows no such line.
- **Photo and live-voice missions belonged to no life place (method `gamification`, IV-REQ-06, RANGE-01).** After «Ринок: числа й ціни» the door of «Магазини та послуги» stayed closed, although Home promises that a door opens after the first own attempt. `apps/web/src/content/pictureMissionPlaces.ts` places all 13 lessons by the situation in their photo (an editorial map beside `EXTERNAL_MISSION_PLACE`, so the lesson files' review hashes stay unchanged; every lesson must be listed). `places.ts` indexes them without a YKI skill, like vocabulary cards: their answers (first, new situation, later recall) open the door and count as own Finnish practice, never keys, and the YKI map of keskitaso themes × skills is unchanged. The place lists them as «Фото-місія A1.3 · …» / «Голос і фото A2.1 · …», opens the mission directly (`PictureMissionScreen initialId`; an unfinished draft still comes first) and, on the named day, its later recall. A row names a photo mission by the first sentence of the photo's description (`missionTitle`): the rest says what to look for, so it waits for the step after the own answer, as the intro promises.
- **«Why now» of a delayed check said «минуло 7, 14 або 30 днів після заняття» (UIO-08).** The app knows the day and what is checked, so Home and the review block of «План заняття» now say it: «настав 7-й день після першої відповіді — читання, письмо, говоріння й граматика», or each day with its own areas when several are open (`dueCheckDays` in `packages/domain/src/today.ts` over `skillRetentionQueue` + `delayedTransferQueue`; Ukrainian wording `checkDaysUk`/`listUk` in `apps/web/src/ui/formatUk.ts`). A session block names only its own checks (a short plan may hold some of today's); with none left open it keeps the general sentence.
- **The exam rehearsal took the focus away at every save (R10-02, EXAM-10).** The attempt screen moved the focus to its heading whenever the exam machine changed state — and saving is a state. Measured at 390 px on the previous build: after a 2.2 s pause to think in a writing task (the draft is saved 1.2 s after the last key) the next words were not entered — the field still held «Hei! Kiitos viestistä. » and the focus sat on the heading; a choice made 714 px down a long reading task threw the page back to its top; the same after a recording was stopped or deleted. The focus now moves only when the place changes (`place` in `ExamScreen.tsx`: another task, the finish question, the time-over notice, the results); saving and autosaving leave it where the learner works. The finish question and the time-over notice take the focus themselves and «Jatka» gives it back to «Lopeta koe». «Poista nauhoite» opens its question with the focus on «Peruuta» (WCAG 3.3.4: Enter pressed twice keeps the recording), «Peruuta» returns it to the button that asked, and after a deletion the notice «Запис видалено…» takes it — never the recording button beside it. Tests: step-focus.spec «EXAM rehearsal keeps the focus with the learner's work…» (fails on the previous `ExamScreen.tsx` at the choice) and exam-voice.spec «E06: a stored recording can be deleted…».
- **A card opened from the end of a long list started in its middle (R10-02).** The app went to the top of the page only when the screen changed; a sub-screen opened inside one screen — a practice card, a masterclass, an external mission, a dictogloss excerpt, a text — kept the list's scroll position. Measured at 390 px: card 118 of 120 opened with its heading 519 px above the screen, the twelfth masterclass 1002 px above, both with the keyboard focus on `<body>`; going back, the list of 120 cards restarted at card 1. `apps/web/src/ui/useSubScreen.ts`, used by the eight list screens: a sub-screen starts at its top with the focus on its heading, and the list comes back at the row that was opened (`data-opens`), in the middle of the screen and in focus. Test: step-focus.spec «a card, a lesson or a mission opened from the end of a long list…» (fails with the hook switched off).
- **After an action the keyboard and the screen reader were left at the top of the document (A11Y-05, R10-02; WCAG 2.4.3).** When the pressed control disappears — a form gives way to its comparison, «Далі» to the next step — and the screen does not place the focus, the browser leaves it on `<body>`. A slow sweep of the whole E2E suite at 390 px (each click followed for 220 ms) counted 671 such events over 214 different actions, and 58 places where one step threw the page back to its top. One rule now covers every screen (`apps/web/src/ui/stepStart.ts`, started once in `App.tsx`): the first line that came in the control's place takes the focus, without scrolling. The rule never puts the focus on a control — a second Enter or Space (an impatient press, Space meant to scroll) must start nothing: not a counted listen, not a recording, not the confirming button of a deletion; a control that came instead is reached through its row, one Tab away. Only the pressed control itself gets the focus back, and only if it was switched off for under five seconds (a save, the test sound, the microphone check) — not after a recording that played. A screen that places the focus itself always wins, and a screen whose content loads after the screen change still gets its heading in focus. Screens place it themselves where a line is better than the rule's guess: the next question (masterclass, delayed checks, dialogue), the comparison after an own answer (dialogue), the phase heading (dictogloss), the word after «Сховати» (word meanings). The same sweep on the code of 19.12 counts 13 such events over 7 actions, and in each the pressed button is still switched off by its own action: the test sound and the microphone check before a rehearsal, saving for offline, a counted recording of the rehearsal, a dictogloss segment — and «Оновити зараз», after which the page reloads. When the action ends the focus is back: on the pressed button (the test sound; the rule gives it back within five seconds) or on the row of the player (the counted recording and the dictogloss segment, each asserted by a test). The three places that were open on 18.12 are closed and asserted: a grammar mission restarted by «Так, відкинути» in its first step starts at its heading (mission.spec, LEARN-07), «Спробувати ще раз» after a recording that failed to load starts the recording with the focus on the player (recording-problem.spec), «Попросити постійне зберігання» lands on the storage status line (storage-health.spec). The E2E suite walks the screens it walks, not every state of the app. Tests: step-focus.spec «inside a step the focus follows what the action brought…» and «the focus rule never puts the focus on a button…» (each fails with the rule, or one of its two halves, switched off). Not tested with a screen reader or on a phone: where VoiceOver and TalkBack put their own cursor after such a focus move is known only from their documentation.
- **Between two questions about a dialogue the learner was thrown above the whole conversation (R10-02, IV2-10).** After every answer and every self-check the focus went to the step's heading; on a phone that is above all the lines of the conversation, and the learner scrolled back down for each question. The comparison now takes the focus after the answer and the next question after the self-check; the optional plan takes it when it opens and the task when it closes. On a wide screen the conversation stays beside the question while the questions are answered (`.split.task-follows`: the conversation keeps its height and scrolls with the page, the question follows), so the line that carries the answer («← тут це сказано») and the comparison are on one screen; a phone keeps one column. The closing line no longer lists «твій план розмови» among the saved things — the plan is never stored; it names «твої репліки у своїй ситуації». Tests: step-focus.spec «dialogue questions on a phone…» and «wide screen (IV2-10): while the dialogue's questions are answered…».
- **A counted listen could be spent on silence (R11-13, R7-10; method `dictogloss`).** Found while closing the last focus gaps. (1) EXAM rehearsal with counted listens: after a recording failed to load, the notice offered «Спробувати ще раз», but a press on the learner's own «Kuuntele äänite (jäljellä 1)» — the obvious button — was refused by the browser at once (the media element stays in its error state until it is loaded anew), after the listen had been counted: the last listen went on silence. The counted button now loads the recording anew itself, the notice says so, and the separate retry button is gone from the counted player (`CountedAudio` in `ExamScreen.tsx`). The rule «a started listen is counted first, so a reload never gives one back» is unchanged. (2) Dictogloss counted a listen at the press: a recording that failed to load spent it without a word (the player had no problem notice at all) and «До письма» then opened the writing step with nothing heard, saved as «after 1 listen»; a double tap spent both listens within a third of a second. A listen is now counted when the segment starts to sound (the media «playing» event), the button is off while the segment is on its way or sounds, a recording that cannot play is named with the shared notice and spends nothing, and after a failed load the same button tries again (`DictoglossRun.tsx`; the domain reducer is unchanged). (3) «Спробувати ще раз» under a LEARN player only cleared the notice; it now loads and starts the recording, as ▶ would, with the focus on the player (`ui/TaskAudio.tsx`). Tests: recording-problem.spec «R11-13 exam, counted listens: after a load that failed…», dictogloss.spec «dictogloss counts a listen only when the segment sounds…», and the extended «a load that fails…» (each fails with its fix removed). Not tested on a real phone or with a real network drop: the failures are simulated by aborting the request.

## 2026-12-19 — media search round: open-licensed photos with their own missions (CURATED-10)

- **14 new Commons photos of Finnish everyday places, each with an ungraded photo mission in its life place.** Licences CC0, CC BY 2.0/4.0, CC BY-SA 3.0/4.0, read from each file's own page; `scripts/validate_visual_assets.py` now accepts any of these with its one canonical deed URL (the app links that deed), checks author and licence agree between `sources.json` and `available.json`, and requires exactly one mission per photo. Missions are listed by level; a short Ukrainian row title (`title_uk`) names the place without answering the first task. Texts were checked by a separate AI language editor (round `2026-12-19-media`, which names its `units`, so a whole-file earlier round never relabels them; `apply_editor_check.py`, `validate_content_publication.py`). **Not done:** 97 open-licensed human recordings are catalogued (`sources/audio/commons-finnish-audio-candidates-2026-12-19.json`) but not downloaded (Commons HTTP 429); YouTube chapters/captions could not be read (consent page) — 17 link-only videos carry title and channel from oEmbed and, where the video shows a model answer, a card note «спершу виконай сам(а)» (LE-01).

## 2026-12-20 — YouTube videos become learning missions in their life places (CURATED-10)

- **What:** 16 Finnish-titled situational videos of `sources/youtube/youtube-catalog.json` (housing costs, salary, hotel reception, coffee-room phrases, sick leave, a job interview, a daily routine, arranging a meeting, introducing oneself, a cold, swapping a shift, being late, dental care, easy news, spelling a name) are external-source missions in `sources/youtube/youtube-video-missions-2026-12.json`: own answer about what was heard → self-check after a second viewing → a new situation without the video → a recall from memory in 1, 3 or 7 days. Nothing is scored. Each lives in its life place of «Моє господарство» (`content/externalMissionPlaces.ts`) and in the missions list under «Відео на YouTube».
- **Link only:** `toExternalMission` accepts a YouTube source only as a plain `https://www.youtube.com/watch?v=<11 chars>` page (no playlist, short link, embed, official YKI material or teacher-page policy); the screen says «Відкрити відео» and «Відео не відкривається». Nothing is embedded or copied (`e2e/external-missions.spec.ts` checks no `audio/video/iframe/embed`).
- **Honest authorship:** the tasks were written from the catalog title, channel and topic tags; the author did not watch the videos, so every first task asks only for what the learner heard («Mainitse vain kuulemasi tiedot»). Videos that show a model answer are not mission sources. `scripts/validate_youtube_video_catalog.py` guards both, plus one mission per video, channel = publisher, one parseable delay.
- **Review:** a separate AI language editor checked the Finnish and Ukrainian texts (round `2026-12-20-video` in `learning/editor-checks.json`, owner rule of 19.12.2026); the missions are in `#review` as the bank «Місії: відео на YouTube». S2 review, watching each video for fit, and chapters/timecodes remain human work.

**20.12.2026 – transport media follow-up (CURATED-09/10, QL-08):** six full CC BY 4.0 publisher-described recordings from Emmi Pollari’s Suomea julkisissa (Kielibuusti), compact local Vorbis, now feed six new A2.1–A2.2 photo/voice missions in the travel place. Existing photo scenes are illustrative. Their source-script excerpts appear only after a durable first answer with attribution and unchecked-alignment note, then the source-free new situation and named-day recall. All responses are ungraded and content remains unchecked/S2-pending, not released. Existing five short phrase candidates remain unshipped as separate lessons. Two B1–B2 external interviews use verified publisher metadata and chapter starts, not downloaded streams. [Search evidence](../sources/audio/SEARCH-ROUND-2026-12-20-TRANSPORT.md).

**21.12.2026 – writing bank by the YKI kind of text (yki-constructive-alignment, QL-03):** `writing-repair-clinic.json` has 37 original tasks (was 10): each of the nine life places has a personal message, a formal message and an opinion (`clinicTaskKind` in `packages/domain/src/writingClinic.ts` maps the stored `genre` to one of the three kinds). «Майстерня письма» lists them in three groups with «пройдено N з M»; a row names its life place. The flow is unchanged: own text first → self-check → issues in another person's draft → model only after → rewrite → new situation without a model; nothing is scored. An AI language editor proofread the 27 new tasks and one corrected explanation (round `2026-12-21-writing`). Not done: the tasks are not levelled against each other, and the learner's own text is not rated (needs human raters).

**21.12.2026 – EXAM-only bank and four more practice sets (TZ-EXAM-06/15, EXAM-11, QL-04):** `learning/exercises/b1/exam-patterns/practice-forms-v2.json` is a bank no LEARN module imports (6 reading texts, 6 listening scripts with recordings, 6 writing tasks, 7 speaking tasks; original, proofread in the language-editor round `2026-12-21-exam`) plus four sets built from it: mini C, D, E and a large rehearsal of 37 tasks. `packages/domain/src/examForms.ts` builds a set's tasks in exam order (reading → listening → writing → speaking), derives each item's task family from what the item is (question type, kind of text, kind of speaking part), and `inspectExamBank` refuses structural defects (a key out of range, a repeated option, an open question without an example answer, an item in two sets, an unused item). New item shapes in the rehearsal: listening true/false and short open answers; a speaking dialogue and «three situations» as one task per turn with the situation kept in view. The set-up screen shows each set's size and coverage and one line for all sets together (13 of 13 task families, 9 of 9 topics); only the large set covers everything, and it is still called a practice rehearsal — its length and timing are not those of the exam. Recordings: `scripts/render_exam_audio.py` synthesises `assets/audio/exam/b1/*.ogg` from the stored scripts (one Piper voice, 16 kHz, CC0 dataset) and stores length, bytes, file hash and script hash in the bank; `--check` and a web test fail when a recording no longer matches its script. Nobody has listened to these recordings (`checked_by_ear: false`). Open answers are never scored; an authored example follows the learner's own answer only after the finish. Not built: a form with verified 2027 length and timing, a second large unseen set, human multi-speaker recordings, calibrated difficulty.

**21.12.2026 – read-aloud recordings of the reading library (comprehensible-input, extensive-reading, read-while-listen-scaffold; QL-02):** `assets/audio/reading-library/` holds one OGG per text of `graded-reading-v1.json` (40 recordings, 55 min, 15.9 MB), synthesized sentence by sentence by `scripts/render_library_audio.py` with the one Piper voice already used for the TTS lessons. `manifest.json` binds each file to the SHA-256 of the printed title and text and of what was actually said; `spoken-forms.json` says how digits, dates, clock times and abbreviations are read (proofread by the AI language editor; the printed, editor-checked texts are untouched). `render_library_audio.py --check` runs in CI (`validate-listening-library.yml`) and fails when a text or a spoken form changes without a new recording, when a file differs from the manifest, or when a stray file appears. In `apps/web` the library offers «Читати одразу» (default, unchanged) or «Спершу послухати»: the text then opens with the recording only (`TaskAudio`, context `library`: learner-started, nothing preloaded), an own one-line note that is neither stored nor judged, and only then the text and the ordinary frozen-first-answer questions; a reading resumed from a draft never starts by ear. After the keys the recording stands beside the text (context `learn-after`) for reading while listening. Answers stay reading evidence; listening itself is recorded nowhere and no listening score comes from it. Every place that offers a recording says «синтетичний голос, один диктор» and that nobody has listened to it. `IMPLEMENTED`: the four «library read-aloud» tests of `readingAudio.test.ts` and the «reading library by ear» E2E. Not done and not claimed: no recording was checked by ear; this is not multi-talker audio and does not replace human recordings of several speakers; no effect on listening comprehension was measured.

**21.12.2026 – the dialogue partner by ear (negotiation-repair-dialogues, comprehensible-input; QL-02):** `assets/audio/dialogues/` holds 39 short recordings (168 s, 1 MB): every speaker-B line of the nine dialogues of `dialogues-v1.json` and the three clarification requests of `negotiation-moves-v1.json`, made by `scripts/render_dialogue_audio.py` with the same single Piper voice; the learner's own lines are never voiced. `manifest.json` binds each file to the SHA-256 of its printed line; `--check` runs in CI. Because one male voice plays every partner, the partner of `ctx-dialog-01` was renamed Marja → Mikko (editor round `2026-12-21-dialogue`). In `apps/web` the dialogue list offers «Текстом» (default, unchanged) or «На слух»: while the conversation runs, the partner's newest line is a recording without its text (`TaskAudio`, context `library`: learner-started, nothing preloaded); the text comes with the learner's own reply, or at once on «Показати текст репліки» — replies are never scored, so the text is not recorded as help. The partner's «I did not understand» is heard the same way. The mode lives on the screen only; the dialogue draft and saved evidence are unchanged. No reply timer was added: timed speaking belongs to the practice exams, not to LEARN. `IMPLEMENTED`: the three «dialogue partner audio» tests of `dialogueAudio.test.ts`, the «dialogue by ear» and «media rules · dialogue by ear» E2E. Not done and not claimed: no recording was checked by ear; one synthetic voice is not several speakers; the partner still says fixed lines, not reactions to what the learner wrote.

**22.12.2026 – a place by exam parts, and listening in parts (gamification, yki-constructive-alignment, evidence-guided-listening; UIO-01, UIO-02, UIO-08):** two changes to how a learner moves through LEARN, neither adds a reward. (1) `placeParts` (`packages/domain/src/places.ts`) groups the quests of a life place into sections in exam order — reading, listening, speaking, writing, then phrase cards and photo/voice/source missions; every quest carries its `part` (`apps/web/src/content/places.ts`). `PlaceScreen` shows per section one quest to start with (a recall due today first, otherwise the first one not finished), the count of own attempts («Ти вже пробував(ла): N з M» — exposure, not a score) and, for a section of more than three quests, the rest under one disclosure; nothing is locked, and an unfolded section stays unfolded for the visit. A place page that listed 37 equal rows now shows at most 12. (2) `listeningParts` (`packages/domain/src/listening.ts`) cuts a LEARN recording only at subtitle cue ends, from the `evidence_fi` quote of each question; a lesson gets parts only when every question has evidence inside exactly one cue, in the order of the recording, and at least two parts result. The four LEARN long lessons qualify (16 quotes added, editor round `2026-12-22-listening`); the two long lessons used by the practice exams never get parts. In `ListeningScreen` the learner may choose «Частинами» before the first answer: the same single player stops by itself at the end of the part with its position kept, the reducer opens the question only after `PART_HEARD` (or with the text open as support, which keeps the answers ungraded), then the recording goes on. Text and keys stay hidden, so the answers are stored as independent first answers exactly as after the whole recording; the draft validator replays the alternation and rejects a question before its part. `IMPLEMENTED`: the four «place parts» and six «parts:» domain tests, the «a place by exam parts» content and E2E tests, the three checkpoint tests of `listeningDraft.test.ts`, and the two «listening in parts» E2E (one with real Chromium playback). Not done and not claimed: no comparison of the two ways of listening on learners; the pause itself tells that the answer was in the part just heard; stops were not checked by ear; one synthetic voice; no video.

**22.12.2026 – «where it is said» for every scripted LEARN recording (evidence-guided-listening; QL-02):** the 36 questions of the nine theme dialogues and nine theme notices now carry `evidence_fi` (in `themes/*.json` and, identically, in `audio-training/index.json`; editor round `2026-12-22-evidence`), so after the own answers their transcript marks each answer and offers «Послухати, де це сказано». The replay start no longer rests on the sentence's share of the whole text: `answerPlaces` takes time anchors (`secondsAtPosition`), and `anchorsFor` (`apps/web/src/content/listening.ts`) supplies the measured sentence starts of a synthetic recording (`assets/audio/tts/harri/sentence-starts.json`, written by `scripts/measure_tts_sentence_starts.py`: every sentence synthesised alone with the same Piper speaker, shares scaled to the real length, a silence of the recording within 0.5 s replaces the prediction — 69 of 193 starts) or the subtitle cue starts of a long lesson. `sentenceStartBefore` no longer takes the full stop of a date («2. marraskuuta») for the end of a sentence. `IMPLEMENTED`: the four «where it is said» tests of `listeningPlaces.test.ts`, two domain tests, the «where it is said, theme recordings» E2E, and `measure_tts_sentence_starts.py --check` in CI (hash binding to transcripts and recordings). Measured, not heard: against the same re-synthesis the replay of the 16 long-lesson quotes now starts 0–1.8 s before the sentence (the old estimate started 0.2 s after it once). Not done and not claimed: nobody checked a start by ear; the LibriVox story has no quotes; no effect on listening was measured.
