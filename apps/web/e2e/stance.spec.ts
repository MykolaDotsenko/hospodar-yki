import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page, openTile } from "./fixtures";

/**
 * «Ставлення й натяк» (evidence-guided-listening, yki-constructive-alignment, graduated-task-sequencing, prompted-self-repair,
 * spaced-retrieval; research/yki №26 §7): the questions are read first, without options; one listening; three answers; then
 * the passage in parts — where is the attitude heard? — and only then the key, the words that carry it and the text. The own
 * Finnish is compared, never graded. A week later another person, and no hint which answer was right before the last one.
 */
interface Question { fi: string; options_fi: string[]; correct_index: number; evidence_fi: string; why_uk: string }
interface Clip { id: string; scene_uk: string; seconds: number; parts: { from: number; to: number; text_fi: string }[]; questions: Question[]; place: { right: number[] }; cues: { fi: string }[]; view_fi: string; need_uk: string[] }
interface Set_ { id: string; title_uk: string; rule_uk: string; main: Clip; delayed_check: { clip: Clip } }
const { sets } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/exam-prep/stance-v1.json", import.meta.url), "utf8")) as { sets: Set_[] };
const set = sets[0]!, talk = set.main, later = set.delayed_check.clip, OWN = "Puhuja kertoo tapaamisesta huvittuneena.";
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true }).click();
const main = (page: Page) => page.locator("main");
const pick = (page: Page, q: Question, right: boolean) => page.getByRole("group", { name: q.fi }).getByLabel(q.options_fi[right ? q.correct_index : (q.correct_index + 1) % 3]!, { exact: true }).check();
/** The recording comes to its end (the event the browser itself sends there). */
async function toTheEnd(page: Page) {
  await page.getByTestId("listen-once").getByRole("button").click();
  await page.locator("audio").first().evaluate(a => { (a as HTMLAudioElement).pause(); a.dispatchEvent(new Event("ended")); });
}
async function openSet(page: Page, id = set.id) {
  await page.goto("./");
  await openTile(page, "nav-listening");
  await page.locator('[data-opens="stance:all"]').click();
  await expect(heading(page, "Ставлення й натяк")).toBeVisible();
  await page.locator(`[data-opens="stance:${id}"]`).click();
}
const stored = (page: Page) => page.evaluate(() => new Promise<string[]>(done => {
  const req = indexedDB.open("hospodar-yki:web:v1");
  req.onsuccess = () => {
    const get = req.result.transaction("learner").objectStore("learner").get("current");
    get.onsuccess = () => { req.result.close(); done((get.result?.state?.attempts ?? []).filter((d: { taskId: string }) => d.taskId.startsWith("sn-")).map((d: { grammarTag: string }) => d.grammarTag)); };
  };
}));

test("attitude: questions first, one listening, own answers, then the place where it is heard, and only then the key and the text (evidence-guided-listening, LE-01)", async ({ page }) => {
  await openSet(page);
  await expect(heading(page, set.title_uk)).toBeFocused();
  await expect(page.getByTestId("stance-questions").getByRole("listitem")).toHaveText(talk.questions.map(q => q.fi));
  const kept = [...talk.parts.map(p => p.text_fi.slice(0, 30)), ...talk.cues.map(c => c.fi), set.rule_uk.slice(0, 30), talk.view_fi.slice(0, 30)];
  const hidden = async () => { for (const t of kept) await expect(main(page)).not.toContainText(t); };
  for (const q of talk.questions) for (const o of q.options_fi) await expect(main(page)).not.toContainText(o);   // options would be listened for
  await hidden();
  expect(await serious(page)).toEqual([]);
  await toTheEnd(page);

  await expect(heading(page, "Три відповіді")).toBeFocused();
  await pick(page, talk.questions[0]!, true);
  await pick(page, talk.questions[1]!, false);
  await press(page, "Далі: знайти місце");
  await expect(page.getByRole("alert")).toHaveText("Вибери відповідь на кожне питання, навіть якщо сумніваєшся.");
  await expect(page.locator("#sn-q2")).toBeFocused();
  await pick(page, talk.questions[2]!, true);
  expect(await serious(page)).toEqual([]);
  await press(page, "Далі: знайти місце");

  // The own answers are there and may change; nothing says yet which of them was right.
  await expect(heading(page, "Де це чути?")).toBeFocused();
  await expect(page.getByRole("group", { name: talk.questions[0]!.fi }).getByLabel(talk.questions[0]!.options_fi[talk.questions[0]!.correct_index]!, { exact: true })).toBeChecked();
  await expect(main(page)).not.toContainText(/правильно \d|твоя відповідь/i);
  await hidden();
  await press(page, "Показати відповіді");
  await expect(page.getByRole("alert")).toHaveText("Вибери частину, де ставлення чути найкраще.");
  await expect(page.locator("#sn-part0")).toBeFocused();
  await page.getByLabel(`Частина ${talk.place.right[0]! + 1}`, { exact: true }).check();
  await pick(page, talk.questions[1]!, true);
  expect(await serious(page)).toEqual([]);
  await press(page, "Показати відповіді");

  await expect(heading(page, "Відповіді")).toBeFocused();
  await expect(page.getByRole("status").filter({ hasText: "Правильно" })).toHaveText("Правильно 3 з 3.");
  await expect(main(page)).toContainText("після другого прослуховування правильно, спершу:");
  await expect(main(page)).toContainText(`Так, частина ${talk.place.right[0]! + 1}.`);
  for (const q of talk.questions) await expect(main(page)).toContainText(`«${q.evidence_fi}»`);
  for (const c of talk.cues) await expect(main(page)).toContainText(`«${c.fi}»`);
  await expect(main(page)).toContainText("на слух текст ніхто не звіряв");
  await expect(main(page)).not.toContainText(talk.view_fi);                                             // the possible answer waits for the own one
  expect(await serious(page)).toEqual([]);
  await press(page, "Далі: своїми словами");

  await expect(heading(page, "Своїми словами")).toBeFocused();
  await press(page, "Порівняти");
  await expect(page.getByRole("alert")).toHaveText("Напиши хоча б одне речення: що людина думає і чому.");
  await expect(page.locator("#stance-own")).toBeFocused();
  await expect(main(page)).not.toContainText(talk.view_fi);
  await page.locator("#stance-own").fill(OWN);
  expect(await serious(page)).toEqual([]);
  await press(page, "Порівняти");
  await expect(heading(page, "Порівняй")).toBeFocused();
  for (const t of [OWN, talk.view_fi, ...talk.need_uk]) await expect(main(page)).toContainText(t);
  expect(await serious(page)).toEqual([]);
  await press(page, "Завершити");
  const done = page.getByTestId("stance-done");
  await expect(heading(page, "Готово")).toBeFocused();
  await expect(done).toContainText("Збережено на цьому пристрої.");
  await expect(done).toContainText("Ставлення мовця: зрозуміло після другого прослуховування.");
  await expect(done).toContainText("Усі питання: з першого разу правильно 2 з 3, після другого прослуховування — 3.");
  await expect(done).toContainText("Місце, де це чути: знайдено.");
  await expect(done).not.toContainText(/рівень|YKI|%/);                                                 // counts, never a level; own Finnish gets no mark
  expect(await serious(page)).toEqual([]);
  expect(await stored(page)).toEqual(["sn run q:2>3/3 s:0>1 p:1"]);
});

test("attitude, interrupted: the step, the answers and the own words come back; a week later another person speaks (spaced-retrieval)", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-07T09:00:00") });
  await openSet(page);
  await toTheEnd(page);
  for (const q of talk.questions) await pick(page, q, true);
  await press(page, "Далі: знайти місце");
  await page.getByLabel("Частина 1", { exact: true }).check();
  await page.reload();
  await openSet(page);
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  await expect(heading(page, "Де це чути?")).toBeVisible();                                            // the first listening is not given again
  await expect(page.getByLabel("Частина 1", { exact: true })).toBeChecked();
  await press(page, "Показати відповіді");
  await expect(main(page)).toContainText(`Твій вибір — частина 1. Найкраще чути в частині ${talk.place.right.map(i => i + 1).join(" або ")}.`);
  await press(page, "Далі: своїми словами");
  await page.locator("#stance-own").fill(OWN);
  await page.reload();
  await openSet(page);
  await expect(page.locator("#stance-own")).toHaveValue(OWN);
  await press(page, "Порівняти");
  await press(page, "Завершити");
  await expect(page.getByTestId("stance-done")).toContainText("Через 7 днів (14.12.2026) — інша людина й новий запис.");
  await press(page, "До списку");
  const row = page.locator(`[data-opens="stance:${set.id}"]`);
  await expect(row).toBeFocused();
  await expect(row).toContainText("інша людина — через 7 днів (14.12.2026) · перечитати");
  await row.click();
  await expect(heading(page, set.title_uk)).toBeFocused();
  await expect(main(page)).toContainText(talk.parts[0]!.text_fi.slice(0, 30));
  for (const x of [later.scene_uk, later.questions[0]!.fi, later.parts[0]!.text_fi.slice(0, 30)]) await expect(main(page)).not.toContainText(x);   // the other person stays unheard

  await page.clock.setFixedTime(new Date("2026-12-14T09:00:00"));
  await page.goto("./");
  await expect(main(page)).toContainText(`Інша людина й новий запис: минув тиждень після «${set.title_uk}».`);
  await openSet(page);
  await expect(heading(page, "Інша людина")).toBeFocused();
  await toTheEnd(page);
  await pick(page, later.questions[0]!, true); await pick(page, later.questions[1]!, true); await pick(page, later.questions[2]!, false);
  await press(page, "Показати відповіді");
  await expect(heading(page, "Відповіді")).toBeFocused();
  await expect(page.getByRole("status").filter({ hasText: "Правильно" })).toHaveText("Правильно 2 з 3.");
  await expect(main(page)).toContainText(later.parts[0]!.text_fi.slice(0, 30));
  expect(await serious(page)).toEqual([]);
  await press(page, "Завершити");
  await expect(page.getByTestId("stance-done")).toContainText("Вийшло не все, тож це повернеться через 7 днів");
  expect(await stored(page)).toContain("sn d7 q:2/3 s:1");
  await press(page, "До списку");
  await row.click();
  for (const c of [talk, later]) await expect(main(page)).toContainText(c.parts[0]!.text_fi.slice(0, 30));
});

test("attitude: a part plays from its own beginning and stops at its end, on a narrow phone too (Chromium decodes the MP3)", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "the other test browsers may lack the MP3 decoder");
  await page.setViewportSize({ width: 320, height: 700 });
  await openSet(page, "sn-moite");
  const clip = sets.find(s => s.id === "sn-moite")!.main;
  await toTheEnd(page);
  for (const q of clip.questions) await pick(page, q, true);
  await press(page, "Далі: знайти місце");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const part = clip.parts[2]!;
  await page.getByRole("button", { name: "Послухати: частина 3" }).click();
  const at = () => page.evaluate(() => Math.max(0, ...[...document.querySelectorAll("audio")].map(a => a.currentTime)));
  await expect.poll(at, { timeout: 8000 }).toBeGreaterThan(part.from);
  expect(await at()).toBeLessThan(part.from + 4);
});
