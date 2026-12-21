# Мовна редакторська перевірка: «Бібліотека для читання», рівень B2.1 (2026-12-21-libraryb21)

- **Дата:** 21.12.2026.
- **Файл:** `learning/exercises/b1/reading-library/graded-reading-v1.json`, 10 нових текстів рівня B2.1 (id `lib-b21-*`): дві новини, дві думки, дві розповіді, дві інструкції, одне оголошення й один лист, 161–176 фінських слів.
- **Хто перевіряв:** мовний редактор-ШІ (`ai_language_editor`), окремий від автора текстів. Учителя-людину не залучено (рішення власника 20.12.2026).
- **Що перевірено:** фінська текстів, заголовків, питань, варіантів, зразкових відповідей і нових завдань (граматика, керування, регістр жанру); чи відповідає рівень B2.1; реалії й факти про Фінляндію; що в кожному питанні з вибором один захищений ключ, хибні варіанти текст спростовує, а місце-доказ справді підтверджує ключ; українські переклади слів у контексті.
- **Результат:** перший прохід — 6 помилок і 24 покращень, усі застосовано; одна правка узгоджена з автором (місця-докази не можуть перетинатися). Другий прохід по застосованій версії — ще 2 покращення, застосовано. Разом: 6 помилок, 26 покращень, 1 узгоджена правка.
- **Найважливіше:** неточне правило про вільні дні доглядальника (тепер «два або три на місяць залежно від того, наскільки догляд зв'язує»); «julkiset palvelut» замість загальнодоступних сервісів ШІ; день тижня в оголошенні не збігався з датою; розірвання договору купівлі лише через суттєвий дефект; ключ «usein vasta myöhään», якого текст дослівно не підтверджував.
- **Захист від повторення:** тест «reading library: forty original texts on four levels…» перевіряє кожен текст (місце-доказ трапляється рівно раз, слово з перекладом є в тексті, ключ не довший за найдовший хибний варіант більш ніж у 1,15 раза, кількість слів), а також що B2.1 у середньому довший за B1.2.
- **Абзаци після перевірки:** після другого проходу автор розбив кожен текст на абзаци за жанром (привітання й підпис листа, підпис думки, абзаци новини й оголошення). Слова й розділові знаки не змінилися: це перевірено автоматично, порівнянням послідовності слів до й після. Тому позначки цього раунду записано для версії з абзацами.
- **Межі:** рівень — авторська оцінка, на учнях не калібрований; факти перевірено за знаннями редактора, не за текстами законів у цей день.

## Помилки

| текст | поле | що змінено | причина |
|---|---|---|---|
| lib-b21-tekoaly | `text_fi` | «asiakkaiden henkilötietojen käsittelyn julkisissa palveluissa» → «asiakkaiden henkilötietojen syöttämisen avoimiin tekoälypalveluihin» | «julkiset palvelut» фінською означає державні або муніципальні послуги, а не загальнодоступні AI-сервіси; фраза вводить в оману. |
| lib-b21-omaishoito | `text_fi` | «Omaishoitajalla on lain mukaan oikeus vähintään kahteen vapaapäivään kuukaudessa, jos hän on tehnyt omaishoitosopimuksen hyvinvointialueen kanssa.» → «Omaishoitajalla on lain mukaan oikeus kahteen tai kolmeen vapaavuorokauteen kuukaudessa hoidon sitovuuden mukaan, jos hän on tehnyt omaishoitosopimuksen hyvinvointialueen kanssa.» | За законом про підтримку догляду (omaishoidon tuki, 4 §) кількість вільних діб залежить від того, наскільки догляд зв'язує доглядальника: дві або три на місяць. «Щонайменше дві» як загальне правило неточне. |
| lib-b21-talvipyoraily | `questions[2].options_fi[0]` | «Koska pyörätiet aurataan usein vasta myöhään.» → «Koska pyörätiet aurataan vasta autoteiden jälkeen.» | У тексті «joskus iltapäivään asti», а ключ стверджував «usein» — текст не підтверджував ключ дослівно. |
| lib-b21-reklamaatio | `speaking_transfer_fi` | «oletko joskus palauttanut tai reklamoinut ostamasi tuotteen.» → «oletko joskus palauttanut ostamasi tuotteen tai reklamoinut siitä.» | Керування різне: palauttaa jotakin, але reklamoida jostakin. |
| lib-b21-putkiremontti | `text_fi` | «torstaina 13. helmikuuta» → «torstaina 12. helmikuuta» | Якщо 2 березня — понеділок, а 27 лютого — п'ятниця, то 13 лютого — теж п'ятниця, не четвер. |
| lib-b21-opinnot-tyon-ohessa | `text_type_uk` | «повідомлення» → «лист» | Це електронний лист керівниці; у бібліотеці тип «viesti» перекладено як «лист». |

## Покращення

| текст | поле | що змінено | причина |
|---|---|---|---|
| lib-b21-tekoaly | `glosses[1].base_uk` | «luonnostella — робити чернетку» → «luonnostelu — складання чернеток (від luonnostella)» | У тексті вжито іменник luonnostelu (ілатив), тому базова форма має бути іменником. |
| lib-b21-tekoaly | `glosses[6].gloss_uk` | «масштабі» → «у масштабі» | Інесив «mittakaavassa» = «у масштабі»; без прийменника глоса неграматична. |
| lib-b21-omaishoito | `text_fi` | «Yleisin syy on se, että hoitajat eivät luota sijaishoidon laatuun tai hoidettava ei halua lähteä tutusta kodistaan.» → «Yleisimmät syyt ovat se, että hoitajat eivät luota sijaishoidon laatuun, ja se, että hoidettava ei halua lähteä tutusta kodistaan.» | Названо дві різні причини, тож однина «Yleisin syy … tai …» нелогічна; evidence_fi залишається підрядком тексту. |
| lib-b21-omaishoito | `glosses[7].gloss_uk` | «по-людськи» → «з людського погляду (емоційно)» | У контексті «inhimillisesti raskasta» йдеться про емоційний тягар; «по-людськи важко» звучить неприродно. |
| lib-b21-kouluruoka | `text_fi` | «noin kaksi euroa annosta kohden» → «noin puolitoista euroa annosta kohden» | Продукти для шкільного обіду у Фінляндії зазвичай коштують близько 1–1,5 € на порцію; «два євро» — завищена цифра. |
| lib-b21-kouluruoka | `questions[2].prompt_fi` | «Miksi kirjoittaja pelkää muutosta?» → «Miksi kirjoittaja on huolissaan muutoksesta?» | Авторка в принципі підтримує зміну; у тексті «Olen kuitenkin huolissani», а не страх перед самою зміною. |
| lib-b21-kouluruoka | `questions[2].options_fi[0]` | «Koska lapset eivät pidä paikallisten tuottajien ruoasta.» → «Koska lapset eivät enää oppisi, mistä heidän ruokansa tulee.» | Старий дистрактор у тексті не згадано, і він правдоподібний; новий текст прямо спростовує. |
| lib-b21-talvipyoraily | `text_fi` | «siistityistä väylistä» → «hyvin hoidetuista väylistä» | «siistitty väylä» неприродно про розчищені від снігу шляхи. |
| lib-b21-talvipyoraily | `text_fi` | «se jää tyhjäksi, jos» → «se jää pelkäksi puheeksi, jos» | Ідіоматично «jäädä pelkäksi puheeksi»; «jää tyhjäksi» звучить незавершено. |
| lib-b21-talvipyoraily | `text_fi` | «mitä yksi uusi pysäköintitalo.» → «mitä yksi uusi pysäköintitalo maksaa.» | Еліпсис без дієслова звучить як недописане речення. |
| lib-b21-talvipyoraily | `glosses[6].gloss_uk` | «у сніговій кучугурі» → «у кучугурі (тут: напризволяще)» | «jättää hankeen» тут образне — «покинути напризволяще». |
| lib-b21-sahkokatko | `text_fi` | «muistelevat viikonloppua matkan parhaana.» → «muistelevat viikonloppua yhä syksyn parhaana.» | Ішлося про вікенд на дачі, а не про подорож. |
| lib-b21-sahkokatko | `glosses[6].base_uk` | «säilyke — консерви» → «säilykekeitto — суп із консервної банки (säilyke — консерва)» | Базова форма має відповідати складному слову. |
| lib-b21-reklamaatio | `text_fi` | «eikä kohtuutonta haittaa» → «eikä olennaista haittaa» | Закон про захист споживачів (5:18) вживає формулу «olennainen haitta». |
| lib-b21-reklamaatio | `text_fi` | «voit vaatia hinnanalennusta tai kaupan purkua.» → «voit vaatia hinnanalennusta tai, jos virhe on olennainen, kaupan purkua.» | Розірвати договір можна лише через суттєвий дефект; без застереження інструкція вводить в оману. |
| lib-b21-reklamaatio | `glosses[3].gloss_uk` | «розумний (строк)» → «у розумний (строк)» | Інесив «kohtuullisessa (ajassa)» = «у розумний строк». |
| lib-b21-reklamaatio | `glosses[6].gloss_uk` | «знижки» → «зниження ціни» | Юридично йдеться про зниження ціни через дефект, а не про торговельну знижку. |
| lib-b21-huijausviestit | `text_fi` | «sitä paremmat mahdollisuudet on estää» → «sitä paremmat mahdollisuudet sinulla on estää» | Без посесора речення звучить розмовно. |
| lib-b21-putkiremontti | `text_fi` | «Jos et ole itse kotona, toimita avain» → «Jos ette ole itse kotona, toimittakaa avain» | Оголошення звертається на «te» (Huomatkaa, Suojatkaa); перехід на «sinä» непослідовний. |
| lib-b21-putkiremontti | `text_fi` | «Illassa urakoitsija esittelee» → «Tilaisuudessa urakoitsija esittelee» | «Illassa» неідіоматично в оголошенні. |
| lib-b21-putkiremontti | `text_fi` | «koska purkutyöt aiheuttavat melua ja pölyä.» → «koska purkutyöt aiheuttavat paljon pölyä.» | Меблі захищають від пилу, а не від шуму. |
| lib-b21-putkiremontti | `glosses[0].base_uk` | «viemäri — каналізація» → «viemäriputki — каналізаційна труба» | Базова форма має відповідати складному слову. |
| lib-b21-opinnot-tyon-ohessa | `text_fi` | «Hei Sanna, kuten keskustelimme» → «Hei Sanna! Kuten keskustelimme» | Привітання в одному рядку з текстом — після нього окреме речення. |
| lib-b21-opinnot-tyon-ohessa | `questions[0].evidence_fi` | «minut on hyväksytty» → «haluaisin ehdottaa, että työaikani lyhennettäisiin» | Зразкова відповідь — про прохання скоротити тиждень; цитата про зарахування її не підтверджує. (Узгоджено: щоб місця не перетиналися, доказом головної думки стало «Olen miettinyt järjestelyä myös tiimin kannalta.».) |
| lib-b21-talvipyoraily | `text_fi` | «ja hyvin hoidetuista väylistä ovat hyötyneet» → «ja auratuista väylistä ovat hyötyneet» | Після правки першого проходу «hoidettu hyvin … hyvin hoidetuista» повторювалося в одному реченні. |
| lib-b21-talvipyoraily | `questions[2].evidence_fi` | «pyörätiet saavat odottaa joskus iltapäivään asti» → «autotiet aurataan aamulla ensimmäisinä, mutta pyörätiet saavat odottaa joskus iltapäivään asti» | Новий ключ («vasta autoteiden jälkeen») підтверджує лише ця довша цитата. |

## Узгоджена правка

| текст | поле | що змінено | причина |
|---|---|---|---|
| lib-b21-opinnot-tyon-ohessa | `questions[1].evidence_fi` | «työaikani lyhennettäisiin opintojen ajaksi neljään päivään viikossa» → «Olen miettinyt järjestelyä myös tiimin kannalta.» | Узгоджена правка автора: попередній доказ перетинався б із новим доказом до питання 1; ключ «…kertoo, miten työt järjestetään» підтверджує саме це речення. |
