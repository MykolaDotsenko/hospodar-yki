import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, openList, openTile } from "./fixtures";
import { answerLessonQuestions } from "./helpers.ts";

/** Easy-Finnish short stories read aloud by a person (CURATED-09, comprehensible-input, read-while-listen-scaffold). */
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
async function openNovella(page: Page, level: string, title: RegExp) {
  await page.goto("./");
  await openTile(page, "nav-listening"); await openList(page, "novellas");
  const group = page.getByTestId(`novellas-${level}`), row = group.getByRole("button", { name: title });
  await expect(group).toBeVisible();
  for (const d of await group.locator("details").all()) if (!await d.evaluate(x => (x as HTMLDetailsElement).open)) await d.evaluate(x => { (x as HTMLDetailsElement).open = true; });
  if (!await group.evaluate(x => (x as HTMLDetailsElement).open)) await group.locator("summary").first().click();
  await row.click();
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await expect(page.getByRole("heading", { name: "Слухай" })).toBeVisible();
}

test("story read aloud (CURATED-09): own answers without the text; then the line being said, the quotes in the text and an own turn aloud", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openNovella(page, "A2.2", /Päivän yllätys/);
  await expect(page.getByText(/живий голос, повільне читання/)).toBeVisible();
  await expect(page.getByText(/Текст: Kaisa Riihimäki\. Хто читає, видавець не вказав/)).toBeVisible();
  await expect(page.getByText(/CC BY-SA 4\.0/)).toBeVisible();
  await expect(page.locator(".transcript, .line-now, audio track")).toHaveCount(0);                 // nothing of the text in the task
  await page.locator("audio").evaluate(a => a.dispatchEvent(new Event("playing")));
  await page.getByRole("button", { name: "До питань" }).click();
  await answerLessonQuestions(page, 5);
  await page.getByRole("button", { name: /Послухати ще раз із текстом і субтитрами/ }).click();
  const line = page.getByTestId("line-now");
  await expect(line).toContainText("Тут з'являтиметься рядок");
  await page.locator("audio").evaluate(a => { Object.defineProperty(a, "currentTime", { value: 5, configurable: true }); a.dispatchEvent(new Event("timeupdate")); });
  await expect(line.locator("[lang=fi]")).toHaveText(/\p{L}{3,}/u);                                 // the line said at that moment
  const said = await line.innerText();
  await page.locator("audio").evaluate(a => { Object.defineProperty(a, "currentTime", { value: 60, configurable: true }); a.dispatchEvent(new Event("timeupdate")); });
  await expect(line).not.toHaveText(said);
  await expect(page.getByTestId("answer-places").locator("mark")).toHaveCount(5);
  await expect(page.getByTestId("captions-note")).toContainText("на слух його ніхто не звіряв");
  expect(await serious(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/Самостійні відповіді записано окремо/)).toBeVisible();
  await expect(page.getByTestId("own-turn")).toContainText("Оцінки немає");
});

test("story read aloud: the list groups the stories by level, a long one advises listening in parts, and the course opens its story", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("./");
  await openTile(page, "nav-listening"); await openList(page, "novellas");
  await expect(page.getByRole("heading", { name: "Новели" })).toBeVisible();
  await expect(page.getByTestId("novellas").locator(":scope > details")).toHaveCount(3);
  await expect(page.getByTestId("novellas").locator(":scope > details[open]")).toHaveCount(1);     // one level open, the others a line each
  expect(await serious(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await openNovella(page, "B1", /^Leo ja Mats/);
  await expect(page.getByTestId("long-note")).toContainText("слухай частинами");
  await page.getByTestId("listen-mode").getByRole("button", { name: /^Частинами/ }).click();
  await expect(page.getByRole("heading", { name: /Слухай: частина 1 з/ })).toBeVisible();
  await expect(page.getByTestId("long-note")).toHaveCount(0);
});

test("story read aloud: a real playback runs and the line follows it (Chromium decodes the MP3)", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "real decoding of MP3 is checked where the browser build has the codec");
  await openNovella(page, "A2.2", /Päivän yllätys/);
  await page.getByRole("button", { name: /текст \(підтримка\)/i }).first().click();
  const audio = page.locator("audio");
  await audio.evaluate(a => { (a as HTMLAudioElement).muted = true; void (a as HTMLAudioElement).play(); });
  await expect.poll(() => audio.evaluate(a => (a as HTMLAudioElement).currentTime), { timeout: 15_000 }).toBeGreaterThan(1);
  await expect(page.getByTestId("line-now").locator("[lang=fi]")).toBeVisible({ timeout: 10_000 });
  await expect(page.locator(".transcript")).toBeVisible();
});
