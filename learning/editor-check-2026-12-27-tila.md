# Вичитка мовним редактором-ШІ: 29 нових уривків живої розмови (раунд 2026-12-27-tila)

- **Дата:** 27.12.2026.
- **Файли:** `learning/exercises/b1/audio-long/human-talk-v1.json` (29 нових уроків), пояснення слів до них у `learning/exercises/b1/audio-long/listening-glosses-v1.json` і один блок курсу в `learning/plans/course-v1.json`, де додано новий запис.
- **Хто перевіряв:** мовний редактор-ШІ (`ai_language_editor`), який цих завдань не писав. Людину не залучено (рішення власника 20.12.2026).
- **Що перевіряли:** питання, варіанти, пояснення, назви, слова до записів, завдання для власної розповіді й український переклад. Слова мовців не правили: це точний текст живого мовлення.

Вичитка йшла трьома проходами (58, 17 і 14 змін, разом 89). Між ними мовна модель розв'язувала питання без записів, і ті, що вгадувалися впевнено, переписано: спершу 83 із 87 правильних і 46 упевнених, в останній раз 83 із 86 і 28.

Частина змін першого проходу стосується питань, які потім замінено повністю; у другому й третьому проходах їхні нові версії вичитано. Після третього проходу змінено одне питання: в уривку korkea-tuoli тепер «Mikä oli yksi tuolin eduista?», бо попереднє формулювання підказувало відповідь на перше питання.

Після вичитки в тексті leipaa-postissa змінено лише розділові знаки: кому на крапку й новий абзац.

**Не перевірено:** записів ніхто не слухав на слух; межі й текст звірено програмами розпізнавання мовлення. Редактор не користувався словником і програмою розбору форм. Редактор сумнівається, але лишив: «ihmiset hiljentyvät» про молитву трохи розпливчасте, а «Istuallaan» схоже на сказане «istuu».

## Запропоновані зміни (89)

| Прохід | Уривок | Де | Було | Стало | Чому |
|---|---|---|---|---|---|
| 1 | talk-tervetuloa-moskeijaan | questions[1].prompt_fi | Kuka vieraita on vastassa Minan lisäksi? | Kuka on vieraita vastassa Minan lisäksi? | Неприродний порядок слів; усталено «olla jotakuta vastassa». |
| 1 | talk-tervetuloa-moskeijaan | questions[2].options_fi[2] | Solmia avioliittoja | Toimittaa häämenoja | «Solmia avioliittoja» означає, що він сам бере шлюб (і не раз). Імам проводить обряд. |
| 1 | talk-tervetuloa-moskeijaan | glosses[6].gloss_uk | вінчає, одружує | одружує | «Вінчає» — лише про християнський обряд, а тут ідеться про імама. |
| 1 | talk-tervetuloa-moskeijaan | speak_fi | Vieras tulee sinulle tärkeään paikkaan. Toivota hänet tervetulleeksi ja kerro, mitä siellä tehdään ja kuka siellä on. | Vieras tulee sinulle tärkeään paikkaan. Toivota hänet tervetulleeksi ja kerro, mitä siellä tehdään ja ketkä siellä käyvät. | Українською «хто там буває», а фінською було «хто там є»; тексти мають збігатися. |
| 1 | talk-mihin-suuntaan | questions[1].why_uk | Люди в іншій країні й не бачать, у якому боці Мекка. | Мекка в зовсім іншій країні, тож не завжди зрозуміло, у який бік молитися. | Було незграбно («Люди в іншій країні й не бачать, у якому боці Мекка»); у тексті «не завжди можна знати». |
| 1 | talk-korkea-tuoli | speak_fi | Kuvaile jokin esine, jota käytettiin ennen eri tavalla kuin nyt. Mikä on muuttunut? | Kuvaile esinettä, jota käytettiin ennen eri tavalla kuin nyt. Mikä on muuttunut? | Дієслово kuvailla вимагає партитива. |
| 1 | talk-kaksi-ovea | title_fi | Kaksi eteistä | Erikseen vai yhdessä? | «Eteinen» — передпокій, а не вхід; у тексті йдеться про sisäänkäynti й про те, сидять окремо чи разом. |
| 1 | talk-kaksi-ovea | scene_uk | Екскурсія мечеттю для дітей. Діти помітили, що входів два. | Екскурсія мечеттю для дітей. Тут — про те, де під час зібрань сидять люди. | Сцена підказувала ключ першого запитання («входів два»), а того, що це помітили діти, у тексті немає. |
| 1 | talk-kaksi-ovea | spoken_forms[6].written_fi | voi avata | pystyy avaamaan | Літературна форма того самого дієслова: pystyä + -maan; «voi avata» — уже інше слово. |
| 1 | talk-mika-on-ikoni | questions[0].options_fi[2] | Ei vielä yhtään | Eivät vielä yhtään | Підмет запитання в множині (lapset näkevät), тому «eivät». |
| 1 | talk-mika-on-ikoni | questions[2].prompt_fi | Mitä sana tarkoittaa tässä talossa? | Mitä sana tarkoittaa kirkossa? | «Tässä talossa» про церкву неприродно й нечітко. |
| 1 | talk-jauhokuorma | questions[2].options_fi[1] | Täytetään ämpäreitä | Lasketaan ämpärit | Кількість знають не тому, що наповнюють відра, а тому, що їх рахують: одне, два чи три. |
| 1 | talk-jauhokuorma | speak_uk | Розкажи про роботу, яку двоє роблять разом. Хто за що відповідає? | Розкажи про роботу, яку двоє роблять разом. Хто що робить? | Фінською «kuka tekee mitäkin» — хто що робить, а не хто за що відповідає. |
| 1 | talk-taikina-kay | questions[1].options_fi[1] | Ennen auringonnousua | Jo ennen viittä | Улітку у Фінляндії сонце сходить до четвертої, тож «до сходу сонця» хибне; за текстом — близько четвертої. |
| 1 | talk-taikina-kay | questions[1].options_fi[2] | Lounaan jälkeen | Vasta kymmenen jälkeen | «Після обіду» суперечить слову aamulla в самому запитанні. |
| 1 | talk-taikina-kay | questions[2].prompt_fi | Kauanko taikinat ovat rauhassa? | Kauanko taikinat happanevat? | «Ovat rauhassa» хибне: тісто не лишають у спокої, протягом дня в нього досипають борошно. |
| 1 | talk-uunin-lampo | questions[1].evidence_fi | ku mummot on aikanaan | samalla tavalla ku mummot on aikanaan | Повна фраза справді показує наслідування («так само, як бабусі»). |
| 1 | talk-lammin-leipa | glosses[4].gloss_uk | встигає (розм.) | встигають (розм.) | У тексті множина: ne ei kerkee. |
| 1 | talk-ei-heti-viipaleiksi | text | reilun puolivuorokautta | reilun puoli vuorokautta | Орфографія субтитру: puoli vuorokautta пишеться окремо; мовлення не змінюється. |
| 1 | talk-ei-heti-viipaleiksi | questions[2].evidence_fi | reilun puolivuorokautta | reilun puoli vuorokautta | Разом із виправленням субтитру: пишеться окремо. |
| 1 | talk-mita-muuttaisit | questions[2].options_fi[2] | Omaa rahaa tilalle | Maata viljeltäväksi | «Omaa rahaa tilalle» — неприродна фінська й неясний зміст. |
| 1 | talk-leipaa-postissa | spoken_forms[3].written_fi | katsottaisiin | katsoisi | Kattos — умовний спосіб однини активу (katsoisi), а не пасив. |
| 1 | talk-leipaa-postissa | spoken_forms[4].written_fi | laitettaisiin | laittaisi | Laittas — актив (laittaisi); пасив у тексті звучить інакше: laitettas. |
| 1 | talk-terveisia-ostajille | questions[1].why_uk | Мовець сам органічний виробник. | Мовець — органічний виробник, тобто вирощує без хімічних засобів захисту рослин. | Пояснення не показувало зв'язку між luomu та ключем. |
| 1 | talk-terveisia-ostajille | questions[2].prompt_fi | Mistä hän lupaa huolehtia? | Mistä hän yrittää huolehtia? | У тексті немає обіцянки: yritetään — «намагаємося». |
| 1 | talk-terveisia-ostajille | questions[2].options_fi[1] | Hyvästä mausta | Korkeasta tasosta | У тексті йдеться про якість (laatu), а про смак прямо не сказано. |
| 1 | talk-terveisia-ostajille | glosses[6].gloss_uk | подобається (розм.) | люблять (розм.) | У тексті «ihmiset tykkää ostaa» — «люди люблять купувати». |
| 1 | talk-perunasta-apua | scene_uk | Розповідь про ферму, де вирощують полуниці. Тут — як фермер урятував молоді кущі від шкідника. | Розповідь про ферму, де вирощують полуниці. Тут — як молоді кущі врятували від шкідника. | Стать і роль мовця з тексту не відомі; безособова форма точніша. |
| 1 | talk-perunasta-apua | questions[1].evidence_fi | kovasti perunassa | siellähän oli viljasepän toukkaa | «Kovasti perunassa» саме собою не доводить, що там були шкідники. |
| 1 | talk-vuokramehilaiset | questions[0].options_fi[2] | Lainaksi lähiseudulta | Seudun tarhaajalta | «Lainaksi» — позичені безкоштовно, а вулики орендовані (vuokrapesiä); пояснення теж каже про оренду. |
| 1 | talk-vuokramehilaiset | questions[0].evidence_fi | Saattiin näitä vuokrapesiä | lähesiltä mehiläishoitajalta | Підтверджує саме новий ключ: у пасічника поблизу. |
| 1 | talk-kori-kiertaa | questions[0].options_fi[2] | Niistä saa luopua. | Ne saa heittää pois. | «Niistä saa luopua» — туманно; за текстом кошики можна просто викинути. |
| 1 | talk-kori-kiertaa | questions[0].why_uk | Гірші ящики віддають покупцям і кажуть їх потім викинути. | Гірші кошики віддають покупцям і кажуть їх потім викинути. | Скрізь у цьому уроці йдеться про кошик, а не про ящики. |
| 1 | talk-kori-kiertaa | speak_uk | Як ти зменшуєш кількість сміття вдома? Розкажи про один спосіб, що працює, і один, що не вийшов. | Як ти зменшуєш кількість сміття вдома? Розкажи про один спосіб, що працює, і один, що не спрацював. | «Спосіб не вийшов» українською неприродно. |
| 1 | talk-mansikat-katolla | questions[0].options_fi[2] | Talosta jääneistä osista | Käytöstä poistetuista osista | «Talosta jääneistä osista» незрозуміле й не випливає з тексту; там сказано про старі віконні рами. |
| 1 | talk-mansikat-katolla | questions[1].prompt_fi | Missä marjat olivat tänä kesänä? | Missä marjat kuivuivat tänä kesänä? | Без дієслова «сушилися» запитання розмите: ягоди влітку були й на полі. |
| 1 | talk-mansikat-katolla | spoken_forms[6].written_fi | kerkeää, ehtii | ehtii | Потрібна одна літературна форма, а не дві через кому. |
| 1 | talk-mansikat-katolla | speak_fi | Kerro, miten säilöt ruokaa talveksi tai miten kotimaassasi tehdään. Selitä työn vaiheet. | Kerro, miten säilöt ruokaa talveksi tai miten se tehdään kotimaassasi. Selitä työn vaiheet. | У «miten kotimaassasi tehdään» бракує додатка. |
| 1 | talk-mansikkakaramelli | questions[0].prompt_fi | Mitä kymmenestä kilosta jää? | Paljonko kymmenestä kilosta jää? | Варіанти відповідають на «скільки», а не на «що». |
| 1 | talk-mansikkakaramelli | questions[2].options_fi[1] | Työstä ei jäisi juuri mitään. | Tuotto jäisi liian pieneksi. | «Työstä ei jäisi juuri mitään» — не те, що сказано: ціна не покриває справжньої вартості. Ще й juuri повторювало запитання. |
| 1 | talk-mansikkakaramelli | spoken_forms[2].written_fi | kuivataan | kuivatetaan | Це подвоєння приголосного у формі kuivatetaan (від kuivattaa); kuivataan — від іншого дієслова. |
| 1 | talk-kysy-opiskelijalta | questions[1].options_fi[2] | Se on yhä melko outo. | Se ei ole yleinen. | «Outo» — дивний; у тексті сказано лише, що метод рідко використовують. |
| 1 | talk-kysy-opiskelijalta | questions[1].why_uk | Людину рідко питають прямо. | Студентів рідко питають прямо, що їм потрібно. | «Людину рідко питають прямо» — неясно, кого й про що. |
| 1 | talk-opettajakin-jannittaa | questions[1].why_uk | Студенти дивуються: ви ж цілими днями стоїте перед людьми. | Студенти дивуються: викладачі цілими днями говорять перед людьми, то чого б їм хвилюватися? | Речення обривалося й не пояснювало, що саме дивує. |
| 1 | talk-opettajakin-jannittaa | questions[2].why_uk | Студенти бачать, що хвилюються всі і нічого страшного в цьому немає. | Студенти бачать, що хвилюються навіть викладачі, тож нічого страшного в цьому немає. | У тексті не «всі», а багато викладачів. |
| 1 | talk-opettajakin-jannittaa | spoken_forms[2].written_fi | itsellä | itsellään | У літературній мові потрібен присвійний суфікс: opettajalla on itsellään. |
| 1 | talk-opettajakin-jannittaa | speak_uk | Коли ти хвилювався(лась) перед розмовою чи виступом? Розкажи, що допомогло, і дай комусь пораду. | Коли тобі доводилося говорити, хвилюючись? Розкажи, що допомогло, і дай комусь пораду. | Форму «хвилювався(лась)» треба було перебудувати; фінською лише puhua, без «розмови чи виступу». |
| 1 | talk-sama-asia-eri-muodossa | questions[2].options_fi[2] | Silmäillä sanat paperilta | Selata puhetta kirjoitettuna | Паперу в тексті немає: розшифровку відео дивляться на сторінці курсу. |
| 1 | talk-muutakin-kuin-essee | questions[2].options_fi[2] | Lisää palkkarahaa | Lisää palkkaa | «Palkkaraha» тут неприродне слово. |
| 1 | talk-muutakin-kuin-essee | spoken_forms[5].written_fi | itsellekin | itsellenikin | Мовець каже про себе: потрібен присвійний суфікс. |
| 1 | talk-tule-juttelemaan | questions[2].prompt_fi | Miksi paikalle kannattaa tulla aikaisin? | Miksi opettajan kannattaa tulla paikalle aikaisin? | Не було видно, хто приходить раніше: викладач чи студент. |
| 1 | talk-tule-juttelemaan | questions[2].options_fi[1] | Saa parhaan istumapaikan. | Hän löytää vapaan luokan. | Найкраще місце в залі — мотив студента, а йдеться про викладача. |
| 1 | talk-tule-juttelemaan | questions[2].options_fi[2] | Voi jutella rauhassa kahden. | Häntä on helpompi lähestyä. | Ключ повторював juttelemaan з тексту й назви, а «наодинці» (kahden) у тексті немає. |
| 1 | talk-tule-juttelemaan | spoken_forms[0].written_fi | itsellä | itselläni | Мовець каже про себе: потрібен присвійний суфікс. |
| 1 | talk-kukaan-ei-ole-yksin | questions[2].options_fi[2] | Ulkomailla saadusta työstä | Ulkomailla tehdystä työstä | «Saadusta työstä» — «отриманої роботи»; уміння походять із виконаної. |
| 1 | talk-kukaan-ei-ole-yksin | speak_uk | Чого ти навчився(лась) від колег чи однокурсників? Наведи приклад і розкажи, як саме. | Чого тебе навчили колеги чи однокурсники? Наведи приклад і розкажи, як саме це було. | Форму «навчився(лась)» треба було перебудувати. |
| 1 | talk-pienesta-liikkeelle | glosses[4].gloss_uk | з погляду | із (таким) підходом | «З погляду» тут хибне: ідеться про настанову, з якою починають. |
| 1 | talk-kuulutte-tanne | questions[2].options_fi[2] | Viedä asia ylemmälle taholle | Viedä asian ylemmälle taholle | Після voi tehdä додаток у генітиві: voi viedä asian (як і «Vaihtaa kurssin»). |
| 2 | talk-oma-matto | questions[2].prompt_fi | Miksi oma matto on hyvä olla mukana? | Miksi oma matto kannattaa pitää mukana? | «matto on hyvä olla mukana» граматично кострубате; звичайна конструкція — «kannattaa pitää mukana». |
| 2 | talk-korkea-tuoli | questions[0].prompt_fi | Mitä entisaikaan puuttui? | Mitä entisaikaan ei vielä ollut? | Варіанти стоять у партитиві (kunnollista valaistusta, lattian lämmitystä), а з «puuttui» потрібен номінатив; із запереченням усі три узгоджуються. |
| 2 | talk-korkea-tuoli | questions[2].options_fi[1] | Hän erottuu hyvin kaikille. | Hän näkyy hyvin kaikille. | «Erottua kaikille» неприродне; кажуть «näkyä kaikille». |
| 2 | talk-kaksi-ovea | questions[1].prompt_fi | Mitä salissa on myös? | Mitä muuta salissa on? | «Mitä salissa on myös?» — неприродний порядок для запитання. |
| 2 | talk-kaksi-ovea | questions[2].prompt_fi | Mitä joskus toivotaan? | Mitä joskus halutaan tehdä? | «Toivoa» не поєднується з інфінітивом у літературній мові, а всі варіанти — інфінітиви; у записі сказано саме «halutaan». |
| 2 | talk-mika-on-ikoni | questions[1].evidence_fi | ku ootte ollu esimerkiks tietokoneella | tietokoneen kuvatki on ikoneita | Старий уривок лише згадує комп'ютер; цей прямо доводить, що значки теж звуться ikoni. |
| 2 | talk-uunin-lampo | questions[1].options_fi[2] | Entisajan keittiöitä | Entisajan leivontaa | Наслідують не кухні, а те, як колись пекли в дров'яній печі. |
| 2 | talk-lammin-leipa | questions[1].prompt_fi | Mistä johtuu, että osa on hyvin kuumia? | Mistä johtuu, että leivät ovat joskus kuumia? | У записі «joskus» (іноді), а не «частина хлібин». |
| 2 | talk-mita-muuttaisit | questions[1].prompt_fi | Mikä aika vuodesta on lähellä? | Mitä on pian edessä? | «Aika vuodesta on lähellä» неприродне, а «lumien tulo» й «sadonkorjuu» — не пори року; нове запитання пасує до всіх варіантів. |
| 2 | talk-mita-muuttaisit | questions[2].prompt_fi | Mitä muuta hän haluaisi enemmän? | Mitä muuta hän toivoo? | «Haluaisi enemmän pitkää lepoa» не узгоджується; з «toivoo» всі варіанти в партитиві правильні. |
| 2 | talk-mita-muuttaisit | questions[2].options_fi[1] | Pitkää lepoa | Pidempää lepoa | У записі «vähän pitemmäks aikaa» — довше, ніж тепер, а не просто довго. |
| 2 | talk-kori-kiertaa | questions[2].options_fi[0] | Asiakkaat tulevat takaisin. | Työ sujuu nopeammin. | Старий варіант можна захистити: у записі йдеться саме про постійних покупців, які щороку повертаються й привозять кошик. |
| 2 | talk-mansikkakaramelli | questions[1].options_fi[1] | Kylän kahvilaan | Kylän vanhuksille | На «kenelle» потрібен алатив і люди, а «kahvilaan» — ілатив і місце; це видавало хибний варіант. |
| 2 | talk-muutakin-kuin-essee | questions[0].prompt_fi | Mitä opiskelija voi tehdä loppuesseen sijasta? | Mitä loppuesseen sijasta voi tehdä ensimmäisen esimerkin mukaan? | У записі «lähes mitä tahansa», тож усний іспит чи навчання групи теж можна захистити; питаємо про названий приклад. |
| 2 | talk-muutakin-kuin-essee | questions[1].prompt_fi | Mikä muu käy? | Mikä muu esimerkki mainitaan? | Через «lähes mitä tahansa» і «visuaalisia ilmaisumuotoja» невелику виставку теж можна захистити; питаємо, що саме названо. |
| 2 | talk-kukaan-ei-ole-yksin | questions[1].prompt_fi | Miltä työ puhujasta tuntuu? | Mikä työssä tuntuu puhujasta hyvältä? | На «miltä tuntuu» не відповідають реченням «Tukea on lähellä»; нове запитання узгоджується з усіма варіантами. |
| 2 | talk-pienesta-liikkeelle | questions[1].prompt_fi | Mikä olisi huono tavoite? | Mikä olisi puhujan mielestä huono tavoite? | Порівнювати себе з іншими чи робити все самому — теж погано загалом; прив'язуємо запитання до сказаного. |
| 3 | talk-mihin-suuntaan | questions[0].options_fi[0] | Näyttää paikka kartalta | Näyttämään paikka kartalta | «Pyydetään tekemään?» вимагає форми на -maan/-mään. |
| 3 | talk-mihin-suuntaan | questions[0].options_fi[1] | Piirtää kuva vihkoon | Piirtämään kuva vihkoon | «Pyydetään tekemään?» вимагає форми на -maan/-mään. |
| 3 | talk-mihin-suuntaan | questions[0].options_fi[2] | Kokeilla outoa nimeä | Ääntämään vieras nimi | Та сама форма; «kokeilla outoa nimeä» неприродне, дітей просять саме вимовити незнайому назву. |
| 3 | talk-korkea-tuoli | questions[1].prompt_fi | Mitä muuta hyötyä paikasta oli? | Mitä hyötyä paikasta oli äänen kuulumisen lisäksi? | «Muuta» ні до чого не відсилало: про голос у запитаннях більше не йдеться. |
| 3 | talk-korkea-tuoli | questions[2].prompt_fi | Mitä tapahtuu, jos joku pitää puheen siellä nyt? | Missä asennossa yleisö on puheen aikana? | Ключ третього запитання повторював ключ другого (промовця добре видно), тож відповідь підказувалася. |
| 3 | talk-korkea-tuoli | questions[2].options_fi[0] | Osa joutuu seisomaan. | Seisaallaan | Варіант до нового запитання. |
| 3 | talk-korkea-tuoli | questions[2].options_fi[1] | Hän näkyy hyvin kaikille. | Istuallaan | Ключ до нового запитання. |
| 3 | talk-korkea-tuoli | questions[2].options_fi[2] | Ovet pidetään suljettuina. | Polvillaan | Варіант до нового запитання. |
| 3 | talk-korkea-tuoli | questions[2].why_uk | Коли люди сидять, промовця нагорі бачать усі. | Слухачі сидять, і всі бачать промовця нагорі. | Пояснення до нового запитання. |
| 3 | talk-korkea-tuoli | questions[2].evidence_fi | kaikki sitten moskeijassa näkee | ku ne istuu | Доказ до нового запитання. |
| 3 | talk-isa-sergei | questions[2].evidence_fi | minä neuvon ja ohjaan | minä neuvon ja ohjaan sitte seurakuntalaisia | Старий уривок не казав, кого саме він наставляє. |
| 3 | talk-uunin-lampo | questions[2].options_fi[1] | Yli 1 h | Noin 1 h | «Yli 1 h» формально охоплює й три години та вирізняється формою; «трохи більше години» — це близько години. |
| 3 | talk-tule-juttelemaan | questions[2].prompt_fi | Kuinka paljon ennen alkua kannattaa olla paikalla? | Kuinka paljon ennen alkua opettajan kannattaa tulla paikalle? | Не було зрозуміло, хто має прийти: викладач чи студент. |
| 3 | talk-tule-juttelemaan | questions[2].why_uk | Досить прийти на п'ять хвилин раніше: тоді студенти можуть підійти й розповісти, що їх турбує. | Викладачеві варто прийти на п'ять хвилин раніше: тоді студенти можуть підійти й розповісти, що їх турбує. | Тепер названо, хто приходить; «досить» у записі не сказано. |
