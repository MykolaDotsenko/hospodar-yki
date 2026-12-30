# Вичитка 30.12.2026: речення, з якими повертається те, що не вийшло

Раунд `2026-12-30-povernennia`. Вичитував мовний редактор на основі ШІ, не людина, і не той, хто писав речення. Правила раундів — у [editor-checks.json](editor-checks.json).

## Що перевірено

[again-words-v1.json](exercises/b1/grammar/again-words-v1.json): 46 наборів, 206 речень. Для кожного слова з перевірки через тиждень є одне нове речення на те саме правило: те саме дієслово, та сама причина форми додатка, те саме місце чи той самий тип слова.

- Програма перевірила: стільки ж слів, скільки в перевірці; те саме дієслово, причина чи місце; жодного слова з прикладів, вправ і перевірки цього набору; жодного речення, яке вже є в цих банках.
- Редактор перевірив: природність речення, кожну форму, чи немає в пропуску ще однієї правильної стандартної форми, пояснення, переклад, рівень слів.
- Словника й аналізатора не використано. Людина цих речень не читала.

## Зміни (21)

- `st-kysymys` 4, accepted_alternatives_fi: — → ['tuloksestaan']. The possessive form is also standard and natural here; neither the translation nor the question excludes it.
- `st-terveys` 4, accepted_alternatives_fi: — → ['yksinäisyydestään']. The possessive form is also standard and natural here; neither the translation nor the question excludes it.
- `st-taloja` 3, accepted_alternatives_fi: — → ['hintojaan', 'hintojansa']. The possessive form is also standard and natural here; neither the translation nor the question excludes it. A shop raises its own prices; both suffix variants are standard.
- `pa-ostaa` 3, accepted_alternatives_fi: — → ['keittokirjastamme']. The possessive form is also standard and natural here; neither the translation nor the question excludes it.
- `pa-keittio` 1, accepted_alternatives_fi: — → ['työhaastattelussanne']. The possessive form is also standard and natural here; neither the translation nor the question excludes it.
- `pa-sekoitus-koti` 3, accepted_alternatives_fi: — → ['pöydältämme']. The possessive form is also standard and natural here; neither the translation nor the question excludes it.
- `pa-turku` 2, why_uk: назви міст на -järvi здебільшого мають -lle → назви на -järvi здебільшого мають -lle. Nurmijärvi is a municipality (kunta), not a town, so «назви міст» was not true of it.
- `rk-pitaa` 1, accepted_alternatives_fi: ['viikonlopustanne'] → ['viikonlopustanne', 'viikonlopuista', 'viikonlopuistanne']. «вихідні» має лише множину, тож переклад не відкидає множини viikonlopuista; форма стандартна
- `rk-pitaa` 5, accepted_alternatives_fi: ['asunnoista', 'asunnostamme', 'asunnostani'] → ['asunnoista', 'asunnostamme', 'asunnostani', 'asunnostasi', 'asunnostanne']. присвійні форми -ni, -mme вже прийнято; -si, -nne так само правильні
- `rk-loytaa` 4, accepted_alternatives_fi: ['kellaristaan', 'kellaristansa'] → ['kellaristaan', 'kellaristansa', 'kellaristamme']. «у (нашому) підвалі» – стандартна форма, переклад її не відкидає
- `rk-tyo` 6, accepted_alternatives_fi: ['hankkeisiin', 'hankkeeseensa'] → ['hankkeisiin', 'hankkeeseensa', 'hankkeeseemme']. «нашому проєкту» – стандартна форма, переклад її не відкидає
- `rk-sairastua` 4, accepted_alternatives_fi: ['lahjastasi', 'lahjoista', 'lahjoistasi'] → ['lahjastasi', 'lahjoista', 'lahjoistasi', 'lahjastani', 'lahjastamme']. «мій / наш подарунок» – природні в цьому запитанні форми, переклад їх не відкидає
- `rk-sekoitus-yhteiskunta` 5, lemma_fi: poliisi → vartija. За правилом набору установі можна й mihin?, а «поліція» – установа: учень міг би написати poliisiin, сумнівне у фінській. З людиною відповідь одна – kenelle?
- `rk-sekoitus-yhteiskunta` 5, meaning_uk: поліція → охоронець. За правилом набору установі можна й mihin?, а «поліція» – установа: учень міг би написати poliisiin, сумнівне у фінській. З людиною відповідь одна – kenelle?
- `rk-sekoitus-yhteiskunta` 5, stem_fi: poliisi → vartija. За правилом набору установі можна й mihin?, а «поліція» – установа: учень міг би написати poliisiin, сумнівне у фінській. З людиною відповідь одна – kenelle?
- `rk-sekoitus-yhteiskunta` 5, answer_fi: poliisille → vartijalle. За правилом набору установі можна й mihin?, а «поліція» – установа: учень міг би написати poliisiin, сумнівне у фінській. З людиною відповідь одна – kenelle?
- `rk-sekoitus-yhteiskunta` 5, accepted_alternatives_fi: — → ['vartijoille']. множина теж стандартна, як в інших словах набору
- `rk-sekoitus-yhteiskunta` 5, other_forms: [{'form_fi': 'poliisia', 'case_uk': 'партитив (mitä? ketä?)'}, {'form_fi': 'poliisin', 'case_uk': 'форма на -n'}, {'form_fi': 'poliisilta', 'case_uk': 'keneltä?'}] → [{'form_fi': 'vartijaa', 'case_uk': 'партитив (mitä? ketä?)'}, {'form_fi': 'vartijan', 'case_uk': 'форма на -n'}, {'form_fi': 'vartijalta', 'case_uk': 'keneltä?'}]. За правилом набору установі можна й mihin?, а «поліція» – установа: учень міг би написати poliisiin, сумнівне у фінській. З людиною відповідь одна – kenelle?
- `rk-sekoitus-yhteiskunta` 5, translation_uk: Ти повідомив (повідомила) поліцію про крадіжку? → Ти повідомив (повідомила) охоронця про крадіжку?. За правилом набору установі можна й mihin?, а «поліція» – установа: учень міг би написати poliisiin, сумнівне у фінській. З людиною відповідь одна – kenelle?
- `rk-sekoitus-yhteiskunta` 6, accepted_alternatives_fi: ['ministereitä'] → ['ministereitä', 'ministerejä']. паралельна стандартна форма партитива множини до ministereitä
- `ob-sekoitus-tyo` 3, translation_uk: В офіс придбали принтер. → Для офісу придбали принтер.. «придбати в офіс» – розмовне керування; природно «для офісу»

## Що свідомо лишили

- Там, де питання прямо просить форму на -n, присвійні форми (`varauksemme`, `todistuksesi`) не приймаються: так само в наборах, до яких ці речення належать.
- `Vietimme rauhattoman yön` і `Mummo puhuu usein lapsuudesta` правильні, хоча `levottoman` і `lapsuudestaan` трапляються частіше (друге приймається).
