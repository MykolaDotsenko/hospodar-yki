import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page, openTile } from "./fixtures";

/**
 * «Від завдання до тексту» (LEARN-11, yki-constructive-alignment, writing-revision, prompted-self-repair, spaced-retrieval;
 * research/yki №26): find everything a Finnish task asks for, write without a checklist, show each asked thing in the own text,
 * judge a weaker text, take one thing from a stronger one, revise; after seven days another task of the same kind.
 */
interface Part { fi: string; point_uk?: string; neutral?: true; letter?: true }
interface Task { id: string; title_uk: string; parts: Part[]; to: { options_uk: string[]; answer: number; why_uk: string }; words: { fi: string; uk: string }[]; model_fi: string }
interface Set_ { id: string; title_uk: string; task: Task; compare: { complete?: true; checks_uk?: string[]; weaker_fi: string; reasons: { uk: string; right: boolean; why_uk: string }[]; take: { fi: string; uk: string }[] }; delayed_check: { task: Task } }
const { sets } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/exam-prep/writing-tasks-v1.json", import.meta.url), "utf8")) as { sets: Set_[] };
const set = sets.find(s => s.id === "yt-w-uusi-tyo")!;
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true }).click();
const main = (page: Page) => page.locator("main");
const mark = (page: Page, fi: string) => page.locator(".task-marks").getByLabel(fi, { exact: true });
const points = (t: Task) => t.parts.filter(p => p.point_uk);
const stored = (page: Page) => page.evaluate(() => new Promise<{ rows: { taskId: string; status: string; skill: string; response: string }[]; attempts: { taskId: string; grammarTag?: string; transferText?: string }[] }>(done => {
  const req = indexedDB.open("hospodar-yki:web:v1");
  req.onsuccess = () => {
    const get = req.result.transaction("learner").objectStore("learner").get("current");
    get.onsuccess = () => { req.result.close(); const s = get.result?.state; done({ rows: (s?.diagnostics ?? []).filter((d: { taskId: string }) => d.taskId.startsWith("yt-")), attempts: (s?.attempts ?? []).filter((a: { taskId: string }) => a.taskId.startsWith("yt-")) }); };
  };
}));
const OWN = "Moi Oona!\n\nOlen nyt töissä päiväkodissa. Pidän siitä, että lapset puhuvat suomea.\n\nTerveisin\nSasha";

async function openTask(page: Page, id = set.id) {
  await page.goto("./");
  await openTile(page, "nav-writing");
  await page.locator('[data-opens="tasktext:all"]').click();
  await expect(heading(page, "Від завдання до тексту")).toBeVisible();
  await page.locator(`[data-opens="tasktext:${id}"]`).click();
}
/** Marks the given places and the addressee, and goes on. */
async function read(page: Page, task: Task, places: Part[], to = task.to.answer) {
  for (const p of places) await mark(page, p.fi).check();
  await page.locator("[name=tt-to]").nth(to).check();
}
/** Points at a sentence of the own text (its first words), or says that it is not there. */
async function show(page: Page, start: string | null) {
  await (start === null ? page.getByLabel("У тексті цього немає") : page.locator(".choices-set").getByLabel(start)).check();
  await press(page, "Далі");
}

test("from a task to a text: every asked place is found first, the text is written without a list, then each asked thing is shown in it; what is missing is added, a weaker and a stronger text follow only then (LEARN-11, yki-constructive-alignment, writing-revision)", async ({ page }) => {
  const { task, compare } = set, asked = points(task);
  await openTask(page);
  await expect(heading(page, "Що просять у завданні?")).toBeFocused();
  for (const hidden of [asked[0]!.point_uk!, compare.weaker_fi.slice(0, 30), task.model_fi.slice(20, 60), task.words[0]!.uk]) await expect(main(page)).not.toContainText(hidden);
  expect(await serious(page)).toEqual([]);
  await press(page, "Перевірити");
  await expect(page.getByRole("alert")).toHaveText("Познач хоча б одне місце, де щось просять.");

  // One asked place found, two missed, one sentence of the situation marked, and the wrong addressee.
  const situation = task.parts.find(p => p.letter && !p.point_uk)!;
  await read(page, task, [asked[0]!, situation], (task.to.answer + 1) % 3);
  await press(page, "Перевірити");
  await expect(heading(page, "Що просять у завданні")).toBeFocused();
  const key = page.locator(".task-key > li");
  await expect(key).toHaveCount(asked.length);
  await expect(key.nth(0)).toContainText("знайдено");
  await expect(key.nth(1)).toContainText("пропущено");
  await expect(main(page)).toContainText("Тут нічого не просять");
  await expect(main(page)).toContainText(`Правильно: ${task.to.options_uk[task.to.answer]}`);
  expect(await serious(page)).toEqual([]);
  await press(page, "Далі: писати");

  await expect(heading(page, task.title_uk)).toBeFocused();
  await expect(page.getByTestId("task-text")).toContainText(asked[1]!.fi);
  for (const p of asked) await expect(main(page)).not.toContainText(p.point_uk!);                      // no checklist while writing
  await page.locator("#tt-text").fill(OWN);
  await press(page, "Далі: показати в тексті");

  await expect(heading(page, `Покажи у своєму тексті: 1 з ${asked.length}`)).toBeFocused();
  await expect(main(page)).toContainText(asked[0]!.point_uk!);
  expect(await serious(page)).toEqual([]);
  await press(page, "Далі");
  await expect(page.getByRole("alert")).toContainText("Познач речення");
  await show(page, "Pidän siitä, että lapset puhuvat suomea.");
  await expect(heading(page, `Покажи у своєму тексті: 2 з ${asked.length}`)).toBeFocused();
  await show(page, "Olen nyt töissä päiväkodissa.");
  await show(page, null);

  await expect(heading(page, "Чогось іще немає")).toBeFocused();
  await expect(main(page)).toContainText(asked[2]!.fi);
  await expect(main(page)).not.toContainText(asked[1]!.fi);
  await press(page, "Далі: показати в тексті");
  await expect(page.getByRole("alert")).toContainText("Текст ще не змінено");
  await page.locator("#tt-add").fill(OWN.replace("\n\nTerveisin", " Keskiviikko sopii minulle.\n\nTerveisin"));
  await press(page, "Далі: показати в тексті");
  await expect(heading(page, "Покажи у своєму тексті: 1 з 1")).toBeFocused();                           // only what was missing is asked again
  await show(page, "Keskiviikko sopii minulle.");

  await expect(heading(page, "Слабший текст")).toBeFocused();
  await expect(main(page)).toContainText(compare.weaker_fi.split("\n")[0]!);
  await expect(main(page)).not.toContainText(task.model_fi.split("\n")[2]!);                            // the stronger text comes after the own judgement
  await expect(main(page)).not.toContainText(compare.reasons[0]!.why_uk);
  expect(await serious(page)).toEqual([]);
  await page.getByLabel(compare.reasons[0]!.uk).check();
  await press(page, "Перевірити");
  await expect(page.getByRole("alert")).toHaveText("Обери дві причини.");
  await page.getByLabel(compare.reasons[2]!.uk).check();
  await press(page, "Перевірити");
  await expect(heading(page, "Сильніший текст")).toBeFocused();
  await expect(main(page)).toContainText(compare.reasons[1]!.why_uk);
  await expect(main(page)).toContainText("Це не зразки рівнів YKI.");
  expect(await serious(page)).toEqual([]);
  await page.locator("[name=tt-take]").nth(1).check();
  await press(page, "Далі: мій текст ще раз");

  await expect(heading(page, "Твій текст ще раз")).toBeFocused();
  await expect(main(page)).toContainText(compare.take[1]!.fi);
  await expect(page.getByTestId("own-text-cues")).toBeVisible();
  await expect(page.locator("#tt-again")).toHaveValue(/Keskiviikko sopii minulle/);
  await page.locator("#tt-again").fill("Moi Oona!\n\nEnsi viikolla minulle sopisi keskiviikko.");
  await press(page, "Зберегти й завершити");
  await expect(page.getByTestId("tasktext-done")).toContainText("У завданні знайдено 1 з 3 прохань, зайвих позначок: 1. Кому й яким тоном: неправильно.");
  await expect(page.getByTestId("tasktext-done")).toContainText("за твоєю позначкою: 2 з 3, після доповнення 3 з 3");
  expect(await serious(page)).toEqual([]);
  const s = await stored(page);
  expect(s.rows).toHaveLength(1);
  expect(s.rows[0]).toMatchObject({ taskId: `${set.id}-1`, skill: "writing", status: "ungraded", response: OWN });   // the first text, as it was, judged by nobody
  expect(s.attempts[0]).toMatchObject({ taskId: set.id });
});

test("from a task to a text, interrupted: the run and the open text come back; after seven days another task gives its key only after the own text (spaced-retrieval, LEARN-11)", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-07T09:00:00") });
  const { task, delayed_check: { task: second }, compare } = set;
  await openTask(page);
  await read(page, task, points(task));
  await press(page, "Перевірити");
  await press(page, "Далі: писати");
  await page.locator("#tt-text").fill("Moi Oona! Olen nyt");
  await page.reload();
  await openTask(page);
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  await expect(page.locator("#tt-text")).toHaveValue("Moi Oona! Olen nyt");
  await page.locator("#tt-text").fill(OWN);
  await press(page, "Далі: показати в тексті");
  for (let i = 0; i < 3; i++) { await show(page, i === 2 ? null : "Olen nyt töissä päiväkodissa."); }
  await press(page, "Залишити так");
  for (const r of compare.reasons.filter(x => x.right)) await page.getByLabel(r.uk).check();
  await press(page, "Перевірити");
  await page.locator("[name=tt-take]").nth(0).check();
  await press(page, "Далі: мій текст ще раз");
  await press(page, "Зберегти й завершити");
  await expect(page.getByTestId("tasktext-done")).toContainText("Через 7 днів (14.12.2026)");
  await expect(page.getByTestId("tasktext-done")).toContainText("2 з 3.");
  await press(page, "До списку");
  const row = page.locator(`[data-opens="tasktext:${set.id}"]`);
  await expect(row).toBeFocused();
  await expect(row).toContainText("нове завдання — через 7 днів");
  await row.click();
  await expect(heading(page, set.title_uk)).toBeFocused();
  await expect(main(page)).toContainText(task.model_fi.split("\n")[2]!);
  await expect(main(page)).not.toContainText(second.parts[0]!.fi);                                      // the second task stays unseen

  await page.clock.setFixedTime(new Date("2026-12-14T09:00:00"));
  await page.goto("./");
  await expect(main(page)).toContainText(`Нове завдання для письма: минув тиждень після «${set.title_uk}».`);
  await openTask(page);
  await expect(main(page)).toContainText("Перевірка буде після твого тексту.");
  await read(page, second, points(second).slice(0, 2));
  await press(page, "Далі: писати");
  await expect(heading(page, second.title_uk)).toBeFocused();                                           // no key before the own text
  await page.locator("#tt-text").fill("Hei Eetu! Muutin Ouluun. Täällä on kivaa. Mitä sinulle kuuluu?");
  await press(page, "Далі: показати в тексті");
  await show(page, "Mitä sinulle kuuluu?");
  await show(page, "Muutin Ouluun.");
  await show(page, null);
  await press(page, "Залишити так");
  await expect(heading(page, "Звір із завданням")).toBeFocused();
  await expect(main(page)).toContainText("У завданні знайдено 2 з 3 прохань.");
  await expect(main(page)).toContainText(second.model_fi.split("\n")[2]!);
  expect(await serious(page)).toEqual([]);
  await press(page, "Завершити");
  await expect(page.getByTestId("tasktext-done")).toContainText("Вийшло не все, тож це повернеться через 7 днів");
  expect((await stored(page)).rows.map(r => r.taskId).sort()).toEqual([`${set.id}-1`, `${set.id}-2`]);
});

test("B2.1: the weaker text does everything asked and still loses on tone and reasons; three questions then lead back to the own text (LEARN-11, writing-revision, prompted-self-repair)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {                                                                        // what the check has been asked and has answered
    const w = window as unknown as { asked: string[][]; answered: number }, Real = window.Worker; w.asked = []; w.answered = 0;
    window.Worker = class extends Real {
      constructor(url: string | URL, options?: WorkerOptions) { super(url, options); this.addEventListener("message", () => { w.answered++; }); }
      override postMessage(m: unknown) { const texts = (m as { texts?: string[] }).texts; if (texts) w.asked.push(texts); super.postMessage(m); }
    };
  });
  const asked = () => page.evaluate(() => (window as unknown as { asked: string[][] }).asked), answered = () => page.evaluate(() => (window as unknown as { answered: number }).answered);
  const harder = sets.find(s => s.id === "yt-w-vuokrankorotus")!, { task, compare } = harder;
  await page.goto("./");
  await page.getByTestId("nav-yki").click();
  await page.getByTestId("yki-writing").click();
  await page.getByTestId("yki-harder").locator("summary").first().click();
  await page.getByTestId("yki-step-tone").click();
  await expect(heading(page, "Що просять у завданні?")).toBeVisible();                                 // the step opens its first task at once
  await openTask(page, harder.id);
  await read(page, task, points(task));
  await press(page, "Перевірити");
  await expect(page.locator(".task-key > li")).toHaveCount(4);
  await press(page, "Далі: писати");
  expect(await asked()).toEqual([]);
  await page.locator("#tt-text").pressSequentially("Hy");
  await expect.poll(asked).toEqual([[]]);                                                                 // the word lists are read while the learner is still writing; the text itself is not sent yet
  await expect.poll(answered).toBe(1);
  await page.locator("#tt-text").fill("Hyvä Hannu Laakso,\n\nsain ilmoituksenne vuokran noususta. Korotus on minusta liian suuri. Ehdotan, että korotus on kolme prosenttia. Voimmeko keskustella asiasta?\n\nTerveisin\nSasha");
  await press(page, "Далі: показати в тексті");
  for (const start of ["Hyvä Hannu Laakso,", "Korotus on minusta", "Ehdotan, että", "Voimmeko keskustella"]) await show(page, start);

  await expect(heading(page, "Слабший текст")).toBeFocused();
  await expect(main(page)).toContainText("У ньому є все, що просили, і помилок у словах та закінченнях немає. І все ж він слабкий.");
  for (const hidden of [compare.checks_uk![0]!, compare.reasons[0]!.why_uk, compare.take[0]!.uk]) await expect(main(page)).not.toContainText(hidden);
  expect(await serious(page)).toEqual([]);
  for (const r of compare.reasons.filter(x => !x.right)) await page.getByLabel(r.uk).check();
  await press(page, "Перевірити");
  await expect(page.locator(".skill-lines").first().locator("li").first()).toContainText("Слабке місце:");
  await expect(main(page)).toContainText("Це не зразки рівнів YKI.");
  await expect(main(page)).not.toContainText(compare.checks_uk![0]!);
  await page.locator("[name=tt-take]").nth(2).check();
  await expect.poll(answered).toBe(2);                                                                    // the draft was checked several steps ago
  await page.evaluate(() => {                                                                             // the places are there with the step, not a moment later: nothing moves under the finger
    const w = window as unknown as { waited: number }; w.waited = 0;
    new MutationObserver(() => { if (document.querySelector('[data-testid="own-text-cues"][data-ready="no"]')) w.waited++; }).observe(document.body, { childList: true, subtree: true });
  });
  await press(page, "Далі: мій текст ще раз");
  await expect(page.getByTestId("own-text-cues")).toHaveAttribute("data-ready", "yes");
  expect(await page.evaluate(() => (window as unknown as { waited: number }).waited)).toBe(0);

  await expect(heading(page, "Твій текст ще раз")).toBeFocused();
  await expect(page.getByTestId("own-checks").getByRole("listitem")).toHaveText(compare.checks_uk!);
  expect(await serious(page)).toEqual([]);
  await page.locator("#tt-again").fill("Hyvä Hannu Laakso,\n\nymmärrän, että kulut ovat kasvaneet, mutta näin suurta korotusta en voi hyväksyä.");
  await press(page, "Зберегти й завершити");
  await expect(page.getByTestId("tasktext-done")).toContainText("за твоєю позначкою: 4 з 4");
  expect((await stored(page)).rows[0]).toMatchObject({ taskId: `${harder.id}-1`, status: "ungraded" });
});
