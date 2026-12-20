# Мовна редакторська перевірка: 17 нових відеомісій YouTube (раунд 2026-12-20-video-2)

- **Дата:** 20.12.2026.
- **Файл:** `sources/youtube/youtube-video-missions-2026-12.json` (17 місій, додані після раунду `2026-12-20-video`).
- **Хто перевіряв:** мовний редактор-ШІ (`ai_language_editor`), окремий від автора завдань.
- **Що перевірено:** поля `title_fi`, `title_uk`, `source_note_uk`, `mission.independent_prompt_fi`, `mission.reflection_uk`, `mission.transfer_prompt_fi`, `mission.delayed_recall_prompt_fi`. Фінська граматика (відмінки, керування, присвійні суфікси, порядок слів, коми, складні слова), природність і відповідність рівню `cefr_suggested`; українська мова без русизмів; чи перше завдання питає лише про те, що випливає з назви відео й опису в каталозі (`youtube-catalog.json`: назва, `why_useful`, `yki_topics`); чи нова ситуація має сенс у Фінляндії.
- **Результат:** 2 помилки, 23 покращення — усі застосовано. Валідатор `scripts/validate_youtube_video_catalog.py` проходить.

## Помилки

| id | поле | було → стало | причина |
|---|---|---|---|
| ytm-kela-selkokieli | transfer_prompt_fi | «Sait Kelasta kirjeen, jota et ymmärrä. Soita Kelaan: kerro, mistä kirjeessä on kyse, ja pyydä selittämään asia yksinkertaisemmin.» → «Sait Kelalta kirjeen, jota et ymmärrä. Soita Kelaan: kerro, mistä kirjeestä on kyse ja mikä siinä on vaikeaa, ja pyydä virkailijaa selittämään asia yksinkertaisemmin.» | Суперечність: учень не розуміє листа, тож не може пояснити, «про що в ньому йдеться»; тепер називає, який це лист і що незрозуміло. «Kelalta» — звичний аблатив для відправника-установи; «pyydä virkailijaa selittämään» — повне керування дієслова pyytää. |
| ytm-elama-jyvaskylassa | reflection_uk | «два нові вирази якими мовці описують місто, і речення» → «два нові вирази, якими мовці описують місто, і речення» | Пропущена кома перед підрядним означальним реченням. |

## Покращення

| id | поле | було → стало | причина |
|---|---|---|---|
| ytm-mokkiviikonloppu | title_uk | «вихідні на дачі (мьокі)» → «день народження на дачі (mökki)» | Назва відео — про день народження; кирилична передача «мьокі» нестандартна, краще лишити фінське слово латиницею. |
| ytm-mokkiviikonloppu | independent_prompt_fi | «mitä mökillä tehdään ja kenen kanssa?» → «mitä puhuja kertoo mökkiviikonlopusta?» | Не припускати, що в перших трьох хвилинах уже йдеться про справи на дачі й про людей поруч (там може бути, наприклад, дорога). |
| ytm-mokkiviikonloppu | delayed_recall_prompt_fi | «mikä siitä olisi sinulle mukavinta» → «mikä niistä asioista olisi sinusta mukavinta» | Узгодження з множиною справ; «sinusta» — природна форма для думки. |
| ytm-elama-jyvaskylassa | delayed_recall_prompt_fi | «mitä muistat Jyväskylästä» → «mitä puhujat kertoivat Jyväskylästä» | Завдання з пам'яті повертає зміст відео, а не загальні знання про місто. |
| ytm-kela-selkokieli | reflection_uk | «два нові слова про державні послуги» → «два нові слова про просту мову або державні послуги» | Відео про просту мову; слів саме про державні послуги в ньому може не бути. |
| ytm-uutinen-lupiinit | independent_prompt_fi | «miksi lupiinit ovat ongelma ja mitä asialle voi tehdä?» → «miksi lupiinit ovat ongelma? Jos uutisessa kerrotaan, mitä asialle voi tehdä, kirjoita sekin.» | Назва не гарантує, що в новині названо способи боротьби. |
| ytm-lauran-paiva-2 | reflection_uk | «і те, як вони звучать літературною мовою» → «і їхні відповідники літературною мовою» | «Звучать літературною мовою» — неприродне сполучення. |
| ytm-lauran-paiva-2 | transfer_prompt_fi | «mitä teit aamulla, päivällä ja illalla, ja mikä oli päivän paras hetki» → «mitä teit aamulla, päivällä ja illalla sekä mikä oli päivän paras hetki» | Між однорідними підрядними реченнями з «ja» кома не ставиться; «sekä» уникає подвійного «ja». |
| ytm-aamutoimet | transfer_prompt_fi | «Uusi kämppäkaverisi kysyy, miten aamut sujuvat teidän kotonanne.» → «Uusi kämppäkaverisi kysyy, millaisia aamusi ovat.» | Співмешканець уже живе в тій самій квартирі; «у вашому домі» звучить нелогічно. |
| ytm-aamutoimet | delayed_recall_prompt_fi | «miten puhujien aamut erosivat toisistaan ja kumpi muistuttaa omaa aamuasi» → «millaisia puhujien aamut olivat ja kumman aamu muistuttaa enemmän omaa aamuasi» | Не припускати, що ранки мовців різні; уточнено, що порівнюється ранок кожного з мовців. |
| ytm-kuka-sa-oot | reflection_uk | «запиши, як ці питання звучать літературною мовою» → «запиши ці питання літературною мовою» | Природніше формулювання. |
| ytm-ensimmainen-paiva-suomessa | independent_prompt_fi | «missä paikoissa henkilö käy ensimmäisenä päivänään ja mitä hän tarvitsee? Kirjoita kaksi asiaa.» → «missä paikoissa henkilö käy ensimmäisenä päivänään? Kirjoita kaksi paikkaa ja mitä hän niissä tekee.» | «Що йому потрібно» — припущення про зміст; для A1–A2 чіткіше просити місця і дії. |
| ytm-ensimmainen-paiva-suomessa | reflection_uk | «два нові слова про перші справи в новій країні з відео» → «з відео два нові слова про перші справи в новій країні» | «З відео» стояло після «в новій країні» й читалося двозначно. |
| ytm-ensimmainen-paiva-suomessa | transfer_prompt_fi | «Kysy hotellin vastaanotosta» → «Kysy hotellin vastaanotossa» | Як у раунді `2026-12-20-video`: елатив можна зрозуміти як «запитай про рецепцію»; інесив однозначний. |
| ytm-hotellin-sisaankirjautuminen | transfer_prompt_fi | «kysy aamiaisen aika» → «kysy, mihin aikaan aamiainen on,» | Природніше питання про час сніданку. |
| ytm-veera-kertoo-tyostaan | reflection_uk | «два вирази розмовної фінської про роботу і те, як вони звучать літературною мовою» → «два вирази розмовної фінської з відео і їхні відповідники літературною мовою» | Розмовні вирази у відео не обов'язково стосуються роботи; природніше формулювання. |
| ytm-veera-kertoo-tyostaan | transfer_prompt_fi | «Kerro, mitä teet ja missä ja mikä työssäsi on parasta tai vaikeinta.» → «Kerro, mitä teet, missä työskentelet ja mikä työssäsi on parasta tai vaikeinta. Jos et ole nyt töissä, kerro aiemmasta työstäsi.» | Подвійне «ja» з голим «missä»; додано варіант для учня, який зараз не працює. |
| ytm-etatyopaiva | transfer_prompt_fi | «Kirjoita esihenkilölle viesti» → «Kirjoita esihenkilöllesi puhelimella viesti» | Присвійний суфікс природніший; без інтернету повідомлення пишуть із телефона. |
| ytm-ensimmainen-paiva-yliopistossa | transfer_prompt_fi | «Kysy toimistosta» → «Kysy toimistossa» | Те саме, що з «vastaanotossa»: однозначне місце. |
| ytm-aleksei-suomeksi-toissa | transfer_prompt_fi | «Kirjoita työkavereille viesti» → «Kirjoita työkavereillesi viesti» | Присвійний суфікс природніший. |
| ytm-arjen-tilanteet | title_uk | «повсякденні ситуації за один день» → «один день фінською: повсякденні ситуації» | Ближче до фінської назви «Selviydy päivästä suomeksi»; «ситуації за один день» звучить неприродно. |
| ytm-arjen-tilanteet | independent_prompt_fi | «missä arjen tilanteissa henkilö on?» → «mitä arjen tilanteita videolla on?» | Не припускати одного героя в усіх сценах; простіше для A1–A2. |
| ytm-arjen-tilanteet | delayed_recall_prompt_fi | «kerro ilman videota kaksi tilannetta videolta ja mitä niissä sanottiin» → «kerro ilman videota kahdesta videon tilanteesta ja siitä, mitä niissä sanottiin» | «Kertoa jostakin» — правильне керування; без повтору «videota … videolta». |

## Без змін

ytm-paiva-turussa, ytm-yhteisollisyys, ytm-erikoissairaanhoito — зауважень немає. В інших місіях поля, яких немає в таблицях, теж перевірено й залишено без змін.

## Що не перевірено

- Самі відео ніхто не дивився (ні автор завдань, ні редактор). Чи відео справді містить те, про що питає перше завдання (місця в Турку, справи на дачі в перших трьох хвилинах, розмова про село й місто, способи боротьби з люпином, питання в «Kuka sä oot?», розмовні вирази у відео Лаури й Веери тощо), і чи відео ще доступне, має перевірити людина.
- У каталозі для «Ensimmäinen päivä Suomessa», «Ensimmäinen päivä yliopistossa», «Matin etätyöpäivä» і «Selviydy päivästä suomeksi» зазначено, що походження голосів не перевірено; чи це живі мовці, має з'ясувати людина.

## Доповнення після раунду (20.12.2026)

- `ytm-mokkiviikonloppu`, `title_uk`: «день народження на дачі (mökki)» → «день народження на дачі». Фінське слово в українській назві списку не було позначене як фінська мова (перевірка WCAG 3.1.2 у браузерних тестах), тому його прибрано; зміст назви не змінився. Позначку вичитки оновлено для цього тексту.
