# YKI — офіційні відомості, джерела й дослідження формату

**Чотири частини окремо (23.12.2026):** [де люди втрачають бали в читанні, слуханні, письмі й говорінні, що допомагає, що цьому суперечить і що будуємо](26-four-exam-parts-preparation-2026-12.md). Дні іспиту, де складають лише дві частини; дослідження з людьми не проводилося.

**Який вигляд має цифровий тест (25.12.2026):** [що кажуть і показують чотири тренувальні тести OPH, чим від них відрізнялася симуляція і що змінено](29-what-the-digital-yki-test-looks-like-2026-12.md); [запис спостережень](oph-practice-test-observation-2026-12-25.json). Перегляд автоматичний, без людини; живого тесту 2027 року ніхто не бачив.

**Симуляція, яка йде, як день тесту (24.12.2026):** [що про хід тесту сказано офіційно, що відомо лише зі старого тесту, чого не знає ніхто і як це робить застосунок](28-simulation-that-runs-like-the-test-day-2026-12.md).

**Без оцінювача поруч і відкритий симулятор (24.12.2026):** [що допомагає, коли письмо й мовлення нікому оцінити, та які ідеї взято з чужого симулятора YKI без копіювання](27-no-rater-and-open-simulator-2026-12.md).

**E07 writing genre and editor research (29.10.2026):** [source-grounded B1/B2 OPH writing rubric, 3 historically described text families, two real mini prompts and editor failure modes](25-e07-writing-genre-editor-evidence-2026-10.md), [ledger with 12 risks and 10 unpassed release gates](e07-writing-editor-evidence-2026-10.json), [reference-only writing/IME/durable receipt policy](../../app/e07-writing-evidence-policy.mjs) and [12 Node tests](../../app/tests/e07-writing-evidence-policy.test.mjs). **No new S2-approved Finnish task, live editor integration, Inspera UI observation or official grade.**

Ця папка містить **доказові дослідження YKI**, а не несанкціоновану копію офіційного іспиту.

**E06 speaking fidelity research (29.10.2026):** [historical SOLKI speaking families, official OPH/JYU level 3/4, real Web EXAM microphone/durability code risks, human-calibrated feedback and privacy gates](24-e06-speaking-recording-assessment-2026-10.md), [E06 dated evidence with 12 risks / 9 release gates](e06-speaking-evidence-audit-2026-10.json), [reference-only receipt gate](../../app/e06-speaking-evidence-policy.mjs), [12 Node unit cases](../../app/tests/e06-speaking-evidence-policy.test.mjs). **Update 03.11.2026 (E06-C1):** the receipt gate is now live — consented recordings are kept on-device with SHA-256 readback ([exam-voice-store](../../app/exam-voice-store.mjs)); still no Inspera UI inspection, original partner voice or human-rated YKI scores. E05 is separately merged.

**E05 authentic EXAM listening (29.10.2026):** [original natural Finnish listening release study, real 6× long synthetic B1 tracks audit and six proposed scenarios](23-e05-authentic-listening-exam-evidence-2026-10.md), [source/rights/S2 QA ledger](e05-authentic-listening-audit-2026-10.json), [reference-only asset quality and content-hash isolation gate](../../app/e05-listening-asset-gate.mjs) with [12 Node tests](../../app/tests/e05-listening-asset-gate.test.mjs). Existing scientific R05 is reused; **no new recordings, actual human S2 approval, live player integration, Inspera observation or YKI efficacy claimed**.

**E04 timing/source audit (29.10.2026):** [research on historic SOLKI timings vs unknown digital 2027 rules, code risk analysis and required timing state machine](22-e04-digital-timing-session-policy-2026-10.md), [evidence/risk ledger (10 gaps; 15 canonical unknowns)](e04-timing-evidence-2026-10.json), [reference-only pure timing policy](../../app/e04-timing-policy.mjs) and [12 unit tests](../../app/tests/e04-timing-policy.test.mjs). **Update 02.11.2026 (E04-C1):** the practice-timer deadline guard and elapsed watermark are live in EXAM (manual Chromium E2E, not CI); still no official 2027 seconds or Inspera observation. Exact mode remains blocked.

**E03 source-backed construct audit (29.10.2026):** [Research report on YKI item families and communicative validity](21-e03-construct-task-blueprint-2026-10.md) + [13-family derived content gap matrix](e03-construct-task-coverage-audit-2026-10.json). Measured **catalog structure only**: 6 present, 2 partial, 5 absent from current 2×9 minis; NO independent S2 approvals, full 2027 digital item count, human study or official grade. Reuses canonical [13 patterns](yki-official-patterns-v2.json), 9 themes and 6 functions; [Node audit regression](../../app/tests/e03-construct-task-coverage.test.mjs).

**Новий план реалізації EXAM (29.10.2026):** [E01–E16 — дослідження цифрової достовірності, оцінювання та навчального ефекту](exam-e01-e16-research-validation-plan-2026-10.md). Це 16 запланованих work packages із власниками, deliverables та release gates; **не 16 виконаних досліджень, не ручний Inspera-аудит і не готовий full YKI**. Використовує існуючі R01–R12 та F1–F6, не створює паралельного реєстру.

- [01-official-yki-2027.md](01-official-yki-2027.md) — перевірені офіційні анонси й невизначеність формату;
- [13-yki-exam-format-and-real-examples-2027.md](13-yki-exam-format-and-real-examples-2027.md) — типи завдань і джерела прикладів;
- [20-yki-official-complete-audit-2026-10.md](20-yki-official-complete-audit-2026-10.md) — аудит офіційних матеріалів;
- [yki-digital-fidelity-evidence-2026-10.json](yki-digital-fidelity-evidence-2026-10.json) — джерела для claims про цифровий іспит;
- [yki-exam-examples-2026-10.json](yki-exam-examples-2026-10.json), [yki-official-patterns-v2.json](yki-official-patterns-v2.json) — приклади та класифікація;
- [official-yki-deep-audit-v2.json](official-yki-deep-audit-v2.json), [yki-content-sources-2026-10.json](yki-content-sources-2026-10.json) — аудити та метадані.

**R02 official digital 2027 investigation, 28.10.2026:** [розділ R02](20-yki-official-complete-audit-2026-10.md#r02-deep-follow-up--28102026-oph-digital-yki-2027-eight-dates-demos-and-fail-closed-quality-gate) перевіряє 4 прямі Inspera demo URL з OPH, доступність з автоматизованого клієнта (403; **не** доказ реальної недоступності), змішані paper/digital інструкції й повний **8-денний** весняний календар 2027. Реальні поведінка демо/точні digital UI, replay, timer — **не спостережені/не підтверджені**. Датований audit та 15 `unknown` у [канонічному ledger](yki-digital-fidelity-evidence-2026-10.json), перехресні regression checks у [validator](../../scripts/validate_yki_deep_fidelity.py). Жоден JSON-ключ не є доказом відвідування демо; strict 2027 mode лишається blocked.

Реальні зовнішні сторінки/відео YKI/SOLKI знаходяться як **посилання**, не завантажені ролики, у [sources/official/](../../sources/official/README.md). Тренувальні вправи — у [learning/exercises/](../../learning/exercises/README.md).

**Правило:** без офіційного підтвердження не видавати тренувальний симулятор за точну цифрову версію YKI 2027; не оголошувати оцінку B1 офіційною без каліброваного оцінювання.
