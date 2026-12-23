# Вичитка мовним редактором-ШІ: «Дієслово вирішує відмінок» (23.12.2026)

Окремий редактор-ШІ, який не писав цих речень, прочитав увесь банк керування дієслів: 33 приклади й 132 речення з пропуском, ключі, переклади, пояснення, назви відмінків і правила 11 наборів. Це перевірка штучним інтелектом, не людиною.

**Обсяг:** `learning/exercises/b1/grammar/verb-government-v1.json` — усі 11 наборів. У `learning/plans/course-v1.json` дев'ять тем курсу отримали по одному набору; текст цілей не змінювався.

**Що було не так:**

- **назва відмінка для людини:** *asiakkaalle*, *naapurista* називалися «mille?», «mistä?» замість «kenelle?», «kenestä?»;
- **правильна відповідь рахувалася б помилкою** майже у тридцяти реченнях: *autostamme*, *apuasi*, *yhdistykseenne*, *koirastamme* тощо;
- **речення допускало іншу правильну форму:** *Luimme asiasta kirjeen*, *Tarvitsetko vielä ajan?* — обидва уточнено;
- **неточні правила:** *tarvita* не завжди з партитивом (*tarvitsen auton*), *maistua* буває і з -lle, а в мішанці чотири різні відмінки, не п'ять;
- **будова слова:** *olla* — це *ol + la*, а не *oll + a*;
- **розмовна форма** (*tuntuu kylmälle*, *en pysty nukkua*) тепер названа розмовною, а не звичайною помилкою;
- **назва набору підказувала відповідь** у двох наборах; це помічено вже після вичитки, коли банк збирали.

**Не перевірено:** словник і поради Kielitoimisto звідси недоступні. Твердження про норму — судження редактора-ШІ, звірене з корпусами UD (FTB, TDT, OOD). Форму *leipomolta* зараховано лише за судженням редактора. Інші форми з присвійним закінченням можливі, але перелічені не всі.

## Усі зміни (104, з них помилок 41)

| Де | Що | Було | Стало | Вид |
|---|---|---|---|---|
| rk-pitaa | правило | Відмінок вибирає дієслово, тому запам'ятовуй їх разом. Mistä? (-sta / -stä): pitää, nauttia, kiinnostua, puhua, kertoa. Mitä? (партитив): rakastaa, odottaa, tarvita, harrastaa. Значення може бути близьке, а відмінок різний: pidän Suomesta, але rakastan Suomea. | Відмінок залежить від дієслова, тому запам'ятовуй їх разом. Mistä? (-sta / -stä): pitää, nauttia, kiinnostua, puhua, kertoa. Mitä? (партитив): rakastaa, odottaa, harrastaa, а також tarvita, коли потрібна якась кількість чогось (tarvitsen rahaa); один цілий предмет – форма на -n: tarvitsen auton. Значення може бути близьке, а відмінок різний: pidän Suomesta, але rakastan Suomea. | помилка |
| rk-pitaa: kahvi | переклад | Я не люблю кави, краще п'ю чай. | Я не люблю кави, охочіше п'ю чай. | покращення |
| rk-pitaa: talvi | інші правильні форми | немає | talvia | покращення |
| rk-pitaa: talvi | переклад | Моя дружина любить зиму й лижі. | Моя дружина любить зиму й катання на лижах. | покращення |
| rk-pitaa: kesä | переклад | Ми тішимося літом на дачі. | Ми насолоджуємося літом на дачі. | покращення |
| rk-pitaa: kesä | пояснення | Українською «тішитися чим?», фінською mistä? | Українською «насолоджуватися чим?», фінською mistä? | покращення |
| rk-pitaa: kesä | назви інших форм | kesällä – millä? | kesällä – milloin? (-lla / -llä) | покращення |
| rk-pitaa: apu | інші правильні форми | немає | apuasi, apuanne | помилка |
| rk-pitaa: apu | пояснення | Tarvita бере партитив, коли йдеться про «скільки-небудь» чогось. | Тут потрібна якась кількість допомоги, тому партитив; один цілий предмет – форма на -n: tarvitsen auton. | покращення |
| rk-pitaa (перевірка): aika | речення | Tarvitsetko vielä ___? | Tarvitsetko vielä ___ miettiä asiaa? | покращення |
| rk-pitaa (перевірка): aika | переклад | Тобі ще потрібен час? | Тобі ще потрібен час, щоб це обміркувати? | покращення |
| rk-pitaa (перевірка): syksy | назви інших форм | syksyllä – millä? | syksyllä – milloin? (-lla / -llä) | покращення |
| rk-pitaa (перевірка): ruoka | інші правильні форми | немає | ruokaamme, ruokia, ruokiamme | помилка |
| rk-osallistua: auto | інші правильні форми | немає | autostamme | помилка |
| rk-osallistua: työ | інші правильні форми | työhöni, työhönsä, töihin | työhöni, työhönsä, töihin, töihini, töihinsä | покращення |
| rk-osallistua (перевірка): päätös | інші правильні форми | päätökseeni, päätöksiin | päätökseeni, päätöksiin, päätöksiini, päätökseemme, päätöksiimme | покращення |
| rk-osallistua (перевірка): tupakka | значення | тютюн, куріння | тютюн, цигарка | покращення |
| rk-osallistua (перевірка): allergia | інші правильні форми | немає | allergiastasi, allergioista | покращення |
| rk-auttaa: asiakas | інші правильні форми | asiakkaille | asiakkaille, asiakkaalleni | покращення |
| rk-auttaa: naapuri | переклад | Сусід дав мені добру пораду (дослівно: я отримав від сусіда). | Я отримав (отримала) від сусіда добру пораду. | помилка |
| rk-auttaa: työkaveri | інші правильні форми | työkaveriasi, työkavereita | työkaveriasi, työkaveriani, työkaveriamme | помилка |
| rk-auttaa: työkaveri | переклад | Не заважай колезі, триває нарада. | Не заважай колезі, у нього нарада. | покращення |
| rk-auttaa (перевірка): serkku | інші правильні форми | serkultamme, serkuilta | serkultamme, serkuilta, serkultani, serkuiltamme | покращення |
| rk-auttaa (перевірка): serkku | переклад | Нас запросила двоюрідна сестра (дослівно: ми отримали запрошення від неї). | Ми отримали запрошення від двоюрідної сестри. | покращення |
| rk-loytaa: pöytä | інші правильні форми | немає | pöydälleni | покращення |
| rk-loytaa: lehti | інші правильні форми | немає | lehdistä | покращення |
| rk-loytaa: leipomo | інші правильні форми | немає | leipomolta | покращення |
| rk-loytaa: paperi | інші правильні форми | paperille | paperille, papereihin | покращення |
| rk-loytaa (перевірка): kioski | ключ | kioskilta | kioskista | покращення |
| rk-loytaa (перевірка): kioski | закінчення | lta | sta | покращення |
| rk-loytaa (перевірка): kioski | інші правильні форми | kioskista | kioskilta | покращення |
| rk-loytaa (перевірка): kioski | пояснення | Ostaa mistä?: правильно і kioskilta, і kioskista | Ostaa mistä?: правильно і kioskista, і kioskilta | покращення |
| rk-loytaa (перевірка): lomake | інші правильні форми | lomakkeelle | lomakkeelle, lomakkeisiin | покращення |
| rk-loytaa (перевірка): kirje | речення | Luimme asiasta ___. | Luimme vastauksen ___. | помилка |
| rk-loytaa (перевірка): kirje | переклад | Ми прочитали про це в листі. | Ми прочитали відповідь у листі. | помилка |
| rk-tuntua | правило | Miltä? (-lta / -ltä) – яким щось здається: näyttää, tuntua, kuulostaa, maistua, tuoksua, vaikuttaa. Miksi? (-ksi) – ким або яким стає: tulla, muuttua, valmistua. З tuoksua правильні обидві форми: ruusulta і ruusulle. | Miltä? (-lta / -ltä) – яким щось здається: näyttää, tuntua, kuulostaa, maistua, tuoksua, vaikuttaa. Miksi? (-ksi) – ким або яким стає: tulla, muuttua, valmistua. З tuoksua й maistua правильні обидві форми: tuoksuu ruusulta і ruusulle, maistuu hyvältä і hyvälle. З рештою дієслів -lle (näyttää hyvälle) – розмовне. | помилка |
| rk-tuntua: kylmä | розмовна форма | немає | kylmälle | покращення |
| rk-tuntua: mukava | розмовна форма | немає | mukavalle | покращення |
| rk-tuntua: siisti | розмовна форма | немає | siistille | покращення |
| rk-tuntua (перевірка): outo | розмовна форма | немає | oudolle | покращення |
| rk-tuntua (перевірка): väsynyt | розмовна форма | немає | väsyneelle | покращення |
| rk-tuntua (перевірка): tuttu | розмовна форма | немає | tutulle | покращення |
| rk-tuntua (перевірка) | власний текст | Напиши 2–3 речення про страву або людину: який вигляд має, як звучить, яке враження справляє? | Напиши 2–3 речення про кафе: яке враження воно справляє, чим там пахне, як звучить музика? | покращення |
| rk-oppia: odottaa | пояснення | Joutua + -maan / -mään: «довелося», хоч і не хотів | Joutua + -maan / -mään: «довелося», навіть проти бажання | покращення |
| rk-oppia (перевірка): olla | основа | oll | ol | помилка |
| rk-oppia (перевірка): olla | закінчення | a | la | помилка |
| rk-tyytyvainen | правило | Mihin?: tyytyväinen, valmis. Mistä? kenestä?: kiinnostunut, ylpeä, huolissaan, kiitollinen. Kenelle? mille?: vihainen, allerginen. Missä?: hyvä, huono. | Mihin?: tyytyväinen, valmis. Mistä? kenestä?: kiinnostunut, ylpeä, huolissaan, kiitollinen (за що; а кому – kenelle?). Kenelle? mille?: vihainen, allerginen. Missä?: hyvä, huono. | покращення |
| rk-tyytyvainen: veli | інші правильні форми | veljellesi | veljellesi, veljelleni, veljille, veljillesi | покращення |
| rk-tyo | правило | Mistä?: vastata (відповідати за), valittaa, neuvotella, sopia. Mihin?: sitoutua, erikoistua, ilmoittautua, perehtyä. Mitä?: hakea. З ilmoittautua можна і kurssiin, і kurssille. | Mistä?: vastata (відповідати за), valittaa, neuvotella, sopia. Mihin?: sitoutua, erikoistua, ilmoittautua, perehtyä. Mitä?: hakea. З ilmoittautua відмінок залежить і від іменника: kurssille (або kurssiin), matkalle, але kilpailuun. | покращення |
| rk-tyo: sopimus | інші правильні форми | немає | sopimuksiin | покращення |
| rk-tyo: koulutus | інші правильні форми | немає | koulutuksiin | покращення |
| rk-tyo | власний текст | Напиши 2–3 речення для резюме або листа: за що ти відповідаєш (відповідав, відповідала) на роботі? | Напиши 2–3 речення для резюме або листа: за що ти відповідаєш на роботі й на чому спеціалізуєшся? | покращення |
| rk-tyo (перевірка): tentti | інші правильні форми | немає | tentteihin | покращення |
| rk-tyo (перевірка): luomuruoka | інші правильні форми | немає | luomuruokiin | покращення |
| rk-tyo (перевірка): haju | інші правильні форми | немає | hajuista | покращення |
| rk-sairastua: uutinen | пояснення | Українською «здивуватися чому?», фінською mistä?; -nen → -se- | Українською «здивуватися чому?» (новині), фінською mistä?; -nen → -se- | покращення |
| rk-sairastua: onnettomuus | речення | Selvisimme ___ ilman vammoja. | Kaikki selvisivät onneksi ___. | покращення |
| rk-sairastua: onnettomuus | переклад | Ми вийшли з аварії без травм. | На щастя, усі вийшли з аварії живими. | покращення |
| rk-sairastua (перевірка): Lappi | переклад | Ми закохалися в Лапландію ще з першої поїздки. | Ми закохалися в Лапландію ще під час першої поїздки. | покращення |
| rk-sairastua (перевірка): kriisi | інші правильні форми | kriiseistä | kriiseistä, kriisistään | покращення |
| rk-sekoitus-arki | правило | Шість дієслів – п'ять різних відмінків. Найпевніший спосіб – вчити дієслово разом із запитанням: pitää mistä?, auttaa ketä?, osallistua mihin?, kysyä keneltä?, näyttää miltä?, unohtaa mihin? | Шість дієслів – чотири різні відмінки. Найпевніший спосіб – вчити дієслово разом із запитанням: pitää mistä?, auttaa ketä?, osallistua mihin?, kysyä keneltä?, näyttää miltä?, unohtaa mihin? | помилка |
| rk-sekoitus-arki | суть набору | різні дієслова разом, щоразу інший відмінок | різні дієслова разом: відмінок підказує дієслово | помилка |
| rk-sekoitus-arki: helppo | розмовна форма | немає | helpolle | покращення |
| rk-sekoitus-arki (перевірка): synkkä | розмовна форма | немає | synkälle | покращення |
| rk-sekoitus-arki (перевірка): lapsi | інші правильні форми | lapseltani, lapsilta | lapseltani, lapsilta, lapsiltani | покращення |
| rk-sekoitus-arki (перевірка): retki | інші правильні форми | retkelle | retkelle, retkiin, retkille | покращення |
| rk-sekoitus-arki (перевірка): mummo | інші правильні форми | mummoani | mummoani, mummoasi | помилка |
| rk-sekoitus-yhteiskunta | суть набору | різні дієслова разом для листа й думки | різні дієслова разом – для листа й висловлення думки | покращення |
| rk-sekoitus-yhteiskunta: ympäristö | інші правильні форми | немає | ympäristöömme | помилка |
| rk-sekoitus-yhteiskunta: kierrätys | значення | сортування відходів | переробка відходів | покращення |
| rk-sekoitus-yhteiskunta: kierrätys | переклад | Житлове товариство дбає про сортування відходів. | Житлове товариство дбає про переробку відходів. | покращення |
| rk-sekoitus-yhteiskunta: lapsi | інші правильні форми | lapsia, lastasi | lapsia, lastasi, lapsiasi, lastani, lapsiani | покращення |
| rk-sekoitus-yhteiskunta: yhdistys | інші правильні форми | немає | yhdistykseenne | помилка |
| rk-sekoitus-yhteiskunta: huoltoyhtiö | переклад | Повідом про несправність обслуговувальну компанію. | Повідом обслуговувальну компанію про несправність. | покращення |
| rk-sekoitus-yhteiskunta (перевірка): koira | інші правильні форми | koirista, koirastanne, koirastasi | koirista, koirastanne, koirastasi, koirastamme, koirastani | помилка |
| rk-sekoitus-yhteiskunta (перевірка): koira | запитання дієслова | kenestä? | mistä? | покращення |
| rk-sekoitus-yhteiskunta (перевірка): koira | пояснення | Huolehtia kenestä? | Huolehtia mistä?; про людину – kenestä? | покращення |
| rk-auttaa: kuljettaja | назви інших форм | kuljettajalle – mille?; kuljettajalta – miltä? | kuljettajalle – kenelle?; kuljettajalta – keneltä? | помилка |
| rk-auttaa: asiakas | назви інших форм | asiakkaalta – miltä? | asiakkaalta – keneltä? | помилка |
| rk-auttaa: esihenkilö | назви інших форм | esihenkilölle – mille? | esihenkilölle – kenelle? | помилка |
| rk-auttaa: opettaja | назви інших форм | opettajalle – mille? | opettajalle – kenelle? | помилка |
| rk-auttaa: naapuri | назви інших форм | naapurista – mistä?; naapurille – mille? | naapurista – kenestä?; naapurille – kenelle? | помилка |
| rk-auttaa: työkaveri | назви інших форм | työkaverille – mille?; työkaverilta – miltä? | työkaverille – kenelle?; työkaverilta – keneltä? | помилка |
| rk-auttaa (перевірка): potilas | назви інших форм | potilaalle – mille? | potilaalle – kenelle? | помилка |
| rk-auttaa (перевірка): lääkäri | назви інших форм | lääkärille – mille?; lääkäriltä – miltä? | lääkärille – kenelle?; lääkäriltä – keneltä? | помилка |
| rk-auttaa (перевірка): serkku | назви інших форм | serkusta – mistä?; serkulle – mille? | serkusta – kenestä?; serkulle – kenelle? | помилка |
| rk-auttaa (перевірка): poliisi | назви інших форм | poliisilta – miltä? | poliisilta – keneltä? | помилка |
| rk-auttaa (перевірка): voittaja | назви інших форм | voittajalle – mille? | voittajalle – kenelle? | помилка |
| rk-auttaa (перевірка): hoitaja | назви інших форм | hoitajalle – mille? | hoitajalle – kenelle? | помилка |
| rk-tyytyvainen: veli | назви інших форм | veljeen – mihin?; veljestä – mistä?; veljeltä – miltä? | veljeen – kehen?; veljestä – kenestä?; veljeltä – keneltä? | помилка |
| rk-tyytyvainen (перевірка): naapuri | назви інших форм | naapuriin – mihin?; naapurista – mistä? | naapuriin – kehen?; naapurista – kenestä? | помилка |
| rk-sairastua: lääkäri | назви інших форм | lääkärille – mille?; lääkäristä – mistä? | lääkärille – kenelle?; lääkäristä – kenestä? | помилка |
| rk-sekoitus-arki: turisti | назви інших форм | turistille – mille? | turistille – kenelle? | помилка |
| rk-sekoitus-arki: vartija | назви інших форм | vartijalle – mille? | vartijalle – kenelle? | помилка |
| rk-sekoitus-arki (перевірка): lapsi | назви інших форм | lapselle – mille?; lapsesta – mistä? | lapselle – kenelle?; lapsesta – kenestä? | помилка |
| rk-sekoitus-arki (перевірка): mummo | назви інших форм | mummolle – mille?; mummolta – miltä? | mummolle – kenelle?; mummolta – keneltä? | помилка |
| rk-sekoitus-yhteiskunta: lapsi | назви інших форм | lapselle – mille?; lapselta – miltä? | lapselle – kenelle?; lapselta – keneltä? | помилка |
| rk-sekoitus-yhteiskunta (перевірка): asiakas | назви інших форм | asiakkaalta – miltä? | asiakkaalta – keneltä? | помилка |
| rk-sekoitus-yhteiskunta (перевірка): kuljettaja | назви інших форм | kuljettajalle – mille? | kuljettajalle – kenelle? | помилка |
| rk-oppia | назва | Haluta tehdä, oppia tekemään, kieltäytyä tekemästä | Haluta, oppia, kieltäytyä: у якій формі друге дієслово? | помилка (внесено після вичитки) |
| rk-auttaa | назва | Auttaa, vastata, pyytää: ketä? kenelle? keneltä? | Auttaa, vastata, pyytää: у якій формі людина? | помилка (внесено після вичитки) |
| rk-sekoitus-arki (перевірка): kouluruoka | речення | Pidätkö ___? | Pidättekö ___? | покращення (внесено після вичитки) |
| rk-sekoitus-arki (перевірка): kouluruoka | переклад | Тобі подобається шкільна їжа? | Вам подобається шкільна їжа? | покращення (внесено після вичитки) |
| усі набори | правило | суцільний абзац | ті самі слова, кожне запитання з нового рядка | покращення (внесено після вичитки) |
