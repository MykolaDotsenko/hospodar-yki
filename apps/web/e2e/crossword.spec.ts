import AxeBuilder from "@axe-core/playwright";
import { expect, test, openTile, type Page } from "./fixtures";

/**
 * «Кросворд» (spaced-retrieval, keyword-mnemonic-retrieval, gamification; LE-01, DEC-08, SENS-09): the learner's own words laid
 * across each other. A word recalled into empty squares counts as recalled alone; with a letter of its neighbour it returns sooner.
 */
const DAY1 = new Date("2026-12-28T09:00:00+02:00");
const UK: Record<string, string> = { ключ: "avain", ліфт: "hissi", вікно: "ikkuna", сусід: "naapuri", балкон: "parveke", лампа: "lamppu", ліжко: "sänky", стіл: "pöytä" };
const calm = async (page: Page) => {
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze()).violations.map(v => v.id)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
};
const open = async (page: Page) => { await openTile(page, "nav-words"); await expect(page.getByRole("heading", { level: 1, name: "Мій словник" })).toBeVisible(); };
async function paste(page: Page, words: Record<string, string>) {
  await page.getByRole("button", { name: /^Додати списком/ }).click();
  await page.getByLabel(/^По одному слову в рядку/).fill(Object.entries(words).map(([uk, fi]) => `${fi} - ${uk}`).join("\n"));
  await page.getByRole("button", { name: /^Додати: / }).click();
  await page.getByRole("button", { name: "До словника" }).click();
}
const clue = (page: Page) => page.locator(".cross-clue strong"), field = (page: Page) => page.locator("#cross-answer"), note = (page: Page) => page.getByTestId("cross-note");
const write = async (page: Page, fi: string) => { await field(page).fill(fi); await page.getByRole("button", { name: "Вписати", exact: true }).click(); };
const lettersKnown = async (page: Page) => !(await page.locator(".cross-letters .visually-hidden").textContent())!.startsWith("Літер ще немає");

test("own words: recalled into empty squares or with a neighbour's letter; a miss is written once more; the schedule hears only the first answers", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.clock.install({ time: DAY1 });
  await page.goto("./");
  await open(page);
  await paste(page, UK);
  await page.getByRole("button", { name: /^Кросворд/ }).click();
  await calm(page);
  await page.getByRole("button", { name: /^Мої слова/ }).click();
  const grid = page.getByTestId("cross-grid");
  await expect(grid).toHaveAttribute("aria-label", /вписано 0$/);
  await calm(page);
  const how: Record<string, string> = {}, total = await page.locator(".cross-list li").count();
  expect(total).toBeGreaterThanOrEqual(6);

  // the first word: another word that has no room is no answer, a misspelt one is, and it stays the first answer
  const first = (await clue(page).textContent())!, fi = UK[first]!;
  await write(page, "ihantoinensana");
  await expect(note(page)).toContainText("Не вміщується");
  await write(page, fi.slice(0, -1));
  await expect(note(page)).toContainText("Майже");
  await expect(grid.locator("text.cross-ch")).toHaveCount(0);                                       // nothing wrong enters the grid
  await write(page, fi);
  how[fi] = "не з першої спроби";
  await expect(note(page)).toContainText(`${fi} — ${first}`);
  await expect(field(page)).toBeFocused();                                                          // the next word can be typed at once
  await expect(grid.locator("text.cross-ch")).toHaveCount(fi.length);

  // a tap on the grid chooses a word that crosses it: its letter is help
  const target = page.locator(".cross-list button:not([disabled])");
  await target.first().click();
  await expect(field(page)).toBeFocused();
  // a word shown on request, the others written
  const shown = UK[(await clue(page).textContent())!]!;
  await page.getByRole("button", { name: "Показати слово" }).click();
  how[shown] = "не з першої спроби";
  await expect(note(page)).toContainText(shown);
  for (let n = 2; n < total; n++) {
    const uk = (await clue(page).textContent())!, letters = await lettersKnown(page);
    await write(page, UK[uk]!);
    how[UK[uk]!] = letters ? "згадано з допомогою" : "згадано";
    if (n < total - 1) await expect(note(page)).toContainText(UK[uk]!);
  }
  expect(Object.values(how)).toContain("згадано з допомогою");

  // the full grid gives the two words back, empty
  await expect(page.getByRole("heading", { level: 1, name: "Сітку заповнено" })).toBeFocused();
  await calm(page);
  await page.getByRole("button", { name: "Вписати ще раз: 2" }).click();
  for (let n = 0; n < 2; n++) { const uk = (await clue(page).textContent())!; expect([fi, shown]).toContain(UK[uk]); await write(page, UK[uk]!); if (n === 0) await expect(note(page)).toContainText(UK[uk]!); }
  const over = page.getByTestId("cross-over");
  await expect(over.getByRole("heading", { level: 1, name: "Кросворд складено" })).toBeFocused();
  for (const [w, said] of Object.entries(how)) await expect(over.getByRole("listitem").filter({ hasText: w })).toContainText(`${said} · повернеться завтра`);
  await calm(page);

  // the dictionary keeps those answers: every word waits for tomorrow, none for today except those that found no room
  await page.getByRole("button", { name: "До словника" }).click();
  await expect(page.getByTestId("word-count")).toContainText(total === 8 ? "На сьогодні все" : `На сьогодні: ${8 - total}`);
  await page.reload();
  await open(page);
  await expect(page.getByTestId("word-count")).toContainText(total === 8 ? "На сьогодні все" : `На сьогодні: ${8 - total}`);
});

test("words of a theme: hints open one at a time, the grid can be tapped, and the words that did not come go into the dictionary on request", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await open(page);
  await page.getByRole("button", { name: /^Базові слова/ }).waitFor();
  await paste(page, { ключ: "avain" });                                                              // too few words for an own crossword: the choice says so
  await page.getByRole("button", { name: /^Кросворд/ }).click();
  await expect(page.getByRole("button", { name: /^Мої слова/ })).toBeDisabled();
  await page.getByRole("button", { name: "Житло та побут" }).click();
  await expect(clue(page)).toBeVisible();
  const total = await page.locator(".cross-list li").count(), before = (await clue(page).textContent())!;
  await page.getByRole("button", { name: /^Підказка: / }).click();
  await expect(page.getByTestId("word-hints").getByRole("listitem")).toHaveCount(1);
  // a tap on a square of another word chooses that word
  const other = page.getByTestId("cross-grid").locator("g:not([data-now]) rect").first();
  await other.click();
  await expect(clue(page)).not.toHaveText(before);
  await expect(field(page)).toBeFocused();
  for (let n = 0; n < total; n++) await page.getByRole("button", { name: "Показати слово" }).click();
  await page.getByRole("button", { name: "Завершити", exact: true }).click();
  const over = page.getByTestId("cross-over");
  await expect(over).toContainText(`Без жодної літери згадано 0 з ${total}`);
  await calm(page);
  await over.getByRole("button", { name: /^Додати в словник: / }).click();
  await expect(over.getByRole("status")).toContainText("Додано в словник");
  await over.getByRole("button", { name: "Ще один кросворд" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Впиши слова" })).toBeFocused();
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "Кросворд" })).toBeVisible();
});

test("the field shows the real break of each word and moves only by a review; the game of the day follows what is due (spaced-retrieval, gamification; SENS-09, GAM-01)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.clock.install({ time: DAY1 });
  await page.goto("./");
  const bed = (n: number) => page.locator(`.field-beds [data-bed="${n}"]`), today = page.getByTestId("nav-games"), learn = () => openTile(page, "nav-words");
  await page.getByTestId("door-learn").click();
  await expect(today).toContainText(/Сьогодні: (?!кросворд)/);                              // no words yet: one of the games
  await page.goto("./");
  await learn();
  await paste(page, UK);
  await expect(bed(0)).toHaveAttribute("data-count", "8");
  await expect(bed(1)).toHaveAttribute("data-count", "0");
  await calm(page);

  // one card recalled, one missed: only the first moves
  await page.getByRole("button", { name: /^Картки/ }).click();
  for (const answer of ["Пам'ятаю", "Ще ні"]) {
    await page.getByRole("button", { name: "Показати значення" }).click();
    await page.getByRole("button", { name: answer, exact: true }).click();
    await expect(page.getByRole("button", { name: answer, exact: true })).toHaveCount(0);
  }
  await page.goto("./");
  await learn();
  await expect(bed(1)).toHaveAttribute("data-count", "1");
  await expect(bed(0)).toHaveAttribute("data-count", "7");

  // a month away changes nothing in it
  await page.clock.setFixedTime(new Date("2027-02-10T09:00:00+02:00"));
  await page.goto("./");
  await learn();
  await expect(bed(1)).toHaveAttribute("data-count", "1");
  await page.getByRole("button", { name: "Роздивитися поле" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Поле слів" })).toBeFocused();
  await expect(page.locator('.field-bed[data-bed="0"] li')).toHaveCount(7);
  await expect(page.locator("main")).not.toContainText(/очк|серія|рекорд|зів'я/i);
  await calm(page);
  await page.locator('.field-bed[data-bed="1"] li button').click();
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Поле слів");

  await page.goto("./");
  await page.getByTestId("door-learn").click();
  await expect(today).toContainText("кросворд із твоїх слів");
  await today.click();
  await expect(page.getByTestId("games-lead")).toContainText("8 слів чекають");                     // «Ігри» open with the game the learning page named
  await page.getByTestId("games-lead").getByRole("button").click();
  await expect(page.getByTestId("cross-grid")).toBeVisible();
});
