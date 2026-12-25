import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page, openTile } from "./fixtures";

/**
 * «Двом слухачам» (pragmatic-speech-acts, yki-constructive-alignment, task-repetition-transfer, pre-task-planning,
 * spaced-retrieval, graduated-task-sequencing; research/yki №26 §7, item 12): one matter told to somebody close, then to
 * somebody who represents an office; one question answered at once; the own answers heard back and marked; six lines put to
 * the listener they suit; the possible answers and the second listener once more. After seven days another matter with no help
 * before the end. The voice stays in the tab and nobody judges it.
 */
interface Matter { id: string; title_uk: string; situation_fi: string; a: { who_uk: string; to_uk: string; opens_fi: string }; b: { who_uk: string; to_uk: string; opens_fi: string }; tell_uk: string; ask: { fi: string; uk: string };
  lines: { fi: string; to: "a" | "b" | "both"; why_uk: string }[]; models: { a_fi: string; b_fi: string; ask_fi: string }; words: { fi: string; uk: string }[] }
interface Set_ { id: string; title_uk: string; main: Matter; shifts: { a_fi: string; b_fi: string; uk: string }[]; delayed_check: { matter: Matter } }
const { sets } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/exam-prep/two-listeners-v1.json", import.meta.url), "utf8")) as { sets: Set_[] };
const set = sets[0]!, talk = set.main, later = set.delayed_check.matter;
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true }).click();
const main = (page: Page) => page.locator("main");
const cap = (s: string) => s.replace(/^./u, c => c.toLocaleUpperCase("uk"));
const toUk = (m: Matter, to: "a" | "b" | "both") => cap(to === "both" ? "обом" : m[to].to_uk);
const ORDER = ["a", "b", "both"] as const;
/** Everything that would answer for the learner: the six lines, the changes and the possible answers. */
const help = (m: Matter) => [...m.lines.map(l => l.why_uk.replace(/«.*?»/g, "").slice(0, 24).trim()).filter(t => t.length > 12), m.models.a_fi, m.models.b_fi, m.models.ask_fi];
const mics = (page: Page) => page.evaluate(() => { const w = window as unknown as { mics: number; stopped: number; takes: number }; return [w.mics, w.stopped, w.takes]; });
const stored = (page: Page) => page.evaluate(() => new Promise<{ all: string; rows: { taskId: string; status: string; skill: string; response: string }[]; attempts: { taskId: string; grammarTag: string; transferText: string }[] }>(done => {
  const req = indexedDB.open("hospodar-yki:web:v1");
  req.onsuccess = () => {
    const get = req.result.transaction("learner").objectStore("learner").get("current");
    get.onsuccess = () => { req.result.close(); const s = get.result?.state; done({ all: JSON.stringify(get.result ?? null), rows: (s?.diagnostics ?? []).filter((d: { taskId: string }) => d.taskId.startsWith("tl-")),
      attempts: (s?.attempts ?? []).filter((a: { taskId: string }) => a.taskId.startsWith("tl-")) }); };
  };
}));

test.beforeEach(async ({ page }) => {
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

async function openSet(page: Page, id = set.id) {
  await page.goto("./");
  await openTile(page, "nav-speaking");
  await page.locator('[data-opens="listeners:all"]').click();
  await expect(heading(page, "Двом слухачам")).toBeVisible();
  await page.locator(`[data-opens="listeners:${id}"]`).click();
}
/** The question comes to its end (the event the browser itself sends there). */
async function hearQuestion(page: Page) {
  const once = page.getByTestId("listen-once");
  await once.getByRole("button").click();
  await once.locator("audio").evaluate(a => { (a as HTMLAudioElement).pause(); a.dispatchEvent(new Event("ended")); });
  await expect(once).toHaveAttribute("data-state", "heard");
}
async function speak(page: Page, start: string) { await press(page, start); await press(page, "Готово"); }
async function look(page: Page, answers: boolean[]) {
  const rows = page.getByRole("radiogroup");
  await expect(rows).toHaveCount(3);
  for (const [i, there] of answers.entries()) await rows.nth(i).getByLabel(there ? "Є" : "Немає", { exact: true }).check();
  await press(page, "Далі: шість реплік");
}
/** Every line put to its listener, except the ones named as wrong. */
async function sort(page: Page, m: Matter, wrong: number[] = []) {
  for (const [i, l] of m.lines.entries()) {
    const to = wrong.includes(i) ? ORDER[(ORDER.indexOf(l.to) + 1) % 3]! : l.to;
    await page.getByRole("group", { name: l.fi, exact: true }).getByLabel(toUk(m, to), { exact: true }).check();
  }
  await press(page, "Перевірити");
}

test("two listeners: one matter is told to a close person, then to an office, a question comes unprepared, and only then the own answers are heard back, the lines sorted and possible answers shown; the voice is never stored (pragmatic-speech-acts, task-repetition-transfer, LEARN-10)", async ({ page }) => {
  await openSet(page);
  await expect(heading(page, talk.title_uk)).toBeFocused();
  await expect(page.getByTestId("listener-matter")).toHaveText(talk.situation_fi);
  await expect(main(page)).toContainText(talk.a.opens_fi);
  for (const t of [talk.b.opens_fi, talk.ask.fi, ...help(talk)]) await expect(main(page)).not.toContainText(t);
  expect(await serious(page)).toEqual([]);
  await page.getByLabel(/дозволяю записати мій голос/).check();
  expect(await mics(page)).toEqual([0, 0, 0]);                                                          // nothing before the learner's own start
  await speak(page, "Почати відповідь");

  await expect(heading(page, "Та сама справа, інший слухач")).toBeFocused();
  await expect(main(page)).toContainText(talk.b.opens_fi);
  await expect(main(page)).not.toContainText(talk.a.opens_fi);
  for (const t of [talk.ask.fi, ...help(talk)]) await expect(main(page)).not.toContainText(t);
  expect(await serious(page)).toEqual([]);
  await speak(page, "Почати відповідь");

  await expect(heading(page, "Запитання, якого не чекаєш")).toBeFocused();
  await expect(main(page)).not.toContainText(talk.ask.fi);                                              // heard, not read
  await expect(page.getByRole("button", { name: "Відповісти", exact: true })).toHaveCount(0);           // and answered only once it was heard
  await hearQuestion(page);
  expect(await serious(page)).toEqual([]);
  await speak(page, "Відповісти");

  await expect(heading(page, "Перевір свої відповіді")).toBeFocused();
  for (const name of ["Твоя відповідь першому слухачеві", "Твоя відповідь другому слухачеві", "Твоя відповідь на запитання"]) await expect(page.getByLabel(name, { exact: true })).toBeVisible();
  expect(await mics(page)).toEqual([3, 3, 3]);                                                          // each time the microphone is let go
  await expect(main(page)).toContainText(`Другий слухач дізнався від тебе, ${talk.tell_uk}`);
  for (const t of help(talk)) await expect(main(page)).not.toContainText(t);
  expect(await serious(page)).toEqual([]);
  await press(page, "Далі: шість реплік");
  await expect(page.getByRole("alert")).toHaveText("Познач кожен пункт: є чи немає.");
  await look(page, [false, true, true]);

  await expect(heading(page, "Кому це пасує?")).toBeFocused();
  await expect(main(page)).not.toContainText(talk.models.a_fi);
  await press(page, "Перевірити");
  await expect(page.getByRole("alert")).toContainText("Вибери слухача для кожної репліки");
  expect(await serious(page)).toEqual([]);
  await sort(page, talk, [2]);

  await expect(heading(page, "Що залежить від слухача")).toBeFocused();
  await expect(main(page)).toContainText("Правильно 5 з 6.");
  for (const l of talk.lines) await expect(main(page)).toContainText(l.why_uk);
  for (const s of set.shifts) { await expect(main(page)).toContainText(s.a_fi); await expect(main(page)).toContainText(s.b_fi); }
  for (const t of Object.values(talk.models)) await expect(main(page)).toContainText(t);
  await expect(main(page)).toContainText("часто кажуть і незнайомим, це не помилка");
  await expect(main(page)).toContainText("Це не зразки рівнів YKI.");
  await expect(main(page)).toContainText("озвучує один синтетичний голос");
  expect(await serious(page)).toEqual([]);
  await press(page, `Далі: ще раз ${talk.b.to_uk}`);

  await expect(heading(page, `Ще раз ${talk.b.to_uk}`)).toBeFocused();
  await expect(page.locator(".skill-lines li")).toHaveCount(1);                                         // only what the learner has missed
  await expect(page.locator(".skill-lines li")).toContainText("і так до кінця");
  for (const t of Object.values(talk.models)) await expect(main(page)).not.toContainText(t);
  await speak(page, "Почати відповідь");
  await expect(heading(page, "Порівняй дві спроби")).toBeFocused();
  await expect(page.getByLabel("Твоя перша спроба", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Твоя друга спроба", { exact: true })).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await press(page, "Зберегти й завершити");

  const done = page.getByTestId("listeners-done");
  await expect(done).toContainText("Самого голосу не збережено.");
  await expect(done).toContainText("Репліки: правильно 5 з 6.");
  await expect(done).toContainText("є 2 з 3 потрібних речей");
  await expect(done).toContainText("відповідь лише на слух");
  expect(await mics(page)).toEqual([4, 4, 4]);
  const { all, rows, attempts } = await stored(page);
  expect(attempts).toHaveLength(1);
  expect(attempts[0]!.grammarTag).toContain("l:5/6 m:2/3 q:heard");
  expect(rows.map(r => [r.skill, r.status])).toEqual([["speaking", "ungraded"]]);
  expect(all).not.toMatch(/blob:|audio\/wav|data:audio/);
});

test("two listeners in writing: whoever cannot speak aloud writes, opens the question as text, and gets the same second attempt; an unfinished run comes back after a reload", async ({ page }) => {
  await openSet(page);
  await page.getByLabel("Письмово, якщо говорити зараз не можна").check();
  await press(page, "Далі: інший слухач");
  await expect(page.getByRole("alert")).toHaveText("Спершу напиши відповідь.");
  await page.locator("#tl-a").fill("Joo, polku on ihan pimeänä.");
  await press(page, "Далі: інший слухач");
  await page.locator("#tl-b").fill("Hyvää päivää. Polku on ollut pimeänä kaksi viikkoa.");

  await page.reload();
  await openTile(page, "nav-speaking");
  await page.locator('[data-opens="listeners:all"]').click();
  await expect(page.locator(`[data-opens="listeners:${set.id}"]`)).toContainText("незавершене — продовжиться з того самого місця");
  await page.locator(`[data-opens="listeners:${set.id}"]`).click();
  await expect(heading(page, "Та сама справа, інший слухач")).toBeVisible();
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  await expect(page.locator("#tl-b")).toHaveValue("Hyvää päivää. Polku on ollut pimeänä kaksi viikkoa.");
  await press(page, "Далі");

  await press(page, "Прочитати запитання");
  await expect(main(page)).toContainText(talk.ask.fi);
  await page.locator("#tl-q").fill("Luulen, että se on yleistä.");
  await press(page, "Далі");
  await expect(main(page)).toContainText("Joo, polku on ihan pimeänä.");
  await look(page, [true, true, true]);
  await sort(page, talk);
  await press(page, `Далі: ще раз ${talk.b.to_uk}`);
  await expect(main(page)).toContainText("у першій спробі було все потрібне");
  await expect(page.locator("#tl-again")).toHaveValue("Hyvää päivää. Polku on ollut pimeänä kaksi viikkoa.");
  await page.locator("#tl-again").fill("Hyvää päivää. Polku on ollut pimeänä kaksi viikkoa, ja olen huolissani lapsista.");
  await press(page, "Зберегти й завершити");
  const done = page.getByTestId("listeners-done");
  await expect(done).toContainText("Збережено на цьому пристрої.");
  await expect(done).toContainText("відповідь після прочитаного тексту");
  expect((await mics(page))).toEqual([0, 0, 0]);
  const { attempts } = await stored(page);
  expect(attempts[0]!.grammarTag).toContain("l:6/6 m:3/3 q:read");
  expect(attempts[0]!.transferText).toContain("olen huolissani lapsista");
});

test("two listeners after seven days: Home names the new matter; no words, no key and no possible answer before both listeners and the question are answered; then the set is over (spaced-retrieval, GL-03)", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-07T09:00:00"));
  await openSet(page);
  await speak(page, "Почати відповідь");
  await speak(page, "Почати відповідь");
  await hearQuestion(page);
  await speak(page, "Відповісти");
  await look(page, [true, true, true]);
  await sort(page, talk);
  await press(page, `Далі: ще раз ${talk.b.to_uk}`);
  await press(page, "Завершити без повтору");
  await expect(page.getByTestId("listeners-done")).toContainText("Через 7 днів (14.12.2026)");
  await press(page, "До списку");
  await page.locator(`[data-opens="listeners:${set.id}"]`).click();
  await expect(main(page)).toContainText("Її тут не показано.");
  await expect(main(page)).toContainText(talk.models.b_fi);
  for (const t of [later.title_uk, later.situation_fi, later.models.a_fi]) await expect(main(page)).not.toContainText(t);
  expect(await serious(page)).toEqual([]);

  await page.clock.setFixedTime(new Date("2026-12-14T09:00:00"));
  await page.reload();
  await page.locator(".today").getByRole("button", { name: `Нова справа для двох слухачів: минув тиждень після вправи «${set.title_uk}».` }).click();   // the speaking check stands first
  await expect(heading(page, "Нова справа")).toBeVisible();
  await expect(main(page)).toContainText("Підказок сьогодні немає, приклади — наприкінці.");
  for (const t of [later.title_uk, ...later.words.map(w => w.uk), ...help(later)]) await expect(main(page)).not.toContainText(t);
  await expect(page.locator("details.why")).toHaveCount(0);
  await speak(page, "Почати відповідь");
  await speak(page, "Почати відповідь");
  await hearQuestion(page);
  await speak(page, "Відповісти");
  for (const t of help(later)) await expect(main(page)).not.toContainText(t);
  await look(page, [true, false, true]);
  await sort(page, later);
  await expect(main(page)).toContainText(later.models.b_fi);
  await expect(main(page)).toContainText(later.words[0]!.uk);
  await press(page, "Завершити");
  await expect(page.getByTestId("listeners-done")).toContainText("Цей набір завершено.");
  const { attempts } = await stored(page);
  expect(attempts).toHaveLength(2);
});
