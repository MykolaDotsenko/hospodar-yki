# Вичитка мовним редактором-ШІ: «Живі сцени» і дві відеомісії (23.12.2026)

Окремий редактор-ШІ, який не писав цих текстів, прочитав кожне поле 16 сцен (питання, ключі, цитати, репліки розмовною і стандартною мовою, пояснені слова, власні ситуації) і дві нові місії до відео курсу Omnia. Це не перевірка людиною.

**Обсяг:** `learning/exercises/b1/listening/video-scenes-v1.json` — 16 сцен; `sources/youtube/youtube-video-missions-2026-12.json` — `ytm-haastattelun-loppuosa`, `ytm-miksi-opiskella-suomea`; ті самі перші завдання в `sources/youtube/youtube-catalog.json`.

**Підсумок:** помилок 31, покращень 65; у списках прийнятих варіантів прибрано 8 і додано 106; пояснених слів змінено або додано 40. Прийнято все. Хибного ключа чи другого правильного варіанта в питаннях редактор не знайшов.

**Що було не так:**

- заголовки й описи семи сцен підказували відповіді на питання, які учень читає одразу під ними;
- дві репліки подано як стандартні, хоча так лише говорять (*Ei kun minulle…*), або переписано без потреби (*ei kai … kauaa* уже стандартне);
- *kanssa* у значенні «теж» і *Minulla on taas … nälkä* зараховувалися, хоча перше розмовне, а друге означає «я знову голодний»;
- у трьох власних ситуаціях була хибна форма або зміст: *milloin varasit pöydän* питає, коли людина телефонувала, а не на котру годину стіл.

Слова розмов з матеріалу видавця не змінено: вони збігаються з його PDF дослівно, разом з описками.

**Не перевірено:** словник і поради Kielitoimisto звідси недоступні; форми, яких немає в корпусах UD, редактор оцінив за граматикою. Відео ніхто не дивився, тексту зі звуком не звіряли.

## Сцени: тексти (86)

| Сцена | Поле | Було | Стало | Вид |
|---|---|---|---|---|
| vs-perhe-3 | situation_uk | Тато дуже голодний, бабуся не їсть глютену, мама хоче чогось веганського, а дитина — соку. | Родина робить замовлення. У кожного свої побажання, а офіціант допомагає вибрати. | помилка |
| vs-perhe-1 | situation_uk | Дощового дня до ресторану заходить родина: батьки, бабуся й дитина. Вільного столу ще немає. | До ресторану заходить родина: батьки, бабуся й дитина. Вони розповідають, як добиралися, а потім радяться, що їсти. | помилка |
| vs-perhe-1 | title_uk | Родина чекає на стіл | Родина заходить до ресторану | помилка |
| vs-kaverit-6 | situation_uk | Кожен платить за себе. В одному з рахунків записано не той напій. | Кожен платить за себе. Один із гостей помічає, що в його рахунку щось не так. | помилка |
| vs-kaverit-3 | title_uk | Ніж на підлозі й цибуля в тарілці | Спершу ніж, потім страва | помилка |
| vs-kaverit-3 | situation_uk | Їжу приносять. Спершу падає ніж, потім гість дивиться у свою тарілку й бачить те, чого просив не класти. | Друзі ще чекають на їжу, а одному з них уже потрібен інший ніж. Коли приносять основні страви, виникає нова проблема. | помилка |
| vs-kaverit-3 | focus_uk | Попросити інший прибор і сказати, що в страві помилка | Попросити заміну й сказати, що в страві помилка | помилка |
| vs-kaverit-4 | title_uk | Нова порція, відгук і десерт | Вибачення, відгук і десерт | помилка |
| vs-kaverit-4 | focus_uk | Сказати, як смакувало, і замовити десерт з алергією | Сказати, як смакувало, і вибрати десерт, який тобі підходить | помилка |
| vs-kaverit-4 | situation_uk | Офіціант виправляє помилку, питає, чи смачно, і пропонує десерт. Одному з гостей цей десерт не можна. | Офіціант вибачається за помилку, згодом питає, чи смачно, і пропонує десерт. Один із гостей просить щось інше. | помилка |
| vs-kaverit-1 | title_uk | Друзі прийшли без бронювання | Чи є місце і що це за страва? | помилка |
| vs-kaverit-1 | situation_uk | Троє друзів заходять до ресторану на обід. Стіл вони не бронювали, а в меню є страва, про яку ніхто з них не чув. | Троє друзів заходять до ресторану на обід. Вони питають про вільний стіл, а потім — про страву, якої не знають. | помилка |
| vs-kaverit-3 | questions[0] | {"prompt_fi": "Mitä asiakas pyytää, kun hän pudottaa veitsen?", "options_fi": ["Uutta veistä", "Uutta lautasta", "Laskua"], "correct_index": 0, "evidence_fi": "Mä tiputin tän veitsen lattialle", "why_uk": "Ніж упав на підлогу, і гість просить: «Saisinks mä uuden?»"} | {"prompt_fi": "Miksi asiakas tarvitsee uuden veitsen?", "options_fi": ["Veitsi putosi lattialle.", "Veitsi oli likainen.", "Veitsi ei leikannut hyvin."], "correct_index": 0, "evidence_fi": "Mä tiputin tän veitsen lattialle", "why_uk": "«Tiputin» — я впустив (впустила): ніж упав на підлогу, тож гість просить новий."} | помилка |
| vs-kaverit-5 | lines[0].standard_fi | Ei kun minulle piti tulla teetä. | Ei, minulle piti tulla teetä. | помилка |
| vs-kaverit-5 | lines[0].note_uk | — | «Eiku» — розмовне «та ні»: так виправляють сказане. У стандартній мові досить «ei». | помилка |
| vs-kaverit-4 | lines[0].standard_fi | Eihän siinä mene liian kauan? | Ei kai siinä mene liian kauaa? | помилка |
| vs-kaverit-4 | lines[0].meaning_uk | Це ж не надто довго? | Це ж не займе надто багато часу? | помилка |
| vs-kaverit-5 | lines[2].note_uk | У розмові зникають голосні й кінцеве -t: «ois menny» — це «olisi mennyt». | У розмові форми коротшають: «ois menny» — це «olisi mennyt», «huomannu» — «huomannut». | помилка |
| vs-kaverit-6 | own_fi | Laskussasi on juoma, jota et tilannut. Kerro virheestä tarjoilijalle ja kysy oikea summa. Kerro myös, miten haluat maksaa. | Laskussasi on juoma, jota et tilannut. Kerro virheestä tarjoilijalle ja kysy, mikä oikea summa on. Kerro myös, miten haluat maksaa. | помилка |
| vs-pariskunta-1 | own_fi | Olet varannut pöydän ravintolasta. Kerro tarjoilijalle, milloin ja millä nimellä varasit pöydän. Kerro myös, mitä et voi syödä, ja pyydä suositusta. | Olet varannut pöydän ravintolasta. Kerro tarjoilijalle, mihin aikaan ja millä nimellä pöytä on varattu. Kerro myös, mitä et voi syödä, ja pyydä suositusta. | помилка |
| vs-pariskunta-3 | own_fi | Olette syöneet ravintolassa. Kerro tarjoilijalle, miltä ruoka maistui. Kieltäydy kohteliaasti jälkiruuasta ja pyydä lasku. | Olet syönyt ravintolassa ystäväsi kanssa. Kerro tarjoilijalle, miltä ruoka maistui. Kieltäydy kohteliaasti jälkiruuasta ja pyydä lasku. | помилка |
| vs-perhe-5 | situation_uk | Офіціантка пропонує десерт і каву. Кожен п'є каву по-своєму. | Офіціант пропонує десерт і каву. Кожен п'є каву по-своєму. | помилка |
| vs-perhe-1 | questions[1].options_fi[0] | Pöytä vapautuu vasta kohta. | Pöytä vapautuu vasta hetken päästä. | помилка |
| vs-perhe-1 | questions[0].why_uk | Погода погана, а взуття встигло намокнути: «kengät ehti kastua». | Погода погана, ще й взуття намокло: «kengät ehti kuitenkin kastua». | помилка |
| vs-perhe-4 | questions[2].why_uk | У салаті бабусі були мед і козячий сир, і ці смаки, на її думку, пасують одне до одного. | У салаті бабусі були мед і козячий сир, і ці смаки, на її думку, пасують один до одного. | помилка |
| vs-perhe-4 | lines[2].meaning_uk | Як на мене, мед і козячий сир дуже добре пасують одне до одного. | Як на мене, мед і козячий сир дуже добре поєднуються за смаком. | помилка |
| vs-kaverit-3 | lines[0].meaning_uk | У мене впав на підлогу ніж. | Я впустив (впустила) цей ніж на підлогу. | помилка |
| vs-perhe-6 | title_uk | Рахунок, lounari й подяка | Рахунок, оплата й подяка | помилка |
| vs-kaverit-5 | glosses[3] | {"term_fi": "pilalle", "gloss_uk": "(зіпсувати) нанівець: mennä pilalle — зіпсуватися"} | {"term_fi": "pilalle", "gloss_uk": "зіпсований (про вечір)", "base_uk": "mennä pilalle — зіпсуватися"} | помилка |
| vs-kaverit-3 | lines[1].standard_fi | Haluaisin vielä varmistaa, että eihän tässä ole sipulia. | Haluaisin vielä varmistaa, ettei tässä ole sipulia. | покращення |
| vs-kaverit-3 | lines[1].meaning_uk | Я ще хочу впевнитися: тут же немає цибулі? | Я хотів (хотіла) би ще впевнитися, що тут немає цибулі. | покращення |
| vs-kaverit-3 | lines[1].note_uk | — | У розмові після «että» може йти ціле запитання: «että eihän tässä ole…?» У тексті зазвичай пишуть «ettei» (що не). | покращення |
| vs-kaverit-3 | questions[2].why_uk | Гість просив страву без цибулі, а вона є: «Mä en voi syödä tätä». | Гість просив страву без цибулі, а цибуля в ній є: «Mä en voi syödä tätä». | покращення |
| vs-kaverit-1 | questions[1].prompt_fi | Mikä pääruoka on myös vegaaninen? | Mikä pääruoka on vegaaninen? | покращення |
| vs-kaverit-1 | questions[1].why_uk | Останньою офіціант називає страву з селери й одразу додає, що вона веганська. | Останньою з основних страв офіціант називає стейк із селери й одразу додає, що він веганський. | покращення |
| vs-kaverit-1 | questions[2].options_fi[1] | Kokonaisia uunissa kypsennettyjä perunoita | Kokonaisia uuniperunoita | покращення |
| vs-kaverit-1 | lines[0].meaning_uk | Чи був замовлений столик? | У вас був замовлений столик? | покращення |
| vs-kaverit-2 | situation_uk | Друзі вже вибрали. Один із них не їсть цибулі, ще один передумує вже після замовлення. | Друзі готові замовляти. Один із них має прохання щодо цибулі, а ще один передумує вже після замовлення. | покращення |
| vs-kaverit-2 | questions[0].options_fi[2] | Keittiöstä sipuli on loppunut. | Sipuli on loppunut keittiöstä. | покращення |
| vs-kaverit-2 | own_fi | Olet lounaalla ravintolassa. Tilaa ruoka ja juoma ja kerro, mitä et voi syödä. Muuta sitten mielesi ja vaihda tilaustasi. | Olet lounaalla ravintolassa. Tilaa ruoka ja juoma. Kerro myös, mitä et voi syödä. Muuta sitten mielesi ja pyydä tarjoilijaa vaihtamaan annos toiseen. | покращення |
| vs-kaverit-4 | lines[1].meaning_uk | Так, було цілком смачно, але бракує солі. | Так, було цілком смачно, але не завадило б іще солі. | покращення |
| vs-kaverit-4 | questions[2].why_uk | Через алергію на яблука гість питає про заміну й отримує ванільний мафін. | Через алергію на яблука гість питає про заміну, і йому пропонують ванільний мафін. | покращення |
| vs-kaverit-5 | situation_uk | Гостеві, який уже чекав на нову порцію, приносять не той напій. Друзі радять щось сказати. | Гість уже раз чекав на нову порцію, а тепер щось не так і з напоєм. Друзі радять про це сказати. | покращення |
| vs-kaverit-5 | questions[1].options_fi[2] | Hän olisi saanut vatsakipua. | Hänen vatsansa olisi tullut kipeäksi. | покращення |
| vs-kaverit-5 | questions[2].evidence_fi | hyvitetään tätä tapahtunutta sulle | hyvitetään tätä tapahtunutta sulle sitten siinä loppulaskussa | покращення |
| vs-kaverit-5 | own_fi | Ravintolassa on tapahtunut jo kaksi virhettä. Kerro tarjoilijalle kohteliaasti, mitä on tapahtunut ja mitä toivot. | Olet ravintolassa, ja tilauksessasi on ollut jo kaksi virhettä. Kerro tarjoilijalle kohteliaasti, mitä on tapahtunut ja mitä toivot. | покращення |
| vs-kaverit-6 | lines[1].note_uk | «Tota» на початку репліки нічого не означає: людина пом'якшує те, що скаже далі. | «Tota» (tuota) на початку репліки — слово-пауза, як наше «е-е» чи «ну»: воно пом'якшує те, що буде далі. | покращення |
| vs-pariskunta-1 | focus_uk | Назвати бронювання, сказати про алергію й попросити пораду | Сказати про бронювання й алергію та попросити поради | покращення |
| vs-pariskunta-2 | focus_uk | Попросити пояснити й погодити вибір удвох | Розпитати про страви й погодити вибір удвох | покращення |
| vs-pariskunta-2 | questions[1].why_uk | В одного з гостей алергія на рибу, а в основній страві — лосось. | Ще на початку вечора один із гостей сказав, що має алергію на рибу, а тут в основній страві — лосось. | покращення |
| vs-pariskunta-2 | lines[0].note_uk | — | «Kertoo» тут не «розповідає», а розмовна вимова інфінітива «kertoa». | покращення |
| vs-pariskunta-2 | own_fi | Olet ravintolassa ystäväsi kanssa. Kysy tarjoilijalta, mitä yksi annos sisältää. Kerro, mistä pidät enemmän, ja tilaa teille ruoka ja juoma. | Olet ravintolassa ystäväsi kanssa. Kysy tarjoilijalta, mitä yksi annos sisältää. Vertaa sitä toiseen annokseen ja tilaa teille molemmille ruoka ja juoma. | покращення |
| vs-pariskunta-3 | lines[0].meaning_uk | Я теж уже не подужаю. | Я теж більше не подужаю (їсти). | покращення |
| vs-pariskunta-3 | lines[1].standard_fi | Mutta me voisimme ottaa laskun varmaan nyt. | Mutta me voisimme varmaan ottaa laskun nyt. | покращення |
| vs-pariskunta-3 | lines[1].meaning_uk | Але ми, мабуть, узяли б уже рахунок. | Але ми, мабуть, узяли б зараз рахунок. | покращення |
| vs-pariskunta-3 | lines[1].note_uk | Після розмовного «me voitais» кажуть «lasku», а після «me voisimme» — «laskun». | «Voitais» — форма пасиву, тому після неї «lasku» без -n. Після «me voisimme» — «laskun». | покращення |
| vs-pariskunta-3 | lines[2].standard_fi | Minä en oikein tunne hyvin tätä seutua. | Minä en tunne tätä seutua oikein hyvin. | покращення |
| vs-pariskunta-3 | questions[2].why_uk | Два меню й пляшка вина разом — 95,50. | Два меню й пляшка вина разом — 95,50 євро. | покращення |
| vs-pariskunta-4 | questions[0].evidence_fi | jotain kivaa baaria | jotain kivaa baaria? Johon mennä jatkaan iltaa, jossa olis vaikka livemusiikkia | покращення |
| vs-pariskunta-4 | questions[2].prompt_fi | Missä paikka on? | Missä baari on? | покращення |
| vs-pariskunta-4 | lines[1].meaning_uk | Куди піти продовжити вечір, де була б, скажімо, жива музика. | Такий, куди можна піти продовжити вечір і де була б, скажімо, жива музика. | покращення |
| vs-pariskunta-4 | own_fi | Olet kaupungissa, jota et tunne. Kysy tarjoilijalta, missä lähellä on mukava kahvila. Neuvo sitten tie ystävällesi, joka on vielä ravintolan ovella. | Olet ravintolassa kaupungissa, jota et tunne hyvin. Kysy tarjoilijalta, onko lähellä mukavaa kahvilaa. Neuvo sitten tie sinne ystävällesi, joka odottaa ravintolan ovella. | покращення |
| vs-perhe-1 | questions[1].why_uk | «Vapautuu kohta» — скоро звільниться. | «Vapautuu just kohta» — от-от звільниться. | покращення |
| vs-perhe-1 | lines[0].meaning_uk | Ви довго йшли пішки? | Ви пройшли пішки довгий шлях? | покращення |
| vs-perhe-1 | lines[1].meaning_uk | Я намагаюся зробити своє харчування більш веганським. | Я намагаюся змінити своє харчування на більш веганське. | покращення |
| vs-perhe-2 | title_uk | Що входить в обід? | Що входить у ціну обіду? | покращення |
| vs-perhe-2 | lines[1].meaning_uk | А можеш трохи більше розповісти про сьогоднішні обіди? | Але чи можеш ти розповісти трохи більше про сьогоднішні обіди? | покращення |
| vs-perhe-3 | focus_uk | Сказати, яка страва потрібна, і попросити пораду | Сказати, яка страва тобі підходить, і попросити поради | покращення |
| vs-perhe-3 | questions[1].evidence_fi | vuohenjuustosalaatti ja se on myös gluteeniton | Meidän kevyin ruoka on toi vuohenjuustosalaatti ja se on myös gluteeniton | покращення |
| vs-perhe-3 | questions[2].why_uk | «Omppu» — розмовне слово для «omena». | «Omppu» — розмовне слово замість «omena» (яблуко). | покращення |
| vs-perhe-3 | lines[1].meaning_uk | І ще моя їжа має бути без глютену. | І ще моя їжа мала б бути без глютену. | покращення |
| vs-perhe-3 | lines[1].note_uk | З присвійним закінченням -ni форма «ruokani» однакова для «моя їжа» і «моєї їжі». | «Mun ruuan» — це «ruokani»: перед присвійним -ni закінчення родового -n зникає, тож форма та сама, що й «моя їжа». | покращення |
| vs-perhe-4 | lines[0].standard_fi | Mutta tuosta minä en hirveästi tykännyt. | Mutta tuosta minä en hirveästi pitänyt. | покращення |
| vs-perhe-4 | lines[1].standard_fi | Joo, minäkin tykkäsin siitä. | Kyllä, minäkin pidin siitä. | покращення |
| vs-perhe-4 | lines[1].meaning_uk | Так, мені воно теж сподобалося. | Так, мені це теж сподобалося. | покращення |
| vs-perhe-4 | lines[2].standard_fi | Minusta hunaja ja vuohenjuusto makuina sopivat tosi hyvin yhteen. | Minusta hunaja ja vuohenjuusto makuina sopivat todella hyvin yhteen. | покращення |
| vs-perhe-5 | questions[2].options_fi[1] | Haluaa, mutta vasta kotona. | Haluaa, mutta vasta jälkiruuan kanssa. | покращення |
| vs-perhe-5 | lines[0].meaning_uk | Привіт, чи смачно було? | Привіт! Вам смакувало? | покращення |
| vs-perhe-5 | lines[0].note_uk | — | «Maistuko» тут — минулий час «maistuiko»: у розмові -i- минулого часу часто випадає. | покращення |
| vs-perhe-5 | lines[1].meaning_uk | Я б теж узяв (узяла) кави, а можна мені до неї вівсяного молока? | Я б теж узяв (узяла) кави, але чи можна мені до неї вівсяного молока? | покращення |
| vs-perhe-5 | own_fi | Tilaa jälkiruoka ja kahvi. Kerro, miten juot kahvisi. Kysy myös, sopiiko jälkiruoka sinulle, jos sinulla on allergia tai erityisruokavalio. | Olet kahvilassa. Tilaa jälkiruoka ja kahvi ja kerro, miten juot kahvisi. Jos sinulla on allergia tai erityisruokavalio, kysy myös, sopiiko jälkiruoka sinulle. | покращення |
| vs-perhe-6 | focus_uk | Заплатити частинами, подякувати й похвалити | Сказати, чим платиш, подякувати й похвалити | покращення |
| vs-perhe-6 | situation_uk | Тато просить рахунок і платить двома способами, а бабуся ділиться враженням. | Тато просить рахунок і платить двома способами, а бабуся ділиться враженнями. | покращення |
| vs-perhe-6 | lines[0].note_uk | Після розмовного «saataisko me» кажуть «lasku», а після «saisimmeko» — «laskun». | «Saataisko» — форма пасиву, тому після неї «lasku» без -n. Після «saisimmeko» — «laskun». | покращення |
| (file) | instructions_uk | Відкрий сцену на YouTube, вибери відповіді, а тоді звір їх із текстом розмови. Далі запиши кілька реплік стандартною мовою і скажи своє. Через 7 днів — ті самі репліки з пам'яті. | Відкрий сцену на YouTube, вибери відповіді, а тоді звір їх із текстом розмови. Далі запиши дві-три репліки стандартною фінською і скажи своє в новій ситуації. Через 7 днів — ті самі репліки з пам'яті. | покращення |
| (file) | source.changes | The three printed scripts are cut into 16 scenes at the times of the publisher's own questions; their words, slips of spelling included, are unchanged. Questions, standard forms, translations and own situations are ours, under the same licence. | The three printed scripts are cut into 16 scenes at the time stamps of the publisher's own questions; their words, slips of spelling included, are unchanged. The questions, standard-Finnish wordings, Ukrainian translations, notes, glosses and speaking tasks are ours, under the same licence. | покращення |

## Сцени: пояснені слова (40)

| Сцена | Було | Стало |
|---|---|---|
| vs-kaverit-1 | suppilovahverokastikkeella · із соусом із лисичок трубчастих · suppilovahvero — лисичка трубчаста (гриб) | suppilovahverokastikkeella · із соусом із трубчастих лисичок · suppilovahvero — трубчаста лисичка (гриб) |
| vs-kaverit-1 | — | paahdettuja · запечені · paahdettu — запечений, підсмажений |
| vs-kaverit-1 | — | hetken kuluttua · за хвилинку, трохи згодом |
| vs-kaverit-2 | annoksessa · у порції · annos — порція, страва | annoksessa · у страві, у порції · annos — порція, страва |
| vs-kaverit-2 | — | kuplavettä · газованої води · kuplavesi — газована вода |
| vs-kaverit-2 | — | riittää · вистачить, досить · riittää — вистачати |
| vs-kaverit-3 | sisällä · містять (у запереченні: eivät sisällä — не містять) · sisältää — містити | eivät sisällä · не містять · sisältää — містити |
| vs-kaverit-3 | — | lattialle · на підлогу · lattia — підлога |
| vs-kaverit-4 | — | maistunut · смакувала · maistua — смакувати |
| vs-kaverit-4 | — | kaipais · не завадило б · kaivata — потребувати, сумувати |
| vs-kaverit-5 | — | vatsakivun · болю в животі · vatsakipu — біль у животі |
| vs-kaverit-5 | — | tarkempia · уважніші · tarkka — уважний, точний |
| vs-kaverit-6 | piikkiin · на рахунок закладу: mennä talon piikkiin — за рахунок закладу | talon piikkiin · за рахунок закладу · piikki — тут: рахунок у закладі (розмовне) |
| vs-kaverit-6 | — | kuittia · чека · kuitti — чек |
| vs-kaverit-6 | — | lupasin · я обіцяв (обіцяла) · luvata — обіцяти |
| vs-pariskunta-1 | — | suosittelisit · ти порадив (порадила) би · suositella — радити, рекомендувати |
| vs-pariskunta-1 | — | viikoittain · щотижня |
| vs-pariskunta-2 | nyhtökauraa · рваного вівса (замінник м'яса) · nyhtökaura — рослинний замінник м'яса з вівса | nyhtökauraa · вівсяного замінника м'яса · nyhtökaura — рослинний замінник м'яса з вівса |
| vs-pariskunta-2 | senttiä · сантилітрів (розмовне про вино) | senttiä · сантилітрів · sentti — тут: сантилітр (розмовне, про напої) |
| vs-pariskunta-2 | — | valkkarista · біле вино · valkkari — біле вино (розмовне), valkoviini |
| vs-pariskunta-2 | — | punkusta · червоне вино · punkku — червоне вино (розмовне), punaviini |
| vs-pariskunta-3 | — | Bisselle · на пиво · bisse — пиво (розмовне) |
| vs-pariskunta-3 | — | vapaataki · ще й вихідний · vapaa — вихідний, вільний час |
| vs-pariskunta-4 | kadunkulmasta · від рогу вулиці · kadunkulma — ріг вулиці | kadunkulmasta · на розі вулиці (там повернути) · kadunkulma — ріг вулиці |
| vs-pariskunta-4 | — | käännytte · ви повернете · kääntyä — повертати |
| vs-pariskunta-4 | — | vastapäätä · навпроти |
| vs-perhe-1 | — | kastua · намокнути · kastua — намокати |
| vs-perhe-1 | — | ruokavaliota · харчування · ruokavalio — харчування, дієта |
| vs-perhe-2 | — | kuuluu · входить · kuulua — належати, входити |
| vs-perhe-2 | — | erikseen · окремо |
| vs-perhe-2 | — | annosta · порцію · annos — порція, страва |
| vs-perhe-3 | — | lisäks · крім (риби), на додачу · lisäksi — крім, на додачу |
| vs-perhe-3 | — | omppumehua · яблучного соку · omppumehu — яблучний сік (розмовне), omenamehu |
| vs-perhe-4 | — | hirveesti · дуже, аж так · hirveästi — страшенно, дуже |
| vs-perhe-4 | — | kans · теж · kanssa — тут: теж (розмовне) |
| vs-perhe-5 | hoidan · я подбаю, зроблю · hoitaa — дбати, залагоджувати | hoidan · я подбаю, займуся · hoitaa — дбати, залагоджувати |
| vs-perhe-5 | — | gluteenittomaks · як страва без глютену · gluteeniton — без глютену |
| vs-perhe-6 | päivänjatkoa · гарного дня: hyvää päivänjatkoa | päivänjatkoa · гарного дня (побажання) · hyvää päivänjatkoa — гарного дня! |
| vs-perhe-6 | — | aion · я збираюся · aikoa — збиратися, мати намір |
| vs-perhe-6 | — | kuittia · чека · kuitti — чек |

## Сцени: прийняті варіанти реплік (25 списків)

| Сцена | Репліка | Прибрано | Додано варіантів | Змінено зразок |
|---|---|---|---|---|
| vs-kaverit-1 | 1 | — | 0 | ні |
| vs-kaverit-1 | 3 | — | 4 | ні |
| vs-kaverit-2 | 1 | — | 2 | ні |
| vs-kaverit-3 | 2 | — | 0 | так |
| vs-kaverit-4 | 1 | — | 0 | так |
| vs-kaverit-5 | 1 | Ei kun minulle piti tulla teetä. | 1 | так |
| vs-kaverit-5 | 3 | — | 21 | ні |
| vs-pariskunta-1 | 1 | — | 10 | ні |
| vs-pariskunta-2 | 1 | — | 2 | ні |
| vs-pariskunta-2 | 3 | — | 4 | ні |
| vs-pariskunta-3 | 1 | — | 4 | ні |
| vs-pariskunta-3 | 2 | — | 4 | так |
| vs-pariskunta-3 | 3 | — | 6 | так |
| vs-pariskunta-4 | 1 | — | 4 | ні |
| vs-pariskunta-4 | 2 | — | 4 | ні |
| vs-perhe-1 | 1 | — | 0 | ні |
| vs-perhe-1 | 2 | — | 0 | ні |
| vs-perhe-1 | 3 | Minulla on taas ihan hirveä nälkä.<br>Minulla on taas aivan hirveä nälkä. | 0 | ні |
| vs-perhe-3 | 2 | — | 4 | ні |
| vs-perhe-4 | 1 | — | 4 | так |
| vs-perhe-4 | 2 | Joo, minä tykkäsin siitä kanssa. | 9 | так |
| vs-perhe-4 | 3 | — | 18 | так |
| vs-perhe-5 | 2 | Minä ottaisin kanssa kahvia, mutta saisinko siihen kauramaitoa?<br>Minä ottaisin kanssa kahvia, mutta saisinko siihen kaurajuomaa?<br>Minä ottaisin kanssa kahvia, mutta saisinko minä siihen kauramaitoa?<br>Minä ottaisin kanssa kahvia, mutta saisinko minä siihen kaurajuomaa? | 4 | ні |
| vs-perhe-6 | 1 | — | 1 | ні |
| vs-perhe-6 | 3 | — | 0 | ні |

## Місії до відео (10)

| Місія | Поле | Було | Стало | Вид |
|---|---|---|---|---|
| ytm-haastattelun-loppuosa | title_uk | Співбесіда: зарплата, запитання, початок роботи | Співбесіда: заключна частина | помилка |
| ytm-haastattelun-loppuosa | mission.transfer_prompt_fi | Olet työhaastattelussa, etkä ymmärtänyt yhtä kysymystä. Pyydä haastattelijaa selittämään se toisin sanoin. Kysy sitten työvuoroista ja kerro, milloin voit aloittaa työt. | Olet työhaastattelussa etkä ymmärrä yhtä kysymystä. Pyydä haastattelijaa selittämään se toisin sanoin. Kysy sitten työvuoroista ja kerro, milloin voit aloittaa työt. | помилка |
| ytm-haastattelun-loppuosa | source_note_uk | Відео відкривається на YouTube; застосунок його не копіює й не вбудовує. За назвою, у цій версії є субтитри: першого разу спробуй на них не дивитися. Межі частини взято з курсу видавця, час приблизний. | Відео відкривається на YouTube; застосунок його не копіює й не вбудовує. Судячи з назви, у цій версії є субтитри: першого разу спробуй на них не дивитися. Межі частини взято з курсу видавця, час приблизний. | покращення |
| ytm-haastattelun-loppuosa | mission.reflection_uk | Подивися цю частину ще раз, тепер із субтитрами. У своєму курсі видавець питає тут про незрозуміле запитання, зарплату, запитання до роботодавця й дату початку роботи. Що з цього ти почув(ла)? Випиши одну фразу, яку можна сказати на власній співбесіді. | Подивися цю частину ще раз, тепер із субтитрами. У курсі видавця до неї є чотири теми: що робити, коли запитання незрозуміле, зарплата, запитання до роботодавця і початок роботи. Які з них ти почув(ла)? Випиши одну фразу, яку можна сказати на власній співбесіді. | покращення |
| ytm-haastattelun-loppuosa | mission.delayed_recall_prompt_fi | Viikon kuluttua: ajattele työtä, jota voisit hakea. Kysy ilman videota haastattelijalta kolme asiaa työstä ja kerro, millaista palkkaa toivot. | Viikon kuluttua: valitse työ, jota voisit hakea. Kysy ilman videota haastattelijalta kolme asiaa työstä ja kerro, millaista palkkaa toivot. | покращення |
| ytm-miksi-opiskella-suomea | title_uk | Навіщо вчити фінську | Навіщо вчити фінську? | покращення |
| ytm-miksi-opiskella-suomea | source_note_uk | Відео відкривається на YouTube; застосунок його не копіює й не вбудовує. За назвою, у цій версії є субтитри: першого разу спробуй на них не дивитися. | Відео відкривається на YouTube; застосунок його не копіює й не вбудовує. Судячи з назви, у цій версії є субтитри: першого разу спробуй на них не дивитися. | покращення |
| ytm-miksi-opiskella-suomea | mission.independent_prompt_fi | Katso video kerran. Miksi suomea kannattaa opiskella? Kirjoita kaksi syytä, jotka kuulit videossa. Mainitse vain kuulemasi tiedot. | Katso video kerran. Miksi suomea videon mukaan kannattaa opiskella? Kirjoita yksi tai kaksi syytä. Mainitse vain kuulemasi syyt. | покращення |
| ytm-miksi-opiskella-suomea | mission.reflection_uk | Подивися ще раз, тепер із субтитрами, і перевір свої дві причини. Випиши одне речення, яке пояснює причину (підказка: «koska», «jotta», «siksi»). Потім заміни в ньому причину на свою. | Подивися ще раз, тепер із субтитрами, і перевір, що ти записав(ла). Випиши одне речення, яке пояснює причину (допоможуть слова «koska», «jotta», «siksi»). Потім заміни в ньому причину на свою. | покращення |
| ytm-miksi-opiskella-suomea | mission.delayed_recall_prompt_fi | Viikon kuluttua: kerro ilman videota, missä tilanteessa suomen kielestä on ollut sinulle eniten hyötyä. | Viikon kuluttua: kerro ilman videota kaksi syytä opiskella suomea ja yksi tilanne, jossa suomen kielestä on ollut sinulle hyötyä. | покращення |
