import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page, openTile } from "./fixtures";

/**
 * «Розмова телефоном» (LEARN-10, negotiation-repair-dialogues, yki-constructive-alignment, pre-task-planning, spaced-retrieval):
 * the partner speaks, the learner answers at once and the call goes on; then what was agreed, the own answers heard again beside
 * possible ones, a change left as a message, and after seven days another call. The fake recorder gives real sound, so the browser
 * decodes it as it would a take. The partner's lines are ended by the test instead of being waited for.
 */
interface Turn { partner_fi: string; partner_uk: string; cue_uk: string; seconds: number; check_uk: string; model_fi: string }
interface Call { id: string; title_uk: string; incoming?: boolean; turns: Turn[]; notes: { prompt_fi: string; kind: string; answer_fi: string; evidence_fi: string }[] }
interface Set_ { id: string; title_uk: string; call: Call; after_uk: string; delayed_check: { call: Call } }
const { sets, frames } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/speaking/phone-calls-v1.json", import.meta.url), "utf8")) as { sets: Set_[]; frames: { fi: string }[] };
const set = sets.find(s => s.id === "pc-housing")!;
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true }).click();
const main = (page: Page) => page.locator("main");
const partner = (page: Page) => page.locator("audio[data-media-context=learn-task]");
const now = (page: Page) => page.locator(".call-now");
/** The partner's line is over: the own turn begins. */
const lineEnds = async (page: Page) => {
  await expect(now(page)).toHaveAttribute("data-line", "partner");
  await partner(page).evaluate(a => { (a as HTMLAudioElement).pause(); a.dispatchEvent(new Event("ended")); });
  await expect(now(page)).toHaveAttribute("data-line", "mine");
};
const mics = (page: Page) => page.evaluate(() => { const w = window as unknown as { mics: number; stopped: number; takes: number }; return [w.mics, w.stopped, w.takes]; });
const stored = (page: Page) => page.evaluate(() => new Promise<{ all: string; rows: { taskId: string; status: string; response: string }[]; attempts: { errorTags: string[] }[] }>(done => {
  const req = indexedDB.open("hospodar-yki:web:v1");
  req.onsuccess = () => {
    const get = req.result.transaction("learner").objectStore("learner").get("current");
    get.onsuccess = () => { req.result.close(); const s = get.result?.state; done({ all: JSON.stringify(get.result ?? null), rows: (s?.diagnostics ?? []).filter((d: { taskId: string }) => d.taskId.startsWith("pc-")), attempts: s?.attempts ?? [] }); };
  };
}));

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { mics: number; stopped: number; takes: number; refuse?: boolean };
    w.mics = 0; w.stopped = 0; w.takes = 0;
    // seconds of silence and of voice in turn: the first answer starts late, the others soon
    const plans = [[6, 3], [1, 3], [1, 2, 0.4, 2], [1, 3], [1, 3], [1, 2]];
    const wav = (plan: number[]) => {
      const rate = 16_000, sound: number[] = [];
      plan.forEach((s, i) => { for (let n = 0; n < s * rate; n++) sound.push(i % 2 === 0 ? 0 : 0.4 * (((n / rate) % 0.22) < 0.16 ? 1 : 0.25) * Math.sin(2 * Math.PI * 180 * n / rate)); });
      const v = new DataView(new ArrayBuffer(44 + sound.length * 2)), text = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
      text(0, "RIFF"); v.setUint32(4, 36 + sound.length * 2, true); text(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); text(36, "data"); v.setUint32(40, sound.length * 2, true);
      sound.forEach((x, i) => v.setInt16(44 + i * 2, (x + (Math.random() - 0.5) * 0.001) * 32_000, true));
      return new Blob([v.buffer], { type: "audio/wav" });
    };
    class FakeRecorder {
      state = "inactive"; mimeType = "audio/wav"; ondataavailable: ((e: { data: Blob }) => void) | null = null; onstop: (() => void) | null = null;
      start() { this.state = "recording"; }
      // A take that is thrown away (the line is asked for again) has no `onstop` left and is not one of the six.
      stop() { this.state = "inactive"; const kept = !!this.onstop; this.ondataavailable?.({ data: wav(kept ? plans[w.takes % plans.length]! : [0.2, 0.2]) }); if (kept) w.takes++; setTimeout(() => this.onstop?.(), 0); }
    }
    Object.defineProperty(window, "MediaRecorder", { value: FakeRecorder, configurable: true });
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: {
      getUserMedia: async () => { if (w.refuse) throw new DOMException("no", "NotAllowedError"); w.mics++; return { getTracks: () => [{ stop() { w.stopped++; } }] }; },
    } });
  });
});

async function openCall(page: Page, id = set.id) {
  await page.goto("./");
  await openTile(page, "nav-speaking");
  await page.locator('[data-opens="calls:all"]').click();
  await expect(heading(page, "Розмова телефоном")).toBeVisible();
  await page.locator(`[data-opens="calls:${id}"]`).click();
}
/** The six answers of a call, spoken; the partner's lines are ended at once. */
async function talk(page: Page, from = 0) {
  for (let i = from; i < 6; i++) {
    await lineEnds(page);
    await press(page, i === 5 ? "Готово, кінець розмови" : "Готово, слухаю далі");
  }
}
async function fillNotes(page: Page, call: Call, wrong: number | null = null) {
  for (const [i, n] of call.notes.entries()) await page.locator(`#call-n${i}`).fill(i === wrong ? "" : n.answer_fi);
}

test("phone call: the plan and the phrases before it, then each answer at once; the own voice is kept apart turn by turn, only in the tab; what was agreed, the own answers, then possible ones (LEARN-10, negotiation-repair-dialogues, pre-task-planning)", async ({ page }) => {
  const { call } = set;
  await openCall(page);
  await expect(heading(page, call.title_uk)).toBeFocused();
  const plan = main(page).locator(".call-plan li");
  await expect(plan).toHaveText(call.turns.map(t => t.cue_uk));
  await page.getByText("Фрази для телефону").click();
  await expect(main(page)).toContainText(frames[1]!.fi);
  for (const hidden of [call.turns[0]!.partner_fi, call.turns[1]!.partner_fi, call.turns[0]!.model_fi]) await expect(main(page)).not.toContainText(hidden);
  expect(await serious(page)).toEqual([]);
  await page.getByLabel(/дозволяю записати мій голос лише в цій вкладці/).check();
  expect(await mics(page)).toEqual([0, 0, 0]);                                                      // nothing is asked for before the call
  await press(page, /Подзвонити/);

  await expect(now(page)).toHaveText("Говорить співрозмовник");
  await expect(main(page)).toContainText("репліка 1 з 6");
  const ready = page.getByRole("button", { name: "Готово, слухаю далі", exact: true });
  await expect(ready).toHaveAttribute("aria-disabled", "true");
  await ready.click({ force: true });                                                                              // too early: the partner is still speaking
  await expect(main(page)).toContainText("репліка 1 з 6");
  await lineEnds(page);
  await expect(now(page)).toContainText("Іде запис");
  await expect(main(page)).toContainText(call.turns[0]!.cue_uk);
  await expect(main(page)).not.toContainText(call.turns[0]!.partner_fi);
  expect(await serious(page)).toEqual([]);

  // Asked again: the same line once more; only then can it be read, and the take of this turn starts over.
  await expect(page.getByRole("button", { name: "Прочитати репліку" })).toHaveCount(0);
  await press(page, "Попросити повторити");
  await lineEnds(page);
  await press(page, "Прочитати репліку");
  await expect(page.getByTestId("call-line-text")).toHaveText(call.turns[0]!.partner_fi);
  await expect(page.getByTestId("call-line-text")).toBeFocused();
  await press(page, "Готово, слухаю далі");
  await expect(page.getByTestId("call-line-text")).toHaveCount(0);
  await talk(page, 1);
  await expect(heading(page, "Про що домовлено?")).toBeFocused();
  await expect.poll(() => mics(page)).toEqual([1, 1, 6]);                                           // one microphone, let go after the last answer; six takes

  await fillNotes(page, call, 1);
  await press(page, "Перевірити");
  await expect(heading(page, "Послухай ці місця ще раз")).toBeFocused();
  await expect(page.getByTestId("passage")).toHaveCount(1);
  await expect(main(page)).not.toContainText(call.notes[1]!.evidence_fi);
  expect(await serious(page)).toEqual([]);
  await page.locator("#call-n1").fill(call.notes[1]!.answer_fi);
  await press(page, "Перевірити ще раз");

  await expect(heading(page, "Твої відповіді")).toBeFocused();
  await expect(main(page)).toContainText("З другого разу все правильно. У підсумку рахується лише перша спроба.");
  const own = main(page).locator("audio[controls]");
  await expect(own).toHaveCount(6);
  await expect(main(page)).toContainText("До першого слова: приблизно 6 с.");
  await expect(main(page)).toContainText("На одну з відповідей довелося довго чекати. Щоб виграти час, скажи: Hetkinen, mietin vähän.");
  await expect(main(page)).not.toContainText(call.turns[0]!.model_fi);                              // the own look first, the model after it
  expect(await serious(page)).toEqual([]);
  await press(page, "Показати приклади");
  await expect(page.getByRole("alert")).toHaveText("Познач кожну відповідь: так, частково чи ні.");
  for (const [i, f] of (await main(page).locator(".call-did").all()).entries()) await f.getByLabel(i === 2 ? "Частково" : "Так").check();
  await press(page, "Показати приклади");
  await expect(heading(page, "Можливі відповіді")).toBeFocused();
  await expect(main(page)).toContainText(call.turns[5]!.model_fi);
  await expect(own).toHaveCount(6);
  await press(page, "Далі: щось змінилося");

  await expect(heading(page, "Щось змінилося")).toBeFocused();
  await expect(main(page)).toContainText(set.after_uk);
  await press(page, "Завершити");
  await expect(page.getByRole("alert")).toHaveText("Спершу залиш повідомлення: вголос або письмово.");
  await page.locator("#call-after").fill("Hei, täällä Sasha Koval. Saan avaimet vasta maanantaina.");
  await press(page, "Завершити");
  await expect(heading(page, "Готово")).toBeFocused();
  const done = page.getByTestId("call-done");
  await expect(done).toContainText("Збережено на цьому пристрої.");
  await expect(done).toContainText("Почуто й записано правильно: 2 з 3. Сказано все, що треба, на твою думку: 5 з 6.");
  await expect(done).toContainText("новий дзвінок на цю тему, без плану");
  const s = await stored(page);
  expect(s.rows).toHaveLength(1);
  expect([s.rows[0]!.taskId, s.rows[0]!.status]).toEqual([call.id, "ungraded"]);
  expect(s.all).not.toMatch(/blob:|audio\/wav|RIFF/);                                               // no voice and no trace of it
  expect(await page.evaluate(() => localStorage.getItem("hospodar-yki:web:phone-calls-drafts:v1"))).toBeNull();
});

test("phone call: written answers go the same way; after a reload the call waits at its line and starts only from the learner's button, without the lost voice (LEARN-10, AC-40)", async ({ page }) => {
  await openCall(page, "pc-health");
  const { call } = sets.find(s => s.id === "pc-health")!;
  await page.getByLabel("Письмово").check();
  await expect(page.getByLabel(/лише в цій вкладці/)).toHaveCount(0);                               // nothing is recorded in a written call
  await press(page, /Подзвонити/);
  await lineEnds(page);
  const field = page.locator("#call-text");
  await expect(field).toBeFocused();
  await field.fill("Hei, hammastani särkee kovasti.");
  await press(page, "Готово, слухаю далі");
  await expect(field).toHaveValue("");
  await lineEnds(page);
  await field.fill("Se alkoi maanantaina");
  await page.reload();
  await openTile(page, "nav-speaking");
  await page.locator('[data-opens="calls:all"]').click();
  const row = page.locator('[data-opens="calls:pc-health"]');
  await expect(row).toContainText("незавершене");
  await row.click();
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  await expect(main(page)).toContainText("репліка 2 з 6");
  expect(await partner(page).evaluate(a => (a as HTMLAudioElement).paused)).toBe(true);
  await press(page, /Продовжити розмову/);
  await lineEnds(page);
  await expect(field).toHaveValue("Se alkoi maanantaina");
  for (let i = 1; i < 6; i++) {
    if (i > 1) { await lineEnds(page); await field.fill(call.turns[i]!.model_fi); }
    await press(page, i === 5 ? "Готово, кінець розмови" : "Готово, слухаю далі");
  }
  await fillNotes(page, call);
  await press(page, "Перевірити");
  await expect(heading(page, "Твої відповіді")).toBeFocused();
  await expect(main(page)).toContainText("Hei, hammastani särkee kovasti.");
  await expect(main(page).locator("audio[controls]")).toHaveCount(0);
  expect(await mics(page)).toEqual([0, 0, 0]);
});

test("phone call: with the practice window the call goes on by itself; a refused microphone does not stop it (yki-constructive-alignment)", async ({ page }) => {
  await page.clock.install();
  await openCall(page);
  await page.evaluate(() => { (window as unknown as { refuse: boolean }).refuse = true; });
  await page.getByLabel(/лише в цій вкладці/).check();
  await page.getByLabel(/Обмежити час/).check();
  await expect(main(page)).toContainText("Це навчальний час, а не правило іспиту.");
  await press(page, /Подзвонити/);
  await expect(page.getByRole("alert")).toContainText("Розмова йде без запису");
  await lineEnds(page);
  const seconds = set.call.turns[0]!.seconds;
  await expect(page.locator(".call-left")).toHaveText(`${seconds} с`);
  await page.clock.runFor((seconds - 5) * 1000);
  await expect(page.locator(".call-left")).toHaveText("5 с");
  await expect(main(page)).toContainText("репліка 1 з 6");
  await page.clock.runFor(5_500);
  await expect(main(page)).toContainText("репліка 2 з 6");
  await expect(now(page)).toHaveAttribute("data-line", "partner");                                  // the partner does not wait
  await expect(page.locator(".call-left")).toHaveCount(0);                                          // and the window does not run while they speak
});

test("phone call: after seven days another call of the same theme, with the goal alone: no plan, no phrases; its result stands apart (spaced-retrieval)", async ({ page }) => {
  test.setTimeout(90_000);
  await page.clock.setFixedTime(new Date("2026-12-23T10:00:00"));
  await openCall(page);
  await press(page, /Подзвонити/);
  await talk(page);
  await fillNotes(page, set.call);
  await press(page, "Перевірити");
  await expect(main(page)).toContainText("Запису цієї відповіді немає. Пригадай, що було сказано.");
  for (const f of await main(page).locator(".call-did").all()) await f.getByLabel("Так").check();
  await press(page, "Показати приклади");
  await press(page, "Далі: щось змінилося");
  await press(page, "Завершити без повідомлення");
  await expect(page.getByTestId("call-done")).toContainText("Почуто й записано правильно: 3 з 3.");
  await press(page, "До списку");
  await page.locator(`[data-opens="calls:${set.id}"]`).click();                                     // until then: the call met, written down
  await expect(main(page)).toContainText("Новий дзвінок на цю тему");
  await expect(main(page)).toContainText(set.call.turns[4]!.model_fi);
  await expect(main(page)).not.toContainText(set.delayed_check.call.title_uk);
  expect(await serious(page)).toEqual([]);

  await page.clock.setFixedTime(new Date("2026-12-30T10:00:00"));
  await page.goto("./");
  await openTile(page, "nav-speaking"); await page.locator('[data-opens="calls:all"]').click();
  await expect(page.locator(`[data-opens="calls:${set.id}"]`)).toContainText("сьогодні: новий дзвінок");
  await page.locator(`[data-opens="calls:${set.id}"]`).click();
  const next = set.delayed_check.call;
  await expect(heading(page, next.title_uk)).toBeFocused();
  await expect(main(page).locator(".call-plan")).toHaveCount(0);
  await expect(page.getByText("Фрази для телефону")).toHaveCount(0);
  await press(page, next.incoming ? /Відповісти на дзвінок/ : /Подзвонити/);
  await talk(page);
  await fillNotes(page, next, 0);
  await press(page, "Перевірити");
  await press(page, "Показати відповіді");
  for (const f of await main(page).locator(".call-did").all()) await f.getByLabel("Частково").check();
  await press(page, "Показати приклади");
  await press(page, "Завершити");
  await expect(page.getByTestId("call-done")).toContainText("Почуто й записано правильно: 2 з 3.");
  await expect(page.getByTestId("call-done")).toContainText("Вийшло не все, тож це повернеться через 7 днів");
  await press(page, "До списку");
  await expect(page.locator(`[data-opens="calls:${set.id}"]`)).toContainText(/ще раз — через 7 днів.*: минулого разу вийшло не все/);
});
