# Мовна редакторська перевірка: «Слова з цього фото» (2026-12-20-photowords)

- **Дата:** 20.12.2026.
- **Файл:** `learning/exercises/a1/image-led/photo-words-v1.json`, 26 фото, по 5 слів (130 слів) і коротка фінська назва кожного фото.
- **Хто перевіряв:** мовний редактор-ШІ (`ai_language_editor`), окремий від автора. Учителя-людину не залучено (рішення власника 20.12.2026).
- **Що перевірено:** редактор переглянув кожне з 26 фото й перевірив, що кожне речення правдиве щодо фото і що слово називає те, що на ньому справді видно; граматику й природність фінської (kirjakieli, рівень A2–B1); що слово є цілим словом свого речення й не трапляється раніше в цьому самому фото; український переклад відмінкової форми в реченні; словникову форму й значення; назву фото.
- **Результат:** 6 помилок і 17 покращень, усі застосовано; жодного фото не відкладено. Помилки — речення, які не відповідали фото (місце, кількість, напрямок).
- **Захист від повторення:** тест «every photo has its words…» (packages/domain/test/photo-words.test.ts) падає, якщо слово не є цілим словом свого речення або вперше трапляється в іншому реченні, якщо речення містить кирилицю, якщо словникова форма не прочитується, або якщо в перекладі є фінське слово в дужках.
- **Межі:** чи пам'ятає учень слова через тиждень без фото — не виміряно; рівень слів — авторська оцінка.

## Помилки

| фото | поле | нове значення | причина |
|---|---|---|---|
| pw-turku-paakirjasto | `words[2]` | «Alakerrassa vasemmalla on palvelutiski.» · palvelutiski — стійка обслуговування | Неправда щодо фото: стійка обслуговування не посередині, а внизу ліворуч на нижньому поверсі (і вона вигнута, а не кругла). Посередині стоїть лише круглий стіл. |
| pw-tampere-kaupin-kampus-pysakki | `words[4]` | «Kylteissä on myös pysäkkien numerot.» · numerot — номери | На двох табличках різні номери (C 5105 і A 0907) — це номери двох зупинок/платформ, а не один «номер зупинки». |
| pw-tampere-raitiovaunu-hameenkatu | `words[2]` | «Raitiovaunun etuosassa istuu kuljettaja.» · kuljettaja — водій | «Raitiovaunun edessä» означає «перед трамваєм» (надворі, на рейках). Водій сидить у передній частині трамвая: «etuosassa». |
| pw-jyvaskyla-nova-paivystys | `words[3]` | «Punaisen kyltin vieressä on penkki.» · penkki — лавка | Неправда щодо фото: лавка стоїть не біля дверей, а праворуч від червоної стіни-вивіски, за кілька метрів від входу. |
| pw-tampere-taloyhtion-jatepiste | `words[3]` | «Astioiden takana on kaide.» · kaide — поруччя | Неправда щодо фото: огорожа не «навколо» контейнерів — вона лише позаду і збоку (металеве поруччя над схилом), спереду відкрито. Це «kaide», а не «aita»; «aita» вже є у двох інших наборах. |
| pw-helsinki-malmin-poliisitalo | `words[1]` | «Sininen teksti on suomeksi ja ruotsiksi.» · ruotsiksi — шведською | Неточно щодо фото: немає однієї синьої таблички двома мовами. Двомовний — синій напис POLIISI / POLIS на будинку; таблички Malmi і Malm — дві окремі, кожна однією мовою. |

## Покращення

| фото | поле | нове значення | причина |
|---|---|---|---|
| pw-s-market-kauppa | `words[1]` | «Kyltti näyttää tietä pikakassalle.» · pikakassalle — до швидкої каси | «näyttää tien» (акузатив) звучить незграбно для вказівника; ідіоматично «näyttää tietä» (партитив): табличка показує дорогу. |
| pw-kerava-kerrostalo | `words[2]` | «Liikennemerkki osoittaa suojatien paikan.» · Liikennemerkki — дорожній знак | «näyttää suojatien paikan» — граматично, але незграбно; про дорожній знак природніше «osoittaa» (позначає, вказує). |
| pw-maunula-terveysasema | `words[2]` | «Sisäänkäynnin edessä on katos.» · Sisäänkäynnin — входу (перед входом) | У цьому реченні «sisäänkäynnin edessä» = «перед входом» (орудний відмінок), тож голий родовий «входу» вводить в оману. |
| pw-helsinki-raitiovaunu-13 | `words[0]` | «Raitiovaunussa on monta eri väriä.» · väriä — кольорів | Речення 0 і 1 кажуть те саме («кольори веселки» / «кольори як у веселці»). Перше речення краще зробити про кількість кольорів, тоді друге додає нове. |
| pw-vuosaari-hyvinvointikeskus-kela | `words[0]` | «Kuvassa on terveys- ja hyvinvointikeskus.» · hyvinvointikeskus — центр здоров'я та добробуту | Словникова форма «hyvinvointikeskus» сама по собі означає «центр добробуту»; «центр здоров'я та добробуту» — це все сполучення «terveys- ja hyvinvointikeskus». |
| pw-jyvaskyla-nova-paivystys | `words[0]` | «Kuvassa on päivystyksen sisäänkäynti.» · päivystyksen — відділення невідкладної допомоги | «чергова служба» — калька; українською це «відділення невідкладної допомоги». У base «цілодобова» — неточно: не кожне päivystys працює цілодобово. |
| pw-jyvaskyla-nova-paivystys | `words[4]` | «Rakennuksen edessä on kolme tolppaa.» · tolppaa — стовпчики | Низькі металеві стовпчики біля дороги фінською — «tolppa» (або «pollari»); «pylväs» — високий стовп, колона, і це слово вже є в pw-helsinki-malmin-poliisitalo. Стовпчики стоять перед усім фасадом, не лише перед дверима. |
| pw-helsinki-ekopiste-pysakointihalli | `words[1]` | «Tämä ekopiste on seinässä.» · ekopiste — екопункт (пункт прийому вторсировини) | «Tässä ekopiste on seinällä» — неприродний порядок слів; віконця вбудовані в стіну, тому «seinässä». |
| pw-helsinki-ekopiste-pysakointihalli | `words[3]` | «Jokaisella jätelajilla on oma luukku.» · luukku — віконце (отвір для скидання) | «jäte» — це сміття як речовина; власне віконце має кожен вид відходів: «jätelaji». |
| pw-helsinki-malmin-poliisitalo | `words[0]` | «Tässä talossa toimii poliisi.» · poliisi — поліція | «Tässä talossa on poliisi» можна прочитати як «у цьому будинку є поліцейський»; про установу природно «toimii». |
| pw-vantaa-ilolan-koulu | `words[1]` | «Katolla on punaiset kattotiilet.» · kattotiilet — черепиця | «(одна черепиця)» — незграбне пояснення; краще назвати окремий елемент. |
| pw-seinajoki-kela | `words[0]` | «Kuvassa on Kelan toimitalo.» · toimitalo — офісна будівля | Те саме слово в тому самому реченні («Kelan toimisto», «офіс») уже є в pw-vuosaari-hyvinvointikeskus-kela — марний дублікат. На фото вся будівля Kela; підпис фото каже «toimitalo». |
| pw-seinajoki-kela | `words[4]` | «Talon edessä on pensasaita.» · pensasaita — живопліт | «Taivaalla on pilviä» майже дослівно повторює pw-helsinki-raitiovaunu-13 (те саме слово, та сама форма). На фото добре видно живопліт уздовж будинку — нове корисне слово. |
| pw-voisalmi-palvelut | `words[2]` | «Hinnat on kirjoitettu isoilla numeroilla.» · Hinnat — ціни | «Hinnat ovat isoilla numeroilla» — неідіоматично; природно «on kirjoitettu». |
| pw-intercity-junassa | `title_fi` | InterCity-junan vaunu | Усі інші назви — іменникові групи в називному відмінку; «InterCity-junassa» (інесив, «у поїзді») як назва групи слів вибивається. На фото — салон вагона. |
| pw-rovaniemi-lentoasema-ekopiste | `title_fi` | Ekopiste Rovaniemen lentoasemalla | Назва не відповідає фото: будівлі аеропорту не видно, на фото — екопункт (смітники під навісом) біля аеропорту. |
| pw-seinajoki-kela | `title_fi` | Kelan toimitalo Seinäjoella | На фото вся офісна будівля Kela (у підписі фото — «toimitalo»); узгоджено з виправленням слова 0 цього набору. |
