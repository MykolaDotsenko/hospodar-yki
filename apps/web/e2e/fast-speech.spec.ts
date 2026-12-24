import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page, openTile } from "./fixtures";

/**
 * «Швидка розмовна фінська» (evidence-guided-listening, yki-constructive-alignment, kirja-puhe, prompted-self-repair,
 * spaced-retrieval; research/yki №26 §7): what a speaker means is asked before any text; the recording stops and the learner
 * writes the last words; missed words get one more listening before they are shown; the key comes after the second hearing of
 * the whole passage; then another passage. A week later: a third one, and no key until the last answer.
 */
interface Word { said_fi: string; standard_fi: string }
interface Stop { from: number; to: number; words: Word[]; meaning_uk: string }
interface Question { fi: string; options_fi: string[]; correct_index: number; evidence_fi: string; why_uk: string }
interface Clip { id: string; seconds: number; scene_uk: string; text_fi: string; questions: Question[]; stops: Stop[] }
interface Set_ { id: string; title_uk: string; main: Clip; place: Clip; delayed_check: { clip: Clip } }
const { sets } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/exam-prep/fast-speech-v1.json", import.meta.url), "utf8")) as { sets: Set_[] };
const set = sets[0]!, talk = set.main, other = set.place, later = set.delayed_check.clip;
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true }).click();
const main = (page: Page) => page.locator("main");
const player = (page: Page) => page.getByTestId("listen-once");
const line = (page: Page) => page.locator("#fast-line");
const said = (s: Stop) => s.words.map(w => w.said_fi).join(" ");
const standard = (s: Stop) => s.words.map(w => w.standard_fi).join(" ");
const words = (c: Clip) => c.stops.reduce((n, s) => n + s.words.length, 0);
const pick = (page: Page, q: Question, right: boolean) => page.getByRole("group", { name: q.fi }).getByLabel(q.options_fi[right ? q.correct_index : (q.correct_index + 1) % 3]!, { exact: true }).check();
/** The recording comes to its end (the event the browser itself sends there). */
async function toTheEnd(page: Page) {
  await player(page).getByRole("button").click();
  await page.locator("audio").first().evaluate(a => { (a as HTMLAudioElement).pause(); a.dispatchEvent(new Event("ended")); });
  await expect(player(page)).toHaveAttribute("data-state", "heard");
}
async function write(page: Page, text: string, button: string) {
  await toTheEnd(page);
  await line(page).fill(text);
  await press(page, button);
}
async function openSet(page: Page, id = set.id) {
  await page.goto("./");
  await openTile(page, "nav-listening");
  await page.locator('[data-opens="fast:all"]').click();
  await expect(heading(page, "Швидка розмовна фінська")).toBeVisible();
  await page.locator(`[data-opens="fast:${id}"]`).click();
}
const stored = (page: Page) => page.evaluate(() => new Promise<{ firstAnswer: string; secondAnswer: string; grammarTag: string; transferText: string }[]>(done => {
  const req = indexedDB.open("hospodar-yki:web:v1");
  req.onsuccess = () => {
    const get = req.result.transaction("learner").objectStore("learner").get("current");
    get.onsuccess = () => { req.result.close(); done((get.result?.state?.attempts ?? []).filter((d: { taskId: string }) => d.taskId.startsWith("fs-"))); };
  };
}));

test("fast speech: the meaning is asked before any text, missed words get one more listening, the key waits for the second hearing (evidence-guided-listening, prompted-self-repair, LE-01)", async ({ page }) => {
  await openSet(page);
  await expect(heading(page, set.title_uk)).toBeFocused();
  for (const q of talk.questions) await expect(main(page)).toContainText(q.fi);
  const text = [...talk.stops.map(said), ...talk.questions.flatMap(q => [q.evidence_fi, q.why_uk.replace(/«.*?»/g, "").slice(0, 24)])];
  for (const t of text) await expect(main(page)).not.toContainText(t);
  await expect(page.getByRole("button", { name: "Далі: зупинки" })).toBeDisabled();
  expect(await serious(page)).toEqual([]);
  await toTheEnd(page);
  await pick(page, talk.questions[0]!, false);
  await press(page, "Далі: зупинки");
  await expect(page.getByRole("alert")).toHaveText("Вибери відповідь на кожне питання, навіть якщо сумніваєшся.");
  await expect(page.locator("#fs-q1")).toBeFocused();
  await pick(page, talk.questions[1]!, true);
  await press(page, "Далі: зупинки");

  // The first stop: one word is missing. The heard ones stand in their places, the missed one is a gap; then the line is shown.
  const [one, two, three, four] = talk.stops as [Stop, Stop, Stop, Stop], lost = one.words[1]!;
  await expect(heading(page, "Зупинка 1 з 4")).toBeFocused();
  await expect(main(page)).toContainText(`Запиши останні ${one.words.length} сл`);
  await expect(main(page)).not.toContainText(one.meaning_uk);
  expect(await serious(page)).toEqual([]);
  await write(page, one.words.filter(w => w !== lost).map(w => w.said_fi).join(" "), "Перевірити");
  await expect(heading(page, "Послухай ще раз")).toBeFocused();
  await expect(page.locator(".fast-line")).not.toContainText(lost.said_fi);
  await expect(page.locator(".fast-line")).toContainText("пропущено");
  await expect(main(page)).not.toContainText(one.meaning_uk);
  await expect(line(page)).toHaveValue(one.words.filter(w => w !== lost).map(w => w.said_fi).join(" "));
  expect(await serious(page)).toEqual([]);
  await line(page).fill(standard(one));                                                                  // standard forms count as well
  await press(page, "Показати, що сказано");
  await expect(heading(page, "Що було сказано")).toBeFocused();
  await expect(main(page)).toContainText(`Сказано: ${said(one)}`);
  await expect(main(page)).toContainText(one.meaning_uk);
  await expect(main(page)).toContainText("Почуто всі слова.");
  expect(await serious(page)).toEqual([]);
  await press(page, "Далі: наступна зупинка");

  // Nothing was heard: that is an answer too.
  await toTheEnd(page);
  await press(page, "Перевірити");
  await expect(main(page)).toContainText("Поки що не впізнано жодного слова.");
  await press(page, "Показати, що сказано");
  await expect(main(page)).toContainText(`Не почуто: ${two.words.map(w => w.said_fi).join(", ")}.`);
  await press(page, "Далі: наступна зупинка");
  for (const [s, next] of [[three, "Далі: наступна зупинка"], [four, "Далі: увесь уривок"]] as const) {
    await write(page, said(s), "Перевірити");
    await expect(heading(page, "Що було сказано")).toBeVisible();                                        // a full line needs no second try
    await press(page, next);
  }

  // The whole passage again: the own answers are there, may be changed, and nothing says yet which was right.
  await expect(heading(page, "Увесь уривок ще раз")).toBeFocused();
  await expect(page.getByRole("group", { name: talk.questions[1]!.fi }).getByLabel(talk.questions[1]!.options_fi[talk.questions[1]!.correct_index]!, { exact: true })).toBeChecked();
  await expect(main(page)).not.toContainText(/правильно \d|твоя відповідь/i);
  await expect(page.getByRole("button", { name: "Показати відповіді" })).toBeDisabled();
  await toTheEnd(page);
  await pick(page, talk.questions[0]!, true);
  await press(page, "Показати відповіді");
  await expect(heading(page, "Відповіді")).toBeFocused();
  await expect(page.getByRole("status").filter({ hasText: "Правильно" })).toHaveText("Правильно 2 з 2.");
  await expect(main(page)).toContainText("після другого прослуховування правильно, спершу:");
  for (const q of talk.questions) await expect(main(page)).toContainText(`«${q.evidence_fi}»`);
  await expect(main(page)).toContainText("на слух текст ніхто не звіряв");                               // where the text comes from is said beside it
  await expect(main(page)).not.toContainText(said(other.stops[0]!));
  expect(await serious(page)).toEqual([]);
  await press(page, "Далі: інший уривок");

  // Another passage: one try, the words right after it.
  await expect(heading(page, "Інший уривок. Зупинка 1 з 2")).toBeFocused();
  await write(page, said(other.stops[0]!), "Далі");
  await press(page, "Далі: наступна зупинка");
  await toTheEnd(page);
  await press(page, "Далі");
  await expect(heading(page, "Що було сказано")).toBeFocused();
  await press(page, "Завершити");
  const done = page.getByTestId("fast-done"), all = words(talk), lostAtOnce = 1 + two.words.length;
  await expect(done).toContainText("Збережено на цьому пристрої.");
  await expect(done).toContainText("Питання до уривка: з першого разу правильно 1 з 2, після другого прослуховування — 2.");
  await expect(done).toContainText(`Слова на зупинках: з першого разу почуто ${all - lostAtOnce} з ${all}, після другого — ${all - two.words.length}.`);
  await expect(done).toContainText(`Інший уривок: почуто ${other.stops[0]!.words.length} з ${words(other)}.`);
  await expect(done).not.toContainText(/рівень|YKI|%/);                                                 // counts, never a level or one score
  expect(await serious(page)).toEqual([]);
  expect(await stored(page)).toEqual([expect.objectContaining({ grammarTag: `fs run q:1>2/2 w:${all - lostAtOnce}>${all - two.words.length}/${all} p:${other.stops[0]!.words.length}/${words(other)}` })]);
});

test("fast speech, interrupted: the step, the own line and the finished listening come back; a week later a new passage and no key before the last answer (spaced-retrieval)", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-07T09:00:00") });
  await openSet(page);
  await toTheEnd(page);
  for (const q of talk.questions) await pick(page, q, true);
  await press(page, "Далі: зупинки");
  await toTheEnd(page);
  await line(page).fill("jotain");
  await page.reload();
  await openSet(page);
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  await expect(heading(page, "Зупинка 1 з 4")).toBeVisible();
  await expect(player(page)).toHaveAttribute("data-state", "heard");                                    // the one listening is not given again
  await expect(line(page)).toHaveValue("jotain");
  for (const [i, s] of talk.stops.entries()) {
    if (i > 0) await toTheEnd(page);
    await line(page).fill(said(s));
    await press(page, "Перевірити");
    await press(page, i === 3 ? "Далі: увесь уривок" : "Далі: наступна зупинка");
  }
  await toTheEnd(page);
  await press(page, "Показати відповіді");
  await press(page, "Далі: інший уривок");
  for (const [i, s] of other.stops.entries()) { await write(page, said(s), "Далі"); await press(page, i === 1 ? "Завершити" : "Далі: наступна зупинка"); }
  await expect(page.getByTestId("fast-done")).toContainText("Через 7 днів (14.12.2026) — новий уривок і нові зупинки.");
  await expect(page.getByTestId("fast-missed")).toHaveCount(0);
  await press(page, "До списку");
  const row = page.locator(`[data-opens="fast:${set.id}"]`);
  await expect(row).toBeFocused();
  await expect(row).toContainText("новий уривок — через 7 днів (14.12.2026) · перечитати");
  await row.click();
  await expect(heading(page, set.title_uk)).toBeFocused();
  await expect(main(page)).toContainText(said(talk.stops[0]!));
  for (const x of [later.scene_uk, later.questions[0]!.fi, said(later.stops[0]!)]) await expect(main(page)).not.toContainText(x);   // the third passage stays unheard

  await page.clock.setFixedTime(new Date("2026-12-14T09:00:00"));
  await page.goto("./");
  await expect(main(page)).toContainText(`Новий уривок живої розмови: минув тиждень після «${set.title_uk}».`);
  await openSet(page);
  await expect(heading(page, "Новий уривок")).toBeFocused();
  await toTheEnd(page);
  for (const q of later.questions) await pick(page, q, true);
  await press(page, "Далі: зупинки");
  for (const [i, s] of later.stops.entries()) {
    await expect(heading(page, `Зупинка ${i + 1} з 3`)).toBeFocused();
    for (const x of later.stops) await expect(main(page)).not.toContainText(x.meaning_uk);              // no key between the stops
    await write(page, i === 0 ? "" : said(s), "Далі");
  }
  await expect(heading(page, "Відповіді")).toBeFocused();
  await expect(page.getByRole("status").filter({ hasText: "Правильно" })).toHaveText("Правильно 2 з 2.");
  await expect(main(page)).toContainText(`Сказано: ${said(later.stops[0]!)}`);
  expect(await serious(page)).toEqual([]);
  await press(page, "Завершити");
  await expect(page.getByTestId("fast-done")).toContainText("Цей набір завершено.");
  await press(page, "До списку");
  await row.click();
  for (const c of [talk, other, later]) await expect(main(page)).toContainText(`Сказано: ${said(c.stops[0]!)}`);
});

test("fast speech: a real playback stops by itself right after the last word of the stop, on a narrow phone too (Chromium decodes the MP3)", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "real decoding of MP3 is checked where the browser build has the codec");
  await page.setViewportSize({ width: 320, height: 640 });
  await openSet(page);
  await toTheEnd(page);
  await press(page, "Далі: зупинки");                                                                   // nothing chosen: the first question, whole, stands below the pinned recording
  await expect(page.locator("#fs-q0")).toBeFocused();
  const asked = page.getByRole("group", { name: talk.questions[0]!.fi });
  await expect.poll(async () => (await asked.locator("legend").boundingBox())!.y - (await player(page).boundingBox())!.y - (await player(page).boundingBox())!.height).toBeGreaterThanOrEqual(-1);
  for (const q of talk.questions) await pick(page, q, true);
  await press(page, "Далі: зупинки");
  const audio = page.locator("audio").first(), at = () => audio.evaluate(a => (a as HTMLAudioElement).currentTime), { to } = talk.stops[0]!;
  await audio.evaluate(a => { (a as HTMLAudioElement).muted = true; });
  await player(page).getByRole("button", { name: /^Почати запис/ }).click();
  await line(page).fill("sana");                                                                        // the learner may write while it sounds
  await expect(player(page)).toHaveAttribute("data-state", "heard", { timeout: 20_000 });
  expect(await audio.evaluate(a => (a as HTMLAudioElement).paused)).toBe(true);
  expect(await at()).toBeGreaterThan(to - 0.05);
  expect(await at()).toBeLessThan(to + 0.35);                                                            // the next words are not given away
  await expect(line(page)).toBeFocused();                                                               // and the end of the recording does not take the writing away
  await expect(line(page)).toHaveValue("sana");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
