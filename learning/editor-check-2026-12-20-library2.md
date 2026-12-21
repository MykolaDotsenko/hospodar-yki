# Мовна редакторська перевірка: «Бібліотека для читання», раунд 2 (2026-12-20-library2)

- **Дата:** 20.12.2026.
- **Файл:** `learning/exercises/b1/reading-library/graded-reading-v1.json`, ті самі 30 текстів, що й у [раунді 1](editor-check-2026-12-20-library.md).
- **Чому другий раунд:** після раунду 1 автор перевірив, чи правильний варіант не вирізняється довжиною. У 43 з 60 питань з вибором ключ був помітно найдовшим, тож учень, який завжди обирає найдовший варіант, вгадував би без читання. Автор переписав усі 60 пар хибних варіантів і скоротив 6 ключів. Після цього ключ найдовший лише в 14 з 60 питань і ніде не довший за найдовший хибний варіант більш ніж у 1,1 раза. Позиція ключа на екрані й так перемішується (`shownChoices`). Окремо автор змінив два тексти: нічне вмикання машин у lib-b12-sahkonkulutus (з новим словом «hereillä») і дату талкоо в lib-b11-pihatalkoot. Через ці зміни позначки раунду 1 стали застарілими.
- **Хто перевіряв:** той самий мовний редактор-ШІ (`ai_language_editor`), окремий від автора. Учителя-людину не залучено (рішення власника 20.12.2026).
- **Що перевірено:** фінська кожного з 60 переписаних питань; кожен хибний варіант спростовує або не підтримує текст; лише один варіант можна захистити з тексту; ключ підтримує його місце в тексті; обидві зміни текстів і нове слово.
- **Результат:** 3 помилки і 9 покращень, усі застосовано. Після правок кожне місце-доказ трапляється в тексті рівно один раз, кожне слово з перекладом є в тексті, співвідношення довжин не перевищує 1,1. Обидві зміни автора редактор визнав правильними (3 травня 2026 — неділя).
- **Захист від повторення:** тест «reading library: thirty original texts…» тепер падає, якщо ключ довший за найдовший хибний варіант більш ніж у 1,15 раза або ключ найдовший більш ніж у половині питань.
- **Межі:** рівні — авторська оцінка, на учнях не калібровані; чи стали питання справді важчими для вгадування, не виміряно.

## Помилки

| текст | поле | що змінено | причина |
|---|---|---|---|
| lib-a22-kirpputori | `questions[1].options_fi[2]` | «Koulu myy kirpputorilla vanhoja kirjojaan ja leluja.» → «Koulu myy kirpputorilla vanhoja kirjojaan ja lelujaan.» | Непаралельний присвійний суфікс: «kirjojaan ja lelujaan». |
| lib-b11-kaksi-kielta | `questions[1].options_fi[2]` | «Äiti kielsi suomen puhumisen kotona, jotta Sofia ei unohda ukrainaa.» → «Äiti kielsi suomen puhumisen kotona, jotta Sofia ei unohtaisi ukrainaa.» | Після минулого часу в підрядному мети з «jotta» потрібен кондиціонал. |
| lib-b12-sahkonkulutus | `questions[1].options_fi[0]` | «Sähkö kallistui pakkasella, mutta ajoittamalla ja lämpöä laskemalla voi säästää.» → «Sähkö kallistui pakkasella, mutta kulutusta ajoittamalla ja lämpöä laskemalla voi säästää.» | «ajoittamalla» потребує додатка (що саме розподіляти в часі). |

## Покращення

| текст | поле | що змінено | причина |
|---|---|---|---|
| lib-a22-pesutupa | `questions[2].options_fi[0]` | «Koska pesukoneet ovat menneet rikki viime aikoina usein.» → «Koska pesukoneet ovat viime aikoina menneet usein rikki.» | Природніший порядок слів: обставина часу перед дієприкметником, «usein» перед «rikki». |
| lib-a22-muuttoapu | `questions[1].options_fi[2]` | «Olena kutsuu Sannan juhliin uudelle parvekkeelle.» → «Olena kutsuu Sannan tupaantuliaisiin ensi kuussa.» | Олена справді кличе на каву на новому балконі, тож дистрактор частково правдивий; новий варіант у тексті відсутній. |
| lib-a22-pyorailen | `questions[1].options_fi[1]` | «Kirjoittajan mielestä kaupungin pitäisi lisätä talvella busseja työmatkoille.» → «Kirjoittajan mielestä kaupungin pitäisi lisätä talvisin bussivuoroja työmatkalaisille.» | «lisätä busseja työmatkoille» неприродно; природно «lisätä bussivuoroja». |
| lib-b11-tyokalukirjasto | `questions[2].options_fi[2]` | «Koska kirjastossa on tyhjää tilaa kirjojen jälkeen.» → «Koska kirjastossa on nyt paljon tyhjää tilaa.» | «kirjojen jälkeen» незрозуміло за змістом. |
| lib-b11-kaksi-kielta | `questions[2].options_fi[0]` | «Koska Sofia ei oppinut esikoulussa suomea yhtä nopeasti kuin muut lapset ryhmässä.» → «Koska Sofia ei oppinut esikoulussa suomea yhtä nopeasti kuin muut ryhmän lapset.» | Природніше «muut ryhmän lapset». |
| lib-b11-jokamiehenoikeus | `questions[1].options_fi[2]` | «Marjoja ja sieniä saa poimia, kun niistä maksaa maanomistajalle.» → «Marjoja ja sieniä saa poimia vain, jos niistä maksaa maanomistajalle.» | Для умови потрібне «jos», а не «kun»; «vain» робить дистрактор однозначно хибним. |
| lib-b12-ruoka-apu | `text_fi` | «Lisäksi sain sieltä tärkeän suosittelijan: varaston esimies lupasi toimia suosittelijanani» → «Lisäksi sain sieltä apua työnhakuun: varaston esimies lupasi toimia suosittelijanani» | Виправлення моєї правки з першого раунду: «suosittelijan … suosittelijanani» — повтор в одному реченні. |
| lib-b12-lukupiiri | `questions[1].options_fi[2]` | «Lukupiirit ovat vain opiskelijoille, jotka tarvitsevat lisää kieltä.» → «Lukupiirit ovat vain yliopisto-opiskelijoille ja heidän opettajilleen.» | «tarvitsevat lisää kieltä» неприродно й близько до групи для тих, хто вивчає мову (частково правдиве). |
| lib-b12-vuoropaallikko | `questions[2].options_fi[2]` | «Koska kahvila sulkeutuu tammikuun lopussa.» → «Koska kahvila lopettaa toimintansa tammikuussa.» | «sulkeutuu» двозначне (щоденне закриття); йдеться про припинення роботи. |
