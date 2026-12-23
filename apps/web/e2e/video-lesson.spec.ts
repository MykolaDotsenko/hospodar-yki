import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";
import { answerLessonQuestions, finishClaesLesson, openVideoLesson } from "./helpers.ts";

/** Real speakers on video as listening lessons (CURATED-10, A11Y-03, UIO-02): own answers first, captions as help or afterwards. */
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const heard = (page: Page) => page.locator("video").evaluate(v => v.dispatchEvent(new Event("playing")));
const captions = (page: Page) => page.locator("video").evaluate(v => [...(v as HTMLVideoElement).textTracks].map(t => t.mode));

test("video lesson (A11Y-03, CURATED-10): a real speaker, own answers without captions; then the keys, the captions on, the quotes in the text and an own turn aloud; scored as own answers", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openVideoLesson(page, /Claes esittelee itsensä/);
  await expect(page.getByText(/живий голос, спокійний темп/)).toBeVisible();
  await expect(page.getByRole("link", { name: "джерело" })).toHaveAttribute("href", /^https:\/\/commons\.wikimedia\.org\//);
  await expect(page.getByText(/CC BY-SA 3\.0/)).toBeVisible();
  await expect(page.locator("video")).toHaveAttribute("poster", /\.jpg$/);
  await expect(page.locator("video track, .transcript")).toHaveCount(0);                           // no captions and no text in the task
  await page.getByRole("button", { name: "До питань" }).click();
  await expect(page.getByRole("alert")).toContainText("Спершу прослухай");                      // nothing was watched yet
  await heard(page);
  await page.getByRole("button", { name: "До питань" }).click();
  expect(await serious(page)).toEqual([]);
  await answerLessonQuestions(page, 5);
  await expect(page.locator("video track")).toHaveCount(0);                                        // the keys first
  await page.getByRole("button", { name: /Послухати ще раз із текстом і субтитрами/ }).click();
  await expect(page.locator("video track[kind=captions][srclang=fi]")).toHaveCount(1);
  await expect.poll(() => captions(page)).toEqual(["showing"]);                                    // on without looking for the CC button
  await expect(page.getByTestId("answer-places").locator("mark")).toHaveCount(5);
  await expect(page.getByTestId("captions-note")).toContainText("на слух їх ніхто не звіряв");
  await expect(page.getByRole("button", { name: /Послухати, де це сказано/ })).toHaveCount(5);
  expect(await serious(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/Самостійні відповіді записано окремо/)).toBeVisible();
  const turn = page.getByTestId("own-turn");
  await expect(turn.getByRole("heading", { name: "Тепер ти: скажи вголос" })).toBeVisible();
  await expect(turn).toContainText("Оцінки немає");
  await expect(turn.locator("[lang=fi]").first()).toContainText("Esittele itsesi");
  expect(await serious(page)).toEqual([]);
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.locator(".skill-lines li", { hasText: "Аудіювання" })).toContainText("з 5 перевірених відповідей правильні; 0 без оцінки");
});

test("after a video one new recording is only heard (IV2-02): the same theme, a real voice, no picture, captions or key before the answers; one tap opens it, and it waits there after a reload", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await finishClaesLesson(page);
  const offer = page.getByTestId("next-by-ear");
  await expect(offer.getByRole("heading", { name: "Тепер лише на слух" })).toBeVisible();
  await expect(offer.getByRole("button")).toHaveCount(1);
  await expect(offer).toContainText("та сама тема: Робота та навчання");
  await offer.scrollIntoViewIfNeeded();
  expect(await serious(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const title = (await offer.locator("[lang=fi]").innerText()).trim();
  await offer.getByRole("button").click();
  await expect(page.locator("h1")).toBeFocused();                                                   // it starts at its own top, not where the row was
  await expect(page.getByText(title).first()).toBeVisible();
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await expect(page.locator("video, track, .transcript, .evidence-span")).toHaveCount(0);           // the voice only
  await expect(page.locator("audio")).toHaveCount(1);
  await expect(page.getByText(/живий голос/).first()).toBeVisible();
  await page.goto("./");
  await page.getByTestId("nav-listening").click();
  await expect(page.getByText(title).first()).toBeVisible();                                        // an opened recording waits for its learner
});

test("video lesson: captions asked for before the answers come at once, are recorded as help first, and the answers stay ungraded", async ({ page }) => {
  await openVideoLesson(page, /Vanha elokuvateatteri Helsingissä/);
  await page.getByRole("button", { name: "Субтитри й текст (підтримка)" }).click();
  await expect(page.getByText(/З підтримкою відповіді зберігаються без оцінки/)).toBeVisible();
  await expect.poll(() => captions(page)).toEqual(["showing"]);
  await expect(page.locator(".transcript")).toContainText("Kinolan valkokangas oli vinoon asennettu");
  await expect(page.locator(".gloss-term, .evidence-span")).toHaveCount(0);                        // the text, not the answers' places
  await page.getByRole("button", { name: "До питань" }).click();
  await answerLessonQuestions(page, 5);
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/збережено без оцінки/)).toBeVisible();
});

test("video lesson in parts (UIO-02): a real playback stops by itself after a paragraph, then the question comes (Chromium decodes the video)", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "real decoding of VP9 and Opus is checked where the browser build has the codecs");
  await openVideoLesson(page, /Claes esittelee itsensä/);
  await page.getByTestId("listen-mode").getByRole("button", { name: /^Частинами/ }).click();
  await expect(page.getByRole("heading", { name: /Слухай: частина 1 з/ })).toBeVisible();
  const video = page.locator("video");
  await video.evaluate(v => { (v as HTMLVideoElement).muted = true; });
  await page.getByRole("button", { name: "Слухати частину 1" }).click();
  await expect.poll(() => video.evaluate(v => (v as HTMLVideoElement).currentTime), { timeout: 15_000 }).toBeGreaterThan(0.5);
  await expect(page.getByTestId("part-heard")).toBeVisible({ timeout: 25_000 });
  expect(await video.evaluate(v => (v as HTMLVideoElement).paused)).toBe(true);
  await expect(page.locator("video track, .transcript")).toHaveCount(0);
  await page.getByRole("button", { name: "До питання" }).click();
  await expect(page.getByText("Питання 1 з 5")).toBeVisible();
});

test("video in the media library (A11Y-03): before its task the card offers the task, no player with captions; after the own answers the video is free to watch, always with captions", async ({ page }) => {
  await page.goto("./");
  await page.getByTestId("nav-media").click();
  await page.getByRole("tab", { name: "Відео" }).click();
  await expect(page.locator("video")).toHaveCount(0);
  await expect(page.locator(".media-card")).toHaveCount(3);
  await expect(page.getByRole("button", { name: "Дивитися із завданням" })).toHaveCount(3);
  await expect(page.locator('[data-testid^="video-questions-"]')).toHaveCount(0);                  // open questions would give the content away
  expect(await serious(page)).toEqual([]);
  await page.getByTestId("video-task-claes-esittely").getByRole("button", { name: "Дивитися із завданням" }).click();
  await expect(page.getByText("Claes esittelee itsensä")).toBeVisible();
  await finishClaesLesson(page);
  await page.goto("./");
  await page.getByTestId("nav-media").click();
  await page.getByRole("tab", { name: "Відео" }).click();
  await expect(page.locator("video")).toHaveCount(1);
  expect(await page.locator("video").evaluateAll(els => els.every(v => v.querySelector("track[kind=captions]") !== null && (v as HTMLVideoElement).preload === "none" && (v as HTMLVideoElement).paused))).toBe(true);
  // The open questions of that video (CURATED-09): Finnish, Ukrainian on request, no key.
  const q = page.getByTestId("video-questions-claes-esittely");
  await expect(q.locator("ol").first().locator("li")).toHaveCount(3);
  await expect(page.getByText(/Правильна відповідь|Ключ/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Дивитися із завданням" })).toHaveCount(2);
  expect(await serious(page)).toEqual([]);
});
