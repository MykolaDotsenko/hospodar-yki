# UX / accessibility / interaction evidence

**30.12.2026 — [№27: the frame of an exercise and shorter pages](27-exercise-frame-and-shorter-pages-2026-12.md):** on a phone an open exercise keeps one line above itself, one filled button, and offers the next exercise at the end; the learning page says everything once (3.7 → 2.8 phone screens); counter-evidence included, no direct study of hidden menus found. No learner study.

**30.12.2026 — [№26: how much is done, which level of tasks holds, a check every two weeks](26-progress-level-and-regular-check-2026-12.md):** the count and the level stand apart; a level for reading and listening only, from first answers without help; evidence on monitoring progress with its counter-evidence on dashboards and on short tests. No learner study.

**30.12.2026 — [№25: learning and preparation screens](25-learning-and-preparation-screens-2026-12.md):** one step to do now on the page of every skill, one row per kind of exercise, long lists on their own pages; measured before and after (listening: 13.4 → 3.4 phone screens), evidence on choice and on one path with its counter-evidence. No learner study.

**25.12.2026 — [№24: «Вивчення фінської», one system instead of four](24-learning-page-one-system-2026-12.md):** the learning page measured before and after (4697 → 3134 px on a phone), folding evidence with its counter-evidence. No learner study.

**25.12.2026 — [№23: Home and moving between sections](23-home-and-moving-between-sections-2026-12.md):** measured own screens, visible-menu evidence with its limits, one next step that knows unfinished work and the exam plan. No learner study.

**R10 28.10.2026: [№22 official WCAG 2.2, Android and Finland Traficom research + current HTML/CSS source audit, 20 acceptance gates, real-device QA matrix](22-r10-accessibility-mobile-qa-2026-10.md).** Added [real CSS contrast/mobile usability adjustments](../../app/styles.css) and [EXAM narrow layout](../../app/exam.css), with [12 source-level Node regression checks](../../app/tests/r10-accessibility-contract.test.mjs). **Real TalkBack/VoiceOver/360px render, user sessions and complete WCAG/EN 301 549 compliance NOT TESTED/CERTIFIED**; no scientifically measured Finnish gain.

**R07 28.10.2026 — [№21: active Finnish meaning-first UI, controlled source review, sound/video/gamification counterevidence, seven proposed experiments and 18 acceptance gates](21-r07-meaningful-interactive-finnish-ux-2026-10.md).** [Isolated user-driven multimodal interaction state machine](../../app/r07-interaction-core.mjs) and [15 Node tests](../../app/tests/r07-interaction-core.test.mjs) protect independent answers, transcript access, ungraded speaking/writing and EXAM exclusion. **NOT an active UI, not human-tested, no new media.** Reuses existing UX #18/#20, R05 palette/audio and R06 ranking. Full Android offline 3–4GB stays a planning cap, not an asset target.

**[UX research backlog and study protocol](ux-research-backlog-v1.md)** — no invented participant results.

Datasets: [interactive learning](interactive-visual-learning-v1.json), [multimodal research](multimodal-interaction-evidence-v2.json). Studies: [interactive visual UX](18-interactive-visual-learning-evidence-2026-10.md), [multimodal interactions](20-multimodal-interactive-learning-2026-10.md), [interface flows and requirements](../../docs/15-two-modes-skill-scopes.md).

**Прикладне розширення 26.10.2026:** у чинному [дослідженні №20, §9 — UI/UX → learning outcomes](20-multimodal-interactive-learning-2026-10.md#9-прикладний-аудит-uiux--реальний-результат-навчання-26102026) перевірено 11 джерел (2024–2026): інтерактивні відеопитання, digital feedback, learner control, language games, **новий метааналіз learning dashboards від 7.10.2026** із невеликими й неоднорідними ефектами, а також негативні/спірні findings. Результат: `UIO-01…10` вимог до meaningful learning UI і `UX-I01…04` планів чесного time-matched тестування. **Не** друга база методик; не твердження, що Hospodar уже забезпечив uplift.

Maintain research questions with participant/setting/consent, task scenarios, measured errors/time/completion, accessibility findings and known confounds. Document actual observed UX separately from proposed layouts. No auto-changing UI in EXAM that leaks hints, and do not treat visually engaging behavior as evidence of productive learning.

**New evidence-to-product protocol:** [learning impact evaluation and research ethics](learning-impact-evaluation-protocol.md) supplies a preregistration / controlled comparison / delayed transfer workflow; [cross-domain research agenda](../RESEARCH-PROGRAM.md) provides the intake template. No participant data or uplift is claimed. [Implementation handoff](../../docs/guides/EVIDENCE-TO-UX.md) describes the usable UI contract.
