import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, openTile } from "./fixtures";

/**
 * fluency-432 / LEARN-10: the same opinion aloud three times with less time each round, then one minute on a new topic. With the
 * own consent each round is recorded in the tab only; the learner hears the longest stops, looks up the missing word and sees the
 * rounds side by side. The fake recorder gives real sound (a WAV of voice-like bursts), so the browser decodes it as it would a take.
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { mics: number; tracksStopped: number; takes: number; refuse?: boolean };
    w.mics = 0; w.tracksStopped = 0; w.takes = 0;
    // seconds of voice and of silence in turn: the third round has fewer and shorter stops than the first
    const plans = [[3, 2.5, 3, 0.3, 2, 1.2, 4], [4, 1.5, 4, 1, 4], [6, 0.8, 7], [4, 1.6, 4, 1, 3]];
    const wav = (plan: number[]) => {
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
      start() { this.state = "recording"; }
      stop() { this.state = "inactive"; this.ondataavailable?.({ data: wav(plans[w.takes++ % plans.length]!) }); setTimeout(() => this.onstop?.(), 0); }
    }
    Object.defineProperty(window, "MediaRecorder", { value: FakeRecorder, configurable: true });
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: {
      getUserMedia: async () => { if (w.refuse) throw new DOMException("no", "NotAllowedError"); w.mics++; return { getTracks: () => [{ stop() { w.tracksStopped++; } }] }; },
    } });
  });
});

async function openTellings(page: Page) {
  await page.goto("./");
  await openTile(page, "nav-practice");
  await page.getByRole("button", { name: /Моя думка/ }).click();
  await page.getByRole("button", { name: /^Картка 1 / }).click();
  await page.getByRole("textbox").fill("Mielestäni se ei ole helppoa, mutta harrastuksissa tutustuu ihmisiin.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Частково" }).click();
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByRole("textbox").fill("Uudessa kaupungissa kävisin kielikahvilassa.");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByRole("heading", { name: /Розповісти тричі, щоразу коротше/ })).toBeVisible();
}
const stop = (page: Page) => page.getByRole("button", { name: "Я закінчив(ла) раніше" }).click();
const consent = (page: Page) => page.getByLabel(/дозволяю записати мій голос лише в цій вкладці|Записувати й далі/);
const counts = (page: Page) => page.evaluate(() => { const w = window as unknown as { mics: number; tracksStopped: number }; return [w.mics, w.tracksStopped]; });
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const saved = (page: Page) => page.evaluate(() => new Promise<{ all: string; told: { taskId: string; status: string; response: string }[] }>(done => {
  const req = indexedDB.open("hospodar-yki:web:v1");
  req.onsuccess = () => {
    const get = req.result.transaction("learner").objectStore("learner").get("current");
    get.onsuccess = () => { req.result.close(); done({ all: JSON.stringify(get.result), told: (get.result?.state?.diagnostics ?? []).filter((d: { taskId: string }) => d.taskId.includes("fluency-432")) }); };
  };
}));

test("fluency-432: after consent every round is heard again — its long stops, the missing word for «Мій словник», the rounds side by side, then a new topic; no sound and no counts are stored", async ({ page }) => {
  await openTellings(page);
  await consent(page).check();
  await page.getByRole("button", { name: "Почати перший раунд" }).click();
  await expect(page.getByTestId("fluency-timer")).toContainText("Іде запис");
  await expect(page.getByRole("heading", { name: "Раунд 1 з 3" })).toBeFocused();
  await expect(page.getByText("Onko Suomessa helppo tutustua uusiin ihmisiin?").last()).toBeVisible();   // the question stays, no model beside it
  await stop(page);
  expect(await counts(page)).toEqual([1, 1]);                                                  // the microphone is released

  await expect(page.getByText("Дві найдовші зупинки.")).toBeVisible();
  const stops = page.locator(".stops li");
  await expect(stops).toHaveCount(2);
  await expect(stops.first()).toContainText("0:03 — тиша 2,5 с");                              // the longest first; 0,3 s is not a stop
  await expect(page.getByText(/Тиша: 1[3-6] с на хвилину/)).toBeVisible();
  await stops.first().getByRole("button", { name: "Послухати: зупинка на 0:03" }).click();
  await expect(stops.first().getByRole("button", { name: /Зупинити/ })).toBeVisible();         // the place really plays
  await stops.first().getByRole("button", { name: /Зупинити/ }).click();
  expect(await serious(page)).toEqual([]);

  await page.getByLabel(/Якого слова бракувало/).fill("скаржитися");                            // found by its Ukrainian meaning
  const found = page.getByRole("list", { name: "Знайдено в застосунку" });
  await expect(found.getByRole("listitem").first()).toContainText("valittaa");
  await found.getByRole("button", { name: /Додати у словник/ }).first().click();
  await expect(found.getByText("Є в «Моєму словнику».").first()).toBeVisible();
  await page.getByLabel(/Якого слова бракувало/).fill("скнара");                            // unknown to the app: the own entry
  await page.getByLabel("Знайди його у своєму словнику й запиши фінською").fill("saituri");
  await page.getByRole("button", { name: "Додати у словник", exact: true }).click();
  await expect(page.getByText("Додано: saituri")).toBeVisible();

  await page.getByRole("button", { name: "Наступний раунд (90 с)" }).click();
  await expect(page.getByTestId("fluency-timer")).toContainText(/1:(30|29)/);
  await stop(page);
  await expect(page.locator(".stops li")).toHaveCount(2);
  await page.getByRole("button", { name: "Наступний раунд (60 с)" }).click();
  await stop(page);

  await expect(page.getByRole("heading", { name: "Раунди поруч" })).toBeFocused();
  await expect(page.locator(".pause-strip")).toHaveCount(3);
  const silence = async () => (await page.getByText(/Тиша: \d+ с на хвилину/).allInnerTexts()).map(t => Number(/Тиша: (\d+)/.exec(t)![1]));
  const [one, , three] = await silence();
  expect(three!).toBeLessThan(one!);
  await expect(page.locator("main")).not.toContainText(/бал|рівень B|правильно/i);             // numbers beside each other, never a verdict
  expect(await serious(page)).toEqual([]);
  await page.getByLabel("Легше").check();
  await page.getByRole("button", { name: "Зберегти", exact: true }).click();
  await expect(page.getByTestId("fluency-done")).toContainText("Записи й паузи зникнуть");

  await page.getByRole("button", { name: "Почати нову тему (60 с)" }).click();
  await expect(page.getByRole("heading", { name: "Нова тема, одна хвилина" })).toBeFocused();
  await expect(page.getByText("Onko parempi asua kaupungin keskustassa vai lähiössä?")).toBeVisible();   // another theme, unseen
  await stop(page);
  await expect(page.getByTestId("fluency-new-done")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Поруч із першим раундом" })).toBeVisible();
  await expect(page.locator(".pause-strip")).toHaveCount(2);                                   // round 1 and the new topic on one scale

  const { all, told } = await saved(page);
  expect(told.map(d => [d.taskId, d.status])).toEqual([["opinion-001-fluency-432", "ungraded"], ["opinion-001-fluency-432-new-topic", "ungraded"]]);
  expect(told[0]!.response).toContain("3 round(s) recorded and heard again in the tab, no sound stored");
  expect(told[0]!.response).not.toMatch(/pause|silence|тиша/i);
  expect(all).not.toMatch(/blob:|audio\/|RIFF/);
});

test("fluency-432: withdrawing the consent removes the rounds at once; a refused microphone says so and the telling goes on without it", async ({ page }) => {
  await openTellings(page);
  await consent(page).check();
  await page.getByRole("button", { name: "Почати перший раунд" }).click();
  await stop(page);
  await expect(page.getByLabel("Твій запис: раунд 1")).toBeVisible();
  await consent(page).uncheck();
  await expect(page.getByLabel("Твій запис: раунд 1")).toHaveCount(0);
  await page.evaluate(() => { (window as unknown as { refuse: boolean }).refuse = true; });
  await consent(page).check();
  await page.getByRole("button", { name: "Наступний раунд (90 с)" }).click();
  await expect(page.getByRole("alert")).toContainText("Мікрофон недоступний");
  await expect(consent(page)).not.toBeChecked();
  await expect(page.getByTestId("fluency-timer")).toHaveCount(0);                              // no time runs while nothing happens
  await page.getByRole("button", { name: "Наступний раунд (90 с)" }).click();
  await expect(page.getByTestId("fluency-timer")).not.toContainText("Іде запис");
  await stop(page);
  await page.getByRole("button", { name: "Завершити на цьому" }).click();
  await page.getByLabel("Так само").check();
  await page.getByRole("button", { name: "Зберегти", exact: true }).click();
  await expect(page.getByTestId("fluency-done")).toContainText("Мовлення не записувалося");
  expect((await saved(page)).told[0]!.response).toContain("not recorded; 2 round(s)");
});

test("«Розбір твого тексту» comes in the instant before a press: it stands there before the finger is down, never between the press and the release", async ({ page }) => {
  await page.addInitScript(() => {                                                             // the check of the text answers only when the test says so
    const w = window as unknown as { answer: () => void; held: number }, held: (() => void)[] = [], Real = window.Worker;
    w.held = 0; w.answer = () => { for (const f of held.splice(0)) f(); };
    window.Worker = class extends Real {
      set onmessage(f: ((e: MessageEvent) => void) | null) { this.addEventListener("message", e => { w.held++; held.push(() => f?.(e)); }); }
    };
  });
  await openTellings(page);
  const begin = page.getByRole("button", { name: "Почати перший раунд" });
  await page.waitForFunction(() => (window as unknown as { held: number }).held > 0);
  await begin.scrollIntoViewIfNeeded();
  // seen in WebKit in CI on 29.12.2026: the result was let in with nothing pressed, and drawn a task later, when something was
  const [atPress, after] = await begin.evaluate(async el => {
    (window as unknown as { answer: () => void }).answer();
    for (let i = 0; i < 50; i++) await Promise.resolve();                                      // the promises of the check, and no task of the browser
    el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    const top = () => el.getBoundingClientRect().top, atPress = top();
    await new Promise(done => setTimeout(done, 300));
    return [atPress, top()];
  });
  expect(after).toBe(atPress);
  await expect(page.getByRole("heading", { name: "Розбір твого тексту" })).toBeVisible();
});

test("«Розбір твого тексту» comes late, just as a button below it is pressed: nothing moves until the finger is up, and the press counts", async ({ page }) => {
  await page.addInitScript(() => {                                                             // the check of the text answers only when the test says so
    const w = window as unknown as { answer: () => void; held: number }, held: (() => void)[] = [], Real = window.Worker;
    w.held = 0; w.answer = () => { for (const f of held.splice(0)) f(); };
    window.Worker = class extends Real {
      set onmessage(f: ((e: MessageEvent) => void) | null) { this.addEventListener("message", e => { w.held++; held.push(() => f?.(e)); }); }
    };
  });
  await openTellings(page);
  const look = page.getByRole("heading", { name: "Розбір твого тексту" }), begin = page.getByRole("button", { name: "Почати перший раунд" });
  await page.waitForFunction(() => (window as unknown as { held: number }).held > 0);
  await begin.scrollIntoViewIfNeeded();
  await expect(look).toHaveCount(0);
  const before = (await begin.boundingBox())!;
  await page.mouse.move(before.x + before.width / 2, before.y + 4);                            // near its upper edge: a small shift is enough to miss it
  await page.mouse.down();
  await page.evaluate(() => (window as unknown as { answer: () => void }).answer());
  await page.waitForTimeout(300);
  expect(await begin.boundingBox()).toEqual(before);
  await page.mouse.up();
  await expect(page.getByTestId("fluency-timer")).toBeVisible();                               // the round has begun
  await expect(look).toBeVisible();                                                            // and the result is there at once after it
});

test("fluency-432 on a slow device: the controls under a round come once its pauses are counted, so nothing moves under the finger; a browser that never answers keeps nobody waiting", async ({ page }) => {
  await page.addInitScript(() => {                                                             // the recording is read only when the test says so
    const w = window as unknown as { read?: () => void }, decode = OfflineAudioContext.prototype.decodeAudioData;
    OfflineAudioContext.prototype.decodeAudioData = async function (this: OfflineAudioContext, bytes: ArrayBuffer) { await new Promise<void>(go => { w.read = go; }); return decode.call(this, bytes); };
  });
  await openTellings(page);
  await consent(page).check();
  const read = async () => { await page.waitForFunction(() => !!(window as unknown as { read?: () => void }).read); await page.evaluate(() => { const w = window as unknown as { read?: () => void }; w.read!(); delete w.read; }); };
  const next = page.getByRole("button", { name: /Наступний раунд/ }), save = page.getByRole("button", { name: "Зберегти", exact: true });
  await page.getByRole("button", { name: "Почати перший раунд" }).click();
  await stop(page);
  await expect(page.getByText("Рахую паузи…")).toBeVisible();
  await expect(next).toHaveCount(0);
  await expect(consent(page)).toHaveCount(0);
  await read();
  await expect(page.locator(".stops li")).toHaveCount(2);
  await expect(consent(page)).toBeChecked();
  await next.click();
  await stop(page);
  await read();
  await next.click();
  await stop(page);
  await expect(page.getByRole("heading", { name: "Раунди поруч" })).toBeFocused();
  await expect(save).toHaveCount(0);                                                           // the third round is never read here
  await expect(save).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/Паузи не пораховано/)).toBeVisible();
});

test("fluency-432 at 320 px: every step of the three tellings fits without sideways scroll", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openTellings(page);
  const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await fits();
  await consent(page).check();
  for (const name of ["Почати перший раунд", "Наступний раунд (90 с)", "Наступний раунд (60 с)"]) {
    await page.getByRole("button", { name }).click();
    await fits();
    await stop(page);
    await expect(page.locator(".pause-strip").first()).toBeVisible();
    await fits();
  }
});
