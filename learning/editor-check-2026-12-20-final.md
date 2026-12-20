# Мовна редакторська перевірка: залишок неперевірених одиниць (раунд 2026-12-20-final)

- **Дата:** 20.12.2026.
- **Хто перевіряв:** мовний редактор-ШІ (`ai_language_editor`), не автор завдань.
- **Що перевірено:** фінська граматика (відмінки, основи, керування, узгодження), природність і відповідність рівню; чи ключ справді правильний і однозначний; чи прийнятні альтернативи справді правильні; українські переклади й пояснення. Перевірено 49 одиниць: нові фото- й аудіомісії (9), 14 чернеток R08 «значення → форма», завдання репетиції EXAM (читання, довге аудіювання, усні й письмові завдання), а також одиниці, які раунд 19.12.2026 залишив відкритими.
- **Озвучені тексти:** у записаних текстах (`text_fi` озвучених читань, `transcript_fi`, `segments_fi`) не змінено жодного слова. Мовні вади в самих записах наведено окремо внизу.
- **Підсумок:** перевірено 49 · виправлено 28 · без змін (OK) 17 · відкладено 4.

## A. Нові завдання

| Файл | id | Рішення | Що змінено / чому |
|---|---|---|---|
| a1/image-led/lessons.json | a1-picture-pharmacy | ВИПРАВЛЕНО | «Mitä tekisit apteekissa?» → «Mitä apteekista voi ostaa?» (кондиціонал завищує рівень A1.3; питання тепер узгоджене з моделлю «Apteekista voi ostaa lääkkeitä»). «Kysy, onko lääke saatavilla.» → «Kysy, onko heillä särkylääkettä.» (конкретна ситуація, лексика A1). |
| a1/image-led/lessons.json | a2-picture-kela | ВИПРАВЛЕНО | «apua hakemuksen kanssa» → «apua hakemuksen tekemisessä»; «miten saat ajan» → «miten voit varata ajan». |
| a1/image-led/lessons.json | b1-picture-local-services | ВИПРАВЛЕНО | «Kerro kaupungin palautepalveluun» → «Kirjoita kaupungin palautepalveluun» (завдання письмове); кома після підрядного: «…tarvitaan, ja perustele ehdotuksesi». |
| a1/audio-visual/lessons.json | av-a22-julkiset-1 | ВИПРАВЛЕНО | transfer_task_uk: «Колега питає, чому ти їздиш велосипедом: поясни й постав зустрічне питання» → «Колега питає, чому ти тепер їздиш на роботу велосипедом: поясни свій вибір і запитай, як він добирається на роботу» (переклад тепер передає nykyään і зміст зустрічного питання). |
| a1/audio-visual/lessons.json | av-a21-julkiset-2 | ВИПРАВЛЕНО | «Bussi on täynnä ja sinulla…» → «Bussi on täynnä, ja sinulla…»; «onko laukulle tilaa» → «onko laukullesi tilaa»; uk: «Автобус повний: …» → «Автобус переповнений, а в тебе велика сумка: ввічливо запитай, чи є для неї місце». |
| a1/audio-visual/lessons.json | av-a21-julkiset-3 | ВИПРАВЛЕНО | uk: «Ти біля вікна у вагоні: …» → «Ти сидиш біля вікна в поїзді й виходиш: попроси сусіда пропустити тебе» (у перекладі бракувало «jäät pois»). |
| a1/audio-visual/lessons.json | av-a21-julkiset-4 | ВИПРАВЛЕНО | «Kuuntele lyhyt ilmaus.» → «Kuuntele lyhyt puheenvuoro.»; «kun jäät pois seuraavalla asemalla» → «kun haluat jäädä pois seuraavalla asemalla» (фразу кажуть до виходу). Модельні фрази з тексту видавця не змінено. |
| a1/audio-visual/lessons.json | av-a21-julkiset-5 | ВИПРАВЛЕНО | «Kirjastossa joku seisoo hyllyn edessä. Pyydä kohteliaasti päästä hyllylle.» → «Kirjastossa joku seisoo juuri sen hyllyn edessä, jota tarvitset. Pyydä kohteliaasti, että pääset hyllylle.»; uk: «ввічливо попроси доступ» → «ввічливо попроси пропустити тебе до неї». |
| a1/audio-visual/lessons.json | av-a22-julkiset-6 | ВИПРАВЛЕНО | «Mitä toinen matkustaja tarjoaa ja miksi toinen ei…» (двозначно: «toinen … toinen») → «Mitä ensimmäinen matkustaja tarjoaa ja miksi toinen ei ota tarjousta vastaan?»; uk: «Запропонуй місце іншому пасажиру, який відмовляється…» → «Ти пропонуєш місце іншому пасажирові, а він відмовляється: напиши короткі репліки обох». |

## B. Чернетки R08 «значення → форма» (b1/grammar/r08-meaning-stems-original-drafts.json)

Усі 14 ключів перевірено: кожна `answer_fi` — єдина правильна форма для `semantic_relation`; жодна «відома помилкова форма» не збігається з ключем.

| id | Рішення | Що змінено / чому |
|---|---|---|
| r08-g-001 | ВИПРАВЛЕНО | explanation_uk: додано основу: «…→ inessiivi; основа kaupa- (pp → p): kaupassa» (поле stem_visual показує зміну основи, а пояснення її не називало). |
| r08-g-002 | ВИПРАВЛЕНО | semantic_question_uk «Людина рухається куди?» → «Куди рухається людина?»; explanation_uk: додано «в ілятиві сильний ступінь pp зберігається: kauppaan». |
| r08-g-003 | ВИПРАВЛЕНО | semantic_question_uk «Звідки повертається людина?» → «Звідки йде людина?» (tulla не означає «повертатися»). |
| r08-g-004 | ВИПРАВЛЕНО | accepted_alternatives_fi [] → ["kädessäni"] (природна й правильна форма з присвійним суфіксом); explanation_uk: «Місце у руці → missä?; käsi змінює основу…» → «Місце в руці → missä? → inessiivi; käsi змінює основу на käde-: kädessä (з присвійним суфіксом — kädessäni)». |
| r08-g-005 | ВИПРАВЛЕНО | explanation_uk: додано назву відмінка «inessiivi»; transfer_prompt_fi «Опиши, де є монета…» → «Опиши, де лежить монета…». |
| r08-g-006 | ВИПРАВЛЕНО | explanation_uk «Laukku → laukussa: слабка основа k, коли йдеться про перебування в сумці» → «Перебування в сумці → missä? → inessiivi; основа слабшає (kk → k): laukussa». |
| r08-g-007 | ВИПРАВЛЕНО | explanation_uk: додано «mihin?» і «в ілятиві сильний ступінь kk зберігається: laukkuun». |
| r08-g-008 | ВИПРАВЛЕНО | known_wrong_forms: «laukkuista» (такої форми не буває навіть як помилки основи) → «laukkusta» (типова помилка без чергування); explanation_uk: «Джерело руху → elatiivi: laukusta; kk → k» → «Джерело руху → mistä? → elatiivi; основа слабшає (kk → k): laukusta». |
| r08-g-009 | ВИПРАВЛЕНО | semantic_question_uk «Що відбувається з об’єктом запереченої дії?» (незрозуміло) → «У якій формі стоїть додаток, коли дію заперечено?». |
| r08-g-010 | ВИПРАВЛЕНО | explanation_uk: «…→ повний (тотальний) об'єкт: oven» → «…→ тотальний об'єкт; в однині він має форму на -n (як genetiivi): oven». |
| r08-g-011 | OK | odottaa + partitiivi, ключ bussia; помилка bussin справді хибна. |
| r08-g-012 | OK | pitää ('подобатися') + elatiivi, ключ kahvista. |
| r08-g-013 | OK | tutustua + illatiivi, ключ naapuriin; naapurille справді хибне. |
| r08-g-014 | OK | muuttua + translatiivi, ключ vedeksi; vesiksi — помилка основи. |

## C. Репетиція EXAM

| Файл | id | Рішення | Що змінено / чому |
|---|---|---|---|
| b1/contextual/reading-pack-v1.json | ctx-reading-02-housing | ВИПРАВЛЕНО | Текст і ключі правильні. q3 «Mitä pitää tehdä, jos asukas huomaa vuodon?» → «Mitä asukkaan pitää tehdä, jos hän huomaa töiden jälkeen vesivuodon?» (у питанні не було, хто має діяти). writing_transfer_fi «Kirjoita oma viesti tästä aiheesta ja perustele pyyntösi» (загальне, «pyyntö» не випливає з тексту) → «Kirjoita huoltoyhtiölle lyhyt viesti: ilmoita puhelinnumerosi, jotta saat tiedon mahdollisesta viivästyksestä, ja kerro, miksi tieto on sinulle tärkeä». |
| b1/contextual/reading-pack-v1.json | ctx-reading-03-services | ВИПРАВЛЕНО | Текст і ключі правильні. q1 «Mitä asiakkaan pitää valita?» → «Mitä vaihtoehtoja asiakkaalla on, kun palautettu tuote on saapunut?» (варіант «Vain uusi laite» теж відповідав старому питанню). speaking_transfer_fi (нелогічне «pyydät rahojen palautusta, koska tarvitset laitteen pian») → «Soitat asiakaspalveluun, koska viestin liitteenä ei ollut palautuskoodia. Kerrot ongelmasta ja kysyt, mitä sinun pitää tehdä.»; writing_transfer_fi → «Vastaa asiakaspalvelun viestiin: kerro, kumman vaihtoehdon valitset, ja perustele valintasi.» |
| b1/audio-long/lessons.json | b1long-01-vesikatko-ja-huoltokaynti | OK | Ключі всіх 4 питань правильні й однозначні. Запис не змінено (зауваження до запису — нижче). Дрібне покращення формулювання q3 «Miten Liisa ratkaisi ystävien tapaamisen?» не внесено: питання мають збігатися з `audio-long/source-lessons.json` (`validate_b1_long_audio.py`), а цей файл поза раундом. |
| b1/audio-long/lessons.json | b1long-02-kurssi-ja-tyovuorot | OK | Ключі правильні; «Kokeiltiin muutosta ensimmäinen kuukausi» — граматично прийнятне (номінатив тривалості при пасиві). Запис не змінено. |
| b1/diagnostics/baseline-v1.json | d-s1 | ВИПРАВЛЕНО | У required_points є «kohtelias kysymys», а в завданні його не було: «…ja ehdota kaksi uutta aikaa.» → «…, ehdota kaksi uutta aikaa ja kysy kohteliaasti, kumpi sopii paremmin.» |
| b1/diagnostics/baseline-v1.json | d-s2 | ВИПРАВЛЕНО | «Kerro mielipiteesi ja kaksi perustelua.» → «Kerro mielipiteesi ja perustele se kahdella syyllä. Anna myös konkreettinen esimerkki.» (приклад вимагається в required_points). |
| b1/diagnostics/baseline-v1.json | d-w1 | ВИПРАВЛЕНО | «Kerro nykyinen kielitaitosi, sopiva aikataulu ja kaksi kysymystä» (запитання не «kerrotaan») → «Kerro, millainen kielitaitosi on nyt ja millainen aikataulu sinulle sopii. Esitä myös kaksi kysymystä.» |
| b1/diagnostics/baseline-v1.json | d-w2 | ВИПРАВЛЕНО | «Perustele kaksi näkökulmaa» (невдале поєднання) → «Käsittele vähintään kahta näkökulmaa ja kirjoita lopuksi perusteltu johtopäätös.» (відповідає required_points). |

## D. Одиниці, відкриті після раунду 19.12.2026

### Корпусні речення (b1/grammar/ftb-frequency-cloze-v1.json)

Речення корпусу не змінено. Застосунок показує під пропуском потрібну граматичну ознаку (konditionaali, passiivin preesens/imperfekti, monikko), а перша відповідь лише порівнюється самостійно, без бала.

| id | Рішення | Чому |
|---|---|---|
| ftb-cloze-044 | ВІДКЛАДЕНО | «juhlaviikot keskittyy» — множинний підмет із дієсловом в однині (розмовне узгодження); учень бачив би нестандартну граматику як зразок. |
| ftb-cloze-085 | ВІДКЛАДЕНО | «kaikki aiemmin vierailijat» — у реченні корпусу бракує слова (не граматично); зміст незрозумілий. |
| ftb-cloze-099 | ВІДКЛАДЕНО | Рідкісне неповне дієслово «parata» (paranisi = 'варто було б'); без пояснення учень сплутає його з parantua ('покращитися') і зрозуміє речення неправильно; для рівня B1 не корисне. |
| ftb-cloze-002 | ВІДКЛАДЕНО | Уривок без діяча: «olot … siirsivät kisan iltaan» читається як «умови перенесли змагання»; зміст речення вводить в оману. |
| ftb-cloze-004 | OK | Непряме питання, зрозуміле й без головного речення; генітив перед «henki» однозначний (pojan). Tays — назва лікарні, як топонім. |
| ftb-cloze-052 | OK | Фактично ціле речення (лише мала літера); vastata + elatiivi, kuluista однозначне. |
| ftb-cloze-054 | OK | Цілий афоризм («Mistä ei voi puhua…»); puhua + elatiivi, лема mikä → mistä. |
| ftb-cloze-084 | OK | Непряме питання «kenen luota lapsi hakee turvaa pelon hetkellä» зрозуміле; часовий адесив hetkellä (природна альтернатива hetkinä покрита самопорівнянням). |
| ftb-cloze-105 | OK | Ціле речення; підказка «konditionaali» робить tahtoisi однозначним. |
| ftb-cloze-113 | OK | Читається як ціле речення; підказка «passiivin preesens» → käytetään. |
| ftb-cloze-117 | OK | «Kysyttiin, onko…» — повне речення; підказка «passiivin imperfekti» → kysyttiin. |

Примітка для застосунку: рядки, що починаються з малої літери, зараз відсіює фільтр `formLineIsSentence`; щоб схвалені уривки (004, 052, 054, 084, 105, 113, 117) побачили учні, цей фільтр треба послабити в коді.

### Озвучені тексти з відомою вадою

| Файл | id | Рішення | Чому |
|---|---|---|---|
| b1/high-yield/reading-inference-bank.json | b1-read-inference-003 | OK | Текст озвучено (`b1-read-inference-003-audio` у audio-training/index.json, transcript_fi ідентичний) — не змінено. «Pakettia noutaessa tarvitaan» (нормативно «noudettaessa») і «käytettävyydestä» (краще «käyttöajoista») — стилістичні вади узагальненого оголошення: зміст зрозумілий, жодне питання на них не спирається, хибного правила учень не засвоїть. Ключі 4 питань правильні. |
| b1/themes/03-kaupat-ja-palvelut.json | 03-kaupat-ja-palvelut-reading-01 | OK | «lomake, jonka jälkeen» (нормативно краще «minkä jälkeen») — дрібна стилістична вада, поширена в узусі; питання й ключі однозначні. Текст озвучено — не змінено. |
| b1/audio-training/index.json | 03-kaupat-ja-palvelut-notice | OK | Те саме, що й у читанні; питання збігаються з читанням. |
| b1/themes/07-tyo.json | 07-tyo-reading-01 | ВИПРАВЛЕНО | Текст («alkaa maanantaina 2. marraskuuta ja jatkuu kolmena maanantai-iltapäivänä») допускає і 3, і 4 заняття, тому питання про кількість було двозначним. q1 «Kuinka monena päivänä koulutus järjestetään?» → «Milloin koulutus järjestetään?»; варіанти «Kolmena maanantaina / Kolmena perjantaina / Joka arkipäivä» → «Maanantaisin iltapäivällä / Perjantaisin aamupäivällä / Joka arkipäivä» (ключ 0 без змін); explanation_uk «У тексті «kolmena maanantai-iltapäivänä».» → «Навчання відбувається по понеділках після обіду, з 15 до 17 («maanantai-iltapäivänä kello 15–17»).» Текст не змінено. |
| b1/audio-training/index.json | 07-tyo-notice | ВИПРАВЛЕНО | Те саме питання змінено ідентично (питання читання й запису збігаються). transcript_fi не змінено. |
| b1/audio-long/lessons.json | b1long-05-taloyhtion-pihatalkoot | OK | «Asukkaat jakoivat tehtävät pieniin ryhmiin» (за змістом «jakautuivat pieniin ryhmiin») — незграбне, але зрозуміле речення; жодне питання на нього не спирається. Ключі 4 питань правильні. Запис не змінено. |
| b1/audio-long/human-stories.json | human-prinsessa-complete | ВИПРАВЛЕНО | Текст джерела (суспільне надбання; «PRINSESA» в заголовку друкованого джерела, архаїзми) не змінено; title_fi у даних правильний («Todellinen prinsessa»). Питання 2: «Millaista sää oli…» з варіантом-іменником «Kova ukkosmyrsky» не узгоджувалося → «Millainen sää oli, kun prinsessa tuli kaupungin portille?»; варіанти «Aurinkoista ja lämmintä / Pakkasta ja lunta» → «Aurinkoinen ja lämmin päivä / Kova pakkanen ja lumisade» (ключ 0 без змін). |

## Вади в записах (текст не змінено, бо нового запису немає)

- **b1long-01:** «Huoltoyhtiö neuvoi varaamaan juomavettä läheisestä kaupasta» — «varata» тут незвичне (природніше «hankkimaan/ostamaan»); стилістично.
- **b1long-02:** «ei voinut luvata muutosta kaikkiin viikkoihin» — природніше «kaikille viikoille»; стилістично.
- **b1long-05:** «jakoivat tehtävät pieniin ryhmiin» → краще «jakautuivat pieniin ryhmiin».
- **b1-read-inference-003-audio:** «noutaessa» → «noudettaessa»; «käytettävyydestä» → «käyttöajoista».
- **03-kaupat-ja-palvelut-notice:** «jonka jälkeen» → «minkä jälkeen».
- **07-tyo-notice:** «alkaa … ja jatkuu kolmena maanantai-iltapäivänä» — кількість занять двозначна (обійдено зміною питання).
- **av-a21-julkiset-4:** модельна фраза видавця розбита на два рядки («Anteeks» / «mä jäisin tolla seuraavalla pysäkillä.»), хоча це одна репліка; відповідність запису не перевірено, тож не змінено.
