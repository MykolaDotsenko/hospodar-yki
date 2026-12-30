import AxeBuilder from "@axe-core/playwright";
import { blankState, type WeakSpot } from "@hospodar/domain";
import { expect, openList, openTile, test, type Page } from "./fixtures";

/**
 * «Слабкі місця» of «Підготовка до YKI» (yki-constructive-alignment, error-bottleneck-deliberate, EXAM-PILLAR-06, TZ-EXAM-16)
 * and the errors that repeat in the learner's own texts (error-bottleneck-deliberate, prompted-self-repair, LEARN-11).
 */
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const shot = async (page: Page, name: string) => { if (process.env.WEAK_SHOTS) await page.screenshot({ path: `${process.env.WEAK_SHOTS}/${name}.png`, fullPage: true }); };

/** A finished simulation with its counts by kind of question, as the app itself keeps it. */
const saveSimulation = (page: Page, day: string, focus: WeakSpot[]) => page.evaluate(({ day, focus }) => new Promise<void>((done, fail) => {
  const r = indexedDB.open("hospodar-yki:web-exam:v1"); r.onerror = () => fail(r.error);
  r.onsuccess = () => {
    const tx = r.result.transaction("history", "readwrite"), at = `${day}T08:00:00.000Z`, none = { correct: 0, objective: 0, ungraded: 0, unanswered: 0 };
    tx.objectStore("history").put({ sessionId: `sim-${day}`, blueprintId: "yki-full-01", contentVersion: "seed", skills: null, startedAt: at, finishedAt: at, timeLimitMinutes: 0, bySkill: { reading: none, listening: none, writing: none, speaking: none }, focus });
    tx.oncomplete = () => { r.result.close(); done(); }; tx.onerror = () => fail(tx.error);
  };
}), { day, focus });
/** Finished sets and own texts in the learner's history. */
const saveLearning = (page: Page, sets: [id: string, day: string, tag: string][], texts: [text: string, day: string][] = []) => page.evaluate(({ sets, texts, blank }) => new Promise<void>((done, fail) => {
  const req = indexedDB.open("hospodar-yki:web:v1"); req.onerror = () => fail(req.error);
  req.onsuccess = () => {
    const tx = req.result.transaction("learner", "readwrite"), store = tx.objectStore("learner"), get = store.get("current");
    get.onsuccess = () => {
      const row = get.result ?? { id: "current", revision: 1, state: blank, updatedAt: "2027-01-01T09:00:00.000Z" };
      for (const [id, day, tag] of sets) {
        const at = `${day}T09:00:00.000Z`;
        row.state.cards[id] = { stage: 1, due: "2027-06-01", reviews: 1, failures: 0, lastCorrect: true, lastReviewed: at };
        row.state.attempts.unshift({ taskId: id, grammarTag: tag, firstAnswer: "x", firstCorrect: true, finalCorrect: true, transfer: "x", completedAt: at });
      }
      texts.forEach(([text, day], i) => row.state.diagnostics.push({ skill: "writing", taskId: `seed-text-${i}`, status: "ungraded", response: `[independent draft, no model shown] ${text}`, completedAt: `${day}T09:00:00.000Z` }));
      if (store.keyPath === null) store.put(row, "current"); else store.put(row);
    };
    tx.oncomplete = () => { req.result.close(); done(); }; tx.onerror = () => fail(tx.error);
  };
}), { sets, texts, blank: blankState() });
const openPrep = async (page: Page) => { await page.goto("./"); await page.getByTestId("nav-yki").click(); await expect(page.getByRole("heading", { name: "Підготовка до YKI", level: 1 })).toBeVisible(); };
const COUNTS: WeakSpot[] = [{ skill: "listening", focus: "detail", missed: 6, of: 11 }, { skill: "reading", focus: "reason", missed: 3, of: 5 }, { skill: "reading", focus: "detail", missed: 1, of: 9 },
  { skill: "writing", focus: "linked", missed: 1, of: 1 }, { skill: "speaking", focus: "example", missed: 1, of: 1 }];

test("the preparation goes where points were lost: the part, the reason and a new exercise; what went well rests for a week, comes back once and is then over", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-01-04T12:00:00"));
  await page.setViewportSize({ width: 390, height: 844 });
  await openPrep(page);
  await expect(page.getByTestId("yki-weak")).toHaveCount(0);                                  // nothing is shown before anything was seen
  await expect(page.getByTestId("yki-now")).toContainText("Читання ·");
  await saveSimulation(page, "2027-01-04", COUNTS);
  await openPrep(page);
  const weak = page.getByTestId("yki-weak"), row = weak.locator("[data-weak=listening-detail]");
  await expect(page.getByTestId("yki-now")).toContainText("Аудіювання · слабке місце");
  await expect(page.getByTestId("yki-why")).toHaveText("Слабке місце — точні дані: коли, де, скільки (у симуляції 04.01: помилок 6 з 11).");
  await expect(weak.locator("[data-weak]")).toHaveCount(3);                                   // three at a time; the rest on the pages of the parts
  await expect(weak).toContainText("Ще 1 — на сторінках частин.");
  await expect(weak.locator("[data-weak=reading-detail]")).toHaveCount(0);                    // one miss out of nine is no weak place
  await expect(row).toContainText("У симуляції 04.01: помилок 6 з 11 · далі: Коротко на слух");
  await expect(page.getByTestId("yki-listening")).toContainText("далі: Коротко на слух");       // the row of the part says the same next step
  await expect(page.locator("main")).not.toContainText(/\d\s*%|твій рівень|складеш/i);
  expect(await overflow(page)).toBe(0);
  expect(await serious(page)).toEqual([]);
  await shot(page, "overview");

  // the page of the part: the same first step, with what helps there
  await page.getByTestId("yki-listening").click();
  await expect(page.getByTestId("yki-now").getByRole("heading")).toHaveText("Коротко на слух");
  await expect(page.getByTestId("yki-why")).toContainText("помилок 6 з 11");
  await expect(page.getByTestId("yki-weak")).toContainText("Перед записом подивися, що треба почути");
  await shot(page, "part");
  await page.getByTestId("yki-weak").getByRole("button").click();
  await expect(page.locator("main")).toContainText("Аудіювання");                             // the way back leads to this part
  await expect(page.locator("main h1")).toBeFocused();

  // a new set that went well: the place rests, and the other parts have their turn
  await saveLearning(page, [["br-housing", "2027-01-05", "br run g:3/3 d:5/6 p:3/3,2/3,3/3"]]);
  await page.clock.setFixedTime(new Date("2027-01-06T12:00:00"));
  await openPrep(page);
  await expect(page.getByTestId("yki-weak-rests")).toHaveText("Відпочиває: аудіювання · точні дані: коли, де, скільки — до 12.01.");
  await expect(row).toHaveCount(0);
  await expect(page.getByTestId("yki-now")).toContainText("Читання ·");
  await expect(page.getByTestId("yki-why")).toContainText("питання «чому»");
  await page.clock.setFixedTime(new Date("2027-01-12T12:00:00"));
  await openPrep(page);
  await expect(row).toContainText("час перевірити");
  await expect(row).toHaveAttribute("data-state", "back");
  await expect(page.getByTestId("yki-now")).toContainText("Аудіювання · слабке місце");
  await saveLearning(page, [["br-services", "2027-01-12", "br run g:3/3 d:6/6 p:3/3,3/3,3/3"]]);
  await page.clock.setFixedTime(new Date("2027-01-13T12:00:00"));
  await openPrep(page);
  await expect(weak).not.toContainText("Аудіювання");
  await expect(page.getByTestId("yki-weak-rests")).toHaveCount(0);
});

test("Home names the same weak place as the preparation and opens its exercise; in the last days before the exam it is only something to keep in mind", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-01-04T12:00:00"));
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("./");
  await expect(page.locator(".today")).toBeVisible();
  await page.evaluate(() => localStorage.setItem("hospodar-yki:web:goals:v1", JSON.stringify({ version: 1, goals: ["yki"], seen: "2027-01-01", exam: { date: "2027-03-06", parts: ["reading", "listening", "writing", "speaking"], pace: 2 } })));
  await saveSimulation(page, "2027-01-04", COUNTS);
  await saveLearning(page, [["br-housing", "2027-01-02", "br run g:3/3 d:5/6 p:3/3,2/3,3/3"]]);                 // before the simulation: known work, but no repair of the place
  await page.goto("./");
  const today = page.locator(".today");
  await expect(today).toContainText("Підготовка до YKI · Аудіювання: Коротко на слух.");
  await expect(today).toContainText("Слабке місце — точні дані: коли, де, скільки (у симуляції 04.01: помилок 6 з 11).");
  expect(await overflow(page)).toBe(0);
  await shot(page, "home-320");
  await today.getByRole("button", { name: "Почати вправу" }).click();
  await expect(page.locator("main h1")).toBeFocused();
  await expect(page.locator("main")).toContainText("Аудіювання");
  await page.clock.setFixedTime(new Date("2027-03-02T12:00:00"));
  await openPrep(page);
  await page.getByTestId("yki-listening").click();
  await expect(page.getByTestId("yki-weak")).toContainText("Перед записом подивися, що треба почути");
  await expect(page.getByTestId("yki-weak").getByRole("button")).toHaveCount(0);
  expect(await overflow(page)).toBe(0);
  expect(await serious(page)).toEqual([]);
});

test("the counts come from the attempt itself: a finished simulation and the learner's own check of the answers lead the preparation, and erasing the simulations takes the places away", async ({ page }) => {
  await page.goto("./");
  await page.getByTestId("door-exam").click();
  await page.getByRole("button", { name: "Почати коротку" }).click();
  await page.getByRole("button", { name: "Aloita", exact: true }).click();
  for (let n = 1; n <= 9; n++) {
    await expect(page.getByText(`Tehtävä ${n} / 9`)).toBeVisible();
    const options = page.locator(".choices-set input[type=radio]"), text = page.locator("textarea.answer");
    if (await options.count()) await options.last().check(); else await text.fill("Hei! Voin tulla perjantaina.");
    if (n < 9) await page.getByRole("button", { name: "Seuraava" }).click();
  }
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await page.getByTestId("exam-points").locator("[data-skill=writing]").getByRole("button", { name: "Перевірити: письмо" }).click();
  const rows = page.locator(".answer-group[data-skill=writing]").getByTestId("own-check").first().getByRole("radiogroup");
  await expect(rows.first()).toBeVisible();
  for (let i = 0; i < await rows.count(); i++) await rows.nth(i).getByRole("radio", { name: "Немає", exact: true }).check();
  await expect(page.getByTestId("exam-weak")).toContainText("Письмо");
  await openPrep(page);
  const place = page.getByTestId("yki-weak").locator("[data-weak=writing-points]");
  await expect(place).toContainText("за твоєю перевіркою: бракувало");
  await expect(place).toContainText("далі: Від завдання до тексту");
  await page.evaluate(() => new Promise<void>((ok, no) => { const r = indexedDB.open("hospodar-yki:web-exam:v1"); r.onsuccess = () => { const tx = r.result.transaction("history", "readwrite"); tx.objectStore("history").clear(); tx.oncomplete = () => { r.result.close(); ok(); }; tx.onerror = () => no(tx.error); }; }));
  await openPrep(page);
  await expect(page.getByTestId("yki-weak")).toHaveCount(0);
});

const REPEATED: [string, string][] = [["Hei! Tulen koti kello viisi. Voitko auttaa minua? Terveisin Oleh", "2027-01-02"], ["Moi! Menen koti nyt, koska olen väsynyt. Nähdään huomenna!", "2027-01-03"]];
test("what repeated in earlier texts is named before the breakdown of a new draft, so the learner looks for it first; the breakdown stays whole, and the writing page of the preparation opens practice", async ({ page }) => {
  await page.addInitScript(() => {                                                             // which texts were asked about, and how many answers came
    const w = window as unknown as { asked: string[]; answers: number }, Real = window.Worker; w.asked = []; w.answers = 0;
    window.Worker = class extends Real {
      constructor(...a: ConstructorParameters<typeof Worker>) { super(...a); this.addEventListener("message", () => { w.answers++; }); }
      override postMessage(m: unknown) { const t = (m as { texts?: string[] }).texts; if (t) w.asked.push(...t); super.postMessage(m); }
    };
  });
  await page.clock.setFixedTime(new Date("2027-01-04T12:00:00"));
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("./");
  await expect(page.locator(".today")).toBeVisible();
  await saveLearning(page, [], REPEATED);
  await page.goto("./");
  await openTile(page, "nav-writing"); await openList(page, "formal");
  await page.getByRole("button", { name: /Kosteusvaurio epäilyttää/ }).click();
  await expect(page.getByTestId("own-repeats-first")).toHaveCount(0);
  await page.getByLabel(/Твій текст фінською/).fill("Hei! Kylpyhuone on märkä. Tulen koti illalla. Voisitteko auttaa? Terveisin Oleh");
  await expect(page.locator("main")).not.toContainText("це повторювалося");                    // never while the own first text is being written
  await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
  await page.getByRole("button", { name: "Зберегти чернетку й далі" }).click();
  await page.getByRole("button", { name: "Показати, що варто змінити" }).click();
  await page.getByRole("button", { name: "Далі: зразок" }).click();
  // the earlier texts were asked about while the draft was being written; the learner of this test is quicker than the word lists
  await page.waitForFunction(() => { const w = window as unknown as { asked: string[]; answers: number }; return w.asked.some(t => t.startsWith("Moi! Menen koti")) && w.answers >= 2; });
  await page.evaluate(() => { const w = window as unknown as { late: boolean }; w.late = false; new MutationObserver(() => { w.late ||= document.body.innerText.includes("Перечитую"); }).observe(document.body, { subtree: true, childList: true, characterData: true }); });
  await page.getByRole("button", { name: "Переписати свій текст" }).click();
  const first = page.getByTestId("own-repeats-first"), cues = page.getByTestId("own-text-cues");
  await expect(first).toContainText("Перевір ці місця в чернетці, а тоді відкрий розбір.");
  await expect(first).toContainText("Текстів: 2, востаннє koti → kotiin.");
  expect(await page.evaluate(() => (window as unknown as { late: boolean }).late)).toBe(false);   // the earlier texts were read while the draft was written: nothing comes later
  await expect(cues).toHaveCount(0);
  await expect(page.getByLabel(/Твій переписаний текст/)).toBeVisible();                        // the text can be changed before the breakdown
  expect(await overflow(page)).toBe(0);
  expect(await serious(page)).toEqual([]);
  await shot(page, "first-look-320");
  await page.getByLabel(/Твій переписаний текст/).fill("Hei! Kylpyhuone on märkä. Tulen kotiin illalla. Voisitteko auttaa? Terveisin Oleh");
  await first.getByRole("button", { name: "Показати розбір" }).click();
  await expect(cues.getByRole("heading", { name: "Розбір твоєї чернетки" })).toBeFocused();
  const place = cues.locator("[data-rule='where-to']");
  await expect(place).toContainText("Це повторюється: у попередніх текстах таке було 2 рази.");
  await expect(place).toHaveAttribute("data-state", "fixed");
  expect(await serious(page)).toEqual([]);

  await openPrep(page);
  await page.getByTestId("yki-writing").click();
  const own = page.getByTestId("yki-own-repeats");
  await own.locator("summary").click();
  await expect(own.locator("[data-rule='where-to']")).toContainText("koti → kotiin");
  expect(await overflow(page)).toBe(0);
  await shot(page, "writing-320");
  await own.getByRole("button", { name: /Потренувати: Місцеві відмінки/ }).click();
  await expect(page.getByRole("heading", { name: "Твоя відповідь" })).toBeVisible();
  await expect(page.locator("main")).toContainText("Письмо");
});
