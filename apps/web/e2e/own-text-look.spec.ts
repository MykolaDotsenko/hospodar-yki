import { openPictures } from "./helpers.ts";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";

/**
 * One place in the learner's own text after any task that ends in writing (LEARN-11, LE-06; prompted-self-repair,
 * feedback-uptake-not-rewriting). The clinic's three cues are tested in writing-clinic.spec.ts.
 */
const MESSAGE = "Hei! Ekopiste on pysäköintihallissa. Tulen koti illalla. Minun nimi on Olena.";
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const stored = (page: Page) => page.evaluate(() => new Promise<string>((resolve, reject) => {
  const open = indexedDB.open("hospodar-yki:web:v1");
  open.onerror = () => reject(open.error);
  open.onsuccess = () => { const get = open.result.transaction("learner").objectStore("learner").get("current"); get.onsuccess = () => { open.result.close(); resolve(JSON.stringify(get.result)); }; };
}));

async function situation(page: Page, message: string, reply: string) {
  await page.goto("./");
  await openPictures(page);
  await page.getByTestId("photo-situations").getByRole("button", { name: /Екопункт у паркінгу/ }).click();
  await page.getByRole("button", { name: "Vaatteet" }).click();
  await page.getByRole("button", { name: "Далі: повідомлення" }).click();
  await page.getByLabel(/Твоє повідомлення фінською/).fill(message);
  await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
  await page.getByRole("button", { name: "Показати зразок" }).click();
  await expect(page.getByTestId("own-text-look")).toHaveCount(0);                                  // nothing before the text is saved
  await page.getByRole("button", { name: "Далі: ситуація змінюється" }).click();
  await page.getByLabel(/без фото й зразка/).fill(reply);
  await page.getByRole("button", { name: "Завершити" }).click();
  await expect(page.getByTestId("situation-done")).toContainText("Збережено на цьому пристрої");
}

test("own text after a short task: one place with a question, an optional repair that is not stored, then the next place; the saved text stays the unaided one", async ({ page }) => {
  await situation(page, MESSAGE, "En tiedä. Voit kysyä kaupasta.");
  const look = page.getByTestId("own-text-look");
  await expect(look.getByRole("heading", { name: "Придивись до свого тексту" })).toBeVisible();
  await expect(look.locator("[data-rule]")).toHaveCount(1);                                         // one place, not a list of mistakes
  await expect(look.locator("[data-rule]")).toHaveAttribute("data-rule", "where-to");
  await expect(look).toContainText("Tulen koti");
  await expect(look).not.toContainText("kotiin");                                                   // the form itself is never given
  await expect(look.getByRole("textbox")).toHaveCount(0);
  await expect(look.getByRole("button", { name: "Ще одне місце" })).toHaveCount(0);

  await look.getByRole("button", { name: "Виправити тут (за бажанням)" }).click();
  const field = look.getByRole("textbox");
  await expect(field).toHaveValue(MESSAGE);
  await expect(field).toBeFocused();
  await expect(look.getByRole("status")).toHaveText("Ще не змінено");
  await field.fill(MESSAGE.replace("koti ", "kotoa "));
  await expect(look.getByRole("status")).toHaveText("Змінено. Програма не каже, чи правильно: звір із прикладом.");
  expect(await serious(page)).toEqual([]);

  await look.getByRole("button", { name: "Ще одне місце" }).click();
  await expect(look.locator("[data-rule]")).toHaveAttribute("data-rule", "written-suffix");
  await expect(look.getByRole("heading", { name: "Придивись до свого тексту" })).toBeFocused();       // the new question is read from its start
  await expect(field).toHaveValue(MESSAGE.replace("koti ", "kotoa "));
  const saved = await stored(page);
  expect(saved).toContain("Tulen koti illalla");
  expect(saved).not.toContain("Tulen kotoa");
});

test("own text after a short task: nothing noticed means nothing shown — silence never reads as «correct»", async ({ page }) => {
  await situation(page, "Hei! Ekopiste on pysäköintihallissa. Sinne voi viedä paperia ja lasia.", "En tiedä. Voit kysyä kaupasta.");
  await expect(page.getByTestId("own-text-look")).toHaveCount(0);
});
