# Вичитка мовним редактором-ШІ: «Речення двома голосами» (23.12.2026)

Окремий редактор-ШІ, який не писав цих матеріалів, прочитав усі 36 речень, питання, варіанти, пропуски, переклади й пояснення. Він запропонував 67 змін: 24 помилки й 43 покращення. Внесено всі.

**Обсяг:** `learning/exercises/b1/listening/voice-sentences-v1.json` — 6 наборів, 24 речення першого проходу й 12 речень перевірки через 7 днів.

**Що було не так:**

- неправильних ключів не було, але в 17 реченнях питання або варіант підказували слово, яке потім треба почути й записати (*Matkatoimistolle* — *matkatoimiston kautta*). Тепер це перевіряє `validateVoiceSet`: питання й варіанти не мають слів тієї самої основи, що й пропуск;
- частину відповідей можна було вгадати без запису: варіанти зроблено правдоподібнішими й однаковими за формою;
- кілька пояснень були неточні (*sanomattakin*, *kehottaa*, *missä tahansa*).

**Речення, яких не змінено, бо вони звучать у записі:** *sinun tarvitsee saapua* (у ствердженні звичайно кажуть *sinun pitää*; про це сказано в поясненні), *syy talvionnettomuuksille* (частіше *syy johonkin*; його більше не пропонуємо повторювати вголос), *paikkoihin, mihin* (на письмі частіше *joihin*).

**Не перевірено:** словник і поради Kielitoimisto та граматика VISK з цього середовища недоступні. Записів редактор не слухав.

## Усі зміни (67)

| Де | Було | Стало | Вид |
|---|---|---|---|
| vx-matkalla, речення 3: Nykyään lentomatkoja…, варіант 2 | Vertailevat hintoja. | Etsivät halvinta lentoa. | помилка |
| vx-matkalla, речення 4: Kaikki muutok…, пропущені слова | matkatoimiston kautta | tulisi kuitenkin ohjata | помилка |
| vx-matkalla, речення 4: Kaikki muutok…, пояснення | «Kautta» з родовим відмінком — через: «matkatoimiston kautta». «Eikä suoraan hotelliin» — а не прямо в готель. | «Tulisi … ohjata» — слід би спрямовувати. «Kautta» з родовим відмінком — через: «matkatoimiston kautta». | покращення |
| vx-matkalla, перевірка 1: Yöjunissa konduktööri…, пропущені слова | kerätä passit | ei tarvitse häiritä | помилка |
| vx-matkalla, перевірка 2: Kaikissa tapauksissa…, варіант 2 | Matkatoimiston sivuilla. | Käymällä matkatoimistossa. | покращення |
| vx-matkalla, перевірка 2: Kaikissa tapauksissa…, варіант 3 | Lentokentän tiskillä. | Täyttämällä lomakkeen netissä. | покращення |
| vx-matkalla, перевірка 2: Kaikissa tapauksissa…, переклад | У будь-якому разі бронювати треба телефоном, безпосередньо в авіакомпанії. | В усіх випадках бронювати треба телефоном, безпосередньо в авіакомпанії. | покращення |
| vx-tyo, опис набору | Про звичаї на роботі, галузі й курси | Студентські візи, командна робота, екскурсії й курси | помилка |
| vx-tyo, речення 1: Opiskelijaviisumeita…, варіант 2 | Sitä haetaan eri tavalla kuin muita viisumeja. | Sitä ei haeta samalla tavalla kuin turistiviisumia. | помилка |
| vx-tyo, речення 1: Opiskelijaviisumeita…, варіант 3 | Sitä ei tarvita lyhyeen kurssiin. | Sitä ei tarvita lyhyttä kurssia varten. | покращення |
| vx-tyo, речення 1: Opiskelijaviisumeita…, переклад | Щодо студентських віз зазвичай діють інші вимоги й інший порядок подання, ніж для туристичних і робочих. | Для студентських віз зазвичай діють інші вимоги й інший порядок подання заяви, ніж для туристичних і робочих. | помилка |
| vx-tyo, речення 1: Opiskelijaviisumeita…, пояснення | «Hakuprosessi» — порядок подання, від «hakea». | «Hakuprosessi» — порядок подання заяви, від «hakea». | покращення |
| vx-tyo, речення 4: Tyypillisesti näihin…, пояснення | «Tyypillisesti» — зазвичай. «Osallistumisesta peritään» — за участь беруть (платять за що? — «-sta»). | «Tyypillisesti» — зазвичай. «Periä» з елативом (-sta) — брати плату за щось: «osallistumisesta». | покращення |
| vx-tyo, перевірка 1: Matkustaminen ja oppiminen…, питання | Kuka valitsee matkustamisen ja oppimisen yhä useammin? | Ketkä haluavat entistä useammin matkustaa ja oppia samalla? | помилка |
| vx-tyo, перевірка 1: Matkustaminen ja oppiminen…, варіанти | "Välivuotta suunnitteleva", "Eläkkeelle jäänyt", "Työtä etsivä" | "Välivuotta suunnittelevat.", "Eläkkeelle jääneet.", "Työtä etsivät." | помилка |
| vx-tyo, перевірка 2: Kurssilla käydään…, питання | Millainen kurssi on? | Miten aiheita käsitellään kurssilla? | помилка |
| vx-tyo, перевірка 2: Kurssilla käydään…, варіанти | "Lyhyt, vain tärkeimmät asiat", "Verkossa oman aikataulun mukaan suoritettava", "Perusteellinen ja käytännöllinen" | "Lyhyesti ja vain teoriassa.", "Itsenäisesti verkossa, omassa tahdissa.", "Perusteellisesti ja itse tekemällä." | помилка |
| vx-turvallisuus, назва набору | Безпека вдома й надворі | Здоров'я й безпека | покращення |
| vx-turvallisuus, опис набору | Попередження й поради: лід, вода, електрика | Попередження й поради: слизькі сходи, вода, самопочуття, електрика | покращення |
| vx-turvallisuus, речення 1: Yleisin syy…, пропущені слова | erityisesti portaiden liukkaus | erityisesti portaiden | помилка |
| vx-turvallisuus, речення 1: Yleisin syy…, варіант 2 | Koska autoja on enemmän. | Koska ajetaan liian kovaa. | покращення |
| vx-turvallisuus, речення 2: Joillakin alueilla…, пропущені слова | yhden minuutin ajan | Joillakin alueilla riittää | помилка |
| vx-turvallisuus, речення 2: Joillakin alueilla…, варіант 3 | Aina useita minuutteja. | Se riippuu veden määrästä. | покращення |
| vx-turvallisuus, речення 3: Voin kuumetta…, варіант 1 | Hän on kipeä mutta jaksaa työskennellä. | Hän on vähän sairas mutta jaksaa tehdä töitä. | помилка |
| vx-turvallisuus, речення 3: Voin kuumetta…, варіант 2 | Hän on niin sairas, ettei jaksa nousta. | Hän on niin sairas, ettei jaksa nousta sängystä. | покращення |
| vx-turvallisuus, речення 3: Voin kuumetta…, переклад | Якщо не зважати на температуру й біль у горлі, почуваюся добре, і сил досить, щоб дбати про роботу віддалено. | Якщо не зважати на температуру й біль у горлі, почуваюся добре й маю досить сил, щоб виконувати свою роботу віддалено. | покращення |
| vx-turvallisuus, речення 4: Nauti alkoholijuomia…, питання | Mitä alkoholista sanotaan? | Mikä neuvo alkoholista annetaan? | покращення |
| vx-turvallisuus, речення 4: Nauti alkoholijuomia…, варіанти | "Pieni määrä ei vaikuta kehoon mitenkään.", "Se vaikuttaa ihmisiin eri tavoin.", "Se ei vaikuta kaikkiin." | "Älä juo alkoholia lainkaan.", "Älä juo liikaa.", "Älä juo tyhjään vatsaan." | покращення |
| vx-turvallisuus, перевірка 1: Ensinnäkin valaisimen…, варіант 1 | Hankkia kaupasta kokonaan uusi johto. | Vaihtaa valaisimeen uusi johto. | покращення |
| vx-turvallisuus, перевірка 2: Paikalli viranomai…, питання | Mitä lähellä asuvien pitää tehdä? | Mitä tehtaan lähellä asuvien pitää tehdä? | покращення |
| vx-turvallisuus, перевірка 2: Paikalli viranomai…, варіант 1 | Pysyä sisällä. | Jäädä kotiin. | помилка |
| vx-turvallisuus, перевірка 2: Paikalli viranomai…, пояснення | «Kehottaa» веде до форми «-maan»: «pysymään, sammuttamaan, välttämään». | «Kehottaa» — закликати: кого — партитив («asuvia»), що робити — форма «-maan/-mään»: «pysymään, sammuttamaan, välttämään». | помилка |
| vx-luonto, речення 1: Suomi on erinomainen…, варіант 2 | Siellä on vähän järviä mutta paljon jokia. | Siellä on hyvä kalastaa. | покращення |
| vx-luonto, речення 1: Suomi on erinomainen…, варіант 3 | Siellä sataa paljon. | Siellä on hyvä vaeltaa. | покращення |
| vx-luonto, речення 1: Suomi on erinomainen…, пояснення | «Sekä … että» — і…, і. | «Sekä … että» — і…, і…: і в озерах, і біля узбережжя. | покращення |
| vx-luonto, речення 2: Patikointi on…, питання | Mitä patikoidessa tehdään? | Mitä tässä harrastuksessa tehdään? | покращення |
| vx-luonto, речення 3: Biisonit, hirvet…, варіант 3 | Ne voivat käydä ihmisen kimppuun. | Ne käyvät joskus ihmisen kimppuun. | помилка |
| vx-luonto, речення 4: Alueella asuu…, варіант 1 | Siellä elää paljon eri eläimiä. | Siellä elää monenlaisia eläimiä. | помилка |
| vx-luonto, речення 4: Alueella asuu…, варіант 2 | Siellä on lintuja mutta ei muita eläimiä. | Siellä kasvaa harvinaisia kasveja. | покращення |
| vx-luonto, речення 4: Alueella asuu…, пояснення | Після «paljon» — партитив: «lajeja». | Після «paljon» — партитив: «lintulajeja». | покращення |
| vx-luonto, перевірка 1: Jäisillä ja lumisilla…, питання | Millainen on jäinen tie? | Mikä jäisellä tiellä on ongelmana? | помилка |
| vx-luonto, перевірка 1: Jäisillä ja lumisilla…, варіанти | "Kapeampi kuin asfalttitie", "Nopeampi ajaa kuin asfaltti", "Liukkaampi kuin asfaltti" | "Valaistus on huono.", "Tie on liian kapea.", "Renkaiden pito on huono." | помилка |
| vx-kulttuuri, речення 1: Jos kuvan ottaminen…, питання | Saako videota kuvata, jos valokuvaaminen on kielletty? | Milloin videota ei saa kuvata? | покращення |
| vx-kulttuuri, речення 1: Jos kuvan ottaminen…, варіанти | "Saa, jos video on lyhyt.", "Ei saa.", "Saa, jos maksaa erikseen." | "Kun esitys on alkanut.", "Kun valokuvaaminen on kielletty.", "Kun paikalla on lapsia." | покращення |
| vx-kulttuuri, речення 2: Joillakin festivaaleilla…, варіанти | "Halvemmat liput", "Ohjelmaa lapsille joka päivä", "Oma paikka telttailuun" | "Halvempia lippuja.", "Ohjelmaa lapsille joka päivä.", "Omia telttapaikkoja." | покращення |
| vx-kulttuuri, речення 2: Joillakin festivaaleilla…, переклад | На деяких фестивалях є окремі місця для кемпінгу для сімей з дітьми. | На деяких фестивалях для сімей з дітьми є окремі зони кемпінгу. | покращення |
| vx-kulttuuri, речення 3: Sanomattakin on selvää…, варіант 1 | Sen, joka osaa sukulaiskieltä. | Sen, joka osaa jotakin sukulaiskieltä. | покращення |
| vx-kulttuuri, речення 3: Sanomattakin on selvää…, пояснення | «Sanomattakin» — навіть не кажучи: «-matta» означає «без цієї дії». | «Sanomattakin on selvää» — і без слів зрозуміло; «-matta» означає «без цієї дії»: «sanomatta» — не кажучи. | помилка |
| vx-kulttuuri, речення 4: Jos haluat olla…, варіант 3 | Tulemalla ajoissa. | Tulemalla aikaisin. | помилка |
| vx-kulttuuri, речення 4: Jos haluat olla…, переклад | …щоб отримати місце для намету біля музики. | …щоб отримати місце для намету поближче до музики. | покращення |
| vx-kulttuuri, речення 4: Jos haluat olla…, пояснення | «Saadaksesi» — щоб тобі дісталося: стисла форма замість «jotta saat». | «Saadaksesi» — щоб тобі дісталося, замість «jotta saat». У ствердженні звичайно кажуть «sinun pitää»; «tarvitsee» — здебільшого в запереченні: «ei tarvitse». | покращення |
| vx-kulttuuri, перевірка 1: Monissa osissa…, питання | Mitä vilkuttaminen usein tarkoittaa? | Mitä tämä ele usein tarkoittaa? | покращення |
| vx-kulttuuri, перевірка 1: Monissa osissa…, пропущені слова | ystävällinen ele | Monissa osissa maailmaa | покращення |
| vx-kulttuuri, перевірка 2: Siitä huolimatta…, варіант 3 | Sitä juodaan liikaa. | Sitä juodaan vuosi vuodelta enemmän. | покращення |
| vx-viranomaiset, речення 1: Vaatimuksiin saattaa…, варіант 2 | Maksua pankkiin. | Maksua etukäteen. | покращення |
| vx-viranomaiset, речення 2: Jokaisella maalla…, варіант 1 | Se riippuu maan laista. | Se riippuu maasta. | помилка |
| vx-viranomaiset, речення 2: Jokaisella maalla…, варіант 3 | Ne voi valita itse. | Se riippuu auton koosta. | покращення |
| vx-viranomaiset, речення 3: Yleisesti ottaen…, пропущені слова | viisumin hankkimisen | missä tahansa vieraassa maassa | помилка |
| vx-viranomaiset, речення 3: Yleisesti ottaen…, питання | Mitä pitkä oleskelu ulkomailla yleensä vaatii? | Milloin viisumi pitää yleensä hankkia, jos aikoo olla ulkomailla pitkään? | покращення |
| vx-viranomaiset, речення 3: Yleisesti ottaen…, варіанти | "Asunnon ennen matkaa.", "Viisumin ennen matkaa.", "Kielitodistuksen." | "Vasta perillä.", "Ennen matkaa.", "Rajalla." | покращення |
| vx-viranomaiset, речення 3: Yleisesti ottaen…, пояснення | «Missä tahansa» — де завгодно. | «Missä tahansa vieraassa maassa» — у будь-якій чужій країні. | покращення |
| vx-viranomaiset, речення 4: Tulovero muodostuu…, переклад | …а ставки й розряди дуже відрізняються від країни до країни. | …а податкові ставки й категорії дуже відрізняються від країни до країни. | покращення |
| vx-viranomaiset, перевірка 2: Viranomaisten vahvistettua…, пропущені слова | äänestäjän henkilöllisyyden | pudottaa kirjekuoren vaaliuurnaan | помилка |
| vx-viranomaiset, перевірка 2: Viranomaisten vahvistettua…, варіант 2 | Ketä äänestäjä kannattaa. | Onko äänestäjä jo äänestänyt. | покращення |
| vx-viranomaiset, перевірка 2: Viranomaisten vahvistettua…, переклад | …він опускає конверт у виборчу урну й розписується в списку виборців. | …він опускає конверт у виборчу скриньку й розписується в списку виборців. | покращення |
| vx-matkalla, речення 4; vx-luonto, перевірка 2; vx-kulttuuri, перевірка 1: варіанти | без крапки в кінці | з крапкою, як в інших наборах | покращення |
| vx-turvallisuus, речення для повторення вголос | речення 1 і 4 | речення 2 і 4: «syy talvionnettomuuksille» — слабкий зразок для повторення | покращення |
