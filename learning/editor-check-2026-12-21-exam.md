# Мовна редакторська перевірка: банк пробних іспитів (раунд 2026-12-21-exam)

- **Дата:** 21.12.2026.
- **Файл:** `learning/exercises/b1/exam-patterns/practice-forms-v2.json` — 25 одиниць: 6 текстів для читання, 6 сценаріїв записів для аудіювання, 6 завдань письма, 7 завдань говоріння; і 4 набори, складені з них.
- **Що це за завдання:** оригінальні, написані для цього застосунку; жодного тексту чи запису зі справжнього іспиту. Набори тренувальні: вони не офіційний YKI, обсяг і час не такі, як на іспиті, цифровий формат 2027 не перевірено.
- **Хто перевіряв:** мовний редактор-ШІ (`ai_language_editor`), окремий від автора завдань. Учителя-людину не залучено (рішення власника 20.12.2026).
- **Що перевірено:** фінську мову текстів, сценаріїв і завдань; кожен ключ проти тексту чи сценарію (21 «так / ні», 23 вибори з трьох, 11 прикладів відповіді); чи питання має одну відповідь і чи не відповідає на нього інше питання; чи пункти вимог письма збігаються із завданням; чи репліки розмови логічно йдуть одна за одною; чи заявлені теми й функції наборів справді в них є; українські назви наборів.
- **Результат:** 8 помилок і 35 покращень, застосовано всі. Усі ключі редактор визнав правильними за змістом; два питання перефразовано, щоб відповідь була одна.
- **Записи:** сценарії змінено, тому всі 6 записів синтезовано заново з виправлених текстів (`scripts/render_exam_audio.py`); `script_sha256` у банку — це хеш саме озвученого тексту.

## Помилки

| одиниця | поле | що змінено | причина |
|---|---|---|---|
| ex2-r-asukasilta | text_fi | «Rahaa on vain toiseen vaihtoehtoon» → «Kaupungilla on rahaa vain yhteen vaihtoehtoon» | Після «Toisessa…» («у другому») «toiseen» читається як «лише на другий варіант». |
| ex2-r-asukasilta | q1, варіант-ключ | «Koska rahaa riittää vain toiseen vaihtoehtoon» → «Koska molempia vaihtoehtoja ei voida toteuttaa» | Та сама двозначність у правильному варіанті; тепер це ще й не дослівна цитата. |
| ex2-l-juna-myohassa | сегмент 3 | «Vaihto tapahtuu samalta laiturilta» → «Vaasan juna lähtee samalta laiturilta» | Хибний відмінок: tapahtua відповідає на «де», а не «звідки». |
| ex2-l-juna-myohassa | q5 | «Milloin matkustaja voi hakea korvausta…?» → «Kuinka paljon junan pitää olla perillä myöhässä, jotta…?»; приклад відповіді «Yli tunnin.» | На «milloin» так само правильно відповісти «протягом двох місяців після поїздки». |
| ex2-l-tyoterveys | сегмент 5 | «aamukahdeksasta iltapäiväneljään» → «kello kahdeksasta neljään» | «iltapäiväneljään» — не усталене слово, синтетичний голос його спотворює. |
| ex2-w-sairas-ystava | prompt_fi | «kaupassa käyntiä» → «kaupassakäyntiä» | Пишеться разом (Kielitoimiston sanakirja). |
| ex2-w-naapuri-ja-kukat | prompt_fi | додано «Kerro, milloin olet poissa» | Пункт вимог «matkan ajankohta» був у списку, але не в завданні. |
| ex2-s-poytavaraus | prompt_fi | «perjantai-illaksi» → «perjantaiksi kello 19» | Друга репліка відповідає «Perjantaina kello 19… täyttä», а часу учневі ніхто не називав. |

## Покращення

| одиниця | що змінено |
|---|---|
| 9 варіантів відповіді (terveysasema q1, museoiden-yo q3, keittioapulainen q1, tyoterveys q1 і q4) | Хибні варіанти подовжено: у 19 з 23 питань правильний варіант був найдовший, і його можна було вгадати за довжиною. |
| lajittelu, tyoterveys, opas-savonlinna (сегмент 1) | Імена мовців чоловічі (Markku Laine, Sami Mäkelä, Tuomas): голос у записах один, чоловічий. Жодне питання про імена не питає. |
| terveysasema, museoiden-yo, asukasilta, parvekeremontti | Дати узгоджено з календарем 2027 року (26.2. — п'ятниця, 4.3. — четвер, 15.5. — субота, 7.4. — середа, 7.6. — понеділок). |
| ex2-r-terveysasema | «on auki viimeisen kerran perjantaina» (щоб закритих днів було рівно три); «muuton ajalle» замість «muuttoviikolle» (у тексті й у q1); зворотний дзвінок: медсестра оцінює стан під час дзвінка; «kuvallinen henkilötodistus» (картка Kela не є посвідченням особи). |
| ex2-r-museoiden-yo | «selkokielinen» замість «selkosuomenkielinen» (у тексті й у q4). |
| ex2-r-asukasilta | «englannin ja ukrainan tulkit» — множина: перекладачів двоє. |
| ex2-r-keittioapulainen | «Sinulla pitää olla hygieniapassi»; «pesee ja pilkkoo» замість «esivalmistelee». |
| ex2-r-parvekeremontti | Житлове товариство не встановлює орендну плату: «Vuokralaisten ei tarvitse maksaa korjauksesta taloyhtiölle mitään» (у тексті й у q3, відповідь та сама). |
| ex2-r-puhelimet-koulussa | «Olen opettaja ja kahden koululaisen äiti»; «haluaa tavoittaa lapsensa»; коротший варіант-ключ q1. |
| ex2-l-lajittelu | «tiistaina tai torstaina kello neljästä kuuteen»; небезпечні відходи прибрано (пункт у торговому центрі їх не приймає); q2 питає саме про безкоштовні пакети. |
| ex2-l-juna-myohassa | «Bussi Kokkolasta Pietarsaareen ei sen sijaan odota meitä»; «vaunu numero neljä». |
| ex2-l-pyorakorjaamo | q5 без конструкції «kuultuaan»; «Jos sinulla ei ole kuittia, näytä meille henkilötodistus». |
| ex2-l-menovinkit | «Lippu maksaa…, ja se kannattaa ostaa»; варіант-ключ q1 перефразовано («Koska osa myyjistä ei ota korttia»). |
| ex2-w-matkalaukku | «ei tullut samalla lennolla»; «Kirjoita viesti lentoyhtiön asiakaspalveluun». |
| ex2-w-paivakotipaikka | «se, miksi tarvitsette paikan»; «kysy, voitteko tulla tutustumaan»; пункт вимог «lapsen ikä ja paikan tarve». |
| ex2-w-muovikassit | «kerro, mitä muovikassin sijasta voi käyttää» — формулювання підходить і тим, хто проти заборони. |
| ex2-s-lippukassalla | «Montako lippua tulee yhteensä?»; «Hinta on yhteensä 48 euroa… puhelimeen vai paperisina?» |
| ex2-s-poytavaraus | «Onko mukana lapsia, tai onko jollakulla erityisruokavalio?»; остання репліка питає ім'я для бронювання. |
| ex2-s-kolme-kohtaamista | «kuuntelee musiikkia kovalla äänellä». |
| набір C | Назва «здоров'я й довкілля»; додано тему T02 (житло: оголошення управителя) і функцію F05. |
| набір E | Назву скорочено до «місто й послуги», щоб на телефоні вона вміщалася в один рядок (після вичитки, зміст набору той самий). Додано функцію F04 (повідомлення майстерні й дзвінок службовцю — це «вирішення справи»). |

## Чого редактор не перевіряв

- **Записи на слух.** Голос синтетичний (Piper Harri, 16 кГц, набір даних CC0), і жодна людина записів не слухала. Перевірено лише, що файл відповідає тексту в банку.
- **Складність.** Рівень завдань і наборів між собою не вирівняно й не виміряно на учнях; рівень CEFR ніхто не калібрував.
- **Відповідність іспиту 2027.** Вигляд екрана, таймери, кількість прослуховувань і обсяг справжнього цифрового YKI не підтверджено.
- **Письмо й говоріння учня.** Застосунок їх не оцінює; приклад відповіді є лише для коротких відкритих питань читання й аудіювання.

Примітки редактора без змін: мобільні телефони на уроках у Фінляндії вже обмежує закон (з серпня 2025) — текст лишається правдоподібним, бо йдеться про збирання телефонів і перерви; збирання біовідходів у будинках від п'яти квартир обов'язкове з 2022–2023 років, тож сценарій трохи відстає від сьогодення.
