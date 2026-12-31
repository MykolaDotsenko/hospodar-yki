import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page, openTile, openList } from "./fixtures";

/**
 * «Послухати двічі» (yki-constructive-alignment, evidence-guided-listening, spaced-retrieval; research/yki №26): the questions are
 * read first, a real voice is heard twice, the first answers are kept apart from the second ones, and only then come the key,
 * the place of each answer and the text. Statements have a key; the learner compares the own words. A week later: another recording.
 */
type Item = { kind: "claim"; fi: string; holds: boolean; evidence_fi: string; why_uk: string } | { kind: "open"; fi: string; answer_fi: string; need_uk: string; evidence_fi: string };
interface Listen { id: string; lesson: string; span?: [number, number]; scene_uk: string; items: Item[] }
interface Set_ { id: string; title_uk: string; listen: Listen; delayed_check: { listen: Listen } }
const { sets } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/exam-prep/listen-twice-v1.json", import.meta.url), "utf8")) as { sets: Set_[] };
const set = sets.find(s => s.id === "tl-teatteri")!;
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true }).click();
const main = (page: Page) => page.locator("main");
const player = (page: Page) => page.getByTestId("listen-once");
const claimsOf = (l: Listen) => l.items.flatMap((x, i) => x.kind === "claim" ? [i] : []);
const opensOf = (l: Listen) => l.items.flatMap((x, i) => x.kind === "open" ? [i] : []);
const holds = (l: Listen, i: number) => (l.items[i] as { holds: boolean }).holds;
const choose = (page: Page, i: number, yes: boolean) => page.locator(`#tl-${i}-${yes ? "yes" : "no"}`).check();
/** The recording comes to its end (the event the browser itself sends there). */
async function toTheEnd(page: Page, start: RegExp) {
  await player(page).getByRole("button", { name: start }).click();
  await page.locator("audio").evaluate(a => { (a as HTMLAudioElement).pause(); a.dispatchEvent(new Event("ended")); });
  await expect(player(page)).toHaveAttribute("data-state", "heard");
}
/** The questions wait until the learner has chosen a pace; the one with the clock has its own test (timed-training.spec.ts). */
const ownPace = (page: Page) => page.getByRole("button", { name: /^У своєму темпі/ }).click();
async function openSet(page: Page, id = set.id, resumed = false) {
  await page.goto("./");
  await openTile(page, "nav-listening");
  await page.locator('[data-opens="twice:all"]').click();
  await expect(heading(page, "Послухати двічі")).toBeVisible();
  await page.locator(`[data-opens="twice:${id}"]`).click();
  if (!resumed) await ownPace(page);                                                                    // a run that goes on does not ask again
}
const stored = (page: Page) => page.evaluate(() => new Promise<{ firstAnswer: string; secondAnswer: string; firstCorrect: boolean; repairCorrect: boolean | null; grammarTag: string }[]>(done => {
  const req = indexedDB.open("hospodar-yki:web:v1");
  req.onsuccess = () => {
    const get = req.result.transaction("learner").objectStore("learner").get("current");
    get.onsuccess = () => { req.result.close(); done((get.result?.state?.attempts ?? []).filter((d: { taskId: string }) => d.taskId.startsWith("tl-"))); };
  };
}));

test("a recording heard twice: questions first, answers after each listening, and only then the key with its place, the own comparison and the text (yki-constructive-alignment, evidence-guided-listening)", async ({ page }) => {
  const l = set.listen, claims = claimsOf(l), opens = opensOf(l), last = claims.at(-1)!;
  await openSet(page);
  await expect(heading(page, "Перше прослуховування")).toBeFocused();
  for (const x of l.items) await expect(main(page)).toContainText(x.fi);                                // everything can be read before the start
  const hidden = l.items.flatMap(x => [x.evidence_fi, x.kind === "claim" ? x.why_uk.replace(/«.*?»/g, "").slice(-18) : x.answer_fi]);
  for (const h of hidden) await expect(main(page)).not.toContainText(h);
  await expect(page.getByRole("button", { name: "Далі: слухати вдруге" })).toBeDisabled();
  await expect(main(page)).toContainText("Кнопка відкриється, коли запис прозвучить до кінця.");
  expect(await serious(page)).toEqual([]);

  // First listening: one wrong, one not sure, the last statement and one question left empty.
  await toTheEnd(page, /^Почати запис/);
  await choose(page, claims[0]!, !holds(l, claims[0]!));
  for (const i of claims.slice(1, -1)) await choose(page, i, holds(l, i));
  await page.locator(".twice-items > li").nth(claims[1]!).getByLabel("не певно").check();
  await page.locator(`#tl-${opens[0]}`).fill("tunnin");
  await press(page, "Далі: слухати вдруге");

  await expect(heading(page, "Друге прослуховування")).toBeFocused();
  const watch = [claims[1]!, last, opens[1]!].sort((a, b) => a - b).map(i => i + 1);
  await expect(main(page)).toContainText(`Слухай насамперед: ${watch.slice(0, -1).join(", ")} і ${watch.at(-1)}.`);
  await expect(page.locator(".twice-items > li").nth(claims[1]!)).toContainText("Було не певно");
  await expect(page.locator(".twice-items > li").nth(last)).toContainText("Було порожньо");
  await expect(main(page)).not.toContainText(/правильно \d/);                                           // nothing says which first answers were right
  for (const h of hidden) await expect(main(page)).not.toContainText(h);
  await expect(page.locator(`#tl-${claims[0]}-${holds(l, claims[0]!) ? "no" : "yes"}`)).toBeChecked();
  await toTheEnd(page, /^Слухати вдруге/);
  await press(page, "Показати відповіді");
  await expect(page.getByRole("alert")).toContainText(`Без відповіді: ${last + 1}.`);                   // a guess costs nothing: no statement stays empty
  await expect(page.locator(`#tl-${last}-yes`)).toBeFocused();
  await choose(page, last, !holds(l, last));
  await choose(page, claims[0]!, holds(l, claims[0]!));
  await press(page, "Показати відповіді");

  await expect(heading(page, "Відповіді")).toBeFocused();
  await expect(page.getByRole("status")).toContainText(`Твердження: після першого разу правильно ${claims.length - 2} з ${claims.length}, після другого — ${claims.length - 1}.`);
  for (const x of l.items) await expect(main(page)).toContainText(`«${x.evidence_fi}»`);
  await expect(page.getByTestId("passage")).toHaveCount(l.items.length);                                // each answer can be heard at its place
  await expect(page.locator(".call-script > li").nth(opens[0]!)).toContainText("Твоя відповідь: tunnin");
  await expect(page.locator(".call-script > li").nth(opens[1]!)).toContainText("Твоя відповідь: порожньо");
  await expect(page.getByText("Що прозвучало")).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
  await press(page, "Завершити");
  await expect(page.getByRole("alert")).toHaveText(`Порівняй свою відповідь: ${opens[0]! + 1}.`);       // only what was written is compared
  await page.locator(`#tl-look-${opens[0]}-partly`).check();
  await press(page, "Завершити");

  const done = page.getByTestId("twice-done");
  await expect(done).toContainText("Збережено на цьому пристрої.");
  await expect(done).toContainText(`після першого разу правильно ${claims.length - 2} з ${claims.length}, після другого — ${claims.length - 1} з ${claims.length}.`);
  await expect(done).toContainText(`за твоїм порівнянням: збігається 0 з ${opens.length}, частково — 1.`);
  await expect(done).toContainText("Новий запис —");
  await expect(done).not.toContainText(/рівень|YKI|%/);                                                 // two results, never a level or one score
  await expect(page.getByTestId("twice-advice")).toContainText(`${claims[0]! + 1}: після другого разу стало правильно.`);
  await expect(page.getByTestId("twice-advice")).toContainText(`${last + 1}: `);
  await expect(main(page)).toContainText("Що прозвучало");
  await expect(main(page)).toContainText(/Ліцензія CC BY/);
  expect(await serious(page)).toEqual([]);
  const rows = await stored(page);
  expect(rows).toEqual([expect.objectContaining({ firstCorrect: false, repairCorrect: false, grammarTag: `tl run c:${claims.length - 2}>${claims.length - 1}/${claims.length} o:0+1/${opens.length} u:1` })]);
  expect(rows[0]!.firstAnswer).not.toBe(rows[0]!.secondAnswer);                                         // the first answers are kept as they were
});

test("a recording heard twice, interrupted: the step, the first answers and the finished listening come back; a week later another recording, its key only after the own answers (spaced-retrieval)", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-07T09:00:00") });
  const l = set.listen, d7 = set.delayed_check.listen, claims = claimsOf(l);
  await openSet(page);
  await toTheEnd(page, /^Почати запис/);
  await choose(page, claims[0]!, true);
  await page.locator(`#tl-${opensOf(l)[0]}`).fill("melkein tunnin");
  await page.reload();
  await openSet(page, set.id, true);
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  await expect(player(page)).toHaveAttribute("data-state", "heard");                                    // a finished listening is not given again
  await expect(page.locator(`#tl-${claims[0]}-yes`)).toBeChecked();
  await expect(page.locator(`#tl-${opensOf(l)[0]}`)).toHaveValue("melkein tunnin");
  await press(page, "Далі: слухати вдруге");
  await page.reload();
  await openSet(page, set.id, true);
  await expect(heading(page, "Друге прослуховування")).toBeVisible();
  await expect(player(page)).toHaveAttribute("data-state", "still");
  await toTheEnd(page, /^Слухати вдруге/);
  for (const i of claims) await choose(page, i, holds(l, i));
  await press(page, "Показати відповіді");
  await page.locator(`#tl-look-${opensOf(l)[0]}-yes`).check();
  await press(page, "Завершити");
  await expect(page.getByTestId("twice-done")).toContainText("Новий запис — через 7 днів (14.12.2026).");
  await press(page, "До списку");
  const row = page.locator(`[data-opens="twice:${set.id}"]`);
  await expect(row).toBeFocused();
  await expect(row).toContainText("новий запис — через 7 днів (14.12.2026) · перечитати");
  await row.click();
  await expect(heading(page, set.title_uk)).toBeFocused();
  await expect(main(page)).toContainText(l.items[0]!.evidence_fi);
  for (const x of d7.items) await expect(main(page)).not.toContainText(x.fi);                           // the second recording stays unseen

  await page.clock.setFixedTime(new Date("2026-12-14T09:00:00"));
  await page.goto("./");
  await expect(main(page)).toContainText(`Новий запис, який звучить двічі: минув тиждень після «${set.title_uk}».`);
  await openSet(page);
  await expect(heading(page, "Перше прослуховування")).toBeFocused();
  await expect(main(page)).toContainText(d7.items[0]!.fi);
  await expect(main(page)).not.toContainText(d7.items[0]!.evidence_fi);
  await toTheEnd(page, /^Почати запис/);
  for (const i of claimsOf(d7)) await choose(page, i, holds(d7, i));
  await press(page, "Далі: слухати вдруге");
  await toTheEnd(page, /^Слухати вдруге/);
  await press(page, "Показати відповіді");
  await expect(main(page)).toContainText(`«${d7.items[0]!.evidence_fi}»`);
  await press(page, "Завершити");                                                                       // nothing was written: nothing to compare
  await expect(page.getByTestId("twice-done")).toContainText("Цей набір завершено.");
  await expect(page.getByTestId("twice-advice")).toContainText("Усі твердження правильні вже з першого разу.");
  await press(page, "До списку");
  await row.click();
  for (const x of [l.items[0]!, d7.items[0]!]) await expect(main(page)).toContainText(x.evidence_fi);
  await expect(page.getByText("Послухати весь уривок")).toHaveCount(2);
});

test("a recording heard twice: when the browser answers late that the first listening has begun, the second one still offers its own start", async ({ page }) => {
  await page.addInitScript(() => { HTMLMediaElement.prototype.play = () => new Promise(r => setTimeout(() => { (window as unknown as { begun: number }).begun = 1; r(); }, 1500)); });
  await openSet(page);
  await toTheEnd(page, /^Почати запис/);
  await press(page, "Далі: слухати вдруге");
  await expect(heading(page, "Друге прослуховування")).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { begun?: number }).begun ?? 0)).toBe(0);      // the answer comes only now
  await page.waitForFunction(() => (window as unknown as { begun?: number }).begun === 1);
  await expect(player(page).getByRole("button", { name: /^Слухати вдруге/ })).toBeVisible();
  await expect(player(page)).toHaveAttribute("data-state", "still");
});

test("a recording heard twice makes its lesson a repeat (LE-01): the questions of the lesson are practice then, and the reason is said", async ({ page }) => {
  const l = set.listen;
  await openSet(page);
  await expect(page.getByTestId("twice-met")).toHaveCount(0);
  await toTheEnd(page, /^Почати запис/);
  for (const i of claimsOf(l)) await choose(page, i, true);
  await press(page, "Далі: слухати вдруге");
  await toTheEnd(page, /^Слухати вдруге/);
  await press(page, "Показати відповіді");
  await press(page, "Завершити");
  await expect(page.getByTestId("twice-done")).toBeVisible();
  await page.goto("./");
  await openTile(page, "nav-listening");
  await openList(page, "novellas");
  const { lessons } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/audio-long/human-novellas-v1.json", import.meta.url), "utf8")) as { lessons: { id: string; title_fi: string }[] };
  const all = page.getByTestId("novellas");
  await expect(all).toBeVisible();                                                                      // the list is there once the progress has loaded
  for (const d of await all.locator("details").all()) await d.evaluate(x => { (x as HTMLDetailsElement).open = true; });
  await all.getByRole("button", { name: lessons.find(x => x.id === l.lesson)!.title_fi }).click();
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await page.locator("audio").evaluate(a => a.dispatchEvent(new Event("playing")));
  await page.getByRole("button", { name: "До питань" }).click();
  await expect(page.getByTestId("ls-met")).toContainText("Цей запис уже був у «Послухати двічі»");
});

test("a recording heard twice: a real playback pauses, goes on from the same place and stops by itself at the end of the passage (Chromium decodes the MP3)", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "real decoding of MP3 is checked where the browser build has the codec");
  const cut = sets.find(s => s.listen.span)!, [from, to] = cut.listen.span!;
  await page.setViewportSize({ width: 320, height: 640 });
  await openSet(page, cut.id);
  const audio = page.locator("audio"), at = () => audio.evaluate(a => (a as HTMLAudioElement).currentTime), paused = () => audio.evaluate(a => (a as HTMLAudioElement).paused);
  await audio.evaluate(a => { (a as HTMLAudioElement).muted = true; });
  await player(page).getByRole("button", { name: /^Почати запис/ }).click();
  await expect.poll(at, { timeout: 15_000 }).toBeGreaterThan(from + 0.5);                               // the passage, not the start of the recording
  await page.locator(".twice-items > li").last().scrollIntoViewIfNeeded();
  await expect(player(page).getByRole("button", { name: /^Пауза/ })).toBeInViewport();                  // the control stays at hand while the questions scroll
  await player(page).getByRole("button", { name: /^Пауза/ }).click();
  expect(await paused()).toBe(true);
  const stopped = await at();
  await player(page).getByRole("button", { name: /^Слухати далі/ }).click();
  await expect.poll(at).toBeGreaterThan(stopped);
  expect(await at()).toBeLessThan(stopped + 3);
  await audio.evaluate((a, t) => { (a as HTMLAudioElement).currentTime = t; }, to - 1.2);
  await expect(player(page)).toHaveAttribute("data-state", "heard", { timeout: 15_000 });
  expect(await paused()).toBe(true);
  expect(await at()).toBeLessThan(to + 0.6);
  await expect(page.getByRole("button", { name: "Далі: слухати вдруге" })).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
