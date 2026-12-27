# YKI keskitaso — practice rehearsals (EXAM only)

**[Two mini compositions](mini-rehearsals-v1.json)** · **[EXAM-only item bank](practice-forms-v2.json)** · **[ten full sets](full-sets/)** · **[list of all sets](exam-sets-v1.json)** · **[Review notes](answer-review-v1.json)** · **[Exam profiles](exam-profiles-v1.json)** · **[official format & example research](../../../../research/yki/13-yki-exam-format-and-real-examples-2027.md)** · **[direct official + Yle links](../../../../research/yki/yki-exam-examples-2026-10.json)**.

All sets are **practice rehearsals**, not completed exam papers or validated digital 2027 mock exams. `apps/web` offers eighteen of them; the legacy `app/` offers the first two.

- **Mini A and B** ([mini-rehearsals-v1.json](mini-rehearsals-v1.json)): nine tasks each, built by stable IDs from texts and recordings stored elsewhere in `learning/exercises/b1`; LEARN never shows those items.
- **Mini C, D, E and three middle sets** ([practice-forms-v2.json](practice-forms-v2.json)): 51 original units used nowhere else. A middle set has 37 tasks over all 13 task families, 9 topics and 6 functions; no two middle sets share a task.
- **Ten full sets** ([full-sets/](full-sets/)): 8 texts and 8 recordings with 33 + 35 questions, 3 texts to write and 5 speaking parts each. The quote that decides an answer (`evidence_fi`) and one Ukrainian sentence why (`why_uk`) stand beside the question. The number of questions is this project's choice, not a confirmed exam rule.
- **Review notes** ([answer-review-v1.json](answer-review-v1.json)): for each of the 119 reading and listening questions of the mini and middle sets the quote that decides the answer and one Ukrainian sentence why. Shown only after a finished rehearsal.
- **Voice** ([exam-voice-v1.json](exam-voice-v1.json)): 178 sentences the simulation says aloud. `node scripts/list_exam_voice.mjs` lists them from the app itself, `scripts/render_brief_audio.py` reads them into `assets/audio/exam-voice/`; a changed instruction fails the unit test until it is proofread and read again.
- **Task labels** ([exam-task-labels-v1.json](exam-task-labels-v1.json)): genre, purpose and level of 239 units, assigned by an AI editor and not calibrated. Loaded by exam code only and shown after a finish.
- Everything is proofread by an AI language editor accepted by the owner (rounds in [editor-checks.json](../../../editor-checks.json)), not by a person. No SOLKI task text or broadcaster recording has been copied.
- Recordings are **one synthetic voice** (Piper Harri; a second speaker is the same voice made higher), not natural dialogue; nobody has checked them by ear.
- Objective keys are counted after the finish; open answers, writing and speaking stay ungraded. No combined "passed YKI" verdict and no level.

**Validate:** `python3 scripts/validate_yki_exam_research.py` and `python3 scripts/render_exam_audio.py --check` from the repository root.

**Licence distinction:** original training data stay within the repository; external official and Yle samples are stored **as links only** with provenance and rights metadata in `research/yki/yki-exam-examples-2026-10.json`.
