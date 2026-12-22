import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";

/**
 * «П'ять ситуацій поспіль» (pragmatic-speech-acts, yki-constructive-alignment, chunk-learning; LEARN-10, R04-L2): five short
 * situations answered with no help in between, then the learner looks back at each own answer — moves of the act first, the
 * possible answer and the phrases only after that check — and says one act once more in a new situation. Ungraded; the voice
 * never leaves the tab; the own 30 seconds never move the page on by themselves.
 */
async function fakeMicrophone(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { mics: number; tracksStopped: number };
    w.mics = 0; w.tracksStopped = 0;
    class FakeRecorder {
      state = "inactive"; mimeType = "audio/webm"; ondataavailable: ((e: { data: Blob }) => void) | null = null; onstop: (() => void) | null = null;
      start() { this.state = "recording"; }
      stop() { this.state = "inactive"; this.ondataavailable?.({ data: new Blob([new Uint8Array(900).fill(5)], { type: "audio/webm" }) }); setTimeout(() => this.onstop?.(), 0); }
    }
    Object.defineProperty(window, "MediaRecorder", { value: FakeRecorder, configurable: true });
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: {
      getUserMedia: async () => { w.mics++; return { getTracks: () => [{ stop() { w.tracksStopped++; } }] }; },
    } });
  });
}
const counts = (page: Page) => page.evaluate(() => { const w = window as unknown as { mics: number; tracksStopped: number }; return { mics: w.mics, stopped: w.tracksStopped }; });
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const noHelp = async (page: Page) => {
  await expect(page.getByTestId("series-model")).toHaveCount(0);
  await expect(page.getByTestId("series-phrases")).toHaveCount(0);
};
const ticks = (page: Page) => page.locator("fieldset").getByRole("checkbox");
const heading = (page: Page) => page.locator("h1#sr-title");
async function openSeries(page: Page) {
  await page.goto("./");
  await page.getByTestId("nav-practice").click();
  await page.getByTestId("to-series").click();
  await expect(heading(page)).toHaveText("П'ять ситуацій поспіль");
}
/** Everything the browser keeps: IndexedDB rows and localStorage. */
const stored = (page: Page) => page.evaluate(async () => {
  const dump: string[] = [];
  for (const info of await indexedDB.databases()) {
    const db = await new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open(info.name!); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    for (const name of Array.from(db.objectStoreNames)) {
      const all = await new Promise<unknown[]>((ok, no) => { const r = db.transaction(name).objectStore(name).getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
      for (const row of all) dump.push(JSON.stringify(row, (_k, v) => v instanceof Blob ? `[BLOB ${v.size}]` : v));
    }
    db.close();
  }
  for (let i = 0; i < localStorage.length; i++) dump.push(localStorage.getItem(localStorage.key(i)!) ?? "");
  return dump.join("\n");
});

test("five situations in a row, aloud: nothing helps between them; the own voice is heard again before the model, only in this tab; the weakest act once more in a new situation; ungraded", async ({ page }) => {
  await fakeMicrophone(page);
  await openSeries(page);
  await expect(page.getByLabel(/Записати мене/)).not.toBeChecked();                            // no microphone without the own tick
  await expect(page.getByText("Це навчальний час, а не офіційний час YKI")).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await page.getByLabel(/Записати мене/).check();
  await page.getByRole("button", { name: "Почати", exact: true }).click();
  const met: string[] = [];
  for (let i = 1; i <= 5; i++) {
    await expect(heading(page)).toHaveText(`Ситуація ${i} з 5`);
    await expect(heading(page)).toBeFocused();
    await noHelp(page);
    met.push(await page.getByTestId("series-situation").innerText());
    await page.getByRole("button", { name: "Почати відповідь" }).click();
    await expect(page.getByText("Іде запис. Говори.")).toBeVisible();
    if (i === 1) expect(await serious(page)).toEqual([]);
    await page.getByRole("button", { name: i < 5 ? "Готово — далі" : "Готово — до моїх відповідей" }).click();
  }
  expect(new Set(met).size).toBe(5);
  await expect(heading(page)).toHaveText("Подивись на себе: 1 з 5");
  expect(await counts(page)).toEqual({ mics: 5, stopped: 5 });                                   // released after every answer
  for (let i = 1; i <= 5; i++) {
    await expect(heading(page)).toHaveText(`Подивись на себе: ${i} з 5`);
    await expect(page.getByLabel("Твоя відповідь")).toHaveAttribute("src", /^blob:/);
    await noHelp(page);                                                                          // own check first
    const moves = ticks(page);
    await expect(moves).toHaveCount(3);
    for (let k = 0; k < (i === 3 ? 1 : 3); k++) await moves.nth(k).check();
    await page.getByRole("button", { name: "Показати зразок" }).click();
    await expect(page.getByTestId("series-model")).toBeVisible();
    await expect(page.getByTestId("series-phrases").locator("dt")).toHaveCount(3);
    await expect(page.getByTestId("series-moves")).toContainText(i === 3 ? "1 з 3 кроків" : "3 з 3 кроків");
    if (i === 3) expect(await serious(page)).toEqual([]);
    await page.getByRole("button", { name: i < 5 ? "Наступна відповідь" : "Далі: нова ситуація" }).click();
  }
  await expect(heading(page)).toHaveText("Ще раз, але по-новому");
  await noHelp(page);
  const again = await page.getByTestId("series-new").innerText();
  expect(met).not.toContain(again);
  await expect(page.getByText("Обрати іншу дію")).toBeVisible();
  await page.getByRole("button", { name: "Почати відповідь" }).click();
  await page.getByRole("button", { name: "Готово", exact: true }).click();
  await expect(page.getByLabel("Твоя відповідь")).toBeVisible();
  await ticks(page).nth(0).check();
  await ticks(page).nth(1).check();
  await page.getByRole("button", { name: "Готово", exact: true }).click();
  await page.getByRole("button", { name: "Зберегти серію" }).click();
  await expect(page.getByTestId("series-done")).toContainText("Збережено на цьому пристрої");
  await expect(page.getByTestId("series-summary").locator("li")).toHaveCount(5);
  await expect(page.getByTestId("series-summary").locator("li").nth(2)).toContainText("1 з 3 кроків; у новій ситуації — 2 з 3");   // the weakest act came back
  await expect(page.getByText("це самоперевірка, а не оцінка й не рівень")).toBeVisible();
  expect(await serious(page)).toEqual([]);

  const kept = await stored(page);
  expect(kept).toContain("[series of situations; said aloud, not recorded here; own check of the act: 1 of 3]");
  expect(kept).toContain("[new situation after a series, no model; said aloud, not recorded here; own check of the act: 2 of 3]");
  expect(kept).not.toMatch(/blob:|\[BLOB|audio\/webm|"status":"scored"/);
  await page.getByRole("button", { name: "Ще одна серія" }).click();                              // the next series is new
  await page.getByRole("button", { name: "Почати", exact: true }).click();
  await expect(page.getByTestId("series-situation")).toBeVisible();
  expect(met).not.toContain(await page.getByTestId("series-situation").innerText());
});

test("five situations in a row, in writing: an unfinished series continues at the same situation after a reload; a passed one shows no model and stays new; own text cues at the end", async ({ page }) => {
  await openSeries(page);
  await page.getByLabel(/Письмово/).check();
  await expect(page.getByLabel(/Записати мене/)).toHaveCount(0);                                  // no voice, no window in writing
  await page.getByRole("button", { name: "Почати", exact: true }).click();
  const field = page.getByLabel("Твоя відповідь фінською");
  await page.getByRole("button", { name: "Готово — далі" }).click();
  await expect(page.getByRole("alert")).toHaveText("Спершу напиши відповідь.");
  await field.fill("Hei, voisitko auttaa minua? Minä haluan uusi aika.");
  await page.getByRole("button", { name: "Готово — далі" }).click();
  await expect(heading(page)).toHaveText("Ситуація 2 з 5");
  const second = await page.getByTestId("series-situation").innerText();
  await page.getByRole("button", { name: "Пропустити" }).click();
  await field.fill("Anteeksi, en");
  const third = await page.getByTestId("series-situation").innerText();

  await page.reload();
  await page.getByTestId("nav-practice").click();
  await expect(page.getByTestId("to-series")).toContainText("незавершена серія продовжиться");
  await page.getByTestId("to-series").click();
  await expect(page.getByTestId("lesson-restored")).toContainText("з того самого місця");
  await expect(heading(page)).toHaveText("Ситуація 3 з 5");
  await expect(page.getByTestId("series-situation")).toHaveText(third);
  await expect(field).toHaveValue("Anteeksi, en");
  for (let i = 3; i <= 5; i++) { await field.fill(`Anteeksi, en pääse tänään. Sopisiko huomenna? ${i}`); await page.getByRole("button", { name: /^Готово/ }).click(); }

  await expect(page.getByTestId("series-own")).toHaveText("Hei, voisitko auttaa minua? Minä haluan uusi aika.");
  await expect(page.getByText(/^Що треба було зробити:/)).toBeVisible();                           // the goal is in view when looking back
  await page.getByRole("button", { name: "Показати зразок" }).click();
  await expect(page.getByTestId("series-moves")).toContainText("0 з 3 кроків");
  await page.getByRole("button", { name: "Наступна відповідь" }).click();
  await expect(page.getByTestId("series-situation")).toHaveText(second);
  await expect(page.getByText("Цю ситуацію пропущено")).toBeVisible();
  await noHelp(page);
  await page.getByRole("button", { name: "Лишити на іншу серію" }).click();
  for (let i = 3; i <= 5; i++) { await ticks(page).first().check(); await page.getByRole("button", { name: "Показати зразок" }).click(); await page.getByRole("button", { name: /Наступна відповідь|Далі: нова ситуація/ }).click(); }
  await page.getByRole("button", { name: "Досить на сьогодні — зберегти" }).click();
  await expect(page.getByTestId("series-done")).toBeVisible();
  await expect(page.getByTestId("series-summary").locator("li").nth(1)).toContainText("лишилася на іншу серію");
  await expect(page.getByTestId("own-text-look")).toBeVisible();                                   // «haluan uusi aika»: a question, never the corrected text
  await page.getByRole("button", { name: "Ще одна серія" }).click();                                // nothing left over from the saved series…
  await expect(page.getByTestId("lesson-restored")).toHaveCount(0);
  await page.getByRole("button", { name: "Почати", exact: true }).click();
  await expect(page.getByTestId("series-situation")).toHaveText(second);                            // …and the passed situation is still a new one
});

test("the own 30 seconds: they start with the learner's own tap, end with a calm line and never move the page on; a refused microphone leaves the series usable; the dialogue list opens it too", async ({ page }) => {
  await fakeMicrophone(page);
  await page.clock.install({ time: new Date("2026-12-22T09:00:00") });
  await page.goto("./");
  await page.getByTestId("nav-speaking").click();
  await page.getByTestId("dialogue-to-series").click();
  await page.getByLabel(/Записати мене/).check();
  await page.getByLabel(/30 секунд на відповідь/).check();
  await page.getByRole("button", { name: "Почати", exact: true }).click();
  await page.clock.runFor(20_000);                                                                  // thinking time is not counted
  await page.getByRole("button", { name: "Почати відповідь" }).click();
  await expect(page.getByText("30 с", { exact: true })).toBeVisible();
  await page.clock.runFor(10_000);
  await expect(page.getByText("20 с", { exact: true })).toBeVisible();
  await page.clock.runFor(21_000);
  await expect(page.getByText("Час вийшов. Договори речення й іди далі.")).toBeVisible();
  await expect(heading(page)).toHaveText("Ситуація 1 з 5");                                          // still here
  expect(await counts(page)).toEqual({ mics: 1, stopped: 1 });
  await page.getByRole("button", { name: "Готово — далі" }).click();
  await expect(heading(page)).toHaveText("Ситуація 2 з 5");

  await page.evaluate(() => { (navigator.mediaDevices as { getUserMedia: () => Promise<never> }).getUserMedia = async () => { throw new DOMException("denied", "NotAllowedError"); }; });
  await page.getByRole("button", { name: "Почати відповідь" }).click();
  await expect(page.getByRole("alert")).toHaveText("Мікрофон недоступний або доступ не дозволено. Говори без запису — серія працює так само.");
  await page.getByRole("button", { name: "Готово — далі" }).click();
  await expect(heading(page)).toHaveText("Ситуація 3 з 5");
  for (let i = 3; i <= 5; i++) await page.getByRole("button", { name: "Пропустити" }).click();
  await expect(page.getByLabel("Твоя відповідь")).toBeVisible();                                      // the first take
  await page.getByRole("button", { name: "Показати зразок" }).click();
  await page.getByRole("button", { name: "Наступна відповідь" }).click();
  await expect(page.getByText(/^Запису немає/)).toBeVisible();                                        // no empty player
});
