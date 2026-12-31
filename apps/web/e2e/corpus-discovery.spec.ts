import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, openTile, tileSays } from "./fixtures";
import { openReviewer } from "./helpers.ts";

/** «Відкрий правило сам(а)» (guided-corpus-discovery): real sentences → own hypothesis → rule → new sentence → own sentence; day-7 check. */
type Gap = { prompt_fi: string; answer_fi: string; lemma_fi: string; accepted_alternatives_fi: string[] };
type Set = { id: string; kind?: string; title_uk: string; focus_uk: string; examples: { text_fi: string; target_fi: string }[]; hypothesis: { options_uk: string[]; correct_index: number };
  rule_uk: string; new_situation: Gap; delayed_check: Gap };
const sets: Set[] = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/grammar/corpus-discovery-v1.json", import.meta.url), "utf8")).sets;
const set = sets.find(s => s.id === "cd-numeral-par")!;
const wrongOption = set.hypothesis.options_uk.find((_, i) => i !== set.hypothesis.correct_index)!;
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const wordForms = sets.filter(s => !s.kind), verbForms = sets.filter(s => s.kind === "verb");
const rows = (page: Page) => page.getByRole("list", { name: "Форма слова" }).getByRole("button");
type ChoiceGap = Gap & { choices_fi: string[] };
const collocations: (Set & { new_situation: ChoiceGap; delayed_check: ChoiceGap })[] = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/grammar/corpus-collocations-v1.json", import.meta.url), "utf8")).sets;
const collocationRows = (page: Page) => page.getByRole("list", { name: "Сталі звороти: яке дієслово?" }).getByRole("button");
async function openList(page: Page) {
  await page.goto("./");
  await expect(page.locator(".today")).toBeVisible();
  await openTile(page, "nav-discovery");
  await expect(page.getByRole("heading", { name: "Відкрий правило сам(а)", level: 1 })).toBeVisible();
}

test("corpus discovery: hypothesis frozen before the rule, first answer before the key, resumes after a reload, own sentence ungraded; the check after 7 days asks another sentence before any example", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-01T10:00:00") });
  await openList(page);
  await expect(page).toHaveTitle("Відкрий правило сам(а) — Hospodar YKI");
  await expect(rows(page)).toHaveCount(wordForms.length);
  await expect(page.locator("main")).toContainText("FinnTreeBank / UD Finnish-FTB (FIN-CLARIN), CC BY 4.0");   // attribution where the sentences are used
  expect(await serious(page)).toEqual([]);
  for (const x of sets) await expect(page.locator("main")).not.toContainText(x.focus_uk);       // the focus line states the rule: not before the own hypothesis
  await rows(page).filter({ hasText: set.title_uk }).click();

  await expect(page.getByRole("heading", { name: "Що спільного?" })).toBeFocused();
  for (const e of set.examples) await expect(page.locator(".discovery-examples mark", { hasText: e.target_fi }).first()).toBeVisible();
  await expect(page.locator("main")).not.toContainText(set.rule_uk);                           // no rule before the own hypothesis
  await expect(page.locator("main")).not.toContainText(set.new_situation.answer_fi);
  await page.getByRole("button", { name: wrongOption }).click();
  await expect(page.getByRole("heading", { name: "Правило" })).toBeFocused();
  await expect(page.getByText(/Твоя здогадка:.*інша/)).toBeVisible();
  await expect(page.locator("main")).toContainText(set.rule_uk);
  await expect(page.getByRole("button", { name: wrongOption })).toHaveCount(0);                // the hypothesis is not asked again

  // A reload on the rule step: the run continues there; the hypothesis cannot be answered again.
  await page.reload();
  await openTile(page, "nav-discovery");
  await expect(rows(page).filter({ hasText: set.title_uk })).toContainText("незавершене — продовжиться з того самого кроку");
  await rows(page).filter({ hasText: set.title_uk }).click();
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Правило" })).toBeVisible();
  await page.getByRole("button", { name: "Далі: нове речення" }).click();

  await expect(page.getByRole("heading", { name: "Нове речення" })).toBeFocused();
  await expect(page.locator("main")).toContainText(set.new_situation.prompt_fi);
  await expect(page.locator("main")).not.toContainText(set.rule_uk);                           // own retrieval, not a copy of the rule
  await page.getByLabel(/Впиши форму слова/).fill("vuosia");
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByRole("heading", { name: "Спробуй виправити сам(а)" })).toBeVisible();
  await expect(page.locator(".prompt")).not.toContainText(set.new_situation.answer_fi);        // still no key
  await page.getByRole("button", { name: "Показати правильну форму" }).click();
  await expect(page.getByRole("heading", { name: "Що вийшло" })).toBeVisible();
  await expect(page.getByText(/Перша відповідь:.*ще не та/)).toBeVisible();
  await expect(page.locator(".feedback mark.discovery-target")).toHaveText(set.new_situation.answer_fi);
  await page.getByRole("button", { name: "Далі: твоє речення" }).click();
  await page.getByLabel(/Твоє речення фінською/).fill("Olen asunut Suomessa kaksi vuotta.");
  await page.getByRole("button", { name: "Завершити" }).click();
  await expect(page.getByTestId("discovery-done")).toContainText("Збережено на цьому пристрої. Перша відповідь: ще не та.");
  await expect(page.getByTestId("discovery-next-check")).toContainText("через 7 днів");
  expect(await serious(page)).toEqual([]);

  // Before day 7 the set only rereads (examples + rule), never the check sentence.
  await page.getByRole("button", { name: "До списку" }).click();
  await expect(rows(page).filter({ hasText: set.title_uk })).toContainText("перевірка на новому реченні — через 7 днів");
  await expect(rows(page).filter({ hasText: set.title_uk })).toContainText(set.focus_uk);       // after the run it helps to recall
  await rows(page).filter({ hasText: set.title_uk }).click();
  await expect(page.getByRole("heading", { name: set.title_uk })).toBeFocused();
  await expect(page.locator("main")).not.toContainText(set.delayed_check.prompt_fi.split("___")[0]!.trim());
  await expect(page.locator("main")).not.toContainText(set.delayed_check.answer_fi);
  expect(await page.evaluate(() => localStorage.getItem("hospodar-yki:web:discovery-drafts:v1"))).toBeNull();

  // Day 7: Home names the check; the run starts at the new sentence, with no example and no rule before the answer.
  await page.clock.setFixedTime(new Date("2026-12-08T09:00:00"));
  await page.goto("./");
  await tileSays(page, "nav-discovery", "на сьогодні: 1");
  await expect(page.locator(".today")).toContainText(`Перевір на нових реченнях, без правила: «${set.title_uk}».`);     // the next step, not only a list row
  await expect(page.locator(".today")).toContainText("Чому зараз: минув тиждень, відколи ти розбирав(ла) цю форму.");
  await page.getByRole("button", { name: "Перевірити форму" }).click();
  await expect(page.getByRole("heading", { name: "Перевірка через тиждень" })).toBeFocused();
  await page.goto("./");
  await openTile(page, "nav-discovery");
  const row = rows(page).filter({ hasText: set.title_uk });
  await expect(row).toContainText("перевірка сьогодні");
  await row.click();
  await expect(page.getByRole("heading", { name: "Перевірка через тиждень" })).toBeFocused();
  await expect(page.locator(".discovery-examples")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText(set.rule_uk);
  await page.getByLabel(/Впиши форму слова/).fill(set.delayed_check.answer_fi.toUpperCase() + ".");
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByText(/Відповідь через тиждень:.*правильна з першої спроби/)).toBeVisible();
  await expect(page.locator("main")).toContainText(set.rule_uk);                               // the rule and examples come after the answer
  await page.getByRole("button", { name: "Далі: твоє речення" }).click();
  await page.getByLabel(/Твоє речення фінською/).fill("Ostin kolme omenaa.");
  await page.getByRole("button", { name: "Завершити" }).click();
  await expect(page.getByTestId("discovery-done")).toContainText("Набір пройдено");
  await page.getByRole("button", { name: "До списку" }).click();
  await expect(rows(page).filter({ hasText: set.title_uk })).toContainText("пройдено · через тиждень: з першої спроби");
  expect(await serious(page)).toEqual([]);
});

test("corpus discovery: a missed check comes back in a week and is offered from Home, and a right first answer ends it", async ({ page }) => {
  test.slow();
  const answer = async (text: string) => {
    await page.getByLabel(/Впиши форму слова/).fill(text);
    await page.getByRole("button", { name: "Перевірити" }).click();
  };
  const finish = async () => {
    await page.getByRole("button", { name: "Далі: твоє речення" }).click();
    await page.getByLabel(/Твоє речення фінською/).fill("Ostin kolme omenaa.");
    await page.getByRole("button", { name: "Завершити" }).click();
  };
  const at = (day: string) => page.clock.setFixedTime(new Date(`${day}T09:00:00`));
  await page.clock.install({ time: new Date("2026-12-01T09:00:00") });
  await page.goto("./");
  await openTile(page, "nav-discovery");
  await rows(page).filter({ hasText: set.title_uk }).click();
  await page.getByRole("button", { name: "Не знаю — покажи правило" }).click();
  await page.getByRole("button", { name: "Далі: нове речення" }).click();
  await answer(set.new_situation.answer_fi);
  await finish();
  await expect(page.getByTestId("discovery-next-check")).toContainText("через 7 днів");

  // Day 7: the check goes wrong. The set does not end there; its result stays readable.
  await at("2026-12-08"); await page.goto("./");
  await page.getByRole("button", { name: "Перевірити форму" }).click();
  await answer("xxxx");
  await page.getByRole("button", { name: "Показати правильну форму" }).click();
  await finish();
  await expect(page.getByTestId("check-again")).toContainText("Вийшло не все, тож це повернеться через 7 днів");
  await expect(page.getByTestId("discovery-done")).not.toContainText("Набір пройдено");
  await page.getByRole("button", { name: "До списку" }).click();
  const row = rows(page).filter({ hasText: set.title_uk });
  await expect(row).toContainText(/ще раз — через 7 днів.*: минулого разу вийшло не все/);
  await row.click();
  await expect(page.getByTestId("check-again")).toContainText("Минулого разу вийшло не все.");
  await expect(page.locator("main")).toContainText("Через тиждень: ще не та");
  expect(await serious(page)).toEqual([]);

  // A week later Home offers it again; a right first answer ends the set.
  await at("2026-12-15"); await page.goto("./");
  await expect(page.locator(".today")).toContainText(`Ще раз: «${set.title_uk}».`);
  await expect(page.locator(".today")).toContainText("минулого разу тут вийшло не все");
  await expect(page.locator(".today")).not.toContainText("нових реченнях");
  await page.getByRole("button", { name: "Спробувати ще раз" }).click();
  await expect(page.locator(".discovery-examples")).toHaveCount(0);
  await answer(set.delayed_check.answer_fi);
  await finish();
  await expect(page.getByTestId("discovery-done")).toContainText("Набір пройдено");
  await at("2027-02-15"); await page.goto("./");
  await expect(page.locator(".today")).not.toContainText(set.title_uk);
});

test("corpus discovery reviewer walk: the set runs from the hypothesis in a preview that records nothing", async ({ page }) => {
  await openReviewer(page);
  await page.getByRole("button", { name: /Відкрий правило сам\(а\)/ }).click();
  await page.getByRole("button", { name: /cd-kanssa-gen/ }).click();
  await page.getByRole("button", { name: "Пройти як учень" }).click();
  await expect(page.getByRole("note")).toContainText("Перегляд для рецензента. Відповіді не зберігаються.");
  const kanssa = sets.find(s => s.id === "cd-kanssa-gen")!;
  await expect(page.getByRole("heading", { name: "Що спільного?" })).toBeVisible();
  await page.getByRole("button", { name: "Не знаю — покажи правило" }).click();
  await page.getByRole("button", { name: "Далі: нове речення" }).click();
  await page.getByLabel(/Впиши форму слова/).fill(kanssa.new_situation.answer_fi);
  await page.getByRole("button", { name: "Перевірити" }).click();
  await page.getByRole("button", { name: "Далі: твоє речення" }).click();
  await page.getByLabel(/Твоє речення фінською/).fill("Puhun ystävän kanssa.");
  await page.getByRole("button", { name: "Завершити" }).click();
  await expect(page.getByText("Перегляд завершено. Нічого не збережено.")).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await page.goto("./");
  await openTile(page, "nav-discovery");
  await expect(rows(page).filter({ hasText: kanssa.title_uk })).toContainText("ще не пройдено");
});

test("corpus discovery about verbs: a group of its own, closed until opened; a guess, the rule, a verb form written into a new sentence, and an accepted other form counts as right", async ({ page }) => {
  const verb = sets.find(s => s.id === "cd-indirect-ko")!;
  await openList(page);
  const list = page.getByRole("list", { name: "Форма дієслова" });
  await expect(list).toHaveCount(0);
  await page.getByTestId("discovery-verb").locator("summary").click();
  await expect(list.getByRole("button")).toHaveCount(verbForms.length);
  await list.getByRole("button").filter({ hasText: verb.title_uk }).click();
  await expect(page.getByRole("heading", { name: "Що спільного?" })).toBeFocused();
  await expect(page.locator("main")).not.toContainText(verb.focus_uk);
  await page.getByRole("button", { name: verb.hypothesis.options_uk[verb.hypothesis.correct_index]! }).click();
  await expect(page.getByText(/Твоя здогадка:.*так, саме це/)).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Далі: нове речення" }).click();
  await expect(page.locator("main")).toContainText(verb.new_situation.prompt_fi);
  await page.getByLabel(/Впиши форму слова/).fill(verb.new_situation.accepted_alternatives_fi[0]!);
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByRole("heading", { name: "Що вийшло" })).toBeVisible();                 // no repair step: the first answer was right
  await expect(page.getByText(/Перша відповідь:.*правильна/)).toBeVisible();
  await page.getByRole("button", { name: "Далі: твоє речення" }).click();
  await page.getByLabel(/Твоє речення фінською/).fill("En tiedä, tuleeko bussi ajoissa.");
  await page.getByRole("button", { name: "Завершити" }).click();
  await expect(page.getByTestId("discovery-next-check")).toContainText("через 7 днів");
});

test("collocation noticing: the verb is chosen among three forms with nothing preselected; a wrong first choice goes straight to the key (no coin-toss repair) and is named; the day-7 check is another corpus sentence before any example", async ({ page }) => {
  const col = collocations[0]!;
  const wrong = col.new_situation.choices_fi.find(c => c !== col.new_situation.answer_fi)!;
  await page.clock.install({ time: new Date("2026-12-01T10:00:00") });
  await openList(page);
  await expect(rows(page)).toHaveCount(wordForms.length);                                            // the word-form sets stay a group of their own
  await expect(collocationRows(page)).toHaveCount(0);                                           // one group open at a time: 19 rows are not one wall
  await page.getByTestId("discovery-collocation").locator("summary").click();
  await expect(collocationRows(page)).toHaveCount(collocations.length);
  await collocationRows(page).filter({ hasText: col.title_uk }).click();
  await expect(page.getByRole("heading", { name: "Що спільного?" })).toBeFocused();
  await expect(page.locator("main")).not.toContainText(col.rule_uk);
  await page.getByRole("button", { name: col.hypothesis.options_uk[col.hypothesis.correct_index]! }).click();
  await expect(page.getByText(/Твоя здогадка:.*так, саме це/)).toBeVisible();
  await page.getByRole("button", { name: "Далі: нове речення" }).click();

  await expect(page.getByRole("heading", { name: "Нове речення" })).toBeFocused();
  const group = page.getByRole("group", { name: /Яке дієслово фіни вживають тут/ });
  await expect(group.getByRole("radio")).toHaveCount(3);
  for (const r of await group.getByRole("radio").all()) await expect(r).not.toBeChecked();      // nothing preselected
  await expect(page.getByRole("button", { name: "Перевірити" })).toBeDisabled();
  await expect(page.getByLabel(/Впиши форму слова/)).toHaveCount(0);
  await group.getByRole("radio", { name: wrong, exact: true }).check();
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByRole("heading", { name: "Що вийшло" })).toBeFocused();               // no «Спробуй виправити»: with three choices a second guess is a coin toss
  await expect(page.getByText(/Перша відповідь:.*ще не та/)).toBeVisible();
  await expect(page.locator("main")).toContainText(`Ти обрав(ла) «${wrong}»`);
  await expect(page.locator(".feedback mark.discovery-target")).toHaveText(col.new_situation.answer_fi);
  await expect(page.locator(".feedback")).toContainText(col.rule_uk);                         // the repair step is skipped, so the rule comes back with the key
  await page.getByRole("button", { name: "Далі: твоє речення" }).click();
  await page.getByLabel(/Твоє речення фінською/).fill("Tein päätöksen muuttaa Suomeen.");
  await page.getByRole("button", { name: "Завершити" }).click();
  await expect(page.getByTestId("discovery-done")).toContainText("Перша відповідь: ще не та.");
  await expect(page.getByTestId("discovery-next-check")).toContainText("через 7 днів");
  expect(await serious(page)).toEqual([]);

  await page.clock.setFixedTime(new Date("2026-12-08T09:00:00"));
  await page.goto("./");
  await openTile(page, "nav-discovery");
  await collocationRows(page).filter({ hasText: col.title_uk }).click();
  await expect(page.getByRole("heading", { name: "Перевірка через тиждень" })).toBeFocused();
  await expect(page.locator(".discovery-examples")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText(col.rule_uk);
  await page.getByRole("radio", { name: col.delayed_check.answer_fi, exact: true }).check();
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByText(/Відповідь через тиждень:.*правильна з першої спроби/)).toBeVisible();
  await expect(page.locator("main")).not.toContainText("Ти обрав(ла)");
  await expect(page.locator("main")).toContainText(col.rule_uk);
  expect(await serious(page)).toEqual([]);
});

type SpokenGap = Gap & { spoken_fi: string };
const spoken: (Omit<Set, "examples"> & { examples: { text_fi: string; standard_fi: string; gloss_uk: string }[]; hypothesis: { question_uk: string }; heard_in?: string[];
  new_situation: SpokenGap; delayed_check: SpokenGap })[] = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/grammar/corpus-spoken-v1.json", import.meta.url), "utf8")).sets;
const spokenRows = (page: Page) => page.getByRole("list", { name: "Як говорять — і як пишуть" }).getByRole("button");

test("spoken and written Finnish: what was said is answered before any translation or standard form; the standard form is written, not picked; a colloquial form left in the own message is named, not scored; the set leads to a live recording", async ({ page }) => {
  const sp = spoken.find(s => s.id === "pk-onks")!;
  await page.clock.install({ time: new Date("2026-12-01T10:00:00") });
  await openList(page);
  await page.getByTestId("discovery-register").locator("summary").click();
  await expect(spokenRows(page)).toHaveCount(spoken.length);
  await spokenRows(page).filter({ hasText: sp.title_uk }).click();

  await expect(page.getByRole("heading", { name: "Що тут кажуть?" })).toBeFocused();
  for (const e of sp.examples) {
    await expect(page.locator(".discovery-examples")).toContainText(e.text_fi);
    await expect(page.locator("main")).not.toContainText(e.gloss_uk);                           // the translation would answer the question
    await expect(page.locator("main")).not.toContainText(e.standard_fi);
  }
  await expect(page.locator("main")).not.toContainText(sp.rule_uk);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: sp.hypothesis.options_uk[sp.hypothesis.correct_index]!, exact: true }).click();
  for (const e of sp.examples) {
    await expect(page.locator(".discovery-examples")).toContainText(e.gloss_uk);
    await expect(page.locator(".discovery-examples")).toContainText(e.standard_fi);
  }
  await page.getByRole("button", { name: "Далі: нове речення" }).click();

  await expect(page.locator("main")).toContainText(sp.new_situation.spoken_fi);
  await expect(page.locator("main")).not.toContainText(sp.new_situation.answer_fi);
  await expect(page.locator("main")).not.toContainText(sp.new_situation.translation_uk);
  await page.getByLabel(/Впиши стандартну форму замість/).fill(sp.new_situation.lemma_fi);     // copying the spoken form is not the answer
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByRole("heading", { name: "Спробуй виправити сам(а)" })).toBeFocused();
  await expect(page.locator("main")).not.toContainText(sp.new_situation.answer_fi);
  await page.getByLabel(/Ще раз стандартна форма замість/).fill(sp.new_situation.answer_fi);
  await page.getByRole("button", { name: "Перевірити ще раз" }).click();
  await expect(page.locator(".feedback mark.discovery-target").last()).toHaveText(sp.new_situation.answer_fi);
  await expect(page.locator(".feedback")).toContainText("керована спроба, не самостійна");
  await page.getByRole("button", { name: "Далі: твоє речення" }).click();
  await page.getByLabel(/Твоє речення фінською/).fill("Hei! Onks teillä auki sunnuntaina? Voinko tulla lapsen kanssa?");
  await page.getByRole("button", { name: "Завершити" }).click();
  await expect(page.getByTestId("discovery-spoken-left")).toContainText("onks → onko");
  await expect(page.getByTestId("discovery-spoken-left")).not.toContainText("voinko");
  await expect(page.getByTestId("discovery-done")).toContainText("без автоматичної оцінки");
  expect(await serious(page)).toEqual([]);

  // The form is then met in a real voice: a licensed recording with its own task.
  await expect(page.getByRole("list", { name: /Живий запис, де за сценарієм видавця/ }).getByRole("button")).toHaveCount(sp.heard_in!.length);
  await page.getByRole("list", { name: /Живий запис, де за сценарієм видавця/ }).getByRole("button").first().click();
  await expect(page.locator("audio").first()).toBeVisible();

  await page.clock.setFixedTime(new Date("2026-12-08T09:00:00"));
  await page.goto("./");
  await openTile(page, "nav-discovery");
  await spokenRows(page).filter({ hasText: sp.title_uk }).click();
  await expect(page.getByRole("heading", { name: "Перевірка через тиждень" })).toBeFocused();
  await expect(page.locator(".discovery-examples")).toHaveCount(0);
  await expect(page.locator("main")).toContainText(sp.delayed_check.spoken_fi);
  await expect(page.locator("main")).not.toContainText(sp.rule_uk);
  await page.getByLabel(/Впиши стандартну форму замість/).fill(sp.delayed_check.answer_fi);
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByText(/Відповідь через тиждень:.*правильна з першої спроби/)).toBeVisible();
  expect(await serious(page)).toEqual([]);
});
