# Вичитка мовним редактором-ШІ: 38 уривків живої розмови й 18 завдань до відео (раунд 2026-12-29-elava)

- **Дата:** 29.12.2026.
- **Файли:** `learning/exercises/b1/audio-long/human-talk-v1.json` (38 нових уроків), пояснення слів до них у `learning/exercises/b1/audio-long/listening-glosses-v1.json` і 18 нових завдань у `sources/youtube/youtube-video-missions-2026-12.json` (ті самі завдання стоять у `sources/youtube/youtube-catalog.json`).
- **Хто перевіряв:** мовні редактори-ШІ (`ai_language_editor`), які цих завдань не писали. Людину не залучено (рішення власника 20.12.2026).
- **Що перевіряли:** питання, варіанти, пояснення, назви, слова до записів, завдання для власної розповіді й український переклад. Слова мовців не правили: це точний текст живого мовлення.

Питання до уривків двічі переписано ще до вичитки, бо їх можна було вгадати. Без записів мовна модель відповіла правильно на 114 зі 114 (85 упевнено), потім на 98 (31 упевнено), в останній раз на 99 (7 упевнено).

Вичитка уривків мала два проходи: 181 змін і ще 3. У завданнях до відео 43 зміни. Після першого проходу автор змінив кілька місць (довжина варіантів, терміни точно так, як вони звучать, нове питання в коротшому уривку talk-kasi-pystyyn); другий прохід перевірив саме їх і дві нові теми для власної розповіді (talk-omalla-kielella, talk-selkokielen-tulkki), змінені, бо старі були близькі до тем симуляції. Після другого проходу «semmoinen» і «tämmöinen» у парах «так кажуть — так пишуть» скрізь замінено на «sellainen» і «tällainen».

**Не перевірено:** записів і відео ніхто не слухав на слух; текст і межі уривків звірено програмами розпізнавання мовлення, а для трьох подкастів ще й текстом видавця. Редактори не користувалися словником і програмою розбору форм. Зміст відео відомий із назви й опису видавця, самих відео не переглянуто.

## Зміни (227)

| Прохід | Одиниця | Де | Було | Стало | Чому |
|---|---|---|---|---|---|
| відео | ytm-hatatilanteessa | title_uk | що робити, коли хтось поранився | перші дії в екстреній ситуації | Назва й опис говорять про екстрену ситуацію загалом; про пораненого в них нічого немає. |
| відео | ytm-hatatilanteessa | transfer_prompt_fi | Soitat hätänumeroon. | Soitat hätänumeroon 112. | У завданні з безпеки номер має бути названий прямо: 112. Відео може його й не назвати, а пізніше завдання про нього питає. |
| відео | ytm-sydaniskuri | reflection_uk | випиши дієслова, якими дають команди. Склади з двома з них власні поради для іншої ситуації. | випиши дієслова, які називають дії того, хто допомагає. Візьми два з них і склади власні поради для іншої ситуації. | Невідомо, чи у відео взагалі дають команди. «З двома з них» звучить незграбно. |
| відео | ytm-sydaniskuri | transfer_prompt_fi | mikä laite on, missä se on ja milloin sitä tarvitaan | mikä laite se on, missä sitä säilytetään ja milloin sitä tarvitaan | «Mikä laite on» без se обірване; про місце постійного зберігання природно казати säilytetään. |
| відео | ytm-ateria-ikaantyneelle | reflection_uk | які почуєш. | які почуєш або прочитаєш на екрані. | Звук відео не перевірено; завдання має бути можливим і тоді, коли інформація подана написами. |
| відео | ytm-ateria-ikaantyneelle | delayed_recall_prompt_fi | mitä vanhan ihmisen ateriassa on tärkeää | mikä ikääntyneen ihmisen ateriassa on tärkeää | Vanha ihminen тут менш шанобливе, ніж ikääntynyt із назви та першого завдання. Природне питання: mikä on tärkeää. |
| відео | ytm-muistioireinen | title_uk | як говорити з людиною, яка забуває | як спілкуватися з людиною, яка має проблеми з пам'яттю | «Яка забуває» без додатка звучить незавершено; kohtaaminen ширше, ніж розмова. |
| відео | ytm-muistioireinen | independent_prompt_fi | Miten muistioireiselle ihmiselle kannattaa puhua? | Miten muistioireisen ihmisen kanssa kannattaa toimia tai puhua? | Назва говорить про kohtaaminen загалом; поради у відео можуть стосуватися не лише мовлення. |
| відео | ytm-muistioireinen | reflection_uk | знайди одну фразу, яку кажуть цій людині. Повтори її вголос | знайди одну фразу, яку можна сказати людині з проблемами пам'яті. Якщо такої фрази немає, склади власну. Повтори її вголос | Невідомо, чи у відео є сцена, де до такої людини звертаються; «цій людині» не мало до чого відсилати. |
| відео | ytm-muistioireinen | transfer_prompt_fi | kysyy sinulta saman asian kolmannen kerran | kysyy sinulta samaa asiaa jo kolmannen kerran | Помилка керування: kysyä тут вимагає партитива (samaa asiaa). |
| відео | ytm-liikkumaan-innostaminen | title_uk | як заохотити інших рухатися | як проводити заняття з рухової активності | Ohjaaminen — це проведення, керування заняттям; про заохочення назва не говорить. |
| відео | ytm-liikkumaan-innostaminen | delayed_recall_prompt_fi | miten toista ihmistä voi innostaa liikkumaan, ja anna yksi esimerkki omasta elämästäsi | mitä liikunnan ohjaajan kannattaa ottaa huomioon, ja sano, mikä innostaa sinua itseäsi liikkumaan | Пригадування питало про те, чого ні назва, ні перше завдання не обіцяють. Тепер воно повторює перше завдання й додає власний досвід. |
| відео | ytm-esteeton-ymparisto | independent_prompt_fi | Mikä tekee rakennuksesta helpon kaikille? | Mikä tekee rakennuksesta sellaisen, että kaikki voivat käyttää sitä helposti? | Helppo rakennus — калька; фінською легким є користування будівлею. |
| відео | ytm-esteeton-ymparisto | reflection_uk | які зрозумілі за частинами. Поясни кожне простими словами фінською. | які можна зрозуміти за їхніми частинами. Поясни кожне фінською простими словами. | «Зрозумілі за частинами» і порядок «словами фінською» звучать неприродно. |
| відео | ytm-esteeton-ymparisto | transfer_prompt_fi | Kirjoita taloyhtiölle viesti | Kirjoita taloyhtiön hallitukselle viesti | Тепер ясно, хто отримує повідомлення: такі пропозиції розглядає hallitus. |
| відео | ytm-suomi-ja-nato | independent_prompt_fi | Kirjoita, kuka puhuu ja mitä hän sanoo Suomesta ja Natosta. Valitse kaksi asiaa. | Kirjoita kaksi asiaa, jotka Suomesta ja Natosta sanotaan, ja kerro, kuka ne sanoo. | За описом в інтерв'ю кілька людей, а завдання говорило про одну; «Valitse kaksi asiaa» не пояснювало, що з ними робити. |
| відео | ytm-suomi-ja-nato | reflection_uk | за бажання з фінськими субтитрами. Відділи факт від думки: випиши по одному реченню кожного виду. | за бажання з фінськими субтитрами, якщо вони є. Відділи факт від думки: випиши одне речення з фактом і одне з думкою. | Наявність фінських субтитрів не перевірено; «кожного виду» звучить канцелярськи й неясно. |
| відео | ytm-suomi-ja-nato | transfer_prompt_fi | Ystäväsi ulkomailta kysyy, miten Suomen turvallisuudesta puhutaan Suomessa. | Ulkomailla asuva ystäväsi kysyy, miten Suomessa puhutaan maan turvallisuudesta. | «Ystäväsi ulkomailta» — калька; Suomen … Suomessa — зайвий повтор. |
| відео | ytm-suomi-ja-nato | delayed_recall_prompt_fi | kuulemasi perustelu ja sano, oletko samaa mieltä | kuulemasi perustelu tai mielipide ja sano, oletko samaa mieltä | У почутому фрагменті може не бути обґрунтування. |
| відео | ytm-suomi-ja-eu | independent_prompt_fi | Miksi Suomi halusi jäseneksi, tai mitä jäsenyys on muuttanut? | Mitä Suomen EU-jäsenyydestä sanotaan, esimerkiksi sen syistä tai vaikutuksista? | Опис не підтверджує, що в початковій частині говорять саме про причини вступу або зміни; відкрите питання можна виконати завжди. |
| відео | ytm-suomi-ja-eu | reflection_uk | яким мовець показує причину | яким пояснюють причину | Природніше українською; в інтерв'ю говорить не одна людина. |
| відео | ytm-suomi-ja-eu | transfer_prompt_fi | Kerro noin minuutin ajan, miten Euroopan unioni näkyy | Työkaverisi sanoo, ettei EU näy hänen arjessaan mitenkään. Vastaa hänelle ja kerro noin minuutin ajan, miten Euroopan unioni näkyy | Не було співрозмовника й приводу говорити. |
| відео | ytm-suomi-ja-eu | delayed_recall_prompt_fi | yksi syy, miksi Suomi on EU:n jäsen, ja | yksi asia, jonka kuulit Suomen EU-jäsenyydestä, ja | Причину членства відео може не назвати; пригадувати можна лише почуте. |
| відео | ytm-mita-on-diplomatia | title_uk | що роблять дипломати | що таке дипломатія | Точний переклад назви; опис не обіцяє розповіді про щоденну роботу дипломатів. |
| відео | ytm-mita-on-diplomatia | independent_prompt_fi | Mitä diplomaatti tekee työssään? Kirjoita kaksi tehtävää ja yksi ominaisuus, joka on työssä hyödyllinen. | Mitä diplomatiasta tai diplomaatin työstä kerrotaan? Kirjoita kolme asiaa. | Завдання припускало, що у відео названо обов'язки й корисну рису; назва й опис цього не підтверджують. |
| відео | ytm-mita-on-diplomatia | reflection_uk | Поясни слово diplomatia одним простим реченням так | Поясни слово diplomatia фінською одним простим реченням так | Не було сказано, якою мовою пояснювати. |
| відео | ytm-mita-on-diplomatia | transfer_prompt_fi | Olet välittäjä. Sano, mitä puhut ensin toiselle ja sitten toiselle, jotta he voisivat sopia. | Yrität auttaa heitä sopimaan riidan. Kerro, mitä sanot kummallekin erikseen. | Välittäjä — радше посередник в угодах чи маклер; «mitä puhut toiselle» — калька з «що говориш», правильно mitä sanot. |
| відео | ytm-turvallinen-kirjautuminen | reflection_uk | Випиши три слова, які трапляються на екрані входу, і скажи | Випиши три слова, пов'язані з входом до сервісу, і скажи | Невідомо, чи у відео показано екран входу. |
| відео | ytm-turvallinen-kirjautuminen | transfer_prompt_fi | Et pääse kirjautumaan palveluun, koska puhelimesi on rikki. Soita tukeen: | Vanha puhelimesi meni rikki, etkä pääse uudella puhelimella kirjautumaan palveluun. Soita tukeen: | Ситуація суперечила сама собі: телефон зламаний, а треба телефонувати. |
| відео | ytm-pensasaidan-leikkuu | independent_prompt_fi | Mitä pitää tehdä ennen kuin laitetta käytetään ja mitä työn aikana? | Mitä pitää tehdä ennen laitteen käyttöä ja mitä työn aikana? | Бракувало ком навколо підрядного речення; коротша форма правильна й легша. |
| відео | ytm-pensasaidan-leikkuu | reflection_uk | випиши, що людина одягає або тримає в руках. Опиши одним реченням | випиши, що людина має на собі або тримає в руках. Поясни одним реченням | У відео можуть не показувати, як людина одягається; «навіщо» пояснюють, а не описують. |
| відео | ytm-pensasaidan-leikkuu | transfer_prompt_fi | kuka tekee mitäkin | mitä kukin tekee | Для розподілу роботи природніше й зрозуміліше mitä kukin tekee; kuka tekee mitäkin розмовне. |
| відео | ytm-retki-navettaan | independent_prompt_fi | siinä järjestyksessä, jossa ne tulevat | siinä järjestyksessä, jossa ne näkyvät videolla | «Ne tulevat» — калька з «вони йдуть»; виходить, ніби речі приходять. |
| відео | ytm-retki-navettaan | transfer_prompt_fi | kerro kolme paikkaa ja mitä missäkin näkee | valitse kolme paikkaa ja kerro, mitä missäkin voi nähdä | «Kerro kolme paikkaa ja mitä…» поєднує різні конструкції; потрібні два дієслова. |
| відео | ytm-mita-tasot-tarkoittavat | title_uk | що людина вміє на кожному рівні мови | що людина вміє на різних рівнях володіння мовою | Невідомо, чи у відео розглянуто кожен рівень; «рівень мови» неточне. |
| відео | ytm-mita-tasot-tarkoittavat | delayed_recall_prompt_fi | mitä uutta osaat suomeksi nyt verrattuna viime vuoteen | mitä osaat tehdä suomeksi nyt paremmin kuin vuosi sitten | «Mitä uutta osaat … verrattuna» — дослівна конструкція; природне порівняння — paremmin kuin. |
| відео | ytm-mittojen-otto | reflection_uk | які почуєш. | які почуєш або прочитаєш на екрані. | Звук відео не перевірено; назви можуть бути лише в написах. |
| відео | ytm-mittojen-otto | transfer_prompt_fi | Kerro, mitä haluat korjata, kysy hintaa | Kerro hänelle, mitä takille pitää tehdä, kysy hintaa | «Mitä haluat korjata» означає, що людина лагодитиме сама; переробляє кравець. |
| відео | ytm-katsomukset-tyossa | title_uk | різні віри й погляди на роботі | різні релігії та світогляди на роботі | «Погляди на роботі» читається як «погляди на роботу»; katsomus — світогляд. |
| відео | ytm-katsomukset-tyossa | reflection_uk | чи обидва пункти звучать. Поясни слово katsomus своїми словами | чи справді прозвучали обидва пункти твоєї відповіді. Поясни слово katsomus фінською своїми словами | Було неясно, які пункти і якою мовою пояснювати. |
| відео | ytm-raha-ja-laskut | title_uk | власні гроші й рахунки | власні гроші й розрахунки | «Рахунки» означає рахунки до сплати або банківські; назва говорить про математику. |
| відео | ytm-raha-ja-laskut | reflection_uk | Прочитай їх уголос повними словами. | Прочитай їх уголос фінською. | «Повними словами» неприродне; важливо, що числа читають фінською. |
| відео | ytm-raha-ja-laskut | transfer_prompt_fi | Haluat säästää rahaa lomamatkaan. Kerro noin minuutin ajan, mistä menoista voit vähentää, mistä et halua luopua | Haluat säästää rahaa lomamatkaa varten. Kerro ystävällesi noin minuutin ajan, mitä menoja voit vähentää, mistä et halua luopua | Керування: vähentää menoja (партитив), а не mistä menoista; також не було співрозмовника. |
| 1 | talk-kaverit-ympari-kaupunkia | q1.why | Школа була в Тампере, але не в його районі. | Школа була в Тампере, але не поруч із домом. | Стать мовця з тексту не видно, а з імені вгадувати не можна: нейтральне формулювання. |
| 1 | talk-kaverit-ympari-kaupunkia | q3.prompt | Mikä on hänelle yhä vierasta? | Mitä hän ei vieläkään oikein osaa? | Варіанти — інфінітиви, до «Mikä on vierasta?» вони пасують погано; у записі сказано саме «en osaa». |
| 1 | talk-kaverit-ympari-kaupunkia | q3.why | Він досі не звик сам пропонувати: ходімо кудись. | Запропонувати комусь кудись піти після занять чи роботи досі незвично. | Стать мовця з тексту не видно, а з імені вгадувати не можна: нейтральне формулювання. До того ж пряма мова була без лапок. |
| 1 | talk-pyyda-apua | q1.o2 | Että joku voisi auttaa | Että hän kaipaa apua | У записі «mä tarviin apua»: людина каже про свою потребу, а не що «хтось міг би допомогти». Паралельно до інших варіантів. Ключ той самий. |
| 1 | talk-pyyda-apua | q1.why | У крамниці він прямо каже, що потребує допомоги. | У крамниці треба прямо сказати: потрібна допомога. | Стать мовця з тексту не видно, а з імені вгадувати не можна: нейтральне формулювання. |
| 1 | talk-pyyda-apua | q2.prompt | Milloin hänen pitää kertoa itsestään? | Milloin hän joutuu kertomaan rajoitteestaan? | «Kertoa itsestään» — загальна розповідь про себе, з нею пасує й варіант про знайомство; у записі йдеться про обмеження. |
| 1 | talk-pyyda-apua | q3.why | Він каже, чого не може, і одразу називає, що зробить натомість. | Разом із тим, що не вийде, одразу звучить і те, що можна зробити натомість. | Стать мовця з тексту не видно, а з імені вгадувати не можна: нейтральне формулювання. |
| 1 | talk-pyyda-apua | spoken2.written | menet sanomaan | sinä menet sanomaan | Пропущено займенник: сказано «sä meet sanoon», в інших парах займенник є. |
| 1 | talk-pyyda-apua | gloss1.uk | я описав | я описав, я описала | Стать мовця з тексту не видно, а з імені вгадувати не можна: нейтральне формулювання. Так уже подано в інших глосах. |
| 1 | talk-pyyda-apua | speak_uk | Коли тобі востаннє довелося просити допомоги? Розкажи, що ти говориш у таких випадках і як тобі відповіли. | Коли тобі востаннє довелося просити допомоги? Розкажи, якими були твої слова і як тобі відповіли. | Фінською питають про минулий випадок (mitä sanoit), а не про звичку. |
| 1 | talk-kaikki-mitataan | q3.prompt | Miksi pulloa luetaan? | Miksi pullon tekstiä luetaan? | «Pulloa luetaan» — неприродно: читають не пляшку, а текст на ній (luetaan pullosta). |
| 1 | talk-kaikki-mitataan | spoken2.written | tämmöisen | tällaisen | Літературний відповідник — tällainen/sellainen; tämmöinen/semmoinen лишаються розмовними. В інших уроках уже стоїть sellainen. |
| 1 | talk-kaikki-mitataan | gloss2.base | hahmottaa — уявляти, схоплювати | numeerinen — числовий; hahmotus — сприйняття, розуміння | Подано дієслово замість початкової форми іменника з терміна. |
| 1 | talk-kaikki-mitataan | gloss7.base | liuos — розчин | käyttöliuos — робочий розчин | Початкова форма терміна — käyttöliuos, а не лише liuos. |
| 1 | talk-kummi-tyopaikalla | q2.prompt | Miten yhteinen aika järjestyy? | Miten kummin ja uuden työntekijän yhteinen aika järjestyy? | Без уточнення незрозуміло, чий «yhteinen aika». |
| 1 | talk-kummi-tyopaikalla | q2.o2 | Esimies ilmoittaa viestillä. | Esimies ilmoittaa siitä viestillä. | Бракує додатка: ilmoittaa siitä. |
| 1 | talk-kummi-tyopaikalla | q2.o3 | Se on valmiina työlistalla. | Se on valmiina työvuorolistassa. | «Työlista» — радше список завдань; графік змін — työvuorolista. Ключ той самий. |
| 1 | talk-kummi-tyopaikalla | spoken1.written | ruvettiin, alettiin | alettiin | Письмовий бік повторював сказане; потрібен один відповідник. |
| 1 | talk-kummi-tyopaikalla | gloss3.base | kummi — тут: наставник; хрещений | kummi — хрещений чи хрещена, тут: наставник | Значення в межах одного слова розділяють комами, не крапкою з комою. Kummi не вказує на стать. |
| 1 | talk-kummi-tyopaikalla | speak_fi | Millaisen avun sinä haluaisit ensimmäisenä päivänä uudessa työssä? Kerro kaksi asiaa. | Millaista apua sinä haluaisit ensimmäisenä päivänä uudessa työssä? Kerro kaksi asiaa. | Незлічуване apu з haluta природно стоїть у партитиві. |
| 1 | talk-testiviikko-siivousfirmassa | gloss3.term | meni nappiin | meni tosi nappiin | Термін має стояти так, як він звучить у записі (слова не йдуть підряд або форма інша). |
| 1 | talk-testiviikko-siivousfirmassa | gloss3.uk | вийшло чудово, вдалося | вийшло просто чудово | Відповідає доповненому термінові з tosi. |
| 1 | talk-testiviikko-siivousfirmassa | gloss5.uk | точнісінько | точно | Ідеться про точний час (tismalleen kellonajat); «точнісінько» українською означає «зовсім так само». |
| 1 | talk-tunnistaa-ja-tunnustaa | q3.o1 | Joku muu töissä | Joku muu työpaikalta | «Joku muu töissä» звучить обірвано. Ключ той самий. |
| 1 | talk-tunnistaa-ja-tunnustaa | spoken5.said | hirvittävän vaikea | me ei tiedetä | Пару треба замінити: «on vaikea tunnustaa» — правильна літературна форма, учень вивчив би, що це помилка. Нова пара є в записі. |
| 1 | talk-tunnistaa-ja-tunnustaa | spoken5.written | hirvittävän vaikeaa | me emme tiedä | Письмовий відповідник нової пари (заміна разом зі spoken5.said). |
| 1 | talk-selkokielen-tulkki | spoken4.said | on lähteny | itsekin lähteny | Термін має стояти так, як він звучить у записі (слова не йдуть підряд або форма інша). |
| 1 | talk-selkokielen-tulkki | spoken4.written | on lähtenyt | itsekin lähtenyt | Відповідник до виправленого сказаного вислову. |
| 1 | talk-paahine-lainaksi | gloss4.base | juutalainen — єврейський; єврей | juutalainen — єврейський, єврей | Значення в межах одного слова розділяють комами, не крапкою з комою. |
| 1 | talk-nakyma-ylhaalta | q2.prompt | Miltä sali näytti sieltä? | Miltä sali näytti parvelta katsottuna? | «Sieltä» ні на що не вказує в самому питанні. |
| 1 | talk-nakyma-ylhaalta | q2.o1 | Toiselta kuin alhaalta | Toisenlaiselta kuin alhaalta | «Toiselta kuin» — неприродно; потрібно toisenlaiselta. Ключ той самий. |
| 1 | talk-nakyma-ylhaalta | q2.o2 | Pimeämmältä kuin alhaalla | Pimeämmältä kuin alhaalta | Непаралельна форма: дивляться alhaalta, як і в першому варіанті. |
| 1 | talk-nakyma-ylhaalta | gloss2.base | parvi — галерея, верхній ярус; зграя | parvi — галерея, верхній ярус, зграя | Значення в межах одного слова розділяють комами, не крапкою з комою. |
| 1 | talk-leijonat-ja-tahdet | q2.o3 | Vanhoja käskyjä | Jumalan antamia käskyjä | Про давність у записі не сказано, а «Mooseksen Jumalalta saamia» — сказано. Ключ той самий, тепер він справді спирається на текст. |
| 1 | talk-leijonat-ja-tahdet | q2.why | Леви стережуть скрижалі закону. | Леви стережуть скрижалі закону, які Мойсей отримав від Бога. | Пояснення має пов'язати скрижалі з правильним варіантом. |
| 1 | talk-leijonat-ja-tahdet | q3.o3 | Vajaat sata | Vajaa sata | Природна форма — vajaa sata (як «vajaa neljäkymmentä» в іншому уроці). |
| 1 | talk-leijonat-ja-tahdet | gloss5.uk | скрижалі із законом | скрижалі закону | Усталений вислів, такий самий, як у поясненні. |
| 1 | talk-leijonat-ja-tahdet | gloss9.uk | з трикутника | з (двох) трикутників | У записі kahdesta… kolmiosta: українською тут множина. |
| 1 | talk-yksi-tuttu-sana | q2.o1 | Erään makean herkun | Makean herkun nimen | Питають про слово, а варіанти називали самі речі: слово — це назва ласощів, свята чи тварини. Ключ той самий. |
| 1 | talk-yksi-tuttu-sana | q2.o2 | Erään suuren juhlan | Suuren juhlan nimen | Питають про слово, а варіанти називали самі речі: слово — це назва ласощів, свята чи тварини. |
| 1 | talk-yksi-tuttu-sana | q2.o3 | Erään tutun eläimen | Tutun eläimen nimen | Питають про слово, а варіанти називали самі речі: слово — це назва ласощів, свята чи тварини. |
| 1 | talk-yksi-tuttu-sana | q3.why | Для малювання придалися лави, а в коло діти сіли вже наприкінці. | Для малювання придалися лави, а в коло діти зібралися вже наприкінці. | У записі kokoontuivat — зібралися; що сіли, не сказано. |
| 1 | talk-yksi-tuttu-sana | speak_uk | Розкажи про випадок, коли поруч говорили незнайомою мовою, а зрозуміти вдалося лише трохи. Що ти вгадуєш у таких випадках? | Розкажи про випадок, коли поруч говорили незнайомою мовою, а зрозуміти вдалося лише трохи. Що саме вдалося розібрати? | «Mistä sait selvää?» — що вдалося розібрати, а не що ти зазвичай вгадуєш. |
| 1 | talk-kukaan-ei-kytannyt | scene | Подкаст університету. Студент розповідає про себе. Тут — про навчання з дому під час епідемії. | Подкаст університету. Студент розповідає про себе. Тут — про навчання з дому під час пандемії. | У записі koronapandemia: пандемія, не епідемія. |
| 1 | talk-kukaan-ei-kytannyt | q1.why | Йому це страшенно подобалося. | Навчатися дистанційно страшенно подобалося. | Стать мовця з тексту не видно, а з імені вгадувати не можна: нейтральне формулювання. |
| 1 | talk-kukaan-ei-kytannyt | q2.o1 | Vastausten miettimiseen | Kavereiden neuvomiseen | У записі обмеження сповільнює виконання завдань загалом («ja kaikki tämmöset»), тож обдумування відповідей теж можна обґрунтувати. Потрібен однозначно хибний варіант. |
| 1 | talk-kukaan-ei-kytannyt | q2.why | Прочитати саму умову завдання йому довше, ніж іншим. | Уже на читання умови завдання йде більше часу. | Стать мовця з тексту не видно, а з імені вгадувати не можна: нейтральне формулювання. «Прочитати йому довше» — неприродно. |
| 1 | talk-kukaan-ei-kytannyt | q3.o1 | Työ sovittuun päivään | Työn palauttamista ajoissa | «Häneltä vaadittiin» з уривками «työ sovittuun päivään», «kamera päälle» звучить неприродно; паралельні форми в партитиві. Ключ той самий. |
| 1 | talk-kukaan-ei-kytannyt | q3.o2 | Kamera koko ajan päälle | Kameran pitämistä päällä | «Häneltä vaadittiin» з уривками «työ sovittuun päivään», «kamera päälle» звучить неприродно; паралельні форми в партитиві. |
| 1 | talk-kukaan-ei-kytannyt | q3.o3 | Lyhyt soitto joka aamu | Soittamista joka aamu | «Häneltä vaadittiin» з уривками «työ sovittuun päivään», «kamera päälle» звучить неприродно; паралельні форми в партитиві. |
| 1 | talk-kukaan-ei-kytannyt | q3.why | Був лише кінцевий термін, а як працювати — вирішував він сам. | Був лише кінцевий термін, а за самою роботою ніхто не стежив. | Стать мовця з тексту не видно, а з імені вгадувати не можна: нейтральне формулювання. |
| 1 | talk-kukaan-ei-kytannyt | speak_uk | Тобі краще вчитися чи працювати вдома чи разом з іншими? Назви дві причини. | Де тобі краще вчитися або працювати: вдома чи разом з іншими? Назви дві причини. | Два «чи» поспіль плутають вибір. |
| 1 | talk-kasi-pystyyn | q3.prompt | Miten hyvä opettaja jatkoi asiaa? | Mitä hyvä opettaja teki lomakkeen luettuaan? | «Jatkaa asiaa» тут неприродно; варіанти відповідають на «mitä teki». |
| 1 | talk-kasi-pystyyn | spoken1.written | semmoinen | sellainen | Літературний відповідник — tällainen/sellainen; tämmöinen/semmoinen лишаються розмовними. В інших уроках уже стоїть sellainen. |
| 1 | talk-paras-asiantuntija | spoken7.written | voitaisiinko me | voisimmeko me | З підметом me літературна форма — особова: voisimmeko me, а не пасив. |
| 1 | talk-paras-asiantuntija | gloss5.uk | пропозицію рішення | пропозицію, як розв'язати проблему | «Пропозиція рішення» — калька. |
| 1 | talk-paras-asiantuntija | gloss5.base | ratkaisu — рішення; ehdotus — пропозиція | ratkaisuehdotus — пропозиція, як розв'язати проблему | Початкова форма терміна — складне слово ratkaisuehdotus, її в глосі не було. |
| 1 | talk-paras-asiantuntija | gloss6.term | käykö tää sulle | käykö tää näin | Термін має стояти так, як він звучить у записі (слова не йдуть підряд або форма інша). |
| 1 | talk-paras-asiantuntija | gloss6.uk | тобі так підходить? | так підійде? | Переклад до виправленого терміна. |
| 1 | talk-kyna-ja-paperi | q2.prompt | Mitä hän ajattelee opettajasta nyt? | Mitä hän ajattelee opettajan tavasta nyt? | Питали про вчителя, а варіанти говорили про «tapa». Питання й варіанти узгоджено. |
| 1 | talk-kyna-ja-paperi | q2.o1 | Tapa on helppo antaa anteeksi. | Sen voi antaa anteeksi. | Питали про вчителя, а варіанти говорили про «tapa». Питання й варіанти узгоджено. Ключ той самий. |
| 1 | talk-kyna-ja-paperi | q2.o2 | Tavasta olisi pitänyt valittaa. | Siitä olisi pitänyt valittaa. | Питали про вчителя, а варіанти говорили про «tapa». Питання й варіанти узгоджено. |
| 1 | talk-kyna-ja-paperi | q2.o3 | Tavasta oli lopulta hyötyä. | Siitä oli lopulta hyötyä. | Питали про вчителя, а варіанти говорили про «tapa». Питання й варіанти узгоджено. |
| 1 | talk-kyna-ja-paperi | q2.why | Він каже, що хай уже буде: нічого страшного. | Ставлення поблажливе: хай уже так буде, нічого страшного. | Стать мовця з тексту не видно, а з імені вгадувати не можна: нейтральне формулювання. |
| 1 | talk-kyna-ja-paperi | q3.o1 | Taululta lukeminen kaukaa | Ruotsin sanojen ääntäminen | В іншому уроці той самий мовець каже про порушення зору, тож «читати з дошки здалеку» може бути правдою. Потрібен однозначно хибний варіант. |
| 1 | talk-kyna-ja-paperi | q3.why | Йому важко даються дрібні рухи руки. | Важко даються дрібні рухи руки. | Стать мовця з тексту не видно, а з імені вгадувати не можна: нейтральне формулювання. |
| 1 | talk-kyna-ja-paperi | spoken1.written | tykkäsi, piti | tykkäsi | Потрібен один відповідник; «piti» збігається з «piti tehdä» (треба було) у цьому ж записі. |
| 1 | talk-kyna-ja-paperi | speak_uk | Що у твоїй школі було старомодним або дивним? Розкажи, що ти думаєш про це. | Що у твоїй школі було старомодним або дивним? Розкажи, як тобі це здавалося тоді. | Фінською питають про думку тоді (ajattelit silloin), а не тепер. |
| 1 | talk-hyva-heli | q1.why | Спершу викладачка коротко пояснила, як писатимуть контрольну. | Спершу на уроці коротко пояснили, як писатимуть контрольну. | Стать учителя вгадано з імені Heli: нейтральне формулювання. |
| 1 | talk-hyva-heli | q2.why | Його почало трохи хвилювати, що ж тепер буде. | Перед контрольною з'явилося легке хвилювання, що ж тепер буде. | Стать мовця з тексту не видно, а з імені вгадувати не можна: нейтральне формулювання. |
| 1 | talk-hyva-heli | q3.why | Він писав на комп'ютері й надіслав файл. | Контрольну можна було писати на комп'ютері, а файл надіслати. | Стать мовця з тексту не видно, а з імені вгадувати не можна: нейтральне формулювання. |
| 1 | talk-hyva-heli | spoken2.said | mua rupes jännittään | mua rupes vähän jännittään | Термін має стояти так, як він звучить у записі (слова не йдуть підряд або форма інша). |
| 1 | talk-hyva-heli | spoken2.written | minua alkoi jännittää | minua alkoi vähän jännittää | Відповідник до повного сказаного вислову. |
| 1 | talk-hyva-heli | gloss2.term | rupes jännittään | rupes vähän jännittään | Термін має стояти так, як він звучить у записі (слова не йдуть підряд або форма інша). |
| 1 | talk-hyva-heli | gloss2.uk | почало хвилювати | почало трохи хвилювати | Переклад до повного терміна. |
| 1 | talk-hyva-heli | gloss6.uk | я похвалив | я похвалив, я похвалила | Стать мовця з тексту не видно, а з імені вгадувати не можна: нейтральне формулювання. |
| 1 | talk-hyva-heli | speak_uk | Розкажи про вчителя чи колегу, від кого надійшла допомога в потрібну мить. Що сталося? | Розкажи про вчителя чи колегу, чия допомога прийшла вчасно. Що зробила ця людина? | «Mitä hän teki?» — що зробила людина, а не «що сталося»; «від кого надійшла допомога» — канцелярит. |
| 1 | talk-sormi-suussa | scene | Подкаст університету. Студент розповідає про себе. Він згадує шкільну контрольну й міркує, як могло б бути. | Подкаст університету. Студент розповідає про себе. Тут — спогад про шкільну контрольну й роздуми, як могло б бути. | Стать мовця з тексту не видно, а з імені вгадувати не можна: нейтральне формулювання. |
| 1 | talk-sormi-suussa | q1.why | Він каже, що було все потрібне для катастрофи. | За словами студента, було все потрібне для катастрофи. | Стать мовця з тексту не видно, а з імені вгадувати не можна: нейтральне формулювання. |
| 1 | talk-sormi-suussa | q2.prompt | Mitä Joonas olisi muuten tehnyt? | Mitä Joonas olisi tehnyt, jos opettaja olisi unohtanut asian? | «Muuten» двозначне й не називає умови; у записі умова — якби вчитель не пам'ятав. |
| 1 | talk-sormi-suussa | q2.why | Йому довелося б підійти до столу й усе пояснити. | Довелося б підійти до вчительського столу й усе пояснити. | Стать мовця з тексту не видно, а з імені вгадувати не можна: нейтральне формулювання. |
| 1 | talk-sormi-suussa | gloss4.term | tehny selväks | tehny sen selväks | Термін має стояти так, як він звучить у записі (слова не йдуть підряд або форма інша). |
| 1 | talk-sormi-suussa | gloss4.uk | пояснив, дав зрозуміти | дав це зрозуміти, дала це зрозуміти | Стать мовця з тексту не видно, а з імені вгадувати не можна: нейтральне формулювання. |
| 1 | talk-sormi-suussa | gloss5.term | mennä hukkaan | menny aikaa hukkaan | Термін має стояти так, як він звучить у записі (слова не йдуть підряд або форма інша). |
| 1 | talk-sormi-suussa | gloss5.uk | піти намарно | змарнувався б час | Переклад до виправленого терміна (ois menny aikaa hukkaan). |
| 1 | talk-yksinkertainen-on-kaunista | scene | Подкаст університету. Студент розповідає про себе. Його питають, як готувати слайди. | Подкаст університету. Студент розповідає про себе. Тут — порада, як готувати слайди. | Стать мовця з тексту не видно, а з імені вгадувати не можна: нейтральне формулювання. |
| 1 | talk-yksinkertainen-on-kaunista | q1.prompt | Mitä hän sanoo sivujen määrästä? | Mitä hän sanoo diojen määrästä? | У записі йдеться про слайди (dia); sivu — це сторінка. |
| 1 | talk-yksinkertainen-on-kaunista | q2.prompt | Mitä yhdellä sivulla ei saisi olla? | Mitä yhdellä dialla ei saisi olla? | У записі йдеться про слайди (dia); sivu — це сторінка. |
| 1 | talk-yksinkertainen-on-kaunista | q2.why | Він просить не ставити купу схем і картинок на один слайд. | Не варто ставити купу схем і картинок на один слайд. | Стать мовця з тексту не видно, а з імені вгадувати не можна: нейтральне формулювання. |
| 1 | talk-yksinkertainen-on-kaunista | q3.prompt | Mitä hänelle käy, jos sivu on täysi? | Mitä hänelle käy, jos dia on liian täynnä? | У записі йдеться про слайди (dia); sivu — це сторінка. |
| 1 | talk-yksinkertainen-on-kaunista | q3.o1 | Hän hyppää riviltä toiselle. | Hän sekoaa riveissä. | «Hyppää riviltä toiselle» звучить як свідома дія; у записі рядки плутаються (rivit sekasin). Ключ той самий. |
| 1 | talk-yksinkertainen-on-kaunista | gloss8.term | mennä sekasin | meneen rivit sekasin | Термін має стояти так, як він звучить у записі (слова не йдуть підряд або форма інша). |
| 1 | talk-yksinkertainen-on-kaunista | gloss8.uk | плутатися | рядки плутаються | Переклад до виправленого терміна. |
| 1 | talk-kahvikupin-aaressa | q2.o2 | Kahvitteluun ystävän luona | Kahvihetkeen ystävän kanssa | Про «вдома в друга» в записі не сказано: лише за чашкою кави з другом. Ключ той самий. |
| 1 | talk-kahvikupin-aaressa | spoken2.written | tämmöinen | tällainen | Літературний відповідник — tällainen/sellainen; tämmöinen/semmoinen лишаються розмовними. В інших уроках уже стоїть sellainen. |
| 1 | talk-kiitos-palvelusta | q2.prompt | Mitä Joonas tekee saatuaan apua? | Mitä puhuja tekee saatuaan apua? | Ім'я Joonas ніде раніше не названо, слухач не знає, хто це. |
| 1 | talk-kiitos-palvelusta | q2.why | Він прямо каже людині, що обслуговування було дуже добрим. | Людині, яка допомогла, прямо кажуть, що обслуговування було дуже добрим. | Нейтрально щодо статі мовця. |
| 1 | talk-kiitos-palvelusta | speak_uk | Розкажи про хороше обслуговування. Що зробив працівник і що було сказано йому у відповідь? | Розкажи про випадок, коли тебе добре обслужили. Що зробив працівник і що було сказано йому у відповідь? | Пропущено «jonka olet saanut»: ідеться про власний досвід. |
| 1 | talk-eli-sana | title | Pieni sana | Opettajan vinkki | Назва «Pieni sana» підказує ключ третього питання (Käyttämään yhtä sanaa). |
| 1 | talk-eli-sana | q1.prompt | Kumpi sanotaan ensin? | Kumpi ilmaus sanotaan ensin, helppo vai ammattikielinen? | «Kumpi» без жодного слова, до якого воно стосується: незрозуміло, з чого вибирати. |
| 1 | talk-eli-sana | q1.o1 | Aina helpompi tapa. | Aina helppo | Узгоджено з новим питанням, варіанти паралельні. |
| 1 | talk-eli-sana | q1.o2 | Aina ammattilaisten sana. | Aina ammattikielinen | Узгоджено з новим питанням, варіанти паралельні. |
| 1 | talk-eli-sana | q1.o3 | Järjestys on vapaa. | Kumpi tahansa | Ключ: «Järjestys on vapaa» не відповідає на «kumpi» і відрізняється будовою; зміст той самий. |
| 1 | talk-eli-sana | gloss7.uk | інші можливі | альтернативні | «Інші можливі» неточно: ідеться про два альтернативні способи. |
| 1 | talk-arjen-kieli | q2.prompt | Miten opiskelussa tarvittava kieli kehittyy? | Miten opiskelun kieli kehittyy arkikieleen verrattuna? | У варіантах порівняння (nopeammin, hitaammin), а в питанні не сказано, з чим порівнюють. |
| 1 | talk-arjen-kieli | q3.prompt | Missä vaikeus huomataan usein ensin? | Missä kielivaikeudet huomataan usein ensin? | «Vaikeus» в однині без пояснення незрозуміле. |
| 1 | talk-arjen-kieli | q3.o2 | Tekstitehtävissä | Kirjallisissa töissä | Ключ: «tekstitehtävä» може означати й роботу з читання; у записі йдеться саме про письмо. |
| 1 | talk-arjen-kieli | spoken5.written | hirveän paljon | hirveästi | Точний відповідник сказаного слова; «hirveän paljon» — це вже інший вислів. |
| 1 | talk-arjen-kieli | gloss1.uk | шлях у школі | навчання в школі | «Шлях у школі» — калька, неприродно українською. |
| 1 | talk-arjen-kieli | gloss1.base | koulupolku — шкільний шлях | koulupolku — шкільне навчання, шкільні роки | «Шкільний шлях» читається як дорога до школи. |
| 1 | talk-arjen-kieli | speak_fi | Missä sinun on helpompi käyttää suomea: puheessa vai kirjoittaessa? Kerro, mistä se johtuu. | Milloin sinun on helpompi käyttää suomea: puhuessasi vai kirjoittaessasi? Kerro, mistä se johtuu. | «Puheessa vai kirjoittaessa» — непаралельні форми, бракує присвійного суфікса. |
| 1 | talk-arjen-kieli | speak_uk | Де тобі легше користуватися фінською: коли говориш чи коли пишеш? Розкажи, чому так. | Коли тобі легше користуватися фінською: під час розмови чи на письмі? Розкажи, чому так. | «Де» не пасує до «коли говориш»; узгоджено з фінським текстом. |
| 1 | talk-ensin-potilas | q1.o2 | Suomen opettajat | Suomen kielen opettajat | Ключ: «Suomen opettajat» можна прочитати як «учителі Фінляндії». |
| 1 | talk-ensin-potilas | q2.prompt | Mitä kurssilla harjoiteltiin sitten ensin? | Mitä kurssilla harjoiteltiin muutoksen jälkeen ensin? | «Sitten ensin» — незграбно й двозначно. |
| 1 | talk-ensin-potilas | q3.o1 | Lääkkeiden suomalaisia nimiä | Lääkkeiden suomenkielisiä nimiä | Назви фінською мовою — suomenkielisiä, а не suomalaisia. |
| 1 | talk-ensin-potilas | q3.o3 | Potilaan reittiä hoidossa | Potilaan hoitopolkua | Ключ: «reittiä hoidossa» неприродно; усталений вислів — hoitopolku. |
| 1 | talk-ensin-potilas | gloss5.uk | ті, хто здобув освіту | здобули освіту | У записі це частина дієслівної форми (he on kouluttautuneet), а не іменник. |
| 1 | talk-kurssin-saannot | q3.o2 | Voiko palauttaa englanniksi | Voiko työn palauttaa englanniksi | Бракує додатка: незрозуміло, що здавати. |
| 1 | talk-sana-omasta-kielesta | q2.o2 | Tietoa siitä, miten kieli toimii | Sitä, miten kieli toimii | Ключ: «opettaa tietoa» фінською неприродно. |
| 1 | talk-sana-omasta-kielesta | gloss2.term | viehättävä | viehättävää | Форма, що звучить у записі. |
| 1 | talk-sana-omasta-kielesta | gloss2.uk | чарівний, милий | мило, чарівно | У контексті «oli hirveen viehättävää» — «було дуже мило», а не прикметник чоловічого роду. |
| 1 | talk-sana-omasta-kielesta | speak_uk | Навчи інших одного слова рідною мовою. Поясни фінською, що воно означає і коли його кажуть. | Навчи інших одного слова зі своєї рідної мови. Поясни фінською, що воно означає і коли його кажуть. | «Слова рідною мовою» — неправильне керування й неточний зміст. |
| 1 | talk-laiskuuden-puolelle | scene | Подкаст університету про фінську як другу мову. Тут — про штучний інтелект, коли вчиш мову. | Подкаст університету про фінську як другу мову. Тут — про штучний інтелект у вивченні мови. | «Про штучний інтелект, коли вчиш мову» — незграбна будова. |
| 1 | talk-laiskuuden-puolelle | q3.prompt | Mitä puhuja sanoo koneen käytöstä? | Mitä puhuja sanoo tekoälystä? | У записі tekoäly; «kone» незрозуміле, а «käytöstä» не узгоджується з варіантами. |
| 1 | talk-laiskuuden-puolelle | q3.o1 | Se käy avuksi harkiten. | Sitä voi käyttää harkiten. | Ключ: «Se käy avuksi harkiten» — неприродна фінська. |
| 1 | talk-laiskuuden-puolelle | speak_fi | Milloin käytät konetta apuna, kun puhut tai kirjoitat suomea? Kerro, mitä teet ensin itse. | Milloin käytät tekoälyä apuna, kun puhut tai kirjoitat suomea? Kerro, mitä teet ensin itse. | «Kone» незрозуміле; тема — штучний інтелект. |
| 1 | talk-laiskuuden-puolelle | speak_uk | Коли ти користуєшся програмами, щоб говорити чи писати фінською? Розкажи, що робиш спершу без них. | Коли ти користуєшся штучним інтелектом, щоб говорити чи писати фінською? Розкажи, що робиш спершу самостійно. | Узгоджено з фінським текстом: tekoäly, ensin itse. |
| 1 | talk-korjaa-virheeni | q1.prompt | Minkä roolin kone sai? | Minkä roolin tekoäly sai? | У записі tekoäly; «kone» незрозуміле. |
| 1 | talk-korjaa-virheeni | q2.prompt | Mitä opiskelijat tekivät korjauksille? | Mitä opiskelijat tekivät, kun korjaukset olivat valmiit? | «Tekivät korjauksille» не пасує до варіантів (etsivät, laskivat). |
| 1 | talk-korjaa-virheeni | q2.o1 | Etsivät eroja alkuperäiseen | Vertasivat niitä alkuperäiseen | Ключ: «Etsivät eroja alkuperäiseen» — незавершений вислів; у записі саме порівнювали. |
| 1 | talk-korjaa-virheeni | speak_fi | Luotatko koneen korjauksiin? Kerro, miten tarkistat, että korjattu lause on oikein. | Luotatko tekoälyn korjauksiin? Kerro, miten tarkistat, että korjattu lause on oikein. | «Kone» незрозуміле; тема — штучний інтелект. |
| 1 | talk-korjaa-virheeni | speak_uk | Чи довіряєш ти виправленням програми? Розкажи, як перевіряєш, що виправлене речення правильне. | Чи довіряєш ти виправленням штучного інтелекту? Розкажи, як перевіряєш, що виправлене речення правильне. | Узгоджено з фінським текстом. |
| 1 | talk-painia-kielen-kanssa | q2.o2 | Tulos oli tasan. | Molemmat yhtä hyvin | Ціле речення серед назв груп; на «kumpi» потрібна паралельна відповідь. |
| 1 | talk-painia-kielen-kanssa | q3.o1 | Avoimuutta kaikille | Avoimuutta | «Avoimuutta kaikille» неприродно; решта варіантів — одне слово. |
| 1 | talk-painia-kielen-kanssa | spoken7.written | maltamme | me maltamme | У сказаному є «me», у письмовій формі воно зникло. |
| 1 | talk-vain-minulla-on-vaikeaa | q1.prompt | Kenen ajatuksia puhuja kuvailee? | Millaisen opiskelijan ajatuksia puhuja kuvailee? | Варіанти — самі дієприкметники без іменника; з «millaisen opiskelijan» вони стають повними. |
| 1 | talk-vain-minulla-on-vaikeaa | q1.o1 | Ensimmäistä kurssiaan pitävän | Ensimmäistä kurssiaan käyvän | «Kurssia pitävä» — це викладач; потрібен студент, як у новому питанні. |
| 1 | talk-vain-minulla-on-vaikeaa | q3.o3 | Ensimmäisillä koululuokilla | Peruskoulun alaluokilla | Ключ: alakoulu — це 1–6 класи, а не лише перші; «koululuokilla» неприродно. |
| 1 | talk-pikkuhiljaa-pois | title | Professorin esittely | Professori esittäytyy | Професор представляється сам; «Professorin esittely» можна зрозуміти як представлення іншою людиною. |
| 1 | talk-pikkuhiljaa-pois | q1.why | Він працює тут сорок три роки. | Професор уже сорок три роки в цьому університеті. | Нейтрально щодо статі; у записі «ollut yliopistolla», а не «працює». |
| 1 | talk-pikkuhiljaa-pois | q2.why | Наприкінці минулого місяця він перестав бути керівником. | Керівна робота завершилася наприкінці минулого місяця. | Нейтрально щодо статі мовця. |
| 1 | talk-pikkuhiljaa-pois | q3.why | На пенсію він іде влітку. | Вихід на пенсію буде влітку. | Нейтрально щодо статі мовця. |
| 1 | talk-pikkuhiljaa-pois | gloss1.base | tietojenkäsittely — обробка даних | tietojenkäsittely — обробка даних, інформатика | Тут це назва фаху (інформатика), якої в основній формі бракує. |
| 1 | talk-viimeisen-yon-ihme | q1.o3 | Vain kokeneilta | Kokeneilta helposti | «Vain kokeneilta» не відповідає на «miten». |
| 1 | talk-viimeisen-yon-ihme | q2.prompt | Mitä muuta kuin harjoituksia neuvo koskee? | Mitä muuta kuin harjoitustöitä neuvo koskee? | У записі harjoitustyöt, а не вправи (harjoitukset). |
| 1 | talk-viimeisen-yon-ihme | q3.prompt | Mitä ohjaaja sanoi ennen vanhaan? | Mitä ohjaaja perinteisesti antoi opiskelijalle? | Питання замінено: «vain sen» суперечить запису, бо керівник також казав прийти, коли робота готова. |
| 1 | talk-viimeisen-yon-ihme | q3.o1 | Myös sen, mitä pitää lukea | Aiheen ja lukulistan | Замінено разом із питанням; «Myös sen…» не має опори в питанні. |
| 1 | talk-viimeisen-yon-ihme | q3.o2 | Myös sen, kuka auttaa | Aiheen ja aikataulun | Замінено разом із питанням; за записом проміжних строків саме не було. |
| 1 | talk-viimeisen-yon-ihme | q3.o3 | Vain sen, mistä kirjoitetaan | Pelkän aiheen | Ключ: переформульовано під нове питання (tos on aihe). |
| 1 | talk-viimeisen-yon-ihme | speak_uk | Ти робиш справи вчасно чи в останню мить? Розкажи, як це зазвичай минає. | Ти виконуєш завдання вчасно чи в останню мить? Розкажи, як це зазвичай минає. | Tehtävät — завдання, а не справи. |
| 1 | talk-sata-sivua | q2.prompt | Minkä mukaan tavoite asetetaan väärin? | Minkä perusteella asetetaan helposti liian kova tavoite? | «Asetetaan väärin» неприродно; у записі йдеться про надто високі цілі. |
| 1 | talk-sata-sivua | spoken5.said | aattelee | ihmiset aattelee | Без підмета незрозуміло, чому в письмовій формі множина. |
| 1 | talk-sata-sivua | spoken5.written | ajattelevat | ihmiset ajattelevat | Пара до зміненого said. |
| 1 | talk-yhtakkia-yksin | q1.prompt | Mitä opiskelijoilta professorin mielestä katosi? | Mikä opiskelijoilta professorin mielestä katosi? | Варіанти стоять у називному відмінку, тож потрібне «mikä». |
| 1 | talk-yhtakkia-yksin | q1.o3 | Kuuluminen porukkaan | Yhteenkuuluvuuden tunne | Ключ: «Kuuluminen porukkaan katosi» неприродно фінською. |
| 1 | talk-yhtakkia-yksin | q3.prompt | Kuinka montaa asia koski? | Kuinka montaa opiskelijaa ongelma koski? | Не сказано, кого рахують; «asia» надто розмите. |
| 1 | talk-yhtakkia-yksin | q3.why | Самотність і пригніченість відчували понад половина студентів. | Самотність і пригніченість відчувала понад половина студентів. | Узгодження: половина відчувала. |
| 1 | talk-yhtakkia-yksin | gloss6.uk | жахався | мене жахали (ці цифри) | «Жахався» вказує на стать мовця; потрібне нейтральне. |
| 1 | talk-yhtakkia-yksin | gloss8.base | masentunut — пригнічений | masentuneisuus — пригніченість | Основна форма цього слова — сам іменник, а не прикметник. |
| 1 | talk-ruokalan-poydassa | q2.o3 | Juttelu ruokatunnilla | Juttelu lounaalla | Ключ: ruokatunti — це обідня перерва в школі чи на роботі, для студентів природніше lounas. |
| 1 | talk-ruokalan-poydassa | spoken4.said | pohtii | jotka pohtii | Без підмета незрозуміло, чому в письмовій формі множина. |
| 1 | talk-ruokalan-poydassa | spoken4.written | pohtivat | jotka pohtivat | Пара до зміненого said. |
| 1 | talk-ruokalan-poydassa | spoken8.said | rupes vertailee | ihmiset rupes vertailee | Без підмета незрозуміло, чому в письмовій формі множина. |
| 1 | talk-ruokalan-poydassa | spoken8.written | rupesivat vertailemaan | ihmiset rupesivat vertailemaan | Пара до зміненого said. |
| 1 | talk-eika-yksikaan | scene | Подкаст університету про студентів колись і тепер. Професора питають, чого його навчив досвід. | Подкаст університету про студентів колись і тепер. Професора питають, чого навчив досвід. | Нейтрально щодо статі мовця. |
| 1 | talk-eika-yksikaan | q1.prompt | Mitä varten ohjelma tehtiin? | Mihin tarkoitukseen ohjelma tehtiin? | Варіанти стоять в ілативі, який не відповідає на «mitä varten». |
| 1 | talk-eika-yksikaan | q3.prompt | Moniko käytti sitä suunnitellulla tavalla? | Moniko haastatelluista käytti ohjelmaa suunnitellulla tavalla? | У записі йдеться лише про опитаних; «sitä» не має слова, до якого стосується. |
| 1 | talk-omalla-kielella | scene | Подкаст університету про студентів колись і тепер. Професор говорить, якою мовою вчаться на старших курсах. | Подкаст університету про студентів колись і тепер. Професор говорить, якою мовою вчаться в магістратурі. | Maisterivaihe — магістратура, а не старші курси. |
| 1 | talk-omalla-kielella | q1.prompt | Mistä opinnoista suomi on lähes hävinnyt? | Keiden opinnoista suomi on lähes hävinnyt? | Варіанти в генітиві множини відповідають на «keiden», а не «mistä». |
| 1 | talk-omalla-kielella | q1.why | На технічних спеціальностях фінської на старших курсах майже немає. | На технічних спеціальностях фінської в магістратурі майже немає. | Maisterivaihe — магістратура, а не старші курси. |
| 1 | talk-omalla-kielella | q3.why | Не всім фінам легко вчитися чужою мовою. | Професор не хоче забувати про фінів: не всім легко вчитися чужою мовою. | Пояснення не називало відповіді на питання. |
| 1 | talk-omalla-kielella | speak_uk | Чи доводилося тобі вчитися іноземною мовою? Розкажи, що в цьому найважче. | Чи доводилося тобі вчитися іноземною мовою? Розкажи, що в цьому було найважчим. | У фінському тексті минулий час (oli vaikeinta). |
| 1 | talk-raja-menee-juutinraumassa | q2.why | Він цитує колегу з Данії. | Це слова колеги з Данії. | Нейтрально щодо статі мовця. |
| 1 | talk-raja-menee-juutinraumassa | q3.why | Наприкінці він каже, що загалом справи добрі. | Наприкінці сказано, що загалом справи добрі. | Нейтрально щодо статі мовця. |
| 1 | talk-raja-menee-juutinraumassa | gloss4.base | lainata — цитувати; позичати | lainata — цитувати, позичати | Значення одного слова розділяють комою. |
| 1 | talk-hiljainen-tieto | title | Vielä kerran | Professorin toive | «Vielä kerran» не пов'язано зі змістом запису. |
| 1 | talk-hiljainen-tieto | q1.o2 | Ammattiin ja arkeen | Työhön ja arkeen | Ключ: у записі työ (робота), а «kuuluu ammattiin» неприродно. |
| 1 | talk-hiljainen-tieto | q2.o1 | Kirjallisissa ohjeissa | Työpaikan käytävillä | Старий варіант теж можна захистити: неписані знання за визначенням не передаються письмовими інструкціями. |
| 1 | talk-hiljainen-tieto | q2.o2 | Suurilla luennoilla | Yhteisillä aterioilla | Старий варіант (великі лекції) теж правдоподібно правильний; новий прямо суперечить запису. |
| 1 | talk-hiljainen-tieto | q3.prompt | Missä se siirtyy? | Missä hiljainen tieto siirtyy puhujan esimerkin mukaan? | У записі «esimerkiksi», тож без уточнення інші місця теж не виключені; «se» без опори. |
| 1 | talk-hiljainen-tieto | spoken4.written | tai | (пару вилучено) | Вилучити всю пару (said і written): «taikka» — нормативне слово літературної мови, а не розмовна форма. |
| 2 | talk-tunnistaa-ja-tunnustaa | questions[2].options_fi[0] | Firman lääkäri | Ei yleensä kukaan | Після зміни ключа на «Joku toinen» варіант «Firman lääkäri» став його окремим випадком: лікар теж «хтось інший», тож варіанти перекриваються. «Ei yleensä kukaan» текст прямо спростовує (työkaveri, kummi, ohjaaja kertoo). |
| 2 | talk-vain-minulla-on-vaikeaa | spoken_forms[3].said_fi | alotettiin | me alotettiin | У мовленні це «me alotettiin», тобто розмовна форма «ми», а не безособовий пасив; без «me» цього не видно. |
| 2 | talk-vain-minulla-on-vaikeaa | spoken_forms[3].written_fi | aloitettiin | me aloitimme | Літературний відповідник «me alotettiin» — «me aloitimme»; «aloitettiin» означало б «почали» (безособово). Так само вже подано «me maltetaan → me maltamme» і «me lähettiin → me lähdimme». |
