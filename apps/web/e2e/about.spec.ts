import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";

/** The first page (MVP, R12, DESIGN-02/11, brand identity §9 rule 10): a visitor with nothing stored. */
test.use({ storageState: { cookies: [], origins: [] } });

const title = (page: Page) => page.getByRole("heading", { level: 1, name: "Фінська для життя. Впевненість для YKI." });
const stage = (page: Page) => page.getByTestId("reel-stage");
const step = (page: Page, name: string) => page.getByRole("list", { name: "Кроки презентації" }).getByRole("button", { name });
const moment = async (page: Page) => Number(await stage(page).getAttribute("data-t"));
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => `${v.id} ${v.nodes[0]?.target}`);

test("first page: a new visitor meets it once, one press leads to the start, and Back never returns into it; later it opens from the foot of the app", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await expect(title(page)).toBeVisible();
  const start = page.getByRole("button", { name: "Почати", exact: true }).first();
  await expect(start).toBeInViewport({ ratio: 1 });                                          // the way in stands on a phone's first screen
  await expect(page.getByRole("navigation", { name: /Розділ/ })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("hospodar-yki:web:about-seen"))).toBeNull();   // looking stores nothing
  const entries = await page.evaluate(() => history.length);
  await start.click();
  await expect(page.getByRole("heading", { name: "Перший раз тут" })).toBeVisible();
  expect(await page.evaluate(() => history.length)).toBe(entries);                            // Home took its entry: Back at once has no first page to return to
  await page.getByTestId("nav-yki").click();
  await expect(page.getByRole("heading", { name: "Підготовка до YKI" }).first()).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Перший раз тут" })).toBeVisible();         // Home, not the first page
  await expect(title(page)).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Перший раз тут" })).toBeVisible();
  await expect(title(page)).toHaveCount(0);

  await page.getByTestId("open-about").click();
  await expect(title(page)).toBeVisible();
  await page.getByRole("button", { name: "До застосунку" }).first().click();
  await expect(page.getByRole("heading", { name: "Перший раз тут" })).toBeVisible();
});

test("first page: every «відкрити» leads to the place it names, so a claim can be seen for oneself", async ({ page }) => {
  for (const [press, where] of [["Відкрити навчання", "Вивчення фінської"], ["Відкрити підготовку", "Підготовка до YKI"], ["Послухати", "Аудіювання"], ["Спробувати письмо", "Письмо"]] as const) {
    await page.goto("./");
    await page.evaluate(() => localStorage.removeItem("hospodar-yki:web:about-seen"));
    await page.reload();
    await page.getByRole("button", { name: press, exact: true }).click();
    await expect(page.locator("main").getByRole("heading", { name: where }).first()).toBeVisible();
    await expect(title(page)).toHaveCount(0);
  }
});

test("SD-G04/IV2-AC-11 first page: the presentation plays once by itself when it is seen, stops and continues on a press, goes to any step, and ends without a loop", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("./");
  await expect(title(page)).toBeVisible();
  expect(await moment(page)).toBe(0);                                                        // below the first screen: not started
  await page.getByRole("button", { name: "Подивитися, як це працює" }).click();
  await expect(page.getByRole("heading", { name: "Від слова до дії" })).toBeFocused();
  await expect.poll(() => moment(page)).toBeGreaterThan(300);
  await page.getByRole("button", { name: "Пауза" }).click();
  const stopped = await moment(page);
  await page.waitForTimeout(400);
  expect(await moment(page)).toBe(stopped);
  await page.getByRole("button", { name: "Грати далі" }).click();
  await expect.poll(() => moment(page)).toBeGreaterThan(stopped);

  await step(page, "Потім розбір").click();
  await expect(stage(page)).toHaveAttribute("data-scene", "check");
  await expect(step(page, "Потім розбір")).toHaveAttribute("aria-current", "step");
  await step(page, "Симуляція YKI").click();
  await expect(page.getByRole("button", { name: "Показати ще раз" })).toBeVisible({ timeout: 20_000 });
  const end = await moment(page);
  await page.waitForTimeout(500);
  expect(await moment(page)).toBe(end);                                                      // no loop
  await page.getByRole("button", { name: "Показати ще раз" }).click();
  await expect(stage(page)).toHaveAttribute("data-scene", "situation");
});

for (const how of ["reduced motion", "calm view"] as const) test(`R7-12 first page with ${how}: nothing moves, every step opens as a finished picture`, async ({ page }) => {
  if (how === "reduced motion") await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  if (how === "calm view") { await page.getByRole("button", { name: "Спокійний режим" }).click(); await page.reload(); }
  await expect(title(page)).toBeVisible();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await stage(page).scrollIntoViewIfNeeded();
  const still = await moment(page);
  await page.waitForTimeout(400);
  expect(await moment(page)).toBe(still);
  await expect(page.getByRole("button", { name: /^(Пауза|Показати|Грати далі|Показати ще раз)$/ })).toHaveCount(0);
  await step(page, "Повернення").click();
  await expect(stage(page)).toHaveAttribute("data-scene", "return");
  await expect(stage(page).getByText("Kirjoita uusi viesti, jossa kerrot, että keittiön ikkunasta vetää.")).toHaveCSS("opacity", "1");
});

test("first page: ten seconds of real speech, the own answer before the text; a wrong answer shows the right one, and nothing is kept", async ({ page }) => {
  await page.goto("./");
  const part = page.getByRole("region", { name: "Послухай десять секунд фінської" });
  await expect(part.getByText("Hei, mahtuuko vielä yhdet vaunut?")).toHaveCount(0);
  await part.getByRole("button", { name: /на якій зупинці/ }).click();
  await expect(part.getByRole("status")).toContainText("Ні. Правильно: дізнатися, чи є місце ще для одного візочка.");
  await expect(part.getByText("Hei, mahtuuko vielä yhdet vaunut?")).toBeVisible();
  await part.getByRole("button", { name: "Відповісти ще раз" }).click();
  await part.getByRole("button", { name: /чи є місце/ }).click();
  await expect(part.getByRole("status")).toContainText("Так, саме це.");
  expect(await page.evaluate(() => Object.keys(localStorage).filter(k => /draft|goals|state/.test(k)))).toEqual([]);
});

test("R12 first page: it names where another product suits better, dates the comparison and calls itself neither best nor proven", async ({ page }) => {
  await page.goto("./");
  const part = page.getByRole("region", { name: "Чим це відрізняється від інших" });
  await expect(part.getByRole("link")).toHaveCount(7);  // seven of the eight products reviewed: «Справжня фінська» covers what Yle YKItreenit offers
  await expect(part).toContainText("станом на 28.10.2026");
  await expect(part).toContainText("тому «найкращим» ми себе не називаємо");
  await expect(page.getByRole("region", { name: "Чого ми не обіцяємо" })).toContainText("Користь для учнів ще не вимірювали");
});

for (const colorScheme of ["light", "dark"] as const) test(`first page, ${colorScheme}: readable and whole at 1280, 390 and 320 px and at 200 % text; one cut on the page`, async ({ page }) => {
  await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("./");
    await expect(title(page)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width}`).toBeLessThanOrEqual(width);
    expect(await serious(page), `${width}`).toEqual([]);
  }
  await page.addStyleTag({ content: "html { font-size: 200% !important; }" }).catch(() => page.evaluate(() => { document.documentElement.style.fontSize = "200%"; }));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const cuts = await page.evaluate(() => [...document.querySelectorAll("main *")].filter(e => getComputedStyle(e).clipPath.startsWith("polygon")).map(e => e.className));
  expect(cuts).toEqual(["about-hero"]);
});
