# Вичитка мовним редактором-ШІ: «Придивись до свого тексту» (22.12.2026)

Окремий редактор-ШІ, який не писав цих матеріалів, двічі прочитав усі 33 картки підказок (назва, питання, приклади з перекладом) і двічі перевірив самі правила: чи не позначають вони правильну фінську і чи те питання ставлять. Усі помилки внесено, у другому колі — і всі покращення.

**Обсяг:** `learning/exercises/b1/high-yield/own-text-cues-v1.json`, 33 картки. Для правил редактор написав близько 1 050 речень, правильних і з помилками.

**Перше коло:** 14 помилок у текстах карток, 25 хибних спрацьовувань, 15 покращень. Свідомо не змінено одне: *meidän perhe* без присвійного закінчення лишається дозволеним, бо так пишуть і в стандартній мові.

**Друге коло:** 30 помилок (10 карток, 14 груп хибних спрацьовувань, 6 груп, де питання було не про те) і 6 покращень.

**Не перевірено:** картки на справжніх текстах учнів; чи розуміє учень питання без пояснення; чи покращує підказка наступний самостійний текст.

## Картки, друге коло

| Картка | Де | Що було не так | Стало |
|---|---|---|---|
| agree | питання | після *ovat* прикметник не має «того самого закінчення» | окремо: перед іменником — його число й закінчення, після *ovat* — множина |
| agree | приклад | видавав *vanhassa* | Asumme punaisessa talossa, ja huoneet ovat valoisia. |
| verb-chain | питання | не названо *tulen, joudun, pyydän, autan* | дві групи дієслів названо повністю |
| verb-chain | приклади | видавали *uimaan, levätä* | Menemme kalastamaan, ja sitten haluan grillata. · Opimme laulamaan, ja nyt osaamme soittaa kitaraakin. |
| stem | питання | «змінюється перед закінченням» не пояснювало *hevonen → hevosella* | три випадки: приголосний, голосний, уся кінцівка |
| stem | приклади | видавали *rannalla, illalla* | Kissa nukkuu hatussa, koira parvekkeella. · Pysäkillä seisoo mies. |
| have-not | назва й питання | не охоплювали «en syö kalaa» | Немає чого? Не їм чого? |
| must-whom | питання й приклади | про *ei tarvitse* не було прикладу; приклади видавали *lapsen* | три речення з *koiran*; для *ei tarvitse* показується заперечне |
| quantity | назва й питання | не названо *enemmän, useita, yhtään, ennen, lähellä* | названо всі слова, які правило впізнає |
| help-whom | приклад | не було «кому?» після *soitan* | Soitan äidille, autan naapuria ja kysyn lääkäriltä neuvoa. |
| object | приклади | видавали *takin, kahvia* | Ostimme pannun ja juustoa, mutta etsimme vielä kattilaa. · Lainasimme kirjan ja joimme teetä. |
| whose | приклади | видавали *siskon, loman* | Matkustan mummon kanssa. · Nukuimme elokuvan aikana. |
| person | приклад | видавав *lapset ovat* | Minä laulan, ja koirat ovat ulkona. |
| person, object, no-closing, no-greeting, written-suffix, апострофи | — | покращення | внесено |

## Правила, друге коло

**Мовчать на правильній фінській:** *ennen* у значенні «раніше» й *ilman laatu*; стани, пори року і свята після *ei ole*; *on jo viisi vuotta vanha*; імена (*Annan sisko*); *onko minun mahdollista*; *kysymys teille*, *lainasi autonsa minulle*; *haluatko tanssimaan*, *haluan Roomaan*; *onko takki iso lapselle*; *voitko ne lähettää*; *minun täytyy käydä autokoulu*; *siitä tykkää*; *kiinnostaa enemmän historia*; запозичення (*karaokessa, tempossa*); *menen reppu selässä*; *passi pitää olla mukana*.

**Питання про те саме, що й помилка:** *menen ystävä kanssa* — «чий?», а не «куди?»; *soitan lääkäri* — «кому?», а не «що?». Після слів часу (*menen aamu töihin*), професій (*haluan tulla opettaja*) і дієслів з власним відмінком (*osallistua, vastata, kysyä*) правила мовчать: краще нічого, ніж хибне питання.

Кожен із цих випадків є в `packages/domain/test/own-text.test.ts`.
