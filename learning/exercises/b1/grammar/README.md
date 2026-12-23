# Граматика — авторські вправи та відкриті корпусні приклади

**R08 canonical case/meaning/stem 28.10.2026:** [14 оригінальних завдань](r08-meaning-stems-original-drafts.json) розділяють вибір семантичного відмінка/рекції і творення словоформи (`vesi→vedessä`, `käsi→kädessä`, місце/напрямок/звідки, заперечений/цілісний об'єкт). З 20.12.2026 усі 14 вичитано мовним редактором-ШІ, і учні проходять їх у «Значення → форма» (apps/web). [Науковий протокол №34](../../../../research/pedagogy/34-r08-finnish-case-stems-meaning-transfer-2026-10.md), [ізольований прототип перевірки](../../../../app/r08-grammar-core.mjs), [16 тестів схем/відповідей](../../../../app/tests/r08-grammar-core.test.mjs). Не є реплікою офіційного YKI; повні незалежні writing/speaking відповіді не оцінюються автоматично.

| Файл | Для чого | Правовий статус |
|---|---|---|
| [contextual-cloze.json](contextual-cloze.json) | Наші оригінальні YKI-подібні граматичні вправи | `project_original`; вичитано мовним редактором-ШІ (раунди 19.12 і 20.12.2026, `learning/editor-checks.json`) |
| [rektio-v1.json](../../../../knowledge/dictionaries/b1/rektio-v1.json) | 40 наші моделі дієслівного керування і речень | `project_original`, teacher pending |
| [ftb-frequency-cloze-v1.json](ftb-frequency-cloze-v1.json) | 120 справжніх корпусних речень/пропусків із граматичними тегами | **FIN-CLARIN, CC BY 4.0**, див. нижче; вичитано мовним редактором-ШІ (раунд 19.12.2026) |
| [structured-input-v1.json](structured-input-v1.json) | 10 наборів «Що вирішує закінчення» (метод `structured-input-grammar`): 70 оригінальних речень, у яких значення вирішує одне закінчення → правило → власна форма → свій текст; через 7 днів — нові речення й нова форма до ключів. Речення для розуміння озвучено одним синтетичним голосом ([записи](../../../../assets/audio/structured-input/README.md)) | `project_original`; вичитано мовним редактором-ШІ (раунд `2026-12-22-endings`) |
| [stem-forms-v1.json](stem-forms-v1.json) | 21 набір «Основа слова» (метод `finnish-morph-contrast`): 13 різних слів у наборі — 3 приклади, 6 слів у реченнях, 4 нові слова через 7 днів; закінчення дано, учень змінює основу (kauppa → kaupassa, vesi → vedessä, tavata → tapaan); три набори змішують типи | `project_original`; форми звірено з UD-корпусами фінської, речення з них не взято; вичитано мовним редактором-ШІ (раунд 2026-12-23-stems) |
| [corpus-discovery-v1.json](corpus-discovery-v1.json) | 17 наборів «Відкрий правило сам(а)» (метод `guided-corpus-discovery`): 12 про форму слова й 5 про форму дієслова (`kind: "verb"`); 4 корпусні речення з виділеною формою → власна гіпотеза → правило → нове речення → своє речення; через 7 днів — інше речення до прикладів | **FIN-CLARIN, CC BY 4.0**, див. нижче; вичитано мовним редактором-ШІ (раунди 2026-12-20-corpus і 2026-12-23-discovery) |

## Attribution notice: FinnTreeBank

**FinnTreeBank 1 (FTB1U / UD Finnish-FTB)**, copyright FIN-CLARIN / University of Helsinki; dual license LGPLv3+ **or CC BY 4.0**, цього разу обрано **CC BY 4.0**. Ліцензія: https://creativecommons.org/licenses/by/4.0/ ; джерело: https://github.com/UniversalDependencies/UD_Finnish-FTB та оригінальний `LICENSE.txt`: https://github.com/UniversalDependencies/UD_Finnish-FTB/blob/master/LICENSE.txt. Official license registry: https://www.kielipankki.fi/lic/finntreebank-eng/finntreebank1-dual-license-eng/

Матеріал базується на FIN-CLARIN-анотаціях і прикладах **Iso suomen kielioppi (VISK)** — Auli Hakulinen, Maria Vilkuna, Riitta Korhonen, Vesa Koivisto, Tarja Riitta Heinonen, Irja Alho (2004). **Внесені зміни:** автоматично відібрано 120 речень із `fi_ftb-ud-test.conllu` з урахуванням частотності слів, нормалізовано пробіли перед пунктуацією, приховано одну словоформу, додано метадані та еталон із морфологічної анотації. Всі первинні речення та `source_sent_id` збережені в JSON.

**corpus-discovery-v1.json (20.12 і 23.12.2026):** 102 речення вручну відібрано з `fi_ftb-ud-{train,dev,test}.conllu` (коміт `bbf7b93e3af7833d7c03e80044ceb3ef2da6229b`) за анотованим відмінком і залежністю, потім за побутовою темою й довжиною. Нормалізовано пробіли перед пунктуацією (оригінал у `original_text_fi`); у 34 реченнях для заповнення одне слово замінено пропуском із лемою. Українські переклади, варіанти гіпотез і правила написано для застосунку. Атрибуцію показано на екрані поруч із реченнями.

Допоміжний частотний словник — **Daniel Radice, Yle Uutisten taajuussanakirja, CC BY 4.0**, на основі Yle Finnish News Archive 2011–2024 (© Yle / Kielipankki) і Kotus Nykysuomen sanalista (© Kotus): [права](../../../../knowledge/dictionaries/b1/frequency/README.md).

Речення не мають перевіреного рівня B1, деякі містять книжну лексику або незвичний контекст; `assessment_eligible=false`. Поле `teacher_review` лишається назвою даних для сумісності; учні бачать речення після вичитки мовним редактором-ШІ (рішення власника 20.12.2026).

[Технічна перевірка](../../../../scripts/validate_ftb_corpus_bank.py) гарантує структуру, 8 категорій по 15, незмінність correct answer, ліцензійні поля, **не** мовну природність.
