import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, openList, openTile } from "./fixtures";
import { answerLessonQuestions } from "./helpers.ts";

/** Passages of an unscripted conversation (CURATED-09, kirja-puhe, evidence-guided-listening). */
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
async function openTalk(page: Page, level: string, title: RegExp) {
  await page.goto("./");
  await openTile(page, "nav-listening"); await openList(page, "talks");
  const group = page.getByTestId(`talks-${level}`);
  await group.waitFor({ state: "attached" });
  for (const d of [group, ...await group.locator("details").all()]) await d.evaluate(x => { (x as HTMLDetailsElement).open = true; });
  await group.getByRole("button", { name: title }).click();
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await expect(page.getByRole("heading", { name: "Слухай" })).toBeVisible();
}

test("unscripted conversation (kirja-puhe): own answers without the text; then the text as it was said, the written forms recalled before they are shown, and an own turn aloud", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openTalk(page, "B1", /Esimerkki opiskelijoille/);
  await expect(page.getByText(/жива розмова без сценарію, звичайний темп/)).toBeVisible();
  await expect(page.getByText(/Johanna Granlund, Terhi Tapaninen, Maiju Paldán/)).toBeVisible();
  await expect(page.getByText(/CC BY 4\.0/)).toBeVisible();
  await expect(page.locator(".transcript, .line-now, audio track")).toHaveCount(0);                 // nothing of the text in the task
  await expect(page.getByTestId("spoken-forms")).toHaveCount(0);
  await page.locator("audio").evaluate(a => a.dispatchEvent(new Event("playing")));
  await page.getByRole("button", { name: "До питань" }).click();
  await answerLessonQuestions(page, 2);
  await page.getByRole("button", { name: /Послухати ще раз із текстом і субтитрами/ }).click();
  await expect(page.getByTestId("answer-places").locator("mark")).toHaveCount(2);
  await expect(page.getByTestId("captions-note")).toContainText("на слух текст ніхто не звіряв");
  const forms = page.getByTestId("spoken-forms");
  await expect(forms.getByText("semmonen", { exact: true })).toBeVisible();
  await expect(forms.getByText("sellainen", { exact: true })).toHaveCount(0);                       // the learner recalls first
  await forms.getByRole("button", { name: "Показати, як пишуть" }).click();
  await expect(forms.getByText("sellainen", { exact: true })).toBeVisible();
  await expect(forms).toContainText("Обидві форми правильні");
  await expect.poll(() => page.evaluate(() => document.activeElement !== document.body)).toBe(true);           // the pressed button is gone, the focus is not
  expect(await serious(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/Самостійні відповіді записано окремо/)).toBeVisible();
  await expect(page.getByTestId("own-turn")).toContainText("Оцінки немає");
});

test("unscripted conversation: the list groups the passages by level at 320 px, and a real playback runs (Chromium decodes the MP3)", async ({ page, browserName }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("./");
  await openTile(page, "nav-listening"); await openList(page, "talks");
  await expect(page.getByRole("heading", { name: "Жива розмова" })).toBeVisible();
  await expect(page.getByTestId("talks").locator(":scope > details")).toHaveCount(3);
  expect(await serious(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await openTalk(page, "B1+", /^Kumpaa kieltä nyt puhutaan/);
  test.skip(browserName !== "chromium", "real decoding of MP3 is checked where the browser build has the codec");
  await page.getByRole("button", { name: /текст \(підтримка\)/i }).first().click();
  const audio = page.locator("audio");
  await audio.evaluate(a => { (a as HTMLAudioElement).muted = true; void (a as HTMLAudioElement).play(); });
  await expect.poll(() => audio.evaluate(a => (a as HTMLAudioElement).currentTime), { timeout: 15_000 }).toBeGreaterThan(1);
  await expect(page.getByTestId("line-now").locator("[lang=fi]")).toBeVisible({ timeout: 10_000 });
});

test("another recording: who speaks and about what stays above the player until the questions; the passage keeps the credit and licence of its own source", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("./");
  await openTile(page, "nav-listening"); await openList(page, "talks");
  const group = page.getByTestId("talks-B1");
  await group.waitFor({ state: "attached" });
  for (const d of [group, ...await group.locator("details").all()]) await d.evaluate(x => { (x as HTMLDetailsElement).open = true; });
  await expect(group.getByRole("button", { name: /^Avoimet ovet/ })).toContainText("дім зустрічей");            // the list says what each conversation is about
  await group.getByRole("button", { name: /^Avoimet ovet/ }).click();
  await expect(page.getByTestId("scene")).toContainText("дім зустрічей для чоловіків у Тампере");
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await expect(page.getByRole("heading", { name: "Слухай" })).toBeVisible();
  await expect(page.getByTestId("scene")).toBeVisible();
  await expect(page.getByText(/CC BY-SA 4\.0/)).toBeVisible();
  await expect(page.getByText(/LAB-ammattikorkeakoulu/)).toBeVisible();
  await expect(page.getByText(/без сценарію/)).toHaveCount(0);                                      // the publisher does not say so about this one
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.locator("audio").evaluate(a => a.dispatchEvent(new Event("playing")));
  await page.getByRole("button", { name: "До питань" }).click();
  await expect(page.getByTestId("scene")).toHaveCount(0);
});

test("twenty-seven recordings: a passage from a new recording opens from its level, names its people and licence, and asks before it shows any text", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await openTalk(page, "B2.1", /^Ensimmäinen työntekijä/);
  await expect(page.getByTestId("scene")).toBeVisible();
  await expect(page.getByText(/Marja Vartiainen/)).toBeVisible();
  await expect(page.getByText(/CC BY-SA 4\.0/)).toBeVisible();
  await expect(page.locator(".transcript, .line-now, audio track")).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("new places by ear (CURATED-09): a visit to a mosque opens from its level; the people are named, no text shows before the answers, then the text and the everyday forms", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await openTalk(page, "B1", /^Erikoinen tuoli/);
  await expect(page.getByTestId("scene")).toContainText("мечеттю");
  await expect(page.getByText(/Розповідають Mina й Abbas/)).toBeVisible();
  await expect(page.getByText(/CC BY-SA 4\.0/)).toBeVisible();
  await expect(page.locator(".transcript, .line-now, audio track")).toHaveCount(0);
  await page.locator("audio").evaluate(a => a.dispatchEvent(new Event("playing")));
  await page.getByRole("button", { name: "До питань" }).click();
  await answerLessonQuestions(page, 3);
  await page.getByRole("button", { name: /Послухати ще раз із текстом і субтитрами/ }).click();
  await expect(page.getByTestId("answer-places").locator("mark")).toHaveCount(3);
  await expect(page.getByTestId("captions-note")).toContainText("на слух текст ніхто не звіряв");
  await expect(page.getByTestId("spoken-forms")).toBeVisible();
  expect(await serious(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("a talk said almost as it is written (evidence-guided-listening): the text comes after the answers as always, and no empty list of spoken forms stands under it", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await openTalk(page, "B2.1", /^Herkkä Itämeri/);
  await expect(page.getByText(/Liisa Pajari/)).toBeVisible();
  await expect(page.getByText(/CC BY 4\.0/)).toBeVisible();
  await expect(page.locator(".transcript, .line-now, audio track")).toHaveCount(0);
  await page.locator("audio").evaluate(a => a.dispatchEvent(new Event("playing")));
  await page.getByRole("button", { name: "До питань" }).click();
  await answerLessonQuestions(page, 3);
  await page.getByRole("button", { name: /Послухати ще раз із текстом і субтитрами/ }).click();
  await expect(page.getByTestId("answer-places").locator("mark")).toHaveCount(3);
  await expect(page.getByTestId("captions-note")).toContainText("на слух текст ніхто не звіряв");
  await expect(page.getByTestId("spoken-forms")).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("a level with many passages folds them theme by theme (UIO-01): the first three come from different themes, a theme is found without scrolling through all", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("./");
  await openTile(page, "nav-listening"); await openList(page, "talks");
  const level = page.getByTestId("talks-B1+");
  await level.evaluate(d => { (d as HTMLDetailsElement).open = true; });
  await expect(level.locator(":scope > ul > li")).toHaveCount(3);
  const travel = page.getByTestId("talks-B2.1");
  await travel.evaluate(d => { (d as HTMLDetailsElement).open = true; });
  await expect(level.locator(":scope > details").first()).not.toHaveAttribute("open");
  const total = await level.locator("li").count();
  expect(total).toBe(84);                                                                            // every passage is in the list once
  expect(new Set(await level.locator("li button").evaluateAll(b => b.map(x => x.getAttribute("data-opens")))).size).toBe(total);
  await travel.locator("summary", { hasText: "Подорожі й транспорт" }).click();
  await expect(travel.getByRole("list", { name: /Подорожі й транспорт/ }).getByRole("button").first()).toBeVisible();
  expect(await serious(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
