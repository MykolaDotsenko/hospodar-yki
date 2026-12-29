import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page, openTile } from "./fixtures";

/** «Справжня фінська» (evidence-guided-listening, extensive-reading, prompted-self-repair, spaced-retrieval): real texts and real recordings in turn, two questions each; then words of the texts in their forms. */
interface Q { prompt_fi: string; options_fi: string[]; correct_index: number; evidence_fi: string; why_uk: string }
interface Piece { id: string; kind: "read" | "hear"; title_uk: string; text_fi: string; questions: [Q, Q] }
interface Theme { id: string; title_uk: string; pieces: Piece[]; gaps: { before_fi: string; answer_fi: string; base_fi: string }[]; delayed_check: { pieces: [Piece, Piece] } }
const { themes } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/mixed/real-finnish-v1.json", import.meta.url), "utf8")) as { themes: Theme[] };
const theme = themes.find(t => t.id === "rf-work")!;
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const main = (page: Page) => page.locator("main");
const row = (page: Page) => page.locator(`[data-opens="real:${theme.id}"]`);
const started = (page: Page) => page.locator("audio").first().evaluate(a => a.dispatchEvent(new Event("playing")));
const pick = (page: Page, q: Q, right = true) => page.getByRole("group", { name: q.prompt_fi }).getByRole("radio", { name: q.options_fi[right ? q.correct_index : (q.correct_index + 1) % 3]!, exact: true }).check();
const words = (text: string) => text.split(/\s+/).slice(0, 6).join(" ");

async function openTheme(page: Page) {
  await openTile(page, "nav-reading");
  await page.getByRole("list", { name: "Справжня фінська" }).getByRole("button", { name: /Усі теми/ }).click();
  await expect(heading(page, "Справжня фінська")).toBeVisible();
  await row(page).click();
}
async function answer(page: Page, p: Piece, button = "Перевірити", right = true) {
  await expect(heading(page, p.title_uk)).toBeFocused();
  if (p.kind === "hear") await started(page);
  for (const q of p.questions) await pick(page, q, right);
  await press(page, button);
}
const next = (i: number) => i === 4 ? "Далі: слова й форми" : theme.pieces[i + 1]!.kind === "read" ? "Далі: текст" : "Далі: запис";

test("real Finnish: a miss is sent to its own place and asked once more, only then the key; a recording opens its answers when it sounds and hides its text (evidence-guided-listening, prompted-self-repair)", async ({ page }) => {
  await page.goto("./");
  await openTheme(page);
  const [text, sound, ...rest] = theme.pieces as [Piece, Piece, ...Piece[]];
  await expect(heading(page, text.title_uk)).toBeFocused();
  await expect(main(page)).toContainText(words(text.text_fi));
  await expect(page.locator("mark")).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
  await press(page, "Перевірити");
  await expect(page.getByRole("alert")).toHaveText("Обери відповідь на обидва питання.");
  await pick(page, text.questions[0], false); await pick(page, text.questions[1]);
  await press(page, "Перевірити");

  await expect(heading(page, "Подивись на це місце ще раз")).toBeFocused();
  await expect(page.getByRole("group")).toHaveCount(1);                                             // what was right is not asked again
  await expect(page.getByRole("radio")).toHaveCount(2);                                             // the refused answer is gone
  await expect(page.locator("mark")).toHaveText(text.questions[0].evidence_fi);
  await expect(main(page)).not.toContainText(text.questions[0].why_uk.slice(0, 40));
  await pick(page, text.questions[0]);
  await press(page, "Перевірити ще раз");
  await expect(main(page)).toContainText("з другого разу правильно");
  await expect(main(page)).toContainText(`Твоя перша відповідь: ${text.questions[0].options_fi[(text.questions[0].correct_index + 1) % 3]}`);
  expect(await serious(page)).toEqual([]);

  await press(page, "Далі: запис");
  await expect(heading(page, sound.title_uk)).toBeFocused();
  await expect(page.getByRole("button", { name: "Перевірити", exact: true })).toBeDisabled();
  await expect(main(page)).not.toContainText(words(sound.text_fi));
  await pick(page, sound.questions[0], false);                                                      // chosen before anything sounded …
  await page.reload();
  await openTheme(page);
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  await expect(page.getByRole("button", { name: "Перевірити", exact: true })).toBeDisabled();       // … proves no listening after a reload either
  await started(page);
  for (const q of sound.questions) await pick(page, q, false);
  await page.reload();                                                                              // an unfinished run comes back where it was
  await openTheme(page);
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  await press(page, "Перевірити");
  await expect(heading(page, "Послухай це місце ще раз")).toBeFocused();
  await expect(page.getByTestId("passage")).toHaveCount(2);
  await expect(main(page)).not.toContainText(words(sound.text_fi));
  await press(page, "Показати відповіді");
  await expect(main(page)).toContainText(words(sound.text_fi));
  await press(page, next(1));

  for (const [i, p] of rest.entries()) { await answer(page, p); await press(page, next(i + 2)); }
  for (const [i, g] of theme.gaps.entries()) if (i) await page.locator(`#real-w${i}`).fill(g.answer_fi);  // the first field stays empty
  expect(await serious(page)).toEqual([]);
  await press(page, "Перевірити");
  await expect(page.getByTestId("real-gap-keys")).toContainText("Поле лишилося порожнім.");
  await press(page, "Завершити");
  const done = page.getByTestId("real-done");
  await expect(done).toContainText("Збережено на цьому пристрої.");
  await expect(done).toContainText("Читання: 5 з 6");
  await expect(done).toContainText("Аудіювання: 2 з 4");
  await expect(done).toContainText("Слова й форми: 4 з 5");
});

test("real Finnish: seven days later a new text and a new recording, no key before both are answered; Home and the place lead to them (spaced-retrieval)", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-23T09:00:00+02:00") });
  await page.goto("./");
  await openTheme(page);
  for (const [i, p] of theme.pieces.entries()) { await answer(page, p); await press(page, next(i)); }
  for (const [i, g] of theme.gaps.entries()) await page.locator(`#real-w${i}`).fill(g.answer_fi);
  await press(page, "Перевірити");
  await press(page, "Завершити");
  await press(page, "До списку");
  const [text, sound] = theme.delayed_check.pieces;
  await row(page).click();                                                                          // between the runs: only what was already met
  for (const p of [text, sound]) await expect(main(page)).not.toContainText(p.title_uk);

  await page.clock.setFixedTime(new Date("2026-12-30T09:00:00+02:00"));
  await page.goto("./");
  await expect(main(page)).toContainText("Новий текст і новий запис: минув тиждень");
  await openTile(page, "place-work");
  await expect(page.locator("li button", { hasText: "Справжня фінська" })).toContainText("сьогодні");
  await page.goto("./");
  await openTheme(page);
  await answer(page, text, "Готово, далі", false);
  await expect(main(page)).not.toContainText(text.questions[0].why_uk.slice(0, 40));
  await answer(page, sound, "Готово, далі");
  await expect(main(page)).toContainText("Читання: 0 з 2");
  await expect(main(page)).toContainText("Аудіювання: 2 з 2");
  expect(await serious(page)).toEqual([]);
  await press(page, "Завершити");
  await expect(page.getByTestId("real-done")).toContainText("Цю тему завершено.");
});

test("real Finnish: the learning page leads to the nine themes, folded with the other reading exercises", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-real");
  await expect(heading(page, "Справжня фінська")).toBeVisible();
  await expect(page.locator("[data-opens^='real:']")).toHaveCount(themes.length);
});

test("real Finnish at 320 px: texts, recordings, second tries, keys and gaps fit without sideways scroll", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const fits = async (at: string) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), at).toBe(true);
  await page.goto("./");
  await openTheme(page);
  for (const [i, p] of theme.pieces.entries()) {
    await fits(p.id);
    await answer(page, p, "Перевірити", false);
    await fits(`${p.id}: again`);
    await press(page, "Показати відповіді");
    await fits(`${p.id}: key`);
    await press(page, next(i));
  }
  await fits("gaps");
  await page.locator("#real-w0").fill("x");
  await press(page, "Перевірити");
  await fits("gap keys");
});
