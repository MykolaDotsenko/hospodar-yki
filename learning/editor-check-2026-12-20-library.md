# Мовна редакторська перевірка: «Бібліотека для читання» (раунд 2026-12-20-library)

- **Дата:** 20.12.2026.
- **Файл:** `learning/exercises/b1/reading-library/graded-reading-v1.json`, 30 текстів (A2.2, B1.1, B1.2 — по 10). Методи `extensive-reading`, `comprehensible-input`.
- **Хто перевіряв:** мовний редактор-ШІ (`ai_language_editor`), окремий від автора текстів. Учителя-людину не залучено (рішення власника 20.12.2026).
- **Що перевірено:**
  - фінська текстів, заголовків, питань, варіантів, прикладів відповіді й нових ситуацій: граматика, керування, реєстр, пунктуація;
  - відповідність рівню: A2.2 помітно простіший за B1.1, а B1.1 — за B1.2;
  - факти про фінське життя;
  - питання: рівно один варіант, який захищає текст; дистрактори не підтримані текстом; місце в тексті справді доводить ключ;
  - переклади слів і словникові форми;
  - українська мова, зокрема переклади без вигаданого роду мовця.
- **Результат:** 22 помилок і 58 покращень, усі застосовано. Зауважень не мали лише 2 тексти: lib-b11-etatyo і lib-b11-pihatalkoot.
- **Рішення автора щодо питань, які редактор лишив відкритими:**
  1. *Строк повідомлення про переїзд* («voi tehdä jo kuukautta aikaisemmin»): лишено. За законом про систему даних населення повідомлення подають не раніше ніж за місяць до переїзду й не пізніше ніж через тиждень після нього; текст цього не порушує.
  2. *Пральна й посудомийна машини вночі* (lib-b12-sahkonkulutus): переписано так, щоб вмикати їх «halvempina tunteina … kun joku on vielä hereillä». Рятувальна служба не радить запускати такі машини, коли всі сплять. Переклад слова «ajastaa» замінено на «hereillä».
  3. *Дата й день тижня* (lib-b11-pihatalkoot): «sunnuntaina 4. toukokuuta» → «sunnuntaina 3. toukokuuta», бо в 2026 році 3 травня — неділя. Місце в тексті для першого питання змінено разом із текстом. Дата блошиного ринку «lauantaina 16. toukokuuta» вже збігається з 2026 роком.
  4. *Коми перед ja / enkä між головними реченнями:* лишено; у фінській це необов'язково.
- **Окремо від редактора:** словникову форму «ansioluettelo — CV» замінено на «ansioluettelo — резюме (CV)», бо значення має бути українською (перевірка карток слів).
- **Межі:** рівні — авторська оцінка за довжиною й складністю, на учнях не калібровані. Факти про установи перевірено за знаннями редактора, а не за сторінками установ на цю дату.
- **Що далі:** після цього раунду автор переписав хибні варіанти відповіді (щоб ключ не вирізнявся довжиною) і змінив два тексти. Чинні позначки дає [раунд 2](editor-check-2026-12-20-library2.md).

## Помилки

| текст | поле | що змінено | причина |
|---|---|---|---|
| lib-a22-pesutupa | `text_fi` | «nukkasihdin pesun jälkeen» → «nukkasihdin käytön jälkeen» | Фільтр сушильного барабана чистять після сушіння, а не після прання. |
| lib-a22-pesutupa | `text_fi` | «Terveisin, hallitus» → «Terveisin hallitus» | У фінському листі після «Terveisin» кома не ставиться (так само, як «Terveisin Olena» в іншому тексті). |
| lib-a22-muuttoapu | `glosses[1].gloss_uk` | «моєї однокімнатної квартири» → «моя (теперішня) однокімнатна квартира» | У «kalliimpi kuin nykyinen yksiöni» слово стоїть у називному відмінку: «дорожча, ніж моя теперішня однокімнатна». |
| lib-a22-uimahalli | `text_fi` | «ne ovat vuotaneet useita kertoja viime vuonna» → «ne vuotivat useita kertoja viime vuonna» | З означенням завершеного часу «viime vuonna» вживається імперфект, не перфект. |
| lib-a22-uimahalli | `questions[2].evidence_fi` | «ne ovat vuotaneet useita kertoja viime vuonna» → «ne vuotivat useita kertoja viime vuonna» | Синхронізація доказу зі зміненим текстом. |
| lib-a22-uimahalli | `glosses[2].term_fi` | «vuotaneet» → «vuotivat» | Синхронізація глоси зі зміненим текстом (переклад «протікали» лишається). |
| lib-a22-ensimmainen-talvi | `glosses[5].gloss_uk` | «я падала» → «я падав(ла)» | Стать автора в тексті не вказана; не можна вигадувати жіночу форму. |
| lib-b11-muuttaessa | `glosses[6].gloss_uk` | «показник лічильника» → «показання лічильника» | Правильний український термін — «показання лічильника». |
| lib-b11-harjoittelu | `text_fi` | «TE-toimiston virkailija ehdotti työkokeilua.» → «Kunnan työllisyyspalveluiden virkailija ehdotti työkokeilua.» | За хронологією тексту työkokeilu була після 1.1.2025, коли TE-toimistot уже передано муніципальним службам зайнятості. |
| lib-b11-harjoittelu | `text_fi` | «pian keittiösanastoni oli parempi kuin kenelläkään kurssikaverillani» → «pian osasin keittiösanoja paremmin kuin kukaan kurssikavereistani» | Непаралельне порівняння: номінатив «keittiösanastoni» з адесивом «kenelläkään». |
| lib-b11-havikkiruoka | `text_fi` | «ostaa ruokaa, jonka parasta ennen -päivä on lähellä» → «ostaa ruokaa, jonka päiväys on lähellä» | Знижки −30/−60 % у фінських магазинах переважно на товари з viimeinen käyttöpäivä (це підтверджує й останнє речення тексту); загальне «päiväys» точне. |
| lib-b11-havikkiruoka | `questions[0].evidence_fi` | «Yhä useampi koivulalainen ostaa ruokaa, jonka parasta ennen -päivä on lähellä.» → «Yhä useampi koivulalainen ostaa ruokaa, jonka päiväys on lähellä.» | Синхронізація доказу зі зміненим текстом. |
| lib-b11-havikkiruoka | `questions[1].options_fi[1]` | «Kaupat eivät saa enää myydä vanhaa ruokaa.» → «Kaupat ovat lopettaneet alennusmyynnin.» | Дистрактор частково правдивий за текстом (після viimeinen käyttöpäivä продавати не можна), отже захищуваний. |
| lib-b11-kasvisruoka | `text_fi` | «Ehdotan, että oppilaat saavat itse testata uusia ruokia ja äänestää suosikeistaan ennen kuin» → «Ehdotan, että oppilaat saisivat itse testata uusia ruokia ja äänestää suosikeistaan, ennen kuin» | Перед «ennen kuin» обов’язкова кома; у пропозиції природніший кондиціонал «saisivat». |
| lib-b11-kasvisruoka | `questions[1].evidence_fi` | «Ehdotan, että oppilaat saavat itse testata uusia ruokia» → «Ehdotan, että oppilaat saisivat itse testata uusia ruokia» | Синхронізація доказу зі зміненим текстом. |
| lib-b11-kasvisruoka | `questions[2].options_fi[1]` | «Koska lapsi voi jättää pahan makuisen ruoan syömättä ja olla nälkäinen.» → «Koska lapsi voi jättää pahanmakuisen ruoan syömättä ja olla nälkäinen.» | «pahanmakuinen» пишеться разом. |
| lib-b12-joukkoliikenne | `text_fi` | «siihen ei tarvitse houkutella» → «matkustajia ei tarvitse houkutella» | Дієслово «houkutella» потребує додатка (кого заманювати). |
| lib-b12-ruoka-apu | `glosses[0].gloss_uk` | «безробітним» → «без роботи» | Стать автора не вказана; «безробітним» вигадує чоловічу форму. |
| lib-b12-melu | `text_fi` | «pyysin ystävällisesti hiljentämään» → «pyysin häntä ystävällisesti hiljentämään musiikkia» | «hiljentää» — перехідне дієслово, потрібен додаток; без «häntä» незрозуміло, кого просили. |
| lib-b12-vuoropaallikko | `text_fi` | «Suomen kielen pitää olla niin hyvä» → «Suomen kielen taitosi pitää olla niin hyvä» | Мається на увазі рівень знання мови кандидата, а не сама мова. |
| lib-b12-vuoropaallikko | `glosses[3].gloss_uk` | «санітарна книжка (сертифікат гігієни)» → «сертифікат знань з харчової гігієни» | Hygieniapassi — це не медична санітарна книжка, а сертифікат про складений тест з харчової гігієни. |
| lib-b12-sahkonkulutus | `text_fi` | «Pyykinpesun ja astianpesukoneen voi ajastaa» → «Pyykinpesukoneen ja astianpesukoneen voi ajastaa» | Непаралельний ряд: «pyykinpesu» (дія) і «astianpesukone» (прилад); таймер ставлять на машину. |

## Покращення

| текст | поле | що змінено | причина |
|---|---|---|---|
| lib-a22-muuttoapu | `text_fi` | «Terveisin Olena» → «Terkuin Olena» | Лист подрузі починається з «Moi Sanna!»; «Terveisin» звучить офіційно, для неформального листа природніше «Terkuin». |
| lib-a22-muuttoapu | `speaking_transfer_fi` | «Soita Olenalle: kerro, pääsetkö auttamaan, ja jos et pääse, ehdota toista apua.» → «Soita Olenalle: kerro, pääsetkö auttamaan, ja jos et pääse, ehdota muuta tapaa auttaa.» | «ehdota toista apua» неприродно; природно «ehdota muuta tapaa auttaa». |
| lib-a22-muuttoapu | `writing_transfer_fi` | «Vastaa Olenalle. Kerro, pääsetkö lauantaina, ja kysy yksi käytännön asia muutosta.» → «Vastaa Olenalle. Kerro, pääsetkö lauantaina, ja esitä yksi käytännön kysymys muutosta.» | Дієслово «kysyä» вимагає партитива («kysyä asiaa»); «esitä yksi kysymys» граматично чисте. |
| lib-a22-uimahalli | `text_fi` | «saman hinnan kuin omat asukkaat» → «saman hinnan kuin naapurikunnan omat asukkaat» | «omat asukkaat» двозначно (чиї?); уточнено, що йдеться про мешканців сусідньої громади. |
| lib-a22-ensimmainen-talvi | `text_fi` | «Työkaverini Pekka» → «Naapurini Pekka» | Авторка/автор ходить на курси, а не на роботу; «колега по роботі» суперечить контексту. |
| lib-a22-ensimmainen-talvi | `text_fi` | «Lumi tuntui tuovan valoa pimeään.» → «Lumi toi valoa pimeään.» | Референтна конструкція «tuntui tuovan» вища за рівень A2.2; спрощено. |
| lib-a22-ensimmainen-talvi | `text_fi` | «koska ilman niitä en olisi jaksanut kävellä ulkona» → «koska ilman niitä oli liian kylmä kävellä ulkona» | Умовний перфект «en olisi jaksanut» вищий за рівень A2.2; спрощено. |
| lib-a22-ensimmainen-talvi | `questions[2].evidence_fi` | «koska ilman niitä en olisi jaksanut kävellä ulkona» → «koska ilman niitä oli liian kylmä kävellä ulkona» | Синхронізація доказу зі зміненим текстом. |
| lib-a22-ensimmainen-talvi | `questions[2].options_fi[2]` | «Koska ilman niitä hän ei olisi jaksanut kävellä ulkona.» → «Koska ilman niitä oli liian kylmä kävellä ulkona.» | Синхронізація ключа зі зміненим текстом. |
| lib-a22-ensimmainen-talvi | `questions[0].evidence_fi` | «Ensimmäinen talvi oli vaikea, mutta opin, että talvesta voi myös nauttia.» → «Ensimmäinen talvi oli vaikea» | Останнє речення краще доводить головну думку (питання 2); доказ розділено без перетину. |
| lib-a22-ensimmainen-talvi | `questions[1].evidence_fi` | «Lumi tuntui tuovan valoa pimeään.» → «opin, että talvesta voi myös nauttia» | Речення про сніг не доводить головну думку «спершу важко, потім навчилася/навчився радіти»; доказом має бути висновок тексту. |
| lib-a22-ensimmainen-talvi | `glosses[4].gloss_uk` | «світлий» → «у світлу пору (дня)» | У контексті «valoisaan aikaan» — «у світлу пору дня». |
| lib-a22-ajanvaraus | `text_fi` | «Muuten voit joutua maksamaan maksun käyttämättä jääneestä ajasta.» → «Muuten voit joutua maksamaan ajasta, jota et käyttänyt.» | «maksaa maksun» — тавтологія; дієприкметникова конструкція «käyttämättä jääneestä» вища за A2.2. |
| lib-a22-ajanvaraus | `questions[2].evidence_fi` | «Muuten voit joutua maksamaan maksun käyttämättä jääneestä ajasta.» → «Muuten voit joutua maksamaan ajasta, jota et käyttänyt.» | Синхронізація доказу зі зміненим текстом. |
| lib-a22-ajanvaraus | `questions[2].options_fi[0]` | «Koska muuten voi joutua maksamaan käyttämättä jääneestä ajasta.» → «Koska muuten voi joutua maksamaan ajasta, jota ei käyttänyt.» | Синхронізація ключа зі спрощеним текстом. |
| lib-a22-pyorailen | `questions[2].options_fi[2]` | «Koska kirjoittaja asuu lähellä työpaikkaa.» → «Koska bussi on usein myöhässä.» | 6 км можна вважати «близько», тож дистрактор частково захищуваний; замінено на явно не названу в тексті причину. |
| lib-a22-kirpputori | `title_fi` | «Pihakirppis koulun pihalla» → «Kirppis koulun pihalla» | Тавтологія «piha… pihalla». |
| lib-a22-kirpputori | `text_fi` | «Pyydämme, että viet myymättä jääneet tavarat kotiin tai kierrätykseen.» → «Pyydämme, että viet tavarat, joita et myynyt, kotiin tai kierrätykseen.» | Конструкція «myymättä jääneet» вища за рівень A2.2; спрощено підрядним реченням. |
| lib-a22-poissa-kurssilta | `writing_transfer_fi` | «Kirjoita opettajan vastaus Ahmedille: sopiiko tiistai kokeelle?» → «Kirjoita opettajan vastaus Ahmedille: sopiiko tiistai kokeen uudeksi päiväksi?» | «sopiiko tiistai kokeelle» неприродно; природно «sopiiko tiistai kokeen uudeksi päiväksi». |
| lib-a22-mokkiviikonloppu | `text_fi` | «kuulin oman sydämeni.» → «kuulin oman sydämeni lyönnit.» | «kuulla sydämensä» без додатка звучить неповно; природно «kuulin sydämeni lyönnit». |
| lib-a22-mokkiviikonloppu | `glosses[4].gloss_uk` | «пари (в сауні)» → «(між) заходами в парну» | У виразі «Löylyjen välissä» йдеться про перерви між заходами в парну, а не про пару. |
| lib-a22-bussireitti | `text_fi` | «kun katutyöt on saatu valmiiksi» → «kun katutyöt ovat valmiit» | Пасивний перфект «on saatu valmiiksi» складніший за рівень A2.2. |
| lib-b11-tyokalukirjasto | `text_fi` | «laajennetaanko valikoimaa myös sivukirjastoihin» → «laajennetaanko palvelu myös sivukirjastoihin» | Логічно поширюють на філії саму послугу, а не «асортимент». |
| lib-b11-muuttaessa | `text_fi` | «ota kuva asunnon kunnosta» → «ota kuvia asunnon kunnosta» | Далі в тексті й у питанні «Kuvista», «ottaa kuvia» — множина; однина суперечить. |
| lib-b11-muuttaessa | `glosses[6].base_uk` | «lukema — показання» → «lukema — показання (приладу)» | Уточнення значення. |
| lib-b11-muuttaessa | `glosses[2].gloss_uk` | «страхування житла» → «страхування домашнього майна» | Kotivakuutus орендаря покриває передусім рухоме майно, а не саме житло (будівлю страхує taloyhtiö); узгоджено з base_uk. |
| lib-b11-harjoittelu | `questions[2].options_fi[0]` | «Koska kirjoittaja oli puhunut suomea täydellisesti.» → «Koska kirjoittajan suomi oli jo täydellistä.» | Плюсквамперфект тут неприродний. |
| lib-b11-reklamaatio | `text_fi` | «haluan rahat takaisin» → «haluaisin rahat takaisin» | У ввічливій рекламації природніший кондиціонал. |
| lib-b11-reklamaatio | `questions[1].options_fi[1]` | «Iryna haluaa tilata toisen keittimen lisää.» → «Iryna haluaa vaihtaa noutopistettä.» | Дистрактор незграбний і близький до ключа (Ірина теж хоче новий чайник). |
| lib-b11-reklamaatio | `writing_transfer_fi` | «Kirjoita oma reklamaatio: ostamasi kengät hajosivat kahden viikon käytössä.» → «Kirjoita oma reklamaatio: ostamasi kengät hajosivat jo kahden viikon käytön jälkeen.» | Природніше «kahden viikon käytön jälkeen». |
| lib-b11-havikkiruoka | `text_fi` | «odottavat kello kahdeksaa, kun alennukset tulevat» → «odottavat kello kahdeksaa, jolloin alennukset tulevat» | Після означення часу природніший відносний займенник «jolloin». |
| lib-b11-havikkiruoka | `text_fi` | «moni tuote on vielä hyvää» → «moni tuote on vielä käyttökelpoinen» | «tuote» — злічуваний іменник, партитив «hyvää» тут неточний; «käyttökelpoinen» — термін Ruokavirasto. |
| lib-b11-havikkiruoka | `text_fi` | «ei saa myydä eikä kannata syödä sen jälkeen» → «ei saa myydä eikä pidä syödä sen jälkeen» | Ruokavirasto: після viimeinen käyttöpäivä продукт не слід їсти; «ei kannata» звучить як порада, а не правило безпеки. |
| lib-b11-havikkiruoka | `questions[2].evidence_fi` | «menevät hukkaan» → «sen tuottamiseen käytetty vesi ja energia menevät hukkaan» | Короткий фрагмент не містить самої причини (вода й енергія). |
| lib-b11-kaksi-kielta | `text_fi` | «kun sanon tuli, vaikka tarkoitan tuuli» → «kun sanon ”tuli”, vaikka tarkoitan ”tuuli”» | Слова, що цитуються як слова, у фінській беруться в лапки ” ”; інакше речення важко прочитати. |
| lib-b11-kaksi-kielta | `glosses[7].gloss_uk` | «з вечірньої казки» → «час казки на ніч (став…)» | У «Iltasatuhetkestä on tullut…» елатив означає «стати чимось»: «Час казки на ніч став…». |
| lib-b11-kaksi-kielta | `glosses[7].base_uk` | «iltasatu — казка на ніч» → «iltasatuhetki — час казки на ніч» | Базова форма має відповідати слову в тексті. |
| lib-b11-kasvisruoka | `text_fi` | «vähentävät lihaa» → «vähentävät lihan käyttöä» | «vähentää lihaa» неточно; природно «vähentää lihan käyttöä». |
| lib-b11-kasvisruoka | `text_fi` | «tarpeeksi täyttävää, eikä pelkkää keitettyä porkkanaa» → «tarpeeksi täyttävää – ei pelkkää keitettyä porkkanaa» | «eikä» після стверджувального речення та кома перед ним незграбні; тире природніше. |
| lib-b11-jokamiehenoikeus | `text_fi` | «Niitä ei tarvitse pyytää maanomistajalta, eikä niistä tarvitse maksaa.» → «Lupaa ei tarvitse kysyä maanomistajalta, eikä poimimisesta tarvitse maksaa.» | «Niitä ei tarvitse pyytää» означає «не треба просити ягоди»; мається на увазі дозвіл. |
| lib-b11-jokamiehenoikeus | `questions[0].model_answer_fi` | «Teksti kertoo, mitä luonnossa saa ja ei saa tehdä jokaisenoikeuksilla.» → «Teksti kertoo, mitä luonnossa saa tehdä jokaisenoikeuksien perusteella ja mitä ei.» | «saa ja ei saa» незграбно; «jokaisenoikeuksilla» неточно. |
| lib-b12-vuokrat | `text_fi` | «Kymmenen minuuttia pidempi bussimatka voi säästää satoja euroja kuukaudessa» → «Kymmenen minuuttia pidempi bussimatka voi tarkoittaa satojen eurojen säästöä kuukaudessa» | Гроші заощаджує дешевша квартира, а не сама поїздка; логічно «може означати економію». |
| lib-b12-ruoka-apu | `glosses[0].base_uk` | «työtön — безробітний» → «työtön — безробітний; jäädä työttömäksi — втратити роботу» | Додано значення всього виразу з тексту. |
| lib-b12-ruoka-apu | `glosses[1].base_uk` | «lopettaa toiminta — закритися» → «lopettaa toimintansa — припинити діяльність, закритися» | Словникова форма виразу — «lopettaa toimintansa». |
| lib-b12-ruoka-apu | `glosses[7].gloss_uk` | «моїм рекомендодавцем» → «особою, яка дасть мені рекомендацію» | «рекомендодавець» — ненормативне слово. |
| lib-b12-ruoka-apu | `text_fi` | «Lisäksi sain sieltä tärkeän suosituksen:» → «Lisäksi sain sieltä tärkeän suosittelijan:» | Далі йдеться про людину, що погодилася бути рекомендувальником, а не про вже отриману рекомендацію. |
| lib-b12-vesivahinko | `text_fi` | «tai yläkerran naapurin kylpyhuoneesta» → «tai yläkerran naapurin kylpyhuoneen vuotaessa» | Непаралельний перелік: дві конструкції «-essa» і раптом елатив. |
| lib-b12-vesivahinko | `text_fi` | «isännöitsijälle myös iltaisin» → «isännöitsijälle, myös iltaisin» | Кома перед уточненням робить зміст «також увечері й у вихідні» однозначним. |
| lib-b12-vesivahinko | `text_fi` | «Kosteuden mittaaminen ja kuivattaminen kuuluvat» → «Kosteuden mittaaminen ja rakenteiden kuivattaminen kuuluvat» | Сушать конструкції, а не «вологу». |
| lib-b12-melu | `text_fi` | «viimeksi lauantaina kello 1.30 asti» → «viimeksi lauantain ja sunnuntain välisenä yönä kello 1.30 asti» | «lauantaina kello 1.30» двозначно (ніч на суботу чи на неділю). |
| lib-b12-lukupiiri | `text_fi` | «harjoittaa kieltä» → «harjoittaa kielitaitoa» | «harjoittaa kieltä» неприродно; природно «harjoittaa kielitaitoa». |
| lib-b12-lukupiiri | `text_fi` | «Ryhmiin mahtuu kerrallaan kaksitoista osallistujaa» → «Kuhunkin ryhmään mahtuu kaksitoista osallistujaa» | Двозначно: можна зрозуміти, що 12 місць на всі групи разом. |
| lib-b12-lukupiiri | `questions[2].options_fi[2]` | «Koska kun muut odottavat mielipidettä, kirja tulee luettua.» → «Koska muut odottavat lukijan mielipidettä.» | «Koska kun» — незграбне нагромадження сполучників. |
| lib-b12-lukupiiri | `glosses[0].gloss_uk` | «читацьких гуртки» → «читацькі гуртки» | Окремо подана глоса природніша в називному відмінку. |
| lib-b12-kellot | `text_fi` | «kun illat ovat pidempiä» → «kun illat ovat valoisampia» | Літній час не робить вечори довшими, а лише світлішими. |
| lib-b12-kellot | `questions[1].options_fi[1]` | «Kellojen siirtely on haitallista, ja siitä pitäisi tehdä päätös ja luopua.» → «Kellojen siirtely on haitallista, ja siitä pitäisi luopua pian.» | «tehdä päätös ja luopua» незграбно. |
| lib-b12-hoitajana | `text_fi` | «koska väsyneenä yksityiskohdat unohtuvat helposti» → «koska väsyneenä unohtaa helposti yksityiskohtia» | Відірваний есив: «väsyneenä» стосується людини, а не деталей. |
| lib-b12-hoitajana | `glosses[3].term_fi` | «yksityiskohdat» → «yksityiskohtia» | Синхронізація глоси зі зміненим текстом. |
