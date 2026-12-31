import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "./fixtures";

/**
 * The simulation that runs like the test day (EXAM-PILLAR-01/03/04, EXAM-02, YKI-FID-02): every part is started by the learner;
 * reading, writing and listening by pages with a clock, each recording started by the learner and heard twice; speaking by
 * itself. The browser clock is moved by the test, a recording is ended by the test, the microphone is a fake one.
 */
type Q = { type: string; prompt_fi?: string; statement_fi?: string; options_fi?: string[]; correct_index?: number; answer?: boolean };
const set = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/exam-patterns/full-sets/set-01.json", import.meta.url), "utf8")) as {
  reading: { questions: Q[] }[]; listening: { questions: Q[]; transcript_fi?: string }[]; speaking: { kind: string; prompt_fi: string; alternative?: { prompt_fi: string }; turns?: { prompt_fi: string; line_fi?: string; path?: string }[] }[] };
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => `${v.id}: ${v.nodes[0]?.target}`);
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const part = (page: Page, name: string) => expect(page.locator(".exam-run").getByRole("heading", { level: 1, name })).toBeVisible();
const start = (page: Page) => press(page, "Aloita osa");
const listening = (page: Page) => page.getByTestId("listening-run"), talk = (page: Page) => page.locator(".exam-talk");
const recording = (page: Page) => page.locator(".exam-run audio[data-media-context=exam]");
const ends = (page: Page) => recording(page).evaluate(a => { (a as HTMLAudioElement).pause(); a.dispatchEvent(new Event("ended")); });
/** Moves the browser's clock until the page is in the state asked for; every step must come by itself. */
async function until(page: Page, reached: () => Promise<boolean>, step = 3000) {
  for (let i = 0; i < 80 && !(await reached()); i++) { await page.clock.runFor(step); await page.waitForTimeout(30); }
  expect(await reached()).toBe(true);
}
const saying = async (page: Page) => (await listening(page).getAttribute("data-saying")) !== null;   // the voice is announcing the step; the step itself has not begun
const now = (page: Page, v: string) => async () => (await listening(page).getAttribute("data-now")) === v && !(await saying(page));
const phase = (page: Page, v: string) => async () => (await talk(page).getAttribute("data-phase")) === v;
const answer = async (page: Page, q: Q, n: number) =>                                          // by its text: the options stand in another order on the sheet
  page.getByRole("group", { name: `${n}. ${q.prompt_fi ?? q.statement_fi}`, exact: true }).getByLabel(q.type === "true_false" ? (q.answer ? "Oikein" : "Väärin") : q.options_fi![q.correct_index!]!, { exact: true }).check();
/** One recording from the learner's press to its last answer pause: the whole of it, then its parts (or the whole once more). */
async function hear(page: Page) {
  const state = () => listening(page).getAttribute("data-now"), said: string[] = [];
  await press(page, "Käynnistä äänite");
  for (let i = 0; i < 8; i++) {
    await until(page, async () => ["play", "done"].includes((await state())!) && !(await saying(page)));
    if (await state() === "done") break;
    said.push((await page.getByTestId("run-now").innerText()).trim());
    const step = (await listening(page).getAttribute("data-step"))!;
    await sounds(page); await ends(page);
    await expect(listening(page)).not.toHaveAttribute("data-step", step);                        // a slow device draws the next step a moment later: the old «play» is not the next one
  }
  await expect(listening(page)).toHaveAttribute("data-now", "done");
  return said;
}
/** The recording has really begun: only then a play is counted. */
const sounds = (page: Page) => expect.poll(() => recording(page).evaluate(a => (a as HTMLAudioElement).currentTime > 0 || (a as HTMLAudioElement).played.length > 0)).toBe(true);
/** A slow device: every tick of a counter comes twice before the screen is drawn again. A counter that was stopped does not tick. */
const tickTwice = (page: Page) => page.addInitScript(() => {
  const set = window.setInterval.bind(window), clear = window.clearInterval.bind(window), off = new Set<unknown>();
  window.clearInterval = ((id?: number) => { off.add(id); clear(id); }) as typeof window.clearInterval;
  window.setInterval = ((f: () => void, ms?: number) => { const id = set(() => { f(); if (!off.has(id)) f(); }, ms); return id; }) as unknown as typeof window.setInterval;
});
async function open(page: Page, only?: string) {
  await page.goto("./");
  if (only) {
    await page.getByTestId("nav-yki").click();
    await page.getByTestId(`yki-${only}`).click();
    await page.getByTestId("yki-rehearse").click();
  } else await page.getByTestId("door-exam").click();
  await press(page, "Почати повну симуляцію");
  await expect(page.getByRole("heading", { name: "Ohjeet", level: 1 })).toBeVisible();
  await press(page, "Aloita");
  await expect(page.getByTestId("run-intro")).toBeVisible();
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
  await page.clock.install();
});

test("a full simulation like the test day, from the first text to the results: 33 questions on eight texts in an hour, three texts to write in an hour with their least words and a word counter, 35 questions on eight recordings in 45 minutes — each started by the learner, heard whole and then in parts — the speaking part with the name at its start and end, two conversations, situations that are also heard and an opinion on one of two topics; the time can be hidden, a closed part stays closed, no key before the end, two points of 61 for two right answers", async ({ page }) => {
  await page.addInitScript(() => {                                                                 // the voice says its sentences in no time here; what it says and what waits for it: exam-run-voice.spec.ts
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      if (this.dataset.examVoice === undefined) return play.call(this);
      if (!this.muted) queueMicrotask(() => this.dispatchEvent(new Event("ended")));
      return Promise.resolve();
    };
  });
  test.setTimeout(360_000);                                                                        // two hours and a half of steps, twice as many since the voice announces them
  const reading = set.reading.flatMap(u => u.questions), heard = set.listening.flatMap(u => u.questions);
  expect([set.reading.length, reading.length, heard.length]).toEqual([8, 33, 35]);
  await open(page);
  await part(page, "Tekstin ymmärtäminen");
  await expect(page.getByTestId("run-intro")).toContainText("33 tehtävää · 60 minuuttia");
  await expect(page.locator(".exam-passage")).toHaveCount(0);                                     // nothing to read before the clock runs
  await expect(page.getByTestId("part-time")).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
  await start(page);
  await expect(page.getByTestId("part-time")).toHaveText(/60:00|59:5\d/);
  await press(page, "Piilota aika");                                                              // as in the official practice test: the time left can be put away
  await expect(page.getByTestId("part-time")).toHaveCount(0);
  await expect(page.getByTestId("part-time-switch")).toBeFocused();
  await press(page, "Näytä aika");
  await expect(page.getByTestId("part-time")).toBeVisible();
  await expect(page.locator(".run-questions > *")).toHaveCount(set.reading[0]!.questions.length);  // the text with all its questions
  await answer(page, reading[0]!, 1);
  await expect(page.locator(".run-pages button").first()).toContainText(`1 / ${set.reading[0]!.questions.length}`);
  expect(await serious(page)).toEqual([]);
  for (let n = 2; n <= 8; n++) { await press(page, "Seuraava"); await expect(page.locator(".run-pages [aria-current=page]")).toContainText(`Teksti ${n}`); }
  await page.locator(".run-pages button").first().click();                                        // back inside the part
  await expect(page.locator(".choices-set input:checked")).toHaveCount(1);
  await page.locator(".run-pages button").last().click();
  await press(page, "Lopeta osa");
  const end = page.getByTestId("run-end");
  await expect(end).toBeFocused();
  await expect(end).toContainText("Teksti 1: 1 tehtävä ");                                        // the first notice has two statements, one is answered
  await end.getByRole("button", { name: "Siirry: teksti 1" }).click();
  await expect(page.locator(".run-pages [aria-current=page]")).toContainText("Teksti 1");
  await page.locator(".run-pages button").last().click();
  await press(page, "Lopeta osa");
  await end.getByRole("button", { name: "Lopeta osa" }).click();

  await part(page, "Kirjoittaminen");
  await expect(page.getByTestId("run-intro")).toContainText("Osa Tekstin ymmärtäminen on päättynyt. Siihen ei voi enää palata. Voit pitää nyt tauon.");
  await expect(page.getByTestId("run-intro")).toContainText("3 tehtävää · 60 minuuttia");
  await start(page);
  await expect(page.getByTestId("part-time")).toHaveText(/60:00|59:5\d/);
  await expect(page.getByTestId("least-words")).toHaveText("Kirjoita vähintään 40 sanaa.");
  for (let n = 1; n <= 3; n++) { await page.getByRole("textbox").fill("Hei! Kiitos viestistä. Tulen mielelläni."); if (n < 3) await press(page, "Seuraava"); await expect(page.locator(".run-pages [aria-current=page]")).toContainText(`Tehtävä ${Math.min(n + 1, 3)}`); }
  await expect(page.getByTestId("exam-counter")).toHaveText("Sanoja: 5");
  await expect(page.getByTestId("least-words")).toHaveText("Kirjoita vähintään 70 sanaa.");       // the third text is the opinion
  await press(page, "Lopeta osa");
  await expect(end).toContainText("Olet vastannut kaikkiin tehtäviin.");
  await end.getByRole("button", { name: "Lopeta osa" }).click();

  await part(page, "Puheen ymmärtäminen");
  await expect(page.getByTestId("run-intro")).toContainText("35 tehtävää · 45 minuuttia");
  await start(page);
  await expect(page.getByTestId("part-time")).toHaveText(/45:00|44:5\d/);
  let first = 1, inParts = 0;
  for (const [i, unit] of set.listening.entries()) {
    await expect(page.locator(".run-pages [aria-current=page]")).toContainText(`Äänite ${i + 1}`);
    await expect(listening(page)).toHaveAttribute("data-now", "new");                              // nothing sounds before the learner's own press
    expect(await recording(page).evaluate(a => (a as HTMLAudioElement).paused)).toBe(true);
    await expect(page.locator(".run-questions > *")).toHaveCount(unit.questions.length);           // the questions can be read before it sounds
    await expect(page.locator(".exam-passage")).toHaveCount(0);
    if (i === 0) { const k = unit.questions.findIndex(q => q.type !== "open"); await answer(page, unit.questions[k]!, first + k); expect(await serious(page)).toEqual([]); }
    const said = await hear(page);
    expect(said[0]).toBe("Äänite soi. 1. kuuntelu.");
    expect(said.slice(1).every(t => t.startsWith("Äänite soi. 2. kuuntelu"))).toBe(true);
    const parts = await page.getByTestId("hearing-plan").locator("li").count() - 1;
    if (said.length > 2) { inParts++; expect(said).toHaveLength(1 + parts); expect(said.at(-1)).toBe(`Äänite soi. 2. kuuntelu, osa ${parts} / ${parts}.`); }
    else expect(said).toHaveLength(2);                                                             // a recording that cannot be cut honestly: twice whole
    await expect(page.getByRole("button", { name: /Käynnistä äänite|Jatka äänitettä|Pysäytä äänite/ })).toHaveCount(0);   // heard: it cannot be started again
    first += unit.questions.length;
    if (i < set.listening.length - 1) await press(page, "Seuraava");
  }
  expect(inParts).toBeGreaterThanOrEqual(6);
  await page.locator(".run-pages button").first().click();                                         // back to the first recording: its answer stays, the recording stays used
  await expect(page.locator(".choices-set input:checked")).toHaveCount(1);
  await expect(page.getByTestId("run-now")).toContainText("Äänite on kuunneltu.");
  await expect(page.getByRole("button", { name: "Käynnistä äänite" })).toHaveCount(0);
  await page.locator(".run-pages button").last().click();
  await press(page, "Lopeta osa");
  await expect(end).toContainText("Vastaamatta:");
  await end.getByRole("button", { name: "Lopeta osa" }).click();

  await part(page, "Puhuminen");
  await expect(page.getByText(/ключ:|Можлива відповідь|Правильно/)).toHaveCount(0);
  await start(page);
  // as in the practice test, the part begins and ends with the name: ten seconds, nothing recorded, the task not yet shown
  await expect(talk(page)).toHaveAttribute("data-phase", "name");
  await expect(page.getByTestId("talk-status")).toHaveText("Sano sukunimesi ja etunimesi. Nimeä ei nauhoiteta.");
  await expect(talk(page).locator(".exam-prompt")).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { takes: number }).takes)).toBe(0);
  const turns = set.speaking.flatMap(u => u.turns?.length ? u.turns.map((t, i) => ({ ...t, of: u.kind, first: i === 0 }))
    : [{ prompt_fi: u.alternative ? "Valitse toinen aiheista (A tai B)" : u.prompt_fi, line_fi: undefined, path: undefined, of: u.kind, first: true }]);
  expect(turns.map(t => t.of).filter((k, i, a) => a.indexOf(k) === i)).toEqual(["narrative", "dialogue", "situations", "opinion"]);
  expect(turns).toHaveLength(19);                                                                 // a telling, two conversations of six turns, five situations, an opinion
  expect(set.speaking.at(-1)!.alternative).toBeTruthy();
  let pages = 0;
  for (const [i, t] of turns.entries()) {
    const said = talk(page).locator(".exam-prompt");
    if (t.first) {                                                                                // a new page: opened by the learner at the signal, or by itself once its reading time is over
      await until(page, phase(page, "turn"), 2000);
      await expect(page.getByTestId("talk-status")).toHaveText("Siirry seuraavalle sivulle.");
      await expect(said).toHaveCount(0);
      if (pages++ % 2 === 0) { await press(page, "Seuraava sivu"); await expect(page.getByTestId("talk-status")).toBeFocused(); }
      else {
        await until(page, phase(page, t.of === "opinion" ? "look" : "prep"), 1000);
        await expect(said).toHaveCount(0); await expect(page.getByTestId("talk-left")).toBeVisible();   // the time runs behind the closed page
        await until(page, async () => (await said.count()) > 0, 1000);
      }
      await expect(page.getByRole("button", { name: "Seuraava sivu" })).toHaveCount(0);
    }
    await expect(said).toContainText(t.prompt_fi.split("\n")[0]!);
    if (t.of === "opinion") await expect(said).toContainText(`B. ${set.speaking.at(-1)!.alternative!.prompt_fi.split("\n")[0]!}`);   // two topics, one to choose
    if (t.line_fi) {
      if (t.first && pages % 2 === 1) { await until(page, phase(page, "prep"), 1000); await expect(page.getByTestId("talk-status")).toHaveText("Lue tilanne. Keskustelu alkaa kohta."); }
      await until(page, phase(page, "line")); await expect(page.locator("main")).not.toContainText(t.line_fi); await ends(page);
    } else if (t.path) {                                                                          // a situation: read on the screen, then heard, then answered
      if (!t.first || pages % 2 === 1) {
        await until(page, phase(page, "prep"), 1000);                                             // the voice first says what comes
        await expect(page.getByTestId("talk-status")).toHaveText("Lue tilanne. Kuulet sen kohta.");
      }
      await until(page, phase(page, "line")); await expect(said).toBeVisible(); await ends(page);
    } else {
      if (pages % 2 === 1) { await until(page, phase(page, "look"), 1000); await expect(page.getByTestId("talk-status")).toHaveText("Lue ensin tehtävä. Valmisteluaika alkaa kohta."); }
      await until(page, phase(page, "prep"), 1000);
      await expect(page.getByTestId("talk-status")).toHaveText("Valmistaudu. Nauhoitus alkaa merkkiäänestä.");
      await until(page, phase(page, "answer"));
    }
    await until(page, phase(page, "answer"), 1000);
    await expect(page.getByRole("button", { name: /Valmis|Seuraava/ })).toHaveCount(0);            // an answer ends at its signal, not earlier
    if (turns[i + 1] && !turns[i + 1]!.first) await until(page, async () => (await said.innerText()).startsWith(turns[i + 1]!.prompt_fi.split("\n")[0]!) && !(await phase(page, "answer")()));
  }
  expect(pages).toBe(5);                                                                          // a telling, two conversations, the situations, the opinion
  await until(page, phase(page, "turn"), 2000); await press(page, "Seuraava sivu");
  await until(page, phase(page, "name"), 1000);
  await expect(page.getByTestId("talk-status")).toHaveText("Sano vielä etunimesi ja sukunimesi. Nimeä ei nauhoiteta.");
  expect(await page.evaluate(() => { const w = window as unknown as { mics: number; stopped: number; takes: number }; return [w.mics, w.stopped, w.takes]; })).toEqual([1, 1, 19]);   // one microphone, off before the name
  await until(page, phase(page, "over"), 1000);
  expect(await page.evaluate(() => (window as unknown as { takes: number }).takes)).toBe(19);
  await press(page, "Näytä tulokset");
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeFocused();
  for (const k of ["reading", "listening"]) await expect(page.getByTestId("exam-points").locator(`[data-skill=${k}]`).getByTestId("exam-points-n")).toHaveText(/^1 з \d+$/);
  expect(await page.locator("main").innerText()).not.toMatch(/твій рівень|\d\s*%|прогноз складання|складеш|taso [A-C1-6]/i);
  expect(await serious(page)).toEqual([]);
});

test("the frame of an attempt as in the practice test: «Asetukset» inside the attempt sets the text size and the colours, the choice stays after a reload and leaves with the attempt; a choice can be cleared; the loudness of a recording is the learner's own", async ({ page }) => {
  const root = () => page.evaluate(() => { const d = document.documentElement; return [d.dataset.attemptText ?? "", d.dataset.theme ?? "", d.dataset.contrast ?? "", Math.round(parseFloat(getComputedStyle(d).fontSize))]; });
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page);
  expect(await root()).toEqual(["", "", "", 16]);
  await press(page, "Asetukset");
  const options = page.getByTestId("attempt-options");
  await expect(options).toBeFocused();
  await options.getByLabel("Tekstin koko").selectOption({ label: "Erittäin suuri" });
  await options.getByLabel("Värit").selectOption({ label: "Tumma, suuri kontrasti" });
  expect(await root()).toEqual(["xlarge", "dark", "high", 22]);
  expect(await page.evaluate(() => [localStorage.getItem("hospodar-yki:web:theme"), localStorage.getItem("hospodar-yki:web:contrast")])).toEqual([null, null]);   // the app's own look is not rewritten
  await press(page, "Asetukset");
  await expect(options).toHaveCount(0);
  await start(page);
  expect(await overflow(page)).toBeLessThanOrEqual(0);                                            // the largest text on a phone: nothing runs off the side
  expect(await serious(page)).toEqual([]);

  await answer(page, set.reading[0]!.questions[0]!, 1);
  await expect(page.locator(".choices-set input:checked")).toHaveCount(1);
  await press(page, "Tyhjennä valinta");                                                          // as the practice test's «clear my choice»
  await expect(page.locator(".choices-set input:checked")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Tyhjennä valinta" })).toHaveCount(0);
  await expect(page.locator(".choices-set").first()).toBeFocused();                               // the button is gone: a keyboard goes on from its question
  await expect(page.locator(".run-pages button").first()).toContainText(`0 / ${set.reading[0]!.questions.length}`);

  await page.reload();
  expect(await root()).toEqual(["", "", "", 16]);                                                 // outside the attempt the app looks as the learner set it
  await page.getByTestId("section-exam").click();
  await expect(page.getByText("Jatkat keskeytynyttä harjoitusta.")).toBeVisible();
  expect(await root()).toEqual(["xlarge", "dark", "high", 22]);                                   // the attempt comes back as it looked
  await expect(page.locator(".choices-set input:checked")).toHaveCount(0);                        // the cleared answer was saved as no answer
  await press(page, "Keskeytä ja jatka myöhemmin");
  await expect(page.locator(".exam-run")).toHaveCount(0);
  expect(await root()).toEqual(["", "", "", 16]);
});

test("listening in a run: the loudness is set by the learner and stays for the next recording", async ({ page }) => {
  await open(page, "listening");
  await start(page);
  const loud = page.getByTestId("run-volume");
  await expect(page.getByLabel("Äänenvoimakkuus")).toHaveValue("100");
  await loud.fill("40");
  await expect.poll(() => recording(page).evaluate(a => (a as HTMLAudioElement).volume)).toBeCloseTo(0.4, 5);
  await hear(page);
  await press(page, "Seuraava");
  await expect(page.locator(".run-pages [aria-current=page]")).toContainText("Äänite 2");
  await expect(page.getByTestId("run-volume")).toHaveValue("40");
  await expect.poll(() => recording(page).evaluate(a => (a as HTMLAudioElement).volume)).toBeCloseTo(0.4, 5);
  await expect(page.getByRole("button", { name: /Kelaa|Alusta/ })).toHaveCount(0);                 // loudness and a pause, never a way to move inside the recording
});

test("listening in a run where the device keeps the loudness to itself (iPhone): no slider that would do nothing", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(HTMLMediaElement.prototype, "volume", { configurable: true, get: () => 1, set: () => undefined }));
  await open(page, "listening");
  await start(page);
  await expect(page.getByRole("button", { name: "Käynnistä äänite" })).toBeVisible();
  await expect(page.getByTestId("run-volume")).toHaveCount(0);
});

test("speaking in a run on a slow device: a time that has run out ends once, so one answer is one recording", async ({ page }) => {
  await tickTwice(page);
  await page.addInitScript(() => {
    const w = window as unknown as { begun: number; MediaRecorder: { prototype: { start: () => void } } }, real = w.MediaRecorder.prototype.start;
    w.begun = 0; w.MediaRecorder.prototype.start = function (this: unknown) { w.begun++; real.call(this); };
  });
  await open(page, "speaking");
  await start(page);
  await until(page, phase(page, "prep"), 1000);
  await until(page, phase(page, "answer"));
  await until(page, phase(page, "turn"), 2000);
  await press(page, "Seuraava sivu");
  await expect(page.getByTestId("run-task")).toContainText("Tehtävä 2");
  expect(await page.evaluate(() => { const w = window as unknown as { begun: number; takes: number }; return [w.begun, w.takes]; })).toEqual([1, 1]);
});

test("speaking in a run found again after its last answer: the saved answer is not recorded again, only the name is left", async ({ page }) => {
  test.setTimeout(150_000);
  await open(page, "speaking");
  await page.locator(".exam-talk input[type=checkbox]").check();                                   // the answers stay on the device
  await start(page);
  let answers = 0, before = "";
  for (let i = 0; i < 1000; i++) {                                                                  // more steps on a slow device: it also stands on «saving»
    const p = (await talk(page).getAttribute("data-phase"))!;
    if (p === "answer" && before !== "answer") answers++;
    if (p === "name" && answers > 0) break;
    before = p;
    if (p === "line") { await ends(page); await expect(talk(page)).not.toHaveAttribute("data-phase", "line"); } else await page.clock.runFor(2500);   // drawn a moment later on a slow device
    await page.waitForTimeout(15);
  }
  expect(answers).toBe(19);
  await expect(page.getByTestId("talk-status")).toContainText("Sano vielä etunimesi ja sukunimesi.");
  await tickTwice(page);
  await page.reload();
  await page.getByTestId("section-exam").click();
  await expect(talk(page)).toHaveAttribute("data-phase", "idle");
  await press(page, "Jatka osaa");
  await until(page, phase(page, "name"), 1000);                                                    // the voice says so first: on a slow device it is cut only after five and a half seconds
  await expect(page.getByTestId("talk-status")).toContainText("Sano vielä etunimesi ja sukunimesi.");
  await until(page, phase(page, "over"), 1000);                                                    // the time for the name ends once, also on a slow device
  expect(await page.evaluate(() => { const w = window as unknown as { mics: number; takes: number }; return [w.mics, w.takes]; })).toEqual([0, 0]);   // no microphone and no second take
  await expect(page.getByRole("button", { name: "Näytä tulokset" })).toBeVisible();
});

test("listening in a run: the learner starts a recording and can stop it; leaving the page stops it and keeps its place; after a reload a hearing once begun is used; typing goes on while the recording starts; nothing takes the focus away", async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, "listening");
  await expect(page.getByText("Osa 1 / 1")).toBeVisible();
  await start(page);
  await expect(page.getByTestId("run-now")).toContainText("Äänitettä ei ole vielä käynnistetty.");
  await page.clock.runFor(60_000);
  await expect(listening(page)).toHaveAttribute("data-now", "new");                                // only the part's clock runs
  await press(page, "Käynnistä äänite");
  await expect(page.getByTestId("run-now")).toBeFocused();
  const text = page.getByRole("textbox").first();                                                  // the first recording has an open question
  await text.click(); await text.pressSequentially("Lasit voi ");
  await until(page, now(page, "play")); await sounds(page);
  await expect(text).toBeFocused();
  await text.pressSequentially("hakea");
  await expect(text).toHaveValue("Lasit voi hakea");
  await recording(page).evaluate(a => a.dispatchEvent(new Event("error")));                          // the sound breaks off in the middle
  await expect(listening(page)).toHaveAttribute("data-now", "problem");
  await press(page, "Yritä uudelleen");
  await until(page, now(page, "play")); await sounds(page);
  await expect(page.getByTestId("run-now")).toContainText("1. kuuntelu");                             // the same hearing again, not the second one
  await press(page, "Pysäytä äänite");
  await expect(page.getByTestId("run-now")).toContainText("Äänite on pysäytetty.");
  await expect(page.getByTestId("run-now")).toBeFocused();
  expect(await recording(page).evaluate(a => (a as HTMLAudioElement).paused)).toBe(true);
  await page.clock.runFor(120_000);
  await expect(listening(page)).toHaveAttribute("data-now", "stopped");                             // nothing runs while it is stopped
  await press(page, "Seuraava");                                                                   // free movement between the recordings
  await expect(page.locator(".run-pages [aria-current=page]")).toContainText("Äänite 2");
  await expect(listening(page)).toHaveAttribute("data-now", "new");
  await press(page, "Edellinen");
  await expect(listening(page)).toHaveAttribute("data-now", "stopped");                             // its place is kept
  await expect(page.getByRole("button", { name: "Käynnistä äänite" })).toHaveCount(0);
  await press(page, "Jatka äänitettä");
  await expect(listening(page)).toHaveAttribute("data-now", "play");
  await expect(page.getByTestId("run-now")).toContainText("1. kuuntelu");
  await press(page, "Pysäytä äänite");
  await press(page, "Keskeytä ja jatka myöhemmin");
  await page.reload();
  await page.getByTestId("section-exam").click();
  await expect(page.getByText("Jatkat keskeytynyttä harjoitusta.")).toBeVisible();
  await expect(page.getByRole("textbox").first()).toHaveValue("Lasit voi hakea");
  await expect(listening(page)).toHaveAttribute("data-now", "stopped");
  await press(page, "Jatka äänitettä");
  await until(page, now(page, "play"));
  await expect(page.getByTestId("run-now")).toContainText("2. kuuntelu");                             // the first hearing is not given again
});

test("listening in a run: a page left while its recording sounds stops it at once and goes on from the same place, never from the beginning again", async ({ page }) => {
  await open(page, "listening");
  await start(page);
  await press(page, "Käynnistä äänite");
  await until(page, now(page, "play")); await sounds(page);
  const place = () => recording(page).evaluate(a => (a as HTMLAudioElement).currentTime);
  await recording(page).evaluate(a => { (a as HTMLAudioElement).currentTime = 9; });
  await expect.poll(place).toBeGreaterThanOrEqual(9);
  await press(page, "Seuraava");
  await expect(listening(page)).toHaveAttribute("data-now", "new");
  await press(page, "Edellinen");
  await expect(listening(page)).toHaveAttribute("data-now", "stopped");
  await press(page, "Jatka äänitettä");
  await until(page, now(page, "play")); await sounds(page);
  expect(await place()).toBeGreaterThanOrEqual(8.5);
  await expect(page.getByTestId("run-now")).toContainText("1. kuuntelu");
});

test("listening in a run: when its 45 minutes are over the part closes by itself, also in the middle of a recording, and the answers stay", async ({ page }) => {
  await open(page, "listening");
  await start(page);
  await press(page, "Käynnistä äänite");
  await page.getByRole("textbox").first().fill("Lasit voi hakea");
  await page.clock.fastForward("44:00");
  await expect(page.getByTestId("part-time")).toHaveText(/0:\d\d|1:00/);
  await page.clock.fastForward("01:10");
  await expect(page.locator("main")).toContainText("päätty");
  await expect(page.getByRole("button", { name: /Käynnistä äänite|Jatka äänitettä|Seuraava/ })).toHaveCount(0);
  expect(await page.locator("audio").evaluateAll(all => all.every(a => (a as HTMLAudioElement).paused))).toBe(true);
  await press(page, "Lopeta ja näytä tulokset");
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeFocused();
  await expect(page.locator(".answer-group[data-skill=listening]")).toContainText("Lasit voi hakea");
});

test("reading in a run: when the hour is over the part closes by itself, the answers stay and the next part waits for its own start", async ({ page }) => {
  await open(page);
  await start(page);
  await answer(page, set.reading[0]!.questions[0]!, 1);
  await page.clock.fastForward("59:00");
  await expect(page.getByTestId("part-time")).toHaveText(/0:\d\d|1:00/);
  await page.clock.fastForward("01:10");
  await part(page, "Kirjoittaminen");
  await expect(page.getByTestId("run-intro")).toContainText("Osa Tekstin ymmärtäminen on päättynyt, koska aika loppui.");
  await expect(page.locator(".exam-run h1")).toBeFocused();
  await page.clock.fastForward("20:00");                                                          // a break takes nothing from the next part
  await start(page);
  await expect(page.getByTestId("part-time")).toHaveText(/60:00|59:5\d/);
});

test("writing alone in a run: when its hour is over nothing more can be written, the text stays and the results open", async ({ page }) => {
  await open(page, "writing");
  await start(page);
  await page.getByRole("textbox").fill("Hei! Tulen lauantaina.");
  await page.clock.fastForward("59:00");
  await expect(page.getByRole("textbox")).toBeEnabled();                                          // the 55 minutes of the paper test are not the limit any more
  await page.clock.fastForward("01:10");
  await expect(page.locator("main")).toContainText("päätty");
  await expect(page.getByRole("button", { name: "Seuraava" })).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
  await press(page, "Lopeta ja näytä tulokset");
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeFocused();
  await expect(page.locator(".answer-group[data-skill=writing]")).toContainText("Hei! Tulen lauantaina.");
});

test("speaking in a run without a microphone: the part says so in Ukrainian and goes on in writing, every task one page, to the results", async ({ page }) => {
  await open(page, "speaking");
  await page.evaluate(() => { (window as unknown as { refuse: boolean }).refuse = true; });
  await start(page);
  await expect(page.getByTestId("talk-status")).toContainText("Немає дозволу на мікрофон.");
  for (let i = 1; i <= 19; i++) {
    await page.getByRole("textbox").fill(`Vastaus ${i}`);
    await press(page, i < 19 ? "Seuraava tehtävä" : "Lopeta osa");
    if (i < 19) await expect(page.getByRole("textbox")).toHaveValue("");
  }
  await press(page, "Näytä tulokset");
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeFocused();
  await expect(page.locator(".answer-group[data-skill=speaking]")).toContainText("Vastaus 19");
});

test.describe("a recording that does not load", () => {
  test.use({ serviceWorkers: "block" });                                                          // the service worker would fetch the file itself, out of reach of page.route
  test("listening in a run: a recording that cannot play says so in Ukrainian and takes no hearing; the learner tries again or goes on without it", async ({ page }) => {
    await page.route(/\.(mp3|ogg|opus|m4a|wav)(\?|$)/, r => r.abort());
    await open(page, "listening");
    await start(page);
    await press(page, "Käynnistä äänite");
    await until(page, now(page, "problem"));
    await expect(page.getByTestId("run-now")).toContainText("Прослуховування не витрачено.");
    await page.clock.runFor(180_000);
    await expect(listening(page)).toHaveAttribute("data-now", "problem");
    expect(await serious(page)).toEqual([]);
    await press(page, "Yritä uudelleen");
    await expect(listening(page)).toHaveAttribute("data-now", "problem");
    await press(page, "Jatka ilman äänitettä");
    await expect(listening(page)).toHaveAttribute("data-now", "done");
    await press(page, "Seuraava");
    await expect(page.locator(".run-pages [aria-current=page]")).toContainText("Äänite 2");
    await expect(listening(page)).toHaveAttribute("data-now", "new");
  });
});

test("a run on a 320 px phone and on a wide screen: no sideways scroll, the text beside its questions when there is room, the time stays in view while scrolling, dark theme readable", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ colorScheme: "dark" });
  await open(page);
  expect(await overflow(page)).toBe(0);
  await start(page);
  await page.locator(".run-questions > *").last().scrollIntoViewIfNeeded();
  await expect(page.getByTestId("part-time")).toBeInViewport();
  expect(await overflow(page)).toBe(0);
  expect(await serious(page)).toEqual([]);
  for (const b of await page.locator(".run-pages button, .exam-run label.radio").all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.setViewportSize({ width: 1280, height: 800 });
  const [text, questions] = await Promise.all([page.locator(".run-text").boundingBox(), page.locator(".run-questions").boundingBox()]);
  expect(questions!.x).toBeGreaterThan(text!.x + text!.width - 1);
  expect(await overflow(page)).toBe(0);
});
