import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, openLearnPage, test, type Page } from "./fixtures";

/**
 * «Мій прогрес» (DEC-09; UX-05, UIO-08, QL-09, R6-10, unseen-diagnostics): the level of the tasks that hold, separately for
 * reading and listening; how much is done, kept apart from it; and a check every two weeks on texts never met.
 */
const read = <T,>(path: string) => JSON.parse(readFileSync(new URL(`../../../learning/${path}`, import.meta.url), "utf8")) as T;
const library = read<{ items: { id: string; questions: { id: string; type: string }[] }[] }>("exercises/b1/reading-library/graded-reading-v1.json").items;
const labels = Object.assign({}, ...read<{ banks: { units: Record<string, string> }[] }>("plans/task-labels-v1.json").banks.map(b => b.units)) as Record<string, string>;
const of = (level: RegExp) => library.filter(t => level.test(labels[t.id]!));
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString();
const answers = (texts: typeof library, wrong: number, day: number) => texts.flatMap(t => t.questions.filter(q => q.type !== "open").map((q, i) => (
  { skill: "reading", taskId: q.id, status: "scored", correct: i >= wrong, response: "0", completedAt: daysAgo(day) })));
const done = (texts: typeof library, day: number) => texts.map(t => ({ skill: "writing", taskId: `${t.id}-transfer`, status: "ungraded", response: "x", completedAt: daysAgo(day) }));

async function withProgress(page: Page, diagnostics: object[]) {
  await page.addInitScript(v => { if (!localStorage.getItem("hospodar-yki:mvp:v1")) localStorage.setItem("hospodar-yki:mvp:v1", v); },
    JSON.stringify({ version: 1, attempts: [], cards: {}, diagnostics, errors: [], retention: [] }));
  await page.goto("./");
  await page.getByRole("button", { name: "Перенести прогрес з попередньої версії" }).click();
  await page.getByRole("button", { name: /Знайдено на цьому пристрої/ }).click();
  await page.getByLabel("У мене вже є копія оригіналу").check();
  await page.getByRole("button", { name: "Перенести прогрес" }).click();
  await expect(page.getByText(/Перенесено й перевірено/)).toBeVisible();
  await page.getByRole("button", { name: "На головну" }).click();
}
const shot = async (page: Page, name: string) => { if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/${name}.png`, fullPage: true }); };
const openProgress = async (page: Page) => { await page.getByRole("button", { name: /Мій прогрес/ }).first().click(); await expect(page.getByTestId("levels")).toBeVisible(); };

test("the level says which texts hold now, on how many answers it rests and what changed in a month; the count of finished tasks stands apart (DEC-09, UX-05, QL-09, R6-10)", async ({ page }) => {
  const easy = of(/A/).slice(0, 7), b1 = of(/ B1\.\d$/).slice(0, 12);
  await withProgress(page, [...answers(easy, 0, 45), ...done(easy, 45), ...answers(b1, 0, 10), ...done(b1.slice(0, 3), 10)]);
  await openProgress(page);
  const reading = page.getByTestId("level-reading");
  await expect(page.getByTestId("level-of-reading")).toHaveText("B1");
  await expect(reading).toContainText(/B1: (2\d) з \1 перших відповідей правильні, у \d+ текстах\./);
  await expect(reading).toContainText("Щоб судити про B1+: ще 3 тексти і 12 відповідей.");
  await expect(page.getByTestId("moved-reading")).toHaveText("За 30 днів: з A1.3–A2 до B1.");
  await expect(page.getByTestId("level-of-listening")).toHaveText("ще замало відповідей");
  await expect(page.getByTestId("level-base")).toContainText("ще не перевірено");
  await expect(page.getByTestId("done-reading")).toContainText("10 з ");
  await expect(page.getByTestId("levels")).toContainText("Письмо й говоріння: без рівня");
  for (const s of ["writing", "speaking"]) await expect(page.getByTestId(`level-${s}`)).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText("%");
  await page.getByText("Як це змінювалося").click();
  await expect(page.getByTestId("level-months").getByRole("row").nth(1)).toContainText("A1.3–A2");
  expect(await serious(page)).toEqual([]);
  await shot(page, "progress");
  // The next text of the difficulty that tells most opens from here.
  const next = reading.getByRole("button", { name: /^Далі:/ });
  await expect(next).toContainText("B1+");
  await next.click();
  await expect(page.getByTestId("levels")).toHaveCount(0);
  await page.goto("./");
  await openLearnPage(page);
  await expect(page.getByTestId("nav-progress")).toContainText("Читання B1 · зроблено 10 завдань");
  await shot(page, "learn");
});

test("the first check in two parts, reading then listening: nothing met before, no key before the last question of a text, a reload goes on, each part ends with its level, the second waits for the learner (unseen-diagnostics, LE-01, DEC-09)", async ({ page }) => {
  test.setTimeout(90_000);
  await withProgress(page, [...answers(of(/ B1\.\d$/).slice(0, 2), 0, 3), ...done(of(/ B1\.\d$/).slice(0, 2), 3)]);
  await openProgress(page);
  await expect(page.getByTestId("level-of-reading")).toHaveText("ще замало відповідей");
  await expect(page.getByTestId("progress-check")).toContainText("Перша перевірка, частина 1 з 2: читання");
  await page.getByTestId("check-go").click();
  await expect(page.getByRole("heading", { name: "Перевірка прогресу" })).toBeFocused();
  await shot(page, "check-intro");
  await page.getByTestId("check-begin").click();
  const next = page.getByRole("button", { name: "Відповісти" }), main = page.locator("main");
  const answerOne = async () => {
    const play = page.locator("audio");
    if (await play.count() && await page.locator("input[name=check-q]").first().isDisabled()) await play.evaluate((a: HTMLAudioElement) => { a.dispatchEvent(new Event("playing")); });
    const q = await page.locator(".question-focus").textContent();
    await page.locator("input[name=check-q]").first().check();
    await next.click();
    await expect(page.locator(".question-focus").filter({ hasText: q! })).toHaveCount(0);
  };
  await answerOne();
  await expect(main).not.toContainText("ключ:");
  await shot(page, "check-text");
  await page.reload();
  await expect(page.getByRole("button", { name: /Мій прогрес · час перевірити себе/ })).toBeVisible();
  await openProgress(page);
  await page.getByTestId("check-go").click();                                    // «Продовжити»
  await expect(page.locator(".question-focus")).toContainText("Питання 2 з");
  const through = async () => { for (let step = 0; step < 60 && !(await page.getByRole("heading", { name: "Що показала перевірка" }).count()); step++) {
    if (await next.count()) { await answerOne(); continue; }
    await expect(main).toContainText("ключ:");
    if (step < 12) await shot(page, "check-keys");
    await page.getByRole("button", { name: /^(Далі: (текст|запис)|Показати підсумок)$/ }).click();
  } };
  await through();
  await expect(page.getByRole("heading", { name: "Що показала перевірка" })).toBeFocused();
  await expect(page.getByTestId("check-result-reading")).toContainText(/правильно \d+ з \d+/);
  await expect(page.getByTestId("check-result-listening")).toHaveCount(0);
  await expect(main).toContainText("Лишилася друга частина: аудіювання");
  expect(await serious(page)).toEqual([]);
  await shot(page, "check-result");
  await page.getByRole("button", { name: "До мого прогресу" }).click();
  await expect(page.getByTestId("level-of-reading")).not.toHaveText("ще замало відповідей");
  await expect(page.getByTestId("progress-check")).toContainText("частина 2 з 2: аудіювання");
  await expect(page.getByTestId("done-scale")).toContainText("Тексти й записи з перевірок сюди не входять.");
  await shot(page, "check-second");
  await page.getByRole("button", { name: "Почати другу частину" }).click();
  await expect(main).toContainText("Частина 2 з 2: аудіювання");
  await page.getByTestId("check-begin").click();
  await through();
  await expect(page.getByTestId("check-result-listening")).toContainText(/правильно \d+ з \d+/);
  await expect(page.getByTestId("check-second")).toHaveCount(0);
  await page.getByRole("button", { name: "До мого прогресу" }).click();
  await expect(page.getByTestId("progress-check")).toContainText("Наступна через 14 днів");
  for (const s of ["reading", "listening"]) await expect(page.getByTestId(`level-of-${s}`)).not.toHaveText("ще замало відповідей");   // the first check is long enough to say something
});

test("a new learner sees an honest beginning: no level, nothing counted, and a first check to take (DEC-09, R6-08)", async ({ page }) => {
  await page.goto("./");
  await openProgress(page);
  for (const s of ["reading", "listening"]) await expect(page.getByTestId(`level-of-${s}`)).toHaveText("ще замало відповідей");
  await expect(page.getByTestId("done-scale")).toContainText("Усього 0 завдань з ");
  await expect(page.getByTestId("progress-check")).toContainText("Перша перевірка");
  await shot(page, "new");
  await page.getByText("Звідки береться рівень").click();
  await expect(page.getByTestId("level-how")).toContainText("рівень наших завдань, а не результат YKI і не прогноз");
});

test("the days and the check are part of the learner's data: noted after a save, in the copy, gone with the erase (LEARN-16, DEC-09)", async ({ page }) => {
  await withProgress(page, answers(of(/ B1\.\d$/).slice(0, 1), 0, 3));
  await openProgress(page);
  const stored = () => page.evaluate(() => localStorage.getItem("hospodar-yki:web:progress-log:v1"));
  await expect.poll(stored).toContain(of(/ B1\.\d$/)[0]!.id);
  await page.getByRole("button", { name: "На головну" }).click();
  await page.getByRole("button", { name: "Мої дані: копія й видалення" }).click();
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /Завантажити/ }).first().click()]);
  const copy = JSON.parse(readFileSync((await file.path())!, "utf8")) as { learn: { progress: { texts: Record<string, unknown> } } };
  expect(Object.keys(copy.learn.progress.texts)).toEqual([of(/ B1\.\d$/)[0]!.id]);
  await page.getByLabel("Увесь прогрес навчання").check();
  await page.getByLabel(/введи слово ВИДАЛИТИ/).fill("видалити");
  await page.getByRole("button", { name: "Видалити прогрес навчання" }).click();
  await expect.poll(stored).toBeNull();
});
