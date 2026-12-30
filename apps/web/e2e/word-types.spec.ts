import AxeBuilder from "@axe-core/playwright";
import { expect, openTile, test, type Page } from "./fixtures";

/** Words by type and level, and the drill of their forms (R8-16, LEARN-02; spaced-retrieval, finnish-morph-contrast). */
const KEY = "hospodar-yki:web:word-forms:v1";
const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true }).click();
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const shot = async (page: Page, name: string) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }); };
const wide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const stored = (page: Page) => page.evaluate(k => JSON.parse(localStorage.getItem(k) ?? "null"), KEY);

test("R8-16 words by type and level: the learner opens verbs of a stage, finds new ones by own recall, learns them and then recalls their forms", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install({ time: new Date("2026-12-30T09:00:00+02:00") });
  await page.goto("./");
  await openTile(page, "nav-words");
  await page.getByTestId("to-types").click();
  await expect(page.getByTestId("types-a13")).toHaveAttribute("open", "");
  await expect(page.getByTestId("types-a13").getByRole("listitem")).toHaveCount(7);
  await expect(page.locator("main")).toContainText("Офіційного переліку слів для рівнів немає");
  expect(await serious(page)).toEqual([]);
  expect(await wide(page)).toBeLessThanOrEqual(0);
  await shot(page, "types");
  await page.getByTestId("type-a13-verb").click();
  await expect(page.getByRole("heading", { level: 1, name: "Дієслова" })).toBeVisible();
  await expect(page.getByTestId("type-count")).toContainText("у словнику: 0");
  await shot(page, "type-verbs");
  await page.getByTestId("type-new").click();
  const found: string[] = [];
  for (let n = 0; n < 3; n++) {
    await expect(page.getByTestId("word-meaning")).toHaveCount(0);                               // own recall before the meaning
    found.push((await page.getByTestId("new-check").locator(".word-big").first().textContent())!);
    await press(page, "Показати значення");
    await press(page, "Ще ні");
  }
  await press(page, "Досить, вчити знайдені");
  await press(page, "Вчити ці слова");
  for (let n = 0; n < 3; n++) { await press(page, "Показати значення"); await press(page, "Пам'ятаю"); }
  await press(page, "Дієслова");
  await expect(page.getByTestId("type-count")).toContainText("у словнику: 3");
  await expect(page.getByTestId("type-forms")).toContainText("чекає: 3");
  await shot(page, "type-verbs-3");

  await page.getByTestId("type-forms").click();
  const drill = page.getByTestId("form-drill"), field = page.getByLabel("Форма слова для цього речення");
  await expect(drill).toContainText("1 з 3");
  await expect(page.getByTestId("form-frame")).toContainText("minä");
  await expect(page.getByTestId("word-forms")).toHaveCount(0);                                    // no form is shown before the own answer
  await expect(page.locator("html")).toHaveAttribute("data-task", "open");
  await shot(page, "form-ask");
  await field.fill("väärin"); await press(page, "Перевірити");
  await expect(page.getByTestId("form-verdict")).toHaveAttribute("data-right", "no");
  await expect(page.getByTestId("word-forms")).toBeVisible();                                     // the whole help stands at once
  expect(Object.values((await stored(page)).forms)).toMatchObject([{ lastCorrect: false, due: "2026-12-31" }]);
  expect(await serious(page)).toEqual([]);
  await shot(page, "form-key");
  await press(page, "Далі");
  await expect(drill).toContainText("2 з 3");
  await press(page, "Не пам'ятаю"); await press(page, "Далі");
  await field.fill("omamuoto"); await press(page, "Перевірити");
  await press(page, "Моя форма теж правильна");                                                    // the learner's own word replaces the judgement, it adds no second answer
  await expect(page.getByTestId("form-verdict")).toHaveAttribute("data-right", "yes");
  const cards = Object.values((await stored(page)).forms) as { reviews: number; lastCorrect: boolean }[];
  expect(cards.map(c => [c.reviews, c.lastCorrect])).toEqual([[1, false], [1, false], [1, true]]);
  await press(page, "Далі");
  for (let n = 0; n < 2; n++) { await expect(drill).toContainText("прийшла ще раз"); await press(page, "Не пам'ятаю"); await press(page, "Далі"); }
  await expect(page.getByTestId("forms-done")).toContainText("З першого разу: 1 з 3");
  await expect(page.getByTestId("forms-done")).toContainText("Повернуться завтра");
  expect(Object.values((await stored(page)).forms)).toEqual(cards);                                // the repeats change nothing
  await shot(page, "form-done");
});

test("«Форми слова»: an answer the browser refuses to keep is not judged, and the retry keeps it", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-words");
  await page.getByTestId("to-types").click();
  await page.getByTestId("type-a13-noun").click();
  await page.getByTestId("type-list").click();
  await press(page, /^Позначити наступні/);
  await press(page, /^Додати: 8$/);
  await press(page, "Вчити");
  await press(page, "Завершити зараз");
  await page.getByTestId("type-forms").click();
  await page.evaluate(k => { const set = Storage.prototype.setItem; (window as unknown as { back: () => void }).back = () => { Storage.prototype.setItem = set; };
    Storage.prototype.setItem = function (key, v) { if (key === k) throw new DOMException("full", "QuotaExceededError"); set.call(this, key, v); }; }, KEY);
  await press(page, "Не пам'ятаю");
  await expect(page.getByRole("alert")).toContainText("НЕ збережено");
  await expect(page.getByTestId("form-verdict")).toHaveCount(0);
  await page.evaluate(() => (window as unknown as { back: () => void }).back());
  await press(page, "Повторити збереження");
  await expect(page.getByTestId("form-verdict")).toBeVisible();
  expect(Object.keys((await stored(page)).forms)).toHaveLength(1);
});
