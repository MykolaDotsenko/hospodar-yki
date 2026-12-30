import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { dealEnd, dealNode, dealNotes, type Matter } from "@hospodar/domain";
import { expect, test, type Page, openTile } from "./fixtures";
import { fakeRecorder, fillCard, heading, look, main, mics, press, talk } from "./deal-helpers";

/**
 * «Справа на 20 хвилин» (task-based, information-gap-decisions, negotiation-repair-dialogues, writing-revision, spaced-retrieval; IV-07):
 * one matter through four skills; what was agreed in one step has to be changed in the next, and at the end the learner answers from the other side.
 */
const { items } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/scenarios/matters-v1.json", import.meta.url), "utf8")) as { items: Matter[] };
let m = items.find(x => x.id === "mt-outing")!;   // the matter a test walks through
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const stored = (page: Page) => page.evaluate(() => new Promise<{ all: string; rows: [string, string, string][]; tags: string[] }>(done => {
  const req = indexedDB.open("hospodar-yki:web:v1");
  req.onsuccess = () => {
    const get = req.result.transaction("learner").objectStore("learner").get("current");
    get.onsuccess = () => { req.result.close(); const s = get.result?.state; done({ all: JSON.stringify(get.result ?? null), rows: (s?.diagnostics ?? []).filter((d: { taskId: string }) => d.taskId.startsWith("mt-")).map((d: { taskId: string; skill: string; status: string }) => [d.taskId, d.skill, d.status]), tags: (s?.attempts ?? []).filter((a: { taskId: string }) => a.taskId.startsWith("mt-")).map((a: { grammarTag?: string }) => a.grammarTag ?? "") }); };
  };
}));
test.beforeEach(async ({ page }) => { m = items.find(x => x.id === "mt-outing")!; await fakeRecorder(page); });

async function openMatter(page: Page) {
  await page.goto("./");
  await openTile(page, "nav-speaking");
  await page.locator('[data-opens="matters:all"]').click();
  await expect(heading(page, "Справа на 20 хвилин")).toBeVisible();
  await page.locator(`[data-opens="matters:${m.id}"]`).click();
}
const others = () => m.read.offers.filter(o => o.id !== m.read.fits), breaks = (offer: string) => m.read.others.find(x => x.offer === offer)!.breaks;
async function read(page: Page, first?: string) {
  await page.locator(`input[name=matter-fits]`).nth(m.read.offers.findIndex(o => o.id === m.read.fits)).check();
  for (const o of others()) await page.locator(`input[name="matter-breaks-${o.id}"]`).nth(m.card.findIndex(f => f.id === (o === others()[0] && first ? first : breaks(o.id)))).check();
  await press(page, "Перевірити");
}
/** The message has sounded and both details are written. */
async function hear(page: Page, answers = m.voice.details.map(d => d.answer_fi)) {
  await main(page).locator("audio").last().evaluate(a => { a.dispatchEvent(new Event("play")); a.dispatchEvent(new Event("playing")); });
  for (const [i, a] of answers.entries()) await page.locator(`#matter-n${i}`).fill(a);
  await press(page, "Перевірити");
}
async function facts(page: Page, held: Awaited<ReturnType<typeof talk>>) {
  for (const [i, n] of dealNotes(m.talk, held.steps, held.end).entries()) await page.locator(`#matter-n${i}`).fill(n.note.answer_fi);
  await fillCard(page, m.talk, held.steps);
  await press(page, "Перевірити");
}
/** Own look, then the possible text, then on. */
async function compare(page: Page, possible: string, on: string) {
  await expect(main(page)).not.toContainText(possible.split("\n").at(-1)!.length > 25 ? possible.split("\n").at(-1)! : possible.slice(0, 60));
  await look(page);
  await press(page, "Показати приклад");
  await expect(page.getByRole("heading", { level: 2, name: "Можливий варіант" })).toBeFocused();
  await expect(page.locator(".matter-letter").last()).toHaveText(possible);
  await press(page, on);
}

test("a matter goes through reading, a voice message, a talk, a letter and the other side; the key of a step comes only after the own answer, the next step is not told before, and a reload goes on from the same place (IV-07, task-based)", async ({ page }) => {
  test.setTimeout(120_000);
  await openMatter(page);
  await expect(heading(page, m.title_uk)).toBeFocused();
  await expect(page.getByTestId("deal-card").locator("li")).toHaveText(m.card.map(f => f.uk));
  for (const later of [m.voice.text_fi, m.change.text_fi, m.change.intro_uk, m.switch.text_fi, m.switch.role_uk]) await expect(main(page)).not.toContainText(later);
  expect(await serious(page)).toEqual([]);
  await page.getByLabel("Письмово").check();
  await press(page, "Почати");

  await expect(heading(page, "Яка пропозиція підходить?")).toBeFocused();
  await press(page, "Перевірити");
  await expect(page.getByRole("alert")).toHaveText("Вибери пропозицію, яка підходить.");
  await expect(main(page)).toContainText("крок 1 з 5");
  await expect(main(page)).not.toContainText("Не підходить.");
  const wrong = m.card.find(f => !m.read.others.some(o => o.breaks === f.id))!;
  await page.locator("input[name=matter-fits]").nth(m.read.offers.findIndex(o => o.id === m.read.fits)).check();
  expect(await serious(page)).toEqual([]);
  await read(page, wrong.id);
  await expect(heading(page, "Що підходить і чому")).toBeFocused();
  const key = page.getByTestId("matter-read-key").locator("li");
  for (const [i, o] of m.read.offers.entries()) await expect(key.nth(i)).toContainText(o.id === m.read.fits ? "Підходить:" : m.read.others.find(x => x.offer === o.id)!.evidence_fi);
  await expect(main(page).getByText("Твоя відповідь: не підходить через умову")).toHaveCount(1);
  await press(page, "Далі: повідомлення");

  await expect(heading(page, "Голосове повідомлення")).toBeFocused();
  await expect(page.getByRole("button", { name: "Перевірити", exact: true })).toBeDisabled();
  await expect(main(page)).not.toContainText(m.voice.text_fi);
  expect(await serious(page)).toEqual([]);
  await hear(page, [m.voice.details[0]!.answer_fi, "18"]);
  await expect(heading(page, "Послухай це місце ще раз")).toBeFocused();
  await expect(main(page)).not.toContainText(m.voice.details[1]!.evidence_fi);
  await page.reload();                                                                              // the second listening is where it was left
  await openTile(page, "nav-speaking");
  await page.locator('[data-opens="matters:all"]').click();
  await expect(page.locator(`[data-opens="matters:${m.id}"]`)).toContainText("незавершене");
  await page.locator(`[data-opens="matters:${m.id}"]`).click();
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  await page.locator("#matter-n1").fill(m.voice.details[1]!.answer_fi);
  await press(page, "Перевірити ще раз");
  await expect(heading(page, "Що прозвучало")).toBeFocused();
  await expect(main(page)).toContainText(m.voice.text_fi);
  await expect(main(page)).not.toContainText(m.talk.nodes[1]!.partner_fi);
  expect(await serious(page)).toEqual([]);
  await press(page, /Почати розмову/);

  const held = await talk(page, m.talk, [0, 0, 0, 0, 0, 1, 0, 0], () => "Se sopii meille hyvin.");
  await expect(heading(page, "На чому ви зупинилися?")).toBeFocused();
  await expect(main(page)).not.toContainText(dealEnd(m.talk, held.end)!.agreed_uk);
  await press(page, "Перевірити");
  await expect(page.getByRole("alert")).toHaveText("Познач кожен рядок картки.");
  expect(await serious(page)).toEqual([]);
  await facts(page, held);
  await expect(heading(page, "Про що ви домовилися")).toBeFocused();
  await expect(main(page)).toContainText(dealEnd(m.talk, held.end)!.agreed_uk);
  await expect(main(page)).toContainText("Se sopii meille hyvin.");
  await expect(main(page)).not.toContainText(m.change.text_fi);
  expect(await serious(page)).toEqual([]);
  await press(page, "Далі: що було потім");

  await expect(heading(page, "Плани змінилися")).toBeFocused();
  await expect(page.locator(".matter-letter")).toHaveText(m.change.text_fi);
  for (const w of m.change.ways) await expect(main(page)).not.toContainText(w.label_uk);
  await press(page, "Готово");
  await expect(page.getByRole("alert")).toHaveText("Спершу напиши кілька слів.");
  const letter = "Hei Riitta! Meitä onkin yksi enemmän. Onko se mahdollista?";
  await page.locator("#matter-write").fill(letter);
  expect(await serious(page)).toEqual([]);
  await press(page, "Готово");
  await expect(heading(page, "Що ти вирішив(ла)?")).toBeFocused();
  await press(page, m.change.ways[1]!.label_uk);
  await expect(main(page)).toContainText(letter);
  await compare(page, m.change.ways[1]!.model_fi, "Далі: з іншого боку");

  await expect(heading(page, "Тепер ти з іншого боку")).toBeFocused();
  await expect(main(page)).toContainText(m.switch.role_uk);
  await page.locator("#matter-reply").fill("Hei! Se onnistuu hyvin, kiitos viestistä.");
  expect(await serious(page)).toEqual([]);
  await press(page, "Готово");
  await compare(page, m.switch.model_fi, "Завершити");

  await expect(heading(page, "Справу завершено")).toBeFocused();
  await expect(page.getByTestId("matter-done")).toContainText("Збережено на цьому пристрої.");
  await expect(page.getByTestId("matter-done")).toContainText("розповісти цю справу з пам'яті");
  // Each skill apart, by its first answers; nothing adds them up.
  await expect(page.getByTestId("matter-result").locator("li")).toHaveText([/Прочитано й порівняно правильно: 2\sз\s3/, /Почуто в повідомленні: 1\sз\s2/, /Почуто в розмові/, /Доля твоїх умов визначена правильно: 5\sз\s5/, /сказано: 6\sз\s6/]);
  const s = await stored(page);
  expect(s.rows).toEqual([[`${m.id}-offers`, "reading", "scored"], [`${m.id}-voice`, "listening", "scored"], [`${m.id}-1`, "speaking", "ungraded"], [`${m.id}-change`, "writing", "ungraded"], [`${m.id}-reply`, "writing", "ungraded"]]);
  expect(await mics(page)).toEqual([0, 0, 0]);
  expect(await page.evaluate(() => localStorage.getItem("hospodar-yki:web:matter-drafts:v1"))).toBeNull();
});

test("a matter said aloud: one microphone for the talk and one for the other side, no take is kept; a message that was read is not counted as heard; a week later the matter is told from memory (spaced-retrieval, LEARN-10)", async ({ page }) => {
  test.setTimeout(120_000);
  await page.clock.setFixedTime(new Date("2026-12-23T10:00:00"));
  await openMatter(page);
  await press(page, "Почати");
  await read(page);
  await expect(main(page)).toContainText("Усе правильно.");
  await press(page, "Далі: повідомлення");
  await press(page, "Прочитати замість слухати");
  await expect(main(page)).toContainText(m.voice.text_fi);
  for (const [i, d] of m.voice.details.entries()) await page.locator(`#matter-n${i}`).fill(d.answer_fi);
  await press(page, "Перевірити");
  await page.getByLabel(/лише в цій вкладці/).check();
  expect(await mics(page)).toEqual([0, 0, 0]);
  await press(page, /Почати розмову/);
  const held = await talk(page, m.talk, [0, 1, 0, 0, 0, 0, 0, 0]);
  await expect.poll(() => mics(page)).toEqual([1, 1, held.steps.length]);
  await facts(page, held);
  await expect(main(page).locator("audio[controls]")).toHaveCount(held.steps.length);
  await press(page, "Далі: що було потім");
  await page.locator("#matter-write").fill("Hei Riitta! Meitä onkin yksi enemmän.");
  await press(page, "Готово");
  await press(page, m.change.ways[0]!.label_uk);
  await compare(page, m.change.ways[0]!.model_fi, "Далі: з іншого боку");
  await expect(page.locator("#matter-reply")).toHaveCount(0);                                       // said aloud, also without a take
  await press(page, "Готово");
  await expect(main(page)).toContainText("Запису немає. Пригадай, що було сказано.");
  await compare(page, m.switch.model_fi, "Завершити");
  await expect(page.getByTestId("matter-result")).not.toContainText("Почуто в повідомленні");
  const first = await stored(page);
  expect(first.rows[1]).toEqual([`${m.id}-voice`, "listening", "ungraded"]);
  expect(first.rows.map(r => r[0])).toEqual([`${m.id}-offers`, `${m.id}-voice`, `${m.id}-1`, `${m.id}-change`, `${m.id}-reply`]);
  expect(first.all).not.toMatch(/blob:|audio\/wav|RIFF/);
  await press(page, "До списку");
  await page.locator(`[data-opens="matters:${m.id}"]`).click();                                     // between the two days: the matter to look at, and another way without a record
  await expect(main(page)).not.toContainText(m.later.model_fi);
  expect(await serious(page)).toEqual([]);
  await press(page, "Пройти справу інакше");
  await expect(main(page)).toContainText("ця спроба не записується");

  await page.clock.setFixedTime(new Date("2026-12-30T10:00:00"));
  await page.goto("./");
  await openTile(page, "nav-speaking"); await page.locator('[data-opens="matters:all"]').click();
  await expect(page.locator(`[data-opens="matters:${m.id}"]`)).toContainText("сьогодні: розповісти з пам'яті");
  await page.locator(`[data-opens="matters:${m.id}"]`).click();
  await expect(heading(page, "Розкажи з пам'яті")).toBeFocused();
  for (const text of [m.goal_uk, m.change.text_fi, m.later.model_fi]) await expect(main(page)).not.toContainText(text);
  await page.getByLabel("Письмово").check();
  await press(page, "Почати");
  await expect(main(page)).toContainText(m.later.task_uk);
  await page.locator("#matter-tell").fill("Järjestin töissä virkistyspäivän. Soitin keittiöstudioon.");
  await press(page, "Готово");
  await compare(page, m.later.model_fi, "Завершити");
  await expect(page.getByTestId("matter-done")).toContainText("Цю справу пройдено до кінця.");
  expect((await stored(page)).rows.at(-1)).toEqual([`${m.id}-told`, "writing", "ungraded"]);
});

for (const id of ["mt-family", "mt-fridge", "mt-guitar", "mt-nighttrain", "mt-grant"]) test(`the matter ${id} can be done from the first offer to the end in writing, with its own card, message, talk and letter (task-based, information-gap-decisions)`, async ({ page }) => {
  test.setTimeout(90_000);
  m = items.find(x => x.id === id)!;
  await openMatter(page);
  await expect(page.getByTestId("deal-card").locator("li")).toHaveText(m.card.map(f => f.uk));
  await page.getByLabel("Письмово").check();
  await press(page, "Почати");
  await read(page);
  await expect(main(page)).toContainText("Усе правильно.");
  await press(page, "Далі: повідомлення");
  await hear(page);
  await expect(main(page)).toContainText(m.voice.text_fi);
  await press(page, /Почати розмову/);
  const ways: number[] = [];                                                                        // the last of the ways at every answer
  for (let n = dealNode(m.talk, m.talk.nodes[0]!.id); n; n = dealNode(m.talk, n.ways.at(-1)!.to)) ways.push(n.ways.length - 1);
  const held = await talk(page, m.talk, ways, () => "Sopiiko se teille?");
  expect(held.steps.length).toBeGreaterThan(1);
  await facts(page, held);
  await expect(main(page)).toContainText(dealEnd(m.talk, held.end)!.agreed_uk);
  await press(page, "Далі: що було потім");
  await expect(page.locator(".matter-letter")).toHaveText(m.change.text_fi);
  await page.locator("#matter-write").fill("Hei! Kiitos viestistä. Asia muuttui vähän.");
  await press(page, "Готово");
  await press(page, m.change.ways[0]!.label_uk);
  await compare(page, m.change.ways[0]!.model_fi, "Далі: з іншого боку");
  await expect(main(page)).toContainText(m.switch.role_uk);
  await page.locator("#matter-reply").fill("Hei! Se onnistuu hyvin.");
  await press(page, "Готово");
  await compare(page, m.switch.model_fi, "Завершити");
  await expect(page.getByTestId("matter-done")).toContainText("Збережено на цьому пристрої.");
  expect((await stored(page)).rows.map(r => r[0])).toEqual([`${id}-offers`, `${id}-voice`, `${id}-1`, `${id}-change`, `${id}-reply`]);
});
