import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page, openTile } from "./fixtures";

/**
 * «Хід думки» (yki-constructive-alignment, graduated-task-sequencing, prompted-self-repair, spaced-retrieval; research/yki
 * №26 §7): five questions to one writer's text, what each paragraph does, a second look at the missed ones before any key,
 * an own retelling; after seven days another text and no scheme.
 */
interface Question { kind: string; fi: string; options_fi: string[]; correct_index: number; why_uk: string; evidence_fi: string }
interface Text { title_fi: string; scene_uk: string; questions: Question[] }
interface Set_ { id: string; title_uk: string; first: Text & { moves: { uk: string; cue_fi: string }[]; extra_move_uk: string; own: { model_fi: string } }; delayed_check: Text }
const { sets } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/exam-prep/thought-line-v1.json", import.meta.url), "utf8")) as { sets: Set_[] };
const set = sets[0]!, part = set.first, later = set.delayed_check;
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true }).click();
const main = (page: Page) => page.locator("main");
const choose = (page: Page, q: Question, i: number, right = true) => page.getByRole("group", { name: new RegExp(`^${i + 1}\\.`) }).getByLabel(q.options_fi[right ? q.correct_index : (q.correct_index + 1) % 3]!, { exact: true }).check();
const place = (page: Page, move: string, paragraph: number) => page.getByLabel(move, { exact: true }).selectOption({ label: `абзац ${paragraph}` });
const stored = (page: Page) => page.evaluate(() => new Promise<{ rows: { taskId: string; status: string; skill: string; response: string }[]; attempts: { taskId: string; grammarTag: string }[] }>(done => {
  const req = indexedDB.open("hospodar-yki:web:v1");
  req.onsuccess = () => {
    const get = req.result.transaction("learner").objectStore("learner").get("current");
    get.onsuccess = () => { req.result.close(); const s = get.result?.state; done({ rows: (s?.diagnostics ?? []).filter((d: { taskId: string }) => d.taskId.startsWith("ak-")), attempts: (s?.attempts ?? []).filter((a: { taskId: string }) => a.taskId.startsWith("ak-")) }); };
  };
}));
async function openSet(page: Page) {
  await page.goto("./");
  await openTile(page, "nav-reading");
  await page.locator('[data-opens="thought:all"]').click();
  await expect(heading(page, "Хід думки")).toBeVisible();
  await page.locator(`[data-opens="thought:${set.id}"]`).click();
}
const OWN = "Kirjoittajan mielestä nappi ei kerro, miksi asiakas on tyytyväinen. Olen samaa mieltä, koska kukaan ei lue vastauksia.";

test("the missed questions come once more with the scheme of the text and without a key, then the keys, then an own retelling (yki-constructive-alignment, prompted-self-repair, LE-01)", async ({ page }) => {
  await openSet(page);
  await expect(heading(page, "Прочитай і відповідай")).toBeFocused();
  await expect(page.getByRole("heading", { level: 2, name: part.title_fi })).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await choose(page, part.questions[0]!, 0);
  await press(page, "Далі: абзаци");
  await expect(page.getByRole("alert")).toHaveText("Без відповіді: 2, 3, 4, 5.");
  await expect(page.locator("#ak-2")).toBeFocused();
  for (let i = 1; i < 5; i++) await choose(page, part.questions[i]!, i, i < 3);
  await press(page, "Далі: абзаци");

  // The scheme: every paragraph gets one description, one description stays over; no word on the answers yet.
  await expect(heading(page, "Що робить кожен абзац?")).toBeFocused();
  await expect(main(page)).not.toContainText("Правильно");
  await expect(page.locator(".thought-map select")).toHaveCount(part.moves.length + 1);
  await place(page, part.extra_move_uk, 1);
  await press(page, "Далі");
  await expect(page.getByRole("alert")).toHaveText(`Немає опису для абзаців: ${part.moves.map((_, i) => i + 1).slice(1).join(", ")}.`);
  for (const [i, m] of part.moves.entries()) await place(page, m.uk, i + 1);                               // the first one takes its paragraph back
  await expect(page.getByLabel(part.extra_move_uk, { exact: true })).toHaveValue("");
  expect(await serious(page)).toEqual([]);
  await press(page, "Далі");

  await expect(heading(page, "Подивись ще раз")).toBeFocused();
  await expect(main(page)).toContainText("З першого разу правильно 3 з 5.");
  await expect(page.locator("main fieldset")).toHaveCount(2);
  await expect(page.getByTestId("thought-moves")).toContainText(part.moves[0]!.cue_fi);
  for (const q of part.questions) await expect(main(page)).not.toContainText(q.why_uk.slice(0, 40));
  expect(await serious(page)).toEqual([]);
  await choose(page, part.questions[3]!, 3);
  await choose(page, part.questions[4]!, 4, false);
  await press(page, "Показати відповіді");

  await expect(heading(page, "Відповіді")).toBeFocused();
  await expect(main(page)).toContainText("З першого разу правильно 3 з 5, після другого погляду — 4.");
  await expect(main(page).locator(".call-script > li")).toHaveCount(5);
  await expect(main(page)).toContainText("з другого погляду правильно, спершу:");
  await expect(page.getByTestId("thought-findings").locator("li")).toHaveCount(2);
  await page.getByText("Текст із позначеними місцями й поясненими словами").click();
  expect(await serious(page)).toEqual([]);
  await press(page, "Далі: своїми словами");

  await expect(main(page)).not.toContainText(part.own.model_fi);
  await press(page, "Далі: порівняти");
  await expect(page.getByRole("alert")).toHaveText("Спершу напиши свою відповідь.");
  await page.getByLabel("Твоя відповідь фінською").fill(OWN);
  expect(await serious(page)).toEqual([]);
  await press(page, "Далі: порівняти");
  await expect(page.getByTestId("thought-model")).toHaveText(part.own.model_fi);
  await expect(main(page)).toContainText("Застосунок тексту не оцінює.");
  await press(page, "Завершити");
  const n = part.moves.length;
  await expect(page.getByTestId("thought-done")).toContainText(`З першого разу правильно 3 з 5, після другого погляду — 4. Абзаци: ${n} з ${n}.`);
  const s = await stored(page);
  expect(s.attempts).toHaveLength(1);
  expect(s.attempts[0]!.grammarTag).toMatch(new RegExp(`^ak run q:3>4/5 m:${n}/${n} x:`));
  expect(s.rows).toMatchObject([{ taskId: `${set.id}-1`, skill: "writing", status: "ungraded", response: OWN }]);
});

test("an unfinished text keeps its step and answers; after seven days another text, every key kept back until the last answer (COG-11, spaced-retrieval, M3-04)", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-07T09:00:00"));
  await openSet(page);
  for (let i = 0; i < 5; i++) await choose(page, part.questions[i]!, i);
  await press(page, "Далі: абзаци");
  await place(page, part.moves[0]!.uk, 1);
  await page.reload();
  await openSet(page);
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  await expect(heading(page, "Що робить кожен абзац?")).toBeVisible();
  await expect(page.getByLabel(part.moves[0]!.uk, { exact: true })).toHaveValue("0");
  for (const [i, m] of part.moves.entries()) await place(page, m.uk, i + 1);
  await press(page, "Далі");
  await expect(heading(page, "Відповіді")).toBeFocused();                                                // nothing missed: no second look
  await press(page, "Далі: своїми словами");
  await page.getByLabel("Твоя відповідь фінською").fill(OWN);
  await press(page, "Далі: порівняти");
  await press(page, "Завершити");
  await expect(page.getByTestId("thought-done")).toContainText("інший текст із такими самими видами питань");
  await press(page, "До списку");
  await page.locator(`[data-opens="thought:${set.id}"]`).click();
  await expect(heading(page, set.title_uk)).toBeFocused();
  await expect(main(page)).toContainText(part.own.model_fi);
  await expect(main(page)).not.toContainText(later.title_fi);                                            // between the runs: nothing of what is to come
  expect(await serious(page)).toEqual([]);

  await page.clock.setFixedTime(new Date("2026-12-14T09:00:00"));
  await page.goto("./");
  await openTile(page, "nav-reading"); await page.locator('[data-opens="thought:all"]').click();
  const row = page.locator(`[data-opens="thought:${set.id}"]`);
  await expect(row).toContainText("сьогодні: новий текст");
  await row.click();
  await expect(page.getByRole("heading", { level: 2, name: later.title_fi })).toBeVisible();
  for (let i = 0; i < 5; i++) await choose(page, later.questions[i]!, i, i > 0);
  await press(page, "Показати відповіді");
  await expect(heading(page, "Відповіді")).toBeFocused();
  await expect(main(page)).toContainText("Правильно 4 з 5.");
  await press(page, "Завершити");
  await expect(page.getByTestId("thought-done")).toContainText("Вийшло не все, тож це повернеться через 7 днів");
  expect((await stored(page)).attempts.map(a => a.grammarTag.replace(/ x:.*$/, ""))).toEqual([`ak run q:5>5/5 m:${part.moves.length}/${part.moves.length}`, "ak d7 q:4>4/5 m:-"]);
  // Two texts answered: the list counts the first answers by the kind of question.
  await press(page, "До списку");
  await expect(page.getByTestId("thought-kinds").locator("li")).toHaveCount(5);
  await expect(page.getByTestId("thought-kinds")).toContainText("1 з 2");
});

test("the preparation page of the reading part leads to the exercise as a level-4 step; on a phone one button goes between the text and the questions (yki-constructive-alignment)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await page.getByTestId("nav-yki").click();
  await page.getByTestId("yki-reading").click();
  await page.getByTestId("yki-harder").locator("summary").first().click();
  await page.getByTestId("yki-step-thought").click();
  await expect(heading(page, "Прочитай і відповідай")).toBeVisible();
  await expect(page.getByTestId("yki-banner")).toBeVisible();
  await expect(page.getByTestId("pane-jump")).toHaveText("До питань · відповідей 0 з 5");
  await page.getByTestId("pane-jump").click();
  await expect(page.getByRole("heading", { level: 2, name: "Питання" })).toBeFocused();
  await page.getByTestId("pane-jump").click();
  await expect(page.getByRole("heading", { level: 2, name: part.title_fi })).toBeFocused();
  for (let i = 0; i < 5; i++) await choose(page, part.questions[i]!, i);
  await press(page, "Далі: абзаци");
  await expect(page.getByTestId("pane-jump")).toHaveText("До описів · розставлено 0 з 5");
  await page.getByTestId("pane-jump").click();
  await expect(page.getByRole("heading", { level: 2, name: "Знайди абзац для кожного опису" })).toBeFocused();
  await page.getByLabel(part.moves[0]!.uk, { exact: true }).focus();
  await place(page, part.moves[0]!.uk, 1);
  await page.getByTestId("pane-jump").click();
  await expect(page.getByTestId("pane-jump")).toHaveText("До описів · розставлено 1 з 5");
  await page.getByTestId("pane-jump").click();
  await expect(page.getByLabel(part.moves[0]!.uk, { exact: true })).toBeFocused();                       // back to the very place
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("a new step starts at its heading on a phone also in a browser that does not scroll to what gets the focus (R10-02)", async ({ page }) => {
  // WebKit left the learner in the middle of the text here once: the page must move by itself, not by `focus()`.
  await page.addInitScript(() => {
    const focus = HTMLElement.prototype.focus;
    HTMLElement.prototype.focus = function () { focus.call(this, { preventScroll: true }); };
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await page.getByTestId("nav-yki").click();
  await page.getByTestId("yki-reading").click();
  await page.getByTestId("yki-harder").locator("summary").first().click();
  await page.getByTestId("yki-step-thought").click();
  for (let i = 0; i < 5; i++) await choose(page, part.questions[i]!, i);
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(800);                                       // really low on the page
  await press(page, "Далі: абзаци");
  await expect(page.locator("main h1")).toBeFocused();
  await expect(page.locator("main h1")).toBeInViewport({ ratio: 1 });
  await expect(page.getByTestId("pane-jump")).toHaveText("До описів · розставлено 0 з 5");
});
