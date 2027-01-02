import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "./fixtures";

/**
 * The voice of the simulation (EXAM-05, EXAM-PILLAR-04): it reads the instructions when asked and leads listening and
 * speaking. The browser clock is moved by the test and every sentence ends when the test ends it, so what is said, in which
 * order, and what waits for it can be read exactly. The microphone is a fake one.
 */
const bank = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/exam-patterns/exam-voice-v1.json", import.meta.url), "utf8")) as { items: { id: string; shown_fi: string }[] };
const words = new Map(bank.items.map(l => [l.id, l.shown_fi]));
type W = { voice?: HTMLAudioElement; said: string[]; begun: number; tones: number[]; contexts: number };
const said = async (page: Page) => (await page.evaluate(() => (window as unknown as W).said)).map(src => words.get(/voice-[0-9a-f]{8}/.exec(src)![0]));
const sentenceOver = (page: Page) => page.evaluate(() => { (window as unknown as W).voice!.dispatchEvent(new Event("ended")); });
/** Ends one sentence after another until these have been said since `from`. */
async function hears(page: Page, from: number, expected: string[]) {
  for (let i = 0; i < expected.length; i++) {
    await expect.poll(async () => (await said(page))[from + i]).toBe(expected[i]);
    await sentenceOver(page);
  }
}
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const listening = (page: Page) => page.getByTestId("listening-run"), talk = (page: Page) => page.locator(".exam-talk");
const recording = (page: Page) => page.locator(".exam-run audio[data-media-context=exam]");
/** Heard by the learner: a player that is only being unlocked for iOS runs too, but muted. */
const heard = (page: Page) => recording(page).evaluate(a => !(a as HTMLAudioElement).paused && !(a as HTMLAudioElement).muted);
const recordingOver = (page: Page) => recording(page).evaluate(a => { (a as HTMLAudioElement).pause(); a.dispatchEvent(new Event("ended")); });
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => `${v.id}: ${v.nodes[0]?.target}`);
async function openPart(page: Page, part: string) {
  await page.goto("./");
  await page.getByTestId("nav-yki").click();
  await page.getByTestId(`yki-${part}`).click();
  await page.getByTestId("yki-rehearse").click();
  await press(page, "Почати повну симуляцію");
  await expect(page.getByRole("heading", { name: "Ohjeet", level: 1 })).toBeVisible();
}
const startPart = async (page: Page) => { await press(page, "Aloita"); await press(page, "Aloita osa"); };
async function voiceOff(page: Page) {
  await press(page, "Asetukset");
  await page.getByLabel("Ohjeiden ääni").selectOption({ label: "Pois" });
  await press(page, "Asetukset");
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as W, play = HTMLMediaElement.prototype.play;
    w.said = []; w.begun = 0; w.tones = []; w.contexts = 0;
    if (window.AudioContext) window.AudioContext = class extends AudioContext {
      constructor(o?: AudioContextOptions) { super(o); w.contexts++; }
      override createOscillator() { const x = super.createOscillator(), start = x.start.bind(x); x.start = (at?: number) => { w.tones.push(x.frequency.value); start(at); }; return x; }
    };
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      if (this.dataset.examVoice === undefined) return play.call(this);
      if (!this.muted) { w.voice = this as HTMLAudioElement; w.said.push(this.src); }                // muted: the iPhone's unlocking, nobody hears it
      return Promise.resolve();
    };
    class FakeRecorder {
      state = "inactive"; mimeType = "audio/webm"; ondataavailable: ((e: { data: Blob }) => void) | null = null; onstop: (() => void) | null = null;
      static isTypeSupported() { return true; }
      start() { w.begun++; this.state = "recording"; }
      stop() { this.state = "inactive"; this.ondataavailable?.({ data: new Blob([new Uint8Array(2400).fill(7)], { type: "audio/webm" }) }); setTimeout(() => this.onstop?.(), 0); }
    }
    Object.defineProperty(window, "MediaRecorder", { value: FakeRecorder, configurable: true });
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: async () => ({ getTracks: () => [{ stop() { /* fake */ } }] }) } });
  });
  await page.clock.install();
});

test("«Kuuntele ohjeet»: the instructions are read aloud in the order of the screen only when asked, the sentence being read is marked, «Pysäytä» keeps the place, and leaving the screen ends the voice", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openPart(page, "listening");
  const screen = page.getByTestId("exam-instructions"), button = page.getByTestId("instructions-voice");
  expect(await said(page)).toEqual([]);
  await expect(screen).toContainText("Ohjeet lukee synteettinen ääni.");
  await button.click();
  await expect(button).toHaveText("Pysäytä");
  const shown = await screen.locator(".exam-ohje li").allInnerTexts();
  await expect(screen.locator("[data-said]")).toHaveText(shown[0]!);
  const top = await screen.evaluate(e => e.getBoundingClientRect().height);
  await sentenceOver(page);
  await expect(screen.locator("[data-said]")).toHaveText(shown[1]!);
  expect(await screen.evaluate(e => e.getBoundingClientRect().height)).toBe(top);                  // marking a sentence moves nothing
  expect(await serious(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await button.click();
  await expect(button).toHaveText("Jatka kuuntelua");
  await expect(screen.locator("[data-said]")).toHaveCount(0);
  await page.clock.runFor(60_000);
  expect(await said(page)).toHaveLength(2);
  await button.click();
  for (let i = 0; i < 60 && (await button.innerText()) === "Pysäytä"; i++) { const n = (await said(page)).length; await sentenceOver(page); await expect.poll(async () => (await said(page)).length > n || (await button.innerText()) !== "Pysäytä").toBe(true); }
  await expect(button).toHaveText("Kuuntele ohjeet");
  const all = await said(page);
  expect(all[2]).toBe(all[1]);                                                                     // it went on from the sentence it was stopped at
  expect(all.filter(s => shown.includes(s!)).filter((s, i, a) => a.indexOf(s) === i)).toEqual(shown.filter((s, i, a) => a.indexOf(s) === i));   // every line on the screen, in its order
  await button.click();
  const before = (await said(page)).length;
  await press(page, "Aloita");
  await page.clock.runFor(60_000);
  expect(await said(page)).toHaveLength(before);
  await expect(page.getByTestId("run-intro")).toBeVisible();
  await expect(page.getByTestId("part-time")).toHaveCount(0);                                      // listening to the instructions starts no clock
});

test("listening led by the voice: it says each step before it begins, a pause counts only after its sentence, a stop during a sentence says it again, and a sentence that does not end never holds the part", async ({ page }) => {
  await openPart(page, "listening");
  await startPart(page);
  expect(await said(page)).toEqual([]);                                                            // nothing before the learner starts the recording
  await press(page, "Käynnistä äänite");
  await expect.poll(async () => (await said(page)).length).toBe(1);
  expect(["Kuulet äänitteen ensin kokonaan ja sitten osissa.", "Kuulet äänitteen kaksi kertaa."]).toContain((await said(page))[0]);
  await expect(listening(page)).toHaveAttribute("data-saying", "");
  await expect(page.getByTestId("talk-left")).toHaveCount(0);
  await sentenceOver(page);
  await expect.poll(async () => (await said(page))[1]).toMatch(/^Lue ensin kysymy/);
  await press(page, "Pysäytä äänite");
  await page.clock.runFor(60_000);
  expect(await said(page)).toHaveLength(2);
  await press(page, "Jatka äänitettä");
  await expect.poll(async () => (await said(page)).length).toBe(3);                                // the step begins again with its sentences
  await sentenceOver(page); await sentenceOver(page);
  await expect(listening(page)).not.toHaveAttribute("data-saying", "");
  await expect(page.getByTestId("talk-left")).toHaveText(/Aikaa (1:[0-3]\d|0:[1-5]\d)/);           // the whole time to read, from its first second
  // The installed clock also runs with real time: a browser that stood still for some seconds cut the sentence before the
  // next line of this test. From here only the test moves it. By what is said, not by what is drawn, for the same reason.
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  for (let i = 0; i < 120 && (await said(page)).at(-1) !== "Kuuntele nyt."; i++) await page.clock.runFor(1000);
  await expect.poll(async () => (await said(page)).at(-1)).toBe("Kuuntele nyt.");
  await expect(listening(page)).toHaveAttribute("data-saying", "");
  expect(await heard(page)).toBe(false);                                                           // never two voices at once
  await page.clock.runFor(8000);                                                                   // this sentence never ends: it is cut
  await expect.poll(() => heard(page)).toBe(true);
  await page.clock.resume();
  await expect(page.getByTestId("run-now")).toContainText("1. kuuntelu");
  await recordingOver(page);
  await expect.poll(async () => (await said(page)).at(-1)).toMatch(/^(Nyt kuulet .*|Kuulet äänitteen uudelleen)\.$/);
  await press(page, "Seuraava");                                                                   // another page: the voice stops with the recording
  await expect(listening(page)).toHaveAttribute("data-now", "new");
  const n = (await said(page)).length;
  await page.clock.runFor(60_000);
  expect(await said(page)).toHaveLength(n);
});

test("speaking led by the voice: name, next page, task, time to read, preparation and «puhu nyt» are said, the microphone opens only after the sentence, and inside a conversation only the partner is heard", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await openPart(page, "speaking");
  await startPart(page);
  await hears(page, 0, ["Sano sukunimesi ja etunimesi."]);
  await expect(talk(page)).toHaveAttribute("data-phase", "name");
  await expect(page.getByTestId("talk-status")).toHaveText("Sano sukunimesi ja etunimesi. Nimeä ei nauhoiteta.");
  const phase = () => talk(page).getAttribute("data-phase");
  const wait = async (v: string) => { for (let i = 0; i < 90 && (await phase()) !== v; i++) { await page.clock.runFor(2000); await page.waitForTimeout(20); } await expect(talk(page)).toHaveAttribute("data-phase", v); };
  const next = page.getByRole("button", { name: "Seuraava sivu" }), tones = () => page.evaluate(() => (window as unknown as W).tones);
  await wait("cue");
  await expect.poll(async () => (await said(page)).at(-1)).toBe("Siirry seuraavalle sivulle merkkiäänen jälkeen.");
  const place = async () => Math.round((await next.boundingBox())!.y), first = await place();
  await expect(next).toHaveAttribute("aria-disabled", "true");                                     // the signal has not sounded: pressing does nothing yet
  await next.click({ force: true });
  await expect(talk(page).locator(".exam-prompt")).toHaveCount(0);
  expect(await tones()).toEqual([]);
  await sentenceOver(page);
  await expect(talk(page)).toHaveAttribute("data-phase", "turn");
  expect(await place()).toBe(first);                                                               // the button does not move under the finger
  expect(await tones()).toEqual([660, 440]);                                                       // two tones: the next page; one: speak
  await expect(page.getByTestId("talk-status")).toHaveText("Siirry seuraavalle sivulle.");
  expect(await serious(page)).toEqual([]);
  await next.click();
  await expect(page.getByTestId("talk-status")).toBeFocused();
  await expect.poll(async () => (await said(page)).at(-1)).toBe("Tehtävä yksi.");
  await expect(talk(page).locator(".exam-prompt")).toBeVisible();                                  // the task can be read while it is announced
  await sentenceOver(page); await expect.poll(async () => (await said(page)).at(-1)).toBe("Lue ensin tehtävä."); await sentenceOver(page);
  await expect(talk(page)).toHaveAttribute("data-phase", "look");
  await expect(page.getByTestId("talk-status")).toHaveText("Lue ensin tehtävä. Valmisteluaika alkaa kohta.");
  await wait("cue");
  await expect.poll(async () => (await said(page)).at(-1)).toBe("Valmisteluaika alkaa."); await sentenceOver(page);
  await expect(talk(page)).toHaveAttribute("data-phase", "prep");
  await wait("cue");
  await expect.poll(async () => (await said(page)).at(-1)).toBe("Valmisteluaika päättyi. Puhu merkkiäänen jälkeen.");
  await expect(page.getByTestId("talk-status")).toHaveText("Nauhoitus alkaa merkkiäänestä.");
  expect(await page.evaluate(() => (window as unknown as W).begun)).toBe(0);
  expect(await serious(page)).toEqual([]);
  await sentenceOver(page);
  await expect(talk(page)).toHaveAttribute("data-phase", "answer");
  await expect.poll(() => page.evaluate(() => (window as unknown as W).begun)).toBe(1);
  expect(await tones()).toEqual([660, 440, 880]);
  expect(await page.evaluate(() => (window as unknown as W).contexts)).toBe(1);                    // the one the learner's own press has started: an iPhone lets no other sound
  await wait("cue");
  await expect.poll(async () => (await said(page)).at(-1)).toBe("Siirry seuraavalle sivulle merkkiäänen jälkeen.");
  await sentenceOver(page);
  await wait("cue");                                                                               // nobody opens the page: the part goes on without waiting
  await expect.poll(async () => (await said(page)).at(-1)).toBe("Tehtävä kaksi.");
  await expect(talk(page).locator(".exam-prompt")).toHaveCount(0);
  await next.focus();
  await sentenceOver(page); await expect.poll(async () => (await said(page)).at(-1)).toMatch(/^Lue /); await sentenceOver(page);
  await expect(talk(page)).toHaveAttribute("data-phase", "prep");
  await expect(next).toBeFocused();
  await expect(page.getByTestId("talk-left")).toBeVisible();
  expect(await place()).toBe(first);
  await wait("cue");
  await expect(talk(page).locator(".exam-prompt")).toBeVisible();                                  // its reading time is over: the page has opened by itself, before the partner speaks
  await expect(page.getByTestId("talk-status")).toBeFocused();
  await sentenceOver(page);
  const before = (await said(page)).length;
  for (let turn = 0; turn < 3; turn++) { await wait("line"); await recordingOver(page); await expect(talk(page)).toHaveAttribute("data-phase", "answer"); await wait("line"); if (turn === 2) break; }
  expect(await said(page)).toHaveLength(before);                                                   // three turns of the partner, not one announcement
});

test("«Ohjeiden ääni: Pois» in «Asetukset»: listening and speaking run by the screen alone, also after a reload; the written instructions stay", async ({ page }) => {
  await openPart(page, "listening");
  await press(page, "Aloita");
  await voiceOff(page);
  await press(page, "Aloita osa");
  await press(page, "Käynnistä äänite");
  await expect(page.getByTestId("talk-left")).toBeVisible();                                       // the time to read runs at once
  await expect(page.getByTestId("run-now")).toContainText("Lue kysymykset.");
  await press(page, "Pysäytä äänite");
  await page.reload();
  await page.getByTestId("section-exam").click();
  await press(page, "Käynnistä äänite");                                                           // no hearing had begun: the recording starts anew
  await expect(listening(page)).toHaveAttribute("data-now", "read");
  await expect(page.getByTestId("talk-left")).toBeVisible();
  expect(await said(page)).toEqual([]);
});

test.describe("the voice cannot be fetched", () => {
  test.use({ serviceWorkers: "block" });
  test("a simulation whose voice does not load goes on at once and in writing", async ({ page }) => {
    await page.addInitScript(() => { const now = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) { return this.dataset.examVoice === undefined ? now.call(this) : Promise.reject(new DOMException("no", "NotSupportedError")); }; });
    await openPart(page, "speaking");
    await startPart(page);
    await expect(talk(page)).toHaveAttribute("data-phase", "name");
    for (let i = 0; i < 90 && (await talk(page).getAttribute("data-phase")) !== "answer"; i++) { await page.clock.runFor(2000); await page.waitForTimeout(20); }
    await expect(talk(page)).toHaveAttribute("data-phase", "answer");
    await expect.poll(() => page.evaluate(() => (window as unknown as W).begun)).toBe(1);
  });
});
