import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page, openTile } from "./fixtures";

/**
 * «Фрази для листа» (LEARN-11; chunk-learning, yki-constructive-alignment, digital-task-literacy, spaced-retrieval,
 * prompted-self-repair; research/yki №26 §4): the same thought to two readers, typed from memory, then an own letter with no
 * phrase in view; after seven days the phrases without a key in between and a letter to the other reader.
 */
interface Phrase { uk: string; fi: string; key_fi: string }
interface Letter { to: 0 | 1; task_fi: string; task_uk: string; model_fi: string; checks_uk: string[] }
interface Set_ { id: string; title_uk: string; sides_uk: [string, string]; start: { uk: string; to_uk: [string, string] }; points: { uk: string; phrases: [Phrase, Phrase] }[]; rule_uk: string; letter: Letter; delayed_check: { letter: Letter } }
const { sets } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/exam-prep/letter-phrases-v1.json", import.meta.url), "utf8")) as { sets: Set_[] };
const set = sets.find(s => s.id === "lp-perua")!;
const all = set.points.flatMap(p => p.phrases.map((x, side) => ({ ...x, side })));
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true }).click();
const main = (page: Page) => page.locator("main");
const cap = (s: string) => s[0]!.toLocaleUpperCase("uk") + s.slice(1);
const stored = (page: Page) => page.evaluate(() => new Promise<{ rows: { taskId: string; status: string; skill: string; response: string }[]; attempts: { taskId: string; grammarTag: string; transferText: string }[] }>(done => {
  const req = indexedDB.open("hospodar-yki:web:v1");
  req.onsuccess = () => {
    const get = req.result.transaction("learner").objectStore("learner").get("current");
    get.onsuccess = () => { req.result.close(); const s = get.result?.state; done({ rows: (s?.diagnostics ?? []).filter((d: { taskId: string }) => d.taskId.startsWith("lp-")), attempts: (s?.attempts ?? []).filter((a: { taskId: string }) => a.taskId.startsWith("lp-")) }); };
  };
}));
async function openSet(page: Page, id = set.id) {
  await page.goto("./");
  await openTile(page, "nav-writing");
  await page.locator('[data-opens="letter:all"]').click();
  await expect(heading(page, "Фрази для листа")).toBeVisible();
  await page.locator(`[data-opens="letter:${id}"]`).click();
}
/** The phrase asked for on the screen, by its cue. */
async function asked(page: Page) {
  const cue = await page.locator(".prompt").innerText();
  return all.find(p => cue.includes(p.uk) && cue.includes(set.sides_uk[p.side]!))!;
}
const field = (page: Page) => page.getByLabel("Фінською", { exact: true });
async function own(page: Page) {
  await page.getByLabel(set.start.to_uk[0]).fill("En tule. Lapsi sairas.");
  await page.getByLabel(set.start.to_uk[1]).fill("Hei, en voi tulla.");
  await press(page, "Далі");
}
/** Chooses the reader of each phrase; `wrong` are given to the other one. */
async function sort(page: Page, wrong: string[] = []) {
  for (const p of all) await page.locator("fieldset", { hasText: p.fi }).getByLabel(cap(set.sides_uk[wrong.includes(p.fi) ? 1 - p.side : p.side]!)).check();
  await press(page, "Перевірити");
}

test("the same thought to two readers: own words first, then whose phrase it is, then every phrase typed from memory; the letter is written with no phrase in view (LEARN-11, chunk-learning, yki-constructive-alignment, digital-task-literacy)", async ({ page }) => {
  await openSet(page);
  await expect(heading(page, set.title_uk)).toBeFocused();
  for (const p of all) await expect(main(page)).not.toContainText(p.fi);
  expect(await serious(page)).toEqual([]);
  await press(page, "Далі");
  await expect(page.getByRole("alert")).toHaveText("Напиши хоча б по кілька слів в обох полях.");
  await own(page);

  await expect(heading(page, "Кому пасує кожна фраза?")).toBeFocused();
  await press(page, "Перевірити");
  await expect(page.getByRole("alert")).toHaveText("Ще без відповіді: 6 фраз.");
  expect(await serious(page)).toEqual([]);
  await sort(page, [all[0]!.fi]);
  await expect(heading(page, "Одна думка — два тони")).toBeFocused();
  await expect(main(page)).toContainText("Правильно 5 з 6.");
  await expect(main(page)).toContainText(`Твій вибір був: ${set.sides_uk[1 - all[0]!.side]}`);
  await expect(main(page)).toContainText("Hei, en voi tulla.");                                         // the own first words beside the phrases
  await expect(page.locator("mark.discovery-target")).toHaveCount(6);
  expect(await serious(page)).toEqual([]);
  await press(page, "Далі: з пам'яті");

  // The first phrase in the tone of the other reader: named, not called wrong Finnish; the key only after another try.
  await expect(heading(page, "Фраза 1 з 6")).toBeFocused();
  const first = await asked(page), twin = set.points.find(p => p.phrases.some(x => x.fi === first.fi))!.phrases[1 - first.side]!;
  for (const p of all) await expect(main(page)).not.toContainText(p.fi);
  await field(page).fill(twin.fi);
  await field(page).press("Enter");
  await expect(heading(page, "Ще одна спроба")).toBeFocused();
  await expect(page.getByTestId("letter-cue")).toHaveAttribute("data-verdict", "tone");
  await expect(main(page)).not.toContainText(first.fi);
  expect(await serious(page)).toEqual([]);
  await field(page).fill(first.fi);
  await press(page, "Перевірити ще раз");
  await expect(heading(page, "Тепер так")).toBeFocused();
  await press(page, "Далі: наступна фраза");

  // The second without its dots: the app says which word, and offers the own phrase to repair.
  await expect(heading(page, "Фраза 2 з 6")).toBeFocused();
  const second = await asked(page), flat = second.fi.replace(/ä/g, "a").replace(/ö/g, "o");
  await field(page).fill(flat === second.fi ? "xyz" : flat);
  await press(page, "Перевірити");
  await expect(page.getByTestId("letter-cue")).toHaveAttribute("data-verdict", flat === second.fi ? "open" : "dots");
  await press(page, "Показати фразу");
  await expect(main(page)).toContainText(second.fi);
  await press(page, "Далі: наступна фраза");

  // The rest come out at once, and a right phrase leads straight to the next cue.
  for (let i = 3; i <= 6; i++) {
    await expect(heading(page, `Фраза ${i} з 6`)).toBeFocused();
    const p = await asked(page);
    await field(page).fill(p.fi.toLowerCase());
    await field(page).press("Enter");
    if (i < 6) await expect(page.getByTestId("letter-came")).toContainText(p.fi);
  }
  await expect(heading(page, "Ще раз ця фраза")).toBeFocused();                                         // only the one that never came
  expect((await asked(page)).fi).toBe(second.fi);
  await field(page).fill(second.fi);
  await press(page, "Перевірити");

  await expect(heading(page, "Тепер цілий лист")).toBeFocused();
  await expect(page.getByTestId("letter-task")).toContainText(set.letter.task_fi);
  for (const p of all) await expect(main(page)).not.toContainText(p.fi);
  expect(await serious(page)).toEqual([]);
  const office = all.find(p => p.side === 1 && p.key_fi === "Valitettavasti")!, friend = all.find(p => p.key_fi === "Sori")!;
  await page.getByLabel("Твій лист фінською").fill(`Hei,\n\n${office.fi} ${friend.fi}\n\nTerveisin\nSasha`);
  await press(page, "Далі: порівняти");
  await expect(heading(page, "Твій лист і можливий лист")).toBeFocused();
  await expect(page.getByTestId("letter-used")).toHaveText("Фраз із набору у твоєму листі: 2. Їх позначено.");
  await expect(main(page)).toContainText(`Придивись: ${friend.key_fi}`);                               // a friend's phrase in a letter to an office
  await expect(main(page)).toContainText("Застосунок його не оцінює.");
  expect(await serious(page)).toEqual([]);
  await press(page, "Завершити");
  await expect(page.getByTestId("letter-done")).toContainText("Кому яка фраза: правильно 5 з 6. З пам'яті, з першої спроби: 4 з 6.");
  const s = await stored(page);
  expect(s.attempts).toMatchObject([{ taskId: set.id, grammarTag: "lp run s:5/6 w:4/6" }]);
  expect(s.rows).toMatchObject([{ taskId: "lp-perua-1", skill: "writing", status: "ungraded" }]);
});

test("an unfinished set keeps its step and the phrase being typed; after seven days every key waits for the last phrase and the letter goes to the other reader (COG-11, spaced-retrieval)", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-07T09:00:00"));
  await openSet(page);
  await own(page); await sort(page); await press(page, "Далі: з пам'яті");
  await field(page).fill((await asked(page)).fi);
  await press(page, "Перевірити");
  await expect(heading(page, "Фраза 2 з 6")).toBeVisible();
  await field(page).fill("Vali");
  await openSet(page);
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  await expect(heading(page, "Фраза 2 з 6")).toBeVisible();
  await expect(field(page)).toHaveValue("Vali");
  for (let i = 2; i <= 6; i++) { await expect(heading(page, `Фраза ${i} з 6`)).toBeVisible(); await field(page).fill((await asked(page)).fi); await press(page, "Перевірити"); }
  await page.getByLabel("Твій лист фінською").fill("Hei, en pääse.");
  await press(page, "Далі: порівняти");
  await expect(page.getByTestId("letter-used")).toContainText("Це не помилка");
  await press(page, "Завершити");
  await expect(page.getByTestId("letter-done")).toBeVisible();
  await press(page, "До списку");
  await expect(page.locator(`[data-opens="letter:${set.id}"]`)).toContainText("переглянути ще раз");

  await page.clock.setFixedTime(new Date("2026-12-14T09:00:00"));
  await page.goto("./");
  await openTile(page, "nav-writing"); await page.locator('[data-opens="letter:all"]').click();
  const row = page.locator(`[data-opens="letter:${set.id}"]`);
  await expect(row).toContainText("сьогодні: фрази з пам'яті й новий лист");
  await row.click();
  for (let i = 1; i <= 6; i++) {
    await expect(heading(page, `Фраза ${i} з 6`)).toBeFocused();
    const p = await asked(page);
    await field(page).fill(i === 1 ? "En muista" : p.fi);
    await press(page, "Далі");
    if (i < 6) for (const x of all) await expect(main(page)).not.toContainText(x.fi);                   // one key would teach the others
  }
  await expect(heading(page, "Що пам'ятаєш")).toBeFocused();
  await expect(main(page)).toContainText("З пам'яті, з першої спроби: 5 з 6.");
  await expect(main(page)).toContainText("Твоя відповідь: En muista");
  expect(await serious(page)).toEqual([]);
  await press(page, "Далі: лист");
  await expect(page.getByTestId("letter-task")).toContainText(set.delayed_check.letter.task_fi);
  await page.getByLabel("Твій лист фінською").fill("Moi Jere! En pääsekään sunnuntaina.");
  await press(page, "Далі: порівняти");
  await press(page, "Завершити");
  await expect(page.getByTestId("letter-done")).toContainText("Повернеться лише те, що не вийшло: через 7 днів");
  expect((await stored(page)).attempts.map(a => a.grammarTag)).toEqual(["lp run s:6/6 w:6/6", expect.stringMatching(/^lp d7 s:0\/0 w:5\/6 m:\d$/)]);

  // a week later only the phrase that was not recalled, then the letter again
  await page.clock.setFixedTime(new Date("2026-12-21T09:00:00"));
  await page.goto("./");
  await openTile(page, "nav-writing"); await page.locator('[data-opens="letter:all"]').click();
  await expect(row).toContainText("сьогодні ще раз: лише те, що не вийшло (1)");
  await row.click();
  await expect(heading(page, "Фраза 1 з 1")).toBeFocused();
  await field(page).fill((await asked(page)).fi); await press(page, "Далі");
  await expect(heading(page, "Що пам'ятаєш")).toBeFocused();
  await expect(main(page)).toContainText("З пам'яті, з першої спроби: 1 з 1.");
  await expect(main(page).getByText("Згадано.")).toHaveCount(1);
  await press(page, "Далі: лист");
  await page.getByLabel("Твій лист фінською").fill("Moi Jere! En pääse sunnuntaina.");
  await press(page, "Далі: порівняти"); await press(page, "Завершити");
  await expect(page.getByTestId("letter-done")).toContainText("Цей набір завершено.");
});

test("the preparation page of the writing part leads to the phrases and back (yki-constructive-alignment, LEARN-02)", async ({ page }) => {
  await page.goto("./");
  await page.getByTestId("nav-yki").click();
  await page.getByTestId("yki-writing").click();
  const step = page.getByTestId("yki-step-phrases");
  await expect(step).toContainText("Фрази для листа");
  await step.click();
  await expect(heading(page, sets[0]!.title_uk)).toBeVisible();
  await expect(page.getByTestId("yki-banner")).toBeVisible();
});
