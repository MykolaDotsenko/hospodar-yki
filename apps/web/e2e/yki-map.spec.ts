import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, openTile } from "./fixtures";
import { brokenWords, allQuests, throughSecondListen } from "./helpers.ts";

/** yki-constructive-alignment: the 9 YKI themes × 4 skills map, counts only; listening lessons now live in their places. */
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const map = (page: Page) => page.locator(".yki-map");
async function openProgress(page: Page) {
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByRole("heading", { name: "Карта підготовки: 9 тем YKI × 4 навички" })).toBeVisible();
}

test("YKI map: 9 themes × 4 skills, honest content gaps, counts only — and a listening lesson opened from its place fills its cell", async ({ page }) => {
  await openProgress(page);
  await expect(map(page).locator("tbody tr")).toHaveCount(9);
  await expect(map(page).locator("tbody td")).toHaveCount(36);
  await expect(map(page).locator("td[data-cell=gap]")).toHaveCount(0);                  // 16.11.2026 listening, 19.12.2026 writing (clinic drafts 007–010): no content gap left in the beta
  await expect(page.getByTestId("yki-map-summary")).toContainText("0 з 36 доступних");
  await expect(map(page)).toContainText("це не твоя слабкість");
  expect(await map(page).innerText()).not.toMatch(/\d\s*%|рівень [A-C]|B1|прогноз/);
  expect(await serious(page)).toEqual([]);

  await page.getByRole("button", { name: "На головну" }).click();
  await openTile(page, "place-services");
  await (await allQuests(page)).getByRole("button", { name: /Аудіювання · Kun verkkokaupan tilaus meni pieleen/ }).click();
  await expect(page.getByRole("button", { name: "Пропустити й слухати" })).toBeVisible();         // the lesson itself, not the list
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await page.locator("audio").evaluate(a => a.dispatchEvent(new Event("playing")));
  await page.getByRole("button", { name: "До питань" }).click();
  for (let i = 0; i < 4; i++) {
    await expect(page.getByText(`Питання ${i + 1} з 4`)).toBeVisible();
    await page.locator('input[name="lq"]').first().check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await throughSecondListen(page);
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/Самостійні відповіді записано окремо/)).toBeVisible();

  await openProgress(page);
  const services = map(page).locator("tr[data-place=services] td").nth(1);                         // listening column
  await expect(services).toHaveAttribute("data-cell", "tried");
  await expect(services).toContainText("1/11");                                                  // the long lesson, the theme dialogue and notice, two stories read aloud, the first step of the topic, a passage of the conversation, the bicycle message of the spare recordings
  await expect(page.getByTestId("yki-map-summary")).toContainText("1 з 36 доступних");
  await map(page).getByRole("button", { name: "Магазини та послуги" }).click();
  await expect(page.getByRole("heading", { name: "Магазини та послуги", level: 1 })).toBeVisible();
  await expect((await allQuests(page)).getByRole("button", { name: /Аудіювання · Kun verkkokaupan/ })).toContainText("ти вже пробував(ла)");
});

test("YKI map on a 390 px phone: no word is broken between lines; columns say the skill by icon and short name, the full name stays for screen readers; no sideways page scroll; at 200 % text the table box scrolls by keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openProgress(page);
  for (const name of ["Читання", "Аудіювання", "Письмо", "Говоріння"])
    await expect(map(page).getByRole("columnheader", { name, exact: true })).toBeAttached();
  await expect(map(page).locator("thead .col-short").first()).toBeVisible();
  await expect(map(page).locator(".col-legend")).toContainText("Пис. — письмо");
  // Every word of every visible cell sits on one line (no «Пис/ьмо», «Чит/анн/я»).
  const broken = await brokenWords(page, ".yki-map table");
  expect(broken).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const box = page.locator(".yki-map-scroll");
  await expect(box).not.toHaveAttribute("tabindex");                                           // it fits: no extra tab stop
  // 200 % text: the table scrolls inside its own box, never the page — and that box is then reachable without a mouse (WCAG 2.1.1).
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const region = page.getByRole("region", { name: /Карта підготовки таблицею/ });
  await expect(region).toHaveAttribute("tabindex", "0");
  await region.focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowRight");
  await expect.poll(() => region.evaluate(e => e.scrollLeft)).toBeGreaterThan(0);
  await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
  await expect(box).not.toHaveAttribute("tabindex");                                           // back to fitting: the tab stop goes again
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(map(page).locator("thead .col-short").first()).toBeHidden();                     // wide: full names in view
  await expect(map(page).locator("thead .col-full").first()).toBeVisible();
});
