import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page, openTile } from "./fixtures";

/**
 * «Базові слова» (R8-16; spaced-retrieval, yki-constructive-alignment): the most frequent words that no
 * other set has. The learner recalls the meaning first, sees the word in a sentence, and what is not known goes to «Мій
 * словник» — the only place where it is learned. Counts of words, never a level or a share.
 */
interface Word { id: string; group: number; word_fi: string; meaning_uk: string; sentence_fi: string; sentence_uk: string }
const { items } = JSON.parse(readFileSync(new URL("../../../knowledge/dictionaries/b1/core-words-v1.json", import.meta.url), "utf8")) as { items: Word[] };
const group = (g: number) => items.filter(i => i.group === g), ROUND = 15;
const KEY = "hospodar-yki:web:core-words:v1";
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true }).click();
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const stored = (page: Page) => page.evaluate(k => JSON.parse(localStorage.getItem(k) ?? "null") as { words: Record<string, { known: boolean }> } | null, KEY);
/** Answers a whole round; `known` decides by the place of the word in it. */
async function round(page: Page, words: readonly Word[], known: (n: number) => boolean) {
  for (const [n, w] of words.entries()) {
    await expect(page.getByTestId("core-check").locator(".word-big").first()).toHaveText(w.word_fi);
    await press(page, "Показати значення");
    await press(page, known(n) ? "Знаю" : "Ще ні");
  }
}
async function openCore(page: Page) {
  await page.goto("./");
  await openTile(page, "nav-words");
  await page.getByRole("button", { name: /^Базові слова/ }).click();
  await expect(heading(page, "Базові слова")).toBeVisible();
}

test("R8-16 a round of core words: own recall before the meaning, the answer kept at once, the unknown words go to the dictionary and are learned there", async ({ page }) => {
  const first = group(1).slice(0, ROUND);
  await openCore(page);
  await expect(page.locator("main")).toContainText("Це не перелік слів рівня B1 і не список того, що буде на іспиті");
  await expect(page.locator("main")).not.toContainText("%");
  expect(await serious(page)).toEqual([]);
  await page.getByTestId("core-go").click();
  const check = page.getByTestId("core-check");
  await expect(check).toContainText("1 з 15");
  await expect(check).not.toContainText(first[0]!.meaning_uk);                   // the meaning is not on the screen before the own recall
  await expect(check).not.toContainText(first[0]!.sentence_fi);
  await expect(page.getByRole("button", { name: "Знаю", exact: true })).toHaveCount(0);
  await press(page, "Показати значення");
  await expect(page.getByTestId("word-meaning")).toHaveText(first[0]!.meaning_uk);
  await expect(check).toContainText(first[0]!.sentence_uk);
  expect(await serious(page)).toEqual([]);
  await press(page, "Ще ні");
  expect((await stored(page))!.words).toMatchObject({ [first[0]!.id]: { known: false } });
  await expect(heading(page, "Знаєш це слово?")).toBeFocused();
  await round(page, first.slice(1), n => n > 1);                                 // the 2nd and 3rd words are unknown too
  await expect(heading(page, "Перевірено: 15 слів")).toBeFocused();
  await expect(page.locator("main")).toContainText("Знайомі: 12. Незнайомі: 3");
  await expect(page.getByRole("button", { name: "Додати: 3" })).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Додати: 3" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Додано: 3 слова" })).toBeVisible();
  await press(page, "До базових слів");
  await expect(page.getByTestId("core-1")).toContainText("знаєш: 12 · у словнику: 3");
  await expect(page.getByTestId("core-waiting")).toHaveCount(0);
  await expect(page.getByTestId("core-go")).toContainText("Далі: група 1");
  await press(page, "До словника");
  await expect(page.locator("main")).toContainText(first[0]!.word_fi);           // in the dictionary, with its schedule
  await page.reload();
  await openCore(page);
  await expect(page.getByTestId("core-1")).toContainText("знаєш: 12");
});

test("R8-16 a round left half-way keeps its answers; unknown words wait for the dictionary; a well-known group sends the learner on", async ({ page }) => {
  const first = group(1);
  await openCore(page);
  await page.getByTestId("core-go").click();
  await round(page, first.slice(0, 2), () => false);
  await press(page, "Завершити зараз");
  await expect(page.getByTestId("core-waiting")).toContainText("Незнайомі, ще не в словнику: 2");
  await page.getByTestId("core-waiting").click();
  await expect(heading(page, "Ще не додані слова")).toBeVisible();
  await page.getByRole("button", { name: "Додати: 2" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Додано: 2 слова" })).toBeVisible();
  // the next round goes on after the two words, and all of it is known: group 2 follows, group 1 stays open
  await press(page, "До базових слів");
  await page.getByTestId("core-go").click();
  await round(page, first.slice(2, 17), () => true);
  await expect(page.locator("main")).toContainText("Усі ці слова тобі знайомі.");
  await expect(page.getByRole("button", { name: /^Далі/ })).toBeVisible();
  await page.getByRole("button", { name: /^Далі/ }).click();
  await expect(page.getByTestId("core-check")).toContainText("1 з 15");
});

test("R8-16 an answer that cannot be saved is said so and is not counted; saving again goes on", async ({ page }) => {
  await openCore(page);
  await page.getByTestId("core-go").click();
  await press(page, "Показати значення");
  await page.evaluate(k => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) { if (key === k) throw new DOMException("full", "QuotaExceededError"); return real.call(this, key, value); };
    (window as unknown as { restoreSet: () => void }).restoreSet = () => { Storage.prototype.setItem = real; };
  }, KEY);
  await press(page, "Знаю");
  await expect(page.getByRole("alert")).toContainText("НЕ збережено");
  await expect(page.getByTestId("core-check")).toContainText("1 з 15");
  expect(await stored(page)).toBeNull();
  await page.evaluate(() => (window as unknown as { restoreSet: () => void }).restoreSet());
  await press(page, "Повторити збереження");
  await expect(page.getByTestId("core-check")).toContainText("2 з 15");
  expect((await stored(page))!.words[group(1)[0]!.id]).toMatchObject({ known: true });
});

test("yki-constructive-alignment: the preparation hub leads to the core words and says what is known in counts", async ({ page }) => {
  await page.goto("./");
  await page.getByTestId("nav-yki").click();
  await expect(page.getByTestId("yki-core-words")).toContainText(`${items.length} сл`);
  await page.getByTestId("yki-core-words").click();
  await expect(heading(page, "Базові слова")).toBeVisible();
});

test("LEARN-16 only core-word answers on the device: they can be erased with the learning progress, and the copy says they are not in it", async ({ page }) => {
  await openCore(page);
  await page.getByTestId("core-go").click();
  await round(page, group(1).slice(0, 1), () => true);
  await page.goto("./");
  await page.getByRole("button", { name: "Мої дані: копія й видалення" }).click();
  await expect(page.locator("main")).toContainText("без позначок «знаю» біля базових слів");
  await page.getByLabel("Увесь прогрес навчання").check();
  await page.getByLabel(/введи слово ВИДАЛИТИ/).fill("видалити");
  await page.getByRole("button", { name: "Видалити прогрес навчання" }).click();
  await expect(page.getByText(/Прогрес навчання видалено й перевірено/)).toBeVisible();
  expect(await stored(page)).toBeNull();
});
