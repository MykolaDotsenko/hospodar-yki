import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, openTile, test, type Page } from "./fixtures";

/**
 * «На час» (yki-constructive-alignment, digital-task-literacy, prompted-self-repair, spaced-retrieval; research/yki №26 §7,
 * item 19): one text, or four spoken answers in a row, with a practice clock the learner may take away. The first answer is
 * taken as it stands; then the learner looks for each asked thing in it, and completes it without the clock and with all the
 * help. «Послухати двічі» can be done at the pace of the practice test as well. Nothing here is graded.
 */
interface Task { id: string; kind: string; title_uk: string; parts: { fi: string; point_uk?: string }[]; words: { fi: string; uk: string }[]; model_fi: string }
interface Set_ { id: string; skill: "writing" | "speaking"; title_uk: string; run: { tasks: Task[] }; delayed_check: { run: { tasks: Task[] } } }
const { sets } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/exam-prep/timed-training-v1.json", import.meta.url), "utf8")) as { sets: Set_[] };
const text = sets.find(s => s.id === "ct-w-ennen-ja-nyt")!, talk = sets.find(s => s.id === "ct-s-koti-ja-asukkaat")!;
const points = (t: Task) => t.parts.flatMap(p => p.point_uk ? [p.point_uk] : []);
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true }).click();
const main = (page: Page) => page.locator("main");
const clock = (page: Page) => page.getByTestId("timed-left");
const mics = (page: Page) => page.evaluate(() => { const w = window as unknown as { mics: number; stopped: number; takes: number }; return [w.mics, w.stopped, w.takes]; });
const stored = (page: Page) => page.evaluate(() => new Promise<{ grammarTag: string; firstAnswer: string; secondAnswer: string; firstCorrect: boolean | null }[]>(done => {
  const req = indexedDB.open("hospodar-yki:web:v1");
  req.onsuccess = () => {
    const get = req.result.transaction("learner").objectStore("learner").get("current");
    get.onsuccess = () => { req.result.close(); done((get.result?.state?.attempts ?? []).filter((a: { taskId: string }) => a.taskId.startsWith("ct-"))); };
  };
}));

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-07T09:00:00") });
  await page.addInitScript(() => {
    const w = window as unknown as { mics: number; stopped: number; takes: number };
    w.mics = 0; w.stopped = 0; w.takes = 0;
    class FakeRecorder {
      state = "inactive"; mimeType = "audio/wav"; ondataavailable: ((e: { data: Blob }) => void) | null = null; onstop: (() => void) | null = null;
      start() { this.state = "recording"; }
      stop() { this.state = "inactive"; w.takes++; this.ondataavailable?.({ data: new Blob([new Uint8Array(64)], { type: "audio/wav" }) }); setTimeout(() => this.onstop?.(), 0); }
    }
    Object.defineProperty(window, "MediaRecorder", { value: FakeRecorder, configurable: true });
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: async () => { w.mics++; return { getTracks: () => [{ stop() { w.stopped++; } }] }; } } });
  });
});
/** By the way a learner takes: «Підготовка до YKI» → the part → «На час». */
async function openStep(page: Page, skill: string, step: string) {
  await page.goto("./");
  await page.getByTestId("nav-yki").click();
  await page.getByTestId(`yki-${skill}`).click();
  await expect(page.getByRole("heading", { level: 2, name: "На час" })).toBeVisible();
  await page.getByTestId(`yki-step-${step}`).click();
}
const time = (page: Page, minutes: number) => page.locator(`[data-time="${minutes}"]`).click();
const point = async (page: Page, sentence: number | null) => { await page.getByRole("radio").nth(sentence ?? (await page.getByRole("radio").count()) - 1).check(); await press(page, "Далі"); };

test("a text with the clock: the task comes when the time starts, the clock takes the text as it stands, and what was missing is added without it and with all the help (yki-constructive-alignment, prompted-self-repair)", async ({ page }) => {
  const t = text.run.tasks[0]!, asked = points(t);
  await openStep(page, "writing", "timedtext");
  await expect(heading(page, "Повідомлення знайомій людині")).toBeFocused();
  await expect(main(page)).not.toContainText(t.parts[0]!.fi);                                            // reading it is part of the time
  await expect(main(page)).toContainText("чи буде на самому іспиті так само, не оголошено");
  expect(await serious(page)).toEqual([]);
  await time(page, 10);

  await expect(heading(page, "Пиши")).toBeFocused();
  for (const p of t.parts) await expect(main(page)).toContainText(p.fi);
  for (const hidden of [...asked, ...t.words.map(w => w.uk), t.model_fi.slice(0, 40)]) await expect(main(page)).not.toContainText(hidden);
  await expect(clock(page)).toHaveText("10 хв");
  const own = "Hei Marta! Kiitos kuvasta. Muistin heti meidän kurssin.";
  await page.getByLabel("Твій текст фінською").fill(own);
  await expect(main(page)).toContainText("Слів: 8. Просять щонайменше 40.");
  await page.clock.runFor(301_000);
  await expect(main(page).getByRole("status").filter({ hasText: "Лишилося п'ять хвилин." })).toHaveCount(1);
  expect(await serious(page)).toEqual([]);
  await page.clock.runFor(300_000);

  await expect(heading(page, `Покажи у своєму тексті: 1 з ${asked.length}`)).toBeFocused();
  await expect(main(page)).toContainText("Час вийшов. Текст збережено таким, як був.");
  await expect(page.getByRole("textbox")).toHaveCount(0);                                                // the first answer is closed
  await point(page, 2);
  for (const i of asked.slice(1).keys()) { await expect(heading(page, `Покажи у своєму тексті: ${i + 2} з ${asked.length}`)).toBeFocused(); await point(page, null); }

  await expect(heading(page, "Тепер без відліку")).toBeFocused();
  await expect(clock(page)).toHaveCount(0);
  for (const w of t.words) await expect(main(page)).toContainText(w.uk);                                  // all the help at once
  await expect(main(page).getByText("· бракує")).toHaveCount(asked.length - 1);
  await page.getByText("Можливий текст", { exact: true }).click();
  await expect(main(page)).toContainText(t.model_fi.split("\n\n")[1]!);
  await page.getByLabel("Твій текст", { exact: true }).fill(`${own} Olin silloin ujo, mutta nyt olen rohkea. Mennäänkö kahville?`);
  expect(await serious(page)).toEqual([]);
  await press(page, "Далі: показати нове");
  await point(page, 3); await point(page, 4);

  await expect(heading(page, "Готово")).toBeFocused();
  const done = page.getByTestId("timed-done");
  await expect(done).toContainText(`за відведений час 1 з ${asked.length}, після доповнення ${asked.length} з ${asked.length}`);
  await expect(done).toContainText("8 слів, а просили щонайменше 40. Час: 10 хв з 10 хв; текст зупинив відлік.");
  await expect(page.getByTestId("timed-advice")).toContainText("Це про розподіл часу, а не про мову.");
  await expect(main(page)).not.toContainText(/\d ?%|рівень B/);
  await expect(done).toContainText("Нове завдання такого виду");
  expect(await serious(page)).toEqual([]);
  const [a] = await stored(page);
  expect(a!.grammarTag).toBe(`ct run p:1>${asked.length}/${asked.length} s:600 w:8 l:10 u:1`);
  expect(a!.firstAnswer).toContain(own);                                                                   // the text of the clock, not the one completed later
});

test("the clock can be taken away and the text goes on; a reload brings back the text and the time that was left, and an empty page the clock took is no mistake (UIO-02, reliability)", async ({ page }) => {
  await openStep(page, "writing", "timedtext");
  await time(page, 15);
  await page.getByLabel("Твій текст фінською").fill("Hei Marta!");
  await page.clock.runFor(125_000);
  await openStep(page, "writing", "timedtext");
  await expect(page.getByTestId("lesson-restored")).toContainText("Поки його не було на екрані, час не йшов.");
  await expect(page.getByLabel("Твій текст фінською")).toHaveValue("Hei Marta!");
  await expect(clock(page)).toHaveText("13 хв");
  await page.getByLabel("Твій текст фінською").fill("");
  await page.clock.runFor(790_000);
  await expect(heading(page, "Тепер без відліку")).toBeFocused();                                         // nothing to look for in an empty page
  await expect(main(page)).toContainText("Час вийшов, а текст лишився порожнім. Напиши його тепер спокійно.");
  await press(page, "Зберегти й завершити");
  await expect(page.getByTestId("timed-advice")).toContainText("Текст лишився порожнім.");
  await press(page, "Назад до частини");

  await openStep(page, "writing", "timedtext");
  await time(page, 10);
  await press(page, "Прибрати відлік");
  await expect(heading(page, "Пиши")).toBeFocused();
  await expect(clock(page)).toHaveCount(0);
  await page.getByLabel("Твій текст фінською").fill("Hei! Kiitos kutsusta.");
  await page.clock.runFor(700_000);
  await expect(heading(page, "Пиши")).toBeVisible();
  await press(page, "Готово");
  await expect(heading(page, /^Покажи у своєму тексті: 1 з/)).toBeFocused();
});

test("four spoken answers in a row: the screen leads from thinking to speaking to the next task, one microphone for all of them; then the own takes, one answer once more with the help, and no judge (LEARN-10, prompted-self-repair)", async ({ page }) => {
  const { tasks } = talk.run;
  await openStep(page, "speaking", "timedtalk");
  await expect(heading(page, "Чотири відповіді поспіль")).toBeFocused();
  for (const t of tasks) await expect(main(page)).not.toContainText(t.parts[0]!.fi);
  await main(page).getByRole("checkbox", { name: /дозволяю записати мій голос/ }).check();
  expect(await serious(page)).toEqual([]);
  await time(page, 10);
  const seconds: Record<string, [number, number]> = { tell: [60, 90], situation: [22, 25], opinion: [120, 120] };
  for (const [k, t] of tasks.entries()) {
    await expect(heading(page, `Завдання ${k + 1} з 4`)).toBeFocused();
    for (const p of t.parts) await expect(main(page)).toContainText(p.fi);
    await expect(main(page)).not.toContainText(t.words[0]!.uk);
    await expect(page.getByTestId("timed-now")).toContainText("Підготовка");
    const left = parseInt(await clock(page).innerText(), 10), all = seconds[t.kind]![0];                      // the clock is already going
    expect(left).toBeLessThanOrEqual(all); expect(left).toBeGreaterThan(all - 8);
    if (k === 1) { await press(page, "Пропустити"); continue; }
    if (k === 2) await press(page, "Говорити зараз"); else await page.clock.runFor(seconds[t.kind]![0] * 1000 + 300);
    await expect(page.getByTestId("timed-now")).toContainText("Говори. Іде запис");
    if (k === 0) expect(await serious(page)).toEqual([]);
    if (k === 2) { await page.clock.runFor(8000); await press(page, "Готово"); } else await page.clock.runFor(seconds[t.kind]![1] * 1000 + 300);
  }
  await expect(heading(page, "Що є у твоїх відповідях?")).toBeFocused();
  expect(await mics(page)).toEqual([1, 1, 3]);                                                              // asked for once, closed after the last answer
  await expect(page.locator(".timed-look audio")).toHaveCount(3);
  await expect(page.locator(".timed-look").nth(1)).toContainText("Без відповіді.");
  await press(page, "Далі");
  await expect(page.getByRole("alert")).toContainText("Познач кожен пункт");
  for (const row of await page.getByRole("radiogroup").all()) await row.getByLabel("Є", { exact: true }).check();
  expect(await serious(page)).toEqual([]);
  await press(page, "Далі");

  await expect(heading(page, "Одна відповідь ще раз, без відліку")).toBeFocused();
  await expect(page.getByRole("radio", { name: new RegExp(tasks[1]!.title_uk) })).toBeChecked();              // the one that was skipped
  await expect(main(page)).toContainText(tasks[1]!.words[0]!.uk);
  await press(page, /^Сказати ще раз/);
  await expect(main(page)).toContainText("Говори. Іде запис");
  await expect(page.getByRole("radio")).toHaveCount(0);                                                     // no other answer can take over a recording that runs
  await expect(main(page).getByRole("checkbox")).toHaveCount(0);
  await expect(main(page)).toContainText(tasks[1]!.words[0]!.uk);                                           // the help stays
  await press(page, /^Готово/);
  await expect(heading(page, "Що додалося?")).toBeFocused();
  expect(await mics(page)).toEqual([2, 2, 4]);
  for (const row of await page.getByRole("radiogroup").all()) await row.getByLabel("Є", { exact: true }).check();
  await press(page, "Зберегти й завершити");
  await expect(heading(page, "Готово")).toBeFocused();
  const of = tasks.reduce((n, t) => n + points(t).length, 0), first = of - points(tasks[1]!).length;
  await expect(page.getByTestId("timed-done")).toContainText(`за відведений час ${first} з ${of}, після доповнення ${of} з ${of}`);
  await expect(page.getByTestId("timed-advice")).toContainText("Є завдання без відповіді.");
  const [a] = await stored(page);
  expect(a!.grammarTag).toMatch(new RegExp(`^ct run p:${first}>${of}/${of} s:90\\+0\\+8\\+120 w:0 l:10 u:2$`));
  expect(JSON.stringify(a)).not.toContain("blob:");
});

test("every training can be chosen from the pages of writing and speaking, with its state (LEARN-02)", async ({ page }) => {
  for (const [nav, title] of [["nav-writing", text.title_uk], ["nav-speaking", talk.title_uk]] as const) {
    await page.goto("./");
    await openTile(page, nav);
    await page.locator('[data-opens="timed:all"]').click();
    await expect(heading(page, "На час")).toBeVisible();
    await expect(page.locator("[data-opens^='timed:ct-']")).toHaveCount(sets.length);
    await expect(page.locator("[data-opens^='timed:ct-']").filter({ hasText: title })).toContainText("ще не пройдено");
    expect(await serious(page)).toEqual([]);
  }
  await page.locator(`[data-opens="timed:${talk.id}"]`).click();
  await expect(heading(page, "Чотири відповіді поспіль")).toBeFocused();
});

test("without a microphone and without the clock the talk works too; after a reload the current task starts again when the learner is ready (LEARN-10, reliability)", async ({ page }) => {
  await openStep(page, "speaking", "timedtalk");
  await time(page, 0);
  await expect(clock(page)).toHaveCount(0);
  await press(page, "Говорити зараз");
  await expect(page.getByTestId("timed-now")).toContainText("Говори вголос");
  await press(page, "Готово");
  await expect(heading(page, "Завдання 2 з 4")).toBeFocused();
  await openStep(page, "speaking", "timedtalk");
  await expect(heading(page, "Говоріння зупинено")).toBeVisible();
  await expect(main(page)).toContainText("Лишилося завдань: 3. Поточне почнеться від початку.");
  await press(page, "Продовжити");
  await expect(heading(page, "Завдання 2 з 4")).toBeFocused();
  for (let k = 1; k < 4; k++) { await press(page, "Говорити зараз"); await press(page, "Готово"); }
  await expect(heading(page, "Що є у твоїх відповідях?")).toBeFocused();
  expect(await mics(page)).toEqual([0, 0, 0]);
});

test("«Послухати двічі» at the pace of the practice test: time to read, the recording starts by itself, time to answer, the second listening; a place left empty is about time, not about understanding (yki-constructive-alignment, evidence-guided-listening)", async ({ page }) => {
  await openStep(page, "listening", "twice");
  await expect(heading(page, "Перше прослуховування")).toBeFocused();
  await expect(page.locator(".twice-items")).toHaveCount(0);                                              // the questions wait for the choice of the pace
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: /^У темпі тренувального тесту/ }).click();
  const left = page.getByTestId("twice-left"), once = page.getByTestId("listen-once"), playing = () => expect(once).toHaveAttribute("data-state", "playing");
  const over = () => page.locator("audio").evaluate(a => { (a as HTMLAudioElement).pause(); a.dispatchEvent(new Event("ended")); });
  await expect(left).toHaveText("20 с");
  await page.clock.runFor(20_100);
  await playing(); await over();
  await expect(left).toHaveText("80 с");
  await page.locator(".twice-items input[type=radio]").first().check();
  expect(await serious(page)).toEqual([]);
  await page.clock.runFor(80_100);
  await expect(heading(page, "Друге прослуховування")).toBeFocused();
  await playing(); await over();
  await expect(left).toHaveText("80 с");
  await page.clock.runFor(80_100);
  await expect(heading(page, "Відповіді")).toBeFocused();
  await press(page, "Завершити");
  await expect(page.getByTestId("twice-advice")).toContainText("порожньо, бо час вийшов. Це про темп, а не про розуміння.");
  await expect(page.getByTestId("twice-done")).toContainText("У темпі тренувального тесту.");
});

test("«Послухати двічі»: the clock taken away while the recording plays or stands paused leaves the recording where it is (UIO-02, evidence-guided-listening)", async ({ page }) => {
  await openStep(page, "listening", "twice");
  await page.getByRole("button", { name: /^У темпі тренувального тесту/ }).click();
  const once = page.getByTestId("listen-once"), audio = page.locator("audio");
  await page.clock.runFor(20_100);
  await expect(once).toHaveAttribute("data-state", "playing");
  await audio.evaluate(a => { (a as HTMLAudioElement).dataset.same = "yes"; });
  await once.getByRole("button", { name: /^Пауза/ }).click();
  await press(page, "Прибрати відлік");
  await expect(page.getByTestId("twice-left")).toHaveCount(0);
  await expect(audio).toHaveAttribute("data-same", "yes");                                                  // the same player, so the same place
  await expect(once).toHaveAttribute("data-state", "paused");
  await once.getByRole("button", { name: /^Слухати далі/ }).click();
  await expect(once).toHaveAttribute("data-state", "playing");
  await audio.evaluate(a => { (a as HTMLAudioElement).pause(); a.dispatchEvent(new Event("ended")); });
  await expect(once).toHaveAttribute("data-state", "heard");
  await press(page, "Далі: слухати вдруге");
  await expect(heading(page, "Друге прослуховування")).toBeFocused();
  await expect(once).toHaveAttribute("data-state", "still");                                               // a new listening, started by the learner
  await expect(once.getByRole("button", { name: /^Слухати вдруге/ })).toBeVisible();
});

test("one answer once more: finished without it while the browser still asks for the microphone — the microphone does not stay on (LEARN-10, privacy)", async ({ page }) => {
  await openStep(page, "speaking", "timedtalk");
  await time(page, 0);
  for (let k = 0; k < 4; k++) {
    await expect(heading(page, `Завдання ${k + 1} з 4`)).toBeFocused();
    await press(page, "Говорити зараз"); await press(page, "Готово");
  }
  await expect(heading(page, "Що є у твоїх відповідях?")).toBeFocused();
  for (const row of await page.getByRole("radiogroup").all()) await row.getByLabel("Є", { exact: true }).check();
  await press(page, "Далі");
  await expect(heading(page, "Одна відповідь ще раз, без відліку")).toBeFocused();
  await page.evaluate(() => {
    const w = window as unknown as { mics: number; stopped: number; allow: () => void };
    navigator.mediaDevices.getUserMedia = () => new Promise(done => { w.allow = () => { w.mics++; done({ getTracks: () => [{ stop() { w.stopped++; } }] } as unknown as MediaStream); }; });
  });
  await main(page).getByRole("checkbox", { name: /дозволяю записати мій голос/ }).check();
  await press(page, /^Сказати ще раз/);
  await press(page, "Завершити без повтору");
  await expect(heading(page, "Готово")).toBeFocused();
  await page.evaluate(() => (window as unknown as { allow: () => void }).allow());
  await expect.poll(() => mics(page)).toEqual([1, 1, 0]);
});
