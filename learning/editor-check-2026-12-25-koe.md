# Мовна редакторська перевірка: повні набори за будовою тренувального тесту (раунд 2026-12-25-koe)

- **Дата:** 25.12.2026.
- **Файли:** `learning/exercises/b1/exam-patterns/full-sets/set-01.json` … `set-10.json`, по вісім одиниць у кожному (разом 80): три нові короткі тексти читання з питаннями; третє письмове завдання (додано тему B); перша розмова (нове п'яте завдання й шоста репліка, час на кожну відповідь); друга розмова (нова, шість реплік); п'ять ситуацій (час на відповідь; тепер їх ще й чути); думка в говорінні (додано тему B).
- **Що це за завдання:** оригінальні, написані для цього застосунку за будовою тренувальних тестів Управління освіти Фінляндії ([дослідження №29](../research/yki/29-what-the-digital-yki-test-looks-like-2026-12.md)). Жодного тексту чи запису з тих тестів або зі справжнього іспиту. Це тренування, а не YKI: складність не зрівняно ні між наборами, ні з іспитом.
- **Хто перевіряв:** два мовні редактори-ШІ (`ai_language_editor`), які цих частин не писали: один набори 01–05, другий 06–10. Людину не залучено (рішення власника 20.12.2026).
- **Програм перевірки правопису не використано.** Записів ніхто не слухав: репліки й ситуації озвучено позначеним синтетичним голосом після вичитки.
- **Разом змін:** 33 у наборах 01–05 і 34 у наборах 06–10 під час вичитки. Після неї внесено ще кілька замін; кожну названо в розділі «Після вичитки» й перевірено в розділах «Другий погляд після правок».

## Як читати цей файл

Редактори працювали з робочими файлами, по два на набір; нижче їхні журнали без змін. `read-NN.json` – три короткі тексти набору NN (оголошення, повідомлення, реклама). `speak-NN.json` – решта: `dialogue1` – продовження першої розмови, `dialogue2` – друга розмова, `situations_answer_seconds` – час на відповідь у ситуаціях, `writing_opinion_b` і `speaking_opinion_b` – тема B письмової й усної думки, `writing_points_fi` і `speaking_opinion_points_fi` – спільні обов'язкові пункти обох тем.

## Після вичитки

- **Повтор теми з навчанням.** Тема B письма в наборі 05 (вегетаріанський день у їдальні) повторювала навчальне завдання з бібліотеки текстів. Інший автор написав нову тему (реклама й безплатні газети лише тим, хто їх просив), редактор наборів 01–05 вичитав її повністю (п'ять правок, див. «Другий погляд після правок»).
- **Збіги слів із навчальними завданнями.** Автоматичне правило знайшло сім карток, які мали кілька спільних слів із навчальними завданнями на зовсім іншу тему. У картках замінено окремі слова (набори 01, 02, 04, 05, 06, 08, 10); ситуація лишилася та сама. Кожну заміну редактори перевірили другим поглядом. Одну пару залишено після перегляду вручну: картка другої розмови набору 08 (повторення перед контрольною) і навчальне завдання для початківців «опиши свій клас на фото» обидві згадують курс фінської, але просять різного.
- **Чотири слова поспіль.** У зразку відповіді другої розмови набору 02 «ovat jo lähteneet ja minulla» замінено на «ovat jo lähteneet, joten minulla»: чотири слова поспіль збігалися з реченням резервного банку відкладених перевірок.
- **Схожі імена.** У новому оголошенні набору 10 Tuula Rantanen стала Eero Hyvönen: ім'я було надто схоже на Tuija Rautanen з набору 09.
- **Назва.** Оголошення набору 01 мало назву, що дослівно повторювала перший рядок тексту, і на екрані стояла двічі. Назву одиниці змінено на «Taloyhtiön tiedote»; текст не змінено. Цю одну заміну зробив укладач, редактор її не бачив.
- **Що лишилося.** У кількох наборах нові частини близькі за сферою до старих (перелік у журналах: «Повтори в межах одного набору»); питання щоразу інше, тож залишено. Спільний пункт «toisin ajattelevien syyt» у наборі 06 пасує до теми A лише для одного з двох поглядів; це властивість теми A, її не змінювали.

## Набори 01–05

- **Файли:** `speak-01.json` … `speak-05.json` і `read-01.json` … `read-05.json` (десять файлів): друга тема до завдань-думок, шостий крок і друга розмова для говоріння, по три короткі тексти для читання.
- **Хто перевіряв:** мовний редактор-ШІ, який цих матеріалів не писав. Людина не перевіряла.
- **Програм перевірки правопису не використано.** Записів ніхто не слухав: нові репліки ще не озвучено.
- **Разом змін:** 33 (speak-01.json – 7, read-01.json – 2, speak-02.json – 8, read-02.json – 3, speak-03.json – 2, read-03.json – 1, speak-04.json – 3, read-04.json – 5, speak-05.json – 1, read-05.json – 1).

### Як перевірено

1. Фінську прочитано речення за реченням: керування, відмінок додатка, чергування приголосних, складні слова, коми, порядок слів, стиль (оголошення, повідомлення, розмова на «ти» чи на «ви»), запис чисел і годин.
2. Кожне питання до текстів розв'язано лише з тексту, без ключа, і тільки потім порівняно з `answer` / `model_answer_fi`. Усі 15 тверджень і 10 відкритих питань збіглися з ключем; одне відкрите питання мало другу слушну відповідь (набір 04) – його переписано.
3. `why_uk`: мова, довжина, апостроф, відсутність латинських літер.
4. Розмови: кожну репліку співрозмовника перевірено проти будь-якої розумної відповіді учня на попереднє завдання. Для розмови 1 прочитано п'ять записаних реплік у файлі набору (їх не змінено) й завдання до них.
5. Теми B звірено з темою A того самого набору та зі спільним списком обов'язкових пунктів; у зразках пораховано слова.
6. Теми, місця й імена нових частин звірено з усім файлом набору.
7. Автоматична перевірка (`check-01-05.py validate`): правильний JSON, та сама будова й ті самі `slug`, кожен `evidence_fi` – точний фрагмент свого тексту в межах одного абзацу, докази одного тексту не перетинаються, `why_uk` без латинських літер і не довший за 200 знаків, кількість слів у межах завдання авторам. Результат: без зауважень.

### Зміни за файлами

Формат: місце: `було` → `стало` — причина.

#### speak-01.json
- dialogue2.prompt_fi: `Harjoitella voit maanantaina tai tiistaina kello 17 jälkeen, mieluiten kirjastossa.` → `Harjoitella voit maanantaina tai tiistaina kello 17 jälkeen, mieluiten koululla.` — бібліотека в цьому наборі вже є темою письмового завдання B і місцем у записі 1; місце не повторюється
- dialogue2, крок 4, line_fi: `Kävisikö sinulle sunnuntai-iltapäivä minun luonani?` → `Pääsisitkö sunnuntai-iltapäivänä minun luokseni?` — незграбна будова (підмет «iltapäivä» з відірваною обставиною місця); тепер природне запитання
- dialogue2, крок 4, model_answer_fi: `Voisimme harjoitella kirjastossa.` → `Voisimme harjoitella koululla.` — та сама заміна місця, що й у картці ситуації
- dialogue2, крок 5, line_fi: `Tiistai käy hyvin, minulla ei ole silloin iltatöitä.` → `Maanantaina olen iltatöissä, mutta tiistaina viiden jälkeen pääsen hyvin.` — репліка не пасувала, якщо учень запропонував лише понеділок; тепер пасує до понеділка, вівторка й до обох
- dialogue2, крок 5, prompt_fi: `Vahvista aika ja kysy muistiinpanoista.` → `Vahvista aika ja kysy, saako muistiinpanoja käyttää.` — нечітке «спитай про нотатки»: репліка 6 відповідає саме на питання, чи можна ними користуватися
- dialogue2, крок 5, model_answer_fi: `nähdään siis tiistaina viideltä kirjastossa.` → `nähdään siis tiistaina viideltä koululla.` — та сама заміна місця, що й у картці ситуації
- writing_opinion_b.model_answer_fi: `jossa uuden oven käyttöä saa harjoitella.` → `jossa omatoimikirjaston käyttöä saa harjoitella.` — «нові двері» в тексті раніше не згадано, посилання було незрозуміле

#### read-01.json
- текст 2 (paketti-automaatissa), text_fi і evidence_fi питання 1: `Automaatilla ei kysytä henkilöllisyyttä.` → `Automaatilla ei tarkisteta henkilöllisyyttä.` — особу фінською «перевіряють» (tarkistaa), а не «питають»; те саме виправлення в тексті й у доказі
- текст 1 (jatekatoksen-uudet-ohjeet), питання 1, why_uk: `де за це плату не беруть` → `де за це плати не беруть` — у запереченні додаток стоїть у родовому відмінку

#### speak-02.json
- dialogue1.turn5.prompt_fi: `Kiitä neuvosta ja kysy kissan ruokkimisesta.` → `Kiitä neuvosta ja kysy, saako kissa syödä ennen käyntiä.` — завдання уточнено, щоб нова репліка 6 («Ruokaa saa tarjota…») напевно відповідала на запитання учня
- dialogue1.turn6.line_fi: `Ruokaa saa tarjota aivan tavallisesti, ja` → `Ruokaa saa tarjota aivan tavalliseen tapaan, ja` — «tavallisesti» означає «зазвичай»; тут ідеться про «як завжди»
- dialogue2, крок 2, line_fi: `Minäkin toivoin heinäkuun kahta ensimmäistä viikkoa, joten jommankumman on joustettava.` → `Sovitaan vain. Minäkin toivoin heinäkuun kahta ensimmäistä viikkoa, joten jommankumman on joustettava.` — співрозмовник не реагував на пропозицію учня домовитися між собою; додано коротку відповідь
- dialogue2, крок 3, answer_seconds: `answer_seconds 15` → `20` — завдання цього кроку – запитання (20 с), а не один факт (15 с)
- dialogue2, крок 6, line_fi: `Tehdään niin, sillä tuskin hänellä on mitään tätä vastaan, kun työt tulevat tehdyiksi.` → `Tehdään niin. Tuskin hänellä on mitään tätä vastaan, kunhan työt tulevat tehdyiksi.` — «sillä» не пояснює попереднього речення; умову передає «kunhan»
- writing_opinion_b.model_answer_fi: `mutta poisjääntiä ei pidä joutua selittelemään kenellekään.` → `mutta kenenkään ei pidä joutua selittelemään poisjääntiään.` — безособове «ei pidä joutua» було незграбне; названо діяча
- speaking_opinion_b.prompt_fi: `kurssi luokassa vai verkkokurssi?` → `luokassa pidettävä kurssi vai verkkokurssi?` — відірвана обставина місця як означення іменника («kurssi luokassa»)
- speaking_opinion_b.model_answer_fi: `Itse valitsisin juuri nyt kuitenkin kurssin luokassa.` → `Itse valitsisin juuri nyt kuitenkin luokassa pidettävän kurssin.` — те саме виправлення, що й у завданні

#### read-02.json
- текст 3 (siivooja-toimistotaloon), text_fi: `opetamme koneiden ja aineiden käytön` → `opetamme koneiden ja pesuaineiden käytön` — саме «aineiden» надто загальне
- текст 3 (siivooja-toimistotaloon), text_fi: `Lähetä hakemus lomakkeella verkkosivuillamme.` → `Täytä hakulomake verkkosivuillamme.` — незграбний вислів; в оголошеннях про роботу пишуть так
- текст 2 (arviointikeskustelun-ajanvaraus), питання 2, why_uk: `Якщо жоден із запропонованих часів не підходить, треба написати вчительці, і тоді знайдуть інший час.` → `Якщо жоден запропонований час не підходить, треба написати вчительці, і тоді разом знайдуть інший.` — «запропонованих часів» у множині – неприродна українська

#### speak-03.json
- dialogue1.turn5.prompt_fi: `Ehdota päivää ja kysy, mitä pitää ottaa mukaan.` → `Ehdota päivää ja kysy, tarvitsetko mukaan muuta.` — записана репліка 5 щойно сказала, що потрібна картка особи; учень не має питати те саме ще раз, а репліка 6 («Muuta et tarvitse…») відповідає саме на це
- dialogue2, крок 6, line_fi: `Totta, eihän se sinne mahdu.` → `Olet oikeassa, unohdetaan sohva.` — репліка припускала, що учень відмовився саме через брак місця; тепер пасує до будь-якої причини

#### read-03.json
- текст 1 (katujen-kevatpesu), питання 1, statement_fi: `Keskiviikkona auton saa pitää kadulla talon numero 7 edessä.` → `Keskiviikkona auton saa pitää Myllykadulla talon numero 7 edessä.` — названо вулицю, щоб твердження однозначно стосувалося вулиці з оголошення

#### speak-04.json
- dialogue2, крок 6, prompt_fi: `Hyväksy työnjako ja lopeta keskustelu.` → `Suostu ehdotukseen ja lopeta keskustelu.` — «työnjako» – заважке слово для завдання рівня B1, яке треба зрозуміти одразу
- writing_opinion_b.prompt_fi: `kieltää puhelut ja ääneen soitettu musiikki.` → `kieltää puhelut ja musiikin soittaminen ilman kuulokkeita.` — «ääneen soitettu musiikki» – неприродний вислів
- speaking_opinion_b.model_answer_fi: `Meillä kotona teini-ikäinen poika ei vastaa` → `Meillä kotona teini-ikäinen tytär ei vastaa` — зразок до теми A цього набору вже наводить за приклад власного сина-підлітка; приклад не повторюється

#### read-04.json
- текст 2 (elakelahja-tyokaverille), питання 2, prompt_fi: `Mihin kerätyt rahat käytetään?` → `Millaisen lahjan työkaverit ostavat Pirjolle?` — на старе питання правильно відповідало й «Pirjon lahjaan»; тепер коротка відповідь одна
- текст 2 (elakelahja-tyokaverille), питання 2, model_answer_fi: `Musiikkiliikkeen lahjakorttiin.` → `Musiikkiliikkeen lahjakortin.` — відмінок за новим питанням
- текст 2 (elakelahja-tyokaverille), питання 2, why_uk: `Пір'йо хоче навчитися грати на піаніно, тому гроші збирають на подарункову картку музичної крамниці.` → `Пірйо хоче навчитися грати на піаніно, тому колеги купують їй подарунковий сертифікат музичної крамниці.` — перед «йо» апостроф не пишуть; «подарунковий сертифікат» природніше; пояснення узгоджено з новим питанням
- текст 2 (elakelahja-tyokaverille), питання 1, why_uk: `бо подарункову картку Сірпа купує` → `бо подарунковий сертифікат Сірпа купує` — те саме слово, що й у поясненні до питання 2
- текст 3 (ikkunanpesu-kotiin), text_fi: `Yksiön ikkunat maksavat 60 euroa ja kaksion 80 euroa.` → `Yksiön ikkunoiden pesu maksaa 60 euroa ja kaksion 80 euroa.` — коштує миття, а не вікна

#### speak-05.json
- dialogue2, крок 4, line_fi: `Viisas valinta aloittelijalle.` → `Hyvä valinta, minä autan sinut alkuun.` — репліка припускала, що учень вибрав картоплю й моркву; тепер пасує до обох варіантів

#### read-05.json
- текст 1 (suutari-lomalla), питання 2, why_uk: `лише те, що принесли до двадцять сьомого червня;` → `лише те, що принесли не пізніше двадцять сьомого червня;` — «viimeistään 27. kesäkuuta» включає й сам цей день

### Розмова 1: чи пасує продовження до записаних реплік

- **Набір 01, «Soitto leirintäalueelle».** Записана репліка 5 закінчується питанням «Haluatteko maksaa nyt vai vasta täällä perillä?». Нове завдання 5 («Vastaa ja kysy, voiko varauksen perua.») відповідає на нього й додає запитання. Репліка 6 («Selvä, se käy hyvin. Varauksen voi perua maksutta…») пасує до обох відповідей про оплату, тримає звертання на «ви» («soitatte»), назва «Koivuranta» та сама, що в репліці 1, а «nähdään heinäkuussa» у зразку збігається з карткою. Змін немає.
- **Набір 02, «Soitto eläinlääkäriin».** Репліка 5 закінчується «Onko teillä vielä jotain kysyttävää?». Завдання 5 уточнено (див. зміни), репліку 6 виправлено в одному слові. «Nähdään huomenna!» збігається з реплікою 3 (час призначено на завтра), звертання на «ви» збережено.
- **Набір 03, «Soitto autokouluun».** Записані репліки на «ти», репліка 6 теж («et tarvitse»). Репліка 5 вже називає картку особи, тому завдання 5 змінено (див. зміни). «Toimisto on auki arkisin yhdeksästä kuuteen» пасує до п'ятниці з картки й до будь-якого іншого буднього дня.
- **Набір 04, «Juhlatilan vuokraus».** Репліка 5 закінчується «Milloin teille sopisi käydä täällä?». Завдання 5 зберігає питання про паркування зі старого зразка. Репліка 6 («olen täällä iltaisin kahdeksaan asti», «Pihalle mahtuu parikymmentä autoa») пасує до часу з картки (будні після 17) і до будь-якого питання про паркування. Змін немає.
- **Набір 05, «Opastuksen varaaminen».** Репліка 5 закінчується «Teenkö nyt varauksen?». Репліка 6 («Kahvila on aulassa, ja se on auki kuuteen asti, joten ehditte sinne hyvin») пасує до обох запропонованих у репліці 3 годин (14 і 16.30, екскурсія триває годину). Звертання на «ви» збережено. Змін немає.

### Повтори в межах одного набору

Імена й назви місць нових частин (Mehdi, Aleksi, Marketta, Teemu, Jouni Lahtela, Marjut Kivelä, Tiina, Tuomas, Henna, Yasmin, Pirjo, Sirpa, Anu, Kalle, Pirkko, Väinö Kallio, Sami, Lotta; Porvoo, Kauppakatu, Asemakatu, Harjukatu, Myllykatu, Harjula, Tallinna, Koivupuisto, Sorsapuisto, Lehtola) у файлах відповідних наборів не трапляються. «Koivuranta» (набір 01, репліка 6) і «Nelli» (набір 02) – це назва й ім'я з тієї самої розмови 1.

Що трапляється ще раз і залишено:

- **Набір 01.** Письмова тема B – про бібліотеки без працівників. У файлі набору бібліотека є лише як місце репетиції хору в записі «Kolme viestiä vastaajassa» («kirjaston yläkerrassa») і в питанні до нього; теми такої немає. Із нової розмови 2 бібліотеку прибрано (див. зміни).
- **Набір 02.** Усна тема B (курс у класі чи в мережі) – про навчання дорослих, як і текст «Aikuiset jonottavat uimakouluun» та реклама курсу італійської в записі «Mainoksia ja ohjelmavinkki»; питання інше. Письмова тема B (вечірки на роботі) і запис «Isän kuusikymppiset» (родинне свято) обидва про свята; питання інше. Три нові частини (розмова 2, письмова тема B, оголошення про навчальну евакуацію) відбуваються на роботі, теми різні.
- **Набір 04.** Письмова тема B (розмови телефоном і музика в автобусі) і текст «Puhelin sukkalaatikossa» (робочий телефон у відпустці) обидва про телефон; питання інше.
- **Набір 05.** Письмову тему B після цієї вичитки замінено (див. «Другий погляд після правок»); зауваження про вегетаріанський день у їдальні більше не діє. Нова тема (реклама й безплатні газети лише тим, хто просив) у файлі набору не трапляється.
- **Набір 03.** Повторів не знайдено.

### Що залишилося нерозв'язаним

- **`answer_seconds`.** Правило («20 – факт і причина або запитання; 25 – вибір з обґрунтуванням або дві речі») не каже однозначно, скільки дати кроку «скажи факт і спитай». Автори скрізь дали 20; так і залишено. Змінено лише один крок, де саме запитання мало 15.
- **Набір 01, розмова 1, репліка 6.** «Selvä, se käy hyvin» пасує й до відповіді «заплачу зараз», але тоді розмова не доходить до самої оплати. Залишено: репліка 5 уже обіцяє надіслати підтвердження.
- **Набір 05, оголошення шевця.** Майстерня зачинена до 27 липня, а пізніше принесене взуття буде готове «vasta elokuussa». Суперечності немає (після відпустки робота накопичується), ключ однозначний; залишено.
- Повтори тем між різними наборами в цій вичитці не перевірялися – лише в межах одного набору.

### Другий погляд після правок

Після вичитки в п'яти місцях карток і зразків замінено окремі слова, а письмову тему B набору 05 написано заново. Перевірено всі шість місць; формат той самий: місце: `було` → `стало` — причина. Разом змін у другому погляді: 6 (speak-05.json – 5, speak-02.json – 1).

### 1. speak-05.json, `writing_opinion_b` (нова тема: реклама й безплатні газети лише тим, хто просив)

Завдання й зразок прочитано речення за реченням. Будова завдання та сама, що в темі A набору («…ehdottaa, että… Kirjoita … mielipidekirjoitus aiheesta ”…”. Kerro oma kantasi ja perustele se, vastaa myös niille, jotka ajattelevat toisin, ja tee lopuksi ehdotus.»), тож спільний список `writing_points_fi` правдивий для обох тем. Зразок покриває всі чотири пункти: позиція («Kannatan ehdotusta»), обґрунтування (другий абзац), відповідь тим, хто думає інакше (третій абзац), власна пропозиція (наліпка). Заголовок, порожній рядок і абзаци є; після правок 137 слів. Тема в файлі набору 05 не повторюється.

- writing_opinion_b.prompt_fi: `"Mainokset vain niille, jotka haluavat?"` → `”Mainokset vain niille, jotka niitä haluavat?”` — лапки того самого виду, що в темі A у `set-05.json` (” ”); дієслово «haluta» потребує додатка
- writing_opinion_b.prompt_fi: `vain niihin koteihin, joista niitä on itse pyydetty.` → `vain niihin koteihin, joihin niitä on erikseen pyydetty.` — «itse» не пасує до пасиву; рекламу просять «кудись» (joihin), а не «звідкись»
- writing_opinion_b.model_answer_fi: `Moni iäkäs ihminen ei käytä nettiä ja` → `Moni iäkäs ihminen ei käytä internetiä ja` — «netti» – розмовне слово, а це лист до місцевої газети
- writing_opinion_b.model_answer_fi: `saa ne edelleen, kunhan pyytää.` → `saa ne edelleen, kunhan pyytää. Jakajillekin riittää silloin yhä työtä.` — зразок сам називав заперечення про перший заробіток молоді, але не відповідав на нього; додано відповідь
- writing_opinion_b.model_answer_fi: `tarra, jossa lukee "Kyllä kiitos".` → `tarra, jossa lukee ”Kyllä kiitos”.` — ті самі лапки, що в завданні й в усьому файлі набору

### 2. speak-01.json, dialogue2.prompt_fi: «Sinusta paras aihe olisi Porvoo, koska»

no changes — речення правильне й природне; ситуація та сама. Крок 1 («Tervehdi ja ehdota aihetta», зразок «minä ehdottaisin Porvoota. Olen käynyt siellä, ja minulla on sieltä paljon kuvia») і решта кроків пасують без змін.

### 3. speak-02.json, dialogue2.prompt_fi: «Työskentelet varastossa.» і речення про серпень

«Työskentelet varastossa.» – no changes.

- dialogue2.prompt_fi: `mutta elokuussa sinulle sopivat ylimääräiset työvuorot.` → `mutta elokuussa ylimääräiset työvuorot sopivat sinulle hyvin.` — у старому порядку слів «sinulle sopivat» читалося і як означення («зміни, що тобі підходять»), і речення лишалося ніби без присудка; тепер присудок однозначний. Замінених раніше слів не повернуто

Крок 4 (вибір між зміною на тижні Юганнуса й на початку серпня, зразок «Otan sen elokuun vuoron…») і решта кроків пасують.

### 4. speak-02.json, dialogue2, крок 4, model_answer_fi: «ovat jo lähteneet, joten minulla on aikaa»

no changes — правильно: «joten» передає наслідок, кома перед ним потрібна; відповідь виконує завдання («Valitse toinen ja perustele valintasi») і збігається з карткою.

### 5. speak-04.json, dialogue2.prompt_fi: «Et ole koskaan käynyt Tallinnassa»

no changes — правильно й природно; назва міста стоїть у двох сусідніх реченнях, але це не помилка. Крок 2 (зразок «En ole käynyt siellä koskaan, joten haluaisin ainakin kävellä vanhassakaupungissa») пасує.

### 6. speak-05.json, dialogue2.prompt_fi: «Tapaat Pirkon pihalla.»

no changes — Pirkko в картці названа сусідкою, тож «pihalla» зрозуміло як спільне подвір'я; жодна репліка, завдання чи зразок на місце зустрічі не посилається.

Автоматична перевірка після другого погляду (`check-01-05.py validate`): без зауважень. У `speak-05.json` тепер навмисно є лапки ” ” (як у файлі набору); перевірку для цього файла відповідно послаблено.

## Набори 06–10

- **Файли:** `speak-06.json` … `speak-10.json` і `read-06.json` … `read-10.json` (десять файлів): друга тема до завдань-думок, шостий крок і друга розмова для говоріння, по три короткі тексти з питаннями для читання.
- **Хто перевіряв:** мовний редактор-ШІ, який цих матеріалів не писав. Людина не перевіряла.
- **Програм перевірки правопису не використано.** Записів ніхто не слухав.
- **Разом змін:** 34 (speak-06.json – 5, read-06.json – 1, speak-07.json – 4, read-07.json – 5, speak-08.json – 4, read-08.json – 2, speak-09.json – 2, read-09.json – 3, speak-10.json – 2, read-10.json – 6).

### Як перевірено

1. Фінську прочитано речення за реченням: керування, відмінок додатка, чергування приголосних, складні слова, коми, порядок слів, стиль (оголошення, повідомлення, розмова з приятелем, звертання на «ви»), числа й години.
2. Кожне питання до текстів розв'язано лише з тексту, без ключа, і тільки потім порівняно з `answer` / `model_answer_fi`. Усі 15 тверджень і 10 відкритих питань мають ту відповідь, що й у ключі; жодного ключа не змінено. Два твердження переписано (див. зміни).
3. `why_uk`: мова, довжина, апостроф, відсутність латинських літер.
4. Розмови: кожну репліку співрозмовника перевірено проти будь-якої розумної відповіді учня на попереднє завдання. Для розмови 1 прочитано п'ять записаних реплік і завдання у файлі набору.
5. Теми B звірено з темою A того самого набору та зі спільним списком обов'язкових пунктів; у зразках пораховано слова (письмові 117–131, усні 117–125).
6. Теми, місця й імена нових частин звірено з усім файлом набору.
7. Дванадцять частин, написаних останніми й ніким не перечитаних (оголошення в read-06, read-07, read-10; повідомлення й реклама в read-08; реклама в read-10; розмова 2, письмова й усна теми B у speak-06; письмова тема B у speak-07; розмова 2 і письмова тема B у speak-10), прочитано двічі.
8. Автоматична перевірка (`check-06-10.py validate`): правильний JSON, та сама будова й ті самі `slug`, кожен `evidence_fi` – точний фрагмент свого тексту в межах одного абзацу, докази одного тексту не перетинаються, `why_uk` без латинських літер і не довший за 200 знаків, кількість слів у межах завдання авторам.

### Зміни за файлами

Формат: місце: `було` → `стало` — причина.

#### speak-06.json
- dialogue1.answer_seconds, крок 5: `answer_seconds 15` → `20` — завдання кроку – запитання з поясненням (зразок має три речення), а це 20 с, не 15
- dialogue2, крок 2, line_fi: `mihin aikaan täällä tehdään töitä ja milloin on tauko?` → `mihin aikaan täällä tehdään töitä ja kuinka pitkä lounastauko on?` — співрозмовниця питала, коли перерва, а картка й завдання дають лише її тривалість; тепер питання й завдання збігаються
- dialogue2, крок 3, prompt_fi: `Suosittele toista paikkaa ja perustele.` → `Suosittele toista näistä paikoista ja perustele.` — «toista paikkaa» читається і як «якесь інше місце»; тепер однозначно «одне з цих двох»
- dialogue2, крок 6, line_fi: `minulla ei ole iltapäivällä kiire.` → `minulla ei ole mihinkään kiire.` — репліка припускала, що учень запропонував час сьогодні по обіді; тепер пасує до будь-якого запропонованого часу
- dialogue2, крок 6, answer_seconds: `answer_seconds 15` → `20` — у кроці дві дії – відповісти на подяку й запропонувати спільний обід із часом; 15 с замало

#### read-06.json
- текст 2 (hammashoitolan-uusi-aika), text_fi: `Jos särky pahenee ennen uutta aikaa` → `Jos hammasta alkaa särkeä ennen uutta aikaa` — «біль посилиться» припускає, що зуб уже болить, а в повідомленні про це нічого немає

#### speak-07.json
- dialogue1.answer_seconds, крок 5: `answer_seconds 15` → `20` — завдання кроку – запитання (20 с), а не один факт (15 с)
- dialogue2, крок 2, answer_seconds: `answer_seconds 15` → `20` — треба назвати два факти – день від'їзду й день повернення; 15 с відведено на один факт
- writing_opinion_b.model_answer_fi: `Koulu harkitsee, ettei oppilaita saisi enää tuoda autolla pihaan asti.` → `Koulu harkitsee sääntöä, jonka mukaan oppilaita ei saisi enää tuoda autolla pihaan asti.` — керування: «harkita» має додаток або непряме питання, а не підрядне з «että»; наступне речення («sääntö on tarpeellinen») тепер має до чого відсилати
- speaking_opinion_b.model_answer_fi: `kaikki eivät uskalla tai pysty juoksemaan mailan kanssa.` → `kaikki eivät uskalla tai voi juosta mailan kanssa.` — керування: «uskaltaa» вимагає інфінітива (juosta), а «pystyä» – форми на -maan; два дієслова з різним керуванням не можуть мати спільне доповнення

#### read-07.json
- текст 1 (taukohuoneen-jaakaappi), text_fi і evidence_fi питання 1: `Myös nimetty ruoka heitetään pois` → `Myös nimikoitu ruoka heitetään pois` — «nimetty» означає «названий»; позначений іменем власника – «nimikoitu»
- текст 1 (taukohuoneen-jaakaappi), text_fi: `Tyhjät rasiat nostetaan tiskipöydälle` → `Tyhjennetyt rasiat nostetaan tiskipöydälle` — ідеться про коробки, які прибиральник спорожнив, а не про ті, що стояли порожні
- текст 1 (taukohuoneen-jaakaappi), питання 2, statement_fi: `Avaamatonta mehupurkkia siivooja ei vie perjantaina pois.` → `Siivooja jättää perjantaina kaappiin mehupurkin, jota ei ole avattu.` — твердження повторювало слово тексту («avaamaton»); тепер це переказ, відповідь та сама
- текст 1 (taukohuoneen-jaakaappi), питання 1, why_uk: `якщо дата на ній старша за тиждень` → `якщо від дати на ній минуло понад тиждень` — калька; дата не буває «старшою»
- текст 3 (kuntosalin-syystarjous), text_fi: `Hintaan kuuluvat kuntosalin laitteet ja ryhmäliikuntatunnit.` → `Hintaan kuuluvat kuntosalin käyttö ja ryhmäliikuntatunnit.` — у ціну входить користування залом, а не тренажери

#### speak-08.json
- dialogue2.prompt_fi: `Käyt suomen kielen iltakurssilla` → `Käyt suomen kielen kurssilla` — суперечність у картці: вечірній курс і «arki-iltaisin olet töissä»
- dialogue2, крок 6, line_fi: `Hyvä paikka, sinne on helppo tulla. Minä otan kuunteluharjoitukset mukaan, joten nähdään siellä kello yhdeltä.` → `Se sopii minulle hyvin. Minä otan kuunteluharjoitukset mukaan. Nähdäänkö kello yhdeltä?` — картка не називає місця, тож учень може запропонувати й дім співрозмовниці – тоді «sinne on helppo tulla» не пасує; запитання в кінці ясно показує, що треба підтвердити час
- writing_opinion_b.model_answer_fi: `sillä piirtäminen on aivan eri asia` → `sillä piirtäminen tabletilla on aivan eri asia` — малювання саме по собі не є часом перед екраном; без уточнення приклад не доводить думки
- speaking_opinion_b.model_answer_fi: `ja hän tarkoittaa sitä.` → `ja hän on tosissaan.` — калька з англійської («he means it»)

#### read-08.json
- текст 2 (koulukuvaus-tiistaina), питання 1, statement_fi: `Sisarusten yhteistä kuvaa ei oteta, jos perhe ei ole kertonut toiveestaan opettajalle ennen viikonloppua.` → `Jos perhe haluaa sisarusten yhteisen kuvan, sen pitää kertoa siitä opettajalle ennen viikonloppua.` — подвійне заперечення; до того ж текст каже лише, що записатися треба до п'ятниці, а не що фото «не зроблять»; відповідь та сама
- текст 3 (kesateatterin-naytokset), text_fi: `Lippuja saa verkosta ja portilta tuntia ennen esitystä.` → `Lippuja saa verkosta ja tuntia ennen esitystä myös portilta.` — «за годину до вистави» стосувалося й продажу в мережі

#### speak-09.json
- dialogue2, крок 2, answer_seconds: `answer_seconds 20` → `25` — у кроці три дії – відповісти, обґрунтувати й спитати ціну; 20 с відведено на факт із причиною або на запитання
- writing_opinion_b.model_answer_fi: `Lisäksi käteisen kanssa on helpompi pysyä budjetissa` → `Lisäksi käteisellä on helpompi pysyä budjetissa` — зайве «kanssa»: засіб передає адесив

#### read-09.json
- текст 3 (ensiapukurssi-asukastalolla), text_fi: `joten kurssi sopii myös kielen opiskelijoille.` → `joten kurssi sopii myös suomen kielen opiskelijoille.` — без назви мови «kielen opiskelija» читається як «студент-мовознавець»
- текст 2 (silmalasit-valmiina), питання 2, why_uk: `на відвідини радять відвести` → `на візит радять відвести` — «відвідини» – це коли когось провідують; тут візит до крамниці
- текст 3 (ensiapukurssi-asukastalolla), питання 1, why_uk: `хто відвідав обидва вечори курсу.` → `хто був на курсі обидва вечори.` — «відвідати вечори» – неприродне сполучення

#### speak-10.json
- dialogue2.prompt_fi: `jolle olet luvannut opettaa jonkin kotimaasi ruoan.` → `jonka olet luvannut opettaa tekemään jotakin kotimaasi ruokaa.` — страву не «навчають», навчають її готувати; так само сказано в першій репліці співрозмовниці
- writing_opinion_b.model_answer_fi: `Ensinnäkin siirto sekoittaa unen.` → `Ensinnäkin siirto sekoittaa unirytmin.` — збивається ритм сну, а не сон; усталений вислів

#### read-10.json
- текст 1 (ilmanvaihdon-puhdistus), text_fi і evidence_fi питання 1: `B-rapun keskiviikkona ja torstaina kello 8–16.` → `B-rapun keskiviikkona ja torstaina.` — години стояли так, ніби стосуються лише під'їзду B; їх перенесено в наступне речення
- текст 1 (ilmanvaihdon-puhdistus), text_fi: `Työ kestää yhdessä asunnossa noin tunnin.` → `Työtä tehdään kello 8–16, ja yhdessä asunnossa se kestää noin tunnin.` — сюди перенесено години роботи (див. попередній рядок)
- текст 1 (ilmanvaihdon-puhdistus), питання 2, why_uk: `бо це не входить у роботу чистильника.` → `бо це не входить в обов'язки працівника, який чистить вентиляцію.` — «чистильник» – це чистильник взуття
- текст 2 (koiran-rokotusmuistutus), text_fi і evidence_fi питання 2: `Jos koira on ollut edellisellä viikolla kipeä` → `Jos koira on ollut rokotusta edeltävällä viikolla kipeä` — «edellisellä viikolla» можна прочитати і як «минулого тижня від сьогодні»; ідеться про тиждень перед щепленням
- текст 2 (koiran-rokotusmuistutus), питання 2, prompt_fi: `jos koira on sairastanut viikkoa ennen rokotusta?` → `jos koira on sairastanut juuri ennen rokotusta?` — «viikkoa ennen» означає «рівно за тиждень до», а в тексті – протягом тижня перед щепленням
- текст 2 (koiran-rokotusmuistutus), питання 2, why_uk: `Якщо собака хворів на попередньому тижні` → `Якщо собака хворів протягом тижня перед щепленням` — пояснення узгоджено з уточненим текстом

### Розмова 1: чи пасує продовження до записаних реплік

- **Набір 06, «Auton vuokraaminen».** Записана репліка 5 закінчується «Onko teillä vielä jotain kysyttävää, ennen kuin vahvistan varauksen?». Нове завдання 5 («Kysy, miten auto palautetaan sunnuntai-iltana.») зберігає питання зі старого зразка, а подяку переносить у крок 6. Репліка 6 відповідає на питання (ключ у скриньку біля дверей) і закриває розмову словами «Varaus on nyt vahvistettu» – вони продовжують «ennen kuin vahvistan varauksen». «Nähdään perjantaina» у зразку збігається з датами картки. Тексти без змін; змінено лише час на крок 5.
- **Набір 07, «Käytetty kirjoituspöytä».** Записані репліки на «ти», репліка 6 теж. Репліка 5 закінчується «Onko sinulla vielä jotakin kysyttävää?»; завдання 5 – спитати про оплату, як і в старому зразку. Репліка 6 («Käteinen käy hyvin, mutta voit maksaa myös puhelimella…») пасує, хоч який спосіб оплати назве учень. «Tulen avaamaan alaoven» узгоджується з «toinen kerros» і «meillä ei ole hissiä» у записаних репліках 4 і 5. Тексти без змін; змінено лише час на крок 5.
- **Набір 08, «Soitto kylpylähotelliin».** Репліка 5 питає ім'я й час приїзду; завдання 5 додає питання про паркування. Репліка 6 («varaus on nyt tehty», власна безплатна стоянка, «Tervetuloa Lähteenrantaan!») відповідає на нього; звертання на «ви» збережено. «Nähdään maaliskuussa» збігається з карткою. Змін немає.
- **Набір 09, «Juhlapuku pesulaan».** Репліка 5 називає ціну й час («perjantaina kello kolme») і питає, чи є ще питання. Завдання 5 («Varmista noutoaika ja kysy pesulan aukioloaikaa.») і репліка 6 («Perjantaisin olemme auki kuuteen asti… Tässä on kuittinne.») пасують до розмови віч-на-віч у пральні; звертання на «ви» збережено. Змін немає.
- **Набір 10, «Kukkia juhliin».** Репліка 5 просить адресу, ім'я того, хто прийме квіти, і час. Завдання 5 додає питання про оплату; репліка 6 («Lasku tulee kukkien mukana…», «kukat tuodaan perille sovittuun aikaan») пасує до будь-якого названого часу. Змін немає.

### Повтори в межах одного набору

Імена й назви місць нових частин (06: Jenna, Mikael, Kaislaranta, Niittykatu, Peltola, Myllytie; 07: Pirkko Lampinen, Niko, Mäntylä, Puistotie, Tuija, Nuppu; 08: Kanerva, Elina Saarinen, Harjula, Amina; 09: Pihlaja, Tammi, Tuija Rautanen, Anneli, Tarkka, Kotiranta, Zahra; 10: Tuula Rantanen, Tiina, Reku, Karvakuono, Jouni, Mäntyniemi, Riikka) у файлах відповідних наборів більше ніде не трапляються. Імена в нових кроках розмови 1 (Taras Bondar і Lähteenranta в наборі 08, Iiris і Koivukatu в наборі 10) узято зі старих зразків і картки тієї самої розмови.

Що трапляється ще раз і залишено:

- **Набір 06.** Нова розмова 2 (знайомство нової працівниці з робочим місцем) і запис «Opastus näyttötyöhön» (фізіотерапевтка про роботу за екраном) обидва про інструктаж на роботі; ситуація й мовні дії різні. Письмова тема B (куріння в громадських місцях) і усна тема B (дзвінок чи повідомлення) у наборі не повторюються.
- **Набір 07.** Три нові частини про рух і спорт: повідомлення тренера про турнір, реклама тренажерного залу й усна тема B (флорбол чи прогулянка з колегами). У старій частині набору спорт є лише як рядок радіопрограми (волейбол). Оголошення про холодильник і усна тема B обидві про робочий колектив, як і текст «Puolet kokouksista pois»; питання різні.
- **Набір 08.** Багато про дітей і сім'ю: нове повідомлення вчительки (шкільне фото), письмова тема B (час дітей перед екраном), усна тема B (собака для десятирічної доньки), а зі старого – «Mummi ei ole päivystäjä», «Kesäjuhla ja perheet» і усна тема A (перше власне житло юнака). «Десятирічна дитина» є і в зразку письмової теми B, і в завданні усної теми B, і в старому тексті. Нова розмова 2 (повторення перед іспитом на курсі) і ситуація 4 (вчителька курсу просить заспівати) обидві про курс. Питання різні.
- **Набір 09.** Реклама курсу першої допомоги починається з сусіда, який упав у під'їзді, а усна тема B – про знайомство із сусідами (теж «rappukäytävä»). Тема реклами – курс, а не сусіди.
- **Набір 10.** Оголошення про чищення вентиляції й ситуація 4 (збори житлового товариства) обидва про будинок; усна тема B (хто вирішує на курсі для дорослих) і лист до колишньої викладачки («Suosituspyyntö opettajalle») обидва про навчання дорослих. Питання різні.

### Що залишилося нерозв'язаним

- **Записи.** У трьох репліках співрозмовника з розмови 2 змінено текст: speak-06, кроки 2 і 6; speak-08, крок 6. Якщо ці репліки вже озвучено, записи треба зробити заново. Реплік розмови 1 (зокрема нової репліки 6) не чіпано.
- **Набір 06, спільний пункт «toisin ajattelevien syyt».** У темі A завдання прямо просить розглянути «purkamisen puolustajien syitä». Якщо учень сам за знесення, це його власні докази, а не докази тих, хто думає інакше. Це властивість завдання A, якого тут змінювати не можна; список пунктів залишено.
- **`answer_seconds`.** Правило не каже, скільки дати кроку «скажи факт і спитай» або «привітайся й скажи одне»; автори дали 15–20, так і залишено. Змінено п'ять кроків, де відхилення від правила очевидне.
- **Набір 09, повідомлення з оптики.** Звертання на ім'я («Hei Anneli!») поєднано зі звертанням на «ви». У межах тексту це послідовно, у крамницях так пишуть; залишено.
- **Набір 07, твердження 1.** «…niin kauan kuin omistaja haluaa» залишено без коми як сталий сполучниковий вислів; без довідника перевірити правило не було змоги.
- **Набір 08, повідомлення вчительки.** «Lapsen ei kannata myöhästyä» і «jokainen oppilas kuvataan yksin» звучать трохи розмовно, але помилками не є; залишено.
- **Повтори між різними наборами** не перевірялися. Принагідно помічено: Tuija (набір 07), Tuija Rautanen (нове оголошення набору 09) і Tuula Rantanen (нове оголошення набору 10) – майже однакові імена авторок оголошень; Riikka є в наборах 07, 09 і 10; Koivukatu – у розмовах 1 наборів 07 і 10; Harjula – у новій рекламі набору 08 і старому тексті набору 09; повідомлення дорослого до батьків групи дітей є в нових частинах наборів 07 (тренер) і 08 (вчителька) та в старому тексті набору 10 (вчителька 4B).

### Другий погляд після правок

Перевірено місця, змінені після першої вичитки. Формат той самий: місце: `було` → `стало` — причина; «ok» – залишено як є.

#### speak-06.json
- speaking_opinion_b.prompt_fi, `Kumpaa tapaa sinä itse käytät mieluummin?`: ok — правильна природна фінська (партитив при «käyttää mieluummin»); далі «Kerro mielipiteesi ja kaksi syytä siihen» і «milloin toinen vaihtoehto voisi olla järkevä» пасують, спільні пункти («oma valinta», «kaksi syytä», «milloin toinen vaihtoehto sopii») правдиві для обох тем
- speaking_opinion_b.model_answer_fi: `Minusta viesti on useimmiten parempi tapa hoitaa asioita.` → `Minä hoidan asiani mieluummin viestillä kuin soittamalla.` — зразок відповідав на старе питання («котрий спосіб кращий»), а нове питає, яким способом учень сам користується охочіше; решта зразка (дві причини, коли краще подзвонити) пасує без змін; у зразку 118 слів

#### speak-08.json
- dialogue2.prompt_fi, `ja koe on viikon päästä torstaina.`: ok — природний вислів; означає той самий день, що й «ensi viikon torstaina» у репліці 1, тож картка й репліка не суперечать одна одній
- dialogue2.prompt_fi, `Tauolla tapaat opiskelukaverisi Aminan.`: ok — правильно (додаток у генітиві); пасує до репліки 1 («Moi, se koe on muuten…») і до всіх шести кроків; ситуація та сама

#### speak-10.json
- dialogue2.prompt_fi, `Tapaat torilla ystäväsi Riikan`: ok — природно; жодна репліка, завдання чи зразок не згадує місця зустрічі; слово «tori» в наборі 10 більше ніде не трапляється
- dialogue2.prompt_fi, `koska niitä saa ainoastaan yhdestä kaupasta`: ok — правильно; у зразку кроку 4 залишено «vain yhdestä kaupasta»: це відповідь учня своїми словами, а не картка, і зміст той самий

#### read-10.json
- текст 1 (ilmanvaihdon-puhdistus), text_fi: `Isännöitsijä Tuula Rantanen` → `Isännöitsijä Eero Hyvönen` — ім'я було надто схоже на «Tuija Rautanen» з нового оголошення набору 09; «Eero» і «Hyvönen» не трапляються ні у файлі набору 10, ні в read-10.json / speak-10.json, ні в жодному з десяти наборів. Ім'я стояло лише в підписі: у твердженнях, `evidence_fi` і `why_uk` його не було, там нічого не змінено
