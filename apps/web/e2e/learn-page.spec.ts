import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test, openLearnPage, openTile } from "./fixtures";

/** «Вивчення фінської» (owner request 25.12.2026): one system instead of four, short enough to see at a glance. */
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze()).violations
  .filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const FOLDED = { reading: ["real", "library", "longread"], listening: ["sounds", "voices", "scenes", "media", "external"], speaking: ["practice", "pictures"], grammar: ["workshop", "meaning", "discovery"] };

test("the learning page: every exercise stands once, under the skill it trains; the folded line names what is inside; all five strands end within two phone screens (UX-05, UIO-01)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await openLearnPage(page);
  await expect(page.locator("main h2")).toHaveText(["Щодня", "Що тренувати", "Моє господарство у Фінляндії", "Усі навички разом"]);
  const ids = await page.locator("main [data-testid^=nav-]").evaluateAll(els => els.map(e => e.getAttribute("data-testid")!));
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids.length).toBe(28);                                                         // nothing was lost when the lists were merged; + the path of rules, the words and the game for today
  for (const [strand, items] of Object.entries(FOLDED)) {
    const fold = page.getByTestId(`more-${strand}`), line = fold.locator("summary");
    await expect(line).toBeVisible();
    await expect(line).toContainText(new RegExp(`Ще ${items.length} вид`));
    expect((await line.locator("small").innerText()).split(", ").length).toBe(items.length);
    for (const id of items) { await expect(fold.getByTestId(`nav-${id}`)).toHaveCount(1); await expect(page.getByTestId(`nav-${id}`)).toBeHidden(); }
    expect((await line.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  const places = (await page.locator(".estate").boundingBox())!.y;
  expect(places).toBeLessThan(2 * 844);                                                // what to train ends before the third screen
  expect(await serious(page)).toEqual([]);
  // Every row opened by the learner carries an icon that is really drawn.
  for (const strand of Object.keys(FOLDED)) await page.getByTestId(`more-${strand}`).locator("summary").click();
  expect(await page.locator("main [data-testid^=nav-] svg.icon").evaluateAll(els => els.filter(e => e.childElementCount === 0).length)).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect(await serious(page)).toEqual([]);
});

test("the learning page: a folded line says how much of it came back today, and an unfolded strand is still unfolded after Back from an exercise (UIO-08)", async ({ page }) => {
  await page.goto("./");
  await openLearnPage(page);
  const line = page.getByTestId("more-speaking").locator("summary");
  await expect(line).not.toContainText("на сьогодні");
  await openTile(page, "nav-practice");
  await page.getByRole("button", { name: /Фрази для життя/ }).click();
  await page.getByRole("button", { name: /^Картка 1 / }).click();
  await page.getByRole("textbox").fill("muuttaa");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: /Інакше/ }).click();
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByRole("textbox").fill("Muutin Suomeen viime vuonna.");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Картку збережено/)).toBeVisible();
  await page.clock.setFixedTime(new Date(Date.now() + 2 * 86_400_000));
  await page.goto("./");
  await openLearnPage(page);
  await expect(line).toContainText("Ще 2 види вправ · на сьогодні: 1");
  await expect(page.getByTestId("more-reading").locator("summary")).not.toContainText("на сьогодні");
  await line.click();
  await expect(page.getByTestId("nav-practice")).toContainText("повторити 1");
  await page.getByTestId("nav-pictures").click();
  await expect(page.locator("#learn-title")).toHaveCount(0);
  await page.goBack();
  await expect(page.locator("#learn-title")).toBeVisible();
  await expect(page.getByTestId("nav-pictures")).toBeVisible();
  await expect(page.getByTestId("nav-library")).toBeHidden();
});
