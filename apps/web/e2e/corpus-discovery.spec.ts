import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";
import { openReviewer } from "./helpers.ts";

/** «Відкрий правило сам(а)» (guided-corpus-discovery): real sentences → own hypothesis → rule → new sentence → own sentence; day-7 check. */
type Gap = { prompt_fi: string; answer_fi: string; lemma_fi: string };
type Set = { id: string; title_uk: string; examples: { text_fi: string; target_fi: string }[]; hypothesis: { options_uk: string[]; correct_index: number };
  rule_uk: string; new_situation: Gap; delayed_check: Gap };
const sets: Set[] = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/grammar/corpus-discovery-v1.json", import.meta.url), "utf8")).sets;
const set = sets.find(s => s.id === "cd-numeral-par")!;
const wrongOption = set.hypothesis.options_uk.find((_, i) => i !== set.hypothesis.correct_index)!;
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const rows = (page: Page) => page.getByRole("list", { name: "Форма слова" }).getByRole("button");
type ChoiceGap = Gap & { choices_fi: string[] };
const collocations: (Set & { new_situation: ChoiceGap; delayed_check: ChoiceGap })[] = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/grammar/corpus-collocations-v1.json", import.meta.url), "utf8")).sets;
const collocationRows = (page: Page) => page.getByRole("list", { name: "Сталі звороти: яке дієслово?" }).getByRole("button");
async function openList(page: Page) {
  await page.goto("./");
  await expect(page.locator(".today")).toBeVisible();
  await page.getByTestId("nav-discovery").click();
  await expect(page.getByRole("heading", { name: "Відкрий правило сам(а)", level: 1 })).toBeVisible();
}

test("corpus discovery: hypothesis frozen before the rule, first answer before the key, resumes after a reload, own sentence ungraded; the check after 7 days asks another sentence before any example", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-01T10:00:00") });
  await openList(page);
  await expect(page).toHaveTitle("Відкрий правило сам(а) — Hospodar YKI");
  await expect(rows(page)).toHaveCount(sets.length);
  await expect(page.locator("main")).toContainText("FinnTreeBank / UD Finnish-FTB (FIN-CLARIN), CC BY 4.0");   // attribution where the sentences are used
  expect(await serious(page)).toEqual([]);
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
  await page.getByTestId("nav-discovery").click();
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
  await rows(page).filter({ hasText: set.title_uk }).click();
  await expect(page.getByRole("heading", { name: set.title_uk })).toBeFocused();
  await expect(page.locator("main")).not.toContainText(set.delayed_check.prompt_fi.split("___")[0]!.trim());
  await expect(page.locator("main")).not.toContainText(set.delayed_check.answer_fi);
  expect(await page.evaluate(() => localStorage.getItem("hospodar-yki:web:discovery-drafts:v1"))).toBeNull();

  // Day 7: Home names the check; the run starts at the new sentence, with no example and no rule before the answer.
  await page.clock.setFixedTime(new Date("2026-12-08T09:00:00"));
  await page.goto("./");
  await expect(page.getByTestId("nav-discovery")).toContainText("перевірка сьогодні: 1");
  await page.getByTestId("nav-discovery").click();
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
  await page.getByTestId("nav-discovery").click();
  await expect(rows(page).filter({ hasText: kanssa.title_uk })).toContainText("ще не пройдено");
});

test("collocation noticing: the verb is chosen among three forms with nothing preselected; a wrong first choice goes straight to the key (no coin-toss repair) and is named; the day-7 check is another corpus sentence before any example", async ({ page }) => {
  const col = collocations[0]!;
  const wrong = col.new_situation.choices_fi.find(c => c !== col.new_situation.answer_fi)!;
  await page.clock.install({ time: new Date("2026-12-01T10:00:00") });
  await openList(page);
  await expect(collocationRows(page)).toHaveCount(collocations.length);
  await expect(rows(page)).toHaveCount(sets.length);                                            // the word-form sets stay a group of their own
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
  await page.getByTestId("nav-discovery").click();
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
