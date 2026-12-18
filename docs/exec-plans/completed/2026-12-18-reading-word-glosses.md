# Execution plan: word gloss on demand in LEARN reading (method `glosses`, IV2-01)

- **Date / owner:** 18.12.2026, coding agent
- **Status:** DONE_TESTED (code); glossary content S2-pending (human gate)
- **Baseline / PR:** branch `ccr-04ae9bfe-qogfn5`, PR #203
- **Requirement / gates:** `validate_design_traceability.py --next` method `glosses` (P1 87, «no on-demand word gloss inside reading texts»); [UX #20 IV2-01](../../../research/ux/20-multimodal-interactive-learning-2026-10.md) (gloss on demand, one primary gloss, anti-overload, logged as assisted); IV2-AC-14 (after help the result is assisted and never raises unassisted mastery); AGENTS.md: own first answer frozen, no AI content labelled S2-approved, EXAM untouched.
- **Scope:** apps/web reading screen and its draft, `packages/domain/src/reading.ts`, one new S2-pending content bank. **Excluded:** EXAM (never glossed), listening transcripts, dialogues, the combined-gloss controlled variant (IV2-AC-01), any claim of a vocabulary-learning effect.

## Problem and acceptance

A learner reading a B1 text meets a few words that block the gist. The app had a Ukrainian gloss only after the attempt (pictures, phrase cards). The research asks for a gloss on demand — one meaning at a time — that is honestly recorded as support.

Acceptance (each guarded by a test):
1. A glossed term is a whole word or phrase of its own text, marked once (first occurrence), at most 8 per text; the meaning is Ukrainian (Cyrillic, no Finnish letters). Invalid banks fail validation at load.
2. One meaning is shown at a time; the dictionary form only on request; opened meanings are pinned to the bottom of the screen while the text scrolls (phone).
3. From the question on screen when the first gloss is opened, that and every later objective answer is saved `ungraded` with `supported:gloss`; earlier answers stay `scored`. A gloss after all answers changes nothing. Feedback labels supported answers; the «done» message says so.
4. The support record is written to the device draft at once and survives a reload; an impossible record (support from a question not reached, support without an opened word, an unknown word) is refused. Drafts from before glosses still open.
5. The new task (transfer) has no text and no gloss. Release builds show no gloss until its set is published by S2 review; the bank is listed in the reviewer workspace.

## Implementation sequence

| Milestone | Change | Verification | Status |
| --- | --- | --- | --- |
| 1 | `learning/exercises/b1/contextual/reading-glosses-v1.json`: 57 draft glosses for the 9 texts, `pending_S2_teacher_review` | domain test 1 | DONE_TESTED |
| 2 | `reading.ts`: `ReadingGloss`, `glossMarks`/`glossRuns`, validation, `GLOSS` event, `glossFrom`/`glossed`, evidence | `packages/domain/test/reading.test.ts` (+3) | DONE_TESTED |
| 3 | `readingDraft.ts` replay of gloss fields | `apps/web/src/storage/readingDraft.test.ts` (+1) | DONE_TESTED |
| 4 | ReadingScreen: inline gloss buttons, pinned meaning, rule line, supported labels; content join + reviewer bank | `apps/web/e2e/reading.spec.ts` (+1, Chromium, axe) | DONE_TESTED |
| 5 | Traceability (`glosses` gap, IV2-01 → PARTIAL, IV2-AC-14 evidence), ARCHITECTURE note | validators | DONE_TESTED |

## Observations and decisions

- The glosses were drafted with AI assistance outside the learner runtime. They are labelled on screen as a draft not checked by an S2 teacher, and the release channel withholds them. They are not answer keys, but a gloss can help locate an answer — hence the support rule.
- The draft cannot prove *when* a gloss was opened, only that the record is consistent; the screen writes it immediately and accepts the next answer only after a confirmed write.
- Not done here: listening/dialogue glosses, the single-vs-combined controlled variant, any delayed vocabulary outcome (needs a study).
