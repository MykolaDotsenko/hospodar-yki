import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, openLearnPage, openList, openTile, test } from "./fixtures";

/** The frame of an open exercise (owner request 30.12.2026; brand §9 rule 11): on a phone the task has the screen, the way out is one line. */
const top = async (page: Page, sel: string) => (await page.locator(sel).first().boundingBox())!.y;
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze()).violations
  .filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
async function openText(page: Page) {
  await page.goto("./");
  await openTile(page, "nav-reading"); await openList(page, "texts");
  await page.locator("main .choice").first().click();
  await expect(page.locator(".draft-bar")).toBeVisible();
}

for (const width of [390, 320]) test(`an open exercise on a phone keeps one line above itself, the way up; the text and the question are one press apart; at ${width} px (UIO-08, COG-07)`, async ({ page }) => {
  await page.setViewportSize({ width, height: 800 });
  await openText(page);
  await expect(page.locator("html")).toHaveAttribute("data-task", "open");
  await expect(page.getByTestId("section-learn")).toBeHidden();
  await expect(page.locator("header .brand")).toBeHidden();
  await expect(page.getByTestId("up")).toBeVisible();
  expect(await top(page, "main h1")).toBeLessThan(width === 390 ? 180 : 200);
  await expect(page.locator("main .btn:not(.secondary):visible")).toHaveCount(1);        // one filled button: the answer
  await page.getByRole("button", { name: /^До питання 1 з/ }).click();
  const answer = page.getByRole("button", { name: "Відповісти" });
  await expect(answer).toBeInViewport();
  await page.getByRole("button", { name: "До тексту" }).click();
  await expect(page.locator(".reading-text")).toBeInViewport();                         // back to where the reading stopped
  await expect(answer).not.toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect(await serious(page)).toEqual([]);
  await page.getByTestId("up").click();                                                  // the list again: the whole header is back
  await expect(page.getByTestId("section-learn")).toBeVisible();
  await expect(page.locator("html")).not.toHaveAttribute("data-task", "open");
});

test("on a wide screen the menu stays above an open exercise (UX-05)", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openText(page);
  await expect(page.getByTestId("section-learn")).toBeVisible();
  await expect(page.locator("header .brand")).toBeVisible();
});

test("a finished text offers the next one with one button and the list with the quiet one; the next opens as a new task (UX-05, LEARN-02)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await openText(page);
  const name = async () => page.locator("main .eyebrow [lang=fi]").first().innerText(), first = await name();
  const answer = page.getByRole("button", { name: "Відповісти" }), judged = page.getByRole("button", { name: "Те саме за змістом" });
  for (let i = 0; i < 12 && await answer.count(); i++) {
    const field = page.locator("#rq-open");
    if (await page.locator("main input[type=radio]").count()) await page.locator("main input[type=radio]").first().check(); else await field.fill("en tiedä");
    await answer.click();
    await page.waitForTimeout(150);
  }
  for (const b of await judged.all()) await b.click();
  await page.getByRole("button", { name: "Далі: написати" }).click();
  await page.locator("main textarea").first().fill("Hei! Tulisin mielelläni ensi viikolla.");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  const next = page.getByTestId("next-task");
  await expect(next).toHaveText("Наступний текст");
  await expect(page.locator("main .btn:not(.secondary):visible")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "До списку текстів" })).toBeVisible();
  await next.click();
  await expect(page.getByRole("button", { name: /^До питання 1 з/ })).toBeVisible();
  expect(await name()).not.toBe(first);
});

test("the learning page and «Ігри» name the same game for today, and the checks stand in «Мій прогрес» only (UIO-01, UX-05)", async ({ page }) => {
  await page.goto("./");
  await openLearnPage(page);
  const said = (await page.getByTestId("nav-games").locator("small").innerText()).replace("Сьогодні: ", "");
  await expect(page.locator("main [data-testid=nav-base], main [data-testid=nav-diagnostic]")).toHaveCount(0);
  await page.getByTestId("nav-games").click();
  await expect(page.getByTestId("games-lead")).toContainText(said);
  await page.goBack();
  await page.getByTestId("nav-progress").click();
  for (const id of ["nav-base", "nav-diagnostic"]) await expect(page.getByTestId(id)).toBeVisible();
  await page.getByTestId("nav-base").click();
  await expect(page.getByTestId("up")).toHaveText("Мій прогрес");                       // back to where it was opened
});
