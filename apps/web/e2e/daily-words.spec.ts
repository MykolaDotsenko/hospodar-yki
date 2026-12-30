import AxeBuilder from "@axe-core/playwright";
import { expect, openTile, test, type Page } from "./fixtures";

/** «Слова на сьогодні» (spaced-retrieval, R8-16): what came back first, then a few new words, found by own recall and learned at once. */
const KEY = "hospodar-yki:web:core-words:v1";
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true }).click();
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const shot = async (page: Page, name: string) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }); };

test("R8-16 words for today: the learner sets how many, recalls each word before its meaning, passes over the known ones and learns the unknown ones at once; a day later they come first", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-23T09:00:00+02:00") });
  await page.goto("./");
  await openTile(page, "nav-words"); await page.getByTestId("to-today").click();
  await expect(heading(page, "Слова на сьогодні")).toBeVisible();
  await expect(page.getByTestId("day-due")).toHaveText("Повторити: 0");
  await page.getByRole("radio", { name: /^4/ }).check();
  await expect(page.getByTestId("day-new")).toHaveText("Нові: 4");
  await expect(page.locator("main")).toContainText("Пропущений день нічого не забирає");
  expect(await serious(page)).toEqual([]);
  await shot(page, "day-start");
  await press(page, "Знайти 4 нові слова");
  const check = page.getByTestId("new-check"), found: string[] = [], known: string[] = [];
  for (let n = 0; n < 6; n++) {
    await expect(check).toContainText(`знайдено ${found.length} з 4`);
    await expect(page.getByTestId("word-meaning")).toHaveCount(0);                               // recall comes before the meaning
    await expect(page.getByRole("button", { name: "Знаю", exact: true })).toHaveCount(0);
    const word = (await check.locator(".word-big").first().textContent())!;
    if (n === 0) await shot(page, "day-check");
    await press(page, "Показати значення");
    await expect(page.getByTestId("word-meaning")).not.toBeEmpty();
    if (n === 0) { expect(await serious(page)).toEqual([]); await shot(page, "day-meaning"); }
    (n % 3 === 0 ? known : found).push(word);
    await press(page, n % 3 === 0 ? "Знаю" : "Ще ні");
  }
  await expect(heading(page, "Твої 4 нові слова")).toBeFocused();
  for (const w of found) await expect(page.getByRole("list", { name: "Нові слова" })).toContainText(w);
  expect(await serious(page)).toEqual([]);
  await shot(page, "day-found");
  expect(Object.keys((await page.evaluate(k => JSON.parse(localStorage.getItem(k)!), KEY)).words)).toHaveLength(6);
  await press(page, "Вчити ці слова");
  for (let n = 0; n < 4; n++) {                                                                   // each of the four is recalled at least once
    if (n === 0) await shot(page, "day-learn");
    await press(page, "Показати значення");
    await press(page, "Пам'ятаю");
  }
  await expect(page.getByTestId("word-done")).toContainText("З першої спроби згадано 4 з 4");
  await shot(page, "day-done");
  await press(page, "До слів на сьогодні");
  await expect(page.getByTestId("day-new")).toHaveText("Нові: сьогодні додано 4");
  await expect(page.locator("main")).toContainText("На сьогодні все");

  await page.clock.setFixedTime(new Date("2026-12-24T09:00:00+02:00"));
  await page.reload();
  await openTile(page, "nav-words"); await page.getByTestId("to-today").click();
  await expect(page.getByTestId("day-due")).toHaveText("Повторити: 4");
  await expect(page.getByRole("button", { name: "Повторити: 4 слова" })).toBeVisible();
  await press(page, "Знайти 4 нові слова");
  for (const w of [...known, ...found]) await expect(page.getByTestId("new-check").locator(".word-big").first()).not.toHaveText(w);   // never asked twice
  await press(page, "Завершити зараз");
  await expect(heading(page, "Слова на сьогодні")).toBeVisible();
});
