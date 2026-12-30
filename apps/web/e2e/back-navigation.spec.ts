import AxeBuilder from "@axe-core/playwright";
import { expect, test, startRehearsal, type Page, goOn, openList, openTile, openExam, openLearnPage } from "./fixtures";

/**
 * R10 mobile / UIO-08: the phone's Back gesture moves between the app's own screens. The app used to write nothing into
 * the browser history, so Back left the app — from a list one level below Home, or mid-task.
 */
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const h1 = (page: Page) => page.getByRole("heading", { level: 1 });

test("Back and Forward move between the app's own screens: a place, «Мій прогрес» and a skill list return to the screen they were opened from, where the learner left it, focus on the heading; the app is never left", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await expect(page.locator(".today")).toBeVisible();
  const home = await h1(page).innerText();

  // A place low on the learning page: Back returns there scrolled where the tile was, not to its top and not out of the app.
  await openLearnPage(page);
  const learn = await h1(page).innerText();
  const tile = page.getByTestId("place-services");
  await tile.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => scrollY);
  expect(before).toBeGreaterThan(200);
  await tile.click();
  await expect(page.getByRole("heading", { name: "Магазини та послуги", level: 1 })).toBeVisible();
  await expect(page).toHaveTitle(/Магазини та послуги/);
  await page.goBack();
  await expect(h1(page)).toHaveText(learn);
  await expect(page).toHaveTitle(/^Вивчення фінської/);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(before);
  await expect(h1(page)).toBeFocused();                                       // a screen reader hears the screen it is on
  await expect(tile).toBeInViewport();
  await page.goForward();                                                     // Forward reopens it
  await expect(page.getByRole("heading", { name: "Магазини та послуги", level: 1 })).toBeVisible();
  await page.goBack();
  await expect(h1(page)).toHaveText(learn);

  await page.goBack();                                                        // and once more: Home
  await expect(h1(page)).toHaveText(home);
  await expect(page).toHaveTitle(/^Головна/);

  // A skill list: Back to the learning page it was opened from, then Home; «Мій прогрес»: one Back.
  await openTile(page, "nav-reading");
  await expect(h1(page)).not.toHaveText(learn);
  await page.goBack();
  await expect(h1(page)).toHaveText(learn);
  await page.goBack();
  await expect(h1(page)).toHaveText(home);
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByRole("heading", { name: "Що вже вмієш і що далі", level: 1 })).toBeVisible();
  await page.goBack();
  await expect(h1(page)).toHaveText(home);
  expect(await serious(page)).toEqual([]);

  // Only the screen's name goes into the history: no learner text, answer or progress.
  const states = await page.evaluate(() => JSON.stringify(history.state));
  expect(states).toContain('"view":"home"');
  expect(page.url()).not.toContain("#");                                     // the address stays the app's own
});

test("Back from a «Ціла справа» step returns to its place with the step condition gone; a task's own draft comes back on Forward; history holds no learner text", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "place-services");
  await expect(page.getByRole("heading", { name: "Магазини та послуги", level: 1 })).toBeVisible();
  await page.locator("section.scenario").getByRole("button", { name: "Почати справу" }).click();
  await expect(page.getByTestId("scenario-banner")).toContainText("Ціла справа · Магазини та послуги.");
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Магазини та послуги", level: 1 })).toBeVisible();
  await expect(page.getByTestId("scenario-banner")).toHaveCount(0);
  await page.goForward();                                                     // the step again, with its condition
  await expect(page.getByTestId("scenario-banner")).toContainText("Слухай із метою");
  await page.goBack();

  // A writing task: the draft is the task's own (autosaved), Back and Forward reopen it; the history never holds it.
  await page.goBack();                                                        // Home
  await openTile(page, "nav-writing"); await openList(page, "formal");
  await page.getByRole("button", { name: /Kosteusvaurio epäilyttää/ }).click();
  const text = "Hei! Kylpyhuoneen seinässä on tumma läikkä.";
  await page.getByLabel(/Твій текст фінською/).fill(text);
  await expect(page.getByText("Чернетку збережено на цьому пристрої.")).toBeVisible({ timeout: 5000 });
  await page.goBack();
  await expect(page.locator("#skill-title")).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify(history.state))).not.toContain("läikkä");
  await page.goForward();                                                     // the writing screen resumes its own saved draft
  await expect(page.getByText("Незавершену майстерню відновлено з перевіреної чернетки на цьому пристрої.")).toBeVisible();
  await expect(page.getByLabel(/Твій текст фінською/)).toHaveValue(text);
});

test("inside an exam attempt Back does not leave: the task stays, a marked Ukrainian system notice names the attempt's own way out; after the attempt Back works again", async ({ page }) => {
  await page.goto("./");
  await openExam(page);
  for (const s of ["Читання", "Аудіювання", "Письмо"]) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
  await startRehearsal(page);
  await expect(page.getByText(/Tehtävä 1 \//)).toBeVisible();
  await expect(page.getByTestId("exam-back-notice")).toHaveCount(0);

  await page.goBack();
  await expect(page.getByText(/Tehtävä 1 \//)).toBeVisible();                // still in the attempt
  await expect(page.getByTestId("focus-brand")).toBeVisible();
  const notice = page.getByTestId("exam-back-notice");
  await expect(notice).toContainText("Кнопка «Назад» не виходить зі спроби.");
  await expect(notice).toHaveAttribute("lang", "uk");
  await expect(notice).toHaveAttribute("data-system-notice");
  await expect(notice.locator('span[lang="fi"]')).toHaveText("Keskeytä ja jatka myöhemmin");
  await expect(page.locator("section[data-exam-attempt]")).not.toContainText("Назад");   // the attempt itself stays Finnish-only
  await expect(page.locator(".learning-cue, .evidence-span, .feedback:not(.error), .draft-note")).toHaveCount(0);   // a system notice, not an aid
  await page.goBack();                                                        // again: still there
  await expect(page.getByText(/Tehtävä 1 \//)).toBeVisible();

  await page.getByRole("textbox").fill("Sopisiko perjantai kello kymmenen?");
  await expect(page.getByText("Tallennettu.", { exact: true })).toBeVisible({ timeout: 5000 });
  await page.getByRole("button", { name: "Keskeytä ja jatka myöhemmin" }).click();
  await expect(page.locator("a.brand")).toHaveCount(1);
  await expect(page.getByTestId("exam-back-notice")).toHaveCount(0);
  await openTile(page, "nav-reading");
  await page.goBack();                                                        // outside the attempt Back works as anywhere
  await expect(page.locator("#learn-title")).toBeVisible();
});

test("the reviewer workspace: «На головну» leaves #review (a reload stays on Home), Back returns to the workspace", async ({ page }) => {
  await page.goto("./#review");
  await page.getByRole("button", { name: "Я рецензент(ка) — відкрити" }).click();
  await expect(page.getByRole("heading", { name: "Робоче місце рецензента" })).toBeVisible();
  await page.getByRole("button", { name: "На головну" }).first().click();
  await expect(page.locator(".today")).toBeVisible();
  expect(new URL(page.url()).hash).toBe("");
  await page.goBack();
  await expect(page.getByRole("heading", { name: /рецензент/ }).first()).toBeVisible();
  expect(new URL(page.url()).hash).toBe("#review");
  await page.goForward();
  await expect(page.locator(".today")).toBeVisible();
  await page.reload();
  await expect(page.locator(".today")).toBeVisible();
});

test("the «Перейти до змісту» skip link moves focus to the content and keeps the screen — it used to send the learner Home from any screen", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-writing"); await openList(page, "formal");
  await page.getByRole("button", { name: /Kosteusvaurio epäilyttää/ }).click();
  await page.getByLabel(/Твій текст фінською/).fill("Hei! Kylpyhuoneen seinässä on tumma läikkä.");
  const heading = await h1(page).innerText();
  await page.getByRole("link", { name: "Перейти до змісту" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  await expect(h1(page)).toHaveText(heading);                                 // still the task, not Home
  await expect(page.getByLabel(/Твій текст фінською/)).toHaveValue("Hei! Kylpyhuoneen seinässä on tumma läikkä.");
  await expect(page.locator(".today")).toHaveCount(0);
});

test("what was typed in the last moment before Back or the header link is saved: the learner's whole text comes back (the last words used to be lost)", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-writing"); await openList(page, "formal");
  await page.getByRole("button", { name: /Kosteusvaurio epäilyttää/ }).click();
  const box = page.getByLabel(/Твій текст фінською/);
  await box.pressSequentially("Hei! Kylpyhuoneessa on läikkä.", { delay: 5 });
  await page.goBack();                                                        // at once, inside the 650 ms pause: nothing saved yet
  await expect(page.locator("#skill-title")).toBeVisible();
  await goOn(page);
  await expect(box).toHaveValue("Hei! Kylpyhuoneessa on läikkä.");
  await box.click(); await page.keyboard.press("Control+End");               // go on writing at the end
  await box.pressSequentially(" Voitteko tulla?", { delay: 5 });
  await page.locator("a.brand").click();                                      // the header link, inside the pause
  await expect(page.locator(".today")).toBeVisible();
  await openTile(page, "nav-writing"); await goOn(page);
  await expect(box).toHaveValue("Hei! Kylpyhuoneessa on läikkä. Voitteko tulla?");
});

test("a task's waiting save runs when the page is hidden (another app, the phone locks): the text survives the tab being discarded right after", async ({ page, context }) => {
  await page.goto("./");
  await openTile(page, "nav-writing"); await openList(page, "formal");
  await page.getByRole("button", { name: /Kosteusvaurio epäilyttää/ }).click();
  await page.getByLabel(/Твій текст фінською/).pressSequentially("Hei! Kylpyhuoneessa on läikkä.", { delay: 5 });
  await page.evaluate(() => {                                                 // the learner switches to another app
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(250);                                             // well inside the 650 ms pause
  await page.close({ runBeforeUnload: false });                              // the phone discards the tab
  const again = await context.newPage();
  await again.goto("./");
  await openTile(again, "nav-writing"); await goOn(again);
  await expect(again.getByLabel(/Твій текст фінською/)).toHaveValue("Hei! Kylpyhuoneessa on läikkä.");
});
