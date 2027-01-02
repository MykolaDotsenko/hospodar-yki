import AxeBuilder from "@axe-core/playwright";
import { expect, openList, openTile, test, type Page } from "./fixtures";

/**
 * «Знайти слово» (methods finnish-morph-contrast, glosses, chunk-learning): any form → its dictionary form, meaning and what
 * each ending says. A reference page: nothing is asked or scored, and it stays out of tasks and of the exam.
 */
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => `${v.id}: ${v.nodes.map(n => n.target.join(" ")).join(", ")}`);
const openLook = async (page: Page) => { await page.goto("./"); await openTile(page, "nav-words"); await page.getByTestId("to-look").click(); await expect(page.getByRole("heading", { level: 1, name: "Знайти слово" })).toBeVisible(); };
const find = async (page: Page, text: string) => { await page.getByLabel("Слово так, як воно стоїть у тексті").fill(text); await page.getByRole("button", { name: "Знайти", exact: true }).click(); };
const result = (page: Page) => page.getByTestId("look-result");

test("look up: an inflected form gives the dictionary word, its meaning and every ending; one tap keeps the base word", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await openLook(page);
  await find(page, "taloissani");
  await expect(result(page).getByRole("heading", { level: 2 })).toBeFocused();
  await expect(result(page)).toContainText("talo — будинок");
  const rows = page.getByTestId("look-parts").getByRole("listitem");
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(1)).toContainText("-iмножина");
  await expect(rows.nth(2)).toContainText("-ssaде? у чому?");
  await expect(rows.nth(3)).toContainText("-niмій");
  expect(await serious(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: "Додати в словник" }).click();
  await expect(page.getByText("Додано у твій словник.")).toBeVisible();
  await page.getByRole("button", { name: "Відкрити" }).click();
  await expect(page.getByTestId("word-page")).toContainText("talo");
  await expect(page.getByTestId("word-page")).not.toContainText("taloissani");
});

test("look up: an ending leads to its rule in «Граматика крок за кроком»", async ({ page }) => {
  await openLook(page);
  await find(page, "pöydälle");
  await page.getByText("Приклади й правило").click();
  await page.getByTestId("look-item").getByRole("button", { name: /Граматика крок за кроком/ }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Що тут спільного?" })).toBeVisible();        // a rule not met yet starts with the own guess
});

test("look up: one form of several words, a spoken form, a slip and an unknown word are each told apart", async ({ page }) => {
  await openLook(page);
  await find(page, "alusta");
  await expect(result(page)).toContainText("Ця форма належить кільком словам");
  await expect(page.getByTestId("look-item").filter({ hasText: "alku" })).toBeVisible();
  await find(page, "oon");
  await expect(result(page)).toContainText("На письмі: olen");
  await find(page, "aikana");
  await expect(page.getByTestId("look-item").first()).toContainText("aikana — під час");
  await find(page, "paremmin");                                                                    // a comparing adverb, no form of «parempi»
  await expect(page.getByTestId("look-item")).toHaveCount(1);
  await expect(page.getByTestId("look-item")).toContainText("paremmin — краще");
  await find(page, "kaupungisa");
  await expect(result(page)).toContainText("Такої форми застосунок не знає");
  await result(page).getByRole("button", { name: "kaupungissa" }).click();
  await expect(result(page)).toContainText("kaupunki — ");
  await find(page, "qwrtzx");
  await expect(result(page)).toContainText("Такої форми застосунок не знає");
});

test("look up: a whole sentence opens word by word and the word is kept with that sentence; Ukrainian finds Finnish", async ({ page }) => {
  await openLook(page);
  await find(page, "Lapset leikkivät pihalla, kun tulin töistä kotiin.");
  const words = page.getByTestId("look-word");
  await expect(words).toHaveCount(7);
  await expect(words.nth(5).locator("summary").first()).toContainText("työ");
  await words.nth(5).locator("summary").first().click();
  await expect(words.nth(5).getByTestId("look-parts")).toContainText("основа слова työ: перед закінченням вона змінюється");
  await words.nth(5).getByRole("button", { name: "Додати в словник" }).click();
  await words.nth(5).getByRole("button", { name: "Відкрити" }).click();
  await expect(page.getByTestId("word-page")).toContainText("Lapset leikkivät pihalla, kun tulin töistä kotiin.");
  await page.goBack();
  await find(page, "будинок");
  await result(page).getByRole("button", { name: /^talo/ }).click();
  await expect(result(page)).toContainText("talo — будинок");
});

test("look up: adding a word typed in another form offers its dictionary form", async ({ page }) => {
  await page.goto("./"); await openTile(page, "nav-words");
  await page.getByRole("button", { name: "Додати перше слово" }).click();
  await page.getByLabel("Фінське слово або фраза").fill("hississä");
  await page.getByRole("list", { name: "Основна форма: додати одним дотиком" }).getByRole("button", { name: /^hissi / }).click();
  await expect(page.getByRole("status").filter({ hasText: "Додано:" })).toContainText("hissi");
});

test("a word selected in a task in another form is kept as its dictionary word; the task shows no meaning", async ({ page }) => {
  await page.goto("./"); await openTile(page, "nav-reading"); await openList(page, "texts");
  await page.getByRole("button", { name: /^Kirjaston kielikahvila/ }).click();
  await page.evaluate(() => {
    const w = document.createTreeWalker(document.querySelector("#main")!, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) { const at = n.textContent!.indexOf("ystävistä"); if (at < 0) continue; const r = document.createRange(); r.setStart(n, at); r.setEnd(n, at + 9); n.parentElement!.scrollIntoView({ block: "center" }); getSelection()!.removeAllRanges(); getSelection()!.addRange(r); return; }
  });
  const bar = page.getByTestId("word-catcher");
  await bar.getByRole("button", { name: "Додати в словник: ystävistä" }).click();
  await expect(bar.getByRole("status")).toHaveText("Збережено в «Мій словник» разом із реченням.");          // the meaning is kept, never said here (LE-01)
  await page.goto("./"); await openTile(page, "nav-words");
  await page.getByTestId("word-row").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("ystävä");
  await expect(page.locator(".word-sentence")).toContainText("uusista ystävistä");
  await expect(page.getByTestId("word-page")).toContainText("друг, подруга");
});
