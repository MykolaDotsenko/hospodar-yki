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
