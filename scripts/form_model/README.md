# Таблиця ваг для блоку «Що ще варто перевірити»

Правила «Розбору тексту» бачать лише ті помилки, які хтось описав. Цей блок доповнює їх: для кожного слова програма порівнює, наскільки звична тут його форма й наскільки звичні інші форми того самого слова. Якщо інша форма набагато звичніша, учень бачить запитання, а не виправлення.

- **Що це.** Невелика нейронна мережа з незмінними вагами (близько 4 МБ, цілі числа по 8 біт). Вона нічого не пише й не вигадує: лише розподіляє ймовірність між 64 формами та групами коротких слів (ja/mutta, joka/että…). Саму форму будує словник відмінювання.
- **Де працює.** На пристрої учня, звичайним JavaScript ([finnishFormGuess.ts](../../packages/domain/src/finnishFormGuess.ts)). Під час роботи нічого не вчиться, не зберігається й не надсилається. Якщо файл не завантажився, правила працюють самі.
- **На чому навчена.** Правильні фінські речення, у копії яких програма сама вставила помилки, схожі на учнівські: інший відмінок, особа, число, коротке слово, описка. Текстів учнів серед них немає.

## Джерела речень

| Файл | Звідки | Ліцензія |
|---|---|---|
| `tat.txt` | Tatoeba, вивантаження фінських речень (`downloads.tatoeba.org/exports/per_language/fin/`), без 3100 речень, відкладених для вимірювання | CC BY 2.0 FR |
| `every.txt` | речення наших навчальних завдань (без кожного п'ятого) і навчальні частини UD_Finnish-TDT та UD_Finnish-FTB | CC BY-SA 4.0, CC BY 4.0 |
| `cv.txt` | речення Common Voice | CC0 |
| `w1.txt`–`w6.txt` | фінська Вікіпедія у складі wiki40b (`storage.googleapis.com/tfds-data/datasets/wiki40b/fi/1.3.0`) | CC BY-SA 3.0 |

Самих речень у репозиторії немає. Ваги й список слів поширюємо на умовах CC BY-SA 4.0, з названими авторами ([sources-v1.json](../../knowledge/dictionaries/fi/sources-v1.json)).

## Як зібрати наново

```sh
node scripts/form_model/app-sentences.mjs every.txt aside.txt <fi_tdt-ud-train.conllu> <fi_ftb-ud-train.conllu>
N="node --experimental-strip-types scripts/form_model/sentences.mjs"
$N words form-words-v1.json tat.txt:4 every.txt:4 cv.txt:2 w1.txt:1:2
$N data ta.bin form-words-v1.json 41 10 tat.txt
$N data ev.bin form-words-v1.json 42 10 every.txt cv.txt
$N data wa.bin form-words-v1.json 43 1 w6.txt
$N data wb.bin form-words-v1.json 44 1 w1.txt
python3 scripts/form_model/train.py fit form-words-v1.json one.pt 60 0.0016 - ta.bin ev.bin wa.bin
python3 scripts/form_model/train.py fit form-words-v1.json two.pt 60 0.0016 one.pt ta.bin ev.bin wa.bin wb.bin
python3 scripts/form_model/train.py mix one.pt two.pt state.pt
python3 scripts/form_model/train.py export state.pt form-weights-v1.bin
```

Навчання триває близько двох годин на чотирьох ядрах звичайного процесора. Щоб продовжити попереднє, замість `-` вкажи збережений стан. Потрібні PyTorch і NumPy; застосунку й тестам вони не потрібні. Нові ваги ніколи не дадуть точно тих самих чисел, тож після кожного навчання треба міряти знову.

## Правило вимірювання

Пороги підбирають лише на вже прочитаних наборах. Остаточну цифру беруть з набору, якого до того ніхто не читав, і лише один раз. Результати — у [README словників](../../knowledge/dictionaries/fi/README.md).
