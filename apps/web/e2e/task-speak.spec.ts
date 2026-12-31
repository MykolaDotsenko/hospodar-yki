import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page, openTile } from "./fixtures";

/**
 * «Від завдання до відповіді» (LEARN-10, yki-constructive-alignment, pre-task-planning, task-repetition-transfer,
 * spaced-retrieval; research/yki №26): find everything a Finnish situation asks for, answer aloud without a checklist, hear
 * oneself and mark what was said, say it again with what was missing, judge a weaker answer, hear a stronger one, say it once
 * more; after seven days another situation of the same kind. The voice stays in the tab; nobody judges it.
 */
interface Part { fi: string; point_uk?: string; neutral?: true; letter?: true }
interface Task { id: string; title_uk: string; parts: Part[]; to: { options_uk: string[]; answer: number; why_uk: string }; words: { fi: string; uk: string }[]; model_fi: string }
interface Set_ { id: string; title_uk: string; task: Task; compare: { weaker_fi: string; reasons: { uk: string; right: boolean; why_uk: string }[]; take: { fi: string; uk: string }[]; checks_uk?: string[] }; delayed_check: { task: Task } }
const { sets } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/exam-prep/speaking-tasks-v1.json", import.meta.url), "utf8")) as { sets: Set_[] };
const set = sets.find(s => s.id === "yt-s-ensiapu")!;
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true }).click();
const main = (page: Page) => page.locator("main");
const points = (t: Task) => t.parts.filter(p => p.point_uk);
const cap = (s: string) => s.replace(/^./u, c => c.toLocaleUpperCase("uk"));
const mics = (page: Page) => page.evaluate(() => { const w = window as unknown as { mics: number; stopped: number; takes: number }; return [w.mics, w.stopped, w.takes]; });
const stored = (page: Page) => page.evaluate(() => new Promise<{ all: string; rows: { taskId: string; status: string; skill: string; response: string }[]; attempts: { taskId: string; transferText?: string }[] }>(done => {
  const req = indexedDB.open("hospodar-yki:web:v1");
  req.onsuccess = () => {
    const get = req.result.transaction("learner").objectStore("learner").get("current");
    get.onsuccess = () => { req.result.close(); const s = get.result?.state; done({ all: JSON.stringify(get.result ?? null), rows: (s?.diagnostics ?? []).filter((d: { taskId: string }) => d.taskId.startsWith("yt-s-")), attempts: (s?.attempts ?? []).filter((a: { taskId: string }) => a.taskId.startsWith("yt-s-")) }); };
  };
}));

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { mics: number; stopped: number; takes: number; refuse?: boolean };
    w.mics = 0; w.stopped = 0; w.takes = 0;
    class FakeRecorder {
      state = "inactive"; mimeType = "audio/wav"; ondataavailable: ((e: { data: Blob }) => void) | null = null; onstop: (() => void) | null = null;
      start() { this.state = "recording"; }
      stop() { this.state = "inactive"; w.takes++; this.ondataavailable?.({ data: new Blob([new Uint8Array(64)], { type: "audio/wav" }) }); setTimeout(() => this.onstop?.(), 0); }
    }
    Object.defineProperty(window, "MediaRecorder", { value: FakeRecorder, configurable: true });
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: {
      getUserMedia: async () => { if (w.refuse) throw new DOMException("no", "NotAllowedError"); w.mics++; return { getTracks: () => [{ stop() { w.stopped++; } }] }; },
    } });
  });
});

async function openTask(page: Page, id = set.id) {
  await page.goto("./");
  await openTile(page, "nav-speaking");
  await page.locator('[data-opens="taskspeak:all"]').click();
  await expect(heading(page, "Від завдання до відповіді")).toBeVisible();
  await page.locator(`[data-opens="taskspeak:${id}"]`).click();
}
async function read(page: Page, task: Task, places: Part[], to = task.to.answer) {
  for (const p of places) await page.locator(".task-marks").getByLabel(p.fi, { exact: true }).check();
  await page.locator("[name=tt-to]").nth(to).check();
}
/** «Є» or «Немає» beside each asked point. */
async function look(page: Page, answers: [string, boolean][]) {
  for (const [uk, there] of answers) await page.getByRole("radiogroup", { name: cap(uk) }).getByLabel(there ? "Є" : "Немає", { exact: true }).check();
  await press(page, "Далі");
}

test("from a task to an answer: every asked thing is found first, the answer is said without a list and heard back, what is missing is said again; a weaker answer and a stronger one with its recording follow only then (LEARN-10, yki-constructive-alignment, pre-task-planning)", async ({ page }) => {
  const { task, compare } = set, asked = points(task);
  await openTask(page);
  await expect(heading(page, "Що просять у завданні?")).toBeFocused();
  for (const hidden of [asked[0]!.point_uk!, compare.weaker_fi.slice(0, 30), task.model_fi.slice(20, 60), task.words[0]!.uk]) await expect(main(page)).not.toContainText(hidden);
  expect(await serious(page)).toEqual([]);
  await read(page, task, asked.slice(0, 2));
  await press(page, "Перевірити");
  await expect(heading(page, "Що просять у завданні")).toBeFocused();
  await expect(page.locator(".task-key > li").nth(2)).toContainText("пропущено");
  await press(page, "Далі: відповідати");

  await expect(heading(page, task.title_uk)).toBeFocused();
  await expect(page.getByTestId("task-text")).toContainText("Що каже співрозмовник:");
  for (const p of asked) await expect(main(page)).not.toContainText(cap(p.point_uk!));                  // no checklist while speaking
  await expect(main(page)).toContainText(/Приклад, який почуєш пізніше, триває приблизно \d+ секунд/);
  expect(await serious(page)).toEqual([]);
  expect(await mics(page)).toEqual([0, 0, 0]);                                                          // nothing is asked for before the consent and the start
  await page.getByLabel(/дозволяю записати мій голос/).check();
  await press(page, "Почати відповідь");
  await expect(page.locator(".call-now")).toBeFocused();
  await expect(page.locator(".call-now")).toHaveText("Говори. Іде запис");
  await expect(page.locator(".call-left")).toHaveCount(0);                                              // no time unless it is chosen
  await press(page, "Готово");

  await expect(heading(page, "Що є у твоїй відповіді?")).toBeFocused();
  await expect(page.getByLabel("Твоя відповідь", { exact: true })).toBeVisible();
  expect(await mics(page)).toEqual([1, 1, 1]);                                                          // the microphone is let go with the answer
  expect(await serious(page)).toEqual([]);
  await press(page, "Далі");
  await expect(page.getByRole("alert")).toHaveText("Познач кожен пункт: є чи немає.");
  await look(page, [[asked[0]!.point_uk!, true], [asked[1]!.point_uk!, false], [asked[2]!.point_uk!, true]]);

  await expect(heading(page, "Чогось іще немає")).toBeFocused();
  await expect(main(page)).toContainText(asked[1]!.fi);
  await expect(page.locator(".skill-lines").first()).not.toContainText(asked[0]!.fi);
  expect(await serious(page)).toEqual([]);
  await press(page, "Сказати ще раз");
  await press(page, "Готово");
  await expect(heading(page, "Що є у твоїй відповіді?")).toBeFocused();
  await expect(page.getByRole("radiogroup")).toHaveCount(1);                                            // only what was missing is asked again
  await look(page, [[asked[1]!.point_uk!, true]]);

  await expect(heading(page, "Слабша відповідь")).toBeFocused();
  await expect(main(page)).toContainText(compare.weaker_fi.slice(0, 40));
  await expect(main(page)).not.toContainText(task.model_fi.slice(20, 60));                              // the stronger answer comes after the own judgement
  for (const r of compare.reasons.filter(x => x.right)) await page.getByLabel(r.uk).check();
  await press(page, "Перевірити");
  await expect(heading(page, "Сильніша відповідь")).toBeFocused();
  await expect(main(page)).toContainText(task.model_fi);
  await expect(page.getByLabel(`Можлива відповідь: ${task.title_uk}`)).toBeVisible();
  await expect(main(page)).toContainText("Озвучує один синтетичний голос");
  await expect(main(page)).toContainText("Це не зразки рівнів YKI.");
  expect(await serious(page)).toEqual([]);
  await page.locator("[name=tt-take]").nth(0).check();
  await press(page, "Далі: моя відповідь ще раз");

  await expect(heading(page, "Твоя відповідь ще раз")).toBeFocused();
  await expect(main(page)).toContainText(compare.take[0]!.fi);
  await expect(main(page)).not.toContainText(compare.weaker_fi.slice(0, 40));
  await press(page, "Почати відповідь");
  await press(page, "Готово");
  await expect(heading(page, "Послухай, що змінилося")).toBeFocused();
  await expect(page.getByLabel("Твоя перша відповідь")).toBeVisible();
  await expect(page.getByLabel("Твоя остання відповідь")).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await press(page, "Зберегти й завершити");
  const done = page.getByTestId("taskspeak-done");
  await expect(done).toContainText("Самого голосу не збережено.");
  await expect(done).toContainText("У завданні знайдено 2 з 3 прохань. Кому й яким тоном: правильно.");
  await expect(done).toContainText("У твоїй відповіді, за твоєю позначкою: 2 з 3, після доповнення 3 з 3.");
  expect(await mics(page)).toEqual([3, 3, 3]);
  await expect(page.getByTestId("speech-text").getByRole("button", { name: "Моє мовлення — текстом" })).toBeVisible();   // the last take can be written down and broken down
  const s = await stored(page);
  expect(s.rows).toEqual([expect.objectContaining({ taskId: `${set.id}-1`, skill: "speaking", status: "ungraded", response: "[said aloud, not recorded here]" })]);
  expect(s.attempts[0]).toMatchObject({ taskId: set.id, transferText: "[said aloud]" });
  expect(s.all).not.toMatch(/blob:|audio\/wav/);                                                        // no voice in the learner's record
});

test("from a task to an answer, with practice time: preparation and answer end by themselves and are called practice time; a refused microphone does not stop it (pre-task-planning, yki-constructive-alignment)", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-07T09:00:00") });
  await openTask(page);
  await read(page, set.task, points(set.task));
  await press(page, "Перевірити");
  await press(page, "Далі: відповідати");
  await page.evaluate(() => { (window as unknown as { refuse: boolean }).refuse = true; });
  await page.getByLabel(/Обмежити час: 30 секунд на підготовку, 60 — на відповідь\. Це навчальний час, не час іспиту/).check();
  await page.getByLabel(/дозволяю записати мій голос/).check();
  await press(page, "Почати підготовку");
  await expect(page.getByRole("alert")).toContainText("Відповідай уголос без запису.");
  await expect(page.locator(".call-now")).toContainText("Підготовка: подумай, що скажеш");
  await expect(page.locator(".call-left")).toHaveText("30 с");
  await expect(page.getByTestId("task-text")).toBeInViewport();
  await expect(page.getByRole("radio")).toHaveCount(0);                                                 // while it runs: only the task, the time and one button
  await page.clock.runFor(31_000);
  await expect(page.locator(".call-now")).toContainText("Говори");
  await expect(page.locator(".call-left")).toHaveText(/^(60|59) с$/);
  await page.clock.runFor(30_000);
  await expect(heading(page, set.task.title_uk)).toBeVisible();
  await page.clock.runFor(31_000);
  await expect(heading(page, "Що є у твоїй відповіді?")).toBeFocused();
  await expect(main(page)).toContainText("Запису немає. Пригадай, що було сказано.");
  await look(page, points(set.task).map(p => [p.point_uk!, true]));
  await expect(heading(page, "Слабша відповідь")).toBeFocused();                                        // nothing is missing: no second round is asked for
});

test("from a task to an answer, written and interrupted: it comes back; after seven days another situation gives its key only after the own answer (spaced-retrieval, LEARN-10)", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-07T09:00:00") });
  const { task, delayed_check: { task: second }, compare } = set;
  await openTask(page);
  await read(page, task, points(task));
  await press(page, "Перевірити");
  await press(page, "Далі: відповідати");
  await page.getByLabel("Письмово").check();
  await page.locator("#ts-text").fill("Moi Jonna! Tule");
  await page.reload();
  await openTask(page);
  await expect(page.getByTestId("lesson-restored")).toContainText("Записи голосу не зберігаються.");
  await expect(page.locator("#ts-text")).toHaveValue("Moi Jonna! Tule");
  await page.locator("#ts-text").fill("Moi Jonna! Tule kurssille, siellä opitaan ensiapua.");
  await press(page, "Далі: перевірити себе");
  await look(page, points(task).map((p, i) => [p.point_uk!, i !== 2]));
  await press(page, "Залишити так");
  for (const r of compare.reasons.filter(x => x.right)) await page.getByLabel(r.uk).check();
  await press(page, "Перевірити");
  await page.locator("[name=tt-take]").nth(1).check();
  await press(page, "Далі: моя відповідь ще раз");
  await press(page, "Зберегти й завершити");
  await expect(page.getByTestId("taskspeak-done")).toContainText("Через 7 днів (14.12.2026)");
  await press(page, "До списку");
  const row = page.locator(`[data-opens="taskspeak:${set.id}"]`);
  await expect(row).toBeFocused();
  await row.click();
  await expect(heading(page, set.title_uk)).toBeFocused();
  await expect(page.getByLabel(`Можлива відповідь: ${task.title_uk}`)).toBeVisible();
  await expect(main(page)).not.toContainText(second.parts[0]!.fi);                                      // the second situation stays unseen

  await page.clock.setFixedTime(new Date("2026-12-14T09:00:00"));
  await page.goto("./");
  await expect(main(page)).toContainText(`Нове завдання для говоріння: минув тиждень після «${set.title_uk}».`);
  await openTask(page);
  await expect(main(page)).toContainText("Перевірка буде після твоєї відповіді.");
  await read(page, second, points(second).slice(0, 2));
  await press(page, "Далі: відповідати");
  await expect(heading(page, second.title_uk)).toBeFocused();                                           // no key before the own answer
  await press(page, "Почати відповідь");
  await press(page, "Готово");
  await look(page, points(second).map((p, i) => [p.point_uk!, i !== 1]));
  await press(page, "Залишити так");
  await expect(heading(page, "Звір із завданням")).toBeFocused();
  await expect(main(page)).toContainText("У завданні знайдено 2 з 3 прохань.");
  await expect(main(page)).toContainText(second.model_fi);
  expect(await serious(page)).toEqual([]);
  await press(page, "Завершити");
  await expect(page.getByTestId("taskspeak-done")).toContainText("Вийшло не все, тож це повернеться через 7 днів");
  expect((await stored(page)).rows.map(r => r.taskId).sort()).toEqual([`${set.id}-1`, `${set.id}-2`]);
});

test("B2.1: the weaker answer says everything asked and still loses on reasons or tone; three questions then lead back to the own take, heard before it is said again (LEARN-10, task-repetition-transfer, prompted-self-repair)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const harder = sets.find(s => s.id === "yt-s-suojatie")!, { task, compare } = harder;
  await page.goto("./");
  await page.getByTestId("nav-yki").click();
  await page.getByTestId("yki-speaking").click();
  await page.getByTestId("yki-harder").locator("summary").first().click();
  await page.getByTestId("yki-step-situations").click();
  await expect(heading(page, "Що просять у завданні?")).toBeVisible();                                 // the step opens its first task at once
  await openTask(page, harder.id);
  await read(page, task, points(task));
  await press(page, "Перевірити");
  await expect(page.locator(".task-key > li")).toHaveCount(points(task).length);
  await press(page, "Далі: відповідати");
  await page.getByLabel(/дозволяю записати мій голос/).check();
  await press(page, "Почати відповідь");
  await press(page, "Готово");
  await look(page, points(task).map(p => [p.point_uk!, true]));

  await expect(heading(page, "Слабша відповідь")).toBeFocused();
  await expect(main(page)).toContainText("У ній сказано все, що просили, і помилок у словах та закінченнях немає. І все ж вона слабка.");
  for (const hidden of [compare.checks_uk![0]!, compare.reasons[0]!.why_uk, compare.take[0]!.uk]) await expect(main(page)).not.toContainText(hidden);
  expect(await serious(page)).toEqual([]);
  for (const r of compare.reasons.filter(x => !x.right)) await page.getByLabel(r.uk).check();
  await press(page, "Перевірити");
  await expect(page.locator(".skill-lines").first().locator("li").first()).toContainText("Слабке місце:");
  await expect(page.getByRole("heading", { name: "Сильніша відповідь на те саме завдання" })).toBeVisible();
  await expect(main(page)).toContainText("Це не зразки рівнів YKI.");
  await expect(main(page)).not.toContainText(compare.checks_uk![0]!);
  await page.locator("[name=tt-take]").nth(0).check();
  await press(page, "Далі: моя відповідь ще раз");

  await expect(heading(page, "Твоя відповідь ще раз")).toBeFocused();
  const checks = page.getByTestId("own-checks");
  await expect(checks.getByRole("listitem")).toHaveText(compare.checks_uk!);
  await expect(page.getByLabel("Твоя відповідь", { exact: true })).toBeVisible();                       // the own first take, to be heard with these questions
  await expect(page.getByRole("heading", { name: "Твоя відповідь", exact: true })).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await press(page, "Почати відповідь");
  await expect(page.locator(".call-now")).toHaveText("Говори. Іде запис");
  await expect(checks).toHaveCount(0);                                                                  // no list to read from while speaking
  await expect(page.getByLabel("Твоя відповідь", { exact: true })).toHaveCount(0);
  await press(page, "Готово");
  await expect(heading(page, "Послухай, що змінилося")).toBeFocused();
  await expect(checks.getByRole("listitem")).toHaveCount(3);
  await expect(page.getByLabel("Твоя остання відповідь")).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await press(page, "Зберегти й завершити");
  await expect(page.getByTestId("taskspeak-done")).toContainText(`за твоєю позначкою: ${points(task).length} з ${points(task).length}`);
  expect((await stored(page)).rows[0]).toMatchObject({ taskId: `${harder.id}-1`, status: "ungraded" });
});
