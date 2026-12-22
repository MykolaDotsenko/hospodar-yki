# Мовна редакторська перевірка: дві нові «Фото → ситуація YKI» (2026-12-22-situations)

- **Дата:** 22.12.2026.
- **Файл:** `learning/exercises/a1/image-led/photo-situations-v1.json`, дві нові ситуації на вже допущених фото: `ps-helsinki-herttoniemi-lainausautomaatti` (A2.2, бібліотека) і `ps-helsinki-malmin-poliisitalo` (B1.1, поліція біля станції). Разом у файлі тепер 9 ситуацій.
- **Хто перевіряв:** мовний редактор-ШІ (`ai_language_editor`), окремий від автора. Учителя-людину не залучено (рішення власника 20.12.2026).
- **Що перевірено:** редактор переглянув обидва фото й звірив написи з `photo_text_fi` (формулювання й великі літери); перевірив, що правильний лише один варіант, а два інші правдоподібні й хибні; що завдання не називає факт із фото; що зразок покриває всі три пункти й відповідає рівню; фінську й українську в усіх полях.
- **Результат:** ключі правильні в обох ситуаціях. У першій — 4 помилки (1 фінська, 3 термінологічні українські) і 5 покращень; у другій — 0 помилок і 8 покращень. Усе застосовано, жодної ситуації не відкладено.
- **Не перевірено:** чи приймає будівля поліції в Малмі відвідувачів за записом сьогодні і які саме послуги там надають — ситуація не називає жодної послуги, лише «varattu aika tässä poliisitalossa»; конкретну послугу (паспорт, тимчасовий захист тощо) не можна додавати без перевірки. Люди й відповіді в ситуаціях вигадані. Рівень — авторська оцінка.
- **Межі:** чи переносить учень уміння знайти потрібний факт на нові фото й реальні місця — не виміряно.

## Зміни

| ситуація | поле | було | стало | причина |
|---|---|---|---|---|
| lainausautomaatti | `notice.evidence_fi` | …Luetut kirjat tuodaan takaisin painikkeella «Palautus». | …Kun tuot kirjat takaisin kirjastoon, painat painiketta «Palautus». | Помилка: книжки не «приносять кнопкою». |
| lainausautomaatti | `role_uk` | …заброньована книжка… | …замовлена книжка… | Помилка: у раунді 2026-12-21-photowords215 для цього ж фото вже вирішено, що бібліотечне «varaus» — «замовлення», а «бронювання» — для готелів і квитків. |
| lainausautomaatti | `notice.evidence_uk` | …перевірити свої бронювання. | …перевірити свої замовлення. | Той самий термін. |
| lainausautomaatti | `consequence.change_uk` | …не знайшов бронювання Олени. | …не знайшов замовлення Олени. | Той самий термін. |
| lainausautomaatti | `title_uk` | Автомат у бібліотеці: позичити, повернути, перевірити | Автомат у бібліотеці: яку кнопку натиснути | Заголовок видно над фото ще до відповіді, а він перекладав три кнопки в порядку екрана. |
| lainausautomaatti | `notice.question_fi` | Mitä painiketta painat, kun tuot lukemasi kirjat takaisin kirjastoon? | Olet lukenut kirjat ja tuot ne takaisin kirjastoon. Mitä painiketta painat? | «lukemasi kirjat» — агентний дієприкметник, граматика B1 в завданні A2.2. |
| lainausautomaatti | `task.points_uk` | Що можна зробити на автоматі · Якими мовами він працює | Що можна зробити за допомогою автомата · Якими мовами ним можна користуватися | «На автоматі» читається ще й як «механічно»; другий пункт ближчий до фінського. |
| lainausautomaatti | `photo_text_fi` | …Näytön alareunasta voi valita kielen… | …Näytön alareunassa lukee «HELMET», ja sen vieressä voi valita kielen… | Зрячий учень бачить і логотип HELMET. |
| poliisitalo | `consequence.change_fi`, `change_uk` | Dmytro vastaa: «Kiitos! Juna on myöhässä…» | Seuraavana päivänä Dmytro kirjoittaa: «Juna on myöhässä…» (і «наступного дня» в українському) | Логіка часу: прийом «завтра», а Дмитро вже їде. |
| poliisitalo | `role_uk` | Завтра йому призначено час… | Завтра він записаний на прийом… | Калька з «varattu aika». |
| poliisitalo | `task.model_fi` | Ota mukaan henkilötodistus ja varausvahvistus. | Ota mukaan henkilöllisyystodistus, esimerkiksi passi, ja ajanvarauksen vahvistus. | Стандартне слово й точніший термін; приклад допомагає новоприбулим. |
| poliisitalo | `photo_text_fi`, `task.model_fi` | …talon ylimmässä kerroksessa lukee… | …talon ylimmän kerroksen seinässä lukee… | Літери на зовнішній стіні, а не «в поверсі». |
| poliisitalo | `notice.options_fi` | Malmi / Pasila / Tikkurila | Malmin aseman / Pasilan aseman / Tikkurilan aseman | Відмінок відповіді узгоджено з питанням «Minkä aseman vieressä…», як у ситуації з трамваєм. |
| poliisitalo | `notice.evidence_fi` | Talon edessä on aseman kyltit… | Talon edessä näkyvät aseman kyltit… | Природніше. |
| poliisitalo | `notice.evidence_uk` | (без висновку) | …тож будівля поліції стоїть поруч зі станцією Malmi… | Український текст не казав того, що каже фінський. |
