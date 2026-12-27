import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, startRehearsal, type Page, openExam } from "./fixtures";

/**
 * Nobody is there to rate the learner's speech and writing (R04, TZ-EXAM-16), so after a finished simulation: the own recording
 * is written down part by part and broken down like a text (LEARN-10, uncertainty-aware-asr); a person can rate it in a form
 * that is loaded back; a ready request can be copied. None of it exists inside the attempt, and the app names no level itself.
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const wav = (plan: number[]) => {                                               // seconds of voice and of silence in turn
      const rate = 16_000, sound: number[] = [];
      plan.forEach((s, i) => { for (let n = 0; n < s * rate; n++) sound.push(i % 2 ? 0 : 0.4 * (((n / rate) % 0.22) < 0.16 ? 1 : 0.25) * Math.sin(2 * Math.PI * 180 * n / rate)); });
      const v = new DataView(new ArrayBuffer(44 + sound.length * 2)), text = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
      text(0, "RIFF"); v.setUint32(4, 36 + sound.length * 2, true); text(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); text(36, "data"); v.setUint32(40, sound.length * 2, true);
      sound.forEach((x, i) => v.setInt16(44 + i * 2, (x + (Math.random() - 0.5) * 0.001) * 32_000, true));
      return new Blob([v.buffer], { type: "audio/wav" });
    };
    class FakeRecorder {
      state = "inactive"; mimeType = "audio/wav"; ondataavailable: ((e: { data: Blob }) => void) | null = null; onstop: (() => void) | null = null;
      static isTypeSupported(m: string) { return m.startsWith("audio/wav"); }
      start() { this.state = "recording"; }
      stop() { this.state = "inactive"; this.ondataavailable?.({ data: wav([3, 1, 4, 2, 5]) }); setTimeout(() => this.onstop?.(), 0); }
    }
    Object.defineProperty(window, "MediaRecorder", { value: FakeRecorder, configurable: true });
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) } });
    const w = window as unknown as { heard: string[]; refuse?: boolean; SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
    w.heard = [];
    class FakeRecognition {
      /** The real one closes the page in a Chromium without the on-device part: the app must never ask. */
      static available() { w.heard.push("asked about the device"); return Promise.resolve("available"); }
      lang = ""; maxAlternatives = 1; continuous = false; interimResults = false; onresult: ((e: object) => void) | null = null; onerror: ((e: object) => void) | null = null; onend: (() => void) | null = null;
      start() {
        w.heard.push(this.lang);
        if (w.refuse) { setTimeout(() => { this.onerror?.({ error: "network" }); this.onend?.(); }, 20); return; }
        setTimeout(() => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: "sopisiko perjantai" }, { transcript: "sopisiko perjantaina" }, { transcript: "Sopisiko perjantai." }].slice(0, this.maxAlternatives), { isFinal: true })] }), 20);
      }
      stop() { setTimeout(() => this.onend?.(), 0); }
      abort() {}
    }
    w.SpeechRecognition = FakeRecognition; w.webkitSpeechRecognition = FakeRecognition;
  });
});
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => `${v.id}: ${v.nodes.map(n => n.target.join(" ")).join(", ")}`);
const wide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

async function speak(page: Page, only: "speaking" | "both") {
  await page.goto("./");
  await openExam(page);
  for (const s of only === "speaking" ? ["Читання", "Аудіювання", "Письмо"] : ["Читання", "Аудіювання"]) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
  await startRehearsal(page);
  if (only === "both") {
    await expect(page.getByText("Tehtävä 1 / 2")).toBeVisible();
    await page.getByRole("textbox").fill("Hei! Minä haluan uusi kurssi. Terveisin Oleh");
    await page.getByRole("button", { name: "Seuraava" }).click();
  }
  await expect(page.getByText(only === "both" ? "Tehtävä 2 / 2" : "Tehtävä 1 / 1")).toBeVisible();
  await page.getByLabel(/Зберігати мої голосові записи/).check();
  await expect(page.getByText("Tallennettu.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Nauhoita vastaus" }).click();
  await expect(page.getByText("Nauhoitus käynnissä.")).toBeVisible();
  await page.waitForTimeout(150);
  await page.getByRole("button", { name: /Lopeta nauhoitus/ }).click();
  await expect(page.getByText(/Запис збережено лише на цьому пристрої й перевірено/)).toBeVisible();
  for (const id of ["speech-text", "helper-request", "rater-package", "exam-text-check"]) await expect(page.getByTestId(id)).toHaveCount(0);   // EXAM-11: nothing of it inside the attempt
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeVisible();
}

test("own speech as text (LEARN-10): after the attempt the recording is heard part by part and written down, then broken down as speech; dictation only on an own tick; nothing is stored or called a level", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await speak(page, "speaking");
  const box = page.getByTestId("speech-text");
  await box.getByRole("button", { name: "Моє мовлення — текстом" }).click();
  await expect(box.getByRole("heading", { name: "Твоє мовлення текстом" })).toBeFocused();
  await expect(box).toHaveAttribute("data-ready", "yes");
  await expect(box).toContainText("Частина 1 з 2.");                                          // 3 s + 4 s fit one part, 5 s are the next
  await expect(box.getByRole("button", { name: "Послухати частину: 1 з 2" })).toBeVisible();
  await box.getByRole("button", { name: "Наступна" }).click();
  await expect(box).toContainText("Частина 2 з 2.");
  await expect(box.getByRole("button", { name: "Наступна" })).toBeDisabled();
  const text = box.getByLabel(/Що ти сказав\(ла\)/), go = box.getByRole("button", { name: "Розібрати", exact: true });
  await expect(go).toBeDisabled();
  await text.fill("Moi mä oon Oleh, mä menen työ joka aamu");

  const talk = box.getByTestId("dictation");
  await talk.locator("summary").click();
  await expect(talk).toContainText("Google");                                                 // where the voice goes is said before the tick
  await expect(talk.getByRole("button", { name: "Диктувати" })).toBeDisabled();
  expect(await page.evaluate(() => (window as unknown as { heard: string[] }).heard)).toEqual([]);
  await talk.getByLabel(/Дозволяю службі розпізнавання/).check();
  await talk.getByRole("button", { name: "Диктувати" }).click();
  await expect(text).toHaveValue("Moi mä oon Oleh, mä menen työ joka aamu sopisiko perjantai");
  await expect(talk.getByTestId("unsure").getByRole("listitem")).toHaveText(["perjantai або perjantaina"]);   // where the browser itself hesitated
  await expect(talk.getByTestId("unsure")).toContainText("Це не помилка");
  await talk.getByRole("button", { name: "Готово" }).click();
  await expect(talk.getByRole("button", { name: "Диктувати" })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { heard: string[] }).heard)).toEqual(["fi-FI"]);
  await page.evaluate(() => { (window as unknown as { refuse: boolean }).refuse = true; });
  await talk.getByRole("button", { name: "Диктувати" }).click();
  await expect(talk.getByRole("alert")).toContainText("Потрібен інтернет");
  await expect(text).toHaveValue(/sopisiko perjantai$/);                                       // what was written stays

  await go.click();
  const result = box.getByTestId("speech-result");
  await expect(result).toBeFocused();
  await expect(result).toContainText("Сказано 11 слів за 15 секунд; 2 паузи від пів секунди, разом 3 секунди.");
  const check = box.getByTestId("speech-check");
  await expect(check).toHaveAttribute("data-ready", "yes");
  await expect(check.locator('[data-rule="where-to"]')).toContainText("työ");
  await expect(check.locator("[data-rule]")).toHaveCount(1);                                   // «mä oon» is relaxed speech, no mistake
  await expect(check).toContainText("це не оцінка й не рівень");
  expect(await wide(page)).toBeLessThanOrEqual(0);
  expect(await serious(page)).toEqual([]);
  const all = await page.evaluate(async () => { const out: string[] = []; for (const { name } of await indexedDB.databases()) await new Promise<void>(done => { const q = indexedDB.open(name!); q.onsuccess = () => {
    const db = q.result, stores = [...db.objectStoreNames]; if (!stores.length) { db.close(); done(); return; } const tx = db.transaction(stores); for (const s of stores) { const g = tx.objectStore(s).getAll(); g.onsuccess = () => out.push(JSON.stringify(g.result)); } tx.oncomplete = () => { db.close(); done(); }; }; }); return out.join(""); });
  expect(all).not.toContain("menen työ");
});

test("a person's rating (TZ-EXAM-16): one file with the answers, the recording only when ticked, and a form; the saved review comes back to its answers as that person's opinion and stays after a reload", async ({ page, context }) => {
  await speak(page, "both");
  const box = page.getByTestId("rater-package"), save = box.getByRole("button", { name: "Завантажити файл для оцінювання" });
  const file = async () => { const [d] = await Promise.all([page.waitForEvent("download"), save.click()]); return readFileSync(await d.path(), "utf8"); };
  expect(await file()).not.toContain("data:audio");                                            // the voice stays unless it is ticked
  await box.getByLabel(/Додати 1 запис мого голосу/).check();
  const html = await file();
  expect(html).toContain('<audio controls src="data:audio/wav;base64,');

  const rater = await context.newPage();
  await rater.setContent(html);
  await expect(rater.locator("section")).toHaveCount(2);
  await expect(rater.locator("input:checked")).toHaveCount(0);
  await rater.locator("#rater").fill("Maija");
  const writing = rater.locator("section").nth(0), speaking = rater.locator("section").nth(1);
  await expect(writing).toContainText("Minä haluan uusi kurssi.");
  await writing.getByLabel("osittain · частково").check();
  await writing.getByLabel("3", { exact: true }).check();
  await writing.getByLabel(/Mitä korjata ensin/).fill("Kerro, miksi kirjoitat. <b>Uuden</b> kurssin.");
  await speaking.getByLabel("4", { exact: true }).check();
  const [d] = await Promise.all([rater.waitForEvent("download"), rater.getByRole("button", { name: /Tallenna palaute/ }).click()]);
  const review = readFileSync(await d.path(), "utf8");
  await expect(rater.locator("#text")).toBeVisible();                                          // the same as text, when a file cannot be saved
  await rater.close();

  await box.getByLabel(/Отримав\(ла\) відгук/).setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from('{"a":1}') });
  await expect(box.getByRole("alert")).toContainText("Це не файл відгуку");
  // A slow device draws a frame before the line is on the page: here the next frames come at once, so a focus that waits for one is lost.
  await page.evaluate(() => {
    const frame = window.requestAnimationFrame;
    let early = 30;
    window.requestAnimationFrame = f => { if (early-- <= 0) return frame(f); queueMicrotask(() => f(performance.now())); return 0; };
  });
  await box.getByLabel(/Отримав\(ла\) відгук/).setInputFiles({ name: "review.json", mimeType: "application/json", buffer: Buffer.from(review) });
  await expect(page.getByTestId("rater-loaded")).toBeFocused();
  await expect(page.getByTestId("rater-loaded")).toContainText("Це думка людини, а не результат YKI.");
  const notes = page.getByTestId("rater-note");
  await expect(notes).toHaveCount(2);
  await expect(notes.first()).toContainText("Maija");
  await expect(notes.first()).toContainText("Завдання виконано частково; рівень, на думку цієї людини: 3.");
  await expect(notes.first()).toContainText("<b>Uuden</b> kurssin.");                          // plain text, never markup
  await expect(page.getByTestId("exam-points").locator("[data-skill=speaking]")).toContainText("рівень, на думку людини: 4");
  expect(await serious(page)).toEqual([]);
  await page.reload();
  await openExam(page);
  await expect(page.getByTestId("rater-note")).toHaveCount(2);
  await box.getByRole("button", { name: "Прибрати відгук" }).click();
  await expect(page.getByTestId("rater-note")).toHaveCount(0);
});

test("a ready request to a helper outside the app: the task, the own text and what to ask; the app sends nothing and calls a named level a guess", async ({ page }) => {
  const outside: string[] = [];
  page.on("request", r => { if (!/^(http:\/\/127\.0\.0\.1|data:|blob:)/.test(r.url())) outside.push(r.url()); });
  await speak(page, "both");
  const help = page.getByTestId("helper-request");
  await expect(help).toHaveCount(1);                                                           // the written answer; the spoken one has no text here
  await help.locator("summary").click();
  await expect(help).toContainText("Застосунок нічого не надсилає");
  await expect(help).toContainText("лише здогад");
  await expect(help.getByLabel("Увесь запит")).toHaveValue(/Minä haluan uusi kurssi\.[^]*$/);
  await expect(help.getByLabel("Увесь запит")).toHaveValue(/не називай рівень/);
  expect(await serious(page)).toEqual([]);
  expect(outside).toEqual([]);
});
