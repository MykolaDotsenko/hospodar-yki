# Реальні фінські фотографії для навчання A1.3–B1.1

**Бінарний імпорт завершено (8/8 JPG):** [SHA-256 та метадані фактичних файлів](available.json). Усього 1 564 380 байтів (усі вісім файлів). Статус учительського рецензування — pending. Не плутати перевірку технічної цілісності з перевіркою мовного рівня.

Партія 1, 2026-10-23: чотири відокремлені сюжети — **kauppatori**, **kauppa/kassa**, **kerrostalo**, **bussipysäkki**. Джерело й ліцензію перевірено на сторінці Wikimedia Commons кожного оригіналу. Усі чотири — **CC BY-SA 4.0**. До появи фізичних JPG, маніфест [sources.json](sources.json) позначає тільки кандидатів, а [available.json](available.json) — лише перевірені файли. Для offline-ready потрібні Git blob, SHA256, розміри, manifest і реальна валідація.

| Навчальна ситуація | Знайдене джерело | Автор / ліцензія |
| --- | --- | --- |
| shopping | [Turun kauppatori / Market Square, Turku](https://commons.wikimedia.org/wiki/File:Market_Square,_Turku.jpg) | Elias Ojala, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| shopping | [S-market — supermarket in Finland](https://commons.wikimedia.org/wiki/File:Cashes_in_S-market.jpg) | Abel111222, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| housing | [Apartment building in Kerava, Finland](https://commons.wikimedia.org/wiki/File:Apartment_building_by_Porvoonkatu_in_Kerava,_Finland,_2022_April.jpg) | Simo Räsänen (Ximonic), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| travel | [Bus stop on Pohjantie in Espoo](https://commons.wikimedia.org/wiki/File:Pohjantie_with_bus_stop_on_a_sunny_afternoon_in_August_2025.jpg) | JIP, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |

**Правила:** зображення зберігаються як JPG-версія до 960 px, з відповідною ліцензією CC BY-SA 4.0 (у Wikimedia — перетворений thumbnail), обов'язковими credit + source URL і інформацією про зміни; не відривати attribution від відтворення картинки. Кожен сюжет має оригінальне фінське запитання в [image-led tasks](../../../learning/exercises/a1/image-led/lessons.json), alt для FI/UK та статус `teacher_review=pending`. Фото **не** є YKI завданнями й не використовуються як приховані відповіді в EXAM.

**Імпорт:** `python3 -m pip install 'Pillow==11.3.0'; python3 scripts/import_licensed_pictures.py; python3 scripts/validate_visual_assets.py --require-pictures`. Автоматизований GitHub Actions імпортер запускатиметься лише в цій внутрішній review-гілці з вузьким дозволом на коміт перевірених зображень.

## Партія 2 — чотири нові сюжети (23.10.2026)

**Фактичний результат PR:** усі 4 нові фото збережені як JPEG у Git та перевірені за SHA-256 і розмірами; у [available.json](available.json) рівно 8 записів зі станом `verified_binary`. Джерельний список ніколи сам по собі не є доказом фізичного файлу.

| Рівень | Фото (точна сторінка Commons) | Автор, ліцензія | Сценарій уроку |
| --- | --- | --- | --- |
| A2.1–B1.1 | [Головна бібліотека Турку, всередині](https://commons.wikimedia.org/wiki/File:Turun_kaupunginkirjasto_sis%C3%A4lt%C3%A4_2018.jpg) | Vilho Verkkotoimitus, CC BY-SA 4.0 | Пошук книги, прострочення позики, запит на допомогу |
| A2.2–B1.1 | [Салон поїзда InterCity](https://commons.wikimedia.org/wiki/File:Interior_of_InterCity_train_from_Helsinki_to_H%C3%A4meenlinna.jpg) | JIP, CC BY-SA 4.0 | Місце у вагоні, запізнення, повідомлення другові |
| B1.1 | [Медичний центр Maunula](https://commons.wikimedia.org/wiki/File:Maunulan_terveysasema.jpg) | Ppntori, CC BY-SA 4.0 | Попросити запис, пояснити симптоми, перенести час прийому |
| A1.3–A2.1 | [Кафе Qwensel, Турку](https://commons.wikimedia.org/wiki/File:Qwenselin_kahvila.jpg) | Vilho Verkkotoimitus, CC BY-SA 4.0 | Замовлення, ввічливе прохання, виправлення замовлення |

**Ліцензія кожної фотографії:** [Creative Commons Attribution–ShareAlike 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Права не поширюються автоматично на сторонні матеріали. У застосунку показувати автора, першоджерело, ліцензію й повідомлення, що наявний JPEG є зменшеним thumbnail без інших змін.

Усі чотири [нові завдання](../../../learning/exercises/a1/image-led/lessons.json) — авторські, зі спершу незалежною відповіддю, відкладеними підказками, письмовим/усним перенесенням у нову ситуацію. **Викладацька перевірка не проведена; автоматичне оцінювання письма/говоріння заборонено.**


## Партія 3 — пошуковий раунд 19.12.2026 (14 сюжетів)

Фото знайдено й завантажено в пошуковому раунді [19.12.2026](../../../sources/audio/SEARCH-ROUND-2026-12-19.md): ліцензію кожного файлу прочитано з його сторінки Commons, кожне фото переглянуто у повному розмірі й звірено з описом. Ліцензії: CC0, CC BY 2.0/4.0, CC BY-SA 3.0/4.0 — у застосунку завжди показано автора, джерело й посилання саме на ту ліцензію (перевіряє `scripts/validate_visual_assets.py`). Кожне фото має власну фото-місію; тексти перевірив окремий мовний редактор-ШІ ([раунд 2026-12-19-media](../../../learning/editor-check-2026-12-19-media.md)), не викладач S2.

| Рівень | Фото (сторінка Commons) | Автор, ліцензія | Місія: назва в списку й перше завдання |
| --- | --- | --- | --- |
| A2.1 | [Pysäkkikyltit, Kaupin kampus, Tampere / Tram and bus stop signs, Tampere](https://commons.wikimedia.org/wiki/File:Kaupin-kampus-stop.jpg) | Osmo Lundell, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Зупинка трамвая й автобуса: Mitä kylteissä lukee? Millä sinä menet kouluun tai töihin? |
| A2.2 | [Raitiovaunu Hämeenkadulla, Tampere / Tram on Hämeenkatu, Tampere](https://commons.wikimedia.org/wiki/File:Raitiovaunu_Hämeenkadulla.jpg) | kallerna, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Трамвай узимку: Minne raitiovaunu menee? Miten sinä liikut kaupungissa talvella? |
| A1.3 | [Raitiovaunu linjalla 13, Helsinki / Tram on line 13, Helsinki](https://commons.wikimedia.org/wiki/File:Tram_line_13_(Kalasatama–Pasila)_in_Helsinki,_Finland,_2024_August.jpg) | Tuula Sipilä, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Трамвай улітку: Millainen raitiovaunu on? Mikä sen numero on? |
| A2.2 | [Apteekki kävelykadulla, Oulu / Pharmacy in Oulu](https://commons.wikimedia.org/wiki/File:Rotuaarin_Apteekki_Kauppurienkatu_9_Oulu_20260201.jpg) | Estormiz, [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | Вітрина на вулиці: Mikä liike kuvassa on? Mitä sieltä voi ostaa? |
| A2.1 | [Pullonpalautusautomaatit kaupassa, Turku / Bottle return machines, Turku](https://commons.wikimedia.org/wiki/File:Pullonpalautus_-_bottles_return.jpg) | Miriginger, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Автомати в магазині: Mitä tällä automaatilla tehdään? Mitä lapussa lukee? |
| B1.1 | [Terveys- ja hyvinvointikeskus ja Kela, Vuosaari / Health and welfare centre with Kela office, Helsinki](https://commons.wikimedia.org/wiki/File:Vuosaaren_terveys-_ja_hyvinvointikeskus_-_Helsinki_-_1.jpg) | Paju~commonswiki, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | Будинок служб у Вуосаарі: Mitä palveluja tässä talossa on? Missä asioissa tarvitset niitä? |
| B1.1 | [Sairaalan päivystys, Jyväskylä / Hospital emergency entrance, Jyväskylä](https://commons.wikimedia.org/wiki/File:Nova_-_päivystys.jpg) | Tiia Monto, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | Біля входу до лікарні: Mikä paikka tämä on? Milloin menet päivystykseen ja milloin terveysasemalle? |
| A2.2 | [Kerrostalojen jätepiste, Tampere / Waste point of a housing area, Tampere](https://commons.wikimedia.org/wiki/File:MolokDomino_Lentävänniemi_2.jpg) | Annhh, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Подвір'я багатоквартирного будинку: Mitä näet talon pihalla? Mitä jätteitä sinun taloyhtiössäsi lajitellaan? |
| A2.1 | [Lajittelupiste metsän reunassa, Jyväskylä / Waste sorting point, Jyväskylä](https://commons.wikimedia.org/wiki/File:Waste_bins_in_Jyväskylä.jpg) | Tiia Monto, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | Контейнери для сортування: Mitä astioissa lukee? Mihin astiaan laitat vanhan sanomalehden? |
| A2.2 | [Kierrätyspiste pysäköintihallissa, Helsinki / Recycling point in a parking hall, Helsinki](https://commons.wikimedia.org/wiki/File:Prisma-Viikki-kierrätysjakeet-2023.jpg) | Aatu Dorochenko, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Пункт приймання вторсировини: Mitä tähän kierrätyspisteeseen voi viedä? Missä se on? |
| B1.1 | [Ekopiste lentoaseman edessä, Rovaniemi / Recycling point at Rovaniemi Airport](https://commons.wikimedia.org/wiki/File:Recycling_at_EFRO_20100924.jpg) | Jann Kuusisaari, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | Урни під навісом: Missä tämä kierrätyspiste on? Miksi siinä on monta roska-astiaa? |
| B1.1 | [Poliisitalo Malmilla, Helsinki / Police station in Malmi, Helsinki](https://commons.wikimedia.org/wiki/File:Malmin_poliisitalo_Malminkaarelta_2026.jpg) | Kotivalo, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Цегляний будинок у Мальмі: Mikä rakennus kuvassa on? Mitä asioita poliisiasemalla voi hoitaa? |
| B1.2 | [Äänestyspaikka päiväkodissa, Oulu / Polling station, Oulu](https://commons.wikimedia.org/wiki/File:Polling_station_Allitie_3_Oulu_20230402.jpg) | Estormiz, [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | Табличка біля воріт: Mihin kyltti neuvoo? Mitä tässä rakennuksessa tapahtuu vaalipäivänä? |
| A2.2 | [Ilolan koulu, Vantaa / Ilola school, Vantaa](https://commons.wikimedia.org/wiki/File:Ilola_school_main_building_in_Ilola,_Vantaa,_Finland,_2022_May.jpg) | Ximonic (Simo Räsänen), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Школа: Millainen rakennus kuvassa on? Missä sinä olet opiskellut? |


## Партія 4 — 20.12.2026 (три джерела)

| Фото | Автор | Ліцензія |
| --- | --- | --- |
| [Apteekki ja kioski](https://commons.wikimedia.org/wiki/File:Apteekki_&_R-kioski_-_Kärkölä.jpg) | Abel111222 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [Kelan toimitalo](https://commons.wikimedia.org/wiki/File:Kela_welfare_authority_palace_in_Seinäjoki_Finland.jpg) | Kotivalo | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [Voisalmen palvelut](https://commons.wikimedia.org/wiki/File:Voisalmi.jpg) | Mtspts | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |

Загалом 25 фізичних JPEG, перевірених за маніфестом `available.json` (SHA-256, розмір, автор і ліцензія), по одному неоціненому фотоуроку на джерело. Три нові уроки ще не перевірені AI-редактором або S2.

## Партія 5 — побут і культурна спадщина (20.12.2026)

Чотири 960px JPEG, ліцензії CC BY 4.0, CC BY-SA 4.0 та CC BY-SA 3.0. Авторство, точні посилання, SHA-256 та вправи наведено у [пошуковому раунді](../../../sources/audio/SEARCH-ROUND-2026-12-20-EVERYDAY.md), [sources.json](sources.json) і [available.json](available.json).

## Партія 6 — написи й життєві ситуації (22.12.2026)

21 нове фото, разом 51. JPEG 960 px з Wikimedia Commons, без інших змін; для похідної версії діє та сама ліцензія. Автор, ліцензія і дата взяті зі сторінки файлу через Commons API, SHA-256 — у [available.json](available.json). До дозволених ліцензій додано CC BY-SA 2.0 і CC BY 3.0 (обидві відкриті, AGENTS, правило 8). [Запис раунду](../../../sources/audio/SEARCH-ROUND-2026-12-22-PHOTOS.md).

| Рівень | Фото | Автор, ліцензія | Завдання |
| --- | --- | --- | --- |
| A2.1 | [Lappu vesipumpussa, Helsinki](https://commons.wikimedia.org/wiki/File:Sign_on_pump_in_Lauttasaari.jpg) | JIP, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Записка на водяній колонці · ситуація YKI |
| A2.2 | [Käytöstä poistettu penkki, Helsinki](https://commons.wikimedia.org/wiki/File:Benches_taken_out_of_use.jpg) | JIP, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Лавка в торговому центрі |
| B1.1 | [Kyltti saunan pukuhuoneessa, Helsinki](https://commons.wikimedia.org/wiki/File:Sign_in_dressing_room_at_Uusi_Sauna.jpg) | JIP, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Оголошення в роздягальні сауни · ситуація YKI |
| A2.2 | [Sairaalan opaste, Kajaani](https://commons.wikimedia.org/wiki/File:A_guidepost_in_Central_Hospital_of_Kainuu_in_Kajaani.JPG) | Kajaanifoto, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Покажчик біля лікарні · ситуація YKI |
| A2.1 | [Postin pakettiautomaatti, Helsinki](https://commons.wikimedia.org/wiki/File:Posti_parcel_lockers_in_Pasila_railway_station%28Pasilan_Asema%29_2025-12-05.jpg) | Kesäperuna, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Комірки з номерами · ситуація YKI |
| B1.1 | [Polku kerrostalon pihalla](https://commons.wikimedia.org/wiki/File:Merkki_piha-alue.jpg) | Tolstoi21, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Стежка через газон · ситуація YKI |
| B1.2 | [Hämeentien katutyö, Helsinki](https://commons.wikimedia.org/wiki/File:H%C3%A4meentie_street_renovation_in_Helsinki,_Finland,_2019_September.jpg) | Pekka Vyhtinen, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Розкопана вулиця · ситуація YKI |
| A1.3 | [Luokkahuone Vantaankosken koulussa, Vantaa](https://commons.wikimedia.org/wiki/File:Elementary_school_classroom_in_Vantaankoski_school_in_Vantaa,_Finland,_2010.jpg) | Leo-setä, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | Класна кімната |
| A2.1 | [Postinjakaja työssä, Helsinki](https://commons.wikimedia.org/wiki/File:Posti_Group_mail_carrier_in_Helsinki,_Finland,_2019.jpg) | Ilkka Jukarainen, [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) | Помаранчевий візок на вулиці |
| A2.2 | [Terveyskeskuksen opasteet, Järvenpää](https://commons.wikimedia.org/wiki/File:JUST_%28J%C3%A4rvenp%C3%A4%C3%A4n_uusi_sosiaali-_ja_terveyskeskus%29_-_L%C3%A4%C3%A4k%C3%A4rikuja_1_-_P%C3%B6yt%C3%A4alho_-_J%C3%A4rvenp%C3%A4%C3%A4_-_2.jpg) | Paju~commonswiki, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | Покажчики з номерами дверей · ситуація YKI |
| A2.1 | [Lukijoita keskustakirjasto Oodissa, Helsinki](https://commons.wikimedia.org/wiki/File:Oodi_reading.jpg) | Manster323, [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | Люди біля великих вікон |
| A2.1 | [Siivouspäivä puistossa, Helsinki](https://commons.wikimedia.org/wiki/File:Siivousp%C3%A4iv%C3%A4_Vanhassa_kirkkopuistossa_2022_%28202326;%2BG72199%29.jpg) | Pekka Vyhtinen, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Одяг під квітучим деревом |
| B1.2 | [Kirpputori Dallapénpuistossa, Helsinki](https://commons.wikimedia.org/wiki/File:Kirpputori_Dallap%C3%A9npuistossa_%28Helsinki,_2022%29.jpg) | Merja Wesander, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Багато людей у парку |
| A2.2 | [Työmaa Hakamäentien lähellä, Helsinki](https://commons.wikimedia.org/wiki/File:Construction_site_near_Hakam%C3%A4entie_on_a_cloudy_afternoon_in_October_2024.jpg) | JIP, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Жовта машина біля рову |
| A2.2 | [Myyrmäen kirjaston varaushylly, Vantaa](https://commons.wikimedia.org/wiki/File:Interior_of_Myyrm%C3%A4ki_library.jpg) | JIP, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Полиця з табличкою в бібліотеці · ситуація YKI |
| B1.1 | [Puun sorvausta](https://commons.wikimedia.org/wiki/File:Sorvaus.JPG) | SalpausInto, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | Руки біля зеленого верстата |
| B1.2 | [Vanha pyykinkuivausteline, Helsinki](https://commons.wikimedia.org/wiki/File:Old_drying_rack_in_Herttoniemi,_Helsinki,_Finland,_2022_August.jpg) | Safa Hovinen, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | Стара конструкція на скелі |
| A1.3 | [Torikojun tarjous](https://commons.wikimedia.org/wiki/File:Marketplace_offers_%2854174008688%29.jpg) | Henry Söderlund, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | Аркуш на помаранчевій тканині · ситуація YKI |
| A2.2 | [Ei talvikunnossapitoa, Pirkkala](https://commons.wikimedia.org/wiki/File:Ei-talvikunnossapitoa.jpg) | Aleksi Kinnunen, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | Синя табличка на стовпі · ситуація YKI |
| B1.1 | [Suljettu alikulku, Helsinki](https://commons.wikimedia.org/wiki/File:Shortcut_closed_%2853333259657%29.jpg) | Henry Söderlund, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | Жовті таблички на стежці · ситуація YKI |
| B1.1 | [Siirtokehotus, Jyväskylä](https://commons.wikimedia.org/wiki/File:Move_request_sign.JPG) | Antti Leppänen, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Жовта табличка з евакуатором · ситуація YKI |
