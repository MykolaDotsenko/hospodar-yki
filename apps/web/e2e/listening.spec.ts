import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, goOn, openList, openTile } from "./fixtures";
import { readFileSync } from "node:fs";
import { charsPerLine, allQuests, throughSecondListen } from "./helpers.ts";

const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const startedPlaying = (page: Page) => page.locator("audio").evaluate(a => a.dispatchEvent(new Event("playing")));
async function open(page: Page) {
  await page.goto("./");
  await openTile(page, "nav-listening"); await openList(page, "recordings");
  await page.getByRole("list", { name: "Аудіозаписи" }).getByRole("button", { name: /Kun verkkokaupan tilaus meni pieleen/ }).click();
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
}
async function answerAll(page: Page) {
  for (let i = 0; i < 4; i++) {
    // Every change of question is visible ONLY after the IndexedDB checkpoint ACK.
    await expect(page.getByText(`Питання ${i + 1} з 4`)).toBeVisible();
    await page.locator('input[name="lq"]').first().check();
    await page.getByRole("button", { name: "Відповісти" }).click();
    if (i < 3) await expect(page.getByText(`Питання ${i + 2} з 4`)).toBeVisible();
    else await throughSecondListen(page);
  }
}

test("IV-REQ-04: learner-started audio first; no text or key before answering; keys then transcript+subtitles; scored", async ({ page }) => {
  await open(page);
  expect(await page.locator("audio").evaluate(a => (a as HTMLAudioElement).autoplay || !(a as HTMLAudioElement).paused)).toBe(false);
  await expect(page.getByText(/синтетичний голос, один диктор/)).toBeVisible();
  await page.getByRole("button", { name: "До питань" }).click();
  await expect(page.getByRole("alert")).toContainText("Спершу прослухай");
  await startedPlaying(page);
  await page.getByRole("button", { name: "До питань" }).click();
  await expect(page.getByRole("heading", { name: "Головне: про що це?" })).toBeVisible();
  await expect(page.locator(".transcript")).toHaveCount(0);
  await expect(page.locator(".learning-cue")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Відкинути чернетку" })).toBeVisible();                     // no key seen yet: may discard
  expect(await serious(page)).toEqual([]);
  await answerAll(page);
  await expect(page.getByRole("heading", { name: "Що вийшло" })).toBeVisible();
  await expect(page.locator(".learning-cue").first()).toHaveText("Takin väri");
  // a miss names the own choice beside the key; a hit names only the key
  const rows = await page.locator("ol.skill-lines > li").allInnerTexts();
  expect(rows.some(r => r.includes("Ще не так"))).toBe(true);
  for (const r of rows) expect(r.includes("Ще не так") ? /твоя відповідь: \S.* · ключ: \S/.test(r) : !r.includes("твоя відповідь")).toBe(true);
  await expect(page.getByRole("button", { name: "Відкинути чернетку" })).toHaveCount(0);                    // keys shown: no restart
  await expect(page.getByTestId("no-discard")).toBeVisible();
  await expect(page.locator("audio track")).toHaveCount(0);
  await page.getByRole("button", { name: /Послухати ще раз із текстом/ }).click();
  await expect(page.locator(".transcript")).toContainText("Sofia oli tilannut");
  await expect(page.locator("audio track[kind=subtitles]")).toHaveCount(1);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/Самостійні відповіді записано окремо/)).toBeVisible();
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByTestId("skill-totals").locator("> li", { hasText: "Аудіювання" })).toContainText("з 4 перевірених відповідей правильні; 0 без оцінки");
});

test("a recording listened to again is practice: no second «Правильно» first answer, a repeat note, and the scored count stays the first listen (LE-01)", async ({ page }) => {
  const listenOnce = async () => {
    await open(page);
    await startedPlaying(page);
    await page.getByRole("button", { name: "До питань" }).click();
    await answerAll(page);
    await page.getByRole("button", { name: "Зберегти результат" }).click();
  };
  const listeningLine = async () => {
    await page.goto("./");
    await page.getByRole("button", { name: "Мій прогрес" }).click();
    return page.getByTestId("skill-totals").locator("> li", { hasText: "Аудіювання" });
  };
  await listenOnce();
  await expect(page.getByText(/Самостійні відповіді записано окремо/)).toBeVisible();
  const first = (await (await listeningLine()).innerText()).match(/(\d+) з 4 перевірених відповідей правильні; 0 без оцінки/);
  expect(first).not.toBeNull();

  await page.goto("./");
  await openTile(page, "nav-listening"); await openList(page, "recordings");
  await page.getByRole("list", { name: "Аудіозаписи" }).getByRole("button", { name: /Kun verkkokaupan tilaus meni pieleen/ }).click();
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await startedPlaying(page);
  await page.getByRole("button", { name: "До питань" }).click();
  await expect(page.getByTestId("ls-repeat")).toContainText("цього разу відповіді — повторення, без балу");
  await answerAll(page);
  await expect(page.locator("ol.skill-lines > li strong", { hasText: /^Правильно$/ })).toHaveCount(0);
  await expect(page.locator("ol.skill-lines > li").first()).toContainText("Повторення: на це питання ти вже відповідав(ла) — без балу.");
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/Це повторення: відповіді збережено без балу/)).toBeVisible();
  await expect(await listeningLine()).toContainText(`${first![1]} з 4 перевірених відповідей правильні; 4 без оцінки`);
});

test("mediation after listening: explain what you heard to a friend without Finnish; recording stays to replay, no transcript, no model, ungraded", async ({ page }) => {
  await open(page);
  await expect(page.getByRole("button", { name: /Українською — другові/ })).toHaveCount(0);   // only after the own listening work is saved
  await startedPlaying(page);
  await page.getByRole("button", { name: "До питань" }).click();
  await answerAll(page);
  await expect(page.getByRole("button", { name: /Українською — другові/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/Самостійні відповіді записано окремо/)).toBeVisible();

  await expect(page.getByRole("heading", { name: /Поясни комусь, що ти почув/ })).toBeVisible();
  await page.getByRole("button", { name: "Українською — другові, який не розуміє фінської" }).click();
  await expect(page.locator(".transcript")).toHaveCount(0);                                    // relay what was heard, not a text to read
  expect(await page.locator("audio").evaluate(a => (a as HTMLAudioElement).autoplay || !(a as HTMLAudioElement).paused)).toBe(false);
  await expect(page.locator("audio")).toHaveCount(1);                                          // the same recording, learner-started replay
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Зберегти пояснення" }).click();
  await expect(page.getByRole("alert")).toContainText("Спершу напиши");
  await page.getByLabel("Твоє пояснення українською").fill("Софія замовила куртку онлайн, прийшла не того кольору; повернути можна через пункт видачі.");
  await page.getByLabel("Хто або що?").check();
  await page.getByLabel("Що людині треба зробити?").check();
  await page.getByRole("button", { name: "Зберегти пояснення" }).click();
  await expect(page.getByTestId("mediation-done")).toContainText("без оцінки");
  expect(await page.locator("main").innerText()).not.toMatch(/\d\s*%|рівень|бал:/);

  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  // The relay is kept as ungraded listening evidence; the four checked answers stay exactly as they were.
  await expect(page.getByTestId("skill-totals").locator("> li", { hasText: "Аудіювання" })).toContainText("з 4 перевірених відповідей правильні; 1 без оцінки");
});

test("the fairy tale read by a person: its text comes after the answers as whole paragraphs, without the marks of its plain-text edition, with explained words", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await openTile(page, "nav-listening"); await openList(page, "recordings");
  await page.getByRole("button", { name: /Todellinen prinsessa/ }).click();
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await startedPlaying(page);
  await page.getByRole("button", { name: "До питань" }).click();
  await expect(page.locator(".transcript")).toHaveCount(0);
  await answerAll(page);
  await page.getByRole("button", { name: /Послухати ще раз із текстом/ }).click();
  const text = page.locator(".transcript");
  await expect(text).toContainText("Oli kerran prinssi, joka tahtoi puolisokseen prinsessaa, mutta ei hän olisi huolinut kuin todellisesta prinsessasta.");
  await expect(text).not.toContainText(/_|--|PRINSESA/);
  await text.locator(".gloss-term", { hasText: /^herneen$/ }).click();
  const box = page.getByTestId("gloss-box");
  await expect(box.getByRole("status")).toHaveText("herneen — горошину");
  await box.getByRole("button", { name: "Словникова форма" }).click();
  await expect(box).toContainText("Словникова форма: herne — горошина, горох");
});

test("glosses in a listening transcript: none before the own answers, not even in the support transcript; after them one meaning at a time, the dictionary form on request, a draft label only while unchecked, and the answers stay independent", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await expect(page.locator(".gloss-term")).toHaveCount(0);
  await startedPlaying(page);
  await page.getByRole("button", { name: "До питань" }).click();
  await expect(page.locator(".gloss-term")).toHaveCount(0);
  await answerAll(page);
  await expect(page.locator(".gloss-term")).toHaveCount(0);                                        // the keys first, the words with the text
  await page.getByRole("button", { name: /Послухати ще раз із текстом/ }).click();
  const terms = page.locator(".transcript .gloss-term");
  await expect(terms).toHaveCount(8);
  await expect(page.getByTestId("gloss-box")).toHaveAttribute("data-open", "false");
  await expect(page.getByText(/Переклади слів — чернетка/)).toHaveCount(0);                    // editor-checked glosses (owner decision 19.12.2026): no draft label
  // A word high in the long transcript: its meaning shows at once at the bottom of the phone screen.
  await terms.first().click();
  const box = page.getByTestId("gloss-box");
  await expect(box).toHaveAttribute("data-open", "true");
  await expect(box.getByRole("status")).toHaveText("kokotaulukon — таблицю розмірів");
  const rect = (await box.boundingBox())!;
  expect(rect.y + rect.height).toBeLessThanOrEqual(844 + 1);
  expect(rect.y).toBeGreaterThan(0);
  await box.getByRole("button", { name: "Словникова форма" }).click();
  await expect(box).toContainText("Словникова форма: kokotaulukko — таблиця розмірів");
  await terms.nth(3).click();                                                                       // one meaning at a time
  await expect(box.getByRole("status")).toHaveText("varastossa — на складі");
  await expect(box).not.toContainText("Словникова форма:");                                        // the next word opens without its form
  await expect(terms.first()).toHaveAttribute("aria-expanded", "false");
  await expect(terms.nth(3)).toHaveAttribute("aria-expanded", "true");
  expect(await serious(page)).toEqual([]);
  await terms.nth(3).click();
  await expect(box).toHaveAttribute("data-open", "false");
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/Самостійні відповіді записано окремо/)).toBeVisible();          // a gloss after the answers changes none of them
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByTestId("skill-totals").locator("> li", { hasText: "Аудіювання" })).toContainText("з 4 перевірених відповідей правильні; 0 без оцінки");

  // The transcript as support before the answers carries no glosses: the words come only after the own answers.
  await page.goto("./");
  await openTile(page, "nav-listening");
  await openList(page, "recordings");
  await page.getByRole("list", { name: "Аудіозаписи" }).getByRole("button", { name: /Muuttunut bussireitti/ }).click();
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await page.getByRole("button", { name: "Показати текст (підтримка)" }).click();
  await expect(page.locator(".transcript")).toBeVisible();
  await expect(page.locator(".gloss-term")).toHaveCount(0);
  await expect(page.getByTestId("gloss-box")).toHaveCount(0);
});

test("support before answering (transcript) is allowed for accessibility but saved ungraded", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Показати текст (підтримка)" }).click();
  await expect(page.locator(".transcript")).toContainText("Sofia oli tilannut");
  await expect(page.getByText(/З підтримкою відповіді зберігаються без оцінки/)).toBeVisible();
  await page.getByRole("button", { name: "До питань" }).click();
  await answerAll(page);
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/збережено без оцінки/)).toBeVisible();
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByTestId("skill-totals").locator("> li", { hasText: "Аудіювання" })).toContainText("0 з 0 перевірених відповідей правильні; 4 без оцінки");
});

test("slower speed keeps pitch and marks the attempt as supported", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "0,75× (підтримка)" }).click();
  await expect.poll(() => page.locator("audio").evaluate(a => [(a as HTMLAudioElement).playbackRate, (a as HTMLAudioElement).preservesPitch])).toEqual([0.75, true]);
  await expect(page.getByText(/З підтримкою відповіді зберігаються без оцінки/)).toBeVisible();
});

test("strategic audio notes: optional own notes while listening and answering, back next to the keys; answers stay independent and scored", async ({ page }) => {
  await open(page);
  await expect(page.locator("details.audio-notes")).toBeVisible();
  await page.locator("details.audio-notes summary").click();
  await page.getByLabel(/Коли\?/).fill("lauantaina");
  await page.getByLabel(/Що відбувається/).fill("väärä väri, palautus");
  expect(await serious(page)).toEqual([]);
  await startedPlaying(page);
  await page.getByRole("button", { name: "До питань" }).click();
  await expect(page.getByLabel(/Коли\?/)).toHaveValue("lauantaina");                          // in view while answering
  await answerAll(page);
  await expect(page.getByTestId("audio-notes-back")).toContainText("lauantaina");
  await expect(page.getByTestId("audio-notes-back")).toContainText("väärä väri, palautus");
  await expect(page.locator("details.audio-notes")).toHaveCount(0);                           // notes are not editable after the answers
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/Самостійні відповіді записано окремо/)).toBeVisible();          // own notes are not "support"
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByTestId("skill-totals").locator("> li", { hasText: "Аудіювання" })).toContainText("з 4 перевірених відповідей правильні; 0 без оцінки");
});

test("saved theme recording (CURATED-09): a place's notice is a listening lesson; text and the slower recording only after the answers", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "place-travel");
  await (await allQuests(page)).getByRole("button", { name: /Аудіювання · Junamatkan muutokset/ }).click();
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await expect(page.getByText(/синтетичний голос, один диктор/)).toBeVisible();
  await expect(page.getByRole("group", { name: "Інший темп запису" })).toHaveCount(0);           // not during the task
  await expect(page.locator(".transcript")).toHaveCount(0);
  await startedPlaying(page);
  await page.getByRole("button", { name: "До питань" }).click();
  for (let i = 0; i < 2; i++) {
    await expect(page.getByText(`Питання ${i + 1} з 2`)).toBeVisible();
    await page.locator('input[name="lq"]').first().check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await throughSecondListen(page);
  await page.getByRole("button", { name: /Послухати ще раз із текстом/ }).click();
  await expect(page.locator(".transcript")).toContainText("Matkustajatiedote");
  const normal = await page.locator("audio").getAttribute("src");
  // «Послухати, де це сказано» counts the seconds of the recording that is playing: the slower one says it later.
  const replay = page.getByRole("button", { name: /Послухати, де це сказано/ });
  const seconds = async () => (await replay.allInnerTexts()).map(t => Number(/з (\d+) с/.exec(t)![1]));
  const atNormal = await seconds();
  expect(atNormal).toHaveLength(2);
  await page.getByRole("button", { name: /Повільніший запис \(0,87×\)/ }).click();
  await expect(page.locator("audio")).not.toHaveAttribute("src", normal!);                       // the pre-recorded slower version
  await expect(page.locator("audio")).toHaveAttribute("src", /scaffold_slow/);
  const atSlow = await seconds();
  atSlow.forEach((t, i) => expect(Math.abs((t + 1) - (atNormal[i]! + 1) / 0.87), `answer ${i + 1}`).toBeLessThan(2.2));   // whole seconds, rounded down
  expect(Math.max(...atSlow)).toBeGreaterThan(Math.max(...atNormal));
  const last = atSlow.indexOf(Math.max(...atSlow));
  await replay.nth(last).click();                                                                // real playback of the slower file
  await expect.poll(() => page.locator("audio").evaluate(a => (a as HTMLAudioElement).currentTime)).toBeGreaterThanOrEqual(atSlow[last]! - 0.1);
  expect(await page.locator("audio").evaluate(a => (a as HTMLAudioElement).currentTime)).toBeLessThan(atSlow[last]! + 8);
  await page.locator("audio").evaluate(a => (a as HTMLAudioElement).pause());
  await page.getByRole("button", { name: "Звичайний запис" }).click();
  expect(await seconds()).toEqual(atNormal);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/Самостійні відповіді записано окремо/)).toBeVisible();          // scored: no help before answering
});

test("evidence-guided-listening: only in the review after the answers, the transcript marks where each answer is said and a button replays from about that place", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-listening");
  await openList(page, "recordings");
  await page.getByRole("list", { name: "Аудіозаписи" }).getByRole("button", { name: /Digituki kirjastossa/ }).click();
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await startedPlaying(page);
  await page.getByRole("button", { name: "До питань" }).click();
  await expect(page.getByTestId("answer-places")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Послухати, де це сказано/ })).toHaveCount(0);
  for (let i = 0; i < 3; i++) {                                                                   // the open question is not in the mission
    await expect(page.getByText(`Питання ${i + 1} з 3`)).toBeVisible();
    await page.locator('input[name="lq"]').first().check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await throughSecondListen(page);
  await expect(page.getByTestId("answer-places")).toHaveCount(0);                                 // keys first, places only with the text
  await page.getByRole("button", { name: /Послухати ще раз із текстом/ }).click();
  const marks = page.getByTestId("answer-places").locator("mark");
  await expect(marks).toHaveCount(3);
  // At desktop width the transcript keeps the measure of long Finnish text (~70 characters a line), not the panel's full width.
  expect(await charsPerLine(page, ".prompt.transcript")).toBeLessThanOrEqual(75);
  expect((await marks.allInnerTexts()).map(t => /питання (\d)/.exec(t)![1]).sort()).toEqual(["1", "2", "3"]);
  const replay = page.getByRole("button", { name: /Послухати, де це сказано \(приблизно з \d+ с\)/ });
  await expect(replay).toHaveCount(3);
  // No real playback in CI, and an engine may not decode the file: record the seek the button asks for.
  await page.locator("audio").evaluate(a => {
    let t = 0;
    Object.defineProperty(a, "currentTime", { configurable: true, get: () => t, set: (v: number) => { t = v; } });
    (a as HTMLAudioElement).play = () => Promise.resolve();
  });
  const label = await replay.nth(2).innerText();
  const sec = Number(/з (\d+) с/.exec(label)![1]);
  expect(sec).toBeGreaterThan(0);
  await replay.nth(2).click();
  expect(Math.round(await page.locator("audio").evaluate(a => (a as HTMLAudioElement).currentTime))).toBe(sec);
  expect(await serious(page)).toEqual([]);
});

test("where it is said, theme recordings: after the answers both questions of a dialogue are marked in its text, and the replay starts one second before the measured start of that sentence", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const measured = (JSON.parse(readFileSync(new URL("../../../assets/audio/tts/harri/sentence-starts.json", import.meta.url), "utf8")) as
    { lessons: Record<string, { starts: [number, number, string][] }> }).lessons["01-mina-ja-taustani-dialogue"]!.starts;
  const script = (JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/audio-training/index.json", import.meta.url), "utf8")) as
    { lessons: { id: string; transcript_fi: string }[] }).lessons.find(l => l.id === "01-mina-ja-taustani-dialogue")!.transcript_fi;
  // The sentence that holds each quote, found in the script itself: «Muutin tänne…» and «Kurssin jälkeen…».
  const startOf = (sentence: string) => measured.find(s => s[0] === script.indexOf(sentence))![1];
  const expected = [startOf("Muutin tänne kesällä"), startOf("Kurssin jälkeen meillä")].map(t => Math.floor(t) - 1);
  await page.goto("./");
  await openTile(page, "nav-listening"); await openList(page, "recordings");
  await page.getByRole("button", { name: /Ensimmäinen päivä kurssilla/ }).first().click();
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await startedPlaying(page);
  await page.getByRole("button", { name: "До питань" }).click();
  await expect(page.getByTestId("answer-places")).toHaveCount(0);                                 // nothing before the own answers
  for (let i = 0; i < 2; i++) {
    await expect(page.getByText(`Питання ${i + 1} з 2`)).toBeVisible();
    await page.locator('input[name="lq"]').first().check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await throughSecondListen(page);
  await page.getByRole("button", { name: /Послухати ще раз із текстом/ }).click();
  const marks = page.getByTestId("answer-places").locator("mark");
  await expect(marks).toHaveCount(2);
  await expect(marks.nth(0)).toContainText("Muutin tänne kesällä työn takia");
  await expect(marks.nth(1)).toContainText("meillä on pieni keskusteluryhmä kirjastossa torstaisin");
  const replay = page.getByRole("button", { name: /Послухати, де це сказано \(приблизно з \d+ с\)/ });
  await expect(replay).toHaveCount(2);
  expect((await replay.allInnerTexts()).map(t => Number(/з (\d+) с/.exec(t)![1]))).toEqual(expected);
  expect(expected[1]).toBeGreaterThan(expected[0]!);
  await page.locator("audio").evaluate(a => {
    let t = 0;
    Object.defineProperty(a, "currentTime", { configurable: true, get: () => t, set: (v: number) => { t = v; } });
    (a as HTMLAudioElement).play = () => Promise.resolve();
  });
  await replay.nth(1).click();
  expect(Math.round(await page.locator("audio").evaluate(a => (a as HTMLAudioElement).currentTime))).toBe(expected[1]);
  expect(await serious(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("listening list: a clip length a learner can picture («24 с», «2 хв 24 с»), never a decimal minute; the noun agrees with the number", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-listening"); await openList(page, "recordings");
  const list = page.getByRole("list").filter({ has: page.getByRole("button", { name: /Kun verkkokaupan tilaus meni pieleen/ }) }).first();
  await expect(list.locator("small").nth(5)).toBeVisible();                                     // the list has come: the page loads it when it is opened
  const rows = await list.locator("small").allInnerTexts();
  for (const r of rows) {
    expect(r).not.toMatch(/\d\.\d\s*хв/);                                                       // no «0.4 хв»
    expect(r).toMatch(/(\d+ хв( \d+ с)?|\d+ с) · \d+ (питання|питань)/);
    const n = Number(/(\d+) (питання|питань)/.exec(r)![1]);
    expect(r).toContain(n >= 5 && n <= 20 ? `${n} питань` : `${n} питання`);
  }
});

test("first answers are honest evidence: the options are shown in a fixed per-question order, not the file order — «always the first option» is no longer «always right»; the key counts wherever it stands; the player says how long the recording is", async ({ page }) => {
  await open(page);
  // The player loads nothing ahead (preload="none"), so its own clock reads 0:00 until played: the length is said beside it.
  await expect(page.getByTestId("audio-length")).toHaveText("2 хв 23 с");
  await startedPlaying(page);
  await page.getByRole("button", { name: "До питань" }).click();
  // In the file the key of every question of this lesson is its first option.
  const shownFirst: string[] = [];
  for (let i = 0; i < 4; i++) {
    await expect(page.getByText(`Питання ${i + 1} з 4`)).toBeVisible();
    shownFirst.push(await page.locator('input[name="lq"]').first().locator("xpath=..").innerText());
    await page.locator('input[name="lq"]').first().check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await throughSecondListen(page);
  const verdicts = await page.locator(".skill-lines li strong").allInnerTexts();
  expect(verdicts).toHaveLength(4);
  expect(verdicts.filter(v => v === "Правильно").length).toBeLessThan(4);                  // the old «all right» is gone
  // Each verdict follows the TEXT chosen: «Правильно» exactly where the first shown option is the key.
  const keys = await page.locator(".skill-lines li .learning-cue").allInnerTexts();
  shownFirst.forEach((chosen, i) => expect(verdicts[i]).toBe(chosen.trim() === keys[i]!.trim() ? "Правильно" : "Ще не так"));
});

/** The ends of the parts of «Muuttunut bussireitti», from its own subtitle file: cues 5, 7 and 10 (the fourth part runs to the end). */
const busPartEnds = (): number[] => {
  const raw = readFileSync(new URL("../../../assets/audio/long/b1/b1long-04-muuttunut-bussireitti.vtt", import.meta.url), "utf8");
  const ends = [...raw.matchAll(/--> (\d\d):(\d\d):(\d\d)\.(\d\d\d)/g)].map(m => Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000);
  return [ends[4]!, ends[6]!, ends[9]!];
};
/** The player reports this position (as a real playback would on its way): works the same in every browser, with no decoding. */
const reach = (page: Page, seconds: number) => page.locator("audio").evaluate((a, t) => {
  Object.defineProperty(a, "currentTime", { configurable: true, get: () => t, set: () => undefined });
  a.dispatchEvent(new Event("timeupdate"));
  delete (a as unknown as { currentTime?: number }).currentTime;
}, seconds);

test("listening in parts (UIO-02): chosen before the first answer; the recording stops at the end of a part and the question comes only then; no text or key before the answers; a reload keeps the place; the answers are independent and scored", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const [end1, end2, end3] = busPartEnds();
  await page.goto("./");
  await openTile(page, "nav-listening");
  await openList(page, "recordings");
  await page.getByRole("list", { name: "Аудіозаписи" }).getByRole("button", { name: /Muuttunut bussireitti/ }).click();
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  const mode = page.getByTestId("listen-mode");
  await expect(mode.getByRole("button", { name: "Увесь запис, потім питання" })).toHaveAttribute("aria-pressed", "true");   // the default is unchanged
  await expect(page.getByRole("button", { name: "До питань" })).toBeVisible();
  await mode.getByRole("button", { name: "Частинами: питання після кожної частини" }).click();
  await expect(page.getByRole("heading", { name: "Слухай: частина 1 з 4" })).toBeVisible();
  await expect(page.getByTestId("parts-note")).toContainText("Запис сам зупиниться наприкінці кожної частини");
  await expect(page.getByRole("button", { name: /^До питан/ })).toHaveCount(0);              // no question before the part
  await expect(page.locator(".transcript, .learning-cue, input[name=lq]")).toHaveCount(0);
  expect(await page.locator("audio").evaluate(a => (a as HTMLAudioElement).autoplay || !(a as HTMLAudioElement).paused)).toBe(false);   // learner-started
  expect(await serious(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  await page.getByRole("button", { name: "Слухати частину 1" }).click();
  await startedPlaying(page);
  await reach(page, end1! - 3);                                                               // still inside the part: nothing happens
  await expect(page.getByTestId("part-heard")).toHaveCount(0);
  await reach(page, end1! + 0.1);                                                             // the boundary: the player stops itself
  await expect(page.getByTestId("part-heard")).toHaveText("Частину 1 прослухано. Можна послухати її ще раз або відповісти на питання.");
  expect(await page.locator("audio").evaluate(a => (a as HTMLAudioElement).paused)).toBe(true);
  await expect(page.getByRole("button", { name: "Послухати частину ще раз" })).toBeVisible();
  await expect(mode).toBeVisible();                                                           // still before the first answer: the choice is open
  await page.getByRole("button", { name: "До питання" }).click();
  await expect(page.getByText("Питання 1 з 4")).toBeVisible();
  await expect(page.locator(".transcript, .learning-cue")).toHaveCount(0);
  await reach(page, end1! + 20);                                                              // playing ahead while answering comes back to the boundary
  expect(await page.locator("audio").evaluate(a => (a as HTMLAudioElement).paused)).toBe(true);
  await page.locator('input[name="lq"]').first().check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByRole("heading", { name: "Слухай: частина 2 з 4" })).toBeVisible();   // the recording goes on
  await expect(page.getByTestId("listen-mode")).toHaveCount(0);                               // the way of listening is fixed after an answer
  await expect(page.getByRole("button", { name: "До питання" })).toHaveCount(0);

  // A reload keeps the place: part 2, one answer given, nothing asked before its part.
  await page.reload();
  await openTile(page, "nav-listening"); await goOn(page);
  await expect(page.getByText("Незавершене аудіювання відновлено з цього пристрою.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Слухай: частина 2 з 4" })).toBeVisible();
  const ends = [end2!, end3!];
  for (let part = 2; part <= 4; part++) {
    await page.getByRole("button", { name: `Слухати частину ${part}` }).click();
    await startedPlaying(page);
    if (part < 4) await reach(page, ends[part - 2]! + 0.1);
    else {
      await expect(page.getByText("Це остання частина: запис дограє до кінця.")).toBeVisible();
      await page.locator("audio").evaluate(a => a.dispatchEvent(new Event("ended")));
    }
    await expect(page.getByTestId("part-heard")).toContainText(`Частину ${part} прослухано`);
    await page.getByRole("button", { name: "До питання" }).click();
    await expect(page.getByText(`Питання ${part} з 4`)).toBeVisible();
    await page.locator('input[name="lq"]').first().check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await throughSecondListen(page);
  await expect(page.locator(".skill-lines li")).toHaveCount(4);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/Самостійні відповіді записано окремо для аудіювання/)).toBeVisible();   // not «з підтримкою»
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByTestId("skill-totals").locator("> li", { hasText: "Аудіювання" })).toContainText("з 4 перевірених відповідей правильні; 0 без оцінки");
});

test("listening in parts: a real playback stops by itself in the pause after the part and keeps its position (Chromium decodes the recording)", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "real decoding of the OGG recording is checked where the browser build has the codec");
  const [end1] = busPartEnds();
  await page.goto("./");
  await openTile(page, "nav-listening");
  await openList(page, "recordings");
  await page.getByRole("list", { name: "Аудіозаписи" }).getByRole("button", { name: /Muuttunut bussireitti/ }).click();
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await page.getByTestId("listen-mode").getByRole("button", { name: /^Частинами/ }).click();
  await expect(page.getByRole("heading", { name: "Слухай: частина 1 з 4" })).toBeVisible();
  const audio = page.locator("audio");
  await audio.evaluate(a => { (a as HTMLAudioElement).muted = true; });
  await page.getByRole("button", { name: "Слухати частину 1" }).click();
  await expect.poll(() => audio.evaluate(a => (a as HTMLAudioElement).currentTime), { timeout: 15_000 }).toBeGreaterThan(0.5);   // it really plays
  await audio.evaluate((a, t) => { (a as HTMLAudioElement).currentTime = t; }, end1! - 1.5);                                         // jump close to the boundary
  await expect(page.getByTestId("part-heard")).toBeVisible({ timeout: 15_000 });
  const at = await audio.evaluate(a => ({ paused: (a as HTMLAudioElement).paused, t: (a as HTMLAudioElement).currentTime }));
  expect(at.paused).toBe(true);
  expect(at.t).toBeGreaterThanOrEqual(end1!);
  expect(at.t).toBeLessThan(end1! + 0.56);                                                     // inside the half-second pause, before the next sentence
});

test("a missed answer sends the ear back to its place first (IV-04, prompted-self-repair): that stretch plays and stops by itself, no text or key; a second choice, then the key with its quote; only the first answers count", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await startedPlaying(page);
  await page.getByRole("button", { name: "До питань" }).click();
  // the third shown option of question 1 and the first of the others: misses and hits as they fall
  const first: string[] = [];
  for (let i = 0; i < 4; i++) {
    await expect(page.getByText(`Питання ${i + 1} з 4`)).toBeVisible();
    const pick = page.locator('input[name="lq"]').first();
    first.push(await pick.locator("xpath=..").innerText());
    await pick.check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  const step = page.getByTestId("second-listen"), heading = page.locator("h1");
  await expect(heading).toHaveText(/^Послухай ще раз: питання \d$/);
  await expect(heading).toBeFocused();
  await expect(step).toContainText(/Ще не збігаються відповіді: \d|Одна відповідь ще не збігається/);
  await expect(step).toContainText("друга не оцінюється");
  const asked = Number((await heading.innerText()).match(/\d$/)![0]);
  await expect(step).toContainText(first[asked - 1]!.trim());                                       // the own first answer is named, and is no option any more
  await expect(page.locator('input[name="lq2"]')).toHaveCount(2);
  await expect(page.locator(".learning-cue, .transcript, audio track")).toHaveCount(0);
  await expect(step).not.toContainText("У записі");
  await expect(page.getByRole("button", { name: "Відкинути чернетку" })).toHaveCount(0);            // the learner knows what missed: no restart
  expect(await serious(page)).toEqual([]);
  // The place: from its start, not from the start of the recording; the player stops at its end.
  const audio = page.locator("audio");
  await audio.evaluate((a: HTMLAudioElement) => { a.muted = true; });
  await step.getByRole("button", { name: "Послухати це місце" }).click();
  await expect.poll(() => audio.evaluate((a: HTMLAudioElement) => !a.paused && a.currentTime > 5)).toBe(true);
  const from = await audio.evaluate((a: HTMLAudioElement) => a.currentTime);
  await expect(step.getByRole("button", { name: "Послухати це місце ще раз" })).toBeVisible();
  await expect.poll(() => audio.evaluate((a: HTMLAudioElement) => a.paused), { timeout: 40_000 }).toBe(true);
  const stopped = await audio.evaluate((a: HTMLAudioElement) => [a.currentTime, a.duration] as const);
  expect(stopped[0]).toBeGreaterThan(from + 1);
  expect(stopped[0]).toBeLessThan(stopped[1] - 5);
  // The choice being made and the step itself survive a reload.
  await page.locator('input[name="lq2"]').first().check();
  const second = (await page.locator('input[name="lq2"]').first().locator("xpath=..").innerText()).trim();
  await page.getByRole("button", { name: "Зберегти та вийти" }).click();
  await expect(page.getByRole("heading", { name: "Що сьогодні робимо?" })).toBeVisible();
  await page.reload();
  await openTile(page, "nav-listening"); await goOn(page);
  await expect(heading).toHaveText(`Послухай ще раз: питання ${asked}`);
  await expect(page.locator('input[name="lq2"]').first()).toBeChecked();
  await step.getByRole("button", { name: "Відповісти ще раз" }).click();
  const outcome = page.getByTestId("second-outcome");
  await expect(outcome).toBeFocused();                                                              // the form is gone: the focus is on what came out
  const key = (await outcome.locator(".learning-cue").innerText()).trim();
  await expect(outcome).toContainText(second === key ? "Тепер правильно." : "Знову ні.");
  await expect(outcome).toContainText("У записі: «");
  await expect(page.locator(".transcript")).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await step.getByRole("button", { name: /^Далі/ }).click();
  await expect(outcome).toHaveCount(0);                                                             // the next missed place, or the keys
  await throughSecondListen(page);
  const row = page.locator(".skill-lines li").nth(asked - 1);
  await expect(row).toContainText("Ще не так · твоя відповідь:");                                    // the first answer stays what it was
  if (second === key) await expect(row).toContainText("з другого разу на слух — правильно"); else await expect(row).not.toContainText("з другого разу");
  const hits = await page.locator(".skill-lines li strong", { hasText: "Правильно" }).count();
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/Самостійні відповіді записано окремо/)).toBeVisible();
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByTestId("skill-totals").locator("> li", { hasText: "Аудіювання" })).toContainText(`${hits} з 4 перевірених відповідей`);
});

test("starting the recording again while a question is open keeps the choice already made; only sending it moves on", async ({ page }) => {
  await open(page);
  await startedPlaying(page);
  await page.getByRole("button", { name: "До питань" }).click();
  await expect(page.getByText("Питання 1 з 4")).toBeVisible();
  const pick = page.locator('input[name="lq"]').nth(1);
  await pick.check();
  await startedPlaying(page);                                                                       // to make sure, before sending
  await expect(page.getByText("Чернетку підтверджено в сховищі пристрою.")).toBeVisible();
  await expect(pick).toBeChecked();
  await page.getByRole("button", { name: "Показати текст (підтримка)" }).click();
  await expect(page.locator(".transcript")).toBeVisible();
  await expect(pick).toBeChecked();
  await expect(page.getByText("Питання 1 з 4")).toBeVisible();
});
