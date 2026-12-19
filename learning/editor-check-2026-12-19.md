# Перевірка мовним редактором — раунд 2026-12-19

**Хто перевіряв:** мовний редактор-ШІ (роль `ai_language_editor`); перевірку прийняв власник проєкту 19.12.2026. **Це не рецензія викладача фінської як другої мови (S2)**: ні `s2_reviewed`, ні `published` не записано, підпису викладача немає. Коли раунд проводився, реліз показував учням лише завдання, які опублікував S2; за другим рішенням власника того ж дня (19.12.2026) перевірені редактором завдання теж потрапляють у збірку випуску.

**Що перевірено:** фінська мова (правопис, форми, керування, природність), ключі відповідей (одна правильна відповідь, підтверджена текстом), українські пояснення й переклади. **Що не перевірено:** звук записів (лише їхній текст); завдання пробних іспитів (EXAM): зауваження записано, текст не змінено; чернетки R08, бо учням вони не показуються.

**Метод:** увесь навчальний контент (53 файли в 9 частинах) прочитано повністю, без вибірки. У копії для читання заздалегідь було вписано 22 контрольні помилки; рецензенти знайшли їх у кожній частині. Кожну знахідку звірено з текстом у репозиторії, форми — з морфологічним аналізатором Voikko. Пропозиції не приймалися наосліп: в одному місці помилку знайдено, але запропоноване виправлення було хибне, тож його не застосовано.

**Текст, який звучить у записі, не змінювався.** Де помилка є в озвученому тексті, завдання лишилося чернеткою, а потрібен новий запис (див. `unchecked`).

**Позначка:** `editor_check: {schema, round, content_hash}` у кожному перевіреному завданні (`scripts/apply_editor_check.py`). Будь-яка зміна тексту завдання робить хеш недійсним; `scripts/validate_content_publication.py` не пропустить такий стан, доки завдання не перевірять знову або не знімуть позначку.

## Лишилися чернетками (22)

| Файл | Завдання | Причина |
|---|---|---|
| `learning/exercises/b1/grammar/ftb-frequency-cloze-v1.json` | ftb-cloze-002 | Рядок корпусу починається посеред речення (уривок). Учням не пропонується. |
| `learning/exercises/b1/grammar/ftb-frequency-cloze-v1.json` | ftb-cloze-004 | Рядок корпусу починається посеред речення (уривок). Учням не пропонується. |
| `learning/exercises/b1/grammar/ftb-frequency-cloze-v1.json` | ftb-cloze-052 | Рядок корпусу починається посеред речення (уривок). Учням не пропонується. |
| `learning/exercises/b1/grammar/ftb-frequency-cloze-v1.json` | ftb-cloze-054 | Рядок корпусу починається посеред речення (уривок). Учням не пропонується. |
| `learning/exercises/b1/grammar/ftb-frequency-cloze-v1.json` | ftb-cloze-084 | Рядок корпусу починається посеред речення (уривок). Учням не пропонується. |
| `learning/exercises/b1/grammar/ftb-frequency-cloze-v1.json` | ftb-cloze-105 | Рядок корпусу починається посеред речення (уривок). Учням не пропонується. |
| `learning/exercises/b1/grammar/ftb-frequency-cloze-v1.json` | ftb-cloze-113 | Рядок корпусу починається посеред речення (уривок). Учням не пропонується. |
| `learning/exercises/b1/grammar/ftb-frequency-cloze-v1.json` | ftb-cloze-117 | Рядок корпусу починається посеред речення (уривок). Учням не пропонується. |
| `learning/exercises/b1/grammar/ftb-frequency-cloze-v1.json` | ftb-cloze-044 | Речення з корпусу «juhlaviikot keskittyy» — розмовна узгодженість; S2 має вирішити, чи показувати. |
| `learning/exercises/b1/grammar/ftb-frequency-cloze-v1.json` | ftb-cloze-085 | Речення з корпусу «kaikki aiemmin vierailijat» — незвичне формулювання; S2 має вирішити. |
| `learning/exercises/b1/grammar/ftb-frequency-cloze-v1.json` | ftb-cloze-099 | Рідкісне дієслово «parata»; S2 має вирішити, чи воно годиться для рівня. |
| `learning/exercises/b1/themes/03-kaupat-ja-palvelut.json` | 03-kaupat-ja-palvelut-reading-01 | У тексті «lomake, jonka jälkeen» (краще «minkä jälkeen»); текст озвучено, тому не змінено без нового запису. |
| `learning/exercises/b1/audio-training/index.json` | 03-kaupat-ja-palvelut-notice | Той самий текст у записі: потрібен новий запис після виправлення. |
| `learning/exercises/b1/themes/07-tyo.json` | 07-tyo-reading-01 | «alkaa … ja jatkuu kolmena maanantai-iltapäivänä» можна прочитати як чотири заняття, а ключ — три; текст озвучено. |
| `learning/exercises/b1/audio-training/index.json` | 07-tyo-notice | Той самий текст у записі: потрібен новий запис після виправлення. |
| `learning/exercises/b1/audio-long/lessons.json` | b1long-05-taloyhtion-pihatalkoot | У записі речення «jakoivat tehtävät pieniin ryhmiin» (за змістом — «jakautuivat pieniin ryhmiin»); змінити можна лише з новим записом. |
| `learning/exercises/b1/audio-long/human-stories.json` | human-prinsessa-complete | Літературний текст 1900-х років: у заголовку друкованого джерела «PRINSESA»; текст джерела не змінюємо, рішення — за S2. |
| `learning/exercises/b1/high-yield/reading-inference-bank.json` | b1-read-inference-003 | У тексті «Pakettia noutaessa tarvitaan» (правильно «noudettaessa») і «käytettävyydestä» (краще «käyttöajoista»); текст озвучено, тому виправлення — разом із новим записом. |
| `learning/exercises/b1/high-yield/writing-repair-clinic.json` | b1-clinic-007 | Нове завдання, написане після раунду 19.12.2026 тим самим ШІ, що й перевіряв: власний текст не перевіряють самі. Чекає на окрему перевірку. |
| `learning/exercises/b1/high-yield/writing-repair-clinic.json` | b1-clinic-008 | Нове завдання, написане після раунду 19.12.2026 тим самим ШІ, що й перевіряв: власний текст не перевіряють самі. Чекає на окрему перевірку. |
| `learning/exercises/b1/high-yield/writing-repair-clinic.json` | b1-clinic-009 | Нове завдання, написане після раунду 19.12.2026 тим самим ШІ, що й перевіряв: власний текст не перевіряють самі. Чекає на окрему перевірку. |
| `learning/exercises/b1/high-yield/writing-repair-clinic.json` | b1-clinic-010 | Нове завдання, написане після раунду 19.12.2026 тим самим ШІ, що й перевіряв: власний текст не перевіряють самі. Чекає на окрему перевірку. |

## Виправлення (266)

### `learning/exercises/b1/themes/01-mina-ja-taustani.json` (3)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| listening.questions[0#01-mina-ja-taustani-l-q1].explanation_uk | Leo sanoo «työn takia» — työn vuoksi. | Лео каже «työn takia» — тобто через роботу (те саме, що «työn vuoksi»). | мова поля | Finnish sentence in a `_uk` field: the explanation must be written in Ukrainian; the same question is duplicated in learning/exercises/b1/audio-training/index.json, from which the listening screen shows this text to the learner. |
| listening.questions[1#01-mina-ja-taustani-l-q2].explanation_uk | Sanna mainitsee kirjaston. | Санна каже, що група збирається в бібліотеці («kirjastossa»). | мова поля | Finnish sentence in a `_uk` field: the explanation must be written in Ukrainian; the same question is duplicated in learning/exercises/b1/audio-training/index.json, from which the listening screen shows this text to the learner. |
| speaking[1#01-mina-ja-taustani-speaking-02].hint_fi | Kysy esimerkiksi kuinka | Kysy esimerkiksi, kuinka | зміст | Punctuation: a subordinate clause (here an indirect question) is separated from its main clause by a comma. |

### `learning/exercises/b1/audio-training/index.json` (21)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| lessons.0.questions.0.explanation_uk | Leo sanoo «työn takia» — työn vuoksi. | Лео каже «työn takia» — тобто через роботу (те саме, що «työn vuoksi»). | мова поля | Finnish sentence in a `_uk` field: the explanation must be written in Ukrainian; the same question is duplicated in learning/exercises/b1/audio-training/index.json, from which the listening screen shows this text to the learner. |
| lessons.0.questions.1.explanation_uk | Sanna mainitsee kirjaston. | Санна каже, що група збирається в бібліотеці («kirjastossa»). | мова поля | Finnish sentence in a `_uk` field: the explanation must be written in Ukrainian; the same question is duplicated in learning/exercises/b1/audio-training/index.json, from which the listening screen shows this text to the learner. |
| lessons.2.questions.0.explanation_uk | Asukas sanoo «Hana vuotaa edelleen». | Мешканець каже: «Hana vuotaa edelleen» — кран досі протікає. | мова поля | Finnish sentence in a `_uk` field: the explanation must be written in Ukrainian; the same question is duplicated in learning/exercises/b1/audio-training/index.json, from which the listening screen shows this text to the learner. |
| lessons.2.questions.1.explanation_uk | Aika muutettiin neljään iltapäivällä. | Час перенесли на четверту дня (16:00), бо о десятій мешканець на роботі. | мова поля | Finnish sentence in a `_uk` field: the explanation must be written in Ukrainian; the same question is duplicated in learning/exercises/b1/audio-training/index.json, from which the listening screen shows this text to the learner. |
| lessons.4.questions.0.explanation_uk | Tilauksessa oli koko M. | У замовленні був розмір M, а в посилці — L. | мова поля | Finnish sentence in a `_uk` field: the explanation must be written in Ukrainian; the same question is duplicated in learning/exercises/b1/audio-training/index.json, from which the listening screen shows this text to the learner. |
| lessons.4.questions.1.explanation_uk | Asiakaspalvelu lupasi seurantakoodin sähköpostiin. | Служба підтримки пообіцяла надіслати код відстеження на електронну пошту. | мова поля | Finnish sentence in a `_uk` field: the explanation must be written in Ukrainian; the same question is duplicated in learning/exercises/b1/audio-training/index.json, from which the listening screen shows this text to the learner. |
| lessons.6.questions.0.explanation_uk | Työvuoro päättyy seitsemältä, näytös alkaa kuudelta. | Робоча зміна закінчується о сьомій, а сеанс починається о шостій. | мова поля | Finnish sentence in a `_uk` field: the explanation must be written in Ukrainian; the same question is duplicated in learning/exercises/b1/audio-training/index.json, from which the listening screen shows this text to the learner. |
| lessons.6.questions.1.explanation_uk | Sunnuntain näytös on viideltä. | Недільний сеанс починається о п'ятій (17:00). | мова поля | Finnish sentence in a `_uk` field: the explanation must be written in Ukrainian; the same question is duplicated in learning/exercises/b1/audio-training/index.json, from which the listening screen shows this text to the learner. |
| lessons.8.questions.0.explanation_uk | Bussi numero kuusi on nopeampi keskustaan. | Автобусом номер шість до центру можна дістатися швидше. | мова поля | Finnish sentence in a `_uk` field: the explanation must be written in Ukrainian; the same question is duplicated in learning/exercises/b1/audio-training/index.json, from which the listening screen shows this text to the learner. |
| lessons.8.questions.1.explanation_uk | B kertoo: «torin lähellä». | У розмові сказано, що шостий автобус зупиняється «torin lähellä» — біля ринкової площі. | мова поля | Finnish sentence in a `_uk` field: the explanation must be written in Ukrainian; the same question is duplicated in learning/exercises/b1/audio-training/index.json, from which the listening screen shows this text to the learner (the label «B» is also unknown to the learner: one voice, transcript without speaker labels). |
| lessons.12.questions.0.explanation_uk | A sanoo olevansa iltavuorossa klo 14–22. | Той, хто просить помінятися, каже, що має вечірню зміну з 14 до 22. | мова поля | Finnish sentence in a `_uk` field: the explanation must be written in Ukrainian; the same question is duplicated in learning/exercises/b1/audio-training/index.json, from which the listening screen shows this text to the learner (the label «A» is also unknown to the learner: one voice, transcript without speaker labels). |
| lessons.12.questions.1.explanation_uk | B:n pitää kysyä esihenkilöltä. | Колега спершу має запитати керівника («esihenkilö»). | мова поля | Finnish sentence in a `_uk` field: the explanation must be written in Ukrainian; the same question is duplicated in learning/exercises/b1/audio-training/index.json, from which the listening screen shows this text to the learner (the label «B» is also unknown to the learner: one voice, transcript without speaker labels). |
| lessons.4.questions.1.options | Sähköpostin seurantakoodilla | Sähköpostiin tulevalla seurantakoodilla | природність | The genitive «sähköpostin seurantakoodi» means 'the tracking code of the e-mail'; the dialogue says the code is sent to the e-mail («Saatte seurantakoodin sähköpostiin»), and this is the keyed option. |
| lessons.5.questions.1.prompt_fi | Mitä vialliselle tuotteelle pitää ensin tehdä? | Mitä asiakkaan pitää tehdä ensin, jos tuote on viallinen? | природність | Question and keyed answer do not fit: it asks what must be done to the product, but the answer is contacting customer service (the option would then read better as «Ottaa yhteyttä asiakaspalveluun»). |
| lessons.12.questions.0.prompt_fi | Kumman vuoron A haluaa vaihtaa? | Minkä vuoron ensimmäinen puhuja haluaa vaihtaa? | зміст | «A» is only a JSON speaker label: the recording has one synthetic voice and the transcript shown to the learner has no speaker labels, so the learner cannot know who A is; besides, «kumman» presupposes two alternatives but three options are offered. |
| lessons.12.questions.1.prompt_fi | Mitä B tekee ennen päätöstä? | Mitä toinen puhuja tekee ennen päätöstä? | зміст | «B» is only a JSON speaker label: the recording has one synthetic voice and the transcript shown to the learner has no speaker labels, so the learner cannot know who B is. |
| lessons.14.questions.1.explanation_uk | B прийде об 11 | другий співрозмовник прийде приблизно об 11 | пояснення | «B» is a JSON speaker label the learner never sees (one voice, transcript without labels), and the dialogue says «noin yhdeltätoista» — about eleven. |
| lessons.15.questions.1.prompt_fi | Missä lajitteluillan tilaisuus pidetään? | Missä lajitteluilta pidetään? | природність | Tautology: «lajitteluilta» (the text: «järjestää … lyhyen lajitteluillan») is already the event, so «lajitteluillan tilaisuus» is 'the event of the sorting evening'. |
| lessons.17.questions.1.options.0 | Neuvo sähköpostin käytössä | He eivät neuvo sähköpostin käytössä | природність | The options are bare connegative forms (the part after «eivät»); standing alone and capitalised they are identical to 2nd-person imperatives (Neuvo! Selitä! Hoida!), so the learner reads commands; full negative clauses remove the ambiguity (the key stays index 2). |
| lessons.17.questions.1.options.1 | Selitä sähköisiä lomakkeita | He eivät selitä sähköisiä lomakkeita | природність | The options are bare connegative forms (the part after «eivät»); standing alone and capitalised they are identical to 2nd-person imperatives (Neuvo! Selitä! Hoida!), so the learner reads commands; full negative clauses remove the ambiguity (the key stays index 2). |
| lessons.17.questions.1.options.2 | Hoida asiakkaan pankkiasioita | He eivät hoida asiakkaan pankkiasioita | природність | The options are bare connegative forms (the part after «eivät»); standing alone and capitalised they are identical to 2nd-person imperatives (Neuvo! Selitä! Hoida!), so the learner reads commands; full negative clauses remove the ambiguity (the key stays index 2). |

### `learning/exercises/b1/themes/02-koti-ja-asuminen.json` (3)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| listening.questions[0#02-koti-ja-asuminen-l-q1].explanation_uk | Asukas sanoo «Hana vuotaa edelleen». | Мешканець каже: «Hana vuotaa edelleen» — кран досі протікає. | мова поля | Finnish sentence in a `_uk` field: the explanation must be written in Ukrainian; the same question is duplicated in learning/exercises/b1/audio-training/index.json, from which the listening screen shows this text to the learner. |
| listening.questions[1#02-koti-ja-asuminen-l-q2].explanation_uk | Aika muutettiin neljään iltapäivällä. | Час перенесли на четверту дня (16:00), бо о десятій мешканець на роботі. | мова поля | Finnish sentence in a `_uk` field: the explanation must be written in Ukrainian; the same question is duplicated in learning/exercises/b1/audio-training/index.json, from which the listening screen shows this text to the learner. |
| writing[0#02-koti-ja-asuminen-writing-01].prompt_fi | Kerro missä, kuinka kauan ja milloin olet kotona. | Kerro, missä hana on, kuinka kauan se on vuotanut ja milloin olet kotona. | природність | Elliptical to the point of being misread: «missä» and «kuinka kauan» have no clause of their own, so the sentence says 'where, how long and when you are at home', while the required points are the place of the leak, its duration and the visiting times (a comma is also missing after Kerro). |

### `learning/exercises/b1/themes/03-kaupat-ja-palvelut.json` (6)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| chunks[0#03-kaupat-ja-palvelut-chunk-01].example_fi | Tilasin koon M mutta sain L:n. | Tilasin koon M, mutta sain L:n. | зміст | Punctuation: two clauses joined by mutta are separated by a comma (the dialogue of the same file has «Tilasin koon M, mutta paketissa oli koko L»). |
| listening.questions[0#03-kaupat-ja-palvelut-l-q1].explanation_uk | Tilauksessa oli koko M. | У замовленні був розмір M, а в посилці — L. | мова поля | Finnish sentence in a `_uk` field: the explanation must be written in Ukrainian; the same question is duplicated in learning/exercises/b1/audio-training/index.json, from which the listening screen shows this text to the learner. |
| listening.questions[1#03-kaupat-ja-palvelut-l-q2].explanation_uk | Asiakaspalvelu lupasi seurantakoodin sähköpostiin. | Служба підтримки пообіцяла надіслати код відстеження на електронну пошту. | мова поля | Finnish sentence in a `_uk` field: the explanation must be written in Ukrainian; the same question is duplicated in learning/exercises/b1/audio-training/index.json, from which the listening screen shows this text to the learner. |
| speaking[0#03-kaupat-ja-palvelut-speaking-01].hint_fi | Kerro mitä tilasit | Kerro, mitä tilasit | зміст | Punctuation: a subordinate clause (here an indirect question) is separated from its main clause by a comma. |
| listening.questions[1#03-kaupat-ja-palvelut-l-q2].options | Sähköpostin seurantakoodilla | Sähköpostiin tulevalla seurantakoodilla | природність | The genitive «sähköpostin seurantakoodi» means 'the tracking code of the e-mail'; the dialogue says the code is sent to the e-mail («Saatte seurantakoodin sähköpostiin»), and this is the keyed option. |
| reading.questions[1#03-kaupat-ja-palvelut-r-q2].prompt_fi | Mitä vialliselle tuotteelle pitää ensin tehdä? | Mitä asiakkaan pitää tehdä ensin, jos tuote on viallinen? | природність | Question and keyed answer do not fit: it asks what must be done to the product, but the answer is contacting customer service (the option would then read better as «Ottaa yhteyttä asiakaspalveluun»). |

### `learning/exercises/b1/themes/04-kulttuuri.json` (2)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| listening.questions[0#04-kulttuuri-l-q1].explanation_uk | Työvuoro päättyy seitsemältä, näytös alkaa kuudelta. | Робоча зміна закінчується о сьомій, а сеанс починається о шостій. | мова поля | Finnish sentence in a `_uk` field: the explanation must be written in Ukrainian; the same question is duplicated in learning/exercises/b1/audio-training/index.json, from which the listening screen shows this text to the learner. |
| listening.questions[1#04-kulttuuri-l-q2].explanation_uk | Sunnuntain näytös on viideltä. | Недільний сеанс починається о п'ятій (17:00). | мова поля | Finnish sentence in a `_uk` field: the explanation must be written in Ukrainian; the same question is duplicated in learning/exercises/b1/audio-training/index.json, from which the listening screen shows this text to the learner. |

### `learning/exercises/b1/themes/05-matkustaminen.json` (3)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| listening.questions[0#05-matkustaminen-l-q1].explanation_uk | Bussi numero kuusi on nopeampi keskustaan. | Автобусом номер шість до центру можна дістатися швидше. | мова поля | Finnish sentence in a `_uk` field: the explanation must be written in Ukrainian; the same question is duplicated in learning/exercises/b1/audio-training/index.json, from which the listening screen shows this text to the learner. |
| listening.questions[1#05-matkustaminen-l-q2].explanation_uk | B kertoo: «torin lähellä». | У розмові сказано, що шостий автобус зупиняється «torin lähellä» — біля ринкової площі. | мова поля | Finnish sentence in a `_uk` field: the explanation must be written in Ukrainian; the same question is duplicated in learning/exercises/b1/audio-training/index.json, from which the listening screen shows this text to the learner (the label «B» is also unknown to the learner: one voice, transcript without speaker labels). |
| speaking[0#05-matkustaminen-speaking-01].hint_fi | Kysy esimerkiksi ehtiikö | Kysy esimerkiksi, ehtiikö | зміст | Punctuation: a subordinate clause (here an indirect question) is separated from its main clause by a comma. |

### `learning/exercises/b1/themes/07-tyo.json` (8)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| chunks[5#07-tyo-chunk-06].example_fi | Hoitan | Hoidan | форма слова | Consonant gradation t → d in the 1st person singular of hoitaa: hoidan («hoitan» is not a Finnish word form). |
| chunks[5#07-tyo-chunk-06].fi | Hoitan | Hoidan | форма слова | Consonant gradation t → d in the 1st person singular of hoitaa: hoidan («hoitan» is not a Finnish word form; the writing prompt of the same file has «hoidat»). |
| listening.questions[0#07-tyo-l-q1].explanation_uk | A sanoo olevansa iltavuorossa klo 14–22. | Той, хто просить помінятися, каже, що має вечірню зміну з 14 до 22. | мова поля | Finnish sentence in a `_uk` field: the explanation must be written in Ukrainian; the same question is duplicated in learning/exercises/b1/audio-training/index.json, from which the listening screen shows this text to the learner (the label «A» is also unknown to the learner: one voice, transcript without speaker labels). |
| listening.questions[1#07-tyo-l-q2].explanation_uk | B:n pitää kysyä esihenkilöltä. | Колега спершу має запитати керівника («esihenkilö»). | мова поля | Finnish sentence in a `_uk` field: the explanation must be written in Ukrainian; the same question is duplicated in learning/exercises/b1/audio-training/index.json, from which the listening screen shows this text to the learner (the label «B» is also unknown to the learner: one voice, transcript without speaker labels). |
| writing[1#07-tyo-writing-02].prompt_fi | Kerro miksi haluat osallistua ja ehdota | Kerro, miksi haluat osallistua, ja ehdota | зміст | Punctuation: an indirect question embedded in the main clause is separated by commas on both sides. |
| listening.questions[0#07-tyo-l-q1].prompt_fi | Kumman vuoron A haluaa vaihtaa? | Minkä vuoron ensimmäinen puhuja haluaa vaihtaa? | зміст | «A» is only a JSON speaker label: the recording has one synthetic voice and the transcript shown to the learner has no speaker labels, so the learner cannot know who A is; besides, «kumman» presupposes two alternatives but three options are offered. |
| listening.questions[1#07-tyo-l-q2].prompt_fi | Mitä B tekee ennen päätöstä? | Mitä toinen puhuja tekee ennen päätöstä? | зміст | «B» is only a JSON speaker label: the recording has one synthetic voice and the transcript shown to the learner has no speaker labels, so the learner cannot know who B is. |
| speaking[1#07-tyo-speaking-02].prompt_fi | Perustele molempia puolia. | Käsittele molempia puolia ja perustele kantasi. | природність | perustella means to give reasons for a claim or view; «perustella puolia» is not idiomatic — the sides are discussed (käsitellä, tarkastella) and one's own view is justified. |

### `learning/exercises/b1/themes/08-ymparisto.json` (4)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| speaking[0#08-ymparisto-speaking-01].prompt_fi | Kerro mitä tehdään ja kysy | Kerro, mitä tehdään, ja kysy | зміст | Punctuation: an indirect question embedded in the main clause is separated by commas on both sides (the same sentence already has «kysy, voiko»). |
| listening.questions[1#08-ymparisto-l-q2].explanation_uk | B прийде об 11 | другий співрозмовник прийде приблизно об 11 | пояснення | «B» is a JSON speaker label the learner never sees (one voice, transcript without labels), and the dialogue says «noin yhdeltätoista» — about eleven. |
| reading.questions[1#08-ymparisto-r-q2].prompt_fi | Missä lajitteluillan tilaisuus pidetään? | Missä lajitteluilta pidetään? | природність | Tautology: «lajitteluilta» (the text: «järjestää … lyhyen lajitteluillan») is already the event, so «lajitteluillan tilaisuus» is 'the event of the sorting evening'. |
| writing[1#08-ymparisto-writing-02].prompt_fi | Kerro oma kanta ja esimerkki. | Kerro oma kantasi ja anna esimerkki. | природність | With «oma» referring to the addressee, standard Finnish adds the possessive suffix (oma kantasi), as the other prompts do (mielipiteesi, näkemyksesi, oma painotuksesi). |

### `learning/exercises/a1/image-led/lessons.json` (2)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| items[1].scaffold_after_attempt_fi | Haluan maksaa kassalla. | Kaupasta voi ostaa maitoa ja leipää. | зміст | The model shown after the learner's attempt does not answer the second question of the prompt («Mitä siellä voi ostaa?»); compare item 0, where «Torilla voi ostaa ruokaa.» does (the same gap in items[5]: nothing models an answer to «Millainen junamatka olisi mukava?»). |
| items[6].initial_prompt_fi | Mitä rakennusta kuvassa esitetään? | Mikä rakennus kuvassa on? | природність | The passive of esittää with a picture reads as 'which building is being presented/performed in the picture'; the idiomatic questions are «Mikä rakennus kuvassa on?» or «Mitä rakennusta kuva esittää?». |

### `learning/exercises/b1/themes/09-yhteiskunta.json` (4)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| reading.questions[1#09-yhteiskunta-r-q2].options.0 | Neuvo sähköpostin käytössä | He eivät neuvo sähköpostin käytössä | природність | The options are bare connegative forms (the part after «eivät»); standing alone and capitalised they are identical to 2nd-person imperatives (Neuvo! Selitä! Hoida!), so the learner reads commands; full negative clauses remove the ambiguity (the key stays index 2). |
| reading.questions[1#09-yhteiskunta-r-q2].options.1 | Selitä sähköisiä lomakkeita | He eivät selitä sähköisiä lomakkeita | природність | The options are bare connegative forms (the part after «eivät»); standing alone and capitalised they are identical to 2nd-person imperatives (Neuvo! Selitä! Hoida!), so the learner reads commands; full negative clauses remove the ambiguity (the key stays index 2). |
| reading.questions[1#09-yhteiskunta-r-q2].options.2 | Hoida asiakkaan pankkiasioita | He eivät hoida asiakkaan pankkiasioita | природність | The options are bare connegative forms (the part after «eivät»); standing alone and capitalised they are identical to 2nd-person imperatives (Neuvo! Selitä! Hoida!), so the learner reads commands; full negative clauses remove the ambiguity (the key stays index 2). |
| writing[1#09-yhteiskunta-writing-02].hint_fi | aloitus ja päätös | aloitus ja lopetus | вибір слова | For the end of a text the usual pair is aloitus – lopetus; «päätös» is first of all 'decision', which is how a B1 learner will read it in an opinion task. |

### `learning/exercises/b1/high-yield/opinion-argumentation-v1.json` (9)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| items[1#opinion-002].question_uk | Чи варто дорослим продовжувати навчатися? | Чи всім слід вивчати щось нове в дорослому віці? | переклад | The Finnish asks whether EVERYONE should study SOMETHING NEW as an adult (kaikkien, jotakin uutta); the Ukrainian drops both and asks whether adults should 'continue studying'. |
| items[11#opinion-012].question_uk | про добробут | про те, як зберегти сили й не виснажитися | переклад | 'jaksaminen' is having the strength to cope (the repo glossary: jaksaa — мати сили, витримувати); «добробут» is first of all material welfare, so the question reads as being about prosperity. |
| warnings | offical | official | правопис | English misspelling in the metadata warning (not learner-facing). |
| items[10#opinion-011].question_uk | про здоров'я | про своє самопочуття | переклад | 'hyvinvointi' is well-being, which the repo's own theme title renders as «самопочуття» (Terveys ja hyvinvointi — Здоров'я та самопочуття); «здоров'я» is 'terveys'. |
| items[12#opinion-013].required_points_fi | työn rauhaa | työrauhaa | вибір слова | The lexicalised compound is 'työrauha' (peace to work undisturbed); the genitive phrase 'työn rauha' is not idiomatic. |
| items[3#opinion-004].question_uk | Чи корисні спільні заходи мешканців? | Чи мають у житловому товаристві (будинку) бути спільні заходи для мешканців? | переклад | The Finnish asks whether a housing company SHOULD have shared events (pitäisikö … olla); the Ukrainian asks whether such events are useful and drops 'taloyhtiössä'. |
| items[5#opinion-006].question_uk | Чи потрібне обслуговування наживо? | Чи має обслуговування клієнтів бути доступним також особисто (віч-на-віч)? | переклад | 'myös' (also, i.e. besides online service) is lost, and «наживо» means 'live' (broadcast, performance) rather than face to face (kasvokkain). |
| items[6#opinion-007].question_uk | Краще займатися хобі разом чи самостійно? | Що важливіше: займатися хобі разом з іншими чи наодинці? | переклад | 'tärkeämpää' is 'more important', not 'better'; 'yksin' is 'alone' («наодинці», «самому»), while «самостійно» means 'independently'. |
| items[9#opinion-010].question_uk | Чи допомагають подорожі вивчати мови? | Чи важливі подорожі для вивчення мов? | переклад | The Finnish asks whether travelling is IMPORTANT (tärkeää) in language learning; the Ukrainian asks whether it helps. |

### `learning/exercises/b1/masterclasses/lessons.json` (22)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| lessons[0#yki-masterclass-01-reading-deadline].activities[4#transfer].prompt_fi | ilmoittautuminen perjantaihin | ilmoittautuminen perjantaihin asti | природність | A bare illative does not express a deadline; the lesson text itself says 'maanantaihin asti' (or use 'perjantaihin mennessä'). |
| lessons[1#yki-masterclass-02-reading-conditions].activities[2#repair].explanation_uk | Vasta і voidaan — різні логічні оператори. | «Vasta, kun saat sähköpostin» — бронювання підтверджене лише тоді, коли прийде лист; «voidaan periä maksu» — плату можуть стягнути, але не завжди. | пояснення | The explanation is jargon that does not explain the repair, and the word 'vasta' it names does not occur in corrected_fi at all (corrected_fi could keep it: 'Varaus vahvistuu vasta, kun sähköposti tulee.'). |
| lessons[10#yki-masterclass-11-digital-typing].activities[3#response].prompt_fi | ei vahvistettu oikean digitestin UI | ei oikean digitaalisen kokeen käyttöliittymä | природність | English abbreviation 'UI' and English word order; Finnish uses 'käyttöliittymä' with the participle directly before the noun. |
| lessons[2#yki-masterclass-03-listening-gist].activities[2#repair].explanation_uk | Перша спроба — gist, друга — деталі. | Перше прослуховування — суть, друге — деталі. | українська | The English word 'gist' is left untranslated inside a Ukrainian explanation (goal_uk of the same lesson already says «суть»). |
| lessons[2#yki-masterclass-03-listening-gist].activities[3#response].prompt_fi | äänen ymmärtämisen mittaamiseen | puheen ymmärtämisen mittaamiseen | вибір слова | The established term for listening comprehension is 'puheen ymmärtäminen' (the YKI subtest name) or 'kuullun ymmärtäminen'; 'äänen ymmärtäminen' means understanding a sound or a voice. |
| lessons[2#yki-masterclass-03-listening-gist].activities[4#transfer].prompt_fi | Kuuntele tuntematon kirjaston aukioloaikamuutos | Kuuntele sinulle uusi ilmoitus kirjaston aukioloaikojen muutoksesta | природність | One listens to an announcement, not to a 'change'; 'tuntematon … aukioloaikamuutos' is a calque of 'unseen' plus an ad-hoc compound. |
| lessons[3#yki-masterclass-04-listening-purpose].activities[3#response].prompt_fi | Älä käytä tämän demon MCQ-kysymyksiä äänitepisteisiin. | Tämän esimerkkitekstin monivalintakysymykset eivät mittaa äänitteen ymmärtämistä. | природність | Developer jargon in a learner-facing prompt: the English abbreviation 'MCQ' and the invented compound 'äänitepisteisiin' are not standard Finnish (monivalintakysymys). |
| lessons[3#yki-masterclass-04-listening-purpose].goal_uk | відкриту потребу | питання, що лишилося без відповіді | українська | «Відкрита потреба» is a calque of 'open need' and is not idiomatic Ukrainian; the lesson means the customer's remaining question (how to return the coat). |
| lessons[4#yki-masterclass-05-speaking-negotiation].activities[2#repair].corrected_fi | perjantai-iltapäivällä | perjantai-iltapäivänä | форма слова | A time-of-day word with a weekday as the first part of the compound takes the essive in standard Finnish (maanantaiaamuna, perjantai-iltana, perjantai-iltapäivänä); the adessive is common in speech but this is a corrected_fi, which should show the standard form. |
| lessons[4#yki-masterclass-05-speaking-negotiation].activities[3#response].model_fi | Torstai viideltä ei valitettavasti sovi, mutta seitsemältä ehtisin. | Olen torstaina töissä kuuteen asti, joten viideltä en valitettavasti pääse, mutta seitsemältä ehtisin. | зміст | The prompt lists four moves including 'kerro este', but the model never states the obstacle (work until six). |
| lessons[5#yki-masterclass-06-speaking-narrative].activities[3#response].prompt_fi | Kerro kokonainen oma tarinasi harjoitusaikana noin 60–90 sekuntia. Tämä aika ei ole virallinen yleispätevä koeraja. | Kerro oma tarinasi alusta loppuun. Harjoitusaika on noin 60–90 sekuntia; se ei ole kokeen virallinen aikaraja. | природність | The essive 'harjoitusaikana' followed by a bare duration is clumsy and 'koeraja' is a coinage; the normal word is 'aikaraja'. |
| lessons[5#yki-masterclass-06-speaking-narrative].goal_uk | Пов'язана історія | Зв'язна розповідь | українська | «Пов'язаний» means 'related to something'; a coherent narrative is «зв'язна розповідь». |
| lessons[6#yki-masterclass-07-speaking-opinion].activities[1#check-2].question_fi | vastanäkökulma | vastaväite | вибір слова | 'Vastanäkökulma' is not an established word; the same lesson's response prompt uses 'vastaväite' (alternatively 'vastakkainen näkökulma'). |
| lessons[6#yki-masterclass-07-speaking-opinion].activities[3#response].model_fi | Se auttaisi työssäkäyviä ja opiskelijoita. Toisaalta henkilöstökulut voivat nousta. | Ensinnäkin työssä käyvät ihmiset ehtisivät silloin kirjastoon. Lisäksi opiskelijat saisivat rauhallisen lukupaikan. Henkilöstökulut voivat tosin nousta, mutta aukioloaika voisi olla sunnuntaisin lyhyempi. | зміст | The prompt asks for two reasons and an answer to one counter-argument; the model gives a single reason and only names the counter-argument without answering it. |
| lessons[7#yki-masterclass-08-writing-formal].activities[3#response].model_fi | Vastaan sähköpostitse. | Minut tavoittaa sähköpostitse. | природність | The task asks how the writer can be reached; 'Vastaan sähköpostitse' says 'I reply by e-mail' and gives no contact information. |
| lessons[7#yki-masterclass-08-writing-formal].activities[3#response].prompt_fi | Kirjoita alkuperäinen huoltopyyntö omilla sanoilla, sisällytä neljä pakollista kohtaa. Sanaohje on vain harjoittelua varten. | Kirjoita huoltopyyntö alkuperäisestä tilanteesta omin sanoin ja käsittele kaikki neljä pakollista kohtaa. Sanaohje on vain harjoittelua varten. | природність | Two imperatives joined by a bare comma, 'omilla sanoilla' without the possessive suffix (omin sanoin / omilla sanoillasi), and 'sanaohje' is not an established word (sanamääräohje / ohjeellinen sanamäärä). |
| lessons[8#yki-masterclass-09-writing-informal].activities[3#response].model_fi | Nähdäänkö sunnuntaina kolmelta tai maanantaina illalla? | Nähdäänkö sunnuntaina kolmelta vai maanantaina illalla? | вибір слова | The prompt says to ask WHICH of the two times suits; a question that asks to choose between alternatives takes 'vai', while 'tai' only asks whether either one is possible. |
| lessons[8#yki-masterclass-09-writing-informal].title_fi | Viestin uusi aika ystävälle | Viesti ystävälle: uusi tapaamisaika | природність | The genitive makes the title mean 'the message's new time for a friend'; the intended meaning is a message to a friend proposing a new time. |
| lessons[9#yki-masterclass-10-puhekieli-register].activities[0#check-1].question_fi | Mitä mä en kerkee tarkoittaa? | Mitä ”mä en kerkee” tarkoittaa? | зміст | A cited expression has to be set off with quotation marks; without them the sentence parses as 'What don't I have time to mean?'. |
| lessons[9#yki-masterclass-10-puhekieli-register].activities[3#response].model_fi | koska on vielä töissä | koska hänellä on vielä töitä | вибір слова | 'Mul on vielä töitä' = 'minulla on vielä töitä' (still has work to do), not 'is still at work'; the model also leaves out the learner's own reply that the prompt asks for ('vastaa luontevasti itse'). |
| notes_uk | незалежний перенос | самостійне перенесення | українська | «Перенос» in the sense of 'transfer' is a Russianism; Ukrainian uses «перенесення» (this is an author note, probably not learner-facing). |
| yki-masterclass-08-writing-formal.activities.3.prompt_fi |  Sanaohje on vain harjoittelua varten. |  | зміст | «Sanaohje» — незрозуміле слово; у вправі немає жодної підказки слів чи обсягу |

### `learning/exercises/b1/high-yield/paraphrase-drills.json` (25)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| items[0#b1-par-001].explanation_uk | Muuttaa aukioloaikoja ei tarkoita sulkea liikettä. | «Aukioloajat muuttuvat» означає, що змінюються години роботи, а не що заклад зачиняється. | мова поля | Finnish text in a `_uk` field: the explanation shown under «Чому» must be Ukrainian. The Finnish is also clumsy (bare infinitives as subject and complement). |
| items[1#b1-par-002].explanation_uk | Ei tarvitse = osallistuminen ilman ilmoittautumista. | «Ei tarvitse» = не обов'язково: взяти участь можна й без попереднього запису. | мова поля | Finnish text in a `_uk` field: the explanation shown under «Чому» must be Ukrainian. |
| items[10#b1-par-011].explanation_uk | Välttää = pyrkiä olemaan tekemättä; ei välttämättä täydellinen kielto. | «Välttää» = намагатися не робити чогось; це не обов'язково повна заборона. | мова поля | Finnish text in a `_uk` field: the explanation shown under «Чому» must be Ukrainian. |
| items[11#b1-par-012].explanation_uk | Ehto: vahvistusta ei saada, toiminta: yhteydenotto. | Умова: підтвердження не надійшло; дія: звернутися до служби підтримки. | мова поля | Finnish text in a `_uk` field: the explanation shown under «Чому» must be Ukrainian. |
| items[12#b1-par-013].explanation_uk | Remontin ajaksi ilmaisee ajallista sulkemista. | «Remontin ajaksi» означає тимчасове закриття — на час ремонту. | мова поля | Finnish text in a `_uk` field: the explanation shown under «Чому» must be Ukrainian. The Finnish also uses the wrong word: «ajallinen» means temporal, not temporary (tilapäinen). |
| items[13#b1-par-014].explanation_uk | Vain ajanvarauksella = ilman varattua aikaa ei pääse. | «Vain ajanvarauksella» = без попереднього запису не приймуть. | мова поля | Finnish text in a `_uk` field: the explanation shown under «Чому» must be Ukrainian. |
| items[14#b1-par-015].explanation_uk | Arviolta on arvio, arkipäivä ei ole sama kuin kalenteripäivä. | «Arviolta» — це приблизна оцінка, а «arkipäivä» (будній день) — не те саме, що календарний день. | мова поля | Finnish text in a `_uk` field: the explanation shown under «Чому» must be Ukrainian. |
| items[15#b1-par-016].explanation_uk | Mahdollisista muutoksista kertoo vain toteutuvista muutoksista. | «Mahdollisista muutoksista» — ідеться лише про зміни, які справді відбудуться. | мова поля | Finnish text in a `_uk` field: the explanation shown under «Чому» must be Ukrainian. |
| items[16#b1-par-017].explanation_uk | Järjestäjän toimesta tarkoittaa järjestäjän tekemää peruutusta. | «Järjestäjän toimesta» означає, що захід скасовує сам організатор. | мова поля | Finnish text in a `_uk` field: the explanation shown under «Чому» must be Ukrainian. |
| items[17#b1-par-018].explanation_uk | Vuoksi ilmaisee syytä. | «Vuoksi» вказує на причину. | мова поля | Finnish text in a `_uk` field: the explanation shown under «Чому» must be Ukrainian. |
| items[18#b1-par-019].explanation_uk | Korkeintaan = enintään, ei vähintään. | «Korkeintaan» = «enintään» (щонайбільше), а не «vähintään» (щонайменше). | мова поля | Finnish text in a `_uk` field: the explanation shown under «Чому» must be Ukrainian. |
| items[19#b1-par-020].explanation_uk | Jälkeen ilmaisee myöhemmän ajankohdan. | «Jälkeen» вказує на пізніший момент — після події. | мова поля | Finnish text in a `_uk` field: the explanation shown under «Чому» must be Ukrainian. |
| items[2#b1-par-003].explanation_uk | Viimeistään kertoo takarajan, ei käsittelypäivää. | «Viimeistään» називає останній день подання, а не день розгляду заяви. | мова поля | Finnish text in a `_uk` field: the explanation shown under «Чому» must be Ukrainian. |
| items[20#b1-par-021].explanation_uk | Perustiedot = vähän osaamista ennestään. | «Perustiedot» = базові знання: дещо вже треба вміти. | мова поля | Finnish text in a `_uk` field: the explanation shown under «Чому» must be Ukrainian. |
| items[21#b1-par-022].explanation_uk | Ilmoittautumisjärjestys = aikaisemmat ennen myöhempiä. | «Ilmoittautumisjärjestys» = хто записався раніше, той раніше й отримує місце. | мова поля | Finnish text in a `_uk` field: the explanation shown under «Чому» must be Ukrainian. |
| items[22#b1-par-023].explanation_uk | Jatkuvat = eivät lopu. | «Jatkuvat» = тривають, не минають. | мова поля | Finnish text in a `_uk` field: the explanation shown under «Чому» must be Ukrainian. |
| items[23#b1-par-024].explanation_uk | Valittaa kirjallisesti määräajassa ei tarkoita rajoittamatonta suullista valitusta. | Оскаржити письмово у визначений строк — не те саме, що скаржитися усно будь-коли. | мова поля | Finnish text in a `_uk` field: the explanation shown under «Чому» must be Ukrainian. |
| items[3#b1-par-004].explanation_uk | Maksuton peruutus vaatii riittävän aikaisen toiminnan. | Безкоштовне скасування можливе лише тоді, коли зробити це достатньо завчасно. | мова поля | Finnish text in a `_uk` field: the explanation shown under «Чому» must be Ukrainian. |
| items[4#b1-par-005].explanation_uk | Poikkeuksellisesti = ei tavalliseen tapaan. | «Poikkeuksellisesti» = як виняток, не так, як зазвичай. | мова поля | Finnish text in a `_uk` field: the explanation shown under «Чому» must be Ukrainian. |
| items[5#b1-par-006].explanation_uk | Kannattaa on suositus, ei ehdoton velvollisuus. | «Kannattaa» — це порада («варто»), а не суворий обов'язок. | мова поля | Finnish text in a `_uk` field: the explanation shown under «Чому» must be Ukrainian. |
| items[6#b1-par-007].explanation_uk | Siirretty myöhemmäksi tarkoittaa uuden aloituksen olevan myöhemmin. | «Siirretty myöhemmäksi» означає, що початок перенесли на пізніший час. | мова поля | Finnish text in a `_uk` field: the explanation shown under «Чому» must be Ukrainian. |
| items[7#b1-par-008].explanation_uk | Jos / mikäli ilmaisee ehtoa. | «Jos» і «mikäli» виражають умову. | мова поля | Finnish text in a `_uk` field: the explanation shown under «Чому» must be Ukrainian. |
| items[8#b1-par-009].explanation_uk | Ilmeni vika = havaittiin ongelma. | «Ilmeni vika» = виявилася несправність, тобто помітили проблему. | мова поля | Finnish text in a `_uk` field: the explanation shown under «Чому» must be Ukrainian. |
| items[9#b1-par-010].explanation_uk | -n luvalla asettaa ehdon. | Конструкція «-n luvalla» (з чийогось дозволу) ставить умову. | мова поля | Finnish text in a `_uk` field: the explanation shown under «Чому» must be Ukrainian. |
| items[3#b1-par-004].source_fi | kaksi päivää ennen tapahtumaa | viimeistään kaksi päivää ennen tapahtumaa | ключ / однозначність | The keyed paraphrase says «vähintään kaksi päivää aikaisemmin», but the source has no limiting word and literally names one point in time; in a drill about exact meaning the source should carry the limit (viimeistään). |

### `learning/exercises/b1/high-yield/speaking-reaction-bank.json` (43)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| items[0#b1-react-001].feedback_uk | Älä vastaa pelkästään «ei käy»; esitä vaihtoehto. | Не відповідай лише «ei käy»; запропонуй інший варіант. | мова поля | Finnish text in a `_uk` field: the advice shown under «Порада» must be Ukrainian. |
| items[0#b1-react-001].objective_uk | Kiitä, kerro este ja pyydä iltapäiväaikaa. | Подякуй, скажи, що тобі заважає, і попроси час по обіді. | мова поля | Finnish text in a `_uk` field: the goal shown under «Мета» before the learner's own attempt must be Ukrainian (in Finnish it also hands the learner wording for the answer). |
| items[1#b1-react-002].feedback_uk | Yleinen epätarkka vastaus: «On puhelin». | Поширена неточна відповідь: «On puhelin». | мова поля | Finnish text in a `_uk` field: the advice shown under «Порада» must be Ukrainian. |
| items[1#b1-react-002].objective_uk | Selitä, mistä kuitti löytyy, ja kysy hyväksytäänkö se. | Поясни, де в тебе чек, і запитай, чи його приймуть. | мова поля | Finnish text in a `_uk` field: the goal shown under «Мета» before the learner's own attempt must be Ukrainian (in Finnish it also hands the learner wording for the answer). The Finnish also lacks the comma before «hyväksytäänkö». |
| items[10#b1-react-011].feedback_uk | Mielipide tarvitsee perustelun. | Думку треба обґрунтувати. | мова поля | Finnish text in a `_uk` field: the advice shown under «Порада» must be Ukrainian. |
| items[10#b1-react-011].objective_uk | Esitä näkökulma, hyöty ja ongelma. | Вислови свою думку, назви перевагу й проблему. | мова поля | Finnish text in a `_uk` field: the goal shown under «Мета» before the learner's own attempt must be Ukrainian (in Finnish it also hands the learner wording for the answer). |
| items[11#b1-react-012].feedback_uk | «Ehkä» merkitsee epävarmuutta, joten kysy äläkä oleta. | «Ehkä» означає непевність, тому запитуй, а не припускай. | мова поля | Finnish text in a `_uk` field: the advice shown under «Порада» must be Ukrainian. |
| items[11#b1-react-012].objective_uk | Selitä kiire, kysy vaihtoehdosta, älä vaadi mahdotonta takuuta. | Поясни, чому це терміново, запитай про інший варіант, не вимагай неможливої гарантії. | мова поля | Finnish text in a `_uk` field: the goal shown under «Мета» before the learner's own attempt must be Ukrainian (in Finnish it also hands the learner wording for the answer). |
| items[12#b1-react-013].feedback_uk | Älä väitä varmaksi epäselvää tietoa. | Не подавай непевну інформацію як точну. | мова поля | Finnish text in a `_uk` field: the advice shown under «Порада» must be Ukrainian. |
| items[12#b1-react-013].objective_uk | Selitä omin sanoin ja kysy, tarvitseeko hän lisäapua. | Поясни своїми словами й запитай, чи потрібна ще допомога. | мова поля | Finnish text in a `_uk` field: the goal shown under «Мета» before the learner's own attempt must be Ukrainian (in Finnish it also hands the learner wording for the answer). |
| items[13#b1-react-014].feedback_uk | Olennaista on varmistaa jatkotoimi. | Головне — з'ясувати, що буде далі. | мова поля | Finnish text in a `_uk` field: the advice shown under «Порада» must be Ukrainian. |
| items[13#b1-react-014].model_answer_fi | mistä mahdollisesta muutoksesta ilmoitetaan? | miten mahdollisista muutoksista ilmoitetaan? | вибір слова | As written the question asks «about which possible change will there be an announcement», not how the speaker will be informed, which the item's objective requires; the interrogative must be miten/missä and the changes plural. |
| items[13#b1-react-014].objective_uk | Varmista uusi ajankohta ja miten saat tiedon. | З'ясуй новий час і те, як тебе повідомлять. | мова поля | Finnish text in a `_uk` field: the goal shown under «Мета» before the learner's own attempt must be Ukrainian (in Finnish it also hands the learner wording for the answer). |
| items[14#b1-react-015].feedback_uk | Lupausta hinnasta ei saa keksiä. | Не вигадуй обіцянки щодо ціни. | мова поля | Finnish text in a `_uk` field: the advice shown under «Порада» must be Ukrainian. |
| items[14#b1-react-015].objective_uk | Kysy jatkamisen hinnasta ja menettelystä. | Запитай, скільки коштує продовження і як його оформити. | мова поля | Finnish text in a `_uk` field: the goal shown under «Мета» before the learner's own attempt must be Ukrainian (in Finnish it also hands the learner wording for the answer). |
| items[15#b1-react-016].feedback_uk | Älä päättele automaattista oikeutta korvaukseen. | Не роби висновку, що тобі автоматично належить компенсація. | мова поля | Finnish text in a `_uk` field: the advice shown under «Порада» must be Ukrainian. |
| items[15#b1-react-016].objective_uk | Kysy korvaavaa reittiä ja lipun voimassaolosta. | Запитай про інший маршрут і про те, чи дійсний твій квиток. | мова поля | Finnish text in a `_uk` field: the goal shown under «Мета» before the learner's own attempt must be Ukrainian (in Finnish it also hands the learner wording for the answer). The Finnish also mixes two governments after kysy (partitive «reittiä», elative «voimassaolosta»). |
| items[16#b1-react-017].feedback_uk | Älä pidä paikkaa varmana, jos ryhmä on täysi. | Не вважай, що місце гарантоване, якщо група повна. | мова поля | Finnish text in a `_uk` field: the advice shown under «Порада» must be Ukrainian. |
| items[16#b1-react-017].objective_uk | Kysy jonosta tai toisesta ryhmästä. | Запитай про чергу або про іншу групу. | мова поля | Finnish text in a `_uk` field: the goal shown under «Мета» before the learner's own attempt must be Ukrainian (in Finnish it also hands the learner wording for the answer). |
| items[17#b1-react-018].feedback_uk | Kysy tarkasti mitä tarvitset. | Запитуй точно про те, що тобі потрібно. | мова поля | Finnish text in a `_uk` field: the advice shown under «Порада» must be Ukrainian. The Finnish also lacks the comma before «mitä». |
| items[17#b1-react-018].objective_uk | Kysy käytännön apua ja tarvittavista tiedoista. | Попроси практичної допомоги й запитай, які дані потрібні. | мова поля | Finnish text in a `_uk` field: the goal shown under «Мета» before the learner's own attempt must be Ukrainian (in Finnish it also hands the learner wording for the answer). The Finnish also mixes two governments after kysy (partitive «apua», elative «tiedoista»). |
| items[2#b1-react-003].feedback_uk | Pelkkä «okei» ei tunnista ongelmaa eikä tarjoa ratkaisua. | Саме лише «okei» не показує, що ти зрозумів(ла) проблему, і не пропонує рішення. | мова поля | Finnish text in a `_uk` field: the advice shown under «Порада» must be Ukrainian. |
| items[2#b1-react-003].model_answer_fi | en tiennyt että musiikki | en tiennyt, että musiikki | правопис | Punctuation: a subordinate että-clause is separated from its main clause with a comma. |
| items[2#b1-react-003].objective_uk | Pahoittele ja sovi konkreettinen ratkaisu. | Вибачся й домовся про конкретне рішення. | мова поля | Finnish text in a `_uk` field: the goal shown under «Мета» before the learner's own attempt must be Ukrainian (in Finnish it also hands the learner wording for the answer). The Finnish also has wrong government: sopia jostakin → «sovi konkreettisesta ratkaisusta». |
| items[3#b1-react-004].feedback_uk | Älä lupaa, jos et voi tulla. | Не обіцяй, якщо не можеш прийти. | мова поля | Finnish text in a `_uk` field: the advice shown under «Порада» must be Ukrainian. |
| items[3#b1-react-004].objective_uk | Kerro kohteliaasti ettei sovi ja ehdota vaihtoehto. | Ввічливо скажи, що тобі не підходить, і запропонуй інший варіант. | мова поля | Finnish text in a `_uk` field: the goal shown under «Мета» before the learner's own attempt must be Ukrainian (in Finnish it also hands the learner wording for the answer). The Finnish also lacks the comma before «ettei» and needs the partitive «ehdota vaihtoehtoa». |
| items[4#b1-react-005].feedback_uk | Kysyminen ei tarkoita, että kirjasto varmasti suostuu. | Запитати — ще не означає, що бібліотека обов'язково погодиться. | мова поля | Finnish text in a `_uk` field: the advice shown under «Порада» must be Ukrainian. |
| items[4#b1-react-005].objective_uk | Tiedustele syy ja vaihtoehtoinen ratkaisu. | Запитай про причину й про інший можливий вихід. | мова поля | Finnish text in a `_uk` field: the goal shown under «Мета» before the learner's own attempt must be Ukrainian (in Finnish it also hands the learner wording for the answer). The Finnish also needs the partitive after tiedustella («Tiedustele syytä ja vaihtoehtoista ratkaisua»). |
| items[5#b1-react-006].feedback_uk | Kohteen nimen toisto ei riitä kysymykseksi. | Просто повторити назву місця — це ще не запитання. | мова поля | Finnish text in a `_uk` field: the advice shown under «Порада» must be Ukrainian. |
| items[5#b1-react-006].objective_uk | Kysy sopivasta pysäkistä tai vaihdosta. | Запитай, на якій зупинці вийти або де пересісти. | мова поля | Finnish text in a `_uk` field: the goal shown under «Мета» before the learner's own attempt must be Ukrainian (in Finnish it also hands the learner wording for the answer). |
| items[6#b1-react-007].feedback_uk | Vältä yhtä epämääräistä lausetta, kuten «suomi tärkeä». | Уникай одного розпливчастого речення на зразок «suomi tärkeä». | мова поля | Finnish text in a `_uk` field: the advice shown under «Порада» must be Ukrainian. |
| items[6#b1-react-007].objective_uk | Anna kaksi käytännön syytä ja tuleva tavoite. | Назви дві практичні причини й мету на майбутнє. | мова поля | Finnish text in a `_uk` field: the goal shown under «Мета» before the learner's own attempt must be Ukrainian (in Finnish it also hands the learner wording for the answer). |
| items[7#b1-react-008].feedback_uk | Älä jätä vastausta avoimeksi, jos tehtävä vaatii sopimista. | Не залишай відповідь відкритою, якщо завдання вимагає домовитися. | мова поля | Finnish text in a `_uk` field: the advice shown under «Порада» must be Ukrainian. |
| items[7#b1-react-008].objective_uk | Kieltäydy ajasta, mutta hyväksy idea ja ehdota myöhempää aikaa. | Відмовся від запропонованого часу, але підтримай ідею й запропонуй пізніший час. | мова поля | Finnish text in a `_uk` field: the goal shown under «Мета» before the learner's own attempt must be Ukrainian (in Finnish it also hands the learner wording for the answer). |
| items[8#b1-react-009].feedback_uk | Selkeä kuvaus erottaa aikaisemman toimen ja nykytilan. | Чіткий опис розрізняє те, що вже зроблено, і те, що відбувається зараз. | мова поля | Finnish text in a `_uk` field: the advice shown under «Порада» must be Ukrainian. |
| items[8#b1-react-009].objective_uk | Kerro tehdyt toimet ja nykyinen ongelma. | Розкажи, що ти вже зробив(ла) і в чому проблема зараз. | мова поля | Finnish text in a `_uk` field: the goal shown under «Мета» before the learner's own attempt must be Ukrainian (in Finnish it also hands the learner wording for the answer). |
| items[9#b1-react-010].feedback_uk | Käyntiaika on sovittava, ei vain kerrottava estettä. | Про час візиту треба домовитися, а не лише сказати, що заважає. | мова поля | Finnish text in a `_uk` field: the advice shown under «Порада» must be Ukrainian. |
| items[9#b1-react-010].objective_uk | Ehdota oikea aika, vahvista yhteystapa. | Запропонуй час, який тобі підходить, і домовся про спосіб зв'язку. | мова поля | Finnish text in a `_uk` field: the goal shown under «Мета» before the learner's own attempt must be Ukrainian (in Finnish it also hands the learner wording for the answer). |
| items[0#b1-react-001].stimulus_fi | Vastaanottaja: | Hoitaja: | вибір слова | vastaanottaja means the addressee/recipient (of a letter, parcel, message); the person who answers at a clinic is a hoitaja or vastaanottovirkailija (cf. «Kuntosalin vastaanotto sanoo» in react-015). |
| items[10#b1-react-011].model_answer_fi | Toisaalta keskustelu voi olla vaikeampaa, jos kaikki pitävät mikrofonin kiinni. | Toisaalta keskustelu voi olla vaikeampaa, jos kaikki pitävät mikrofonin kiinni. Siksi minusta olisi hyvä yhdistää etä- ja lähiopetusta. | зміст | The third function shown to the learner as «what should have been said» is «kysy tai ehdota sopivaa jatkoa», but this model neither asks nor proposes anything (16 of the 18 models do). |
| items[17#b1-react-018].transfer_prompt_fi | Sähköisen palvelun kirjautuminen epäonnistuu. | Kirjautuminen sähköiseen palveluun epäonnistuu. | керування | kirjautua takes the illative (kirjautua palveluun) and its verbal noun keeps it; a genitive before an intransitive verbal noun reads as the one who logs in. |
| items[4#b1-react-005].transfer_prompt_fi | vaikka järjestelmä näyttää sen saatavaksi | vaikka järjestelmän mukaan se on saatavilla | природність | näyttää is not normally used with a translative complement («näyttää jonkin joksikin»), and availability is expressed with saatavilla/saatavana, not «saatavaksi». |
| items[6#b1-react-007].model_answer_fi | Tavoitteeni on myös käyttää suomea arjessa itsenäisemmin. | Tavoitteeni on myös käyttää suomea arjessa itsenäisemmin. Harjoitellaanko kurssilla paljon puhumista? | зміст | The third function shown to the learner as «what should have been said» is «kysy tai ehdota sopivaa jatkoa», but this model neither asks nor proposes anything (16 of the 18 models do). |

### `learning/exercises/b1/high-yield/writing-repair-clinic.json` (5)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| items[2#b1-clinic-003].model_fi | Voin toimittaa tilausnumeron tarvittaessa. | Voin toimittaa tilausnumeron tarvittaessa. Minut tavoittaa parhaiten sähköpostitse. | зміст | The item's `required` checklist (shown to the learner and ticked in the self-check) includes «yhteystapa», but the model names no way of contacting the writer; add one to the model or drop the point from `required` (the prompt itself does not ask for it). |
| items[4#b1-clinic-005].issues[0].why_uk | Tykkään + mistä? «kirjastosta». | Дієслово tykätä вимагає елатива (mistä?): «tykkään kirjastosta». | мова поля | The explanation has no Ukrainian at all, only a Finnish formula; the rule it states (tykätä + elative) is correct. |
| items[0#b1-clinic-001].feedback_uk | всі три умови завдання | всі умови завдання | зміст | The item has four `required` points (the screen shows «4 пункти завдання» and a four-point self-check), so «три умови» contradicts the count the learner sees. |
| items[1#b1-clinic-002].prompt_fi | saako tehtäviin palautetta | saako tehtävistä palautetta | керування | The standard government of palaute is the elative (saada/antaa palautetta jostakin); the item's own model uses it («palautetta kirjoitustehtävistä»). |
| items[3#b1-clinic-004].model_fi | Minulle tuli este perjantaiaamuksi, enkä valitettavasti pääse sovittuun aamuvuoroon. | Minulla on perjantaiaamuna lääkäriaika, enkä valitettavasti pääse sovittuun aamuvuoroon. | зміст | The task says «kerro este lyhyesti» and `required` lists «este», but the model only says that an obstacle came up without saying what it is, so it does not show the learner how to give the reason. |

### `learning/exercises/b1/high-yield/peer-review-prompts-v1.json` (2)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| text | jotta ymmärsit sen | ennen kuin ymmärsit sen | текст | A jotta-clause of purpose takes the conditional (jotta ymmärtäisit); with a past indicative a native writer would use «ennen kuin ymmärsit sen» or «ymmärtääksesi sen». |
| text | Mitkä yksi tai kaksi sanaa tai muotoa tarkistaisit? Merkitse ne vain. | Mitä sanoja tai muotoja tarkistaisit (yksi tai kaksi)? Merkitse ne, älä korjaa. | текст | Plural «mitkä» with «yksi tai kaksi sanaa» is clumsy, and «Merkitse ne vain» reads as the permissive «go ahead and mark them» rather than «only mark» (uk: «Лише познач»). |

### `learning/exercises/b1/scenarios/whole-task-v1.json` (2)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| text | Я пояснив(ла) проблему й відколи вона. | Я пояснив(ла) проблему й сказав(ла), відколи вона триває. | текст | Incomplete sentence: a noun object is coordinated with a clause that has no verb («відколи вона»); note also that the step's condition does not ask since when. |
| text | не зможеш на свою зміну | не зможеш вийти на свою зміну | текст | The infinitive is missing: «не зможеш» + a directional phrase needs a verb (вийти/прийти). |

### `learning/exercises/b1/contextual/dialogues-v1.json` (6)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| items[3#ctx-dialog-04].questions[0#ctx-dialog-04-q1].prompt_fi | Millä päivällä | Minä päivänä | форма слова | A day as a time adverbial is in the essive (minä päivänä, torstaina — as the model answer "Torstaina." shows); the adessive päivällä means 'in the daytime', and "Millä päivällä on…" is not a possible question (the adessive pattern belongs to viikko: millä viikolla). |
| items[4#ctx-dialog-05].turns[2].intent_uk | Висловь | Вислови | українська | Ukrainian spelling: ь is never written after a labial (в); the imperative of висловити is вислови (pl. висловіть). |
| items[5#ctx-dialog-06].turns[4].text_fi | ehtisinkö paikalle vasta puoli kolmelta? | voisinko tulla paikalle vasta puoli kolmelta? | вибір слова | Wrong verb for the function: ehtiä = 'to make it in time', so the -kO question asks the receptionist whether the speaker herself would arrive only at 14.30, which is illogical and does not say what intent_uk says («запитай, чи можна прийти лише о пів на третю»). A request for a later time needs voisinko tulla / sopiiko, että tulen (or the statement "ehdin paikalle vasta puoli kolmelta"). |
| items[1#ctx-dialog-02].questions[1#ctx-dialog-02-q2].prompt_fi | Milloin käynti lopulta sovittiin? | Milloin huoltomies lopulta tulee? | природність | "Milloin … sovittiin" asks when the agreement was made (answer: during this call), not the time the visit was agreed for, which is what the key gives ("Perjantaina kello neljän jälkeen."); ask for the agreed time (Mille päivälle käynti sovittiin? / Milloin huoltomies tulee?). |
| items[1#ctx-dialog-02].situation_uk | до обслуговуючої компанії | до компанії з обслуговування будинку | українська | Calque with an active participle in -уючий (обслуговуючий), which standard Ukrainian avoids; use a noun phrase (компанія з обслуговування будинку) or обслуговувальна компанія. |
| items[5#ctx-dialog-06].turns[2].text_fi | Työvuoroni muuttui enkä pääse | Työvuoroni muuttui, enkä pääse | зміст | Punctuation: two coordinated main clauses with no shared constituent (different subjects) are separated by a comma, also before -kä — as the pack itself does in "…ilman ilmoittautumista, eikä osallistuminen maksa mitään". |

### `learning/exercises/b1/contextual/reading-glosses-v1.json` (1)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| items[3#gloss-ctx-reading-04-culture].glosses[1].base_uk | kengät — взуття | kenkä — черевик (мн. kengät — взуття) | глоса | base_uk is meant to give the dictionary form: kengät is the nominative plural, the dictionary form is kenkä (Voikko: kengät → BASEFORM kenkä; sisäliikuntakengät → sisäliikuntakenkä). |

### `learning/exercises/b1/contextual/reading-pack-v1.json` (4)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| items[2#ctx-reading-03-services].speaking_transfer_fi | Kirjoitat asiakaspalveluun | Soitat asiakaspalveluun | зміст | Modality mismatch: this is the speaking transfer (the app asks for spoken replies), yet the situation tells the learner to write; every other speaking transfer is a spoken situation (Soitat…, Kysyt…, Kerrot…, Selität…), and the writing transfer is a separate field. |
| items[2#ctx-reading-03-services].title_fi | Vastaus rikkoutuneesta tuotteesta | Vastaus reklamaatioon | природність | vastaus governs the illative (vastaus johonkin); with the elative the title reads as 'an answer from the broken product', and the text speaks of a device that "ei toiminut normaalisti", not of a broken one. |
| items[8#ctx-reading-09-society].speaking_transfer_fi | Kirjoitat opistolle | Soitat opiston neuvontaan | зміст | Modality mismatch: a speaking transfer that tells the learner to write (same problem as in ctx-reading-03-services); the text itself offers the phone ("ota yhteyttä opiston neuvontaan puhelimitse"). |
| items[8#ctx-reading-09-society].text_fi | ei pidä maksaa ennen kuin saat | ei pidä maksaa, ennen kuin saat | зміст | Punctuation: a subordinate clause is separated from its main clause by a comma; with the conjunction ennen kuin the comma is placed before the whole expression. |

### `learning/exercises/a1/audio-visual/lessons.json` (9)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| source_only_practice_drafts[2].transfer_prompt_uk | спитай як справи | спитай, як справи | українська | Punctuation: a subordinate clause (indirect question) is separated by a comma. |
| items[1].first_task_uk | Продавця не зрозуміло: спочатку самостійно відповідай. | Ти не розумієш продавця: спершу відповідай самостійно та ввічливо. | українська | "Продавця не зрозуміло" is not a normal Ukrainian construction (не зрозуміло does not govern an accusative object), and the twin's "kohteliaasti" (politely) is lost. |
| items[3].transfer_task_uk | робочий графік і ввічлива невизначеність | на роботі питають про зручний час наради: скажи, що ще не знаєш, і пообіцяй перевірити | переклад | The Finnish twin is about a suitable meeting time (kokousaika), not a work schedule, and the required promise to check (lupaat tarkistaa) is missing. |
| source_only_practice_drafts[0].repair_prompt_fi | sanotaanko ilmaus annettaessa jotakin vai kiitokseen vastattaessa | sanotaanko ilmaus silloin, kun annetaan jotakin, vai silloin, kun vastataan kiitokseen | природність | Register/level clash: temporal clause equivalents (annettaessa, vastattaessa) are formal written Finnish far above this A1.3 item; a kun-clause says the same at learner level. |
| source_only_practice_drafts[1].independent_task_uk | Послухай привітання і сформулюй відповідь. | Послухай привітання. О якій порі дня його вживають? Напиши власну відповідь. | переклад | The Finnish twin asks a concrete question (Mihin aikaan päivästä sitä voi käyttää?); it is lost, and "сформулюй відповідь" reads as "reply to the greeting" - a different task. |
| source_only_practice_drafts[1].transfer_prompt_uk | вітаєш реєстратуру медичного центру | привітайся з реєстратором медичного центру і спитай, де реєструватися | переклад | One greets a person, not "реєстратуру", and the second half of the Finnish task (kysy, mistä löydät ilmoittautumisen) is missing. |
| source_only_practice_drafts[3].transfer_prompt_fi | Älä väitä allergiaa | Älä väitä olevasi allerginen | керування | väittää takes an että-clause or a participial construction (väittää olevansa ...), not a bare noun object; "väittää allergiaa" is a calque of "claim an allergy". |
| source_only_practice_drafts[4].repair_prompt_fi | Ei missään tapauksessa on hyvin vahva; Valitettavasti se ei sovi on usein kohteliaampi | ”Ei missään tapauksessa” on hyvin vahva; ”Valitettavasti se ei sovi” on usein kohteliaampi | зміст | Expressions that are quoted and used as the subject need quotation marks; without them the sentence reads as ungrammatical ("... tapauksessa on hyvin vahva") and a beginner cannot see where the quoted phrase ends. |
| source_only_practice_drafts[4].transfer_prompt_fi | Naapuri ehdottaa myöhäisillan kovaa meteliä. | Naapuri ehdottaa äänekkäitä juhlia myöhään illalla. | природність | Grammatical but semantically odd: nobody "proposes loud noise"; name the activity (juhlat, musiikin soittaminen). The Ukrainian twin (пропонує галас увечері) copies the same oddity. |

### `sources/audio/oph-adult-spoken-finnish-2026-10.json` (13)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| items[10#oph-health-sleep].mission.independent_prompt_fi | luku 19:n ensimmäinen keskustelu | luvun 19 ensimmäinen keskustelu | форма слова | With a noun followed by an identifying number the noun is inflected, not the numeral (luvun 19, luvussa 19); the same catalog writes it correctly in "Kuuntele luvun 2 tilanne". |
| items[2#oph-bus-route-guide].mission.reflection_uk | між записаним і розмовним фінським | між літературною та розмовною фінською | українська | Gender and word choice: "фінська (мова)" is feminine in Ukrainian, so the masculine "фінським" is a calque of Russian "финским (языком)"; "записаним" (recorded) is the wrong word for the standard/written variety (літературна, писемна). |
| items[5#oph-neighbor-repair-water].mission.reflection_uk | чи зрозуміло кому й коли повідомляють | чи зрозуміло, кому й коли повідомляють | українська | Punctuation: the subordinate clause "кому й коли повідомляють ..." must be separated from "чи зрозуміло" by a comma. |
| items[6#oph-messages-phone-plan].mission.independent_prompt_fi | luku 4:n ensimmäinen keskustelu | luvun 4 ensimmäinen keskustelu | форма слова | With a noun followed by an identifying number the noun is inflected, not the numeral (luvun 4, luvussa 4, sivulla 5); the same catalog writes it correctly in "Kuuntele luvun 2 tilanne". |
| items[7#oph-messages-write-contact].mission.independent_prompt_fi | miten sinuun voi vastata | miten sinulle voi vastata | керування | vastata takes the allative for the person answered (vastata jollekulle); the illative sinuun belongs to "ottaa yhteyttä sinuun" - two constructions are mixed (alternative: miten sinuun saa yhteyden). |
| items[1#oph-everyday-health-center].mission.independent_prompt_fi | Kuuntele Terveyskeskuksessa. | Kuuntele äänite ”Terveyskeskuksessa”. | природність | A track title in the inessive without quotation marks reads as a place adverbial ("Listen at the health centre"); mark it as a title (the same bare-title pattern: Kuuntele Kurssivaraus. / Kuuntele Reittiopas.). |
| items[11#oph-health-doctor].mission.delayed_recall_prompt_fi | Muistele viikon kuluttua kaksi kohteliasta tarkentavaa kysymystä. | Muistele viikon kuluttua kahta kohteliasta tarkentavaa kysymystä. | форма слова | Object case: muistella is an irresultative verb whose object is normally in the partitive - the sister catalog writes "Muistele huomenna kolmea hyödyllistä ilmaisua"; if a total object is meant, use "Palauta mieleesi kaksi ...". |
| items[3#oph-bus-ask-driver].mission.reflection_uk | Не вгадуй цифри автобуса. | Не вгадуй номер автобуса. | українська | Word choice: a bus has a "номер"; "цифри автобуса" is not idiomatic Ukrainian. |
| items[3#oph-bus-ask-driver].source_note_uk | Назви зупинки є | Назви зупинок є | українська | Number mismatch: plural "назви" with singular "зупинки" - either "Назви зупинок є ..." or "Назва зупинки є ...". |
| items[4#oph-neighbor-first-meeting].mission.reflection_uk | відміть обмеження доступності | зазнач, що запис недоступний | українська | "відмітити" in the sense "to note, to mention" is a calque of Russian "отметить" (standard: зазначити, занотувати); "обмеження доступності" is also bureaucratic for a learner note. |
| items[8#oph-shopping-payments].source_note_uk | Плейлист відкрий до сторінки з учительськими відповідями. | Спершу відкрий плейлист, а сторінку з учительськими відповідями — лише після власної спроби. | українська | "відкрий до сторінки" is ambiguous (reads as "open up to the page"); the intended order - playlist first, answer page only after the attempt - should be said outright. |
| items[9#oph-shopping-delivery].mission.delayed_recall_prompt_fi | tee uusi puhelu | soita uusi harjoituspuhelu | природність | Collocation: a phone call is made with soittaa (soittaa puhelu); "tehdä puhelu" is an anglicism (make a call) that a Finnish teacher would rephrase. |
| items[9#oph-shopping-delivery].source_note_uk | Ціни не заучувати, перевір слухом. | Ціни не заучуй — перевір їх на слух. | українська | The idiom is "перевірити на слух" (not the instrumental "слухом"), and the sentence mixes an infinitive with an imperative. |

### `sources/learning/a2-b1-verified-source-missions-2026-10.json` (4)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| items[3#vierko2-write-email].mission.independent_prompt_fi | kerro milloin se kuuluu ja pyydä | kerro, milloin se kuuluu, ja pyydä | правопис | Punctuation: a subordinate clause (here an indirect question) is separated from its main clause by a comma on both sides; the catalogs do this everywhere else (Kysy, miten hän voi, ja ehdota ...). |
| items[6#civic-service-question].source_note_uk | Відкрий VIERKO 2 суспільний модуль. | Відкрий у VIERKO 2 суспільний модуль. | українська | The preposition is missing: two bare noun phrases cannot both depend on "відкрий" (the neighbouring notes have "Відкрий у VIERKO 2 частину 1", "У VIERKO 2 відкрий частину 3"). |
| items[3#vierko2-write-email].mission.independent_prompt_fi | Selitä häiritsevä ääni | Kuvaile häiritsevää ääntä | вибір слова | selittää means to explain (a reason); a sound is described: kuvailla + partitive. |
| items[4#health-need-verbs].mission.reflection_uk | Перевір граматичну конструкцію з матеріалом | Звір граматичну конструкцію з матеріалом | українська | "перевірити щось з чимось" is not Ukrainian government; checking against a source is "звірити з" (the OPH catalog has "Звір лише після власної відповіді") or "перевірити за". |

### `sources/audio/authentic-dialogues-2026-10.json` (5)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| items[0#kielibuusti-public-transport-2024].mission.independent_prompt_fi | Kuuntele yksi kuudesta äänitteestä julkisesta liikenteestä. | Kuuntele yksi kuudesta julkista liikennettä käsittelevästä äänitteestä. | природність | Two consecutive elatives with different functions (one of a set + topic) are hard to parse; a native writer puts the topic before the noun. |
| items[0#kielibuusti-public-transport-2024].mission.reflection_uk | у якому контексті її використають | у якому контексті її вживають | українська | The perfective future "використають" does not fit a general statement about usage; the present tense (вживають / використовують) is needed. |
| items[0#kielibuusti-public-transport-2024].mission.transfer_prompt_fi | Bussi on myöhässä ja et tiedä, kelpaako lippusi. | Bussi on myöhässä, etkä tiedä, kelpaako lippusi. | природність | A negative clause is normally joined with -kä (etkä, as in "Olet bussissa etkä kuule ..."), not with "ja et", and coordinated main clauses with different subjects take a comma. |
| items[2#kielibuusti-hotel-reception-2026].mission.transfer_prompt_fi | Saavut hotelliin ja huoneesi varaus ei näy. | Saavut hotelliin, mutta huonevaraustasi ei löydy. | природність | "huoneesi varaus ei näy" is unidiomatic (huonevaraus; varausta ei löydy / varaus ei näy järjestelmässä), the contrast calls for mutta, and main clauses with different subjects take a comma. |
| items[3#kielibuusti-puhutsa-2026].mission.reflection_uk | Не вигадуй прикладів зі звуку | Не вигадуй прикладів, яких не було у відео | українська | "приклади зі звуку" is unclear Ukrainian; the intended meaning is "do not invent examples that you did not actually hear". |

### `learning/exercises/b1/grammar/ftb-frequency-cloze-v1.json` (3)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| ftb-cloze-070.lemma_fi | minä | me | ключ / однозначність | Корпус дає лему однини (FTB), а відповідь — множина; підказка (minä)/(sinä) веде учня до неправильної форми |
| ftb-cloze-077.lemma_fi | minä | me | ключ / однозначність | Корпус дає лему однини (FTB), а відповідь — множина; підказка (minä)/(sinä) веде учня до неправильної форми |
| ftb-cloze-080.lemma_fi | sinä | te | ключ / однозначність | Корпус дає лему однини (FTB), а відповідь — множина; підказка (minä)/(sinä) веде учня до неправильної форми |

### `knowledge/dictionaries/b1/contextual-chunks-v1.json` (15)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| ctx-environment-009.meaning_uk | екологічніший варіант | екологічний варіант | переклад | ympäristöystävällinen — звичайний ступінь, не вищий (вищий: ympäristöystävällisempi) |
| ctx-environment-009.retrieval_prompt_uk | «екологічніший варіант» | «екологічний варіант» | переклад | та сама підказка в тексті завдання |
| ctx-environment-009.context_uk | Велосипед часто є екологічнішим варіантом. | Їзда на велосипеді — часто екологічний варіант. | переклад | pyöräily = їзда на велосипеді; звичайний ступінь |
| ctx-travel-010.meaning_uk | дістатися до місця призначення | знайти дорогу до місця призначення | переклад | löytää perille = знайти дорогу; «дістатися» — це päästä perille |
| ctx-travel-010.retrieval_prompt_uk | «дістатися до місця призначення» | «знайти дорогу до місця призначення» | переклад | та сама підказка в тексті завдання |
| ctx-travel-010.context_fi | Löydänkö perille ilman autoa? | Löydänkö perille ilman karttaa? | вибір слова | знайти дорогу не залежить від авто; з ilman autoa природно päästä perille |
| ctx-travel-010.context_uk | Чи зможу я дістатися туди без автомобіля? | Чи знайду я дорогу туди без карти? | переклад | переклад нового прикладу |
| ctx-housing-001.context_uk | Я повідомила про несправність обслуговуючу компанію. | Я повідомила про несправність компанію, яка обслуговує будинок. | українська | активний дієприкметник на -уючий — калька |
| ctx-functions-003.context_uk | Я не погоджуюся з цього питання. | У цьому питанні я не погоджуюся. | українська | «погоджуватися з» потребує орудного відмінка |
| ctx-work-004.meaning_uk | зміна робочої зміни | обмін робочими змінами | українська | тавтологія «зміна … зміни»; vaihtaminen тут — обмін |
| ctx-work-004.retrieval_prompt_uk | «зміна робочої зміни» | «обмін робочими змінами» | українська | та сама підказка в тексті завдання |
| ctx-work-004.context_uk | про зміну робочої зміни | про обмін робочими змінами | українська | та сама тавтологія |
| ctx-services-004.meaning_uk | повернути кошти | отримати гроші назад | переклад | saada rahat takaisin — отримати назад; «повернути кошти» читається як palauttaa rahat |
| ctx-services-004.retrieval_prompt_uk | «повернути кошти» | «отримати гроші назад» | переклад | та сама підказка в тексті завдання |
| ctx-functions-013.context_fi | voin tulla tiistaina sen sijaan | voin sen sijaan tulla tiistaina | природність | sen sijaan стоїть після особового дієслова, а не в кінці речення |

### `knowledge/dictionaries/b1/rektio-v1.json` (5)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| rektio-018.example_fi | Selvisin | Selviydyin | вибір слова | Selvisin — форма дієслова selvitä; заголовне дієслово selviytyä має форму selviydyin |
| rektio-011.meaning_uk | подобатися щось | любити щось; (комусь) подобатися | українська | «подобатися» не керує знахідним відмінком: подобається щось комусь |
| rektio-012.meaning_uk | подобатися щось (розмовно) | любити щось; (комусь) подобатися (розмовно) | українська | те саме, що rektio-011 |
| rektio-022.construction_fi | tutustua johonkin | tutustua johonkin/johonkuhun | глоса | приклад — про людей (naapureihini); як у rektio-024 |
| rektio-022.meaning_uk | познайомитися з чимось | познайомитися з кимось або чимось | глоса | приклад — про людей |

### `learning/exercises/b1/grammar/contextual-cloze.json` (9)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| b1-g-005.explanation_uk | Odott​aa | Odottaa | правопис | невидимий пробіл нульової ширини всередині слова |
| b1-g-010.prompt_fi | (ymmärtää) | (ymmärtää, preesens) | ключ / однозначність | без підказки часу правильна й форма en ymmärtänyt, а ключ один |
| b1-g-023.prompt_fi | (haluta) | (haluta, preesens) | ключ / однозначність | без підказки часу правильні й halusin, haluaisin |
| b1-g-025.prompt_fi | (tietää) | (tietää, preesens) | ключ / однозначність | без підказки часу правильне й tiesit |
| b1-g-024.prompt_fi | (lukea) | (lukea, hän) | ключ / однозначність | kaverini — і однина, і множина; lukevat теж правильно |
| b1-g-021.prompt_fi | Tulen ___ (työ) yleensä kello viisi. | Tulen ___ (työ) kotiin yleensä kello viisi. | ключ / однозначність | без «kotiin» правильне й töihin (на роботу) |
| b1-g-016.explanation_uk | іменник у partitiivi singular. | іменник стоїть у partitiivi однини. | мова поля | англійське слово в українському поясненні |
| b1-g-017.explanation_uk | Множина означеного прикметника й іменника: uudet kirjat. | Прикметник та іменник разом — у називному відмінку множини: uudet kirjat. | українська | «означений прикметник» — не термін української граматики |
| b1-g-026.explanation_uk | monikon 3. persoona leikkivät | 3-тя особа множини — leikkivät | мова поля | фінська фраза замість українського пояснення |

### `learning/exercises/grammar/tenses/lessons.json` (2)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| time-ex-001.prompt_fi | Minä ___ suomea joka päivä. | Nykyään minä ___ suomea joka päivä. | ключ / однозначність | з «joka päivä» підходять усі три часи; nykyään лишає один |
| tenses-perfekti.label_uk | Минулий із зв'язком із теперішнім | Минулий час, пов'язаний із теперішнім | українська | бракує слова «час»; важка конструкція |

### `learning/exercises/grammar/time-and-clock/lessons.json` (2)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| clock-001.prompt_fi | Mikä aika on? | Mikä kellonaika se on? | природність | «Mikä aika on?» — неприродно; питають про кellonaika |
| clock-002.prompt_fi | Mikä aika on? | Mikä kellonaika se on? | природність | те саме |

### `learning/exercises/b1/grammar/delayed-transfer-v1.json` (1)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| b1-g-002.checkpoints.2.prompt_fi | Naapuri kysyy, mistä haet yleensä ruokaa. Kerro, mistä tulet usein ostosten jälkeen. | Naapuri näkee sinut ostoskassien kanssa ja kysyy, mistä tulet. Vastaa kokonaisella lauseella. | природність | «mistä tulet ostosten jälkeen» — коло (з крамниці); нове завдання так само вимагає mistä |

### `learning/exercises/b1/grammar/r08-meaning-stems-original-drafts.json` (5)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| r08-g-011.explanation_uk | Odott aa | Odottaa | правопис | слово розірване пробілом |
| r08-g-010.explanation_uk | total object | повний (тотальний) об'єкт | мова поля | англійський термін |
| r08-g-012.semantic_question_uk | Яку форму вимагає конструкція pitää jostakin? | Яку форму вимагає дієслово pitää у значенні «подобатися»? | зміст | jostakin у питанні вже показує відповідь (elatiivi) |
| r08-g-001.transfer_prompt_fi | використай слово asema | використай слово kahvila | зміст | asema вимагає adessiivi (asemalla), а вправа тренує inessiivi |
| r08-g-007.transfer_prompt_fi | використай інший предмет меблів | використай інше місце, у яке можна щось покласти (наприклад, tasku або laatikko) | зміст | laukku — не меблі; меблі здебільшого беруть allatiivi (pöydälle) |

### `learning/exercises/b1/audio-long/lessons.json` (9)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| lessons[0#b1long-01-vesikatko-ja-huoltokaynti].questions[1#b1long-1-q2].options_fi.0 | Kello kahdeksaan | Kello kahdeksaan mennessä | форма слова | A deadline is illative + «mennessä» (transcript: «kello kahteen mennessä»); the bare illative «kello kahteen» means «until two» and needs asti/mennessä, so it does not answer «Milloin?». The second option is the key. |
| lessons[0#b1long-01-vesikatko-ja-huoltokaynti].questions[1#b1long-1-q2].options_fi.1 | Kello kahteen | Kello kahteen mennessä | форма слова | A deadline is illative + «mennessä» (transcript: «kello kahteen mennessä»); the bare illative «kello kahteen» means «until two» and needs asti/mennessä, so it does not answer «Milloin?». The second option is the key. |
| lessons[1#b1long-02-kurssi-ja-tyovuorot].questions[1#b1long-2-q2].options_fi | Tehtävät ja yhteenveto sai jälkikäteen | Tehtävät ja yhteenvedon sai jälkikäteen | форма слова | Keyed option: the total object of an active zero-person verb (sai) takes the -n form in the singular, as in the transcript «sai aina tehtävät ja lyhyen yhteenvedon»; nominative «yhteenveto» is the wrong object case. |
| lessons[0#b1long-01-vesikatko-ja-huoltokaynti].questions[2#b1long-1-q3].prompt_fi | Mitä Liisa teki ystävien tapaamisen kanssa? | Miten Liisa ratkaisi ystävien tapaamisen? | природність | «tehdä jotakin jonkin kanssa» in the sense «what did she do about X» is a calque; Finnish asks «Mitä … teki tapaamiselle?» or «Miten … ratkaisi …?». |
| lessons[2#b1long-03-verkkokaupan-palautus].questions[2#b1long-3-q3].why_uk | Пальто було потрібне | Куртка була потрібна | переклад | «takki» is the general word for a jacket, and this one is bought to keep out rain (vanha ei enää pitänyt sadetta) — in Ukrainian a «куртка»; «пальто» is a (woollen) overcoat, Finnish päällystakki. This explanation is the only Ukrainian rendering of the lesson's key word. |
| lessons[3#b1long-04-muuttunut-bussireitti].questions[1#b1long-4-q2].options_fi | Jäämään suurella pysäkillä ja kävelemään | Jäämään pois suurella pysäkillä ja kävelemään | природність | Keyed option: «to get off» is «jäädä pois» (transcript: «jäämään pois seuraavalla suurella pysäkillä»); without «pois» the option reads as «to stay at the big stop». |
| lessons[5#b1long-06-uimahallin-uusi-ryhma].questions[1#b1long-6-q2].why_uk | інструктаж | заняття з інструктором | переклад | «ohjaus» here is the instructor-led teaching of the group; Ukrainian «інструктаж» means a (safety) briefing. |
| lessons[1#b1long-02-kurssi-ja-tyovuorot].questions[3#b1long-2-q4].prompt_fi | Mikä auttoi Markusta eniten? | Mikä auttoi Markusta onnistumaan paremmin? | ключ / однозначність | The transcript does not rank what helped «eniten»; its only superlative is «tärkeintä oli oppia kysymään lisää» (not among the options), while the keyed retry after feedback is supported by «hän onnistui paljon paremmin». |
| lessons[5#b1long-06-uimahallin-uusi-ryhma].questions[1#b1long-6-q2].options_fi | Koko uimahallin käyttö vuodeksi | Koko uimahallin käytön vuodeksi | узгодження | Answers to «Mitä kurssimaksu kattoi?» are objects: the key is in object form (Ohjauksen…), this distractor is nominative, so the key is the only option that fits grammatically (accidental case slip in a wrong option). |

### `learning/exercises/b1/high-yield/reading-inference-bank.json` (4)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| instructions_uk | Для open-question оцінювати за змістом, не за буквальним збігом. | Відкриті запитання оцінюй за змістом, а не за буквальним збігом. | українська | A `_uk` instruction must be Ukrainian: «open-question» is an untranslated English term, and the infinitive «оцінювати» breaks the imperative address of the first two sentences (Працюй… перевір…). |
| items[0#b1-read-inference-001].questions[2#b1-read-inference-001-q3].explanation_uk | достатньо часу з правильним значенням | достатньо назвати день (термін) із правильним значенням | українська | «достатньо часу» reads as «there is enough time»; the intended meaning is that naming the deadline with the right meaning is enough. |
| items[1#b1-read-inference-002].questions[3#b1-read-inference-002-q4].explanation_uk | Далі після публікації зміни повідомлятимуть окремо. | Про зміни після публікації повідомляють окремо. | українська | Awkward Ukrainian: stray «Далі» and future tense for what the text states as a standing practice (ilmoitetaan); the explanation should also say why «усі» follows, if the statement keeps «Kaikista». |
| items[1#b1-read-inference-002].questions[3#b1-read-inference-002-q4].statement_fi | Kaikista työvuorolistan muutoksista ilmoitetaan työntekijöille erikseen. | Julkaisun jälkeen tehdyistä työvuorolistan muutoksista ilmoitetaan työntekijöille erikseen. | ключ / однозначність | Key «true» is not cleanly supported: the text only says that «tällaisista muutoksista» (changes after publication, e.g. because of sick leave) are announced separately; «Kaikista» over-generalises (e.g. shift swaps approved in the system), and an absolute «kaikki» statement is normally read as false. |

### `learning/exercises/b1/audio-long/listening-glosses-v1.json` (1)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| items[3#gloss-b1long-06-uimahallin-uusi-ryhma].glosses[1].base_uk | vesiliikunta — фізичні вправи у воді | vesiliikuntaryhmä — група занять у воді (vesiliikunta — фізичні вправи у воді) | глоса | The dictionary form of the tapped word «vesiliikuntaryhmää» is «vesiliikuntaryhmä» (Voikko); the base shown is only the modifier of the compound, not its head «ryhmä». (aamupalaverista→palaveri, pysäkkikuulutuksia→kuulutus, pihatalkoot→talkoot give the head of the compound, which is less misleading.) |

### `learning/exercises/video/exercises.json` (1)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| items[0#jenni-puhekieli].questions[0#jenni-puhekieli-q1].prompt_uk | Дженні | Єнні | українська | The speaker is a Finnish speaker named Jenni (Wikitongues «Jenni speaking Finnish»); Finnish J is [j], so the name is rendered «Єнні» in Ukrainian, while «Дженні» is the English reading of the name. The same text is in items[0#jenni-puhekieli].prompts[0]. |

### `learning/exercises/b1/audio-training/librivox-human.json` (1)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| items[*].questions (15x) | Kerro yksi samanaiheinen asia nykyelämästä. | Kerro jokin samaan aiheeseen liittyvä asia nykyajasta. | природність | «samanaiheinen» describes works or texts (samanaiheinen kirja), not «asia»; a teacher would rephrase. The identical prompt repeats in all 15 items (items[0]–items[14], questions[2].prompt_fi). |

### `learning/exercises/b1/audio-long/human-stories.json` (1)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| items[0#human-prinsessa-complete].questions[1].prompt_fi | kun prinsessa tuli linnalle | kun prinsessa tuli kaupungin portille | зміст | The story never mentions a castle: the princess knocks at the town gate («koputettiin kaupungin porttiin»); the prompt should use what the learner hears. |

### `learning/exercises/b1/diagnostics/baseline-v1.json` (1)

| Де | Було | Стало | Тип | Чому |
|---|---|---|---|---|
| b1-diagnostic-v1-listening.questions.0.prompt_fi | Mitä soittaja haluaa? | Mitä asiakas haluaa? | зміст | у сценарії не сказано, що це телефонна розмова |

## Залишено без змін — на рішення S2

**«Форма слова в реченні» (корпус FTB):** зауваження «пропуск не можна однозначно заповнити» (умовний спосіб, пасив і його час, множина, присвійний суфікс) розв'язано в коді, а не зміною речень корпусу. Картка тепер має окремий рядок «Потрібна форма» (`formCue`, packages/domain/src/practice.ts). Він називає те, чого речення само не вирішує, і ніколи не називає відмінок. Такий рядок мають 58 речень. Рядки, що починаються посеред речення, учням не пропонуються (`formLineIsSentence`).

| Файл | Де | Зауваження | Пропозиція |
|---|---|---|---|
| `contextual-chunks-v1.json` | items[107#ctx-society-012].context_fi | Same pattern: the example uses antaa, not pyytää, so the expression «pyytää lisätietoja» does not occur in its own example. | Voisitteko antaa asiasta lisätietoja? → Haluaisin pyytää asiasta lisätietoja. |
| `contextual-chunks-v1.json` | items[23#ctx-housing-012].context_fi | The example performs the request but never uses the verb pyytää of the expression, so it does not show how «pyytää kirjallinen vahvistus» behaves in a sentence (object case), which the transfer task then requires. | Voisitteko lähettää kirjallisen vahvistuksen? → Haluaisin pyytää kirjallisen vahvistuksen. |
| `contextual-chunks-v1.json` | items[28#ctx-services-005].context_fi | Same pattern: the example is a polite request without the verb pyytää, so the expression «pyytää kuitti» is not actually illustrated. | Saisinko kuitin, kiitos? → Muista pyytää kuitti kassalta. |
| `contextual-chunks-v1.json` | items[88#ctx-environment-005].context_fi | The example does not contain the verb kierrättää it illustrates (only the noun kierrätys), although the card then asks for a new sentence with «kierrättää vaatteita». | Vien vanhat vaatteet kierrätykseen. → Kierrätän vanhat vaatteeni. |
| `ftb-frequency-cloze-v1.json` | items[1#ftb-cloze-002].context_fi | Fragment without a capital letter: the subject of «siirsivät» is missing, so it reads as if the conditions («olot») moved the race. | olot olivat liian hankalat ja siirsivät kisan iltaan. → Exclude the item from the learner set (corpus fragment; not to be rewritten) |
| `ftb-frequency-cloze-v1.json` | items[10#ftb-cloze-011].answer_fi | «Tuolla tavallako sinä isän vieraita kohtelet?» is just as natural, and in «isäsi» the genitive -n is hidden by the possessive suffix, so the learner can neither arrive at the keyed form nor see the genitive it is filed under. | isäsi → isäsi; equally natural: isän |
| `ftb-frequency-cloze-v1.json` | items[101#ftb-cloze-102].answer_fi | «Uskon, että sen toteuttaminen tulee hyvin kalliiksi.» is equally natural; nothing signals the conditional. | tulisi → tulisi; equally natural: tulee |
| `ftb-frequency-cloze-v1.json` | items[103#ftb-cloze-104].answer_fi | After «ehdottavat, että» the passive indicative «tehdään» is also normal usage, and the learner must in addition infer the passive from the lemma «tehdä». | tehtäisiin → tehtäisiin; also natural: tehdään |
| `ftb-frequency-cloze-v1.json` | items[104#ftb-cloze-105].answer_fi | «hän ei tahdo asettua poikkiteloin…» is an equally natural sentence; the conditional cannot be recovered from the context. | tahtoisi → tahtoisi; equally natural: tahdo, tahtonut |
| `ftb-frequency-cloze-v1.json` | items[104#ftb-cloze-105].context_fi | The corpus sentence begins with a lower-case letter, so learners get a model sentence without sentence-initial capitalisation. | hän ei tahtoisi asettua poikkiteloin → Exclude the item, or capitalise the first letter and declare that change under provenance.transformations |
| `ftb-frequency-cloze-v1.json` | items[109#ftb-cloze-110].answer_fi | «Sekin» reads as a nominative subject, so the active «Sekin tietää, että hän tulee» is the obvious answer, and with the present «tulee» the passive present «tiedetään» fits better than the keyed past. | tiedettiin → tiedettiin; equally natural: tiedetään, tietää, tiesi |
| `ftb-frequency-cloze-v1.json` | items[111#ftb-cloze-112].answer_fi | The sentence has no time reference, so the passive present «aletaan turvata» is as correct as the past «alettiin». | alettiin → alettiin; equally natural: aletaan |
| `ftb-frequency-cloze-v1.json` | items[112#ftb-cloze-113].context_fi | The corpus sentence begins with a lower-case letter, so learners get a model sentence without sentence-initial capitalisation. | pakkauksissa käytetään tuoteselosteessa → Exclude the item, or capitalise the first letter and declare that change under provenance.transformations |
| `ftb-frequency-cloze-v1.json` | items[113#ftb-cloze-114].answer_fi | With the second-person «niin virkistyt» the imperative «Lähde isä tanssimaan» fits as well as the hortative passive. | Lähdetään → Lähdetään; equally natural: Lähde |
| `ftb-frequency-cloze-v1.json` | items[114#ftb-cloze-115].answer_fi | No time reference in the sentence: the passive present «aletaan heittää epäilyksiä» is equally correct. | alettiin → alettiin; equally natural: aletaan |
| `ftb-frequency-cloze-v1.json` | items[115#ftb-cloze-116].answer_fi | The generic zero-person «Kantapään kautta opitut asiat muistaa kaikkein parhaiten» is as natural as the passive. | muistetaan → muistetaan; equally natural: muistaa |
| `ftb-frequency-cloze-v1.json` | items[116#ftb-cloze-117].answer_fi | The blank opens the sentence and nothing fixes tense, voice or person: «Kysytään, onko heitä syytetty…» and «Kysyin, onko…» are equally correct. | kysyttiin → kysyttiin; equally possible: kysytään, kysyin |
| `ftb-frequency-cloze-v1.json` | items[116#ftb-cloze-117].context_fi | No capital letter at the start, and the blank is the first word, so the key «kysyttiin» is lower-case at the head of the sentence. | kysyttiin, onko heitä syytetty → Exclude the item, or capitalise the first letter and declare that change under provenance.transformations |
| `ftb-frequency-cloze-v1.json` | items[119#ftb-cloze-120].answer_fi | The main clause is in the present («on … uskallettava»), so «Kun sellaiset perustetaan» fits at least as well as the keyed past. | perustettiin → perustettiin; equally natural: perustetaan |
| `ftb-frequency-cloze-v1.json` | items[14#ftb-cloze-015].answer_fi | Nothing in the sentence marks the plural («matkallaan» fits both numbers), so the singular genitive «Urheilijan sopii hyvin poiketa…» is an equally correct answer from the lemma. | Urheilijoiden → Urheilijoiden; equally natural: Urheilijan |
| `ftb-frequency-cloze-v1.json` | items[15#ftb-cloze-016].answer_fi | The existential clause «Takaa olisi voinut tulla …» takes the nominative singular «joukkue» as readily as the partitive plural «joukkueita»; the context does not decide. | joukkueita → joukkueita; equally natural: joukkue |
| `ftb-frequency-cloze-v1.json` | items[3#ftb-cloze-004].context_fi | Indirect question cut from its main clause: no capital letter and a full stop, so it is not a sentence a B1 learner can interpret. | olisiko Taysissa kyetty pelastamaan maanantaina kuolleen pojan henki. → Exclude the item from the learner set (corpus fragment; not to be rewritten) |
| `ftb-frequency-cloze-v1.json` | items[37#ftb-cloze-038].answer_fi | With the singular subject «Uusi moottori» the singular «vanhaan verrattuna» is at least as natural; the plural cannot be recovered from lemma and context. | vanhoihin → vanhoihin; equally natural: vanhaan |
| `ftb-frequency-cloze-v1.json` | items[51#ftb-cloze-052].context_fi | The corpus sentence begins with a lower-case letter, so learners get a model sentence without sentence-initial capitalisation. | tavoitteena on tulevaisuudessakin → Exclude the item, or capitalise the first letter and declare that change under provenance.transformations |
| `ftb-frequency-cloze-v1.json` | items[53#ftb-cloze-054].context_fi | No capital letter at the start, and the blank is the first word, so the key «mistä» is lower-case where the learner correctly writes «Mistä». | mistä ei voi puhua, pitää vaieta. → Exclude the item, or capitalise the first letter and declare that change under provenance.transformations |
| `ftb-frequency-cloze-v1.json` | items[57#ftb-cloze-058].answer_fi | After «omasta» referring to the subject («vanhemmat») standard Finnish puts a possessive suffix on the head word («omasta alkoholin käytöstään»), so the learner's rule-based answer is at least as correct as the keyed bare elative. | käytöstä → käytöstä; standard alternative: käytöstään |
| `ftb-frequency-cloze-v1.json` | items[80#ftb-cloze-081].answer_fi | Nothing in the sentence points to a first-person owner, so the possessive suffix -ni cannot be recovered; lemma and context give «Ystävällä oli tapana…». | Ystävälläni → Ystävälläni; equally possible: Ystävällä, Ystävälläsi, Ystävillä |
| `ftb-frequency-cloze-v1.json` | items[83#ftb-cloze-084].context_fi | Indirect question cut from its main clause: no capital letter and a full stop instead of a main clause, i.e. a fragment, not a sentence. | kenen luota lapsi hakee turvaa pelon hetkellä. → Exclude the item from the learner set (corpus fragment; not to be rewritten) |
| `ftb-frequency-cloze-v1.json` | items[84#ftb-cloze-085].context_fi | The adverb «aiemmin» directly before the noun «vierailijat» gives no ordinary reading (cf. «aiemmin vierailleet»), so the end of the sentence reads as a slip or a very marked construction; not verifiable offline, and the blank «ulkomailla» itself is fine. | kaikki aiemmin vierailijat → Check the wording against the corpus sentence, or exclude the item (no rewrite) |
| `ftb-frequency-cloze-v1.json` | items[90#ftb-cloze-091].answer_fi | The mood is not signalled: «ei ole kannattanut» and «ei ollut kannattanut» are grammatical too, and the card names the form (konditionaali) only after the attempt. | olisi → olisi; also possible: ole, ollut |
| `ftb-frequency-cloze-v1.json` | items[91#ftb-cloze-092].answer_fi | «Tuskin kukaan uskoo häntä enää missään asiassa.» is an equally natural sentence; nothing in the context requires the conditional. | uskoisi → uskoisi; equally natural: uskoo, uskoi |
| `ftb-frequency-cloze-v1.json` | items[92#ftb-cloze-093].answer_fi | Finnish has no sequence of tenses, so after «Tiesin, milloin Rauni …» the present «palaa» and the past «palasi» fit as well as the conditional. | palaisi → palaisi; equally natural: palaa, palasi |
| `ftb-frequency-cloze-v1.json` | items[94#ftb-cloze-095].answer_fi | The indirect question needs -ko, but the mood is open: «kysyin häneltä haluaako / halusiko hän ruveta…» are equally correct. | haluaisiko → haluaisiko; equally natural: haluaako, halusiko |
| `ftb-frequency-cloze-v1.json` | items[95#ftb-cloze-096].answer_fi | After «Tuntui, että emme …» the negative present «pysty» and past «pystyneet» are as natural as the conditional. | pystyisi → pystyisi; equally natural: pysty, pystyneet |
| `ftb-frequency-cloze-v1.json` | items[96#ftb-cloze-097].answer_fi | The learner must guess both the passive and the conditional from the lemma «käydä»; «…että siellä asunnossa käydään heti uudelleen» is also acceptable. | käytäisiin → käytäisiin; also natural: käydään |
| `ftb-frequency-cloze-v1.json` | items[97#ftb-cloze-098].answer_fi | «…sitä mahdollisuutta, että saatatte olla raskaana?» is equally natural; the context does not require the conditional. | saattaisitte → saattaisitte; equally natural: saatatte |
| `ftb-frequency-cloze-v1.json` | items[98#ftb-cloze-099].answer_fi | «parata» (paranee = on parasta) is a rare impersonal verb well beyond B1, and «paranee esittää» fits as well as «paranisi esittää», so the blank cannot be recovered from the lemma. | paranisi → paranisi; equally possible: paranee |
| `ftb-frequency-cloze-v1.json` | items[99#ftb-cloze-100].answer_fi | «…kuka pitää valita puheenjohtajaksi» (indicative necessive) fits as well as the conditional. | pitäisi → pitäisi; equally natural: pitää |
| `r08-meaning-stems-original-drafts.json` | exercises[1#r08-g-002].transfer_prompt_fi | Ukrainian instruction in a `*_fi` field (same known exception as r08-g-001); proposed Finnish draft gives no case hint. | Скажи, куди підеш після роботи, використай інший пункт призначення. → Kerro, minne menet töiden jälkeen. Valitse jokin muu paikka kuin kauppa. |
| `r08-meaning-stems-original-drafts.json` | exercises[10#r08-g-011].transfer_prompt_fi | Ukrainian instruction in a `*_fi` field (same known exception as r08-g-001); proposed Finnish draft gives no case hint. | Склади речення з odotan та іншою істотою або річчю. → Kirjoita lause, jossa on sana odotan. Valitse jokin muu ihminen tai asia kuin bussi. |
| `r08-meaning-stems-original-drafts.json` | exercises[11#r08-g-012].transfer_prompt_fi | Ukrainian instruction in a `*_fi` field (same known exception as r08-g-001); proposed Finnish draft gives no case hint. | Скажи, що тобі подобається, використавши інше слово. → Kirjoita lause, jossa on sana pidän. Valitse jokin muu asia kuin kahvi. |
| `r08-meaning-stems-original-drafts.json` | exercises[12#r08-g-013].transfer_prompt_fi | Ukrainian instruction in a `*_fi` field (same known exception as r08-g-001); proposed Finnish draft gives no case hint. | Скажи, з ким ти хочеш познайомитися на новому місці. → Olet uudessa paikassa. Kirjoita lause verbillä tutustua. Valitse jokin muu ihminen kuin naapuri. |
| `r08-meaning-stems-original-drafts.json` | exercises[13#r08-g-014].transfer_prompt_fi | Ukrainian instruction in a `*_fi` field (same known exception as r08-g-001); proposed Finnish draft gives no case hint. | Опиши іншу зміну стану предмета або матеріалу. → Kirjoita lause toisesta muutoksesta. Käytä verbiä muuttua ja jotakin muuta ainetta tai esinettä kuin jää. |
| `r08-meaning-stems-original-drafts.json` | exercises[2#r08-g-003].transfer_prompt_fi | Ukrainian instruction in a `*_fi` field (same known exception as r08-g-001); proposed Finnish draft gives no case hint. | Поясни, звідки ти повертаєшся сьогодні, використай інше місце. → Kerro, mistä palaat tänään. Valitse jokin muu paikka kuin kauppa. |
| `r08-meaning-stems-original-drafts.json` | exercises[3#r08-g-004].transfer_prompt_fi | Ukrainian instruction in a `*_fi` field (same known exception as r08-g-001); proposed Finnish draft gives no case hint. | Скажи, де зараз твій квиток, використавши інше слово для місця. → Kerro, missä lippusi on nyt. Valitse jokin muu paikka kuin käsi. |
| `r08-meaning-stems-original-drafts.json` | exercises[4#r08-g-005].transfer_prompt_fi | Ukrainian instruction in a `*_fi` field (same known exception as r08-g-001); proposed Finnish draft gives no case hint. | Опиши, де є монета, використай слово tasku. → Kerro, missä kolikko on. Käytä sanaa tasku. |
| `r08-meaning-stems-original-drafts.json` | exercises[5#r08-g-006].transfer_prompt_fi | Ukrainian instruction in a `*_fi` field (same known exception as r08-g-001); proposed Finnish draft gives no case hint. | Опиши, де лежать ключі, використай слово laatikko. → Kerro, missä avaimet ovat. Käytä sanaa laatikko. |
| `r08-meaning-stems-original-drafts.json` | exercises[7#r08-g-008].transfer_prompt_fi | Ukrainian instruction in a `*_fi` field (same known exception as r08-g-001); proposed Finnish draft gives no case hint. | Скажи, звідки візьмеш окуляри; вибери інше місце. → Kerro, mistä otat silmälasit. Valitse jokin muu paikka kuin laukku. |
| `r08-meaning-stems-original-drafts.json` | exercises[8#r08-g-009].transfer_prompt_fi | Ukrainian instruction in a `*_fi` field (same known exception as r08-g-001); proposed Finnish draft gives no case hint. | Склади інше заперечне речення про предмет, який ти не відкриваєш. → Kirjoita uusi kieltolause verbillä avata. Valitse jokin muu esine kuin ovi. |
| `r08-meaning-stems-original-drafts.json` | exercises[9#r08-g-010].transfer_prompt_fi | Ukrainian instruction in a `*_fi` field (same known exception as r08-g-001); proposed Finnish draft gives no case hint. | Скажи одним реченням про завершену дію з іншим предметом. → Kerro yhdellä lauseella, mitä teit loppuun asti. Valitse jokin muu esine kuin ovi. |
| `baseline-v1.json` | writing[0#d-w1].prompt_fi | A question is asked, not told: «kertoa kaksi kysymystä» is not idiomatic (esittää / kysyä kysymys). | Kerro nykyinen kielitaitosi, sopiva aikataulu ja kaksi kysymystä. → Kerro nykyinen kielitaitosi ja sinulle sopiva aikataulu ja esitä kaksi kysymystä. |
| `baseline-v1.json` | writing[1#d-w2].prompt_fi | One justifies an opinion (perustella kanta, mielipide), while a viewpoint is taken or presented; «perustella näkökulma» is an unusual collocation. | Perustele kaksi näkökulmaa. → Käsittele asiaa kahdesta näkökulmasta ja perustele kantasi. |
| `r08-meaning-stems-original-drafts.json` | exercises[5#r08-g-006].explanation_uk | The weak grade is caused by the case ending closing the syllable, not by the meaning 'being in'; «слабка основа k» is also imprecise for kk → k. | слабка основа k, коли йдеться про перебування в сумці → перед закінченням -ssa слабкий ступінь kk → k (основа lauku-); inessiivi означає перебування в сумці |
| `03-kaupat-ja-palvelut.json` | reading.text_fi | The relative pronoun refers to the whole preceding clause (filling in the form), not to the noun lomake, so standard Finnish uses mikä: «minkä jälkeen»; note that this reading text is also spoken in a recording (03-kaupat-ja-palvelut-notice, transcript_fi in audio-training/index.json). | lomake, jonka jälkeen → lomake, minkä jälkeen |
| `07-tyo.json` | reading.text_fi | Ambiguous: «alkaa … ja jatkuu kolmena maanantai-iltapäivänä» can be read as the first Monday plus three more (four sessions), which would make the keyed «Kolmena maanantaina» of r-q1 wrong; note that this reading text is also spoken in a recording (07-tyo-notice). | Koulutus alkaa maanantaina 2. marraskuuta ja jatkuu kolmena maanantai-iltapäivänä kello 15–17. → Koulutus järjestetään kolmena maanantai-iltapäivänä kello 15–17, ja ensimmäinen kerta on maanantaina 2. marraskuuta. |
| `lessons.json` | lessons[7#yki-masterclass-08-writing-formal].activities[3#response].model_fi | A whole, bounded singular object in an affirmative clause is a total object (genitive -n), parallel to 'järjestää korjauksen'; the partitive 'aikataulua' is not possible here (alternatively 'kertoa aikataulusta'). | kertoa aikataulua → kertoa aikataulun |
| `whole-task-v1.json` | scenarios[4].steps[0].success_uk | «крайній строк/термін» is a calque of Russian «крайний срок»; Ukrainian uses останній/кінцевий/граничний термін. | Я знаю крайній строк. → Я знаю кінцевий термін. |
| `dialogues-v1.json` | items[4#ctx-dialog-05].turns[4].text_fi | Misspelling: the adverb is suunnilleen (long ee); suunnillen is not a Finnish word (Voikko rejects it, the only unknown word in the file). | suunnillen → suunnilleen |
| `dialogues-v1.json` | items[1#ctx-dialog-02].turns[0].text_fi | Unnatural self-introduction: "täällä puhuu" is followed by a name, and nobody calls themselves 'the resident of the building' to a maintenance company that serves many buildings; a caller says who or where they are (olen yksi talon asukkaista / asun osoitteessa …). | täällä puhuu talon asukas → olen yksi talon asukkaista |
| `reading-pack-v1.json` | items[0#ctx-reading-01-identity].questions[1#ctx-reading-01-identity-q2].answer | Predictable key: all nine true_false items of the pack are keyed false (every statement is a falsified one), so answering "Väärin" each time scores 9/9 without reading; shuffling the two buttons does not help. The individual keys are correct. | false → true for about half of the nine statements, e.g. 02-housing-q2 «Vesikatko koskee myös lämmintä vettä.» = true; 04-culture-q2 «Kokeilukerralle voi tulla ilmoittautumatta.» = true; 06-health-q2 «Vastauksen saaminen voi kestää yli kaksi arkipäivää.» = true; 08-environment-q2 «Muovipakkauksia ei tarvitse pestä täysin puhtaiksi.» = true (each evidence_fi stays valid) |
| `reading-pack-v1.json` | items[6#ctx-reading-07-work].text_fi | Incoherent sender: the e-mail is signed by the koulutuspäällikkö, but its body refers to that person in the third person ("ota yhteyttä koulutuspäällikköön. Hän selvittää…"); a writer does not call herself hän. Changing the signature (rather than the body) keeps q2's evidence_fi verbatim. | Terveisin, Koulutuspäällikkö. → Terveisin, Henkilöstöpalvelut. |
| `todellinen-prinsessa-original-text-fi.txt` | line 1 (heading) | Misspelling: «prinsessa» has a double s (as in title_fi «Todellinen prinsessa» and everywhere in the story body), so the typo is not from the printed source. Recorded text (human LibriVox reading): only the transcript file needs the correction, the audio is not affected. | TODELLINEN PRINSESA → TODELLINEN PRINSESSA |
| `reading-inference-bank.json` | items[2#b1-read-inference-003].text_fi | Temporal construction with no expressed agent and a passive main clause (tarvitaan) takes the passive E-infinitive: «noudettaessa»; active «noutaessa» needs a genitive subject or a possessive suffix (noutaessasi). The evidence of q3 stays verbatim after this change. | Pakettia noutaessa tarvitaan → Pakettia noudettaessa tarvitaan |
| `b1long-05-taloyhtion-pihatalkoot.txt` | paragraph 8 | «jakaa X + illative» divides X itself into groups, so as written the tasks, not the residents, are split into small groups (intended: «jakautuivat pieniin ryhmiin» or «jakoivat tehtävät pienille ryhmille»). Recorded text (synthetic voice): a change needs the segment re-synthesised and the same sentence updated in lessons[4#b1long-05-taloyhtion-pihatalkoot].segments_fi. | Asukkaat jakoivat tehtävät pieniin ryhmiin → Asukkaat jakautuivat pieniin ryhmiin |
| `lessons.json` | lessons[0#b1long-01-vesikatko-ja-huoltokaynti].title_fi | No maintenance visit (huoltokäynti) happens in the transcript: Liisa only phones the maintenance company. The title is what the learner predicts the content from. | Vesikatko ja huoltokäynti → Vesikatko ja soitto huoltoyhtiöön |
| `reading-inference-bank.json` | items[2#b1-read-inference-003].text_fi | Opening hours are compared with an abstract «availability» (käytettävyys); the comparison needs times on both sides (aukioloajat – käyttöajat). | noutopisteen aukioloajat voivat poiketa pakettiautomaatin käytettävyydestä → noutopisteen aukioloajat voivat poiketa pakettiautomaatin käyttöajoista |
| `reading-inference-bank.json` | items[3#b1-read-inference-004].text_fi | «maksaa normaalin hinnan» is normally said of the payer (matkustaja maksaa normaalin hinnan); of tickets a teacher would write «maksavat saman verran kuin tavallisesti» / «ovat normaalihintaisia». If the sentence is changed, evidence_fi of q2 must be changed to the same words. | Liput maksavat normaalin hinnan. → Liput maksavat saman verran kuin tavallisesti. |
| `lessons.json` | source_only_practice_drafts[4].transfer_prompt_uk | The Finnish twin requires three moves (kieltäydy asiallisesti, selitä lyhyesti, ehdota hiljaisempaa vaihtoehtoa); the Ukrainian keeps only the refusal. | відмов ввічливо → відмов коректно, коротко поясни й запропонуй тихіший варіант |
| `contextual-chunks-v1.json` | ctx-housing-012 | Приклад «Voisitteko lähettää kirjallisen vahvistuksen?» виконує прохання, а не містить дієслово pyytää. Залишено: саме так просять у житті. | — |
| `contextual-chunks-v1.json` | ctx-services-005 | Приклад «Saisinko kuitin, kiitos?» — так само: прохання без pyytää. Залишено. | — |
| `contextual-chunks-v1.json` | ctx-society-012 | Приклад «Voisitteko antaa asiasta lisätietoja?» — так само. Залишено. | — |
| `contextual-chunks-v1.json` | ctx-environment-005 | Приклад «Vien vanhat vaatteet kierrätykseen.» має іменник kierrätys, а не дієслово kierrättää. Залишено: природне речення з тим самим змістом. | — |
| `r08-meaning-stems-original-drafts.json` | * | Інструкції transfer_prompt_fi у 14 чернетках R08 написано українською в полі _fi (відомий виняток language-fields.test.ts). R08 учням не показується; переклад фінською — для S2. | — |
| `r08-meaning-stems-original-drafts.json` | r08-g-006 | Пояснення «слабка основа k, коли йдеться про перебування в сумці» неточне: чергування kk→k спричиняє закінчення, а не значення. Для S2. | — |
| `baseline-v1.json` | d-l1 | «Mitä soittaja haluaa?» — у сценарії не сказано, що це дзвінок (краще asiakas). Питання належить пробному іспиту: текст EXAM не змінено, лише записано для S2. | — |
| `baseline-v1.json` | d-w1 | «Kerro … kaksi kysymystä» — питання не «розповідають» (esitä kaksi kysymystä). EXAM: не змінено, для S2. | — |
| `baseline-v1.json` | d-w2 | «Perustele kaksi näkökulmaa» — незвична сполука (perustella kanta). EXAM: не змінено, для S2. | — |
