# Мовна редакторська перевірка: 6 наборів «Відкрий правило сам(а)» (раунд 2026-12-20-corpus)

- **Дата:** 20.12.2026.
- **Файл:** `learning/exercises/b1/grammar/corpus-discovery-v1.json`, набори cd-rektio-ela, cd-partitive-object, cd-kanssa-gen, cd-numeral-par, cd-neg-existential, cd-illative-direction (метод `guided-corpus-discovery`).
- **Джерело речень:** UD Finnish-FTB (FinnTreeBank 1, FIN-CLARIN), CC BY 4.0, коміт `bbf7b93e3af7833d7c03e80044ceb3ef2da6229b`. Речення корпусу не переписано; у реченнях для заповнення одне слово замінено пропуском.
- **Хто перевіряв:** мовний редактор-ШІ (`ai_language_editor`), окремий від автора наборів. Учителя-людину не залучено (рішення власника 20.12.2026).
- **Що перевірено:** кожен ключ і чи є інші правильні форми в тому самому пропуску (оцінка — точний збіг); чи пропуск справді перевіряє правило набору; чи рівно один варіант гіпотези правильний; граматична точність правила (без надмірних узагальнень); точність і природність українських перекладів, нейтральність щодо роду; придатність речень для дорослих учнів.
- **Результат:** 10 помилок, 15 покращень — усі застосовано. Жодне речення корпусу не довелося прибирати.
- **Свідомо не змінено:** у cd-rektio-ela прикметник «hyvästä» у новому реченні вже в елативі, тож відмінок наполовину підказано; справжнє завдання тут — основа (ruoka → ruoa-/ruua-), а перевірка через 7 днів (luopua toivosta) не має такої підказки. У cd-illative-direction приклад «se tuli … kouluun» — розмовне «se» про людину; це реалістичний вхід для YKI. «Lasta» в перевірці набору cd-partitive-object — нерегулярний партитив, який набір не пояснює (його показано в наборі про числа).

## Помилки

| набір | поле | що змінено | причина |
|---|---|---|---|
| cd-rektio-ela | rule_uk | Додано значення дієслів і правило основи (як у генетиві, з чергуванням: kauppa → kaupan → kaupasta) | Учень, який застосував старе правило, писав «ruokasta» і отримував «помилку»; pitää і kertoa вимагають елатива лише в певному значенні. |
| cd-partitive-object | rule_uk | «завжди» звужено до odottaa, pelätä, rakastaa, auttaa; для katsoa, ajatella — повний об'єкт можливий (Katsoin koko elokuvan); прибрано ключ «asiaa» | Надмірне узагальнення; правило містило відповідь на пропуск. |
| cd-partitive-object | new_situation.accepted_alternatives_fi | + «asioita» | «Oletkohan ajatellut asioita tarkemmin?» — природне й правильне, підказка не задає числа. |
| cd-kanssa-gen | new_situation.accepted_alternatives_fi | + «psykiatrien» | Множина з генетивом перед kanssa — правильна. |
| cd-numeral-par | rule_uk | Додано умову «число у словниковій формі» і узгодження (kahdessa tunnissa); прибрано ключ «vuosi → vuotta», замість нього käsi → kättä, kuukausi → kuukautta | Надмірне узагальнення; правило містило відповідь. |
| cd-numeral-par | examples[3].gloss_uk | «схудла» → «моя вага зменшилася» | Переклад вигадував рід мовця. |
| cd-neg-existential | rule_uk | Додано тип «Minulla ei ole autoa», -ta/-tä після довгої голосної, jollei = jos ei, і виняток для відомої речі на початку речення (Kauppa ei ole auki) | Правило не пояснювало ключ «syytä» і заперечення в «jollei». |
| cd-illative-direction | rule_uk | Переписано: основа на -se- у слів на -nen/-us (keskus → keskukseen), -seen лише після основи на довгу голосну (huone → huoneeseen), сильний ступінь в ілативі (kauppa → kauppaan), односкладові h-ілатив; прибрано ключ «eteinen → eteiseen» | Старе правило подавало «-seen» неправильно і не пояснювало сильний ступінь, від якого залежить ключ «eduskuntaan». |
| cd-illative-direction | hypothesis.options_uk | Правильний варіант без «-seen»: «подовжена голосна + n (-aan, -uun, -oon, -een)» | Варіант повторював неправильний аналіз. |
| кілька наборів | gloss_uk / translation_uk | Нейтральні щодо роду переклади: «говорив(ла)», «сходив(ла)», «він(вона)…», «Тобі в дитинстві подобалися машини?» тощо | Українська минулого часу показує рід, якого фінське речення не має. |

## Покращення

| набір | поле | що змінено |
|---|---|---|
| cd-kanssa-gen | rule_uk | Без ключа «lappu → lapun»; приклади äiti → äidin, poika → pojan, множина ystävien kanssa, minun kanssani |
| cd-partitive-object | delayed_check.accepted_alternatives_fi | + «lapsia» (чекаю дітей) |
| cd-neg-existential | new_situation.accepted_alternatives_fi | + «syitä» |
| cd-partitive-object | focus_uk, transfer_prompt_uk, examples[2].gloss_uk | «почуття і дії»; дієслова названо в завданні; tuo = «той» |
| cd-kanssa-gen | new_situation.translation_uk | «ситуація погіршиться … слід було б порадитися» |
| cd-numeral-par | examples[2].gloss_uk, delayed_check.translation_uk, focus_uk | «три рази поспіль»; «передбачила по чотири картоплини»; «у словниковій формі» |
| cd-neg-existential | examples[1].gloss_uk | «У цій околиці» (tällä nurkalla) |
| cd-illative-direction | title_uk, examples[2].gloss_uk, delayed_check.translation_uk | Назва без «-seen»; без «приватного»; «з радістю» (hyvillä mielin) |
| cd-rektio-ela | examples[0].gloss_uk | «на вершковому маслі» (voi) |

## Повторна перевірка двох перекладів

Правило застосунку дозволяє в дужках лише закінчення («говорив(ла)», «наляканий(а)»), тож «прийшов(ла)», «вийшов(ла)» і «він(вона)» з першого виправлення переписано. Той самий редактор перевірив нові переклади:

| набір | поле | стало | причина |
|---|---|---|---|
| cd-illative-direction | examples[1].gloss_uk | «Одного ранку дитина прийшла до школи зовсім налякана.» | «se» тут, найімовірніше, дитина (школа, «ihan peloissaan»). |
| cd-illative-direction | new_situation.translation_uk | «Крадькома виходить у передпокій і тихо відчиняє двері.» | Теперішній час не показує роду; переклад показують лише після відповіді, тож втрата минулого часу прийнятна. |

## Захист від повторення

Тест `packages/domain/test/corpus-discovery.test.ts` тепер падає, якщо ключ або прийнятий варіант відповіді з'являється як слово в правилі, назві, фокусі чи варіантах гіпотези набору.
