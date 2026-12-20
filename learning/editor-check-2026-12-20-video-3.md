# Мовна редакторська перевірка: 11 нових відеомісій YouTube (раунд 2026-12-20-video-3)

- **Дата:** 20.12.2026.
- **Файл:** `sources/youtube/youtube-video-missions-2026-12.json` (11 місій, додані після раунду `2026-12-20-video-2`): ytm-kierratys-selkokieli, ytm-lajittelu-kotona, ytm-muovin-matka, ytm-suomeksi-asuminen, ytm-ensimmainen-oma-koti, ytm-omaan-kotiin-muuttaminen, ytm-juhannus, ytm-ystavanpaiva, ytm-joulu-suomessa, ytm-keliakia-laakarissa, ytm-kela-kuntoutus.
- **Хто перевіряв:** мовний редактор-ШІ (`ai_language_editor`), окремий від автора завдань.
- **Що перевірено:** поля `title_fi`, `title_uk`, `source_note_uk`, `mission.independent_prompt_fi`, `mission.reflection_uk`, `mission.transfer_prompt_fi`, `mission.delayed_recall_prompt_fi`. Фінська граматика (відмінки, керування, присвійні суфікси, порядок слів, коми, складні слова), природність і відповідність рівню `cefr_suggested`; українська мова без русизмів і без фінських слів в українській назві; чи перше завдання питає лише про те, що випливає з назви відео й опису в каталозі (`youtube-catalog.json`: назва, канал, `why_useful`); чи нова ситуація реальна для життя у Фінляндії й не вимагає фактів, які можуть бути хибними; чи `title_fi` зберігає формулювання автора відео.
- **Результат:** 3 помилки, 22 покращення — усі застосовано. Валідатор `scripts/validate_youtube_video_catalog.py` проходить.

## Помилки

| id | поле | було → стало | причина |
|---|---|---|---|
| ytm-suomeksi-asuminen | title_uk | «подкаст «Suomeksi»: житло» → «навчальний подкаст: житло» | Фінське слово в українській назві не позначене як фінська мова (перевірка WCAG 3.1.2 у браузерних тестах); фінська назва подкасту лишається в `title_fi`. |
| ytm-juhannus | title_uk | «Іванів день (juhannus) у Фінляндії» → «Іванів день у Фінляндії» | Те саме: фінське слово в дужках в українському тексті. |
| ytm-keliakia-laakarissa | title_fi | «Selkokieli: Onkohan minulla keliakia?» → «Selkokieli: Onkohan minulla keliakia? Keliaakikko lääkärissä» | У назві автора відео друга частина — не прикраса, а зміст («людина з целіакією у лікаря»), на який спирається українська назва «у лікаря»; відновлено повну назву. |

## Покращення

| id | поле | було → стало | причина |
|---|---|---|---|
| ytm-kierratys-selkokieli | transfer_prompt_fi | «mihin hän laittaa maitopurkin, lasipurkin ja ruoantähteet?» → «mihin hänen pitää laittaa maitopurkki, lasipurkki ja ruoantähteet?» | Порада про правило сортування: «hänen pitää» природніше за простий теперішній час; у конструкції необхідності з «pitää» повний додаток стоїть у називному відмінку. |
| ytm-kierratys-selkokieli | reflection_uk | «два нові слова про сортування сміття з відео» → «з відео два нові слова про сортування сміття» | «Сміття з відео» читалося двозначно. |
| ytm-kierratys-selkokieli | delayed_recall_prompt_fi | «miten jätteet lajitellaan Suomessa» → «mitä jätteitä videossa mainittiin ja mihin ne lajitellaan» | Завдання з пам'яті повертає зміст відео, а не загальні знання (як у раунді `2026-12-20-video-2`). |
| ytm-lajittelu-kotona | independent_prompt_fi | «mitä videossa neuvotaan lajittelusta kotona?» → «mitä neuvoja videossa annetaan jätteiden lajitteluun kotona?» | «Neuvoa» вимагає того, кому радять; «antaa neuvoja johonkin» — природне керування і збігається з «Kirjoita kaksi neuvoa». |
| ytm-lajittelu-kotona | reflection_uk | «два нові слова про сортування вдома з відео» → «з відео два нові слова про сортування вдома» | «Вдома з відео» читалося двозначно. |
| ytm-lajittelu-kotona | transfer_prompt_fi | «ehdota, miten lajittelette jätteet keittiössä, ja kerro, kuka vie roskat jätepisteelle millä viikolla» → «ehdota, miten lajittelette jätteet keittiössä ja kuka vie roskat jätepisteelle milläkin viikolla» | Черговість — теж пропозиція, а не «розповідь»; «milläkin viikolla» — «кожного разу іншого тижня»; між однорідними підрядними з «ja» кома не ставиться. |
| ytm-muovin-matka | title_uk | «шлях пластику: сортування упаковок» → «шлях пластику: сортування й переробка упаковок» | Ближче до назви відео «lajittelu ja kierrätys». |
| ytm-muovin-matka | independent_prompt_fi | «siinä järjestyksessä kuin kuulit ne» → «samassa järjestyksessä kuin kuulit ne» | «Samassa … kuin» — нормативне порівняння; «siinä järjestyksessä» вимагає «jossa». |
| ytm-suomeksi-asuminen | independent_prompt_fi | «mitä puhujat kertovat asumisesta?» → «mitä podcastissa kerrotaan asumisesta?» | Не припускати, що в подкасті кілька мовців. |
| ytm-suomeksi-asuminen | transfer_prompt_fi | «Etsit uutta asuntoa. Soita vuokranantajalle» → «Etsit uutta asuntoa ja näit vuokrailmoituksen. Soita vuokranantajalle» | Без оголошення незрозуміло, якому орендодавцеві телефонувати й про яку квартиру питати. |
| ytm-ensimmainen-oma-koti | transfer_prompt_fi | «mitä itse olisit halunnut tietää» → «mitä itse olisit halunnut tietää ennen ensimmäistä muuttoasi» | Уточнено, про який момент ідеться. |
| ytm-ensimmainen-oma-koti | delayed_recall_prompt_fi | «kerro ilman videota, mitä ensimmäiseen omaan kotiin muuttajan pitää muistaa» → «kerro ilman videota kaksi neuvoa, jotka videossa annettiin ensimmäiseen omaan kotiin muuttavalle» | Завдання з пам'яті повертає поради з відео, а не загальні знання. |
| ytm-omaan-kotiin-muuttaminen | independent_prompt_fi | «mitä muuttajan pitää videon mukaan tehdä ennen muuttoa tai muuttopäivänä?» → «mitä muuttajan pitää videon mukaan tehdä tai muistaa, kun hän muuttaa uuteen kotiin? Kirjoita kaksi asiaa.» | Назва не гарантує, що у відео йдеться саме про час «до переїзду» чи «в день переїзду» (може бути й після вселення); додано кількість, як в інших місіях. |
| ytm-omaan-kotiin-muuttaminen | transfer_prompt_fi | «ja kysy, mitä sinun pitää tehdä» → «ja kysy, mitä sähkösopimukselle pitää tehdä» | Питання було надто розмите для листа енергокомпанії. |
| ytm-omaan-kotiin-muuttaminen | delayed_recall_prompt_fi | «kerro ilman videota, mitä muuton yhteydessä pitää muistaa» → «kerro ilman videota kaksi asiaa, jotka muuttajan pitää muistaa Sivakan mukaan» | Завдання з пам'яті повертає зміст відео, а не загальні знання. |
| ytm-joulu-suomessa | transfer_prompt_fi | «… kenen kanssa ja mitä syöt.» → «… kenen kanssa ja mitä syöt. Jos et vietä joulua, kerro, mitä teet joululomalla.» | Варіант для учня, який не святкує Різдво. |
| ytm-keliakia-laakarissa | transfer_prompt_fi | «Varaa puhelimessa aika» → «Varaa puhelimitse aika» | «Puhelimitse» — усталений вираз для «телефоном»; «puhelimessa» означає «під час розмови / в телефоні». |
| ytm-kela-kuntoutus | title_fi | «Kelan kuntoutuspalvelut selkokielellä» → «Kelan kuntoutuspalvelut (selkokieli)» | Ближче до назви автора «Kelan Kuntoutuspalvelut FI selkokieli» (позначку «FI» і зайву велику літеру прибрано), той самий вигляд, що в «Ystävänpäivä Suomessa (selkokieli)». |
| ytm-kela-kuntoutus | title_uk | «реабілітація від Kela (проста мова)» → «реабілітаційні послуги Kela (проста мова)» | «Від» на позначення установи-надавача — калька; ближче до фінської назви. |
| ytm-kela-kuntoutus | independent_prompt_fi | «mitä kuntoutus on ja kuka voi saada sitä Kelasta?» → «mitä kuntoutus on ja millaisia kuntoutuspalveluja videossa mainitaan? Jos videossa kerrotaan, kuka voi saada kuntoutusta, kirjoita sekin.» | Назва обіцяє перелік послуг, але не гарантує, що названо, хто має на них право; «Kelasta» в значенні «від Kela» — неточно (див. «Kelalta» в раунді `2026-12-20-video-2`). |
| ytm-kela-kuntoutus | reflection_uk | «два нові слова про державні послуги» → «два нові слова про реабілітацію або державні послуги» | Відео про реабілітацію; слів саме про державні послуги в ньому може не бути. |
| ytm-kela-kuntoutus | transfer_prompt_fi | «mistä hän voi kysyä apua» → «mistä hän voi hakea apua» | «Hakea apua» — природна сполука; уникає повтору «kysyä … kysyä». |

## Без змін

ytm-ystavanpaiva — зауважень немає. В інших місіях поля, яких немає в таблицях, теж перевірено й залишено без змін (зокрема `source_note_uk` усіх 11 місій). У `title_fi` місій ytm-kierratys-selkokieli, ytm-muovin-matka, ytm-suomeksi-asuminen і ytm-omaan-kotiin-muuttaminen прибрано лише прикраси назви автора (номер епізоду, рівень, «-video», дефіс замість тире, мала літера після тире); формулювання автора збережено.

## Що не перевірено

- Самі відео ніхто не дивився (ні автор завдань, ні редактор). Чи відео справді містить те, про що питає перше завдання (які відходи й куди їх сортувати, поради HSY, етапи шляху пластикової упаковки, про що йдеться в перших трьох хвилинах подкасту, поради для першого власного житла й для переїзду від Sivakka, звичаї Іванового дня, Дня друзів і Різдва, симптоми й слова лікаря у відео про целіакію, які послуги Kela називає), і чи відео ще доступне, має перевірити людина.
- Чи справді відео «Muovin matka» (Satakunnan Museo) пояснює етапи переробки, а не, наприклад, історію пластику, має перевірити людина.
- Відео про целіакію й реабілітацію Kela — не медична й не соціальна порада; нова ситуація в цих місіях не оцінюється, і відповідь учня може містити неточні факти про послуги — це не перевіряється.
