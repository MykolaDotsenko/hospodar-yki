import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, openExam, startRehearsal, test, type Page } from "./fixtures";

/**
 * The conversation of a full set (EXAM-PILLAR-02/04, TZ-EXAM-11): the partner is heard, the learner answers at once and the
 * conversation goes on by itself. The fake recorder gives a few bytes; the partner's lines are ended by the test.
 */
const set = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/exam-patterns/full-sets/set-03.json", import.meta.url), "utf8")) as {
  speaking: { kind: string; title_fi: string; turns?: { prompt_fi: string; line_fi?: string; model_answer_fi: string; answer_seconds?: number }[]; model_answer_fi?: string }[] };
const talk = set.speaking.find(s => s.kind === "dialogue")!, turns = talk.turns!;
/** One telling, two conversations, the situations and an opinion: every turn is a task of its own. */
const ALL = set.speaking.reduce((n, s) => n + (s.turns?.length ?? 1), 0), LAST_TURN = 1 + turns.length;
const secondsOf = (i: number) => turns[i]!.answer_seconds ?? 20;
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => `${v.id}: ${v.nodes[0]?.target}`);
const box = (page: Page) => page.locator(".exam-talk");
const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true }).click();
const mics = (page: Page) => page.evaluate(() => { const w = window as unknown as { mics: number; stopped: number; takes: number }; return [w.mics, w.stopped, w.takes]; });
const onBody = (page: Page) => page.evaluate(() => document.activeElement === document.body);
/** The partner has finished: the own turn begins. */
async function lineEnds(page: Page) {
  await expect(box(page)).toHaveAttribute("data-phase", "line");
  await box(page).locator("audio[data-media-context=exam]").evaluate(a => { (a as HTMLAudioElement).pause(); a.dispatchEvent(new Event("ended")); });
  await expect(box(page)).toHaveAttribute("data-phase", "answer");
}
/** Speaking of «Повний набір 3» alone, at the first turn of its conversation. */
async function atTheTalk(page: Page) {
  await page.goto("./");
  await openExam(page);
  await page.locator('.set-group[data-size="full"] > summary').click();
  await page.getByLabel(/Повний набір 3/).check();
  for (const s of ["Читання", "Аудіювання", "Письмо"]) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
  await startRehearsal(page);
  await expect(page.getByText(`Tehtävä 1 / ${ALL}`)).toBeVisible();
  await press(page, "Seuraava");
  await expect(page.getByRole("heading", { name: talk.title_fi })).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { mics: number; stopped: number; takes: number; refuse?: boolean };
    w.mics = 0; w.stopped = 0; w.takes = 0;
    class FakeRecorder {
      state = "inactive"; mimeType = "audio/webm"; ondataavailable: ((e: { data: Blob }) => void) | null = null; onstop: (() => void) | null = null;
      static isTypeSupported() { return true; }
      start() { this.state = "recording"; }
      stop() { this.state = "inactive"; if (this.onstop) w.takes++; this.ondataavailable?.({ data: new Blob([new Uint8Array(2400).fill(7)], { type: "audio/webm" }) }); setTimeout(() => this.onstop?.(), 0); }
    }
    Object.defineProperty(window, "MediaRecorder", { value: FakeRecorder, configurable: true });
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: async () => {
      if (w.refuse) throw new DOMException("no", "NotAllowedError");
      w.mics++; return { getTracks: () => [{ stop() { w.stopped++; } }] };
    } } });
  });
});

test("a conversation in the simulation: one press starts it, every line is heard and not read, the own answer is recorded at once and the next line follows; the microphone is off at the end; the lines and a possible answer stand only in the results", async ({ page }) => {
  await atTheTalk(page);
  await expect(box(page)).toContainText(`sinulla on ${secondsOf(0)} sekuntia aikaa vastata`);   // each turn has its own time, as in the practice test
  await expect(box(page)).toContainText("virallista vuoden 2027 aikaa ei ole vahvistettu");
  expect(await mics(page)).toEqual([0, 0, 0]);
  expect(await serious(page)).toEqual([]);
  await press(page, "Aloita keskustelu");
  for (const [i, t] of turns.entries()) {
    await expect(page.getByText(`Tehtävä ${i + 2} / ${ALL}`)).toBeVisible();
    await expect(box(page)).toContainText(`Puheenvuoro ${i + 1} / ${turns.length}`);
    await expect(box(page)).toContainText(t.prompt_fi);
    await expect(page.locator("main")).not.toContainText(t.line_fi!);
    await lineEnds(page);
    const full = secondsOf(i);
    await expect(page.getByTestId("talk-left")).toHaveText(new RegExp(`Aikaa 0:(${[full, full - 1, full - 2].map(n => String(n).padStart(2, "0")).join("|")})`));
    await expect(page.getByRole("button", { name: "Seuraava" })).toBeDisabled();                 // nothing else while the microphone is on
    expect(await onBody(page)).toBe(false);
    if (i === 1) expect(await serious(page)).toEqual([]);
    await press(page, "Valmis");
  }
  await expect(box(page)).toHaveAttribute("data-phase", "over");
  await expect(page.getByTestId("talk-status")).toBeFocused();
  expect(await mics(page)).toEqual([1, 1, turns.length]);                                         // one microphone for the whole conversation, and it is off
  await box(page).getByText("Kuuntele vastauksesi").click();
  await expect(box(page).locator("audio[aria-label^=Vastauksesi]")).toHaveCount(turns.length);
  for (let n = LAST_TURN + 1; n <= ALL; n++) { await press(page, "Seuraava"); await expect(page.getByText(`Tehtävä ${n} / ${ALL}`)).toBeVisible(); }
  await press(page, "Lopeta koe"); await press(page, "Lopeta koe");
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeFocused();
  const speaking = page.locator(".answer-group[data-skill=speaking]");
  if (!(await speaking.evaluate(d => (d as HTMLDetailsElement).open))) await speaking.locator("summary").first().click();
  await expect(speaking).toContainText(turns[0]!.line_fi!);
  const model = speaking.getByTestId("exam-model").filter({ hasText: turns[0]!.model_answer_fi });
  await expect(model.getByText(turns[0]!.model_answer_fi)).toBeHidden();                          // only when asked for
  await model.locator("summary").click();
  await expect(model).toContainText("Твоя відповідь може бути іншою й теж доброю");
  expect(await serious(page)).toEqual([]);
});

test.describe("a line that does not load", () => {
  // The service worker would fetch the file itself, out of reach of page.route.
  test.use({ serviceWorkers: "block" });

  test("a conversation in the simulation can be stopped and goes on from the same line; a line that cannot play is given as text and the turn is not lost; an answer may be typed instead", async ({ page }) => {
    await page.route(/full03-s-.*-t2.*\.ogg/, r => r.abort());
    await atTheTalk(page);
    await press(page, "Aloita keskustelu");
    await expect(box(page)).toHaveAttribute("data-phase", "line");
    await press(page, "Keskeytä keskustelu");
    await expect(box(page)).toHaveAttribute("data-phase", "idle");
    await expect(page.getByTestId("talk-status")).toBeFocused();
    expect(await mics(page)).toEqual([1, 1, 0]);
    await expect(page.getByTestId("talk-status")).toContainText("Її можна продовжити з цієї репліки.");
    await expect(page.getByTestId("talk-line")).toHaveCount(0);                                  // stopped, not broken: its words stay unseen
    await press(page, "Aloita keskustelu");
    await lineEnds(page);
    await press(page, "Valmis");
    // the second line does not load: its words stand on the screen, then the recording starts by itself
    await expect(box(page)).toHaveAttribute("data-phase", "read");
    await expect(page.getByTestId("talk-line")).toHaveText(`”${turns[1]!.line_fi}”`);
    await expect(page.getByTestId("talk-left")).toBeVisible();
    await expect(box(page)).toHaveAttribute("data-phase", "answer", { timeout: 15_000 });
    await press(page, "Valmis");
    await expect(page.getByText(`Tehtävä 4 / ${ALL}`)).toBeVisible();
    await expect(page.getByTestId("talk-line")).toHaveCount(0);
    await press(page, "Keskeytä keskustelu");
    await page.getByText("Kirjoita vastaus, jos et voi nauhoittaa").click();
    await page.getByLabel("Vastauksesi").fill("Hei! Haluaisin aloittaa kurssin.");
    await press(page, "Edellinen");                                                                 // own settings: this attempt allows the way back
    await expect(box(page)).toContainText("Vastaus on nauhoitettu.");
    await press(page, "Seuraava");
    await expect(page.getByLabel("Vastauksesi")).toHaveValue("Hei! Haluaisin aloittaa kurssin.");
    await expect(page.getByRole("button", { name: "Jatka keskustelua", exact: true })).toBeVisible();
  });
});

test("a conversation in the simulation keeps the answers only with consent, and deletes them all at once; without a microphone the line can still be heard and answered in writing", async ({ page }) => {
  await atTheTalk(page);
  await box(page).getByRole("checkbox").check();
  await press(page, "Aloita keskustelu");
  for (const _ of turns) { await lineEnds(page); await press(page, "Valmis"); }
  await expect(box(page)).toHaveAttribute("data-phase", "over");
  await page.reload();
  await page.getByTestId("section-exam").click();
  await expect(page.getByText(`Tehtävä ${LAST_TURN} / ${ALL}`)).toBeVisible();                                   // committed turn by turn: nothing is lost
  await expect(box(page)).toContainText("Vastaus on nauhoitettu.");
  await press(page, "Poista nauhoitteet");
  await press(page, "Kyllä, poista nauhoitteet");
  await expect(page.getByText("Записи цієї розмови видалено з пристрою.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Poista nauhoitteet" })).toHaveCount(0);
  await page.evaluate(() => { (window as unknown as { refuse: boolean }).refuse = true; });
  await press(page, "Jatka keskustelua");
  await expect(page.getByText("Немає дозволу на мікрофон. Послухай репліку й напиши відповідь нижче.")).toBeVisible();
  await press(page, "Kuuntele vain puheenvuoro");
  await expect(box(page)).toHaveAttribute("data-phase", "line");
  await box(page).locator("audio[data-media-context=exam]").evaluate(a => { (a as HTMLAudioElement).pause(); a.dispatchEvent(new Event("ended")); });
  await expect(box(page)).toHaveAttribute("data-phase", "idle");
  expect((await mics(page))[2]).toBe(0);                                                          // heard, not recorded
});

test("a conversation in the simulation at 320 px: the controls stay in view while it runs and nothing scrolls sideways", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await atTheTalk(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await press(page, "Aloita keskustelu");
  await lineEnds(page);
  await expect(page.getByRole("button", { name: "Valmis", exact: true })).toBeInViewport();
  await press(page, "Valmis");
  await lineEnds(page);
  await expect(page.getByRole("button", { name: "Valmis", exact: true })).toBeInViewport();        // the next turn does not throw the page about
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
