# B1–B1+ — шість повних аудіоуроків по 2–3 хв

**Повноцінний оригінальний навчальний контент, а не каталог посилань.**

## ✅ Фактично збережені довгі треки — 21.10.2026

Перевірено в гілці `main`: **6 синтетичних сучасних уроків по 2 хв 23 с із повними TXT-транскриптами, 12-блоковими WebVTT субтитрами та 24 питаннями**. Всі OGG, TXT і VTT фізично присутні в GitHub.

| Фінська історія | Аудіо | Транскрипт | Субтитри |
|---|---|---|---|
| Vesikatko ja huoltokäynti | [OGG](../../../../assets/audio/long/b1/b1long-01-vesikatko-ja-huoltokaynti.ogg) | [TXT](../../../../assets/audio/long/b1/b1long-01-vesikatko-ja-huoltokaynti.txt) | [VTT](../../../../assets/audio/long/b1/b1long-01-vesikatko-ja-huoltokaynti.vtt) |
| Kurssi, joka sopii työvuoroihin | [OGG](../../../../assets/audio/long/b1/b1long-02-kurssi-ja-tyovuorot.ogg) | [TXT](../../../../assets/audio/long/b1/b1long-02-kurssi-ja-tyovuorot.txt) | [VTT](../../../../assets/audio/long/b1/b1long-02-kurssi-ja-tyovuorot.vtt) |
| Kun verkkokaupan tilaus meni pieleen | [OGG](../../../../assets/audio/long/b1/b1long-03-verkkokaupan-palautus.ogg) | [TXT](../../../../assets/audio/long/b1/b1long-03-verkkokaupan-palautus.txt) | [VTT](../../../../assets/audio/long/b1/b1long-03-verkkokaupan-palautus.vtt) |
| Muuttunut bussireitti | [OGG](../../../../assets/audio/long/b1/b1long-04-muuttunut-bussireitti.ogg) | [TXT](../../../../assets/audio/long/b1/b1long-04-muuttunut-bussireitti.txt) | [VTT](../../../../assets/audio/long/b1/b1long-04-muuttunut-bussireitti.vtt) |
| Yhteinen piha, yhteinen päätös | [OGG](../../../../assets/audio/long/b1/b1long-05-taloyhtion-pihatalkoot.ogg) | [TXT](../../../../assets/audio/long/b1/b1long-05-taloyhtion-pihatalkoot.txt) | [VTT](../../../../assets/audio/long/b1/b1long-05-taloyhtion-pihatalkoot.vtt) |
| Uusi harrastus ja parempi arki | [OGG](../../../../assets/audio/long/b1/b1long-06-uimahallin-uusi-ryhma.ogg) | [TXT](../../../../assets/audio/long/b1/b1long-06-uimahallin-uusi-ryhma.txt) | [VTT](../../../../assets/audio/long/b1/b1long-06-uimahallin-uusi-ryhma.vtt) |

**Також 1 повний людський MP3 2:38,6:** [Todellinen prinsessa](../../../../assets/audio/human/short-stories/todellinen-prinsessa-cygnaeus.mp3), диктор Cygnaeus, і [повний фінський друкований текст](../../../../assets/audio/human/short-stories/todellinen-prinsessa-original-text-fi.txt) за Project Gutenberg. Запис історичної казки — **B1+/B2, літературна фінська**, не приклад сучасного YKI. Друкований текст не є синхронізованими субтитрами; можливий вступ/відмінності в читанні.

**Уся бібліотека: 545 аудіофайлів** (станом на 23.12.2026) — [assets/audio/library.json](../../../../assets/audio/library.json). Перевірка тривалості та хешів 6 нових OGG пройшла в workflow збірки.



- [course-lessons-v1.json](course-lessons-v1.json): 3 записи рівня B1+ для курсу за темами (22.12.2026) — як змінюють прізвище (радіорозмова), однокімнатна чи кімната у спільному житлі, що сказати на розмові про розвиток на роботі. Тривалість 142–153 с, по 4 питання, у кожного — цитата «де це сказано». Один синтетичний голос на всі ролі; на слух ніхто не перевіряв. Збірка й перевірка: [scripts/render_course_listening.py](../../../../scripts/render_course_listening.py) (`--check` у CI).
  26.12.2026 додано шість коротких записів A2.1–A2.2 (велосипед, кіт, поїздка групи, кава з тортом, поїздка на роботу разом, обмін одягом) — запас для блоку курсу, що підлаштовується; по 3 питання, вичитка — [раунд `2026-12-26-lisa`](../../../editor-check-2026-12-26-lisa.md).
- [human-novellas-v1.json](human-novellas-v1.json): 20 уроків A2.2–B1+ на [новелах простою фінською](../../../../assets/audio/human/selkonovellit/manifest.json), які читає людина (CC BY-SA 4.0, 23.12.2026): 108 питань із цитатами, завдання «Тепер ти». Слова пояснено в [listening-glosses-v1.json](listening-glosses-v1.json); перевірка — [validate_human_novellas.py](../../../../scripts/validate_human_novellas.py).
- [human-talk-v1.json](human-talk-v1.json): 31 урок B1–B2.1 на уривках трьох справжніх розмов (23.12.2026): [троє викладачів фінської](../../../../assets/audio/human/tamk-keskustelu/manifest.json) (15, CC BY 4.0), [справи в інтернеті](../../../../assets/audio/human/sotepeda-digitaidot/manifest.json) (6, CC BY-SA 4.0), [дім зустрічей у Тампере](../../../../assets/audio/human/miestamo-mattila/manifest.json) (10, CC BY-SA 4.0). 99 питань із цитатами, пари «так кажуть — так пишуть», завдання «Тепер ти». Поле `scene_uk` каже перед слуханням, хто говорить і про що. Текст розмов склали програми розпізнавання; на слух його ніхто не звіряв. Перевірка — [validate_human_talk.py](../../../../scripts/validate_human_talk.py).
- [listening-glosses-v1.json](listening-glosses-v1.json): пояснені слова в текстах усіх записів, з яких вчаться, — по 5–8 на запис, лише після власних відповідей. 23.12.2026 додано 21 набір (158 слів): записи тем, два довідкові записи й казка.
- [source-lessons.json](source-lessons.json): 6 повних фінських сценаріїв, 24 запитання з правильними відповідями й українськими поясненнями.
- [lessons.json](lessons.json) створюється після успішного аудіоімпорту: реальна тривалість, пов'язані файли й контрольні суми. Поки не створений, фізичні файли не зараховувати.
- [assets/audio/long/b1](../../../../assets/audio/long/b1): кожна історія у форматі **OGG**, точний **.txt транскрипт**, **.vtt субтитри**, часові межі яких взято з фактично згенерованих сегментів.
- [scripts/render_b1_long_audio.py](../../../../scripts/render_b1_long_audio.py) та [QA](../../../../scripts/validate_b1_long_audio.py): відтворювана збірка й автоматична перевірка.

**Теми:** несподівана відсутність води; курси та зміни; повернення неправильного замовлення; змінений маршрут автобуса; сусідська толока; спортивна група. Тексти написано спеціально під функціональну B1–B1+ фінську. 24 питання перевіряють причини, часові умови, вибір рішення і зміст.

**Точність субтитрів:** скрипти — первинний текст, який озвучує Piper; кожен блок синтезується окремо, а часові мітки обчислюються на основі реальної довжини кожного блоку. Це набагато надійніше, ніж машинне розпізнавання без перевірки, але **не гарантує природної вимови/оцінювання YKI**. Позначення: `synthetic_audio=true`, `teacher_review=pending`, `not_official_YKI`.

**Режим:** 1) слухання без субтитрів; 2) письмова відповідь на запитання; 3) повторне прослуховування; 4) субтитри + аналіз помилок; 5) переказ нової спорідненої ситуації. Результат можна оцінювати лише на новому записі без підказок.

Принципи доступності: WebVTT можна підключити до HTML5 `<track kind="subtitles" srclang="fi" />` у майбутньому застосунку. Ліцензії текстів — оригінальний контент Hospodar YKI; голос — Piper Harri. Аудіозаписи не є офіційними файлами іспиту.
