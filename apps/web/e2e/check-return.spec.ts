import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, openTile, test, type Page } from "./fixtures";

/** A seven-day check that was missed comes back with only what was missed, each in a new sentence (spaced-retrieval, error-bottleneck-deliberate). */
interface Word { verb_fi: string; lemma_fi: string; prompt_fi: string; answer_fi: string }
const read = <T,>(f: string) => JSON.parse(readFileSync(new URL(`../../../learning/exercises/b1/grammar/${f}`, import.meta.url), "utf8")) as T;
const set = read<{ sets: { id: string; words: Word[]; delayed_check: { words: Word[] } }[] }>("verb-government-v1.json").sets.find(s => s.id === "rk-pitaa")!;
const fresh = read<{ sets: { set_id: string; words: Word[] }[] }>("again-words-v1.json").sets.find(s => s.set_id === set.id)!.words;
const row = (page: Page) => page.locator(`[data-opens="stem:${set.id}"]`);
const shot = async (page: Page, name: string) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }); };
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze()).violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const write = async (page: Page, form: string, button: string) => { await page.getByLabel(/Впиши форму слова/).fill(form); await page.getByRole("button", { name: button, exact: true }).click(); };
async function openList(page: Page) {
  await page.goto("./");
  await openTile(page, "nav-meaning");
  const group = page.getByTestId("meaning-rektio");
  if (await group.getAttribute("open") === null) await group.locator("summary").click();
}
async function finish(page: Page) {
  await page.getByRole("button", { name: "Далі: твій текст" }).click();
  await page.getByLabel(/Твій текст фінською/).fill("Pidän keväästä.");
  await page.getByRole("button", { name: "Завершити" }).click();
  await expect(page.getByTestId("stem-done")).toContainText("Збережено на цьому пристрої.");
}
/** The answers of a check: all of them first, then the keys. */
async function check(page: Page, words: Word[], wrong: number[]) {
  for (const [i, w] of words.entries()) {
    await expect(page.getByRole("heading", { name: `Слово ${i + 1} з ${words.length}` })).toBeFocused();
    await expect(page.locator(".prompt")).toHaveText(w.prompt_fi);
    await write(page, wrong.includes(i) ? w.lemma_fi : w.answer_fi, "Далі");
  }
}

test("a missed check comes back a week later with only what was missed, in new sentences for the same verbs; «Мій прогрес» counts what was recalled, without a level or a share", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install({ time: new Date("2026-12-01T09:00:00+02:00") });
  await openList(page);
  await row(page).click();
  for (const [i, w] of set.words.entries()) {
    await write(page, w.answer_fi, "Перевірити");
    if (i < set.words.length - 1) await page.getByRole("button", { name: `Далі: слово ${i + 2} з ${set.words.length}` }).click();
  }
  await finish(page);

  await page.clock.setFixedTime(new Date("2026-12-08T09:00:00+02:00"));
  await openList(page);
  await row(page).click();
  await expect(page.getByTestId("stem-start")).toContainText("Ті самі шість дієслів у нових реченнях.");
  await check(page, set.delayed_check.words, [1, 4]);
  await finish(page);
  await expect(page.getByTestId("check-again")).toHaveText("Повернеться лише те, що не вийшло: через 7 днів (15.12.2026).");

  await openList(page);
  await expect(row(page)).toContainText("ще раз — через 7 днів (15.12.2026): лише те, що не вийшло (2)");
  await page.clock.setFixedTime(new Date("2026-12-15T09:00:00+02:00"));
  await openList(page);
  await expect(row(page)).toContainText("сьогодні ще раз: лише те, що не вийшло (2)");
  await row(page).click();
  await expect(page.getByTestId("stem-start")).toHaveText("Лише те, що минулого разу не вийшло: 2 речення. Спершу всі твої відповіді, ключі й правило — у кінці.");
  await shot(page, "return-start");
  expect(await serious(page)).toEqual([]);
  // an interrupted return goes on at the same word
  await write(page, fresh[1]!.answer_fi, "Далі");
  await openList(page);
  await expect(row(page)).toContainText("незавершене");
  await row(page).click();
  await expect(page.locator(".prompt")).toHaveText(fresh[4]!.prompt_fi);
  await write(page, fresh[4]!.lemma_fi, "Далі");
  await expect(page.getByText("Правильно з першої спроби: 1 з 2.")).toBeVisible();
  await finish(page);

  await page.goto("./");
  await openTile(page, "nav-progress");
  await expect(page.getByTestId("held-checks")).toHaveText("Без помилок з першої спроби: 0 з 1 перевірки.");
  await expect(page.getByTestId("held-returns")).toHaveText("Поверталося те, що не вийшло: 1 раз. Тоді вийшло без помилок: 0.");
  await expect(page.getByTestId("held-words")).toHaveText("Слова й фрази, які поверталися: 2. Згадано з першої спроби: 1.");
  await expect(page.getByTestId("held")).not.toContainText(/%|рівень|прогноз/i);
  await page.getByTestId("held").scrollIntoViewIfNeeded();
  await shot(page, "return-progress");
  expect(await serious(page)).toEqual([]);

  // the last time: the one still missed, in the sentence of the first check
  await page.clock.setFixedTime(new Date("2026-12-22T09:00:00+02:00"));
  await openList(page);
  await row(page).click();
  await expect(page.getByTestId("stem-start")).toHaveText("Лише те, що минулого разу не вийшло. Спершу твоя відповідь, потім ключ і правило.");
  await check(page, [set.delayed_check.words[4]!], []);
  await finish(page);
  await expect(page.getByTestId("stem-done")).toContainText("Цей набір завершено.");
});
