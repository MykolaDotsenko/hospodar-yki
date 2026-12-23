# YKI keskitaso — practice rehearsals (EXAM only)

**[Two mini compositions](mini-rehearsals-v1.json)** · **[EXAM-only item bank and six sets](practice-forms-v2.json)** · **[Review notes](answer-review-v1.json)** · **[Exam profiles](exam-profiles-v1.json)** · **[official format & example research](../../../../research/yki/13-yki-exam-format-and-real-examples-2027.md)** · **[direct official + Yle links](../../../../research/yki/yki-exam-examples-2026-10.json)**.

All sets are **practice rehearsals**, not completed exam papers or validated digital 2027 mock exams. `apps/web` offers eight of them; the legacy `app/` offers the first two.

- **Mini A and B** ([mini-rehearsals-v1.json](mini-rehearsals-v1.json)): nine tasks each, built by stable IDs from texts and recordings stored elsewhere in `learning/exercises/b1`; LEARN never shows those items.
- **Mini C, D, E and three large sets** ([practice-forms-v2.json](practice-forms-v2.json)): 51 original units used nowhere else. A large set has 37 tasks over all 13 task families, 9 topics and 6 functions; no two large sets share a task.
- **Review notes** ([answer-review-v1.json](answer-review-v1.json)): for each of the 119 reading and listening questions the quote that decides the answer and one Ukrainian sentence why. Shown only after a finished rehearsal.
- Everything is proofread by an AI language editor accepted by the owner (rounds in [editor-checks.json](../../../editor-checks.json)), not by a person. No SOLKI task text or broadcaster recording has been copied.
- Recordings are **one synthetic voice** (Piper Harri), not natural dialogue; nobody has checked them by ear.
- Objective keys are counted after the finish; open answers, writing and speaking stay ungraded. No combined "passed YKI" verdict and no level.

**Validate:** `python3 scripts/validate_yki_exam_research.py` and `python3 scripts/render_exam_audio.py --check` from the repository root.

**Licence distinction:** original training data stay within the repository; external official and Yle samples are stored **as links only** with provenance and rights metadata in `research/yki/yki-exam-examples-2026-10.json`.
