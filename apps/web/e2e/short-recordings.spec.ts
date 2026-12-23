import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "./fixtures";

/** «Коротко на слух» (yki-constructive-alignment, evidence-guided-listening, prompted-self-repair, spaced-retrieval): what a message is about, its exact time or number, and the learner's own call back. */
interface Detail { prompt_fi: string; kind: string; answer_fi: string; evidence_fi: string }
interface Brief { id: string; situation_uk: string; text_fi: string; translation_uk: string; gist: { prompt_fi: string; options_fi: string[]; correct_index: number; evidence_fi: string }; details: Detail[] }
interface Set_ { id: string; title_uk: string; briefs: [Brief, Brief, Brief]; reply_fi: string; delayed_check: { briefs: [Brief, Brief]; reply_fi: string } }
const { sets } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/listening/short-recordings-v1.json", import.meta.url), "utf8")) as { sets: Set_[] };
const set = sets.find(s => s.id === "br-housing")!;
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const started = (page: Page) => page.locator("audio").first().evaluate(a => a.dispatchEvent(new Event("playing")));
const choose = (page: Page, b: Brief, right = true) => page.getByRole("radio", { name: b.gist.options_fi[right ? b.gist.correct_index : (b.gist.correct_index + 1) % 3]!, exact: true }).check();
const row = (page: Page, id = set.id) => page.locator(`[data-opens="briefs:${id}"]`);
const main = (page: Page) => page.locator("main");

async function openList(page: Page) {
  await page.goto("./");
  await page.getByTestId("nav-listening").click();
  await page.getByRole("list", { name: "Коротко на слух" }).getByRole("button", { name: /Усі короткі записи/ }).click();
  await expect(heading(page, "Коротко на слух")).toBeVisible();
}
async function answer(page: Page, b: Brief, button = "Перевірити") {
  await started(page);
  await choose(page, b);
  for (const [i, d] of b.details.entries()) await page.locator(`#brief-d${i}`).fill(d.answer_fi);
  await press(page, button);
}

test("short recordings: the answers open once the recording sounds; a miss brings the very sentence and one more try, then the key and the text (evidence-guided-listening, prompted-self-repair)", async ({ page }) => {
  await openList(page);
  await expect(page.getByRole("list", { name: "Набори коротких записів" }).getByRole("button")).toHaveCount(sets.length);
  await row(page).click();
  const [one, two, three] = set.briefs;
  await expect(heading(page, /^Запис 1 з 3/)).toBeFocused();
  await expect(page.getByRole("button", { name: "Перевірити", exact: true })).toBeDisabled();
  for (const hidden of [one.text_fi, one.translation_uk, one.details[0]!.answer_fi]) await expect(main(page)).not.toContainText(hidden);
  expect(await serious(page)).toEqual([]);

  await started(page);
  await press(page, "Перевірити");
  await expect(page.getByRole("alert")).toHaveText("Обери відповідь на перше питання.");
  await choose(page, one, false);
  await page.locator("#brief-d0").fill("9-15");
  await page.locator("#brief-d1").fill("noin 10 minuuttia");                                       // right in the learner's own way of writing
  await press(page, "Перевірити");
  await expect(heading(page, "Послухай це місце ще раз")).toBeFocused();
  await expect(page.getByRole("radio")).toHaveCount(2);                                            // the refused answer is gone
  await expect(page.locator("#brief-d1")).toHaveCount(0);                                          // what was right is not asked again
  await expect(page.getByTestId("passage")).toHaveCount(2);
  await expect(page.getByTestId("detail-slip")).toHaveText("Одна з двох годин правильна.");
  for (const hidden of [one.text_fi, one.details[0]!.evidence_fi]) await expect(main(page)).not.toContainText(hidden);
  expect(await serious(page)).toEqual([]);

  await choose(page, one);
  await page.locator("#brief-d0").fill("klo 9–14");
  await press(page, "Перевірити ще раз");
  await expect(heading(page, "Тепер усе точно")).toBeFocused();
  await expect(main(page)).toContainText("У підсумку рахується лише перша спроба.");
  await expect(main(page)).toContainText(`Твоя перша відповідь: ${one.gist.options_fi[(one.gist.correct_index + 1) % 3]}`);
  await expect(main(page)).toContainText(one.translation_uk);
  await expect(page.locator("mark").first()).toBeVisible();
  expect(await serious(page)).toEqual([]);

  await press(page, "Далі: новий запис");
  await expect(heading(page, /^Запис 2 з 3/)).toBeFocused();
  await expect(page.getByRole("button", { name: "Перевірити", exact: true })).toBeDisabled();       // each recording has to sound
  await started(page);
  await choose(page, two);
  await page.locator("#brief-d0").fill("870");
  await page.reload();                                                                              // an unfinished run comes back with what was written
  await openList(page);
  await expect(row(page)).toContainText("незавершене");
  await row(page).click();
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  await expect(page.locator("#brief-d0")).toHaveValue("870");
  await press(page, "Перевірити");
  await expect(page.locator('[data-slip="order"]')).toBeVisible();                                  // 870 for 780
  await expect(page.locator('[data-slip="empty"]')).toHaveCount(2);
  await press(page, "Показати відповіді");
  await expect(main(page)).toContainText(two.details[1]!.evidence_fi);
  await press(page, "Далі: новий запис");
  await answer(page, three);
  await expect(heading(page, "Усе точно")).toBeFocused();
  await press(page, "Далі: твоя відповідь");
  await expect(main(page)).toContainText(set.reply_fi);
  await press(page, "Завершити");
  await expect(page.getByRole("alert")).toHaveText("Спершу скажи або напиши свою відповідь.");
  await page.getByLabel("Відповідь сказано вголос").check();                                        // a call is spoken: writing it down is not required
  await press(page, "Завершити");
  const done = page.getByTestId("brief-done");
  await expect(done).toContainText("Збережено на цьому пристрої.");
  await expect(done).toContainText("Про що запис: 2 з 3. Точні дані: 3 з 7.");
  await press(page, "Наступний набір");
  await expect(heading(page, /^Запис 1 з 3/)).toBeFocused();
});

test("short recordings: seven days later two new recordings, no key before the last answer, and Home, the listening screen and the place all lead to them (spaced-retrieval)", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-23T09:00:00+02:00") });
  await page.goto("./");
  await page.getByTestId("nav-listening").click();
  await page.getByRole("list", { name: "Коротко на слух" }).getByRole("button", { name: new RegExp(set.title_uk) }).click();
  for (const b of set.briefs) { await answer(page, b); await press(page, b === set.briefs[2] ? "Далі: твоя відповідь" : "Далі: новий запис"); }
  await page.locator("#brief-reply").fill("Hei Petri, torstai ei sovi minulle. Voitteko tulla perjantaina?");
  await press(page, "Завершити");
  await press(page, "До списку");
  await expect(row(page)).toContainText("перевірка на нових записах");
  await row(page).click();                                                                          // between the runs: only the recordings already met
  await expect(main(page)).toContainText(set.briefs[1].translation_uk);
  for (const b of set.delayed_check.briefs) await expect(main(page)).not.toContainText(b.situation_uk);
  expect(await serious(page)).toEqual([]);

  await page.clock.setFixedTime(new Date("2026-12-30T09:00:00+02:00"));
  await page.goto("./");
  await expect(main(page)).toContainText("Послухай нові короткі записи");
  await page.getByTestId("place-housing").click();
  await expect(page.locator("li button", { hasText: "Коротко на слух" })).toContainText("сьогодні — нові записи");
  await page.goto("./");
  await page.getByTestId("nav-listening").click();
  await expect(page.getByRole("list", { name: "Коротко на слух" })).toContainText("перевірка сьогодні: нові записи");
  await page.getByRole("list", { name: "Коротко на слух" }).getByRole("button").first().click();
  const [a, b] = set.delayed_check.briefs;
  await expect(heading(page, /^Запис 1 з 2/)).toBeFocused();
  await started(page);
  await choose(page, a);
  await page.locator("#brief-d0").fill("8-12");
  await press(page, "Готово, далі");                                                                // the second field stays empty on purpose
  await expect(heading(page, /^Запис 2 з 2/)).toBeFocused();
  await expect(main(page)).not.toContainText(a.translation_uk);
  await answer(page, b, "Готово, далі");
  await expect(main(page)).toContainText("Про що запис: 2 з 2. Точні дані: 3 з 4.");
  await expect(main(page)).toContainText("Твоя перша відповідь: порожньо");
  await expect(main(page)).toContainText(a.translation_uk);
  expect(await serious(page)).toEqual([]);
  await press(page, "Далі: твоя відповідь");
  await expect(main(page)).toContainText(set.delayed_check.reply_fi);
  await page.locator("#brief-reply").fill("Kiitos, Salla! Tulen kello seitsemän.");
  await press(page, "Завершити");
  await expect(page.getByTestId("brief-done")).toContainText("Цей набір завершено.");
});

test("short recordings at 320 px: a recording, the second try and the key fit without horizontal scroll", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await openList(page);
  expect(await fits()).toBe(true);
  await row(page).click();
  for (const [i, b] of set.briefs.entries()) {
    expect(await fits(), b.id).toBe(true);
    await started(page);
    await choose(page, b, false);
    await press(page, "Перевірити");
    expect(await fits(), `${b.id}: again`).toBe(true);
    await press(page, "Показати відповіді");
    expect(await fits(), `${b.id}: key`).toBe(true);
    await press(page, i < 2 ? "Далі: новий запис" : "Далі: твоя відповідь");
  }
  expect(await fits()).toBe(true);
});
