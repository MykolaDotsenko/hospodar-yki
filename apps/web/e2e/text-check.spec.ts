import AxeBuilder from "@axe-core/playwright";
import { expect, openTile, test, type Page } from "./fixtures";

/**
 * «Розбір тексту» as a whole: a text with many kinds of mistakes, narrow screen, no network
 * (LEARN-11, LE-06, CURATED-02; feedback-uptake-not-rewriting, error-bottleneck-deliberate).
 */
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const DRAFT = "Hei! Minä asun Turku kaksi vuotta. Minulla ei ole aika. Haluan ostan uusi hana. Odotan vastaus. Eilen minä soitan huolto. Tulkaa maanantai kello 9. Kiitos paljon. Terveisin Oleh";

async function draft(page: Page, text: string) {
  await page.goto("./");
  await openTile(page, "nav-writing");
  await page.getByRole("button", { name: /Kosteusvaurio epäilyttää/ }).click();
  await page.getByLabel(/Твій текст фінською/).fill(text);
  await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
  await page.getByRole("button", { name: "Зберегти чернетку й далі" }).click();
  await page.getByRole("button", { name: "Показати, що варто змінити" }).click();
  await page.getByRole("button", { name: "Далі: зразок" }).click();
  await page.getByRole("button", { name: "Переписати свій текст" }).click();
}

test("a draft with many places: five at once, the rest one tap away; every place has a reason; nothing is wider than a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await draft(page, DRAFT);
  const box = page.getByTestId("own-text-cues"), rows = box.locator(".check-list > li");
  await expect(rows).toHaveCount(5);
  await box.getByRole("button", { name: /^Показати ще \d/ }).click();
  const n = await rows.count();
  expect(n).toBeGreaterThanOrEqual(7);
  await expect(box.getByTestId("check-text").locator("mark")).toHaveCount(n);                          // the text and the list say the same
  for (const rule of ["where", "infinitive", "government", "none"]) await expect(box.locator(`[data-rule='${rule}']`).first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await expect(box).not.toContainText(/рівень B|бал/i);
  expect(await serious(page)).toEqual([]);
});

test("the breakdown works without a network and sends nothing anywhere", async ({ page, context }) => {
  await page.goto("./");
  await openTile(page, "nav-writing");
  await page.getByRole("button", { name: /Kosteusvaurio epäilyttää/ }).click();
  await page.getByLabel(/Твій текст фінською/).fill(DRAFT);
  await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
  await page.getByRole("button", { name: "Зберегти чернетку й далі" }).click();
  await page.getByRole("button", { name: "Показати, що варто змінити" }).click();
  await page.getByRole("button", { name: "Далі: зразок" }).click();
  const sent: string[] = [];
  page.on("request", r => { if (r.method() !== "GET" || new URL(r.url()).origin !== new URL(page.url()).origin || /Turku|hana/.test(r.url())) sent.push(r.url()); });
  await page.getByRole("button", { name: "Переписати свій текст" }).click();
  await expect(page.getByTestId("own-text-cues")).toHaveAttribute("data-ready", "yes");
  await context.setOffline(true);                                                                       // the word lists are here now: the next text needs no network
  await page.getByLabel(/Твій переписаний текст/).fill(DRAFT.replace("asun Turku", "asun Turussa"));
  await expect(page.getByTestId("own-text-cues").locator("[data-rule='where']").first()).toHaveAttribute("data-state", "fixed");
  await context.setOffline(false);
  expect(sent).toEqual([]);
});
