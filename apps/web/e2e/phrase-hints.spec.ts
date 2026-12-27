import AxeBuilder from "@axe-core/playwright";
import { expect, test, openTile, type Page } from "./fixtures";

/**
 * Hints in «Практика» for a set phrase and for a verb with its case (keyword-mnemonic-retrieval, chunk-learning; LE-01,
 * DEC-08): one at a time, named before they open, never the whole answer. A phrase said with help returns sooner.
 */
const calm = async (page: Page) => {
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze()).violations.map(v => v.id)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
};
async function open(page: Page, kind: RegExp) {
  await page.goto("./");
  await openTile(page, "nav-practice");
  await page.getByRole("button", { name: kind }).click();
  await page.getByRole("button", { name: /^Картка 1 / }).click();
}
const hints = (page: Page) => page.getByTestId("practice-hints");
const more = (page: Page, name: string) => hints(page).getByRole("button", { name, exact: true }).click();

test("a phrase said with hints: its sentence with a gap, the first letters, half of every word; they survive a reload, and the phrase returns tomorrow without a miss, then with hints for its meaning", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.clock.install({ time: new Date("2026-12-27T09:00:00+02:00") });
  await open(page, /Фрази для життя/);
  await expect(page.getByText("переїхати до Фінляндії")).toBeVisible();
  await expect(hints(page).getByRole("listitem")).toHaveCount(0);                                  // no hint before it is asked for
  await page.locator("#pr-first").fill("muu");
  await more(page, "Підказка: речення з пропуском");
  await expect(hints(page).locator("[data-hint=context]")).toContainText("kolme vuotta sitten.");
  await expect(hints(page).locator("[data-hint=context]")).toBeFocused();
  await expect(hints(page).locator("[data-hint=context] .word-gap")).toHaveCount(2);
  await more(page, "Ще підказка: перші літери");
  await expect(hints(page).locator("[data-hint=letter]")).toContainText("m, усього 7 літер");
  await expect(page.locator("#pr-first")).toHaveValue("muu");                                       // what was typed stays
  await page.reload();
  await openTile(page, "nav-practice");
  await page.getByRole("button", { name: /Фрази для життя/ }).click();
  await page.getByRole("button", { name: /^Картка 1 / }).click();
  await expect(hints(page).getByRole("listitem")).toHaveCount(2);                                  // the help is remembered, not forgotten
  await more(page, "Ще підказка: половина кожного слова");
  await expect(hints(page).locator("[data-hint=half]")).toContainText("muut, усього 7 літер");
  await expect(hints(page).getByRole("button")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText(/muuttaa|Suomeen/);
  await calm(page);
  await page.locator("#pr-first").fill("muuttaa Suomeen");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(hints(page)).toHaveCount(0);
  await expect(page.getByText("Ти відкривав(ла) підказку, тож фраза повернеться раніше й тоді, коли відповідь та сама.")).toBeVisible();
  await page.getByRole("button", { name: "Те саме за змістом" }).click();
  await expect(page.getByLabel(/Своя асоціація для пам'яті/)).toBeVisible();                       // it needed help, so an own association may help it
  await calm(page);
  await page.getByRole("button", { name: "Далі" }).click();
  await expect(hints(page)).toHaveCount(0);                                                        // the new situation is the learner's own
  await page.locator("#pr-transfer").fill("Ystäväni muutti Suomeen.");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText("Згадано з підказкою, тому фраза повернеться раніше: завтра.")).toBeVisible();

  await page.clock.setFixedTime(new Date("2026-12-28T09:00:00+02:00"));
  await page.reload();
  await openTile(page, "nav-practice");
  await page.getByRole("button", { name: "Повторити" }).click();
  await expect(page.getByText("Цього разу спершу зрозумій фразу.")).toBeVisible();
  await more(page, "Підказка: перші літери значення");
  await expect(hints(page).locator("[data-hint=letter]")).toContainText("п, усього 9 літер");
  await expect(page.locator("main")).not.toContainText("переїхати");
  await calm(page);
});

test("a verb with its case: the verb and the beginnings of the words, never the ending or the name of the case; an opinion has no hints", async ({ page }) => {
  await open(page, /Керування дієслів/);
  await expect(page.getByText("Я чекаю автобуса на зупинці.")).toBeVisible();
  await more(page, "Підказка: дієслово");
  await expect(hints(page).locator("[data-hint=verb]")).toContainText("odottaa");
  await more(page, "Ще підказка: перші літери");
  await more(page, "Ще підказка: половина кожного слова");
  await expect(hints(page).locator("[data-hint=half]")).toContainText("bus, усього 6 літер");
  await expect(page.locator("main")).not.toContainText(/bussia|partitiivi|jotakin/);
  await calm(page);
  await page.locator("#pr-first").fill("Odotan bussin pysäkillä.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.locator("main")).toContainText("Odotan bussia pysäkillä.");
  await page.getByRole("button", { name: "Частково" }).click();
  await page.getByRole("button", { name: "Далі" }).click();
  await page.locator("#pr-transfer").fill("Odotan kesää.");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Цю фразу повторимо завтра/)).toBeVisible();                          // a hint makes no miss a hit
  await open(page, /Моя думка/);
  await expect(hints(page)).toHaveCount(0);
});
