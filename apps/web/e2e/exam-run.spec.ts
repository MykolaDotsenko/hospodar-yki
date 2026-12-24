import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "./fixtures";

/**
 * The simulation that runs like the test day (EXAM-PILLAR-01/03/04, EXAM-02, YKI-FID-02): every part is started by the learner;
 * reading and writing by pages with a clock; listening and speaking by themselves. The browser clock is moved by the test, a
 * recording is ended by the test, the microphone is a fake one.
 */
type Q = { type: string; prompt_fi: string; options_fi?: string[]; correct_index?: number; answer?: boolean };
const set = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/exam-patterns/full-sets/set-01.json", import.meta.url), "utf8")) as {
  reading: { questions: Q[] }[]; listening: { questions: Q[]; transcript_fi?: string }[]; speaking: { kind: string; prompt_fi: string; turns?: { prompt_fi: string; line_fi?: string }[] }[] };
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
const now = (page: Page, v: string) => async () => (await listening(page).getAttribute("data-now")) === v;
const phase = (page: Page, v: string) => async () => (await talk(page).getAttribute("data-phase")) === v;
const answer = async (page: Page, q: Q, n: number) =>                                          // by its text: the options stand in another order on the sheet
  page.getByRole("group", { name: `${n}. ${q.prompt_fi}`, exact: true }).getByLabel(q.type === "true_false" ? (q.answer ? "Oikein" : "Väärin") : q.options_fi![q.correct_index!]!, { exact: true }).check();
/** One recording heard twice, from its reading time to its last seconds. */
async function hearTwice(page: Page) {
  await until(page, now(page, "play")); await expect(page.getByTestId("run-now")).toContainText("1. kuuntelu"); await sounds(page); await ends(page);
  await until(page, now(page, "play")); await expect(page.getByTestId("run-now")).toContainText("2. kuuntelu"); await sounds(page); await ends(page);
  await expect(listening(page)).toHaveAttribute("data-now", "answer");
}
/** The recording has really begun: only then a play is counted. */
const sounds = (page: Page) => expect.poll(() => recording(page).evaluate(a => (a as HTMLAudioElement).currentTime > 0 || (a as HTMLAudioElement).played.length > 0)).toBe(true);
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

test("a full simulation like the test day, from the first text to the results: 28 questions on five texts, three texts to write, 28 questions on six recordings that play twice by themselves, four speaking tasks that follow each other; a closed part stays closed, no key before the end, two points of 56 for two right answers", async ({ page }) => {
  test.setTimeout(240_000);
  const reading = set.reading.flatMap(u => u.questions), heard = set.listening.flatMap(u => u.questions);
  expect([reading.length, heard.length]).toEqual([28, 28]);
  await open(page);
  await part(page, "Tekstin ymmärtäminen");
  await expect(page.getByTestId("run-intro")).toContainText("28 tehtävää · 60 minuuttia");
  await expect(page.locator(".exam-passage")).toHaveCount(0);                                     // nothing to read before the clock runs
  await expect(page.getByTestId("part-time")).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
  await start(page);
  await expect(page.getByTestId("part-time")).toHaveText(/60:00|59:5\d/);
  await expect(page.locator(".run-questions > *")).toHaveCount(set.reading[0]!.questions.length);  // the text with all its questions
  await answer(page, reading[0]!, 1);
  await expect(page.locator(".run-pages button").first()).toContainText(`1 / ${set.reading[0]!.questions.length}`);
  expect(await serious(page)).toEqual([]);
  for (let n = 2; n <= 5; n++) { await press(page, "Seuraava"); await expect(page.locator(".run-pages [aria-current=page]")).toContainText(`Teksti ${n}`); }
  await page.locator(".run-pages button").first().click();                                        // back inside the part
  await expect(page.locator(".choices-set input:checked")).toHaveCount(1);
  await page.locator(".run-pages button").last().click();
  await press(page, "Lopeta osa");
  const end = page.getByTestId("run-end");
  await expect(end).toBeFocused();
  await expect(end).toContainText(`Teksti 1: ${set.reading[0]!.questions.length - 1} tehtävää`);
  await end.getByRole("button", { name: "Siirry: teksti 1" }).click();
  await expect(page.locator(".run-pages [aria-current=page]")).toContainText("Teksti 1");
  await page.locator(".run-pages button").last().click();
  await press(page, "Lopeta osa");
  await end.getByRole("button", { name: "Lopeta osa" }).click();

  await part(page, "Kirjoittaminen");
  await expect(page.getByTestId("run-intro")).toContainText("Osa Tekstin ymmärtäminen on päättynyt. Siihen ei voi enää palata. Voit pitää nyt tauon.");
  await expect(page.getByTestId("run-intro")).toContainText("3 tehtävää · 55 minuuttia");
  await start(page);
  for (let n = 1; n <= 3; n++) { await page.getByRole("textbox").fill("Hei! Kiitos viestistä. Tulen mielelläni."); if (n < 3) await press(page, "Seuraava"); await expect(page.locator(".run-pages [aria-current=page]")).toContainText(`Tehtävä ${Math.min(n + 1, 3)}`); }
  await press(page, "Lopeta osa");
  await expect(end).toContainText("Olet vastannut kaikkiin tehtäviin.");
  await end.getByRole("button", { name: "Lopeta osa" }).click();

  await part(page, "Puheen ymmärtäminen");
  await start(page);
  let first = 1;
  for (const [i, unit] of set.listening.entries()) {
    await expect(page.getByTestId("run-task")).toHaveText(`Äänite ${i + 1} / 6`);
    await until(page, now(page, "read"));
    await expect(page.locator(".run-questions > *")).toHaveCount(unit.questions.length);           // read before it sounds
    await expect(page.locator(".exam-passage")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Seuraava|Edellinen|Kuuntele/ })).toHaveCount(0);   // nothing to press: the part runs
    if (i === 0) { const k = unit.questions.findIndex(q => q.type !== "open"); await answer(page, unit.questions[k]!, first + k); expect(await serious(page)).toEqual([]); }
    await hearTwice(page);
    first += unit.questions.length;
    if (i < 5) await until(page, async () => (await page.getByTestId("run-task").textContent()) === `Äänite ${i + 2} / 6`);
  }
  await until(page, now(page, "over"));
  await expect(page.getByTestId("run-now")).toBeFocused();
  await press(page, "Jatka");

  await part(page, "Puhuminen");
  await expect(page.getByText(/ключ:|Можлива відповідь|Правильно/)).toHaveCount(0);
  await start(page);
  await expect(talk(page)).toHaveAttribute("data-phase", "prep");
  const turns = set.speaking.flatMap(u => u.turns?.length ? u.turns.map(t => ({ ...t, of: u.kind })) : [{ prompt_fi: u.prompt_fi, line_fi: undefined, of: u.kind }]);
  expect(turns).toHaveLength(12);
  for (const [i, t] of turns.entries()) {
    await expect(talk(page).locator(".exam-prompt")).toContainText(t.prompt_fi.split("\n")[0]!);
    if (t.line_fi) { await until(page, phase(page, "line")); await expect(page.locator("main")).not.toContainText(t.line_fi); await ends(page); }
    else { await expect(talk(page)).toHaveAttribute("data-phase", "prep"); await until(page, phase(page, "answer")); }
    await expect(talk(page)).toHaveAttribute("data-phase", "answer");
    await expect(page.getByRole("button", { name: /Valmis|Seuraava/ })).toHaveCount(0);            // an answer ends at its signal, not earlier
    if (i < turns.length - 1) await until(page, async () => (await talk(page).locator(".exam-prompt").innerText()).startsWith(turns[i + 1]!.prompt_fi.split("\n")[0]!) && !(await phase(page, "answer")()));
  }
  await until(page, phase(page, "over"));
  expect(await page.evaluate(() => { const w = window as unknown as { mics: number; stopped: number; takes: number }; return [w.mics, w.stopped, w.takes]; })).toEqual([1, 1, 12]);   // one microphone, off at the end
  await press(page, "Näytä tulokset");
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeFocused();
  for (const k of ["reading", "listening"]) await expect(page.getByTestId("exam-points").locator(`[data-skill=${k}]`).getByTestId("exam-points-n")).toHaveText(/^1 з \d+$/);
  expect(await page.locator("main").innerText()).not.toMatch(/твій рівень|\d\s*%|прогноз складання|складеш|taso [A-C1-6]/i);
  expect(await serious(page)).toEqual([]);
});

test("listening in a run: a break and a reload go on from the recording in hand, a play once begun is used; typing goes on while the recording starts; nothing takes the focus away", async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, "listening");
  await expect(page.getByText("Osa 1 / 1")).toBeVisible();
  await start(page);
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
  await expect(listening(page)).toHaveAttribute("data-now", "play"); await sounds(page);
  await expect(page.getByTestId("run-now")).toContainText("1. kuuntelu");                             // the same hearing again, not the second one
  await press(page, "Keskeytä");
  await expect(page.getByTestId("run-now")).toContainText("Osa on keskeytetty.");
  await expect(page.getByTestId("run-now")).toBeFocused();
  await page.clock.runFor(120_000);
  await expect(listening(page)).toHaveAttribute("data-now", "idle");                                // nothing runs while it is stopped
  await press(page, "Keskeytä ja jatka myöhemmin");
  await page.reload();
  await page.getByTestId("section-exam").click();
  await expect(page.getByText("Jatkat keskeytynyttä harjoitusta.")).toBeVisible();
  await expect(page.getByRole("textbox").first()).toHaveValue("Lasit voi hakea");
  await press(page, "Jatka osaa");
  await expect(listening(page)).toHaveAttribute("data-now", "between");                             // the first play is not given again
  await until(page, now(page, "play"));
  await expect(page.getByTestId("run-now")).toContainText("2. kuuntelu");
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
  await expect(page.getByTestId("part-time")).toHaveText(/55:00|54:5\d/);
});

test("writing alone in a run: when its 55 minutes are over nothing more can be written, the text stays and the results open", async ({ page }) => {
  await open(page, "writing");
  await start(page);
  await page.getByRole("textbox").fill("Hei! Tulen lauantaina.");
  await page.clock.fastForward("55:10");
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
  for (let i = 1; i <= 12; i++) {
    await page.getByRole("textbox").fill(`Vastaus ${i}`);
    await press(page, i < 12 ? "Seuraava tehtävä" : "Lopeta osa");
    if (i < 12) await expect(page.getByRole("textbox")).toHaveValue("");
  }
  await press(page, "Näytä tulokset");
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeFocused();
  await expect(page.locator(".answer-group[data-skill=speaking]")).toContainText("Vastaus 12");
});

test.describe("a recording that does not load", () => {
  test.use({ serviceWorkers: "block" });                                                          // the service worker would fetch the file itself, out of reach of page.route
  test("listening in a run: a recording that cannot play stops the run in Ukrainian, no play is taken; the learner tries again or goes on without it", async ({ page }) => {
    await page.route(/\.(mp3|ogg|opus|m4a|wav)(\?|$)/, r => r.abort());
    await open(page, "listening");
    await start(page);
    await until(page, now(page, "problem"));
    await expect(page.getByTestId("run-now")).toContainText("Прослуховування не витрачено, час зупинено.");
    await page.clock.runFor(180_000);
    await expect(listening(page)).toHaveAttribute("data-now", "problem");
    expect(await serious(page)).toEqual([]);
    await press(page, "Jatka ilman äänitettä");
    await expect(listening(page)).toHaveAttribute("data-now", "answer");
    await until(page, async () => (await page.getByTestId("run-task").textContent()) === "Äänite 2 / 6");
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
