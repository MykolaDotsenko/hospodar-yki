import AxeBuilder from "@axe-core/playwright";
import { expect, openTile, test, type Page } from "./fixtures";

/** «Путівник» (LEARN-02, UIO-01, UX-05): one road — what came back, a few new words, one new thing — that the learner starts and leaves. */
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true }).click();
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const shot = async (page: Page, name: string) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }); };
const wide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const goals = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("hospodar-yki:web:goals:v1")!));

test("the guide leads from today's new words to the next rule, and Home, the learning page and the guide name the same step", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install({ time: new Date("2026-12-30T09:00:00+02:00") });
  await page.goto("./");
  await openTile(page, "nav-guide");
  await expect(heading(page, "Путівник")).toBeVisible();
  await page.getByRole("radio", { name: /^A2\.2/ }).check();
  expect(await serious(page)).toEqual([]);
  await shot(page, "guide-start");
  await page.getByTestId("guide-start").click();
  expect((await goals(page)).guide).toEqual({ on: true, from: "a22" });

  await expect(page.locator("#guide-now")).toHaveText("Нові слова на сьогодні: 8.");
  await expect(page.locator("main ol.course-steps li")).toHaveText([/Повторити давнє.*нічого не чекає/, /Нові слова.*ще 8 нових слів/, /Щось одне нове.*Нове правило/]);
  await expect(page.getByTestId("road-a22")).toHaveAttribute("open", "");
  await expect(page.getByTestId("road-a22").locator("summary")).toContainText("ти тут");
  await expect(page.getByTestId("road-a13")).not.toHaveAttribute("open", "");                    // earlier stages are open to a tap, never pushed
  expect(await serious(page)).toEqual([]);
  expect(await wide(page)).toBeLessThanOrEqual(0);
  await shot(page, "guide-road");

  const step = (await page.locator("#guide-now").textContent())!;
  await page.getByTestId("up").click();
  await expect(page.locator("#learn-now")).toHaveText(step);
  await expect(page.getByTestId("nav-guide")).toContainText("Сходинка A2.2");
  await page.getByTestId("section-home").click();
  await expect(page.locator(".today-title").first()).toHaveText(step);
  await page.locator(".today .btn").first().click();
  await expect(page.getByTestId("new-check")).toBeVisible();                                      // straight to the words, no list in between

  await page.getByTestId("up").click(); await page.getByTestId("section-learn").click(); await openTile(page, "nav-guide");
  await page.getByTestId("guide-new").click();
  await expect(page.locator("main")).not.toContainText("ще 8 нових слів");
  await expect(page).toHaveTitle(/Граматика крок за кроком/);
});

test("changing the stage and stopping the guide keep the place in the course, and nothing on the road is locked", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-course");
  await page.getByRole("radio", { name: /^B1 / }).check();
  await press(page, "Почати курс");
  const place = (await goals(page)).course.at;
  await page.getByTestId("section-learn").click(); await openTile(page, "nav-guide");
  await expect(page.getByRole("radio", { name: /^B1 / })).toBeChecked();                          // begins where the learner already is
  await page.getByTestId("guide-start").click();
  expect((await goals(page)).course).toEqual({ on: false, at: place });
  await expect(page.getByTestId("guide-yki")).toBeVisible();
  await press(page, "Змінити сходинку");
  await page.getByRole("radio", { name: /^B2\.1/ }).check();
  await press(page, "Вести звідси");
  await expect(page.getByTestId("road-b21").locator("summary")).toContainText("ти тут");
  await page.getByTestId("road-a13").locator("summary").click();
  await page.getByTestId("road-a13-rules").click();
  await expect(page).toHaveTitle(/Граматика крок за кроком/);
  await page.getByTestId("section-learn").click(); await openTile(page, "nav-guide");
  await press(page, "Зупинити путівник");
  await expect(page.getByTestId("guide-start")).toBeVisible();
  expect(await goals(page)).toMatchObject({ guide: { on: false, from: "b21" }, course: { on: false, at: place } });
});

test("«Моя мета» offers the guide first among the ways to choose new tasks, and choosing a skill there lets the guide go", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-guide");
  await page.getByTestId("guide-start").click();
  await page.getByTestId("section-home").click();
  await expect(page.getByTestId("learn-focus")).toContainText("путівник");
  await press(page, "Змінити мету");
  await expect(page.getByRole("radio", { name: /^Путівник/ })).toBeChecked();
  await page.getByRole("radio", { name: /^Письмо/ }).check();
  await press(page, "Зберегти");
  await expect(page.getByTestId("learn-focus")).toContainText("письмо");
  expect((await goals(page)).guide.on).toBe(false);
});
