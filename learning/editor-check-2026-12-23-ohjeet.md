# Вичитка мовним редактором-ШІ: слова завдань та інструкції перед репетицією (23.12.2026)

Окремий редактор-ШІ, який не писав цих текстів, прочитав усі 37 слів набору «Слова завдань та інструкцій» (слово, значення, речення, форма в реченні, переклад) і всі 44 варіанти речень, з яких складаються інструкції фінською перед репетицією, разом із перекладом. Це не перевірка людиною.

**Обсяг:** `knowledge/dictionaries/b1/instruction-words-v1.json` — усі 37 слів. Інструкції живуть у коді (`packages/domain/src/examInstructions.ts`), тому позначки на них немає; їх так само вичитано, зміни — у другій таблиці.

**Що було не так:**

- *Valitse toinen aihe* читається як «обери **іншу** тему», а переклад казав «одну з двох»; тепер *Valitse yksi aihe*;
- у запереченні однорідні додатки сполучає *eikä*, а не *ja*: *ei arvioi kirjoittamista eikä puhumista*;
- *Ohjeessa* і *Ohjeissa* однаково природні, тож учень міг написати множину; *Tässä ohjeessa* лишає одну форму.

**Не прийнято:** заміну *ajastettu tehtävä* на *tehtävä, jossa on aikaraja* — так само називається кнопка в завданні (*Aloita ajastettu tehtävä*), а зміст назви пояснено в тому ж реченні.

**Не перевірено:** словник і поради Kielitoimisto звідси недоступні; судження про норму — редактора-ШІ. Інструкції описують цей симулятор. Якими словами написано офіційні інструкції 2027 року, не перевірялося і не стверджується.

## Слова завдань: зміни (8)

| Де | Було | Стало | Вид |
|---|---|---|---|
| iw-aihe: речення | Valitse toinen aihe ja kirjoita siitä. | Valitse yksi aihe ja kirjoita siitä. | помилка |
| iw-aihe: переклад | Обери одну з двох тем і напиши про неї. | Обери одну тему й напиши про неї. | помилка |
| iw-kutsua: речення | Kutsu naapurisi pihatalkoisiin. | Kutsu naapurit pihatalkoisiin. | покращення |
| iw-ohje: речення | Ohjeessa kerrotaan, montako vastausta pitää valita. | Tässä ohjeessa kerrotaan, montako vastausta pitää valita. | покращення |
| iw-ohje: переклад | В інструкції сказано, скільки відповідей треба вибрати. | У цій інструкції сказано, скільки відповідей треба вибрати. | покращення |
| iw-vertailla: переклад | Порівняй два помешкання й скажи, яке з них ти б обрав (обрала). | Порівняй два помешкання й скажи, яке з них було б твоїм вибором. | покращення |
| iw-perustella: значення | обґрунтувати, пояснити чому | обґрунтовувати, пояснювати причину | покращення |
| iw-vahintaan: речення | Kirjoita vähintään viisi virkettä. | Kirjoita vähintään viisi lausetta. | покращення |

## Інструкції перед репетицією: зміни (15)

| Де | Було | Стало | Вид |
|---|---|---|---|
| Результати | Ohjelma ei arvioi kirjoittamista ja puhumista. | Ohjelma ei arvioi kirjoittamista eikä puhumista. | помилка |
| Результати, переклад | Письмо і говоріння програма не оцінює. | Письмо й говоріння програма не оцінює. | покращення |
| Аудіювання, кілька записів | Kuuntele äänitteet ja vastaa kysymyksiin. Käynnistä äänite itse. | Kuuntele äänitteet ja vastaa kysymyksiin. Käynnistä äänitteet itse. | покращення |
| Письмо, кілька текстів | Lue tehtävänanto tarkasti ja vastaa sen kaikkiin kohtiin. | Lue jokainen tehtävänanto tarkasti ja vastaa sen kaikkiin kohtiin. | покращення |
| Письмо, переклад | Уважно прочитай завдання й дай відповідь на всі його пункти. | Уважно прочитай формулювання завдання й дай відповідь на всі його пункти. | покращення |
| Завдання з вибором | Monivalintatehtävässä valitse oikea vaihtoehto. | Valitse monivalintatehtävässä oikea vaihtoehto. | покращення |
| Твердження | Väittämätehtävässä valitse, onko väittämä oikein vai väärin. | Valitse väittämätehtävässä, onko väittämä oikein vai väärin. | покращення |
| Відкрите запитання | Avoimeen kysymykseen kirjoita lyhyt vastaus. | Kirjoita avoimeen kysymykseen lyhyt vastaus. | покращення |
| Лічильник | Näet kirjoittaessasi, montako sanaa tekstissä on. | Kun kirjoitat, näet, montako sanaa tekstissä on. | покращення |
| Вставляння тексту | Tekstiä ei voi kopioida muualta. | Kopioitua tekstiä ei voi liittää vastaukseen. | покращення |
| Перше речення, переклад | Це неофіційна тренувальна репетиція. | Це неофіційна репетиція іспиту. | покращення |
| Час, переклад | Є 60 хвилин. | Маєш 60 хвилин. | покращення |
| Кінець часу, переклад | Коли він вийде, змінити відповіді вже не можна. | Коли час вийде, змінити відповіді вже не можна буде. | покращення |
| Час на частину, переклад | Час частини йде від її початку. | Час на частину йде від її початку. | покращення |
| Без запису, переклад | Якщо записати не виходить, напиши свою репліку. | Якщо записати не вдається, напиши свою відповідь текстом. | покращення |
