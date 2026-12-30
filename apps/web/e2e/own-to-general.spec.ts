import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page, openTile } from "./fixtures";

/**
 * «Від свого до загального» (LEARN-11; yki-constructive-alignment, writing-revision, productive-paraphrasing, contrast-uk-fi,
 * prompted-self-repair; research/yki №26 §12): an own short answer, two answers of one author, four personal sentences said
 * for everybody, the own answer once more and wider; after seven days new sentences without a key in between and a new question.
 */
interface Item { from_fi: string; say_uk: string; answer_fi: string }
interface Task { task_fi: string; model_fi: string; checks_uk: string[] }
interface Set_ { id: string; title_uk: string; pair: { question_fi: string; wider_fi: string; notice: { uk: string; right: boolean; fi?: string; why_uk?: string }[] }; items: Item[]; own: Task; delayed_check: { items: Item[]; own: Task } }
const { sets } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/exam-prep/from-own-to-general-v1.json", import.meta.url), "utf8")) as { sets: Set_[] };
const set = sets.find(s => s.id === "ge-voi")!;
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true }).click();
const main = (page: Page) => page.locator("main");
const stored = (page: Page) => page.evaluate(() => new Promise<{ rows: { taskId: string; status: string; skill: string; response: string }[]; attempts: { taskId: string; grammarTag: string }[] }>(done => {
  const req = indexedDB.open("hospodar-yki:web:v1");
  req.onsuccess = () => {
    const get = req.result.transaction("learner").objectStore("learner").get("current");
    get.onsuccess = () => { req.result.close(); const s = get.result?.state; done({ rows: (s?.diagnostics ?? []).filter((d: { taskId: string }) => d.taskId.startsWith("ge-")), attempts: (s?.attempts ?? []).filter((a: { taskId: string }) => a.taskId.startsWith("ge-")) }); };
  };
}));
async function openSet(page: Page, id = set.id) {
  await page.goto("./");
  await openTile(page, "nav-writing");
  await page.locator('[data-opens="general:all"]').click();
  await expect(heading(page, "Від свого до загального")).toBeVisible();
  await page.locator(`[data-opens="general:${id}"]`).click();
}
const field = (page: Page) => page.getByLabel("Про всіх, фінською", { exact: true });
const OWN = "Käyn usein puistossa. Siellä on kaunista.";
/** The own answer, then what was added; `wrong` is picked instead of the first true one. */
async function begin(page: Page, wrong = false) {
  await page.getByLabel("Твоя відповідь фінською").fill(OWN);
  await press(page, "Далі");
  const right = set.pair.notice.filter(n => n.right), picks = wrong ? [set.pair.notice.find(n => !n.right)!, ...right.slice(1)] : right;
  for (const n of picks) await page.getByLabel(n.uk).check();
  await press(page, "Перевірити");
}

test("an own answer first, then two answers of one author, then each personal sentence said for everybody; the own answer comes back wider (yki-constructive-alignment, writing-revision, contrast-uk-fi)", async ({ page }) => {
  await openSet(page);
  await expect(heading(page, set.title_uk)).toBeFocused();
  await expect(page.getByTestId("general-task")).toHaveText(set.own.task_fi);
  await expect(main(page)).not.toContainText(set.pair.wider_fi);
  expect(await serious(page)).toEqual([]);
  await press(page, "Далі");
  await expect(page.getByRole("alert")).toHaveText("Спершу напиши свою відповідь.");
  await page.getByLabel("Твоя відповідь фінською").fill(OWN);
  await press(page, "Далі");

  await expect(heading(page, "Один автор, дві відповіді")).toBeFocused();
  await expect(page.getByTestId("general-wider")).toHaveText(set.pair.wider_fi);
  await page.getByLabel(set.pair.notice[0]!.uk).check();
  await press(page, "Перевірити");
  await expect(page.getByRole("alert")).toHaveText("Познач рівно 3. Зараз позначено: 1.");
  expect(await serious(page)).toEqual([]);
  const wrong = set.pair.notice.find(n => !n.right)!, right = set.pair.notice.filter(n => n.right);
  await page.getByLabel(wrong.uk).check();
  await page.getByLabel(right[1]!.uk).check();
  await press(page, "Перевірити");
  await expect(heading(page, "Що додалося")).toBeFocused();
  await expect(main(page)).toContainText("Правильно 2 з 3.");
  for (const n of right) await expect(main(page)).toContainText(n.fi!);
  await expect(main(page)).toContainText("Позначено помилково");
  for (const i of set.items) await expect(main(page)).not.toContainText(i.answer_fi);
  expect(await serious(page)).toEqual([]);
  await press(page, "Далі: скажи про всіх");

  // The personal sentence can be taken into the field; sent as it is, it is said to be still about the learner, not wrong Finnish.
  await expect(heading(page, "Речення 1 з 4")).toBeFocused();
  await expect(main(page)).toContainText(set.items[0]!.say_uk);
  await press(page, "Вставити це речення в поле");
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveValue(set.items[0]!.from_fi);
  await field(page).press("Enter");
  await expect(heading(page, "Ще одна спроба")).toBeFocused();
  await expect(page.getByTestId("general-cue")).toHaveAttribute("data-verdict", "mine");
  await expect(main(page)).not.toContainText(set.items[0]!.answer_fi);
  expect(await serious(page)).toEqual([]);
  await press(page, "Перевірити ще раз");
  await expect(page.getByRole("alert")).toContainText("Речення ще те саме.");
  // Begun with the verb, as in Ukrainian: the right words are recognised.
  await field(page).fill("Voi lainata kirjoja ilmaiseksi.");
  await press(page, "Перевірити ще раз");
  await expect(heading(page, "Ось як сказати про всіх")).toBeFocused();
  await expect(main(page)).toContainText(set.items[0]!.answer_fi);
  await expect(page.locator("mark.discovery-target")).toHaveText(["voi"]);
  await press(page, "Далі: наступне речення");

  // Right at once leads straight on, and says above the next sentence what was right.
  for (let i = 1; i < 4; i++) {
    await expect(heading(page, `Речення ${i + 1} з 4`)).toBeFocused();
    await field(page).fill(set.items[i]!.answer_fi.toLowerCase());
    await field(page).press("Enter");
    if (i < 3) await expect(page.getByTestId("general-came")).toContainText(set.items[i]!.answer_fi);
  }
  await expect(heading(page, "Ще раз це речення")).toBeFocused();                                       // the one that never came out
  await expect(main(page)).toContainText(set.items[0]!.from_fi);
  await field(page).fill(set.items[0]!.answer_fi);
  await press(page, "Перевірити");

  await expect(heading(page, "Твоя відповідь, тепер ширша")).toBeFocused();
  const text = page.getByLabel("Розгорнута відповідь фінською");
  await expect(text).toHaveValue(OWN);
  for (const c of set.own.checks_uk) await expect(main(page)).toContainText(c.replace(/[«»]/g, "").slice(0, 12));
  await press(page, "Далі: порівняти");
  await expect(page.getByRole("alert")).toContainText("Текст ще той самий.");
  await text.fill(`${OWN} Puistossa voi kävellä rauhassa.`);
  expect(await serious(page)).toEqual([]);
  await press(page, "Далі: порівняти");
  await expect(heading(page, "Було, стало й можливий текст")).toBeFocused();
  await expect(page.getByTestId("general-model")).toHaveText(set.own.model_fi);
  await expect(main(page)).toContainText("Застосунок тексту не оцінює.");
  expect(await serious(page)).toEqual([]);
  await press(page, "Завершити");
  await expect(page.getByTestId("general-done")).toContainText("Що додалося в тексті: правильно 2 з 3. Речення про всіх, з першої спроби: 3 з 4.");
  const s = await stored(page);
  expect(s.attempts).toMatchObject([{ taskId: set.id, grammarTag: "ge run w:3/4 o:0 n:2/3" }]);
  expect(s.rows).toMatchObject([{ taskId: "ge-voi-1", skill: "writing", status: "ungraded", response: `${OWN} Puistossa voi kävellä rauhassa.` }]);
});

test("a sentence the app does not know is left to the learner, never called wrong (M3-05)", async ({ page }) => {
  await openSet(page);
  await begin(page);
  await press(page, "Далі: скажи про всіх");
  await field(page).fill("Kirjastokortti ei maksa mitään.");
  await press(page, "Перевірити");
  await expect(page.getByTestId("general-cue")).toHaveAttribute("data-verdict", "open");
  await press(page, "Показати ключ");
  await expect(heading(page, "Порівняй")).toBeFocused();
  await expect(main(page)).toContainText("Це не означає, що твоє речення неправильне");
  await expect(main(page)).toContainText("Kirjastokortti ei maksa mitään.");
  expect(await serious(page)).toEqual([]);
});

test("an unfinished set keeps its step and the sentence being typed; after seven days the sentences are new, their keys wait for the last one, and the question is another (COG-11, spaced-retrieval, M3-04)", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-07T09:00:00"));
  await openSet(page);
  await begin(page);
  await press(page, "Далі: скажи про всіх");
  await field(page).fill(set.items[0]!.answer_fi);
  await press(page, "Перевірити");
  await expect(heading(page, "Речення 2 з 4")).toBeVisible();
  await field(page).fill("Lääkäri");
  await openSet(page);
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  await expect(heading(page, "Речення 2 з 4")).toBeVisible();
  await expect(field(page)).toHaveValue("Lääkäri");
  for (let i = 1; i < 4; i++) { await expect(heading(page, `Речення ${i + 1} з 4`)).toBeVisible(); await field(page).fill(set.items[i]!.answer_fi); await press(page, "Перевірити"); }
  await page.getByLabel("Розгорнута відповідь фінською").fill(`${OWN} Siellä voi istua.`);
  await press(page, "Далі: порівняти");
  await press(page, "Завершити");
  await expect(page.getByTestId("general-done")).toContainText("три нові речення (ключі побачиш після останнього) і нове питання");
  await press(page, "До списку");
  await expect(page.locator(`[data-opens="general:${set.id}"]`)).toContainText("переглянути ще раз");
  await page.locator(`[data-opens="general:${set.id}"]`).click();
  await expect(main(page)).toContainText(set.items[3]!.answer_fi);                                       // between the runs: what was met, not what is to come
  for (const i of set.delayed_check.items) await expect(main(page)).not.toContainText(i.answer_fi);

  await page.clock.setFixedTime(new Date("2026-12-14T09:00:00"));
  await page.goto("./");
  await openTile(page, "nav-writing"); await page.locator('[data-opens="general:all"]').click();
  const row = page.locator(`[data-opens="general:${set.id}"]`);
  await expect(row).toContainText("сьогодні: нові речення й нове питання");
  await row.click();
  const later = set.delayed_check.items;
  for (let i = 0; i < 3; i++) {
    await expect(heading(page, `Речення ${i + 1} з 3`)).toBeFocused();
    await field(page).fill(i === 0 ? later[0]!.from_fi : later[i]!.answer_fi);
    await press(page, "Далі");
    if (i < 2) for (const x of later) await expect(main(page)).not.toContainText(x.answer_fi);           // one key would teach the others
  }
  await expect(heading(page, "Що вийшло")).toBeFocused();
  await expect(main(page)).toContainText("Речення про всіх, з першої спроби: 2 з 3.");
  await expect(main(page)).toContainText(`Твоя перша відповідь: ${later[0]!.from_fi}`);
  expect(await serious(page)).toEqual([]);
  await press(page, "Далі: нове питання");
  await expect(page.getByTestId("general-task")).toHaveText(set.delayed_check.own.task_fi);
  await page.getByLabel("Твоя відповідь фінською").fill("Torilla voi maistaa ennen kuin ostaa.");
  await press(page, "Далі: порівняти");
  await press(page, "Завершити");
  await expect(page.getByTestId("general-done")).toContainText("Вийшло не все, тож це повернеться через 7 днів");
  expect((await stored(page)).attempts.map(a => a.grammarTag)).toEqual(["ge run w:4/4 o:0 n:3/3", "ge d7 w:2/3 o:0 n:0/0"]);
});

test("the preparation page of the writing part leads to the exercise and back (yki-constructive-alignment, LEARN-02)", async ({ page }) => {
  await page.goto("./");
  await page.getByTestId("nav-yki").click();
  await page.getByTestId("yki-writing").click();
  await page.getByTestId("yki-harder").locator("summary").first().click();
  await page.getByTestId("yki-step-general").click();
  await expect(heading(page, sets[0]!.title_uk)).toBeVisible();
  await expect(page.getByTestId("yki-banner")).toBeVisible();
});
