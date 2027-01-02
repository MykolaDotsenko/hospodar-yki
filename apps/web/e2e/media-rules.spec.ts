import { openPictures, openVideoLesson, throughSecondListen } from "./helpers.ts";
import { expect, test, startRehearsal, type Page, openList, openTile, openExam } from "./fixtures";
import { DIAGNOSTIC_LISTENING_KEYS, throughDiagnosticListening } from "./helpers";
import startStep from "../../../learning/exercises/b1/diagnostics/start-step-v1.json" with { type: "json" };

/**
 * One set of media rules on every screen with audio or video (docs/29 stage 3; packages/domain/src/mediaRules.ts):
 *   1. the learner starts the sound; 2. own answer first, text only after or as help; 3. help makes the attempt ungraded.
 * The EXAM has no help: no text before the end and the speed stays 1×.
 * apps/web/src/media-rules.test.ts lists every <audio>/<video> in the code with the title here that covers it.
 */
const T0 = new Date("2026-11-03T09:00:00+02:00");
const DAY7 = new Date("2026-11-10T09:00:00+02:00");

/** Nothing on the page plays or is set to play on its own. */
const quiet = (page: Page) => page.locator("audio, video").evaluateAll(els =>
  els.length > 0 && els.every(e => !(e as HTMLMediaElement).autoplay && (e as HTMLMediaElement).paused));
/** The browser's own speed menu is hidden on task players (attribute, so it is checkable in every engine). */
const noBrowserSpeedMenu = (page: Page) => page.locator("audio[data-media-context]").evaluateAll(els =>
  els.length > 0 && els.every(e => (e.getAttribute("controlslist") ?? "").split(/\s+/).includes("noplaybackrate")));
const rate = (page: Page) => page.locator("audio").first().evaluate(a => (a as HTMLAudioElement).playbackRate);
/** A speed change that does not come from our buttons: the browser's controls, a shortcut or an extension. */
const slowDownOutsideApp = (page: Page) => page.locator("audio").first().evaluate(a => { (a as HTMLAudioElement).playbackRate = 0.5; });
const started = (page: Page) => page.locator("audio").first().evaluate(a => a.dispatchEvent(new Event("playing")));

async function openLesson(page: Page) {
  await openTile(page, "nav-listening"); await openList(page, "recordings");
  await page.getByRole("list", { name: "Аудіозаписи" }).getByRole("button", { name: /Kun verkkokaupan tilaus meni pieleen/ }).click();
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await expect(page.getByRole("heading", { name: "Слухай" })).toBeVisible();                      // the listen step is on record
  await expect(page.locator("audio")).toHaveCount(1);
}
async function answerLesson(page: Page) {
  for (let i = 0; i < 4; i++) {
    await expect(page.getByText(`Питання ${i + 1} з 4`)).toBeVisible();
    await page.locator('input[name="lq"]').first().check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await throughSecondListen(page);
}
const listeningLine = async (page: Page) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  return page.getByTestId("skill-totals").locator("> li", { hasText: "Аудіювання" });
};

test("media rules · LEARN listening: quiet until started; a slower speed from outside the app waits at 1× until the help is saved; then ungraded", async ({ page }) => {
  await page.goto("./");
  await openLesson(page);
  expect(await quiet(page)).toBe(true);
  expect(await noBrowserSpeedMenu(page)).toBe(true);
  await expect(page.locator(".transcript")).toHaveCount(0);

  await slowDownOutsideApp(page);
  await expect(page.getByText(/З підтримкою відповіді зберігаються без оцінки/)).toBeVisible();   // help on record first…
  await expect.poll(() => rate(page)).toBe(0.75);                                                 // …then the one supported speed
  await expect(page.getByRole("button", { name: "0,75× (підтримка)" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".transcript")).toHaveCount(0);                                       // slower is not text
  await started(page);
  await page.getByRole("button", { name: "До питань" }).click();
  await answerLesson(page);
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/збережено без оцінки/)).toBeVisible();
  await expect(await listeningLine(page)).toContainText("0 з 0 перевірених відповідей правильні; 4 без оцінки");
});

test("media rules · after the answers the recording is free to replay at any speed (review, mediation)", async ({ page }) => {
  await page.goto("./");
  await openLesson(page);
  await started(page);
  await page.getByRole("button", { name: "До питань" }).click();
  await answerLesson(page);
  await page.getByRole("button", { name: /Послухати ще раз із текстом/ }).click();
  await expect(page.getByRole("heading", { name: "Послухай ще раз із текстом" })).toBeVisible();   // review is on record
  expect(await quiet(page)).toBe(true);
  await slowDownOutsideApp(page);
  await expect.poll(() => rate(page)).toBe(0.5);                                                  // no longer a task: kept
  await page.getByRole("button", { name: "0,75×", exact: true }).click();                          // our slower button is not "help" here
  await expect.poll(() => rate(page)).toBe(0.75);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "0,75× (підтримка)" })).toHaveCount(0);
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/Самостійні відповіді записано окремо/)).toBeVisible();
  await expect(await listeningLine(page)).toContainText("з 4 перевірених відповідей правильні; 0 без оцінки");
});

test("media rules · delayed listening check: quiet, no text before the answer; slower is help (ungraded) and still has to be listened to", async ({ page }) => {
  await page.clock.install({ time: T0 });
  await page.goto("./");
  await openLesson(page);
  await started(page);
  await page.getByRole("button", { name: "До питань" }).click();
  await answerLesson(page);
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/Самостійні відповіді записано окремо/)).toBeVisible();

  await page.clock.setFixedTime(DAY7);
  await page.goto("./");
  await page.getByRole("button", { name: "Пройти" }).click();
  await page.locator(".skill-lines li", { hasText: "Аудіювання" }).getByRole("button", { name: "Пройти перевірку дня 7" }).click();
  await expect(page.locator("audio")).toHaveCount(1);
  expect(await quiet(page)).toBe(true);
  expect(await noBrowserSpeedMenu(page)).toBe(true);
  await expect(page.locator(".transcript")).toHaveCount(0);

  await slowDownOutsideApp(page);                                                                 // outside the app: help, recorded, then 0.75×
  await expect(page.getByText(/З підтримкою відповіді зберігаються без оцінки/)).toBeVisible();
  await expect.poll(() => rate(page)).toBe(0.75);
  await expect(page.getByRole("button", { name: "0,75× (тоді без оцінки)" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".transcript")).toHaveCount(0);                                       // slower shows no text…
  await expect(page.locator('input[name="skq"]').first()).toBeDisabled();                         // …and does not replace listening
  await expect(page.getByRole("button", { name: "Показати текст (тоді без оцінки)" })).toBeVisible();   // text is still offered
  await started(page);
  for (let i = 0; i < 20 && await page.getByText(/Питання \d+ з \d+/).count(); i++) {
    await page.locator('input[name="skq"]').first().check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await expect(page.getByText("Перевірку збережено на цьому пристрої.")).toBeVisible();
  await expect(page.getByText("Повільніше — збережено без оцінки.")).toBeVisible();
  await expect(page.getByText(/Правильно з першої спроби|Ще не так/)).toHaveCount(0);
});

test("media rules · voice mission: quiet until started, no browser speed menu; a slower voice before the first answer waits at 1× until the help is saved, and the help survives a reload", async ({ page }) => {
  await page.goto("./");
  await openPictures(page);
  await page.getByTestId("voice-missions").getByRole("button", { name: /Магазин: попросити повторити/ }).click();
  await expect(page.locator("audio")).toHaveCount(1);
  expect(await quiet(page)).toBe(true);
  expect(await noBrowserSpeedMenu(page)).toBe(true);
  await expect(page.locator("audio")).toHaveAttribute("data-media-context", "learn-task");

  await slowDownOutsideApp(page);
  await expect(page.getByText("Повільніший запис — це допомога; так і збережеться біля твоєї відповіді.")).toBeVisible();   // on record first…
  await expect.poll(() => rate(page)).toBe(0.75);                                                                        // …then slower
  await expect(page.getByRole("button", { name: "0,75× (підтримка)" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Як можна сказати:")).toHaveCount(0);                                                      // slower is not a model

  await page.reload();
  await openTile(page, "nav-pictures");
  await expect(page.getByText(/Незавершену фото-місію відновлено/)).toBeVisible();
  await expect(page.getByText("Повільніший запис — це допомога; так і збережеться біля твоєї відповіді.")).toBeVisible(); // the help kept with the draft
  await page.getByLabel(/Твоя відповідь фінською \(без підказок\)/).fill("Anteeksi, en ymmärrä.");
  await page.getByRole("button", { name: "Готово" }).click();
  await expect(page.locator("audio")).toHaveAttribute("data-media-context", "learn-after");                              // after the answer: free replay
});

test("media rules · dictogloss: nothing plays until the learner's button, no text before the reconstruction", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-listening"); await openList(page, "dicto");
  await page.getByRole("list", { name: "Диктоглос" }).getByRole("button", { name: /Kun verkkokaupan tilaus meni pieleen/ }).click();
  await expect(page.getByRole("heading", { name: "Послухай уривок" })).toBeVisible();
  await expect(page.locator("audio")).toHaveCount(1);
  expect(await quiet(page)).toBe(true);
  expect(await page.locator("audio").evaluate(a => (a as HTMLAudioElement).controls)).toBe(false);   // no player controls: only the learner's button
  await expect(page.locator("[data-testid=dg-original], .transcript")).toHaveCount(0);
});

/** The starting diagnostic with every key right, so that «Звідки почати курс» offers its harder step. */
async function diagnosticWithEveryKey(page: Page) {
  await page.goto("./");
  await openTile(page, "nav-diagnostic");
  for (const key of ["Keskiviikkona", "Kello 18.30"]) { await page.getByLabel(key, { exact: true }).check(); await page.getByRole("button", { name: "Відповісти" }).click(); }
  await page.getByRole("button", { name: "Зберегти й далі: аудіювання" }).click();
  await throughDiagnosticListening(page);
  await page.goto("./");
  await openTile(page, "nav-course");
}

test("media rules · starting step by ear: quiet until started, no text and no slower speed before the last answer; afterwards the text and any speed", async ({ page }) => {
  await diagnosticWithEveryKey(page);
  await page.getByRole("button", { name: /^Уточнити: складніший/ }).click();
  const answerAll = async (qs: { options_fi: string[]; correct_index: number }[]) => { for (const q of qs) {
    await page.getByLabel(q.options_fi[q.correct_index]!, { exact: true }).check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  } };
  await answerAll(startStep.texts.find(t => t.pack === "upper")!.questions);
  await page.getByRole("button", { name: "Далі: короткий запис" }).click();
  await expect(page.locator("audio")).toHaveAttribute("data-media-context", "learn-task");
  expect(await quiet(page)).toBe(true);
  expect(await noBrowserSpeedMenu(page)).toBe(true);
  await expect(page.locator(".transcript, track")).toHaveCount(0);
  await expect(page.locator("input[name=start-q]").first()).toBeDisabled();
  await slowDownOutsideApp(page);
  await expect.poll(() => rate(page)).toBe(1);
  await expect(page.getByText("До відповідей запис звучить у звичайному темпі")).toBeVisible();
  await started(page);
  await answerAll(startStep.lessons.find(l => l.pack === "upper")!.questions);
  await expect(page.locator("audio")).toHaveAttribute("data-media-context", "learn-after");
  await slowDownOutsideApp(page);
  await expect.poll(() => rate(page)).toBe(0.5);
});

test("media rules · progress check: quiet until started, no text and no slower speed before the last answer of a recording; afterwards the text and any speed", async ({ page }) => {
  test.setTimeout(60_000);
  // The reading part is behind this learner: the listening part comes next.
  await page.addInitScript(() => { if (!localStorage.getItem("hospodar-yki:web:progress-log:v1")) localStorage.setItem("hospodar-yki:web:progress-log:v1", JSON.stringify({ version: 1, texts: {}, weeks: {}, last: null, checks: [{ day: "2026-12-29", reading: [9, 12], listening: [0, 0] }], open: null })); });
  await page.goto("./");
  await openTile(page, "nav-progress");
  await page.getByTestId("check-go").click();
  await page.getByTestId("check-begin").click();
  const next = page.getByRole("button", { name: "Відповісти" }), first = page.locator("input[name=check-q]").first();
  await expect(page.locator("audio")).toHaveAttribute("data-media-context", "learn-task");
  expect(await quiet(page)).toBe(true);
  expect(await noBrowserSpeedMenu(page)).toBe(true);
  await expect(page.locator(".transcript, track")).toHaveCount(0);
  await expect(first).toBeDisabled();
  await slowDownOutsideApp(page);
  await expect.poll(() => rate(page)).toBe(1);
  await expect(page.getByText("До відповідей запис звучить у звичайному темпі")).toBeVisible();
  await started(page);
  while (await next.count()) { const q = await page.locator(".question-focus").textContent(); await first.check(); await next.click(); await expect(page.locator(".question-focus").filter({ hasText: q! })).toHaveCount(0); }
  await expect(page.locator("audio")).toHaveAttribute("data-media-context", "learn-after");
  await expect(page.getByText("Текст запису")).toBeVisible();
  await slowDownOutsideApp(page);
  await expect.poll(() => rate(page)).toBe(0.5);
});

test("media rules · diagnostic listening: quiet until started, the questions stay closed until it sounds, no text before the last answer; a slower speed goes back to 1× (a probe has no help); afterwards the text and a free replay", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-diagnostic");
  await page.getByLabel("Keskiviikkona").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByLabel("Kello 18.30").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Зберегти й далі: аудіювання" }).click();
  await expect(page.getByRole("heading", { name: "Аудіювання", exact: true })).toBeVisible();
  await expect(page.locator("audio")).toHaveCount(1);
  await expect(page.locator("audio")).toHaveAttribute("data-media-context", "learn-task");
  expect(await quiet(page)).toBe(true);
  expect(await noBrowserSpeedMenu(page)).toBe(true);
  await expect(page.locator(".transcript, track")).toHaveCount(0);
  await expect(page.locator("input[name=dlq]").first()).toBeDisabled();              // nothing to answer before it sounds
  await expect(page.getByRole("button", { name: "Відповісти" })).toBeDisabled();

  await slowDownOutsideApp(page);
  await expect.poll(() => rate(page)).toBe(1);                                         // a probe measures the normal tempo
  await expect(page.getByTestId("dg-normal-tempo")).toContainText("Повільніше можна в місіях «Аудіювання» (тоді без оцінки)");
  await expect(page.locator("input[name=dlq]").first()).toBeDisabled();              // a speed change is not listening
  await started(page);
  for (const key of DIAGNOSTIC_LISTENING_KEYS) {
    await page.getByLabel(key, { exact: true }).check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await expect(page.getByRole("heading", { name: "Аудіювання: що вийшло" })).toBeVisible();
  await expect(page.locator("audio")).toHaveCount(1);                                  // the same player, now for review
  await expect(page.locator("audio")).toHaveAttribute("data-media-context", "learn-after");
  await page.getByText("Текст запису — послухай ще раз і знайди відповіді").click();
  await expect(page.locator(".transcript")).toBeVisible();
  await slowDownOutsideApp(page);
  await expect.poll(() => rate(page)).toBe(0.5);                                       // after the answers: any speed
  await expect(page.getByText("Правильно з першої спроби")).toHaveCount(4);            // the replay changed no answer
});

test("media rules · EXAM listening: quiet until started, no browser speed menu, any speed change goes back to 1×, no text", async ({ page }) => {
  await page.goto("./");
  await openExam(page);
  for (const s of ["Читання", "Письмо", "Говоріння"]) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
  await startRehearsal(page);
  await expect(page.locator(".exam-audio audio")).toHaveCount(1);
  expect(await quiet(page)).toBe(true);
  expect(await noBrowserSpeedMenu(page)).toBe(true);
  await slowDownOutsideApp(page);
  await expect.poll(() => rate(page)).toBe(1);
  await page.locator("audio").first().evaluate(a => { (a as HTMLAudioElement).playbackRate = 1.5; });
  await expect.poll(() => rate(page)).toBe(1);
  await expect(page.locator(".transcript, track")).toHaveCount(0);
  await expect(page.getByText(/Kuuntelukertoja ei rajoiteta · harjoitussääntö/)).toBeVisible();      // unlimited replay stays labelled practice
});

test("media rules · EXAM conversation: silent until the learner starts the conversation; the partner's line has no controls, stays at 1× and is never written out", async ({ page }) => {
  // The WebKit of the CI has no recorder of its own; without one the app offers to hear the line and to write the answer.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) } });
    Object.defineProperty(window, "MediaRecorder", { configurable: true, value: class { static isTypeSupported() { return true; } state = "inactive"; mimeType = "audio/webm"; start() { this.state = "recording"; } stop() { this.state = "inactive"; } } });
  });
  await page.goto("./");
  await openExam(page);
  await page.locator('.set-group[data-size="full"] > summary').click();
  await page.getByLabel(/Повний набір 1(?!0)/).check();
  for (const s of ["Читання", "Аудіювання", "Письмо"]) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
  await startRehearsal(page);
  await page.getByRole("button", { name: "Seuraava" }).click();
  const line = page.locator(".exam-talk audio[data-media-context=exam]");
  await expect(line).toHaveCount(1);
  expect(await line.evaluate(e => { const m = e as HTMLAudioElement; return [m.paused, m.autoplay, m.controls]; })).toEqual([true, false, false]);
  await page.getByRole("button", { name: "Aloita keskustelu" }).click();
  await expect(page.locator(".exam-talk")).toHaveAttribute("data-phase", "line");
  await slowDownOutsideApp(page);
  await expect.poll(() => rate(page)).toBe(1);
  await expect(page.locator(".transcript, track")).toHaveCount(0);
  await expect(page.getByTestId("talk-line")).toHaveCount(0);
});

test("media rules · EXAM listening part: silent until the learner starts the recording; it has no controls, stays at 1×, and its text stands nowhere", async ({ page }) => {
  await page.goto("./");
  await page.getByTestId("nav-yki").click();
  await page.getByTestId("yki-listening").click();
  await page.getByTestId("yki-rehearse").click();
  await page.getByRole("button", { name: "Почати повну симуляцію" }).click();
  await page.getByRole("button", { name: "Aloita", exact: true }).click();
  const recording = page.locator(".exam-run audio[data-media-context=exam]");
  await expect(recording).toHaveCount(0);                                                           // before the part begins there is nothing that could sound
  await page.getByRole("button", { name: "Aloita osa" }).click();
  await expect(page.getByTestId("listening-run")).toHaveAttribute("data-now", "new");
  await expect(recording).toHaveCount(1);
  expect(await recording.evaluate(e => { const m = e as HTMLAudioElement; return [m.paused, m.autoplay, m.controls, m.preload]; })).toEqual([true, false, false, "none"]);   // the part has begun, the recording waits for its own press
  await page.getByRole("button", { name: "Käynnistä äänite" }).click();
  await expect(page.getByTestId("listening-run")).toHaveAttribute("data-now", "read");
  await slowDownOutsideApp(page);
  await expect.poll(() => rate(page)).toBe(1);
  await expect(page.locator(".transcript, track")).toHaveCount(0);
});

test("media rules · rehearsal review: no replay before the finish; after it the recording is quiet until pressed, without the browser's speed menu, and no speed is reset", async ({ page }) => {
  await page.goto("./");
  await openExam(page);
  for (const s of ["Читання", "Письмо", "Говоріння"]) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
  await startRehearsal(page);
  await expect(page.locator(".exam-audio audio")).toHaveCount(1);
  await expect(page.getByTestId("exam-review")).toHaveCount(0);
  for (let n = 2; n <= 4; n++) { await page.getByRole("button", { name: "Seuraava" }).click(); await expect(page.getByText(`Tehtävä ${n} / 4`)).toBeVisible(); }
  await page.getByRole("button", { name: "Lopeta koe" }).click(); await page.getByRole("button", { name: "Lopeta koe" }).click();
  await page.getByTestId("exam-review").locator("summary").click();
  const again = page.getByTestId("exam-review").locator("audio");
  await expect(again).toHaveAttribute("data-media-context", "learn-after");
  await expect(again).toHaveAttribute("preload", "none");
  expect(await quiet(page)).toBe(true);
  expect(await noBrowserSpeedMenu(page)).toBe(true);
  await slowDownOutsideApp(page);
  expect(await rate(page)).toBe(0.5);                                                            // the answers are given: the speed is free
});

test("media rules · video lesson: quiet and nothing loaded until started; the browser's speed menu and captions stay off; a slower speed waits until the help is saved", async ({ page, browserName }) => {
  const asked: string[] = [];
  page.on("request", r => { if (/\.(webm|vtt)(\?|$)/.test(r.url())) asked.push(r.url()); });
  await openVideoLesson(page, /Claes esittelee itsensä/);
  expect(await quiet(page)).toBe(true);
  const video = page.locator("video");
  await expect(video).toHaveAttribute("controlslist", /noplaybackrate/);
  await expect(video.locator("track")).toHaveCount(0);
  expect(await video.evaluate(v => (v as HTMLVideoElement).preload)).toBe("none");
  expect(asked.filter(u => /\.vtt/.test(u))).toEqual([]);                                         // no captions asked for, in any engine
  // `preload` is a hint (HTML standard): WebKit asks for the file of a video by itself although the app says "none" and
  // neither plays nor loads it (CI, 23.12.2026). What the app decides is checked above in every engine.
  if (browserName !== "webkit") expect(asked).toEqual([]);
  await video.evaluate(v => { (v as HTMLVideoElement).playbackRate = 0.5; });
  await expect(page.getByText(/З підтримкою відповіді зберігаються без оцінки/)).toBeVisible();
  await expect.poll(() => video.evaluate(v => (v as HTMLVideoElement).playbackRate)).toBe(0.75);
  await expect(page.locator(".transcript, track")).toHaveCount(0);                                 // slower is not text
});

test("media rules · media library: every recording and video is quiet and loads nothing until the learner starts it", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-media");
  for (const tab of ["Живі голоси"]) {
    await page.getByRole("tab", { name: tab }).click();
    await expect(page.locator("audio, video").first()).toBeAttached();
    expect(await quiet(page)).toBe(true);
    expect(await page.locator("audio, video").evaluateAll(els => els.every(e => (e as HTMLMediaElement).preload === "none"))).toBe(true);
  }
});

test("media rules · library text by ear: the read-aloud recording is quiet and loads nothing until the learner starts it; before the text it is free listening at any speed (no task, no score), beside the text after the keys it is the task player without the browser speed menu", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-library");
  await page.getByRole("button", { name: "Спершу послухати" }).click();
  await page.getByRole("list", { name: "На вибір сьогодні" }).getByRole("button").first().click();
  await expect(page.getByRole("heading", { name: "Спершу послухай — без тексту" })).toBeVisible();
  const byEar = page.locator("audio");
  await expect(byEar).toHaveCount(1);
  expect(await quiet(page)).toBe(true);
  await expect(byEar).toHaveAttribute("data-media-context", "library");
  await expect(byEar).toHaveAttribute("preload", "none");
  await expect(byEar).toHaveAttribute("controlslist", "nodownload");                             // the speed menu stays: listening outside a task
  await slowDownOutsideApp(page);
  expect(await rate(page)).toBe(0.5);                                                            // a slower speed is the learner's choice here
  await expect(page.getByTestId("listen-first")).toContainText("синтетичний голос, один диктор");

  await page.getByRole("button", { name: "Показати текст і питання" }).click();
  await expect(page.locator("audio")).toHaveCount(0);                                            // answering is reading: no recording
  await page.locator("#rq-open").fill("Teksti kertoo yhdestä asiasta.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  // The text offered first changes with the day, and the texts have two to four detail questions: answer whatever it has.
  const keys = page.getByRole("heading", { name: "Що вийшло і де це в тексті" });
  for (let i = 0; i < 6 && !(await keys.isVisible()); i++) {
    const marker = await page.locator(".split-task legend, .split-task h2").first().innerText().catch(() => "");
    await page.locator(".split-task input[type=radio]").first().check();
    await page.getByRole("button", { name: "Відповісти" }).click();
    await expect.poll(async () => (await keys.isVisible()) || (await page.locator(".split-task legend, .split-task h2").first().innerText().catch(() => "")) !== marker).toBe(true);
  }
  await expect(keys).toBeVisible();
  const along = page.getByTestId("read-along").locator("audio");
  await expect(along).toHaveAttribute("data-media-context", "learn-after");
  await expect(along).toHaveAttribute("preload", "none");
  expect(await quiet(page)).toBe(true);
  expect(await noBrowserSpeedMenu(page)).toBe(true);
});

test("media rules · dialogue by ear: the partner's line is quiet and loads nothing until the learner starts it; replies are never scored, so the speed is the learner's own choice", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-speaking"); await openList(page, "dialogues");
  await page.getByRole("button", { name: "На слух" }).click();
  await page.getByRole("button", { name: /Kahvinkeittimen palauttaminen/ }).click();
  await page.getByRole("button", { name: "Пропустити й подивитися сценарій" }).click();
  await page.getByRole("button", { name: "Далі" }).click();
  const line = page.getByTestId("partner-by-ear").locator("audio");
  await expect(line).toHaveCount(1);
  expect(await quiet(page)).toBe(true);
  await expect(line).toHaveAttribute("data-media-context", "library");
  await expect(line).toHaveAttribute("preload", "none");
  await slowDownOutsideApp(page);
  expect(await rate(page)).toBe(0.5);
  await expect(page.getByText("Ikävä kuulla.")).toHaveCount(0);                                  // no text before the own reply, unless asked for
});

test("media rules · form to meaning by ear: quiet until started, the answers stay closed until the sentence sounds, no text before the answer; a slower speed goes back to 1× and is said so; after the answer any speed is free", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-meaning");
  await page.getByRole("button", { name: "На слух" }).click();
  await page.locator('[data-opens="input:si-aika"]').click();
  await expect(page.locator("audio")).toHaveCount(1);
  await expect(page.locator("audio")).toHaveAttribute("data-media-context", "learn-task");
  expect(await quiet(page)).toBe(true);
  expect(await noBrowserSpeedMenu(page)).toBe(true);
  const answers = page.getByRole("group", { name: "Чи розмова з лікарем уже була?" }).getByRole("button");
  await slowDownOutsideApp(page);
  await expect.poll(() => rate(page)).toBe(1);
  await expect(page.getByTestId("input-normal-tempo")).toContainText("звичайному темпі");
  await expect(answers.first()).toBeDisabled();                                                  // a speed change is not listening
  await expect(page.getByText("Soitin lääkärille.")).toHaveCount(0);
  await started(page);
  await answers.first().click();
  await expect(page.locator("audio")).toHaveAttribute("data-media-context", "learn-after");
  await slowDownOutsideApp(page);
  expect(await rate(page)).toBe(0.5);
});

test("media rules · dictionary word by ear: quiet until started, no text and no way on before the sentence sounds; a slower speed goes back to 1× before the answer; afterwards the text, the forms and free speed", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-words");
  await page.getByRole("button", { name: /^Готові набори за темами/ }).click();
  await page.getByRole("button", { name: /^Житло та побут/ }).click();
  await page.getByRole("button", { name: "Позначити наступні 8" }).click();
  await page.getByRole("button", { name: "Додати: 8" }).click();
  await page.getByRole("button", { name: "Інші теми" }).click();
  await page.getByRole("button", { name: "До словника" }).click();
  await page.getByRole("button", { name: /^На слух/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Що ти чуєш?" })).toBeFocused();
  await expect(page.locator("audio")).toHaveCount(1);
  await expect(page.locator("audio")).toHaveAttribute("data-media-context", "learn-task");
  expect(await quiet(page)).toBe(true);
  expect(await noBrowserSpeedMenu(page)).toBe(true);
  const show = page.getByRole("button", { name: "Показати текст і значення" });
  await slowDownOutsideApp(page);
  await expect.poll(() => rate(page)).toBe(1);
  await expect(page.locator("main")).toContainText("До відповіді запис звучить у звичайному темпі");
  await expect(show).toBeDisabled();                                                              // a speed change is not listening
  await expect(page.locator("main")).not.toContainText("Kova musiikki");
  await started(page);
  await show.click();
  await expect(page.locator(".prompt")).toContainText("Kova musiikki häiritsee naapureita yöllä.");
  await expect(page.getByTestId("word-forms")).toContainText("minä häiritsen");
  await expect(page.locator("audio")).toHaveAttribute("data-media-context", "learn-after");
  await slowDownOutsideApp(page);
  expect(await rate(page)).toBe(0.5);
});

test("media rules · games: what a game says is quiet until started and goes back to 1× before the answer; every clue is there to hear again beside its text after it", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-games");
  await page.getByTestId("games-riddle").locator("summary").click();
  await page.getByTestId("games-riddle").locator("[data-opens]").first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Підказка 1 з 3" })).toBeFocused();
  await expect(page.locator("audio")).toHaveCount(1);
  await expect(page.locator("audio")).toHaveAttribute("data-media-context", "learn-task");
  expect(await quiet(page)).toBe(true);
  expect(await noBrowserSpeedMenu(page)).toBe(true);
  await slowDownOutsideApp(page);
  await expect.poll(() => rate(page)).toBe(1);
  for (const n of [2, 3]) { await page.getByRole("button", { name: "Ще підказка" }).click(); await expect(page.getByRole("heading", { level: 1, name: `Підказка ${n} з 3` })).toBeFocused(); }
  expect(await quiet(page)).toBe(true);
  await page.getByRole("button", { name: "Показати слово" }).click();
  await expect(page.locator("audio")).toHaveAttribute("data-media-context", "learn-after");
  await expect(page.getByRole("button", { name: /^Речення \d$/ })).toHaveCount(3);
  await expect(page.locator("main")).toContainText("Голос синтезовано");
  expect(await quiet(page)).toBe(true);
});

test("media rules · whole sentences and the base check: no recording before the own answer, then the sentence beside its key; a word by ear is quiet until started, has no way on before it sounds and goes back to 1× until every answer is given", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-sentences");
  await page.getByRole("button", { name: "Почати: 12 речень" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Речення 1 з 12" })).toBeVisible();
  await expect(page.locator("audio")).toHaveCount(0);
  await page.getByRole("button", { name: "Не знаю" }).click();
  await expect(page.locator("audio")).toHaveAttribute("data-media-context", "learn-after");
  expect(await quiet(page)).toBe(true);
  await page.goto("./");
  await openTile(page, "nav-base");
  await page.locator('[data-opens="sentences:gb-a"]').click();
  for (let n = 1; n <= 13; n++) {
    await expect(page.getByRole("heading", { level: 1, name: `Завдання ${n} з 18` })).toBeVisible();
    await expect(page.locator("audio")).toHaveCount(0);
    await page.getByRole("button", { name: "Пропустити", exact: true }).click();
  }
  await expect(page.locator("audio")).toHaveAttribute("data-media-context", "learn-task");
  expect(await quiet(page)).toBe(true);
  expect(await noBrowserSpeedMenu(page)).toBe(true);
  const next = page.getByRole("button", { name: "Далі", exact: true });
  await page.locator("#base-word").fill("xx");
  await expect(next).toBeDisabled();
  await slowDownOutsideApp(page);
  await expect.poll(() => rate(page)).toBe(1);
  await expect(page.locator("main")).toContainText("До відповіді запис звучить у звичайному темпі");
  await expect(next).toBeDisabled();                                                              // a speed change is not listening
  await started(page);
  await next.click();
  await expect(page.getByRole("heading", { level: 1, name: "Завдання 15 з 18" })).toBeVisible();
  await expect(next).toBeDisabled();
});

test("media rules · long and short sounds: quiet until started, the answers stay closed until the voice sounds; a slower speed goes back to 1× before the answer, because it would stretch the very sound asked about; after it other voices sound only from the learner's button", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-sounds");
  await page.locator('[data-opens^="sound:"]').first().click();
  await expect(page.locator("audio")).toHaveCount(1);
  await expect(page.locator("audio")).toHaveAttribute("data-media-context", "learn-task");
  expect(await quiet(page)).toBe(true);
  expect(await noBrowserSpeedMenu(page)).toBe(true);
  const answers = page.getByRole("group", { name: "Яке слово прозвучало?" }).getByRole("button");
  await slowDownOutsideApp(page);
  await expect.poll(() => rate(page)).toBe(1);
  await expect(page.locator("main")).toContainText("До відповіді запис звучить у звичайному темпі");
  await expect(answers.first()).toBeDisabled();                                                  // a speed change is not listening
  await started(page);
  await answers.first().click();
  const voices = page.getByTestId("voices");
  expect(await voices.locator("audio").evaluateAll(els => els.map(e => { const m = e as HTMLAudioElement; return [m.paused, m.autoplay, m.controls, m.preload, m.getAttribute("src")]; })))
    .toEqual([[true, false, false, "none", null]]);
});

test("media rules · one sentence in two voices: quiet until started, the answers stay closed until the voice sounds; a slower speed goes back to 1× before the answer; after it both voices sound only from the learner's button, slower when the learner asks", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-voices");
  await page.locator('[data-opens^="voices:"]').first().click();
  await expect(page.locator("audio")).toHaveCount(1);
  await expect(page.locator("audio")).toHaveAttribute("data-media-context", "learn-task");
  expect(await quiet(page)).toBe(true);
  expect(await noBrowserSpeedMenu(page)).toBe(true);
  const answers = page.locator("fieldset.choices-set").getByRole("button");
  await slowDownOutsideApp(page);
  await expect.poll(() => rate(page)).toBe(1);
  await expect(page.locator("main")).toContainText("До відповіді запис звучить у звичайному темпі");
  await expect(answers.first()).toBeDisabled();
  await started(page);
  await answers.first().click();
  expect(await quiet(page)).toBe(true);                                                          // the second voice waits for its own button
  await started(page);
  await page.getByLabel(/^Пропущені слова/).fill("en tiedä");
  await page.getByRole("button", { name: "Порівняти із записом" }).click();
  const voices = page.getByTestId("voices");
  expect(await voices.locator("audio").evaluateAll(els => els.map(e => { const m = e as HTMLAudioElement; return [m.paused, m.autoplay, m.controls, m.preload, m.getAttribute("src")]; })))
    .toEqual([[true, false, false, "none", null]]);
  await voices.getByLabel("Повільніше (0,75×)").check();                                          // promised before the answer, there after it
  await voices.getByRole("button", { name: "Усе речення: голос 2" }).click();
  await expect.poll(() => voices.locator("audio").evaluate(e => [(e as HTMLAudioElement).playbackRate, (e as HTMLAudioElement).preservesPitch])).toEqual([.75, true]);
});

test("media rules · short recordings: quiet until started, the answers cannot be handed in before the recording sounds; a slower speed goes back to 1× before the answer; one sentence again sounds only from the learner's button and stops by itself; with the key any speed is free", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-listening");
  await page.locator('[data-opens="briefs:all"]').click();
  await page.getByRole("list", { name: "Набори коротких записів" }).getByRole("button").first().click();
  await expect(page.locator("audio")).toHaveCount(1);
  await expect(page.locator("audio")).toHaveAttribute("data-media-context", "learn-task");
  expect(await quiet(page)).toBe(true);
  expect(await noBrowserSpeedMenu(page)).toBe(true);
  const check = page.getByRole("button", { name: "Перевірити", exact: true });
  await expect(check).toBeDisabled();
  await slowDownOutsideApp(page);
  await expect.poll(() => rate(page)).toBe(1);
  await expect(page.locator("main")).toContainText("До відповіді запис звучить у звичайному темпі");
  await expect(check).toBeDisabled();
  await started(page);
  await page.getByRole("radio").first().check();
  await check.click();
  const passages = page.locator("audio");
  expect(await passages.evaluateAll(els => els.length > 0 && els.every(e => { const m = e as HTMLAudioElement; return m.paused && !m.autoplay && !m.controls && m.preload === "none"; }))).toBe(true);
  await page.getByTestId("passage").first().click();
  await expect(page.getByRole("button", { name: /^Зупинити: / })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Зупинити: / })).toHaveCount(0, { timeout: 15_000 });    // at the end of its sentence
  const at = await passages.first().evaluate(e => { const m = e as HTMLAudioElement; return [m.paused, m.currentTime > 0, m.currentTime < m.duration]; });
  expect(at).toEqual([true, true, true]);
  await page.getByRole("button", { name: "Показати відповіді" }).click();
  await expect(page.locator("audio")).toHaveAttribute("data-media-context", "learn-after");
  expect(await quiet(page)).toBe(true);
  await slowDownOutsideApp(page);
  await expect.poll(() => rate(page)).toBe(0.5);                                                  // after the answer the speed is the learner's own
});

test("media rules · real Finnish: the recording is quiet until started, its answers cannot be handed in before it sounds; a slower speed goes back to 1× before the answer and is free after it", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-listening");
  await page.locator('[data-opens="real:all"]').click();
  await page.getByRole("list", { name: "Теми" }).getByRole("button").first().click();
  await expect(page.locator("main fieldset")).toHaveCount(2);                                           // the screen loads on demand
  await expect(page.locator("audio")).toHaveCount(0);                                             // a text comes first
  for (const q of await page.locator("main fieldset").all()) await q.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Перевірити", exact: true }).click();
  // Both first options may be right by chance: then there is no second try. Wait for the step that did open before choosing.
  const show = page.getByRole("button", { name: "Показати відповіді" }), on = page.getByRole("button", { name: /^Далі: / });
  await expect(show.or(on)).toBeVisible();
  if (await show.isVisible()) await show.click();
  await on.click();
  await expect(page.locator("audio")).toHaveCount(1);
  await expect(page.locator("audio")).toHaveAttribute("data-media-context", "learn-task");
  expect(await quiet(page)).toBe(true);
  expect(await noBrowserSpeedMenu(page)).toBe(true);
  const check = page.getByRole("button", { name: "Перевірити", exact: true });
  await expect(check).toBeDisabled();
  await slowDownOutsideApp(page);
  await expect.poll(() => rate(page)).toBe(1);
  await expect(page.locator("main")).toContainText("До відповіді запис звучить у звичайному темпі");
  await started(page);
  for (const q of await page.locator("main fieldset").all()) await q.getByRole("radio").first().check();
  await check.click();
  await expect(show.or(on)).toBeVisible();
  if (await show.isVisible()) await show.click();
  await expect(page.locator("audio")).toHaveAttribute("data-media-context", "learn-after");
  expect(await quiet(page)).toBe(true);
  await slowDownOutsideApp(page);
  await expect.poll(() => rate(page)).toBe(0.5);
});

test("media rules · told stories: quiet until started, the order cannot be handed in before the story sounds; a slower speed goes back to 1× before the answer; one place again sounds only from the learner's button and stops by itself; with the text any speed is free", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-speaking"); await page.locator('[data-opens="told:all"]').click();
  await page.locator("[data-opens^='told:ta-']").first().click();
  await expect(page.locator("audio")).toHaveCount(1);
  await expect(page.locator("audio")).toHaveAttribute("data-media-context", "learn-task");
  expect(await quiet(page)).toBe(true);
  expect(await noBrowserSpeedMenu(page)).toBe(true);
  const check = page.getByRole("button", { name: "Перевірити", exact: true });
  await expect(check).toBeDisabled();
  await slowDownOutsideApp(page);
  await expect.poll(() => rate(page)).toBe(1);
  await expect(page.locator("main")).toContainText("До відповіді історія звучить у звичайному темпі");
  await expect(check).toBeDisabled();
  await started(page);
  // The events as they are shown on the page: never the right order (told-stories.test.ts).
  for (let i = 0; i < 5; i++) await page.locator("[data-event]").nth(i).click();
  await check.click();
  const places = page.locator("audio");
  expect(await places.evaluateAll(els => els.length > 0 && els.every(e => { const m = e as HTMLAudioElement; return m.paused && !m.autoplay && !m.controls && m.preload === "none"; }))).toBe(true);
  await page.getByTestId("passage").first().click();
  await expect(page.getByRole("button", { name: /^Зупинити: / })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Зупинити: / })).toHaveCount(0, { timeout: 15_000 });    // at the end of its sentence
  await page.getByRole("button", { name: "Показати порядок" }).click();
  await expect(page.locator("audio")).toHaveAttribute("data-media-context", "learn-after");
  expect(await quiet(page)).toBe(true);
  await slowDownOutsideApp(page);
  await expect.poll(() => rate(page)).toBe(0.5);                                                  // after the answer the speed is the learner's own
});

test("media rules · phone call: silent until the learner calls; each line sounds once, at 1×, without controls, and stops at the own turn; nothing of its text is shown before it was asked for again", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-speaking"); await page.locator('[data-opens="calls:all"]').click();
  await page.locator("[data-opens^='calls:pc-']").first().click();
  const line = page.locator("audio");
  await expect(line).toHaveCount(1);
  await expect(line).toHaveAttribute("data-media-context", "learn-task");
  expect(await line.evaluate(e => { const m = e as HTMLAudioElement; return [m.paused, m.autoplay, m.controls, m.preload, m.currentSrc]; })).toEqual([true, false, false, "none", ""]);
  await page.getByRole("button", { name: /Подзвонити/ }).click();
  await expect.poll(() => line.evaluate(e => (e as HTMLAudioElement).src)).toMatch(/\.ogg$/);
  await slowDownOutsideApp(page);
  await expect.poll(() => rate(page)).toBe(1);
  await expect(page.locator(".call-now")).toHaveAttribute("data-line", "mine", { timeout: 20_000 });       // it ends by itself, and only then is it the learner's turn
  expect(await line.evaluate(e => (e as HTMLAudioElement).paused)).toBe(true);
  await expect(page.getByTestId("call-line-text")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Прочитати репліку" })).toHaveCount(0);
});

test("media rules · speaking task: no sample answer exists before the own one is there; then it stays quiet until started, beside its text, and any speed is the learner's own", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-speaking"); await page.locator('[data-opens="taskspeak:all"]').click();
  await page.locator("[data-opens^='taskspeak:yt-']").first().click();
  await page.locator(".task-marks input").nth(1).check();
  await page.locator("[name=tt-to]").first().check();
  await page.getByRole("button", { name: "Перевірити", exact: true }).click();
  await page.getByRole("button", { name: "Далі: відповідати", exact: true }).click();
  await expect(page.locator("audio")).toHaveCount(0);
  await page.getByRole("button", { name: "Почати відповідь" }).click();
  await page.getByRole("button", { name: "Готово", exact: true }).click();
  await expect(page.locator(".own-row").first()).toBeVisible();
  for (const row of await page.locator(".own-row").all()) await row.getByLabel("Є", { exact: true }).check();
  await page.getByRole("button", { name: "Далі", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Слабша відповідь" })).toBeVisible();
  await expect(page.locator("audio")).toHaveCount(0);
  await page.locator("fieldset input").nth(0).check();
  await page.locator("fieldset input").nth(1).check();
  await page.getByRole("button", { name: "Перевірити", exact: true }).click();
  await expect(page.locator("audio")).toHaveCount(1);
  await expect(page.locator("audio")).toHaveAttribute("data-media-context", "learn-after");
  expect(await quiet(page)).toBe(true);
  await slowDownOutsideApp(page);
  await expect.poll(() => rate(page)).toBe(0.5);
});

test("media rules · training with a clock: no possible answer can be heard while the learner speaks or looks through the own answers; then it stays quiet until started, beside its text", async ({ page }) => {
  await page.goto("./");
  await page.getByTestId("nav-yki").click();
  await page.getByTestId("yki-speaking").click();
  await page.getByTestId("yki-step-timedtalk").click();
  await page.locator('[data-time="0"]').click();
  for (let k = 0; k < 4; k++) {
    await expect(page.getByRole("heading", { level: 1, name: `Завдання ${k + 1} з 4` })).toBeVisible();
    await expect(page.locator("audio")).toHaveCount(0);
    await page.getByRole("button", { name: "Говорити зараз" }).click();
    await page.getByRole("button", { name: "Готово", exact: true }).click();
  }
  await expect(page.getByRole("heading", { level: 1, name: "Що є у твоїх відповідях?" })).toBeVisible();
  await expect(page.locator("audio")).toHaveCount(0);
  for (const row of await page.getByRole("radiogroup").all()) await row.getByLabel("Є", { exact: true }).check();
  await page.getByRole("button", { name: "Далі", exact: true }).click();
  await expect(page.locator("audio")).toHaveCount(1);
  await expect(page.locator("audio")).toHaveAttribute("data-media-context", "learn-after");
  expect(await quiet(page)).toBe(true);
});

test("media rules · echo player: one phrase at a time, only from the learner's button; nothing plays or loads before", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-media");
  const echo = page.getByTestId("echo-numbers_1_24");
  await echo.locator("summary").click();
  await expect(echo.getByRole("button", { name: "Слухати фразу" })).toBeVisible();
  expect(await echo.locator("audio").evaluateAll(els => els.map(e => { const m = e as HTMLAudioElement; return [m.paused, m.autoplay, m.controls, m.preload]; })))
    .toEqual([[true, false, false, "none"]]);                                                      // no own take yet; no controls: only the learner's button
});

test("strategic audio notes in the delayed listening check: own notes while listening (not support, answers stay scored), back next to the keys, never stored", async ({ page }) => {
  await page.clock.install({ time: T0 });
  await page.goto("./");
  await openLesson(page);
  await started(page);
  await page.getByRole("button", { name: "До питань" }).click();
  await answerLesson(page);
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/Самостійні відповіді записано окремо/)).toBeVisible();

  await page.clock.setFixedTime(DAY7);
  await page.goto("./");
  await page.getByRole("button", { name: "Пройти" }).click();
  await page.locator(".skill-lines li", { hasText: "Аудіювання" }).getByRole("button", { name: "Пройти перевірку дня 7" }).click();
  await page.locator("details.audio-notes summary").click();
  await page.getByLabel(/^Коли/).fill("tiistaina");
  await started(page);
  for (let i = 0; i < 20 && await page.getByText(/Питання \d+ з \d+/).count(); i++) {
    await page.locator('input[name="skq"]').first().check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await expect(page.getByText("Перевірку збережено на цьому пристрої.")).toBeVisible();
  await expect(page.getByTestId("audio-notes-back")).toContainText("tiistaina");          // back for self-comparison
  await expect(page.getByText(/збережено без оцінки/)).toHaveCount(0);                  // notes are not support: still scored
  const stored = await page.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]))));
  expect(stored).not.toContain("tiistaina");                                            // never stored
});

test("media rules · listening twice: silent until started, without controls and always at 1×; one listening counts only at its end, and there is no text, key or replay between the two", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-listening"); await page.locator('[data-opens="twice:all"]').click();
  await page.locator("[data-opens^='twice:tl-']").first().click();
  await expect(page.locator("audio")).toHaveCount(0);                                            // nothing can sound before the pace is chosen
  await page.getByRole("button", { name: /^У своєму темпі/ }).click();
  const sound = page.locator("audio"), box = page.getByTestId("listen-once");
  await expect(sound).toHaveCount(1);
  await expect(sound).toHaveAttribute("data-media-context", "learn-task");
  expect(await sound.evaluate(e => { const m = e as HTMLAudioElement; return [m.paused, m.autoplay, m.controls, m.preload]; })).toEqual([true, false, false, "none"]);
  const next = page.getByRole("button", { name: "Далі: слухати вдруге" });
  await expect(next).toBeDisabled();
  await box.getByRole("button", { name: /^Почати запис/ }).click();
  await expect.poll(() => sound.evaluate(e => (e as HTMLAudioElement).paused)).toBe(false);
  await slowDownOutsideApp(page);
  await expect.poll(() => rate(page)).toBe(1);                                                    // as in the exam: only the usual speed
  await expect(next).toBeDisabled();
  await sound.evaluate(e => { (e as HTMLAudioElement).pause(); e.dispatchEvent(new Event("ended")); });
  await expect(box).toHaveAttribute("data-state", "heard");
  await expect(box.getByRole("button")).toHaveCount(0);
  await next.click();
  await expect(page.getByTestId("passage")).toHaveCount(0);
  await expect(page.getByText("У записі:")).toHaveCount(0);
  await expect(box.getByRole("button", { name: /^Слухати вдруге/ })).toBeVisible();
  expect(await quiet(page)).toBe(true);
});

test("media rules · agreeing: silent until the learner starts; each line sounds once, at 1×, without controls, and the next one only after the own answer and decision; the message of a long matter waits for its button too", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-speaking");
  await page.locator('[data-opens="deals:all"]').click();
  await page.locator('[data-opens="deals:dl-housing"]').click();
  const line = page.locator("audio");
  await expect(line).toHaveCount(1);
  await expect(line).toHaveAttribute("data-media-context", "learn-task");
  expect(await line.evaluate(e => { const m = e as HTMLAudioElement; return [m.paused, m.autoplay, m.controls, m.preload, m.currentSrc]; })).toEqual([true, false, false, "none", ""]);
  await page.getByRole("button", { name: /Почати розмову/ }).click();
  await expect.poll(() => line.evaluate(e => (e as HTMLAudioElement).src)).toMatch(/dl-housing-1-a\b.*\.ogg$/);
  await slowDownOutsideApp(page);
  await expect.poll(() => rate(page)).toBe(1);
  await expect(page.locator(".call-now")).toHaveAttribute("data-line", "mine", { timeout: 20_000 });
  expect(await line.evaluate(e => (e as HTMLAudioElement).paused)).toBe(true);
  await expect(page.getByTestId("deal-line-text")).toHaveCount(0);

  await page.goto("./");
  await openTile(page, "nav-speaking");
  await page.locator('[data-opens="matters:all"]').click();
  await page.locator('[data-opens="matters:mt-outing"]').click();
  await page.getByRole("button", { name: "Почати", exact: true }).click();
  await page.locator("input[name=matter-fits]").first().check();
  for (const box of await page.locator(".deal-fate").all()) await box.locator("input").first().check();
  await page.getByRole("button", { name: "Перевірити", exact: true }).click();
  await page.getByRole("button", { name: "Далі: повідомлення" }).click();
  const all = await page.locator("audio").evaluateAll(l => l.map(e => { const m = e as HTMLAudioElement; return [m.dataset["mediaContext"], m.paused, m.autoplay, m.preload]; }));
  expect(all.length).toBeGreaterThan(0);
  for (const a of all) expect(a).toEqual(["learn-task", true, false, "none"]);
});

test("media rules · first page: the short dialogue of real people waits for the visitor's press, with ordinary controls; the presentation beside it has no sound", async ({ page }) => {
  await page.goto("./");
  await expect(page.locator(".today")).toBeVisible();      // Home is whole: the link at its foot no longer moves under the pointer
  await page.getByTestId("open-about").click();
  const audio = page.locator("audio");
  await expect(audio).toHaveCount(1);
  await expect(audio).toHaveAttribute("data-media-context", "library");
  await page.getByTestId("reel-stage").scrollIntoViewIfNeeded();
  await expect(page.getByRole("button", { name: "Пауза" })).toBeVisible();
  expect(await audio.evaluate(e => { const m = e as HTMLAudioElement; return [m.paused, m.autoplay, m.controls]; })).toEqual([true, false, true]);
  await expect(page.locator("video")).toHaveCount(0);
});
