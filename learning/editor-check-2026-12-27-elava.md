# Вичитка мовним редактором-ШІ: 36 нових уривків живої розмови й 14 відеомісій (раунд 2026-12-27-elava)

- **Дата:** 27.12.2026.
- **Файли:** `learning/exercises/b1/audio-long/human-talk-v1.json` (36 нових уроків), пояснення слів до них у `learning/exercises/b1/audio-long/listening-glosses-v1.json`, 14 місій у `sources/youtube/youtube-video-missions-2026-12.json` із тими самими питаннями у `sources/youtube/youtube-catalog.json` і шість блоків курсу у `learning/plans/course-v1.json`, де додано по одному новому запису.
- **Хто перевіряв:** мовний редактор-ШІ (`ai_language_editor`), який цих завдань не писав. Людину не залучено (рішення власника 20.12.2026).
- **Що перевіряли:** питання, варіанти, пояснення, назви, слова до записів, завдання для власної розповіді й український переклад. Слова мовців не правили: це точний текст живого мовлення.

Вичитка йшла чотирма проходами (60, 104, 42 і 28 змін, разом 234). Між ними мовна модель розв'язувала питання без записів, і ті, що вгадувалися впевнено, переписано.

Відхилено дві зміни в уривку vakavalla-naamalla (варіант 1.1 і його пояснення): редактор вважав назву роботи неточною, але в записі сказано саме так. Назву «Rauhallinen pyry» замінено на «Rauhallinen lumisade», бо хуртовина не буває спокійною. Після останнього проходу ще переписано варіанти двох питань (musiikki-ja-valot 3, huonot-arvostelut 3), щоб їх було важче вгадати, і завдання для власної розповіді в уривку vakavalla-naamalla, бо воно збігалося з темою симуляції.

**Не перевірено:** записів ніхто не слухав на слух; межі й текст звірено програмами розпізнавання мовлення. Відео ніхто не переглядав. Редактор не користувався словником і програмою розбору форм. Редактор сумнівається, але лишив: «Kalojen liiallinen pyynti» (частіше «ylikalastus»). Без записів мовна модель відповіла правильно на 99 зі 108 питань, із них на 26 – упевнено.

## Запропоновані зміни (234)

| Прохід | Уривок | Де | Було | Стало | Чому |
|---|---|---|---|---|---|
| 1 | julisteet-seinalla | w3 | Хлопчик учився швидко вдягатися: батьки знають, що це може тривати дуже довго. Про холод не сказано. | Хлопчик учився швидко вдягатися: коли ведеш малих у садок, збори можуть тривати досить довго. Про холод не сказано. | «aika kauan» — «досить довго», а не «дуже довго»; крім того, «це» двозначно стосувалося швидкого вдягання. |
| 1 | vakavalla-naamalla | title | Vakavalla naamalla | Nimi uudelle taidolle | Про серйозне обличчя в уривку немає ані слова, тож назва не відповідає почутому. Уривок закінчується назвою для вміння. |
| 1 | vakavalla-naamalla | o1.1 | Opettajan rohkaiseva sana | Aikuisen rohkaiseva sana | В уривку не чути, ким працює Туйя: після «yks» пропуск. «Opettaja» текстом не підтверджено. |
| 1 | vakavalla-naamalla | w1 | Спершу хлопчик не хотів. Вихователька сказала, що він уже став таким швидким, і він погодився. | Спершу хлопчик не хотів. Туйя сказала, що він уже став дуже швидким, і він погодився. | З уривка не випливає, що Туйя — вихователька. |
| 1 | vakavalla-naamalla | o2.3 | Syömään muiden kanssa | Esiintymään lasten juhlissa | Сцена вже каже про вдягання, тож «їсти з іншими» відпадає без прослуховування. Новий варіант теж пов'язаний з одягом. |
| 1 | vakavalla-naamalla | e3 | et lapset ite kokee | et tää on jotain, mitä minä nyt opettelen | Попередній фрагмент обривається до головного й сам не підтверджує відповіді. |
| 1 | nelivuotias-lyo | q2 | Miten lapsen käytökseen kannattaa suhtautua? | Miten puhuja selittää lapsen käytöksen? | Варіанти були твердженнями, які не відповідали на «miten suhtautua». |
| 1 | nelivuotias-lyo | o2.1 | Se menee pian ohi itsestään. | Hän hakee vain huomiota. | Варіант має бути поясненням поведінки; цей правдоподібний, але в тексті його немає. |
| 1 | nelivuotias-lyo | o2.2 | Jotakin on vielä oppimatta. | Hän ei vielä osaa kaikkea. | Ключ повторював слово «oppia» з тексту; тепер це перефразування. |
| 1 | nelivuotias-lyo | o2.3 | Säännöt ovat liian väljät. | Hän on usein liian väsynyt. | Однакова граматична форма з рештою варіантів і пряма відповідь на нове запитання. |
| 1 | nelivuotias-lyo | w2 | Кажуть не про проблему, а про вміння, якого дитина ще має навчитися. | Говорять не про проблему, а про вміння, якого дитина ще має навчитися. | Природне керування: «говорити про щось», а не «казати не про». |
| 1 | miksi-minun-pitaa | q3 | Mitä tämän henkilön pitäisi kertoa? | Mistä tämän henkilön pitäisi kertoa? | Варіанти стоять в елативі (kokemuksistaan, palkinnosta, mielipiteistä), тож запитання має бути «mistä». |
| 1 | miksi-minun-pitaa | w3 | Він сказав би, що сам цього вчився і що воно йому допомогло. | Старша дитина сказала б, що теж цього вчилася і що це їй допомогло. | «Він» не мав до чого відсилати, а в тексті стать не названо. |
| 1 | mehua-lasista | o1.2 | Lyhyt ja vaatimaton | Hillitty ja vaatimaton | Про тривалість свята не сказано, тож «lyhyt» текстом не підтверджено. |
| 1 | mehua-lasista | q3 | Mikä siinä on puhujasta olennaista? | Mikä juhlassa on puhujasta olennaista? | «Siinä» не мало зрозумілого відповідника. |
| 1 | mehua-lasista | o3.1 | Yllättävä lahja | Yllättävä pieni lahja | Довжину вирівняно з новим ключем. |
| 1 | mehua-lasista | o3.2 | Lämmin puhe | Aikuisen lämmin puhe | Довжину вирівняно з новим ключем. |
| 1 | mehua-lasista | o3.3 | Yhteinen ilo | Yhteinen hyvä mieli | «Ilo» — той самий корінь, що й «ilosia» в тексті; ключ можна було впізнати за звучанням. |
| 1 | mehua-lasista | gloss | кольорового | кольорової (склянки) | Тут «lasi» — склянка, а форма «кольорового» підказує хибне «скло». |
| 1 | apua-unohtamiseen | title | Apua unohtamiseen | Kun taito unohtuu | «Apua unohtamiseen» можна прочитати як «допомога, щоб забути»; крім того, назва мала спільний корінь із ключем «autetaan». |
| 1 | apua-unohtamiseen | o1.3 | Se vaatii hyvän opettajan. | Se onnistuu parhaiten yksin. | У тексті сказано, що потрібен хтось, хто нагадує, тож «потрібен добрий учитель» було майже правильним. Новий варіант текст прямо заперечує. |
| 1 | apua-unohtamiseen | o2.3 | Se, jota autetaan | Se, jota asia koskee | Ключ повторював «auttaa» з тексту й самого запитання. |
| 1 | harrastus-ja-muu-elama | q1 | Kenen toiveesta lapsi joskus aloittaa? | Kenen toiveesta lapsi joskus aloittaa harrastuksen? | Дієслову «aloittaa» бракувало додатка: незрозуміло, що саме починає дитина. |
| 1 | harrastus-ja-muu-elama | o2.2 | Moni muukin vetää puoleensa. | Hän innostuu monesta asiasta. | «Muukin» мало спільний корінь із «muu» в назві. |
| 1 | harrastus-ja-muu-elama | q3 | Mikä muiden joukossa mainitaan? | Mitkä esimerkit puhuja mainitsee? | «Mikä muiden joukossa mainitaan» незрозуміле: невідомо, хто ці «muut», а варіанти стоять парами. |
| 1 | harrastus-ja-muu-elama | o3.3 | Pelit ja some | Ystävät ja opiskelu | «Pelit ja some» повторювало слова «pelaaminen, sosiaalinen media»; тепер це синоніми до «kaverit, koulu». |
| 1 | harrastus-ja-muu-elama | e3 | pelaaminen, sosiaalinen media | kaverit, koulu | Доказ має відповідати новому ключеві. |
| 1 | vaikea-vai-helppo | o1.1 | Uteliaisuutta | Väsymystä | Обидва хибні варіанти були позитивні, тож ключ можна було вгадати без прослуховування. |
| 1 | vaikea-vai-helppo | w1 | Людина стає збудженою, іноді навіть тривожною. Цікавості чи бажання змагатися не згадано. | Людина стає збудженою, іноді навіть тривожною. Про втому чи бажання змагатися не сказано. | Пояснення має відповідати новому варіантові. |
| 1 | vaikea-vai-helppo | q3 | Mihin se voi pahimmillaan johtaa? | Mitä tällaisesta harjoituksesta voi pahimmillaan seurata? | Варіанти — цілі речення й не відповідають на «mihin johtaa»; «se» було неясним. |
| 1 | ihan-hyva | e1 | ne ei oikeestaan anna | ne ei oikeestaan anna informaatiota siitä | Цитата обривалася перед головним словом і нічого не доводила. |
| 1 | ihan-hyva | w1 | цілком добре | непогано | «Ihan hyvä» — стримана оцінка; «цілком добре» звучить як калька й похвала. |
| 1 | ihan-hyva | o2.1 | Mahdollisimman usein | Aina harjoitusten päätteeksi | «Слушної миті» вгадувалося зі здорового глузду; потрібен правдоподібний конкретний варіант. |
| 1 | ihan-hyva | o2.2 | Vasta illalla rauhassa | Jo ennen vaikeaa tehtävää | «Аж увечері» явно хибне; новий варіант правдоподібний, але текст його заперечує (ennakoitais). |
| 1 | ihan-hyva | e3 | mitä olis kannattanu tehdä | jälkiviisastellaan, mitä olis kannattanu tehdä | Без «jälkiviisastellaan» цитата не показує, чого саме треба уникати. |
| 1 | ihan-hyva | gloss | jälkiviisas — мудрий після події | jälkiviisastella — розумувати заднім числом, бути мудрим по шкоді | Початкова форма має бути дієсловом; «мудрий після події» — калька. |
| 1 | miksi-teit-nain | title | Hei, auta mua ymmärtämään | Suorituksen jälkeen | Назва дослівно повторює доказ до запитання 1 і підказує відповідь; крім того, «mua» — розмовна форма. |
| 1 | miksi-teit-nain | q1 | Miten valmentaja voi aloittaa? | Mitä valmentaja voi tehdä aluksi? | Варіанти — інфінітиви (pyytää, näyttää, kertoa), вони відповідають на «mitä voi tehdä», а не на «miten». |
| 1 | lapsi-pelikentalla | o1.1 | Saman ohjeen toistamista monta kertaa | Toistamasta samaa ohjetta monta kertaa | Однакова форма з ключем (välttää tekemästä). |
| 1 | lapsi-pelikentalla | o1.3 | Äänen korottamista lapsen kuullen | Korottamasta ääntään lapsen kuullen | Однакова форма з ключем (välttää tekemästä). |
| 1 | lapsi-pelikentalla | w1 | Молодші школярі зазвичай не розуміють іронії, тобто слів, сказаних не всерйоз. | Молодші школярі зазвичай не розуміють іронії, тобто коли кажуть одне, а мають на увазі інше. | Іронія — не просто «не всерйоз»; пояснення має збігатися з ключем. |
| 1 | lapsi-pelikentalla | q3 | Mitä puhuja ajattelee yksin pelaamisesta? | Mitä puhuja ajattelee siitä, että pelaaja yrittää yksin? | «Yksin pelaaminen» означає гру без товаришів, а «sooloilu» — гру на себе в команді. |
| 1 | lapsi-pelikentalla | w3 | Грати самому іноді доречно, але важливіше бачити інших. | Грати на себе іноді доречно, але важливіше бачити інших. | «Грати самому» — інше значення й чоловічий рід. |
| 1 | lapsi-pelikentalla | gloss | гра наодинці, на себе | гра на себе, без передач | «Гра наодинці» хибно передає «sooloilu» в командній грі. |
| 1 | opettaja-jonka-muistaa | q1 | Millaisena oppilas näkee aikuisen? | Millaisena oppilas näkee opettajansa? | «Aikuisen» незрозуміле без тексту: ідеться саме про вчителя. |
| 1 | opettaja-jonka-muistaa | w3 | Спогади про вчителя — суворого чи теплого — залишаються назавжди. | Спогади про вчителя, надто вимогливого чи сердечного, залишаються назавжди. | «Теплий учитель» — калька, а «vaativa» — вимогливий, не суворий. |
| 1 | loma-on-eri-asia | title | Loma on eri asia | Kaksi selitystä lisää | Назва «Loma on eri asia» дає готову відповідь на запитання 2. |
| 1 | loma-on-eri-asia | q1 | Mikä neljättä ryhmää omasta mielestään estää? | Mikä neljännen ryhmän mielestä estää toimimasta paremmin? | «Omasta mielestään» не може відсилати до додатка, а при «estää» не сказано, що саме неможливо. |
| 1 | loma-on-eri-asia | w1 | Кажуть: я не досить багатий, немає ні часу, ні вибору. | Кажуть, що бракує грошей, часу й вибору. | «Багатий» указувало на чоловічий рід. |
| 1 | loma-on-eri-asia | q2 | Mitä viides ryhmä ajattelee? | Mitä jälkimmäinen ryhmä ajattelee? | У записі немає «п'ятої групи», сказано лише «jotkut». |
| 1 | loma-on-eri-asia | q3 | Millä he perustelevat tämän? | Miten he perustelevat tämän? | Варіанти — цілі речення, вони відповідають на «miten», а не на «millä». |
| 1 | loma-on-eri-asia | gloss | екологічніше, ощадливіше | екологічніше, відповідальніше | «Ощадливіше» — про гроші, а «kestävästi» — про сталість. |
| 1 | hullu-idea | o1.3 | Lentokoneella tulevat | Koneella perille tulevat | «Lentokoneella» має той самий корінь, що й «lentäen» у тексті; ключ можна було впізнати за звучанням. |
| 1 | hullu-idea | o3.2 | Puhtaan mielen | Levollisen mielen | «Puhdas mieli» — не усталений вислів у значенні «спокійне сумління». |
| 1 | hullu-idea | speak_fi | Lähtisitkö lomalle, jonne ei saa lentää? | Lähtisitkö lomalle paikkaan, jonne ei saa lentää? | «Jonne» має стосуватися місця, а не слова «loma». |
| 1 | hullu-idea | speak_uk | Чи поїхав(ла) б ти у відпустку, куди не можна летіти? Розкажи, як добирався(лася) б і що в цьому добре й погано. | Чи поїдеш ти у відпустку туди, куди не можна летіти? Розкажи, чим добиратимешся і що в цьому доброго й поганого. | «Поїхав(ла) б» граматично хибне для чоловічого роду (треба «поїхав би»); нейтральна форма без роду. |
| 1 | kaksi-yhden-hinnalla | q2 | Miten asiakas ajattelee, kun hylly on täynnä? | Mitä asiakas ajattelee, kun hylly on täynnä? | Варіанти передають зміст думки, тож потрібне «mitä», а не «miten». |
| 1 | kaksi-yhden-hinnalla | o3.2 | Pelko menettää tilaisuus | Pelko myöhästymisestä | «Pelko menettää tilaisuus» — незграбне керування: «pelko» вимагає елатива. |
| 1 | tunne-ja-jarki | o2.1 | Vertailu | Vertaileminen | Однакова форма з «maksaminen» і «kysyminen». |
| 1 | tunne-ja-jarki | w3 | Наприкінці знову озивається почуття: чи я точно певен? | Наприкінці знову озивається почуття: чи це точно правильний вибір? | «Певен» указувало на чоловічий рід. |
| 2 | mainonnan-alku | o2.1 | Monet muuttivat maaseudulta. | Monet jättivät kotikylänsä. | Ключ повторював корінь слова з тексту (maalta — maaseudulta). |
| 2 | mainonnan-alku | o3.2 | Heillä oli enemmän varaa ostaa. | Heillä oli enemmän rahaa. | Ключ повторював дієслово з тексту (ostamaan) і був найдовший. |
| 2 | mainonnan-alku | gloss | навіть реклама через відомих людей | і реклама через інфлюенсерів (теж не новина) | -kaan у запереченні означає «теж не», а не «навіть». |
| 2 | mainonnan-alku | gloss | kaupungistua — урбанізуватися | kaupungistuminen — урбанізація | У тексті іменник, тож початкова форма — kaupungistuminen, а не дієслово. |
| 2 | kolme-ohjetta | o1.2 | Odottaa, että asia unohtuu | Selvittää syyt ja syylliset | Старий варіант відкидався здоровим глуздом; новий правдоподібний, але в тексті його немає. |
| 2 | kolme-ohjetta | o1.3 | Poistaa kaikki kommentit | Kysyä neuvoa juristilta | Старий варіант відкидався здоровим глуздом; новий правдоподібний, але в тексті його немає. |
| 2 | kolme-ohjetta | o2.1 | Lyhyt ja leikkisä | Muodollinen ja kirjallinen | Жартівливе вибачення відпадає без слухання; новий варіант правдоподібний. |
| 2 | kolme-ohjetta | o2.2 | Suora ja ilman ehtoja | Selvä ja suora | Ключ повторював корінь із тексту (ehdollisteta — ehtoja) і мав іншу граматичну форму, ніж решта. |
| 2 | kolme-ohjetta | w3 | Наприкінці роблять висновки й далі пильнують більше. | Наприкінці роблять висновки й надалі намагаються бути уважнішими. | «Пильнують більше» неприродне і не передає olemaan tarkempia. |
| 2 | itameri-on-herkka | o1.1 | Liika ravinteiden määrä | Liian suuri ravinnemäärä | Liika ravinteiden määrä — неприродний порядок слів. |
| 2 | itameri-on-herkka | o2.1 | Se on kaukana etelästä. | Sen pohjassa on öljyä. | «Далеко від півдня» звучить дивно і відпадає одразу; новий варіант спирається на слово з тексту (öljykuljetukset), але хибний. |
| 2 | viimeinen-pisara | o2.3 | Entinen ei enää palaa. | Oksa jää paljaaksi. | Старий ключ нечіткий і частково суперечить тексту: гілка саме повертається на місце. |
| 2 | viimeinen-pisara | gloss | падає, скрапує | падає | Мова про сніжинку, вона не скрапує. |
| 2 | puun-poltto | q1 | Mistä kaupungin huono ilma tulee? | Mistä kaupungin ilmaan tulee saasteita? | Huono ilma tulee jostakin — неприродне сполучення. |
| 2 | puun-poltto | w1 | Причина — щільний рух і забудова. Заводів мовець не згадує. | Причина — щільний рух і забудова. Про заводи тут не йдеться. | Без натяку на стать того, хто говорить. |
| 2 | hankala-teksti | o1.2 | Tärkein tulee vasta myöhemmin. | Tärkein sanotaan lopuksi. | Ключ повторював vasta з цитати-доказу і був найдовший. |
| 2 | hankala-teksti | q2 | Kenen kannalta tekstejä kirjoitetaan väärin? | Kenen kannalta huono teksti on usein kirjoitettu? | Старе запитання двозначне: «для кого пишуть неправильно?» |
| 2 | hankala-teksti | w2 | Текст пишуть з погляду організації, і читачеві це не потрібне. | Текст пишуть з погляду організації, а для читача це не суттєво. | «Це не потрібне» незграбне й неясне; yhtään oleellinen — «не суттєво». |
| 2 | hankala-teksti | o3.1 | Jotakin olennaista puuttuu. | Se jättää kysymyksiä auki. | Olennainen майже повторює oleellinen із тексту; нова форма така сама, як в інших варіантах. |
| 2 | yksi-asia-kerrallaan | title | Yksi asia kerrallaan | Ohjeita kirjoittajalle | Заголовок прямо підказував відповідь на перше запитання. |
| 2 | yksi-asia-kerrallaan | e1 | vaan yks asia | sit ku se on sanottu, siirrytään seuraavaan kappaleeseen | Запитують, коли починати новий абзац: саме ця фраза це доводить. |
| 2 | yksi-asia-kerrallaan | gloss | ystävällinen — приязний | lukijaystävällinen — зручний для читача | Початкова форма слова — lukijaystävällinen. |
| 2 | vaikeat-sanat | scene | Розповідь про просту фінську. Тут — що у фінській важко навіть тим, хто добре її знає. | Розповідь про просту фінську. Тут — які фінські слова важкі для читача. | У тексті немає нічого про тих, хто добре знає мову; ідеться про читача. |
| 2 | vaikeat-sanat | o1.1 | Monesta sanasta yhdistetty | Useasta osasta koottu | Ключ мав спільний корінь із заголовком (sanat) і з yhdyssanat у тексті. |
| 2 | vaikeat-sanat | w1 | Важкі довгі складені слова: у приклад наведено слово про пенсію через непрацездатність. | Важкими бувають довгі складені слова. Приклад — слово, що означає пенсію через непрацездатність. | «У приклад наведено» — неправильне сполучення. |
| 2 | vaikeat-sanat | q2 | Mitä kynällä ja jäätelöllä näytetään? | Mitä esimerkit kynästä ja jäätelöstä osoittavat? | Старе запитання читалося буквально: «що показують ручкою і морозивом». |
| 2 | vaikeat-sanat | o2.1 | Miten sanoja taivutetaan | Miten verbejä taivutetaan eri aikamuodoissa | Без цього новий ключ був би найдовший; варіант теж про дієслова, тож правдоподібніший, але хибний. |
| 2 | vaikeat-sanat | o2.3 | Miten sama verbi vaihtaa merkitystä | Miten samaa verbiä käytetään monin tavoin | Ключ повторював корінь із тексту (monimerkitykselliset), а verbi vaihtaa merkitystä звучить неточно. |
| 2 | vaikeat-sanat | o3.2 | Osaa niistä näkee harvoin. | Osa niistä on epätavallisia. | Ключ повторював корінь із тексту (harvinaisemmat — harvoin). |
| 2 | vaikeat-sanat | o3.3 | Ne ovat uusia. | Ne muistuttavat toisiaan. | Нові форми відпадають одразу; новий варіант правдоподібний, але його в тексті немає. |
| 2 | vaikeat-sanat | gloss | крововилив у мозок; тут також відплив мізків | «відплив мізків»: виїзд освічених людей за кордон | Крововилив у мозок — aivoverenvuoto; aivovuoto тут образне слово. |
| 2 | vartijan-kunto | o1.1 | Tehtävät vaihtelevat paljon. | Se on hyvin monipuolista. | Ключ повторював слово tehtäviä з тексту. |
| 2 | vartijan-kunto | o1.2 | Työ on enimmäkseen istumista. | Se on enimmäkseen istumista. | Однакова форма всіх варіантів. |
| 2 | vartijan-kunto | o1.3 | Kesällä on hiljaisempaa. | Se on kesällä hiljaisempaa. | Однакова форма всіх варіантів. |
| 2 | vartijan-kunto | w1 | Завдання найрізноманітніші, від краю до краю. | Завдання бувають найрізноманітніші. | «Від краю до краю» — дослівний переклад ідіоми, українською так не кажуть. |
| 2 | vartijan-kunto | e2 | Yötyöläisenä se jaksaminen | Yötyöläisenä se jaksaminen on välillä ihan äärirajoilla | Обірвана цитата не доводить, що це важко. |
| 2 | vartijan-kunto | o3.2 | Toisesta on pidettävä huolta. | Toista ei saa jättää pulaan. | Ключ дослівно повторював текст (pitää … huolta). |
| 2 | kerro-mita-teet | o1.3 | Outo ja äkillinen auttaja | Tuntemattoman toiminta | Äkillinen auttaja — неприродне сполучення; в тексті лякає те, що робить чужа людина. |
| 2 | kerro-mita-teet | w1 | Людина може запанікувати: що робить цей чужий? | Людина може запанікувати: що це робить чужа людина? | «Цей чужий» звучить неприродно і вказує на стать. |
| 2 | kerro-mita-teet | o3.1 | Hänkään ei ala panikoida. | Hänkin säilyttää malttinsa. | Ключ повторював дієслово з тексту (panikoi). |
| 2 | alkaa-kuvatko | title | Älkää kuvatko! | Uteliaat sivulliset | Заголовок підказував відповідь на перше запитання і мав спільний корінь із ключем (kuva). |
| 2 | alkaa-kuvatko | o1.2 | He voivat ottaa kuvia. | He voivat videoida kaiken. | Ключ повторював корінь із тексту (kuvatko). |
| 2 | alkaa-kuvatko | o2.1 | Asettumalla muiden tielle | Toimimalla näköesteenä | Muiden tielle двозначне (на дорогу, на заваді); ідеться про те, щоб затулити людину. |
| 2 | alkaa-kuvatko | speak_fi | Joku kuvaa sinua tai ystävääsi ilman lupaa. Sano hänelle, että hän lopettaa, ja kerro miksi. | Joku kuvaa sinua tai ystävääsi ilman lupaa. Pyydä häntä lopettamaan ja kerro, miksi. | Sano, että hän lopettaa означає «скажи, що він припинить», а не прохання. |
| 2 | kuka-tarvitsee-selkokielta | q1 | Mitä uusista kielenoppijoista sanotaan? | Mitä kielenoppijoiden selkokielen käytöstä sanotaan? | Разом із новими варіантами запитання питає саме про те, що сказано в тексті. |
| 2 | kuka-tarvitsee-selkokielta | o1.1 | Heille riittää usein englanti. | Se hidastaa heidän oppimistaan. | Однакова форма з новим ключем; варіант правдоподібний, але в тексті його немає. |
| 2 | kuka-tarvitsee-selkokielta | o1.2 | Heidän tilanteensa muuttuu. | Se voi jäädä myöhemmin pois. | Старий ключ надто розпливчастий: незрозуміло, що саме змінюється. |
| 2 | kuka-tarvitsee-selkokielta | o1.3 | He lukevat enemmän kuin muut. | Se kannattaa aloittaa ajoissa. | Однакова форма з новим ключем; варіант правдоподібний, але в тексті його немає. |
| 2 | kuka-tarvitsee-selkokielta | w2 | Ідеться про дуже велике число — до 750 000 людей. | Ідеться про дуже велике число — аж 750 000 людей. | Jopa тут означає «аж», а не «до». |
| 2 | musiikki-ja-valot | scene | Відеоурок про те, як люди купують. Тут — чому в магазині приємно, а в їдальні поспішаєш. | Відеоурок про те, як люди купують. Тут — навіщо в магазинах музика й особливе світло. | Сцена видавала відповідь на друге запитання. |
| 2 | musiikki-ja-valot | o1.1 | Jotta asiakas ostaisi lisää | Jotta myynti kasvaisi | Ключ повторював слова з тексту (asiakas, ostoksia). |
| 2 | musiikki-ja-valot | o1.2 | Jotta työntekijät viihtyisivät | Jotta asiakas tulisi uudestaan | Старий варіант відпадав без слухання; новий правдоподібний, але в тексті його немає. |
| 2 | musiikki-ja-valot | o1.3 | Jotta hinnat unohtuisivat | Jotta kauppa erottuisi muista | Старий варіант відпадав без слухання; новий правдоподібний, але в тексті його немає. |
| 2 | musiikki-ja-valot | q2 | Missä halutaan päinvastaista? | Missä asiakkaan ei toivota jäävän pitkäksi aikaa? | «Протилежне» без контексту незрозуміле: протилежне чому? |
| 2 | musiikki-ja-valot | o2.1 | Isossa ruokakaupassa illalla | Rautatieaseman kioskeissa | З уточненим запитанням потрібні правдоподібні варіанти. |
| 2 | musiikki-ja-valot | o2.2 | Nopeassa ruokapaikassa | Keskipäivän ruokapaikoissa | Ключ повторював корінь із тексту (nopeasti); у тексті йдеться саме про обід. |
| 2 | musiikki-ja-valot | o2.3 | Kalliissa vaatekaupassa | Kalliissa vaatekaupoissa | Однакова форма всіх варіантів (множина). |
| 2 | musiikki-ja-valot | w2 | В обідніх ресторанах навмисно не прагнуть, щоб люди засиджувалися. | У ресторанах, де подають обіди, навмисно не хочуть, щоб люди засиджувалися. | «Обідні ресторани» — калька з lounasravintola. |
| 2 | musiikki-ja-valot | q3 | Mikä on siellä syynä? | Mikä siihen on syynä? | Неприродне запитання. |
| 2 | musiikki-ja-valot | o3.2 | Vuokra maksetaan tunneilta. | Keittiö suljetaan aikaisin. | Погодинна оренда неправдоподібна й відпадає одразу. |
| 2 | hyllyn-paadyt | q1 | Miksi puhuja kehuu hyllyn päitä? | Miksi puhuja kehuu hyllyjen päitä? | У тексті й заголовку множина — hyllyjen. |
| 2 | hyllyn-paadyt | o1.1 | Ne on helppo pitää siistinä. | Ne on helppo pitää siisteinä. | Після ne потрібна множина: siisteinä. |
| 2 | hyllyn-paadyt | o1.2 | Moni kävelee niiden vieressä. | Ne osuvat monen reitille. | Kävelee vieressä означає «йде поруч із кимось», а не «проходить повз». |
| 2 | hyllyn-paadyt | q3 | Mikä tekee keskellä olevasta pöydästä tehokkaan? | Mikä tekee käytävällä olevasta pöydästä tehokkaan? | Незрозуміло, посеред чого стоїть стіл. |
| 2 | ennen-tyovuoroa | w1 | Передусім охоронець дивиться, чи добре виспався і чи поїв. | Передусім — власна бадьорість: добрий сон і добра їжа перед зміною. | Форми чоловічого роду вказували на стать того, хто говорить. |
| 2 | ennen-tyovuoroa | o2.2 | Unohtaa ne vuoron ajaksi | Sulkee ne mielestään | Ключ мав спільний корінь із заголовком і текстом (vuoro). |
| 2 | ennen-tyovuoroa | w2 | Домашні справи він лишає вдома й думає лише про роботу. | Домашні справи лишаються вдома, а думки — лише про роботу. | «Він» указувало на стать того, хто говорить. |
| 2 | ennen-tyovuoroa | o3.1 | Se pestään puhtaaksi. | Se pestään sisältä ja ulkoa. | Ключ був помітно довший за інші варіанти. |
| 2 | ennen-tyovuoroa | gloss | зі світловідбивних жилетів | (починаючи) зі світловідбивних жилетів | Без lähtien «зі жилетів» незрозуміле: heijastinliiveistä lähtien. |
| 2 | ennen-tyovuoroa | speak_uk | Що ти робиш перед робочим днем чи важливим іспитом, щоб усе пройшло добре? | Що ти робиш перед робочим днем чи важливим іспитом, щоб усе минуло добре? | «Пройшло добре» — калька з російської. |
| 2 | kun-tilanne-jaa-mieleen | o1.1 | Jutella jollekulle tutulle | Jutella jonkun tutun kanssa | Літературною мовою звичайно jutella jonkun kanssa. |
| 2 | kun-tilanne-jaa-mieleen | o2.2 | Hetken päästä, kun kaikki on ohi | Samana päivänä myöhemmin | Hetken päästä — «за мить», а в тексті за кілька годин; ключ був і помітно найдовший. |
| 2 | kun-tilanne-jaa-mieleen | o3.3 | Kun ajatukset eivät lopu | Kun muisto palaa jatkuvasti | «Думки не закінчуються» звучить неприродно й неясно; ідеться про спогад, що не відпускає. |
| 2 | huonot-arvostelut | o3.2 | Siitä voi olla jopa hyötyä. | Ota asia rauhallisesti. | Ключ мав іншу граматичну форму, ніж два наказові варіанти. |
| 2 | huonot-arvostelut | e3 | se vakuuttaa paremmin | älä säikähdä | Доказ до нового ключа. |
| 2 | en-muista-ulkoa | o1.1 | Asia kannattaa lukea esitteestä. | Se lukee esitteessä. | Варіанти мають бути репліками продавця однакової форми й довжини. |
| 2 | en-muista-ulkoa | o1.2 | Hän selvittää sen vielä. | Selvitän sen vielä. | Запитують, що може сказати продавець, тож потрібна його пряма репліка, а не «він». |
| 2 | en-muista-ulkoa | o1.3 | Se ei ole tärkeää nyt. | Se ei ole nyt tärkeää. | Природний порядок слів. |
| 2 | en-muista-ulkoa | q2 | Mitä apua hän voi tarjota? | Miten hän voi auttaa asiakasta eteenpäin? | Запитання узгоджено з новою формою варіантів. |
| 2 | en-muista-ulkoa | o2.1 | Neuvoa kääntymään työkaverin puoleen | Ohjaamalla kollegan luo | Ключ був помітно найдовший, а neuvoa двозначне (порада чи радити). |
| 2 | en-muista-ulkoa | o2.2 | Antaa pienen alennuksen hinnasta | Antamalla pienen alennuksen | Однакова форма всіх варіантів. |
| 2 | en-muista-ulkoa | o2.3 | Lähettää kirjallisen vastauksen | Lähettämällä sähköpostia | Однакова форма всіх варіантів. |
| 2 | en-muista-ulkoa | o3.3 | Oman rajansa myöntäminen | Omien rajojen myöntäminen | Усталене сполучення — у множині: omat rajat. |
| 2 | en-muista-ulkoa | gloss | пам'ятаю напам'ять | знаю напам'ять | Українською кажуть «знати напам'ять», а не «пам'ятати напам'ять». |
| 2 | en-muista-ulkoa | gloss | пам'ятати напам'ять | знати напам'ять | Українською кажуть «знати напам'ять», а не «пам'ятати напам'ять». |
| 2 | ytm-yrittaja-majatalo | title_uk | гостьовий дім і навчання в будь-якому віці | гостьовий будинок і навчання в будь-якому віці | «Гостьовий дім» — калька з російської. |
| 2 | ytm-yrittaja-majatalo | independent_prompt_fi | Kuuntele, mitä majatalon pitäjä kertoo. Kirjoita, millainen paikka on ja mitä uutta hän on opetellut. Mainitse vain kuulemasi asiat. | Kuuntele, mitä majatalosta ja sen pitäjästä kerrotaan. Kirjoita, millainen paikka on ja mitä uutta hän on opetellut. Mainitse vain kuulemasi asiat. Jos jotakin ei kerrota, kirjoita ”ei kerrota”. | Завдання має лишатися виконуваним, якщо у відео про щось не сказано. Невідомо, хто саме говорить у відео. |
| 2 | ytm-yrittaja-majatalo | reflection_uk | Подивися відео ще раз і перевір, чи правильно ти зрозумів(ла), чого людина навчилася. Випиши одне речення в минулому часі та розкажи за його зразком про себе. | Подивися відео ще раз і перевір, чи правильно ти зрозумів(ла) розповідь. Випиши одне речення в минулому часі та розкажи за його зразком про себе. | Невідомо, чи у відео названо, чого саме людина навчилася. |
| 2 | ytm-uusi-elama-tavaroille | independent_prompt_fi | Kuuntele video kerran. Mistä materiaalista tuotteet tehdään ja mitä yhteisöllisyys tässä tarkoittaa? Kirjoita kaksi tai kolme lausetta. Mainitse vain kuulemasi asiat. | Kuuntele video kerran. Mistä materiaalista tuotteet tehdään, ja mitä yhteisöllisyys tässä tarkoittaa? Kirjoita kaksi tai kolme lausetta. Mainitse vain kuulemasi asiat. Jos jotakin ei kerrota, kirjoita ”ei kerrota”. | Завдання має лишатися виконуваним, якщо у відео про щось не сказано. Між двома головними реченнями потрібна кома. |
| 2 | ytm-uusi-elama-tavaroille | reflection_uk | Подивися відео ще раз і знайди місце, де йдеться про матеріали. Випиши слова на -sta або -stä («з чого») і склади з двома з них власні речення. | Подивися відео ще раз і послухай, чи йдеться про матеріали. Випиши почуті слова на -sta або -stä, що означають «з чого», і склади два власні речення про те, що з чого зроблено. | Невідомо, чи таке місце у відео є; -sta буває і в інших значеннях. |
| 2 | ytm-alanvaihtaja | independent_prompt_fi | Kuuntele haastattelu kerran. Miksi aikuisopiskelija vaihtoi alaa, ja millaista opiskelu hänen mielestään on? Kirjoita kaksi tai kolme lausetta. Mainitse vain kuulemasi asiat. | Kuuntele haastattelu kerran. Miksi aikuisopiskelija vaihtoi alaa, ja millaista opiskelu hänen mielestään on? Kirjoita kaksi tai kolme lausetta. Mainitse vain kuulemasi asiat. Jos jotakin ei kerrota, kirjoita ”ei kerrota”. | Завдання має лишатися виконуваним, якщо у відео про щось не сказано. |
| 2 | ytm-alanvaihtaja | reflection_uk | Подивися відео ще раз. Випиши питання, які ставлять людині, — не менше двох. Відповідай на них уголос про себе. | Подивися відео ще раз. Запиши два запитання, на які відповідає людина: почуті або сформульовані тобою. Дай на них відповідь уголос, розповідаючи про себе. | Невідомо, чи запитання у відео звучать уголос. |
| 2 | ytm-alanvaihtaja | transfer_prompt_fi | Olet koulutuksen haastattelussa. Kerro noin minuutin ajan, mitä olet tehnyt aiemmin, miksi haluat uudelle alalle ja mikä opiskelussa mietityttää sinua. | Olet koulutuksen valintahaastattelussa. Kerro noin minuutin ajan, mitä olet tehnyt aiemmin, miksi haluat uudelle alalle ja mikä opiskelussa mietityttää sinua. | Співбесіда при вступі на навчання — valintahaastattelu. |
| 2 | ytm-puhelin-tyopaikalla | independent_prompt_fi | Katso video kerran. Mikä puhelutilanteissa on vaikeaa, ja mikä voi auttaa? Kirjoita yksi ongelma ja yksi ratkaisu. Mainitse vain kuulemasi tai näkemäsi asiat. | Katso video kerran. Mikä puhelutilanteissa on vaikeaa, ja mikä voi auttaa? Kirjoita yksi ongelma ja yksi ratkaisu. Mainitse vain kuulemasi tai näkemäsi asiat. Jos jotakin ei kerrota, kirjoita ”ei kerrota”. | Завдання має лишатися виконуваним, якщо у відео про щось не сказано. |
| 2 | ytm-puhelin-tyopaikalla | reflection_uk | Подивися відео ще раз і випиши одну фразу, яка допомагає в телефонній розмові, наприклад попросити повторити. Скажи її вголос тричі: повільно, звичайно й дуже ввічливо. | Подивися відео ще раз і випиши одну фразу, яка допомагає в телефонній розмові, наприклад прохання повторити. Якщо такої фрази немає, придумай її. Скажи її вголос тричі: повільно, у звичайному темпі й дуже ввічливо. | Невідомо, чи така фраза у відео є; «звичайно» двозначне; «фразу, наприклад попросити» неузгоджене. |
| 2 | ytm-yhteiso-ja-kieli | independent_prompt_fi | Katso video kerran. Miten työkaverit voivat auttaa kielen oppimisessa? Kirjoita kaksi keinoa. Mainitse vain kuulemasi tai näkemäsi asiat. | Katso video kerran. Miten työkaverit voivat auttaa kielen oppimisessa? Kirjoita yksi tai kaksi keinoa. Mainitse vain kuulemasi tai näkemäsi asiat. | Завдання має лишатися виконуваним, якщо у відео про щось не сказано. |
| 2 | ytm-yhteiso-ja-kieli | reflection_uk | Подивися відео ще раз і перевір, чи обидва способи справді звучать. Обери той, який допоміг би тобі, і поясни чому одним реченням із koska. | Подивися відео ще раз і перевір, чи справді там ідеться про те, що ти записав(ла). Обери спосіб, який допоміг би тобі, і поясни свій вибір одним реченням із koska. | Способи не «звучать»; їх може бути один; «поясни чому одним реченням» незграбне. |
| 2 | ytm-helsinki-tyopaikkana | independent_prompt_fi | Kuuntele video kerran. Millaisia töitä kaupungilla on, ja millä syillä sinne kannattaa hakea? Kirjoita kaksi työtä tai syytä. Mainitse vain kuulemasi asiat. | Kuuntele video kerran. Millaisia töitä kaupungilla on, ja miksi sinne kannattaa hakea? Kirjoita kaksi työtä tai syytä. Mainitse vain kuulemasi asiat. | Millä syillä kannattaa — неприродно. |
| 2 | ytm-metsan-antimet | independent_prompt_fi | Kuuntele video kerran. Mitä muuta metsästä saa kuin puuta, ja mihin sitä käytetään? Kirjoita kaksi tuotetta ja niiden käyttö. Mainitse vain kuulemasi asiat. | Kuuntele video kerran. Mitä muuta metsästä saa kuin puuta, ja mihin sitä käytetään? Kirjoita kaksi tuotetta ja niiden käyttö. Mainitse vain kuulemasi asiat. Jos jotakin ei kerrota, kirjoita ”ei kerrota”. | Завдання має лишатися виконуваним, якщо у відео про щось не сказано. |
| 2 | ytm-lehmat-laitumella | independent_prompt_fi | Kuuntele video tai ainakin sen alku. Miksi lehmät viedään laitumelle? Kirjoita kaksi syytä. Mainitse vain kuulemasi syyt. | Kuuntele video tai ainakin sen alku. Miksi lehmät viedään laitumelle? Kirjoita yksi tai kaksi syytä. Mainitse vain kuulemasi syyt. | Завдання має лишатися виконуваним, якщо у відео про щось не сказано. |
| 2 | ytm-lehmat-laitumella | reflection_uk | Послухай те саме місце ще раз і перевір, чи обидві причини названо. Випиши одне речення, де порівнюють минуле й теперішнє, і склади за його зразком власне. | Послухай те саме місце ще раз і перевір, чи правильно ти записав(ла) причини. Випиши одне речення про минуле або теперішнє і склади за його зразком власне. | Невідомо, чи у відео порівнюють минуле з теперішнім і чи причин дві. |
| 2 | ytm-ateriarytmi | independent_prompt_fi | Kuuntele video kerran. Mitä säännöllisestä syömisestä sanotaan? Kirjoita kaksi asiaa. Mainitse vain kuulemasi asiat. | Kuuntele video kerran. Mitä ateriarytmistä sanotaan? Kirjoita kaksi asiaa. Mainitse vain kuulemasi asiat. | Назва відео каже лише про ритм харчування; «регулярне» — уже здогад. |
| 2 | ytm-ateriarytmi | reflection_uk | Подивися відео ще раз і перевір, чи правильно ти записав(ла) поради. Випиши назви прийомів їжі, які почуєш, і скажи, о котрій вони бувають у тебе. | Подивися відео ще раз і перевір, чи правильно ти все записав(ла). Випиши почуті слова про сніданок, обід, вечерю чи перекус і скажи, о котрій ти зазвичай їси. | Невідомо, чи у відео є поради; «прийом їжі» — калька з російської. |
| 2 | ytm-nosta-viisaasti | reflection_uk | Подивися відео ще раз і звір свої дві поради. Скажи їх двома способами: одній людині (sinä) і групі (te). | Подивися відео ще раз і звір свої дві поради. Скажи кожну двічі: одній людині (sinä) і групі (te). | Різні не способи, а адресат. |
| 3 | julisteet-seinalla | o2.3 | Hänen harjoituksensa aihe | Hänen oma tavoitteensa | Ключ повторював корінь слова з тексту (harjottelee — harjoituksensa). |
| 3 | nelivuotias-lyo | q2 | Mistä vanhempien kanssa aletaan puhua? | Mitä vanhempien kanssa aletaan pohtia? | Варіанти — непрямі запитання; після puhua mistä їм бракує siitä, а pohtia сполучається з ними правильно. |
| 3 | nelivuotias-lyo | q3 | Mitä uusi tapa muuttaa vanhemmissa? | Miten uusi tapa vaikuttaa vanhempiin? | Muuttaa vanhemmissa — неприродне сполучення. |
| 3 | miksi-minun-pitaa | w3 | Він сказав би, що теж цього вчився і це стало йому в пригоді. | Ця дитина сказала б, що теж цього вчилася і це стало їй у пригоді. | «Він» указувало на стать, хоча це може бути й дівчинка. |
| 3 | mehua-lasista | o2.1 | Uuden lelun ryhmästä | Uuden lelun mukaansa | Uuden lelun ryhmästä звучить неприродно. |
| 3 | mehua-lasista | o3.3 | Juhlassa on sitäkin mukana. | Siitäkin on vähän kyse. | Ключ повторював помітне слово тексту (juhlat, juhlistaa). |
| 3 | mehua-lasista | w3 | Спершу звучить, що свято не означає нагороди, а потім – що певною мірою це все-таки вона. | Спершу сказано, що свято — це не нагорода, а потім — що певною мірою таки нагорода. | «Все-таки вона» незграбне й неясне. |
| 3 | apua-unohtamiseen | q2 | Millä unohtanutta voi auttaa? | Millä puhujan mukaan unohtanutta voi auttaa? | Без цього картинка теж могла б бути правильною відповіддю: запитують про те, що названо в тексті. |
| 3 | apua-unohtamiseen | w2 | Нагадати можна знаком руки або таємним словом. | Нагадати можна знаком рукою або умовним словом. | Käsimerkki — знак рукою, а не «знак руки»; salasana тут — умовне слово. |
| 3 | ihan-hyva | o1.2 | Ne koskevat vain tulosta. | Ne annetaan liian harvoin. | Старий варіант можна вважати правильним: «ihan hyvä» і «meni pieleen» справді оцінюють лише результат. |
| 3 | ihan-hyva | e1 | ne ei oikeestaan anna | ne ei oikeestaan anna informaatiota siitä | Обірвана цитата не доводила ключа. |
| 3 | lapsi-pelikentalla | o2.2 | Niistä murehditaan porukalla. | Niitä murehditaan porukalla. | Murehtia звичайно керує партитивом. |
| 3 | hullu-idea | o1.3 | Lentokoneella tulevat | Ilmateitse tulevat | Ключ повторював корінь слова з тексту (lentäen). |
| 3 | kaksi-yhden-hinnalla | q2 | Miten asiakas ajattelee, kun hylly on täynnä? | Mitä asiakas ajattelee, kun hylly on täynnä? | Варіанти — це думки покупця, тож потрібне mitä, а не miten. |
| 3 | mina-vain-katselen | q2 | Miten asiakas vastaa usein myyjälle? | Miten asiakas usein vastaa myyjälle? | Vastaa usein можна прочитати як «часто відповідає»; тут «зазвичай відповідає». |
| 3 | tunne-ja-jarki | e1 | järki lähtee miettimään | järki lähtee miettimään, että mitä minä tarvitsen | Коротка цитата не доводила, що йдеться про потреби. |
| 3 | mainonnan-alku | o3.2 | Laitteita kotitöihin | Laitteita arjen avuksi | Ключ повторював корінь слова з тексту (kodinkoneita — kotitöihin). |
| 3 | kolme-ohjetta | q1 | Mitä myöntämisen jälkeen pitää välttää? | Mitä virheen myöntämisen jälkeen pitää välttää? | Myöntäminen без додатка незрозуміле: визнання чого? |
| 3 | kolme-ohjetta | w1 | Помилку визнають чесно, а далі – жодних виправдань. | Помилку визнають чесно, а далі — жодних виправдань. | Тире, як в інших поясненнях. |
| 3 | kolme-ohjetta | o2.2 | Ehdot ja jos-sanat | Varaukset ja jos-sanat | Ключ повторював корінь слова з тексту (ehdollisteta — ehdot). |
| 3 | itameri-on-herkka | o3.2 | Reilut viisikymmentä metriä | Vajaat kuusikymmentä metriä | Ключ повторював числівник із тексту (viisikymmentäviisi). |
| 3 | itameri-on-herkka | e3 | Sen keskisyvyys on vain | Sen keskisyvyys on vain viisikymmentäviisi metriä | Без числа цитата нічого не доводила. |
| 3 | itameri-on-herkka | w3 | Середня глибина – лише п'ятдесят п'ять метрів. | Середня глибина — лише п'ятдесят п'ять метрів. | Тире, як в інших поясненнях. |
| 3 | puun-poltto | o3.1 | Kun kadut pölyävät | Pölyisinä kevätpäivinä | Однакова граматична форма варіантів. |
| 3 | hankala-teksti | o2.1 | Siitä, kuka maksaa | Maksajien esittelystä | Ключ виділявся формою: підрядне речення серед іменників. |
| 3 | hankala-teksti | o2.3 | Työntekijöiden esittelystä | Työntekijöiden kuvista | Щоб слово esittely не повторювалося у двох варіантах. |
| 3 | hankala-teksti | e2 | hirveet pätkät jostain rahotuksesta | hirveet pätkät jostain rahotuksesta, ja mikä on hankkeen rahottaja | Доказ має містити й того, хто дає гроші. |
| 3 | yksi-asia-kerrallaan | e1 | vaan yks asia | sit ku se on sanottu, siirrytään seuraavaan kappaleeseen | Запитують, коли починати новий абзац; «vaan yks asia» цього не доводить. |
| 3 | yksi-asia-kerrallaan | w1 | В одному абзаці одна думка; її сказано – починають новий абзац. | В одному абзаці — одна думка. Коли її сказано, починають новий абзац. | Старе речення рубане й незграбне. |
| 3 | yksi-asia-kerrallaan | o3.1 | Niiden pitää vastata tekstiä. | Niiden pitää vastata aihetta. | Ключ повторював слово з доказу (tekstin). |
| 3 | yksi-asia-kerrallaan | o3.3 | Niissä saa olla viisi sanaa. | Niissä saa olla vain viisi sanaa. | Без vain речення означає «може бути п'ять слів» і не звучить як порада. |
| 3 | kuka-tarvitsee-selkokielta | q2 | Kuinka monta tarvitsijaa Suomessa on? | Kuinka paljon selkokielen tarvitsijoita Suomessa on? | «Kuinka monta tarvitsijaa» неприродне й без додатка незрозуміле. |
| 3 | hyllyn-paadyt | w1 | Повз край полиці проходить багато людей. | Повз торці полиць проходить багато людей. | Päädyt — торці (так і в словничку), і тут множина. |
| 3 | hyllyn-paadyt | q3 | Mikä paikka on puhujasta paras? | Missä on puhujan mielestä paras paikka? | Варіанти відповідають на «де?», а не на «яке місце?». |
| 3 | hyllyn-paadyt | o3.1 | Keskellä kulkureittiä | Ruuhkaisimmalla väylällä | Ключ повторював слово з тексту (keskellä). |
| 3 | hyllyn-paadyt | w3 | Найкраще місце – окремий стіл посеред жвавого проходу. | Найкраще місце — окремий стіл посеред жвавого проходу. | Тире, як в інших поясненнях. |
| 3 | ennen-tyovuoroa | o2.2 | Niihin puututaan saman tien. | Niistä huolehditaan saman tien. | Puuttua vammoihin — неприродне сполучення. |
| 3 | ennen-tyovuoroa | q3 | Mitä autossa on puhujan mukaan mukana? | Mitä varusteita puhuja mainitsee autosta? | Mukaan mukana незграбне; у тексті в авто є «все можливе», тож питати треба про те, що названо. |
| 3 | ennen-tyovuoroa | w3 | В авто є все потрібне, серед іншого – світловідбивні жилети. | В авто є все потрібне, серед іншого — світловідбивні жилети. | Тире, як в інших поясненнях. |
| 3 | kun-tilanne-jaa-mieleen | w2 | Напруга може вийти лише за дві-три години. | Реакція може прийти аж за кілька годин. | «Лише за дві-три години» можна прочитати як «дуже швидко», а vasta тут — «аж». |
| 3 | kun-tilanne-jaa-mieleen | q3 | Miltä järkytys voi tuntua? | Miten järkytys voi ilmetä? | Варіанти — речення про прояви, вони не відповідають на miltä tuntuu. |
| 3 | en-muista-ulkoa | o3.3 | Se, joka tietää muka kaiken | Se, joka ei epäröi lainkaan | Ключ повторював слова з доказу (kaikki tiedot — tietää kaiken), а muka його виказувало. |
| 4 | julisteet-seinalla | o2.3 | Kuka lapsen hakee kotiin | Kuka hakee lapsen kotiin | Природний порядок слів у непрямому запитанні. |
| 4 | julisteet-seinalla | o3.3 | Laittamaan vaatteet ripeästi | Vetämään vaatteet ylleen | Laittaa vaatteet без päälle чи ylleen означає «складати одяг», а не «одягатися». |
| 4 | vakavalla-naamalla | q2 | Missä poika pukeutuu? | Missä poika pukeutui? | Розповідь у минулому часі, як і перше запитання. |
| 4 | vakavalla-naamalla | o2.1 | Siinä kysyjän edessä | Keskellä leikkihuonetta | Щоб варіант не був прямою протилежністю нового ключа. |
| 4 | vakavalla-naamalla | o2.2 | Viereisessä tilassa | Eri tilassa kuin kysyjä | У тексті «інша кімната»; що вона сусідня, не сказано. |
| 4 | vakavalla-naamalla | q3 | Mistä poika on keksinyt taitonsa nimen? | Mihin pojan keksimä nimi liittyy? | Звідки хлопчик узяв назву, у тексті не сказано; відомо лише, що вона означає. |
| 4 | vakavalla-naamalla | o3.1 | Eläinten maailmasta | Eläinten juoksuun | Форма відповідає новому запитанню. |
| 4 | vakavalla-naamalla | o3.2 | Tutusta elokuvasta | Urheilukilpailuun | «Швидкість світла» могла бути саме з фільму, тож старий варіант не був хибним напевно. |
| 4 | vakavalla-naamalla | o3.3 | Fysiikan käsitteestä | Fysiikan ilmiöön | Форма відповідає новому запитанню. |
| 4 | nelivuotias-lyo | o3.1 | Että heille soitetaan useammin | Se, että heille soitetaan useammin | Відповідь на mikä — se, että … |
| 4 | nelivuotias-lyo | o3.2 | Että lapselle opetetaan uutta | Se, että lapsi saa tukea muilta | Відповідь на mikä — se, että …; старий ключ повторював корінь із тексту (opetella, oppia). |
| 4 | nelivuotias-lyo | o3.3 | Että lapsi saa lyhyemmän päivän | Se, että lapsi saa lyhyemmän päivän | Відповідь на mikä — se, että … |
| 4 | apua-unohtamiseen | o1.2 | Jonkun rinnalleen | Ihmisen vierelleen | Ключ повторював слово з доказу (jonkun). |
| 4 | apua-unohtamiseen | e1 | Se tarvii jonkun | Se tarvii jonkun, joka antaa käsimerkkiä | Обірвана цитата не показувала, для чого потрібна людина. |
| 4 | apua-unohtamiseen | o2.2 | Harjoittelija itse | Hän, jota asia koskee | Harjoittelija означає «практикант» і повторює корінь із тексту (harjottelet). |
| 4 | loma-on-eri-asia | q1 | Mikä estää neljättä ryhmää sen omasta mielestä? | Mikä neljännen ryhmän mukaan estää toimimasta paremmin? | У старому запитанні бракувало, чому саме щось заважає. |
| 4 | loma-on-eri-asia | w1 | Кажуть, що на таке бракує грошей. Про родину й роботу не йдеться. | Кажуть, що на екологічніший відпочинок бракує грошей. Про родину й роботу не йдеться. | «На таке» незрозуміле без контексту. |
| 4 | kaksi-yhden-hinnalla | q2 | Kuinka paljon tavaraa on toisessa esimerkissä? | Kuinka iso määrä mainitaan vertailun vuoksi? | Незрозуміло, який приклад «другий»; у тексті це порівняння. |
| 4 | viimeinen-pisara | o1.1 | Kova tuuli ja pyry | Kova tuuli ja räntä | Слово pyry потрібне в новому ключі. |
| 4 | viimeinen-pisara | o1.3 | Tyyni lumisade | Rauhallinen pyry | Ключ повторював обидва слова з доказу (lunta sataa — lumisade). |
| 4 | puun-poltto | o1.1 | Korkeat talot teiden varsilla | Satamien ja tehtaiden päästöt | «Високі будинки вздовж доріг» надто близькі до правильної відповіді (рух і забудова). |
| 4 | puun-poltto | o1.2 | Autoilu ja asuminen lähekkäin | Autojen ja kotien päästöt | Ключ повторював корінь із тексту (asutus — asuminen); форма однакова з іншими варіантами. |
| 4 | puun-poltto | o1.3 | Vanhat bussit ja kuorma-autot | Autojen ja tehtaiden päästöt | Автобуси й вантажівки — теж транспорт, тож старий варіант був частково правильним. Новий — найпоширеніший здогад, але заводів у тексті немає. |
| 4 | puun-poltto | w1 | Причина — щільний рух і забудова. Про старі автобуси чи високі будинки не йдеться. | Причина — щільний рух і забудова. Про заводи й порти не йдеться. | Пояснення до нових варіантів. |
| 4 | kerro-mita-teet | o3.3 | Hän pysyy tyynenä. | Hän säilyttää malttinsa. | Ключ повторював дієслово з доказу (pysyt). |
| 4 | kuka-tarvitsee-selkokielta | o2.1 | Noin puoli miljoonaa | Vain neljäsosa miljoonasta | Пів мільйона — теж «значно менше мільйона», тож варіанти перетиналися. |
| 4 | kuka-tarvitsee-selkokielta | o2.2 | Selvästi alle miljoona | Kolme neljäsosaa miljoonasta | Точний переказ числа 750 000, який не перетинається з іншими варіантами. |
| 4 | kuka-tarvitsee-selkokielta | o2.3 | Reilusti yli miljoona | Noin puolitoista miljoonaa | Варіанти однакової форми, що не перетинаються. |
