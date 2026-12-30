import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, openList, openTile, test, type Page } from "./fixtures";

const T0 = new Date("2026-11-03T09:00:00+02:00"), DAY14 = new Date("2026-11-17T09:00:00+02:00"), DAY30 = new Date("2026-12-03T09:00:00+02:00");
type Item = { id: string; family: string; day: number; prompt_fi: string; answer_fi: string; explanation_uk: string };
const held = (JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/held-out/grammar-checks-v1.json", import.meta.url), "utf8")) as { items: Item[] }).items;
const lessons = (JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/held-out/listening-checks-v1.json", import.meta.url), "utf8")) as
  { lessons: { id: string; title_fi: string; questions: { prompt_fi: string; options_fi: string[]; correct_index: number }[] }[] }).lessons;
const of = (day: number) => held.filter(i => i.family === "location" && i.day === day);
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);

/** Three different place-case missions and one listening answer, all on 3.11.2026, brought in as an older backup. */
async function seed(page: Page) {
  const at = T0.toISOString();
  const attempts = ["b1-g-001", "b1-g-002", "b1-g-003"].map(taskId => ({ taskId, grammarTag: "illatiivi", firstAnswer: "x", firstCorrect: false, secondAnswer: "", repairCorrect: false,
    transferText: "Menen kotiin.", transferScoring: "ungraded", skill: "grammar", completedAt: at }));
  const state = { version: 1, attempts, cards: {}, errors: [], retention: [],
    diagnostics: [{ skill: "listening", taskId: "seed-q1", status: "scored", correct: true, response: "0", completedAt: at }] };
  await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k!)) localStorage.setItem(k!, v!); }, ["hospodar-yki:mvp:v1", JSON.stringify(state)]);
}

async function start(page: Page, now: Date) {
  await seed(page);
  await page.clock.install({ time: now });
  await page.goto("./");
  await page.getByRole("button", { name: "Перенести прогрес з попередньої версії" }).click();
  await page.getByRole("button", { name: /Знайдено на цьому пристрої/ }).click();
  await page.getByLabel("У мене вже є копія оригіналу").check();
  await page.getByRole("button", { name: "Перенести прогрес" }).click();
  await expect(page.getByText(/Перенесено й перевірено/)).toBeVisible();
  await page.getByRole("button", { name: "На головну" }).click();
}
const row = (page: Page) => page.getByTestId("grammar-checks").getByRole("listitem").filter({ hasText: "Місцеві відмінки" });

test("grammar check on withheld sentences: day 14 brings six new ones, no key before all six are saved; a wrong form is named, the result is a count, and day 30 brings others", async ({ page }) => {
  await start(page, DAY14);
  await expect(page.getByText(/настав 14-й день після початку практики — .*граматика/)).toBeVisible();
  await page.getByRole("button", { name: "Пройти" }).click();
  expect(await serious(page)).toEqual([]);
  await row(page).getByRole("button", { name: "Пройти перевірку дня 14" }).click();
  await expect(page.getByRole("heading", { name: /Місцеві відмінки.*перевірка дня 14/ })).toBeFocused();
  await expect(page.getByRole("heading", { name: "Відкладені перевірки за навичками" })).toHaveCount(0);       // one task on the screen
  const items = of(14), field = page.locator("#gc-field");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByRole("alert")).toContainText("Спершу напиши форму");
  for (const [n, item] of items.entries()) {
    await expect(page.getByText(`Речення ${n + 1} з 6`)).toBeVisible();
    await expect(page.getByText(item.prompt_fi)).toBeVisible();
    if (n > 0) await expect(field).toBeFocused();
    await expect(page.getByText(/ключ:|Правильно/)).toHaveCount(0);
    if (n === 1) { await page.getByRole("button", { name: "Не знаю" }).click(); continue; }
    await field.fill(n === 0 ? "kissa" : item.answer_fi);
    await field.press("Enter");
  }
  await expect(page.getByRole("heading", { name: "Правильно 4 з 6" })).toBeFocused();
  await expect(page.getByText("Перевірку збережено на цьому пристрої.")).toBeVisible();
  const first = page.locator(".skill-lines li").first();
  await expect(first).toContainText(`Ще не так · ключ: ${items[0]!.answer_fi}`);
  await expect(page.locator(".skill-lines li").nth(1)).toContainText("«не знаю»");
  await expect(page.getByText(/Це не рівень і не прогноз іспиту/)).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Готово" }).click();
  await expect(row(page)).toContainText("день 14: 4 з 6 (17.11.2026) · наступна – через 16 днів");
  await expect(row(page).getByRole("button")).toHaveCount(0);                                                   // once only
  await page.reload();
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByTestId("form-check-result")).toHaveText("Місцеві відмінки: де? звідки? куди?, день 14: 4 з 6 нових речень правильно з першої спроби");

  await page.clock.setFixedTime(DAY30);
  await page.goto("./");
  await page.getByRole("button", { name: "Пройти" }).click();
  await row(page).getByRole("button", { name: "Пройти перевірку дня 30" }).click();
  await expect(page.getByText(of(30)[0]!.prompt_fi)).toBeVisible();
  for (const old of items) await expect(page.getByText(old.prompt_fi)).toHaveCount(0);
});

test("the listening check of day 30 plays its own recording, which no lesson list shows; a missed window stays missed", async ({ page }) => {
  await start(page, DAY30);
  await page.getByRole("button", { name: "Пройти" }).click();
  const line = page.locator(".skill-lines li", { hasText: "Аудіювання" });
  await expect(line).toContainText("пропущено: день 7, день 14");
  await expect(row(page)).toContainText("день 14 пропущено, заднім числом не зараховується");
  await line.getByRole("button", { name: "Пройти перевірку дня 30" }).click();
  const lesson = lessons[2]!;
  await expect(page.getByText(lesson.title_fi)).toBeVisible();
  await expect(page.locator("audio")).toHaveAttribute("src", /hold-lainaamo/);
  await page.locator("audio").evaluate((a: HTMLAudioElement) => { a.muted = true; return a.play(); });
  for (const q of lesson.questions) {
    await expect(page.getByText(q.prompt_fi)).toBeVisible();
    await page.getByLabel(q.options_fi[q.correct_index]!, { exact: true }).check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await expect(page.getByText("Правильно з першої спроби")).toHaveCount(6);
  await page.goto("./");
  await openTile(page, "nav-listening"); await openList(page, "recordings");
  for (const l of lessons) await expect(page.getByText(l.title_fi)).toHaveCount(0);
});
