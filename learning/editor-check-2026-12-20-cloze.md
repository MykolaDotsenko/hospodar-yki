# Мовна редакторська перевірка: 35 нових завдань на доповнення речень (раунд 2026-12-20-cloze)

- **Дата:** 20.12.2026.
- **Файл:** `learning/exercises/b1/grammar/contextual-cloze.json`, завдання b1-g-029…b1-g-063. Їх написано для «Майстерні слабких місць» (метод `error-bottleneck-deliberate`): у кожній родині форм тепер 9–16 завдань замість 3–8, тож набір нових завдань і відкладена перевірка через 7 днів не вичерпуються після першого підходу.
- **Хто перевіряв:** мовний редактор-ШІ (`ai_language_editor`), окремий від автора завдань. Учителя-людину не залучено (рішення власника 20.12.2026).
- **Що перевірено:** `prompt_fi`, `answer_fi`, `accepted_alternatives_fi`, `explanation_uk`, `grammar_tag`, `transfer_task_fi`. Чи ключ — правильна й найприродніша форма; чи є інші правильні форми, які учень може написати і які були б зараховані як помилка (оцінка — точний збіг); чи підказка в дужках однозначно визначає особу, час і спосіб, не видаючи відповіді; чи пояснення точне й написане природною українською; чи нова ситуація справді просить ту саму форму.
- **Результат:** 7 помилок, 17 покращень — усі застосовано. Усі 35 ключів правильні; тегам граматики відповідають усі завдання.
- **Свідомо не змінено:** у b1-g-033 і b1-g-038 множина («naapureille», «naapureita») граматично можлива, але підказка в однині, як в інших завданнях банку (позначка «monikko» стоїть, коли потрібна множина). У b1-g-058 повний об'єкт названо «genetiivi» — прийнятне для учня спрощення (це акузатив на -n).

## Помилки

| id | поле | було → стало | причина |
|---|---|---|---|
| b1-g-043 | prompt_fi | «Lääkäri ___ (antaa) minulle reseptin.» → «Eilen lääkäri ___ (antaa) minulle reseptin.» | У підказці й реченні не було часу: «Lääkäri antaa minulle reseptin» (теперішній) теж правильне й було б зараховане як помилка. Додано «Eilen», як у b1-g-007/008. |
| b1-g-051 | prompt_fi | «Hän ei ___ (puhua) ruotsia.» → «Hän ei ___ (puhua, preesens) ruotsia.» | «Hän ei puhunut ruotsia» теж правильне; додано «preesens», як у b1-g-010. |
| b1-g-054 | prompt_fi | «Naapurit ___ (tehdä) remonttia koko viikon.» → «Naapurit ___ (tehdä, preesens) remonttia koko viikon.» | Без часу «tekivät» чи «ovat tehneet» так само природні з «koko viikon». |
| b1-g-057 | prompt_fi | «Juon aamulla ___ (kahvi).» → «Juon aamuisin ___ (kahvi), en teetä.» | «Juon aamulla kahvin» (= одну чашку) теж природне; протиставлення «en teetä» лишає тільки значення «кави взагалі» (partitiivi). |
| b1-g-047 | transfer_task_fi | «Kerro, mitä perheesi on tehnyt tänään.» → «Kerro, mitä sinä ja perheesi olette jo tehneet tänään.» | «perheesi on tehnyt» — однина, тож нова ситуація не просила форми на -neet. |
| b1-g-063 | transfer_task_fi | «Kerro, mitä kaupasta puuttui viimeksi.» → «Kerro, mitä kaupassa ei ollut, kun kävit siellä viimeksi.» | «puuttua» має підмет у називному («puuttui maito»), тож не просило partitiivi після заперечення. |
| b1-g-041 | accepted_alternatives_fi | «["avustasi"]» → «["avustasi", "avustanne"]» | Ввічлива/множинна форма «avustanne» правильна й була б зарахована як помилка. |

## Покращення

| id | поле | було → стало | причина |
|---|---|---|---|
| b1-g-043 | explanation_uk | «Imperfekti, hän: antaa → antoi (a перед i стає o).» → «Imperfekti, hän: antaa → antoi (у дієсловах на -aa з a в першому складі кінцеве a перед i стає o).» | Правило a → o було сформульоване надто загально. |
| b1-g-054 | explanation_uk | «3-тя особа множини: tehdä → tekevät.» → «3-тя особа множини від основи teke-: tehdä → tekevät.» | Показано неправильну основу teke-. |
| b1-g-041 | explanation_uk | «Kiitos jostakin → elatiivi: apu → avusta (p → v). Можна й з присвійним суфіксом: avustasi.» → «Kiitos jostakin → elatiivi: apu → avusta (p → v). Можна й з присвійним суфіксом: avustasi, avustanne.» | Пояснення називає обидві прийняті форми з присвійним суфіксом. |
| b1-g-059 | accepted_alternatives_fi | «[]» → «["kirjoja"]» | «Luen kirjoja joka ilta» природне й ілюструє те саме правило (тривала дія → partitiivi). |
| b1-g-035 | explanation_uk | «Muuttaa johonkin — куди? Illatiivi: після одного голосного його подвоюють і додають -n: Ouluun.» → «Muuttaa johonkin — куди? Illatiivi: кінцевий голосний подовжується й додається -n: Oulu → Ouluun.» | Незрозуміле українське формулювання. |
| b1-g-035 | transfer_task_fi | «Kerro, mihin kaupunkiin muuttaisit Suomessa ja miksi.» → «Kerro, mihin suomalaiseen kaupunkiin haluaisit muuttaa ja miksi.» | «muuttaisit Suomessa» читалося як «переїхав би, перебуваючи у Фінляндії». |
| b1-g-036 | transfer_task_fi | «Kerro, mitä harrastusta rakastat ja miksi.» → «Kerro, mitä ruokaa tai musiikkia rakastat ja miksi.» | «rakastaa harrastusta» звучить неприродно. |
| b1-g-040 | prompt_fi | «Mietin pitkään ___ (vastaus).» → «Mietin pitkään ___ (vastaus) opettajan kysymykseen.» | Замало контексту; додано, над чим саме думають. |
| b1-g-040 | explanation_uk | «Miettiä + partitiivi: vastaus → vastausta.» → «Miettiä — дія без завершеного результату, тому partitiivi: vastaus → vastausta.» | Partitiivi тут — через дію без завершеного результату, а не як незмінне керування на зразок «rakastaa». |
| b1-g-040 | transfer_task_fi | «Kerro, mitä asiaa mietit nyt paljon.» → «Kerro, mitä asiaa mietit paljon tällä hetkellä.» | «mietit nyt paljon» — неідіоматично. |
| b1-g-046 | explanation_uk | «Пасив минулого часу: avata → avattiin.» → «Пасив минулого часу: avata → основа avat- + -tiin → avattiin.» | Додано, як утворюється форма. |
| b1-g-050 | explanation_uk | «Тип 4: tavata → tapaamme (в особових формах v → p).» → «Тип 4: tavata → основа tapaa- (v → p, t зникає, голосний подвоюється) + -mme → tapaamme.» | Пояснено й подвоєння голосного, не лише v → p. |
| b1-g-048 | transfer_task_fi | «Kerro, mitä kaverisi eivät tehneet viime viikonloppuna.» → «Kerro, mitä kaverisi eivät ehtineet tehdä viime viikonloppuna.» | Питати, чого друзі «не робили», прагматично дивно; «eivät ehtineet» — природна ситуація з тією самою формою. |
| b1-g-058 | transfer_task_fi | «Kerro, minkä asian teet tänään loppuun.» → «Kerro, minkä työn tai tehtävän teet tänään valmiiksi.» | «tehdä asia loppuun» неприродне. |
| b1-g-031 | transfer_task_fi | «Kerro, mihin laitat ruoat kaupan jälkeen.» → «Kerro, mihin laitat ostokset, kun tulet kaupasta.» | «kaupan jälkeen» незграбне. |
| b1-g-049 | transfer_task_fi | «Kerro, mitä otat yleensä aamulla.» → «Kerro, mitä otat yleensä kahvilassa.» | «mitä otat aamulla» можна зрозуміти як ліки. |
| b1-g-060 | explanation_uk | «Postpositio edessä вимагає genetiivi: aseman edessä.» → «Postpositio edessä вимагає genetiivi-форми: aseman edessä.» | Після «вимагає» бракувало форми. |

## Без змін

b1-g-029, 030, 032, 033, 034, 037, 038, 039, 042, 044, 045, 052, 053, 055, 056, 061, 062.
