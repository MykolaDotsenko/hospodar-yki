import { openPictures } from "./helpers.ts";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";

/**
 * «Розбір твого тексту» after any task that ends in writing (LEARN-11, LE-06; prompted-self-repair,
 * feedback-uptake-not-rewriting). The clinic's breakdown of the draft is tested in writing-clinic.spec.ts.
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

test("own text after a short task: every place at once with its reason; the right form one tap away; the own repair is checked again and never stored", async ({ page }) => {
  await situation(page, MESSAGE, "En tiedä. Voit kysyä kaupasta.");
  const look = page.getByTestId("own-text-look"), places = look.locator(".check-list > li");
  await expect(look.getByRole("heading", { name: "Розбір твого тексту" })).toBeVisible();
  await expect(look.getByRole("status")).toHaveText("Знайдено 1 місце, яке варто змінити.");
  await expect(places).toHaveCount(1);
  await expect(places).toHaveAttribute("data-rule", "where-to");
  await expect(look.getByTestId("check-text").locator("mark")).toHaveText("koti");                   // marked in the learner's own text
  await expect(places).toContainText("питають «куди?»");
  await expect(places).not.toContainText("kotiin");                                                 // the form waits for a tap
  await expect(look.getByTestId("check-tone")).toContainText("nimeni");                             // «minun nimi»: relaxed, not a mistake
  await expect(look).toContainText("Програма бачить лише частину помилок");
  expect(await serious(page)).toEqual([]);

  await look.getByRole("button", { name: "Спершу виправити самостійно" }).click();
  const field = look.getByRole("textbox");
  await expect(field).toHaveValue(MESSAGE);
  await expect(field).toBeFocused();
  await field.fill(MESSAGE.replace("koti ", "kotia "));
  await look.getByRole("button", { name: "Перевірити ще раз" }).click();
  await expect(places).toHaveAttribute("data-state", "changed");
  await expect(places).toContainText("Змінено. Звір із правильною формою.");
  await field.fill(MESSAGE.replace("koti ", "kotiin "));
  await look.getByRole("button", { name: "Перевірити ще раз" }).click();
  await expect(places).toHaveAttribute("data-state", "fixed");
  await expect(look.getByRole("status")).toHaveText("Знайдено 1 місце, яке варто змінити. Змінено: 1 з 1.");
  await expect(places).toContainText("Виправлено: kotiin");

  await look.getByRole("button", { name: "Показати весь текст із виправленнями" }).click();
  await expect(look.getByRole("heading", { name: "Текст із виправленнями" })).toBeFocused();
  await expect(look.getByTestId("check-right-text")).toHaveText("Hei! Ekopiste on pysäköintihallissa. Tulen kotiin illalla. Minun nimi on Olena.");
  expect(await serious(page)).toEqual([]);
  const saved = await stored(page);
  expect(saved).toContain("Tulen koti illalla");
  expect(saved).not.toMatch(/Tulen kotia|Tulen kotiin illalla/);
});

test("own text after a short task: the right form opens with its case and the focus goes to it", async ({ page }) => {
  await situation(page, "Hei! Ekopiste on pysäköintihallissa. Menen kauppa illalla. Odotan bussi.", "En tiedä. Voit kysyä kaupasta.");
  const look = page.getByTestId("own-text-look");
  await expect(look.locator(".check-list > li")).toHaveCount(2);
  await look.getByRole("button", { name: /Показати правильно.*місце 2/ }).click();
  await expect(look.getByTestId("check-right")).toBeFocused();
  await expect(look.getByTestId("check-right")).toContainText("Правильно: bussia — від bussi, партитив");
  await expect(look).not.toContainText("kauppaan");                                                  // the other place stays closed
});

test("own text after a short task: a text without found places says only what the program saw — never «correct»", async ({ page }) => {
  await situation(page, "Hei! Ekopiste on pysäköintihallissa. Sinne voi viedä paperia ja lasia.", "En tiedä. Voit kysyä kaupasta.");
  const look = page.getByTestId("own-text-look");
  await expect(look.getByRole("status")).toHaveText("Помилок програма не побачила.");
  await expect(look).toContainText("не розуміє змісту, тож це не оцінка й не рівень");
  await expect(look).not.toContainText(/без помилок|все правильно|бездоганно/i);
});

const TOLD = "Hei! Ekopiste on pysäköintihallissa. Kerroin asiasta naapuri. Terveisin Olena";
test("a place without a rule is a question: the sentence first, the usual form one tap away, the own repair is looked at again, and it works without a network (LEARN-11, prompted-self-repair)", async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await situation(page, TOLD, "En tiedä. Voit kysyä kaupasta.");
  const look = page.getByTestId("own-text-look"), usual = look.getByTestId("check-usual").locator("> li");
  await expect(usual).toHaveCount(1);
  await expect(look.getByRole("status").first()).toHaveText("Правила помилок не знайшли, але дещо варто перечитати.");
  await expect(look.locator(".check-list > li")).toHaveCount(0);                                    // not among the mistakes
  await expect(look.getByRole("heading", { name: "Що ще варто перевірити" })).toBeVisible();
  await expect(look).toContainText("це запитання, а не виправлення");
  await expect(usual.locator("mark")).toHaveText("naapuri");
  await expect(usual).not.toContainText("naapurille");                                              // the form waits for a tap
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  expect(await serious(page)).toEqual([]);

  await context.setOffline(true);                                                                   // the weights are on the device now
  await look.getByRole("button", { name: "Спершу виправити самостійно" }).click();
  const field = look.getByRole("textbox");
  await field.fill(TOLD.replace("naapuri.", "naapurin."));
  await look.getByRole("button", { name: "Перевірити ще раз" }).click();
  await expect(usual).toHaveAttribute("data-state", "changed");
  await expect(usual).toContainText("Порівняй із тим, що тут зазвичай стоїть");
  await field.fill(TOLD.replace("naapuri.", "naapurille."));
  await look.getByRole("button", { name: "Перевірити ще раз" }).click();
  await expect(usual).toHaveAttribute("data-state", "fixed");
  await expect(usual).toContainText("Змінено так, як тут зазвичай пишуть.");
  await field.fill(TOLD);
  await look.getByRole("button", { name: "Перевірити ще раз" }).click();
  await usual.getByRole("button", { name: /^Показати, що тут зазвичай стоїть/ }).click();
  const form = look.getByTestId("check-usual-form");
  await expect(form).toBeFocused();
  await expect(form).toContainText("naapurille");
  await context.setOffline(false);
});

test.describe("the table of usual forms cannot be loaded", () => {
  test.use({ serviceWorkers: "block" });                                                            // else the offline copy hands it over
  test("the rules speak alone, and nothing is said to be missing (LEARN-11)", async ({ page, context }) => {
    let refused = 0;
    await context.route(/form-(weights|words)-v1/, r => { refused++; return r.abort(); });
    await situation(page, `${TOLD} Tulen koti illalla.`, "En tiedä. Voit kysyä kaupasta.");
    const look = page.getByTestId("own-text-look");
    await expect(look.locator(".check-list > li")).toHaveAttribute("data-rule", "where-to");
    await expect(look.getByTestId("check-usual")).toHaveCount(0);
    expect(refused).toBeGreaterThan(0);
  });
  test("a table that is still on its way does not hold up the rules (LEARN-11)", async ({ page, context }) => {
    await context.route(/form-weights-v1/, () => undefined);                                        // asked for, never answered
    await situation(page, `${TOLD} Tulen koti illalla.`, "En tiedä. Voit kysyä kaupasta.");
    const look = page.getByTestId("own-text-look");
    await expect(look.locator(".check-list > li")).toHaveAttribute("data-rule", "where-to", { timeout: 15_000 });
    await expect(look.getByTestId("check-usual")).toHaveCount(0);
  });
});
