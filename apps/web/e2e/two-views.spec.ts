import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page, openTile } from "./fixtures";

/**
 * «Дві думки про одне» (yki-constructive-alignment, graduated-task-sequencing, explicit-context-grammar, prompted-self-repair,
 * spaced-retrieval; research/yki №26 §7): who of two writers thinks what, a second look at the missed ones before any key,
 * three small words that carry the tone, an own answer; after seven days two other writers and no key until the end.
 */
type Who = "a" | "b" | "both" | "neither";
interface Statement { fi: string; answer: Who; a_fi?: string; b_fi?: string; why_uk: string }
interface Text { name_fi: string; title_fi: string }
interface Part { question_fi: string; question_uk: string; a: Text; b: Text; statements: Statement[]; tones: { sentence_fi: string; mark_fi: string; options_uk: string[] }[]; own: { task_fi: string; model_fi: string } }
interface Set_ { id: string; title_uk: string; words: { word_fi: string; example_fi: string }[]; first: Part; delayed_check: Part }
const { sets } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/exam-prep/two-views-v1.json", import.meta.url), "utf8")) as { sets: Set_[] };
const set = sets[0]!, part = set.first, later = set.delayed_check;
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true }).click();
const main = (page: Page) => page.locator("main");
const name = (p: Part, w: Who) => ({ a: p.a.name_fi, b: p.b.name_fi, both: "Molemmat", neither: "Ei kumpikaan" })[w];
const say = (page: Page, p: Part, i: number, w: Who) => page.getByRole("group", { name: new RegExp(`^${i + 1}\\.`) }).getByLabel(name(p, w), { exact: true }).check();
const other = (w: Who): Who => ({ a: "b", b: "a", both: "a", neither: "both" } as const)[w];
const stored = (page: Page) => page.evaluate(() => new Promise<{ rows: { taskId: string; status: string; skill: string; response: string }[]; attempts: { taskId: string; grammarTag: string }[] }>(done => {
  const req = indexedDB.open("hospodar-yki:web:v1");
  req.onsuccess = () => {
    const get = req.result.transaction("learner").objectStore("learner").get("current");
    get.onsuccess = () => { req.result.close(); const s = get.result?.state; done({ rows: (s?.diagnostics ?? []).filter((d: { taskId: string }) => d.taskId.startsWith("kk-")), attempts: (s?.attempts ?? []).filter((a: { taskId: string }) => a.taskId.startsWith("kk-")) }); };
  };
}));
async function openSet(page: Page) {
  await page.goto("./");
  await openTile(page, "nav-reading");
  await page.locator('[data-opens="views:all"]').click();
  await expect(heading(page, "Дві думки про одне")).toBeVisible();
  await page.locator(`[data-opens="views:${set.id}"]`).click();
}
const OWN = "Olen enemmän samaa mieltä toisen kirjoittajan kanssa, koska minulla on usein kiire.";

test("who thinks what: the missed ones come once more with both writers' sentences and without a key, then the small words, then an own answer (yki-constructive-alignment, prompted-self-repair, LE-01)", async ({ page }) => {
  await openSet(page);
  await expect(heading(page, part.question_uk)).toBeFocused();
  for (const t of [part.a, part.b]) await expect(page.getByRole("heading", { level: 2, name: t.title_fi })).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await say(page, part, 0, part.statements[0]!.answer);
  await press(page, "Перевірити");
  await expect(page.getByRole("alert")).toHaveText("Без відповіді: 2, 3, 4, 5, 6.");
  await expect(page.locator("#kk-2")).toBeFocused();
  for (let i = 1; i < 6; i++) await say(page, part, i, i < 4 ? part.statements[i]!.answer : other(part.statements[i]!.answer));
  await press(page, "Перевірити");

  // Two were missed: only they are open, with what each writer says about it, and no key.
  await expect(heading(page, "Подивись ще раз")).toBeFocused();
  await expect(main(page)).toContainText("Правильно 4 з 6.");
  await expect(page.locator("main fieldset")).toHaveCount(2);
  for (const s of part.statements.slice(4)) {
    for (const q of [s.a_fi, s.b_fi]) if (q) await expect(page.locator(".views-quotes")).toContainText([q]);
    await expect(main(page)).not.toContainText(s.why_uk.slice(0, 40));
  }
  expect(await serious(page)).toEqual([]);
  await press(page, "Показати відповіді");
  await expect(page.getByRole("alert")).toHaveText("Без відповіді: 5, 6.");
  await say(page, part, 4, part.statements[4]!.answer);
  await say(page, part, 5, other(part.statements[5]!.answer));
  await press(page, "Показати відповіді");

  await expect(heading(page, "Хто що думає")).toBeFocused();
  await expect(main(page)).toContainText("З першого разу правильно 4 з 6, після другого погляду — 5.");
  await expect(main(page).locator(".call-script > li")).toHaveCount(6);
  await expect(main(page)).toContainText("з другого погляду правильно, спершу:");
  await expect(page.getByTestId("views-findings")).toBeVisible();
  await page.getByText("Обидва тексти з поясненими словами").click();
  expect(await serious(page)).toEqual([]);
  await press(page, "Далі: маленькі слова");

  // One word at a time; its key and its rule come right after the own choice.
  for (let i = 0; i < 3; i++) {
    const t = part.tones[i]!;
    await expect(heading(page, `Маленьке слово ${i + 1} з 3`)).toBeFocused();
    await expect(page.getByTestId("views-tone").locator("mark")).toHaveText(t.mark_fi);
    await expect(main(page)).not.toContainText(set.words[i]!.example_fi);
    if (i === 0) {
      await press(page, "Перевірити");
      await expect(page.getByRole("alert")).toContainText("Вибери одну відповідь.");
      expect(await serious(page)).toEqual([]);
    }
    await page.getByLabel(t.options_uk[i === 1 ? 2 : 0]!, { exact: true }).check();
    await press(page, "Перевірити");
    await expect(heading(page, i === 1 ? "Тут інше значення" : "Так, саме це")).toBeFocused();
    if (i === 1) await expect(main(page)).toContainText(`Твоя відповідь: ${t.options_uk[2]}`);
    await expect(main(page)).toContainText(set.words[i]!.example_fi);
    await press(page, i < 2 ? "Далі: наступне слово" : "Далі: твоя думка");
  }

  await expect(page.getByTestId("views-own")).toHaveText(part.own.task_fi);
  await expect(main(page)).not.toContainText(part.own.model_fi);
  await press(page, "Далі: порівняти");
  await expect(page.getByRole("alert")).toHaveText("Спершу напиши свою відповідь.");
  await page.getByLabel("Твоя відповідь фінською").fill(OWN);
  expect(await serious(page)).toEqual([]);
  await press(page, "Далі: порівняти");
  await expect(page.getByTestId("views-model")).toHaveText(part.own.model_fi);
  await expect(main(page)).toContainText("Застосунок тексту не оцінює.");
  await press(page, "Завершити");
  await expect(page.getByTestId("views-done")).toContainText("Хто так думає: з першого разу правильно 4 з 6, після другого погляду — 5. Маленькі слова: 2 з 3.");
  const s = await stored(page);
  expect(s.attempts).toMatchObject([{ taskId: set.id, grammarTag: "kk run w:4>5/6 t:2/3" }]);
  expect(s.rows).toMatchObject([{ taskId: `${set.id}-1`, skill: "writing", status: "ungraded", response: OWN }]);
});

test("an unfinished set keeps its step and answers; after seven days two other writers, every key kept back until the last answer (COG-11, spaced-retrieval, M3-04)", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-07T09:00:00"));
  await openSet(page);
  await say(page, part, 0, "a");
  await page.reload();
  await openSet(page);
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  await expect(page.locator("#kk-1")).toBeChecked();
  for (let i = 0; i < 6; i++) await say(page, part, i, part.statements[i]!.answer);
  await press(page, "Перевірити");
  await expect(heading(page, "Хто що думає")).toBeFocused();                                             // nothing missed: no second look
  await press(page, "Далі: маленькі слова");
  for (let i = 0; i < 3; i++) { await page.getByLabel(part.tones[i]!.options_uk[0]!, { exact: true }).check(); await press(page, "Перевірити"); await press(page, i < 2 ? "Далі: наступне слово" : "Далі: твоя думка"); }
  await page.getByLabel("Твоя відповідь фінською").fill(OWN);
  await press(page, "Далі: порівняти");
  await press(page, "Завершити");
  await expect(page.getByTestId("views-done")).toContainText("двоє інших авторів, інше питання і ті самі маленькі слова");
  await press(page, "До списку");
  await page.locator(`[data-opens="views:${set.id}"]`).click();
  await expect(heading(page, set.title_uk)).toBeFocused();
  await expect(main(page)).toContainText(part.own.model_fi);
  await expect(main(page)).not.toContainText(later.question_fi);                                         // between the runs: nothing of what is to come
  expect(await serious(page)).toEqual([]);

  await page.clock.setFixedTime(new Date("2026-12-14T09:00:00"));
  await page.goto("./");
  await openTile(page, "nav-reading"); await page.locator('[data-opens="views:all"]').click();
  const row = page.locator(`[data-opens="views:${set.id}"]`);
  await expect(row).toContainText("сьогодні: два нові тексти");
  await row.click();
  await expect(heading(page, later.question_uk)).toBeFocused();
  for (let i = 0; i < 4; i++) await say(page, later, i, i === 0 ? other(later.statements[0]!.answer) : later.statements[i]!.answer);
  await press(page, "Далі");
  for (let i = 0; i < 3; i++) {
    await expect(heading(page, `Маленьке слово ${i + 1} з 3`)).toBeFocused();
    await expect(main(page)).not.toContainText(later.statements[0]!.why_uk.slice(0, 40));
    await page.getByLabel(later.tones[i]!.options_uk[i === 0 ? 1 : 0]!, { exact: true }).check();
    await press(page, "Далі");
  }
  await expect(heading(page, "Відповіді")).toBeFocused();
  await expect(main(page)).toContainText("Хто так думає: правильно 3 з 4. Маленькі слова: 2 з 3.");
  await expect(main(page)).toContainText(`Твоя відповідь: ${later.tones[0]!.options_uk[1]}`);
  await press(page, "Далі: твоя думка");
  await page.getByLabel("Твоя відповідь фінською").fill("Minusta molemmat ovat oikeassa.");
  await press(page, "Далі: порівняти");
  await press(page, "Завершити");
  await expect(page.getByTestId("views-done")).toContainText("Вийшло не все, тож це повернеться через 7 днів");
  expect((await stored(page)).attempts.map(a => a.grammarTag)).toEqual(["kk run w:6>6/6 t:3/3", "kk d7 w:3>3/4 t:2/3"]);
});

test("the preparation page of the reading part leads to the exercise as a level-4 step; on a phone one button goes between the texts and the statements (yki-constructive-alignment)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await page.getByTestId("nav-yki").click();
  await page.getByTestId("yki-reading").click();
  await page.getByTestId("yki-harder").locator("summary").first().click();
  await page.getByTestId("yki-step-views").click();
  await expect(heading(page, part.question_uk)).toBeVisible();
  await expect(page.getByTestId("yki-banner")).toBeVisible();
  await expect(page.getByTestId("pane-jump")).toHaveText("До питань · відповідей 0 з 6");
  await page.getByTestId("pane-jump").click();
  await expect(page.getByRole("heading", { level: 2, name: "Хто так думає?" })).toBeFocused();
  await page.getByTestId("pane-jump").click();
  await expect(page.getByRole("heading", { level: 2, name: part.a.title_fi })).toBeFocused();
});
