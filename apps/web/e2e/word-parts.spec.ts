import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "./fixtures";

/** «З чого складене слово» (chunk-learning, productive-paraphrasing, comprehensible-input, prompted-self-repair): a long word is understood in its sentence, then words are built. */
interface Word { text_fi: string; word_fi: string; base_fi: string; parts: { fi: string; uk: string }[]; options_uk: string[]; correct_index: number; why_uk: string }
interface Build { say_uk: string; prompt_fi: string; answer_fi: string; accepted_alternatives_fi: string[]; translation_uk: string }
interface Half { words: Word[]; build: Build[] }
interface Set_ extends Half { id: string; focus_uk: string; cue_uk: string; build_cue_uk: string; rule_uk: string; delayed_check: Half }
const { sets } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/grammar/word-parts-v1.json", import.meta.url), "utf8")) as { sets: Set_[] };
const set = sets.find(s => s.id === "wp-viimeinen")!, pitka = sets.find(s => s.id === "wp-pitka")!;
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const row = (page: Page, id = set.id) => page.getByTestId("meaning-parts").locator(`[data-opens="parts:${id}"]`);
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const parts = (page: Page) => page.getByTestId("word-parts");
const rule = (page: Page) => page.locator(".discovery-rule").filter({ visible: true });
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const right = (w: Word) => w.options_uk[w.correct_index]!;
const wrong = (w: Word) => w.options_uk[(w.correct_index + 1) % 3]!;
const type = async (page: Page, text: string, button = "Перевірити") => { await page.locator("#parts-build").fill(text); await press(page, button); };

async function open(page: Page) {
  await page.goto("./");
  await page.getByTestId("nav-meaning").click();
  const group = page.getByTestId("meaning-parts");
  if (await group.getAttribute("open") === null) await group.locator("summary").click();
}
async function words(page: Page, s: Set_, from = 0) {
  for (const [i, w] of s.words.entries()) {
    if (i < from) continue;
    await expect(heading(page, `Слово ${i + 1} з 5`)).toBeFocused();
    await press(page, right(w));
    await press(page, i < 4 ? "Далі: нове слово" : "Далі: утворити слова");
  }
}
async function builds(page: Page, s: Set_) {
  for (const [i, b] of s.build.entries()) {
    await expect(heading(page, `Утвори слово ${i + 1} з 3`)).toBeFocused();
    await type(page, b.answer_fi);
    await press(page, i < 2 ? "Далі: нове слово" : "Далі: твій текст");
  }
}

test("word parts: the meaning is chosen before any help; a miss brings the parts and one more choice, and the rule comes with the second key (prompted-self-repair)", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId("meaning-parts").getByRole("button")).toHaveCount(sets.length);
  await expect(row(page)).not.toContainText(set.focus_uk);
  await row(page).click();
  const [one, two, three] = set.words as [Word, Word, Word];
  await expect(heading(page, "Слово 1 з 5")).toBeFocused();
  await expect(page.locator(".prompt mark")).toHaveText(one.word_fi);
  await expect(parts(page)).toHaveCount(0);
  for (const hidden of [one.why_uk, set.cue_uk]) await expect(page.locator("main")).not.toContainText(hidden);
  expect(await serious(page)).toEqual([]);

  await press(page, wrong(one));
  await expect(heading(page, "Глянь на частини")).toBeFocused();
  await expect(parts(page).getByRole("listitem")).toHaveText(one.parts.map(p => p.fi + p.uk));
  await expect(page.locator("main")).toContainText(set.cue_uk);
  await expect(page.locator("main")).not.toContainText(one.why_uk);                                // the key still waits
  await expect(page.locator(".choices-set button")).toHaveCount(2);                                // the refused meaning is gone
  expect(await serious(page)).toEqual([]);
  await press(page, right(one));
  await expect(heading(page, "Тепер так")).toBeFocused();
  await expect(page.locator("main")).toContainText(`Твоя перша відповідь: ${wrong(one)}.`);
  await expect(page.locator("main")).toContainText(one.why_uk);
  await expect(rule(page)).toHaveCount(0);

  await page.getByTestId("keep-word").click();                                                     // one tap: the dictionary form, the meaning and the sentence
  await expect(page.getByTestId("word-kept")).toBeFocused();

  await press(page, "Далі: нове слово");
  await press(page, right(two));
  await expect(heading(page, "Так, саме це")).toBeFocused();
  await expect(rule(page)).toHaveText(set.rule_uk);
  await press(page, "Далі: нове слово");
  await expect(rule(page)).toHaveCount(0);
  await press(page, wrong(three));
  await press(page, three.options_uk[(three.correct_index + 2) % 3]!);                             // missed twice: the key says so plainly
  await expect(heading(page, "Тут інше значення")).toBeFocused();
  await page.goto("./");
  await page.getByTestId("nav-words").click();
  await expect(page.locator("main")).toContainText(one.base_fi);
});

test("word parts: a word built wrong gets the hint its letters allow, never the answer; an unfinished run resumes; understanding and building are reported apart", async ({ page }) => {
  await open(page);
  await row(page, pitka.id).click();
  await words(page, pitka);
  const [a, b, c] = pitka.build as [Build, Build, Build];
  await expect(page.locator("main")).toContainText(a.say_uk);
  await press(page, "Перевірити");
  await expect(page.getByRole("alert")).toHaveText("Спершу напиши слово.");
  await type(page, a.answer_fi);
  await press(page, "Далі: нове слово");
  await type(page, "loma asunto");
  await expect(heading(page, "Ще одна спроба")).toBeFocused();
  await expect(page.getByTestId("build-slip")).toHaveAttribute("data-slip", "apart");
  await expect(page.locator("main")).not.toContainText(b.answer_fi);
  expect(await serious(page)).toEqual([]);

  await page.locator("#parts-build").fill("lomaas");
  await page.reload();
  await page.getByTestId("nav-meaning").click();
  await expect(row(page, pitka.id)).toContainText("незавершене");
  await row(page, pitka.id).click();
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  await expect(page.locator("#parts-build")).toHaveValue("lomaas");
  await type(page, b.answer_fi, "Перевірити ще раз");
  await expect(heading(page, "Тепер так")).toBeFocused();
  await expect(page.getByText("У підсумку рахується лише перша спроба.")).toBeVisible();
  await press(page, "Далі: нове слово");
  await type(page, "maksupysäköinti");
  await expect(page.getByTestId("build-slip")).toHaveAttribute("data-slip", "order");
  await press(page, "Показати слово");
  await expect(heading(page, "Ось це слово")).toBeFocused();
  await expect(page.locator(".key-sentence mark")).toHaveText(c.answer_fi);
  await press(page, "Далі: твій текст");
  await page.locator("#parts-own").fill("Lähetin eilen asumistukihakemuksen. Pysäköintimaksu on kallis.");
  await press(page, "Завершити");
  const done = page.getByTestId("parts-done");
  await expect(done).toContainText("Збережено на цьому пристрої.");
  await expect(done).toContainText("Зрозуміло одразу: 5 з 5. Утворено одразу: 1 з 3.");
  await expect(done).toContainText("нові слова, без частин і правила до останньої відповіді");
  await press(page, "Наступний набір");
  await expect(heading(page, "Слово 1 з 5")).toBeFocused();
});

test("word parts: seven days later new words, no part, key or rule before the last answer; the long texts offer the check (spaced-retrieval)", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-23T09:00:00+02:00") });
  await page.goto("./");
  await page.getByTestId("nav-longread").click();
  await page.getByRole("list", { name: "Перед текстом" }).getByRole("button", { name: /Як зрозуміти довге незнайоме слово/ }).click();
  await words(page, set);
  await builds(page, set);
  await page.locator("#parts-own").fill("Huoneessani on kirjahylly ja työpöytä.");
  await press(page, "Завершити");
  await press(page, "До списку");
  await expect(row(page)).toContainText("перевірка на нових словах");
  await expect(row(page)).toContainText(set.focus_uk);
  await row(page).click();                                                                          // between the runs: the rule and the words met, never the new ones
  await expect(page.locator("main")).toContainText(set.words[4]!.why_uk);
  for (const w of set.delayed_check.words) await expect(page.locator("main")).not.toContainText(w.text_fi);
  await press(page, "До списку");

  await page.clock.setFixedTime(new Date("2026-12-30T09:00:00+02:00"));
  await page.reload();
  await expect(page.getByTestId("nav-meaning")).toContainText("на сьогодні: 1");
  await page.getByTestId("nav-longread").click();
  await expect(page.getByRole("list", { name: "Перед текстом" })).toContainText("перевірка сьогодні: нові слова");
  await page.getByRole("list", { name: "Перед текстом" }).getByRole("button").click();
  const { words: [a, b, c], build: [d, e] } = set.delayed_check as unknown as { words: [Word, Word, Word]; build: [Build, Build] };
  for (const [i, choice] of [wrong(a), right(b), right(c)].entries()) {
    await expect(heading(page, `Слово ${i + 1} з 3`)).toBeFocused();
    await expect(parts(page)).toHaveCount(0);
    await expect(rule(page)).toHaveCount(0);
    await press(page, choice);
  }
  for (const [i, text] of [d.answer_fi, "puhelin"].entries()) {
    await expect(heading(page, `Утвори слово ${i + 1} з 2`)).toBeFocused();
    await expect(page.locator("details.why")).toHaveCount(0);
    await type(page, text, "Далі");
  }
  await expect(heading(page, "Що вийшло")).toBeFocused();
  await expect(page.getByText("Зрозуміло одразу: 2 з 3. Утворено одразу: 1 з 2.")).toBeVisible();
  await expect(page.locator("main")).toContainText(`Твоя перша відповідь: ${wrong(a)}.`);
  await expect(page.locator("main")).toContainText(e.answer_fi);
  await expect(rule(page)).toHaveText(set.rule_uk);
  expect(await serious(page)).toEqual([]);
  await press(page, "Далі: твій текст");
  await page.locator("#parts-own").fill("Laukussani on kahvikuppi ja lasipurkki.");
  await press(page, "Завершити");
  await expect(page.getByTestId("parts-done")).toContainText("Цей набір завершено.");
});

test("word parts at 320 px: the longest word, its parts and the field fit without horizontal scroll", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await open(page);
  expect(await fits()).toBe(true);
  await row(page, pitka.id).click();
  for (const [i, w] of pitka.words.entries()) {
    expect(await fits(), w.word_fi).toBe(true);
    await press(page, wrong(w));
    expect(await fits(), `${w.word_fi}: parts`).toBe(true);
    await press(page, right(w));
    expect(await fits(), `${w.word_fi}: key`).toBe(true);
    await press(page, i < 4 ? "Далі: нове слово" : "Далі: утворити слова");
  }
  expect(await fits()).toBe(true);
  await type(page, "hakemusajokortti");
  expect(await fits()).toBe(true);
});
