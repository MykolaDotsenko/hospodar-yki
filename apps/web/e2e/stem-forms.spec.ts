import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "./fixtures";

/** «Основа слова» (finnish-morph-contrast): the ending is given, the learner builds the stem; a day-7 check on new words before the rule. */
interface Word { lemma_fi: string; prompt_fi: string; answer_fi: string; ending_fi: string; translation_uk: string }
interface StemSet { id: string; title_uk: string; focus_uk: string; rule_uk: string; mixed?: boolean; words: Word[]; delayed_check: { words: Word[] } }
const { sets } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/grammar/stem-forms-v1.json", import.meta.url), "utf8")) as { sets: StemSet[] };
const set = sets.find(s => s.id === "st-kauppa")!, DRAFTS = "hospodar-yki:web:stem-forms-drafts:v1";
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const row = (page: Page, id = set.id) => page.locator(`[data-opens="stem:${id}"]`);
const field = (page: Page) => page.getByLabel(/Впиши форму слова/);
const write = async (page: Page, form: string, button = "Перевірити") => { await field(page).fill(form); await page.getByRole("button", { name: button, exact: true }).click(); };

async function open(page: Page) {
  await page.goto("./");
  await page.getByTestId("nav-meaning").click();
  await expect(page.getByRole("heading", { name: "Форма і значення", level: 1 })).toBeVisible();
  const group = page.getByTestId("meaning-stem");
  if (await group.getAttribute("open") === null) await group.locator("summary").click();
}
async function rest(page: Page, words: Word[], from: number) {
  for (let n = from; n < words.length; n++) {
    await page.getByRole("button", { name: `Далі: слово ${n + 1} з ${words.length}` }).click();
    await write(page, words[n]!.answer_fi);
  }
}

test("the stem of a word: examples first and no rule before the first own form; a wrong form is named without the key, repaired once, and an unfinished run resumes; only first answers are counted", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId("meaning-stem").getByRole("button")).toHaveCount(sets.length);
  await expect(page.getByRole("list", { name: "Мішанка: різні типи разом" }).getByRole("button")).toHaveCount(sets.filter(s => s.mixed).length);
  await expect(row(page)).toContainText("ще не пройдено");
  await expect(row(page)).not.toContainText(set.focus_uk);                                      // the change itself: not before the first run
  expect(await serious(page)).toEqual([]);
  await row(page).click();

  const [one, two] = set.words as [Word, Word];
  await expect(page.getByRole("heading", { name: "Слово 1 з 6" })).toBeFocused();
  await expect(page.getByRole("list", { name: "Приклади" }).getByRole("listitem")).toHaveCount(3);
  await expect(page.getByRole("heading", { name: "Правило" })).toHaveCount(0);
  await expect(page.getByText(one.translation_uk)).toBeVisible();                              // the meaning comes before the form
  expect(await serious(page)).toEqual([]);
  await write(page, one.lemma_fi + one.ending_fi);                                              // the ending glued to the dictionary form
  await expect(page.getByRole("heading", { name: "Ще одна спроба" })).toBeFocused();
  await expect(page.getByTestId("stem-slip")).toHaveAttribute("data-slip", "glued");
  await expect(page.getByTestId("stem-slip")).toContainText("перед ним саме слово теж змінюється");
  await expect(page.locator("main")).not.toContainText(one.answer_fi);
  expect(await serious(page)).toEqual([]);

  await page.reload();                                                                          // mid-run: the same step, the first answer kept
  await page.getByTestId("nav-meaning").click();
  await expect(row(page)).toContainText("незавершене — продовжиться з того самого кроку");
  await row(page).click();
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  await write(page, one.answer_fi, "Перевірити ще раз");
  await expect(page.getByRole("heading", { name: "Тепер так" })).toBeFocused();
  await expect(page.locator("mark.discovery-target")).toHaveText(one.answer_fi);
  await expect(page.getByText("У підсумку рахується лише перша спроба.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Правило" })).toBeVisible();                   // the rule: with the first key

  await page.getByRole("button", { name: "Далі: слово 2 з 6" }).click();
  await expect(page.getByRole("list", { name: "Приклади" })).toHaveCount(0);
  await write(page, "väärä");
  await expect(page.getByTestId("stem-slip")).toHaveAttribute("data-slip", "other");            // no guess about a form that says nothing
  await page.getByRole("button", { name: "Показати правильну форму" }).click();
  await expect(page.getByRole("heading", { name: "Правильна форма" })).toBeFocused();
  await expect(page.getByText("Твоя перша відповідь: väärä.")).toBeVisible();
  await rest(page, set.words, 2);

  await page.getByRole("button", { name: "Далі: ще раз те, що не вийшло" }).click();            // only the word that never came out right
  await expect(page.getByRole("heading", { name: "Ще раз це слово" })).toBeFocused();
  await expect(page.getByText(two.prompt_fi)).toBeVisible();
  await write(page, two.answer_fi);
  await expect(page.getByRole("heading", { name: "Тепер так" })).toBeVisible();
  await page.getByRole("button", { name: "Далі: твій текст" }).click();
  await page.getByLabel(/Твій текст фінською/).fill("Käyn usein kaupassa. Maksan kortilla.");
  await page.getByRole("button", { name: "Завершити" }).click();
  await expect(page.getByTestId("stem-done")).toContainText("Збережено на цьому пристрої");
  await expect(page.getByTestId("stem-done")).toContainText("Правильно з першої спроби: 4 з 6. Закінчення правильне, а основа ще ні: 1.");
  expect(await serious(page)).toEqual([]);
  expect(await page.evaluate(k => localStorage.getItem(k), DRAFTS)).toBeNull();
});

test("the stem of a word: seven days later four new words come before any key or rule, Home counts the check, and between the runs its words are not shown", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-23T09:00:00+02:00") });
  await open(page);
  await row(page).click();
  await write(page, set.words[0]!.answer_fi);
  await expect(page.getByRole("heading", { name: "Так", exact: true })).toBeFocused();
  await rest(page, set.words, 1);
  await page.getByRole("button", { name: "Далі: твій текст" }).click();
  await page.getByLabel(/Твій текст фінською/).fill("Käyn kaupassa.");
  await page.getByRole("button", { name: "Завершити" }).click();
  await page.getByRole("button", { name: "До списку" }).click();
  await expect(row(page)).toBeFocused();
  await expect(row(page)).toContainText("перевірка на нових словах");
  await expect(row(page)).toContainText(set.focus_uk);
  await row(page).click();
  await expect(page.getByRole("heading", { name: "Перший раз" })).toBeVisible();
  for (const w of set.delayed_check.words) await expect(page.locator("main")).not.toContainText(w.answer_fi);

  await page.clock.setFixedTime(new Date("2026-12-30T09:00:00+02:00"));
  await page.reload();
  await expect(page.getByTestId("nav-meaning")).toContainText("на сьогодні: 1");
  await page.getByTestId("nav-meaning").click();
  await expect(row(page)).toContainText("перевірка сьогодні: нові слова, без правила");
  await expect(row(page)).not.toContainText(set.focus_uk);
  await row(page).click();
  const words = set.delayed_check.words;
  await expect(page.getByRole("heading", { name: "Слово 1 з 4" })).toBeVisible();
  await write(page, words[0]!.lemma_fi + words[0]!.ending_fi, "Далі");
  await expect(page.getByRole("heading", { name: "Слово 2 з 4" })).toBeFocused();                // no verdict, no key: straight on
  await expect(page.getByTestId("stem-slip")).toHaveCount(0);
  for (const w of words.slice(1)) await write(page, w.answer_fi, "Далі");
  await expect(page.getByText("Правильно з першої спроби: 3 з 4.")).toBeVisible();
  await expect(page.locator("mark.discovery-target")).toHaveCount(4);
  await expect(page.getByRole("heading", { name: "Правило" })).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Далі: твій текст" }).click();
  await page.getByLabel(/Твій текст фінською/).fill("Kirja on repussa.");
  await page.getByRole("button", { name: "Завершити" }).click();
  await expect(page.getByTestId("stem-done")).toContainText("Цей набір завершено.");
  await page.getByRole("button", { name: "До списку" }).click();
  await expect(row(page)).toContainText("пройдено · через тиждень з першої спроби: 3 з 4");
});
