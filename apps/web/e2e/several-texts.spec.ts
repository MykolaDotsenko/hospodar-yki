import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page, openTile } from "./fixtures";

/**
 * «Кілька текстів разом» (yki-constructive-alignment, unseen-diagnostics, spaced-retrieval; research/yki №26): three texts and
 * twelve questions in the learner's own order, with a practice clock or without one, then the same once more without it, and only
 * then the keys. So a lack of time is told apart from a lack of understanding. A week later: three other texts.
 */
type Q = { id: string; evidence_fi: string } & ({ type: "true_false"; statement_fi: string; answer: boolean; why_uk: string } | { type: "choice"; prompt_fi: string; options: { text_fi: string; trap?: string; why_uk: string }[] } | { type: "open"; prompt_fi: string; model_answer_fi: string; need_uk: string });
interface Pack { texts: { id: string; title_fi: string; questions: Q[] }[] }
interface Set_ { id: string; title_uk: string; pack: Pack; delayed_check: { pack: Pack } }
const { sets } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/exam-prep/several-texts-v1.json", import.meta.url), "utf8")) as { sets: Set_[] };
const set = sets[0]!, qs = (p: Pack) => p.texts.flatMap(t => t.questions);
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true }).click();
const main = (page: Page) => page.locator("main");
const tab = (page: Page, n: number) => page.locator(`.pack-bar [data-tab="${n}"]`);
/** A finger on the pinned row: `click()` may first scroll the page to centre the tab, and then the place left is no longer the learner's. */
const tapTab = async (page: Page, n: number) => { const b = (await tab(page, n).boundingBox())!; await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
const item = (page: Page, i: number) => page.locator(".twice-items > li").nth(i % 4);
/** Question `i` of the pack, answered right or wrong on the text that is open; the text is opened first when it is another one. */
async function answer(page: Page, p: Pack, i: number, right = true) {
  const q = qs(p)[i]!, t = Math.floor(i / 4) + 1;
  if (await tab(page, t).getAttribute("aria-current") !== "true") await tab(page, t).click();
  if (q.type === "open") { await page.locator(`#kt-${i + 1}`).fill(right ? q.model_answer_fi : "En tiedä"); return; }
  const text = q.type === "true_false" ? (q.answer === right ? "Oikein" : "Väärin") : q.options.find(o => !o.trap === right)!.text_fi;
  await item(page, i).getByLabel(text, { exact: true }).check();
}
const keyed = (p: Pack) => qs(p).flatMap((q, i) => q.type === "open" ? [] : [i]), opens = (p: Pack) => qs(p).flatMap((q, i) => q.type === "open" ? [i] : []);
async function openSet(page: Page, id = set.id) {
  await page.goto("./");
  await openTile(page, "nav-reading");
  await page.locator('[data-opens="packs:all"]').click();
  await expect(heading(page, "Кілька текстів разом")).toBeVisible();
  await page.locator(`[data-opens="packs:${id}"]`).click();
}
const stored = (page: Page) => page.evaluate(() => new Promise<{ firstAnswer: string; secondAnswer: string; grammarTag: string }[]>(done => {
  const req = indexedDB.open("hospodar-yki:web:v1");
  req.onsuccess = () => {
    const get = req.result.transaction("learner").objectStore("learner").get("current");
    get.onsuccess = () => { req.result.close(); done((get.result?.state?.attempts ?? []).filter((d: { taskId: string }) => d.taskId.startsWith("kt-"))); };
  };
}));

test("several texts at a time: the own order, empty places named once, a second look without a clock, and only then the keys with their places and the own comparison (yki-constructive-alignment, unseen-diagnostics)", async ({ page }) => {
  test.setTimeout(60_000);
  const p = set.pack, k = keyed(p), o = opens(p), hidden = qs(p).flatMap(q => q.type === "open" ? [q.need_uk] : q.type === "choice" ? q.options.map(x => x.why_uk) : [q.why_uk]).filter(x => !/[«»]/.test(x));
  await openSet(page);
  await expect(heading(page, "Три тексти, дванадцять питань")).toBeFocused();
  for (const t of p.texts) await expect(main(page)).toContainText(t.title_fi);
  await expect(main(page)).toContainText("Це навчальний час, а не час іспиту.");                         // never said to be the exam's own time
  expect(await serious(page)).toEqual([]);
  await page.locator('[data-minutes="0"]').click();

  await expect(heading(page, "Читай і відповідай")).toBeFocused();
  await expect(page.getByRole("timer")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Прибрати відлік" })).toHaveCount(0);
  await tab(page, 3).click();                                                                           // begins with the third text
  await expect(page.getByRole("heading", { level: 2, name: p.texts[2]!.title_fi })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Питання 9–12" })).toBeVisible();
  const third = k.filter(i => i >= 8), first = k.filter(i => i < 4), second = k.filter(i => i >= 4 && i < 8);
  for (const i of third) await answer(page, p, i);
  await expect(tab(page, 3)).toContainText(`${third.length} з 4`);
  await answer(page, p, first[0]!, false);                                                              // wrong, and it seems certain
  for (const i of first.slice(1, -1)) await answer(page, p, i);
  await answer(page, p, first.at(-1)!, false);                                                          // wrong, and marked as unsure
  await item(page, first.at(-1)!).getByLabel("не певно").check();
  await page.getByRole("button", { name: "Далі: текст 2" }).click();                                    // to the next text with an empty place
  await expect(page.getByRole("heading", { level: 2, name: p.texts[1]!.title_fi })).toBeFocused();
  await expect(main(page)).toContainText(p.texts[1]!.questions[0]!.type === "true_false" ? "Oikein" : "Питання 5–8");
  for (const h of hidden) await expect(main(page)).not.toContainText(h);
  expect(await serious(page)).toEqual([]);
  await press(page, "Завершити");
  const empty = [...second, ...o].sort((a, b) => a - b), say = (x: number[]) => x.map(i => i + 1).join(", ").replace(/, (?=\d+$)/, " і ");
  await expect(page.getByTestId("packs-empty")).toContainText(`Порожні місця: ${say(empty)}.`);
  await page.getByTestId("packs-empty").getByRole("button", { name: `До питання ${empty[0]! + 1}` }).click();
  await expect(page.locator(`#kt-${empty[0]! + 1}`)).toBeFocused();
  await press(page, "Завершити з порожніми місцями");

  await expect(heading(page, "Перевір ще раз")).toBeFocused();
  const watch = [...empty, first.at(-1)!].sort((a, b) => a - b);
  await expect(main(page)).toContainText(`Насамперед подивись: ${say(watch)}.`);
  await expect(main(page)).not.toContainText("Тепер час не йде");                                       // there was no clock to stop
  await expect(main(page)).not.toContainText(/правильно \d/);                                           // nothing says which first answers were right
  await tab(page, 1).click();
  await expect(item(page, first.at(-1)!)).toContainText("Було не певно");
  await press(page, "Показати відповіді");
  await expect(page.getByRole("alert")).toContainText(`Без відповіді питання ${say(second)}.`);                // a guess costs nothing: no keyed question stays empty
  await expect(page.locator(`#kt-${second[0]! + 1}`)).toBeFocused();
  await answer(page, p, second[0]!, false);                                                             // wrong without any hurry
  for (const i of second.slice(1)) await answer(page, p, i);
  await answer(page, p, first[0]!);
  await answer(page, p, first.at(-1)!);
  await answer(page, p, o[0]!);
  for (const h of hidden) await expect(main(page)).not.toContainText(h);
  await press(page, "Показати відповіді");

  await expect(heading(page, "Відповіді")).toBeFocused();
  await expect(page.getByRole("status").first()).toContainText(`з першого разу правильно ${k.length - 2 - second.length} з ${k.length}, після перевірки — ${k.length - 1}.`);
  for (const [n, t] of p.texts.entries()) {
    await tab(page, n + 1).click();
    for (const q of t.questions) await expect(main(page)).toContainText(`«${q.evidence_fi}»`);
    await expect(page.locator(".evidence-span").first()).toBeVisible();
  }
  expect(await serious(page)).toEqual([]);
  await press(page, "Завершити");
  await expect(page.getByRole("alert")).toHaveText(`Порівняй свою відповідь на питання ${o[0]! + 1}.`);           // only what was written is compared
  await expect(page.locator(`#kt-look-${o[0]! + 1}`)).toBeFocused();
  await page.locator(`#kt-look-${o[0]! + 1}`).check();
  await press(page, "Завершити");

  const done = page.getByTestId("packs-done"), advice = page.getByTestId("packs-advice");
  await expect(done).toContainText("Збережено на цьому пристрої.");
  await expect(done).toContainText(`за твоїм порівнянням: збігається 1 з ${o.length}.`);
  await expect(done).toContainText(`Порожніх місць лишилося з першого разу: ${empty.length}.`);
  await expect(done).toContainText("Три нові тексти —");
  await expect(done).not.toContainText(/рівень|YKI|%/);                                                 // results by kind, never a level or one score
  await expect(advice).toContainText(`${say(second.slice(1))}: спершу відповіді не було, а потім вона правильна.`);
  await expect(advice).not.toContainText("бракувало часу");                                             // no clock, so nothing is put down to time
  await expect(advice).toContainText(`${second[0]! + 1}: неправильно й без поспіху`);
  await expect(advice).toContainText(`${first.at(-1)! + 1}: перевірка допомогла.`);
  await expect(advice).toContainText(`${first[0]! + 1}: перша відповідь здавалася певною, але була неправильна`);
  await expect(main(page)).toContainText("Час і мета кожного тексту");
  expect(await serious(page)).toEqual([]);
  const rows = await stored(page);
  expect(rows).toHaveLength(1);
  expect(rows[0]!.grammarTag).toMatch(new RegExp(`^kt run k:${k.length - 2 - second.length}>${k.length - 1}/${k.length} o:1\\+0/${o.length} t:\\d+\\+\\d+\\+\\d+ e:${empty.length} l:0$`));
  expect(rows[0]!.firstAnswer).not.toBe(rows[0]!.secondAnswer);                                         // the first answers are kept as they were
});

test("several texts with a practice clock: it runs only while the page is open, can be taken away, and at its end keeps the answers as they are; then time and understanding are told apart (UIO-01, R7-06)", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-07T09:00:00") });
  const p = set.pack, k = keyed(p);
  await openSet(page);
  await page.locator('[data-minutes="15"]').click();
  const left = page.getByTestId("pack-left");
  await expect(left).toHaveText("15 хв");
  await answer(page, p, k[0]!);
  await page.clock.runFor(601_000);
  await expect(left).toHaveText("5 хв");
  await expect(page.getByRole("status").filter({ hasText: "Лишилося п'ять хвилин." })).toHaveCount(1);  // said once for those who do not see the number
  await page.reload();
  await openSet(page);
  await expect(page.getByTestId("lesson-restored")).toContainText("Поки сторінку було закрито, час не йшов.");
  await expect(heading(page, "Читай і відповідай")).toBeVisible();
  await expect(left).toHaveText("5 хв");
  await expect(item(page, k[0]!).getByRole("radio", { checked: true })).toHaveCount(1);
  await tab(page, 2).click();
  await page.clock.runFor(270_000);
  await expect(left).toHaveText(/^(2\d|3\d) с$/);
  await page.clock.runFor(40_000);

  await expect(heading(page, "Перевір ще раз, без відліку")).toBeFocused();
  await expect(main(page)).toContainText("Час вийшов. Відповіді збережено такими, як були.");
  await expect(page.getByRole("timer")).toHaveCount(0);
  for (const i of k) await answer(page, p, i);
  await press(page, "Показати відповіді");
  await press(page, "Завершити");                                                                       // no own words were written: nothing to compare
  const advice = page.getByTestId("packs-advice");
  await expect(page.getByTestId("packs-done")).toContainText(`за відведений час правильно 1 з ${k.length}, після перевірки — ${k.length} з ${k.length}.`);
  await expect(page.getByTestId("packs-done")).toContainText("Читання й відповіді: 15 хв з 15 хв.");
  await expect(advice).toContainText("Тут бракувало часу, а не розуміння.");
  await expect(advice).toContainText("Щонайменше половина часу пішла на текст 1");
  expect((await stored(page))[0]!.grammarTag).toMatch(/ e:11 l:15$/);
});

test("several texts: the clock is the learner's choice; taken away, the round goes on without a limit and counts as one without a clock (UIO-01)", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-07T09:00:00") });
  const p = set.pack;
  await openSet(page);
  await page.locator('[data-minutes="20"]').click();
  await page.clock.runFor(60_000);
  await press(page, "Прибрати відлік");
  await expect(heading(page, "Читай і відповідай")).toBeFocused();
  await expect(page.getByRole("timer")).toHaveCount(0);
  await page.clock.runFor(1_500_000);
  await expect(heading(page, "Читай і відповідай")).toBeVisible();                                      // 26 minutes later nothing has been taken away
  for (const i of [...keyed(p), ...opens(p)]) await answer(page, p, i);
  await press(page, "Завершити");
  await expect(heading(page, "Перевір ще раз")).toBeFocused();
  await expect(main(page)).toContainText("Усе заповнено. Перевір відповіді ще раз.");
  await press(page, "Показати відповіді");
  for (const i of opens(p)) { await tab(page, Math.floor(i / 4) + 1).click(); await page.locator(`#kt-look-${i + 1}`).check(); }
  await press(page, "Завершити");
  await expect(page.getByTestId("packs-advice")).toContainText("На всі питання з варіантами відповідь правильна вже з першого разу. Наступний набір спробуй за 15 хвилин.");
  await expect(page.getByTestId("packs-done")).toContainText("без відліку");
  await expect(page.getByTestId("packs-done")).toContainText("Три нові тексти — через 7 днів (14.12.2026).");
  await press(page, "До списку");
  const row = page.locator(`[data-opens="packs:${set.id}"]`);
  await expect(row).toBeFocused();
  await expect(row).toContainText("нові тексти — через 7 днів (14.12.2026) · перечитати");
  await row.click();
  await expect(heading(page, set.title_uk)).toBeFocused();
  await tab(page, 2).click();
  await expect(main(page)).toContainText(`«${p.texts[1]!.questions[0]!.evidence_fi}»`);
  for (const t of set.delayed_check.pack.texts) await expect(main(page)).not.toContainText(t.title_fi); // the texts of the check stay unseen

  await page.clock.setFixedTime(new Date("2026-12-14T09:00:00"));
  await page.goto("./");
  await expect(main(page)).toContainText(`Три нові тексти разом: минув тиждень після «${set.title_uk}».`);
  await openSet(page);
  const later = set.delayed_check.pack;
  for (const t of later.texts) await expect(main(page)).toContainText(t.title_fi);
  await page.locator('[data-minutes="0"]').click();
  for (const i of keyed(later)) await answer(page, later, i);
  await press(page, "Завершити"); await press(page, "Завершити з порожніми місцями");
  await press(page, "Показати відповіді"); await press(page, "Завершити");
  await expect(page.getByTestId("packs-done")).toContainText(`Минулого разу, на інших текстах: правильно ${keyed(p).length} з ${keyed(p).length}, порожніх місць 0.`);
  await expect(page.getByTestId("packs-done")).toContainText("Цей набір завершено.");
});

test("several texts on a small phone: the three texts and the time stay in one row at the top, another text opens where it was left, and the focus is never under the bar (R10-02, WCAG 2.4.11)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openSet(page);
  await page.locator('[data-minutes="15"]').click();
  const bar = page.locator(".pack-bar"), top = () => bar.evaluate(e => e.getBoundingClientRect().top);
  await page.getByRole("button", { name: /^До питань/ }).click();
  await expect.poll(top).toBe(0);
  expect((await bar.boundingBox())!.height).toBeLessThanOrEqual(68);
  const boxes = await bar.locator(".tab, .pack-clock").evaluateAll(e => e.map(x => { const r = x.getBoundingClientRect(); return [r.left, r.right, r.top, r.height]; }));
  for (const [l, r] of boxes) { expect(l).toBeGreaterThanOrEqual(0); expect(r).toBeLessThanOrEqual(320); }
  for (const [, , , h] of boxes.slice(0, 3)) expect(h).toBeGreaterThanOrEqual(44);
  const covered = () => page.evaluate(() => { const b = document.querySelector(".pack-bar")!.getBoundingClientRect().bottom, f = document.activeElement!.getBoundingClientRect(); return b - f.top; });
  await expect(page.getByRole("heading", { level: 2, name: "Питання 1–4" })).toBeFocused();
  expect(await covered()).toBeLessThanOrEqual(1);
  const at = await page.evaluate(() => scrollY);
  await tapTab(page, 2);
  await expect(page.getByRole("heading", { level: 2, name: set.pack.texts[1]!.title_fi })).toBeInViewport();
  await tapTab(page, 1);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(at - 3);
  expect(await page.evaluate(() => scrollY)).toBeLessThan(at + 3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(await serious(page)).toEqual([]);
});
