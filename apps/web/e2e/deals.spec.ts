import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { dealFates, dealNode, dealNotes, dealEnd, type Deal, type DealSet } from "@hospodar/domain";
import { expect, test, type Page, openTile } from "./fixtures";
import { fakeRecorder, fillCard, heading, lineEnds, look, main, mics, now, partner, press, talk } from "./deal-helpers";

/**
 * «Домовитися» (IV-07, IV-REQ-07; information-gap-decisions, negotiation-repair-dialogues, evidence-guided-listening,
 * spaced-retrieval): the learner has a card the partner does not know of; what the learner decides changes what the partner says
 * next and how the talk ends. The fake recorder gives real sound; the partner's lines are ended by the test instead of being waited for.
 */
const { sets, frames } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/speaking/deals-v1.json", import.meta.url), "utf8")) as { sets: DealSet[]; frames: { fi: string }[] };
const set = sets.find(s => s.id === "dl-housing")!;
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const stored = (page: Page) => page.evaluate(() => new Promise<{ all: string; rows: { taskId: string; status: string; response: string }[]; tags: string[] }>(done => {
  const req = indexedDB.open("hospodar-yki:web:v1");
  req.onsuccess = () => {
    const get = req.result.transaction("learner").objectStore("learner").get("current");
    get.onsuccess = () => { req.result.close(); const s = get.result?.state; done({ all: JSON.stringify(get.result ?? null), rows: (s?.diagnostics ?? []).filter((d: { taskId: string }) => d.taskId.startsWith("dl-")), tags: (s?.attempts ?? []).map((a: { grammarTag: string }) => a.grammarTag) }); };
  };
}));

test.beforeEach(async ({ page }) => { await fakeRecorder(page); });

async function openDeal(page: Page, id = set.id) {
  await page.goto("./");
  await openTile(page, "nav-speaking");
  await page.locator('[data-opens="deals:all"]').click();
  await expect(heading(page, "Домовитися")).toBeVisible();
  await page.locator(`[data-opens="deals:${id}"]`).click();
}

test("deal: the own card stands beside the talk, the ways come only after the own answer, and the partner goes on along the way that was marked; then what was heard, what became of the card, the own answers, possible ones and the ways not gone (IV-07, IV-REQ-07, information-gap-decisions, negotiation-repair-dialogues)", async ({ page }) => {
  const deal = set.talk, card = page.getByTestId("deal-card").locator("li");
  await openDeal(page);
  await expect(heading(page, deal.title_uk)).toBeFocused();
  await expect(card).toHaveText(deal.card.map(f => f.uk));
  await page.getByText("Фрази, щоб домовитися").click();
  await expect(main(page)).toContainText(frames[0]!.fi);
  const never = [...deal.nodes, ...deal.ends].flatMap(n => [n.partner_fi, n.partner_uk]);
  for (const hidden of never) await expect(main(page)).not.toContainText(hidden);
  for (const n of deal.nodes) for (const w of n.ways) { await expect(main(page)).not.toContainText(w.model_fi); if (w.label_uk) await expect(main(page)).not.toContainText(w.label_uk); }
  expect(await serious(page)).toEqual([]);
  await page.getByLabel(/дозволяю записати мій голос лише в цій вкладці/).check();
  expect(await mics(page)).toEqual([0, 0, 0]);
  await press(page, /Почати розмову/);

  const ready = page.getByRole("button", { name: "Готово", exact: true });
  await expect(now(page)).toHaveText("Говорить співрозмовник");
  await expect(ready).toHaveAttribute("aria-disabled", "true");
  await lineEnds(page, deal, "a");
  await expect(now(page)).toContainText("Іде запис");
  await expect(card).toHaveText(deal.card.map(f => f.uk));                                           // the card is still there
  await press(page, "Готово");                                                                      // one way on: no question which

  await lineEnds(page, deal, "b");
  const b = dealNode(deal, "b")!;
  await expect(main(page)).toContainText(b.cue_uk);
  for (const w of b.ways) await expect(main(page)).not.toContainText(w.label_uk!);
  await press(page, "Попросити повторити");
  await lineEnds(page, deal, "b");
  await press(page, "Прочитати репліку");
  await expect(page.getByTestId("deal-line-text")).toHaveText(b.partner_fi);
  await expect(page.getByTestId("deal-line-text")).toBeFocused();
  expect(await serious(page)).toEqual([]);
  await press(page, "Готово");
  await expect(page.locator("#deal-ways")).toBeFocused();
  await expect(main(page).locator(".choices .choice")).toHaveText(b.ways.map(w => w.label_uk!));
  expect(await serious(page)).toEqual([]);
  await press(page, b.ways[1]!.label_uk!);
  await expect(page.getByTestId("deal-line-text")).toHaveCount(0);
  const rest = await talk(page, deal, [0, 1, 1, 0, 0], undefined, { node: b.ways[1]!.to, i: 2 });
  const steps = [{ node: "a", way: 0 }, { node: "b", way: 1 }, ...rest.steps];
  expect(steps.map(s => s.node)).toEqual(["a", "b", "d", "f", "g"]);
  await expect.poll(() => mics(page)).toEqual([1, 1, 5]);                                           // one microphone, let go after the last line; five answers

  await expect(heading(page, "Що ти почув(ла)?")).toBeFocused();
  await expect(page.getByTestId("deal-card")).toHaveCount(0);
  const notes = dealNotes(deal, steps, rest.end).map(n => n.note);
  for (const [i, n] of notes.entries()) await page.locator(`#deal-n${i}`).fill(i === 1 ? "" : n.answer_fi);
  await press(page, "Перевірити");
  await expect(heading(page, "Послухай ці місця ще раз")).toBeFocused();
  await expect(main(page)).not.toContainText(notes[1]!.evidence_fi);
  await page.locator("#deal-n1").fill(notes[1]!.answer_fi);
  await press(page, "Перевірити ще раз");

  await expect(heading(page, "Що сталося з твоїми умовами?")).toBeFocused();
  await press(page, "Перевірити");
  await expect(page.getByRole("alert")).toHaveText("Познач кожен рядок картки.");
  expect(await serious(page)).toEqual([]);
  await fillCard(page, deal, steps, 0);
  await press(page, "Перевірити");

  await expect(heading(page, "Твої відповіді")).toBeFocused();
  await expect(main(page)).toContainText(dealEnd(deal, rest.end)!.agreed_uk);
  const fates = page.getByTestId("deal-fates").locator("li");
  expect(await fates.evaluateAll(l => l.map(x => (x as HTMLElement).dataset["fate"]))).toEqual(dealFates(deal, steps));
  await expect(fates.nth(0)).toContainText("Твоя позначка: про це не було мови.");
  await expect(fates.nth(1)).not.toContainText("Твоя позначка");
  await expect(main(page).locator("audio[controls]")).toHaveCount(5);
  await expect(main(page)).not.toContainText(b.ways[1]!.model_fi);                                   // the own look first
  await press(page, "Показати приклади");
  await expect(page.getByRole("alert")).toHaveText("Познач кожну відповідь: так, частково чи ні.");
  expect(await serious(page)).toEqual([]);
  await look(page);
  await press(page, "Показати приклади");

  await expect(heading(page, "Можливі відповіді")).toBeFocused();
  await expect(main(page)).toContainText(b.ways[1]!.model_fi);
  const other = page.locator("details", { hasText: "Якби вирішити інакше" });
  await other.locator("summary").click();
  await expect(other).toContainText(b.ways[0]!.model_fi);
  await expect(other).toContainText(dealNode(deal, b.ways[0]!.to)!.partner_fi);                     // what the partner would have said then
  expect(await serious(page)).toEqual([]);
  await press(page, "Завершити");
  await expect(heading(page, "Готово")).toBeFocused();
  const done = page.getByTestId("deal-done");
  await expect(done).toContainText("Збережено на цьому пристрої.");
  // The line that was read does not count as heard; the row marked wrongly does not count as seen.
  await expect(done).toContainText(`Почуто й записано правильно: 0 з 1. Доля твоїх умов визначена правильно: 3 з 4. Сказано все, що треба, на твою думку: 5 з 5.`);
  await expect(done).toContainText("з іншими умовами");
  const s = await stored(page);
  expect(s.rows.map(r => [r.taskId, r.status])).toEqual([[deal.id, "ungraded"]]);
  expect(s.tags).toContain("dl run n:0/1 f:3/4 d:5/5");
  expect(s.all).not.toMatch(/blob:|audio\/wav|RIFF/);
  expect(await page.evaluate(() => localStorage.getItem("hospodar-yki:web:deal-drafts:v1"))).toBeNull();
});

test("deal: the same talk decided otherwise goes and ends otherwise; written answers and the place in the talk survive a reload, and the talk starts again only from the learner's button (IV-07, AC-40)", async ({ page }) => {
  const deal = set.talk;
  await openDeal(page);
  await page.getByLabel("Письмово").check();
  await expect(page.getByLabel(/лише в цій вкладці/)).toHaveCount(0);
  await press(page, /Почати розмову/);
  await lineEnds(page, deal, "a");
  const field = page.locator("#deal-text");
  await expect(field).toBeFocused();
  await field.fill("Hei, hana vuotaa.");
  await press(page, "Готово");
  await lineEnds(page, deal, "b");
  await field.fill("Kyllä, olen kotona.");
  await press(page, "Готово");
  await page.reload();                                                                              // said, but not yet marked which way
  await openTile(page, "nav-speaking");
  await page.locator('[data-opens="deals:all"]').click();
  const row = page.locator(`[data-opens="deals:${set.id}"]`);
  await expect(row).toContainText("незавершене");
  await row.click();
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  await expect(main(page)).toContainText("Kyllä, olen kotona.");
  await press(page, dealNode(deal, "b")!.ways[0]!.label_uk!);
  await lineEnds(page, deal, "c");
  await field.fill("Se sopii");
  await page.reload();                                                                              // in the middle of an answer
  await openTile(page, "nav-speaking");
  await page.locator('[data-opens="deals:all"]').click();
  await row.click();
  expect(await partner(page).evaluate(a => (a as HTMLAudioElement).paused)).toBe(true);
  await press(page, /Продовжити розмову/);
  await lineEnds(page, deal, "c");
  await expect(field).toHaveValue("Se sopii");
  await press(page, "Готово");
  const rest = await talk(page, deal, [0, 0, 0, 1], () => "Ei mitään erikoista.", { node: "g", i: 3 });
  expect(rest.end).toBe("y");
  const steps = [{ node: "a", way: 0 }, { node: "b", way: 0 }, { node: "c", way: 0 }, ...rest.steps];
  for (const [i, n] of dealNotes(deal, steps, rest.end).entries()) await page.locator(`#deal-n${i}`).fill(n.note.answer_fi);
  await press(page, "Перевірити");
  await fillCard(page, deal, steps);
  await press(page, "Перевірити");
  await expect(main(page)).toContainText(dealEnd(deal, "y")!.agreed_uk);
  await expect(page.getByTestId("deal-fates").locator('[data-fate="broken"]')).toHaveCount(2);
  await expect(main(page)).toContainText("Hei, hana vuotaa.");
  await expect(main(page).locator("audio[controls]")).toHaveCount(0);
  expect(await mics(page)).toEqual([0, 0, 0]);
});

test("deal: after seven days another talk with another card and no ready phrases; a talk already held can be tried another way, and that is not recorded (spaced-retrieval, IV-REQ-07)", async ({ page }) => {
  test.setTimeout(90_000);
  await page.clock.setFixedTime(new Date("2026-12-23T10:00:00"));
  const finish = async (deal: Deal, ways: number[]) => {
    await press(page, /Почати розмову/);
    const { steps, end } = await talk(page, deal, ways);
    for (const [i, n] of dealNotes(deal, steps, end).entries()) await page.locator(`#deal-n${i}`).fill(n.note.answer_fi);
    await press(page, "Перевірити");
    await fillCard(page, deal, steps);
    await press(page, "Перевірити");
    await expect(main(page)).toContainText("Запису цієї відповіді немає. Пригадай, що було сказано.");
    await look(page);
    await press(page, "Показати приклади");
    await press(page, "Завершити");
    await expect(heading(page, "Готово")).toBeFocused();
  };
  await openDeal(page);
  await finish(set.talk, [0, 0, 0, 0, 0]);
  await press(page, "До списку");
  await page.locator(`[data-opens="deals:${set.id}"]`).click();
  await expect(main(page)).toContainText("Нова розмова на цю тему");
  await expect(main(page)).not.toContainText(set.delayed_check.talk.title_uk);
  await page.getByText("Уся розмова з усіма рішеннями").click();
  await expect(main(page)).toContainText(set.talk.nodes.at(-1)!.ways[0]!.model_fi);
  expect(await serious(page)).toEqual([]);
  const before = (await stored(page)).all;
  await press(page, "Провести розмову інакше");
  await expect(main(page)).toContainText("ця спроба не записується");
  await finish(set.talk, [0, 1, 1, 0, 1]);
  await expect(page.getByTestId("deal-done")).toContainText("Ця спроба не записується.");
  await expect(page.getByTestId("deal-done")).not.toContainText("Збережено");
  expect((await stored(page)).all).toBe(before);
  await press(page, "До розмови");
  await expect(heading(page, set.title_uk)).toBeFocused();

  await page.clock.setFixedTime(new Date("2026-12-30T10:00:00"));
  await page.goto("./");
  await openTile(page, "nav-speaking"); await page.locator('[data-opens="deals:all"]').click();
  await expect(page.locator(`[data-opens="deals:${set.id}"]`)).toContainText("сьогодні: нова розмова");
  await page.locator(`[data-opens="deals:${set.id}"]`).click();
  const next = set.delayed_check.talk;
  await expect(heading(page, next.title_uk)).toBeFocused();
  await expect(page.getByTestId("deal-card").locator("li")).toHaveText(next.card.map(f => f.uk));
  await expect(page.getByText("Фрази, щоб домовитися")).toHaveCount(0);
  await finish(next, [0, 0, 0, 0, 0, 0, 0]);
  await expect(page.getByTestId("deal-done")).toContainText("Цю тему завершено.");
});
