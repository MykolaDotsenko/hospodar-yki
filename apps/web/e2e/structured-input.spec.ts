import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "./fixtures";

/** «Що вирішує закінчення» (structured-input-grammar): understand the ending first, then write it; a day-7 check before the rule. */
interface Item { text_fi: string; cue_fi: string; question_uk: string; options_uk: string[]; correct_index: number }
interface Form { prompt_fi: string; answer_fi: string }
interface InputSet { id: string; title_uk: string; focus_uk: string; rule_uk: string; items: Item[]; form: Form; delayed_check: { items: Item[]; form: Form } }
const { sets } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/grammar/structured-input-v1.json", import.meta.url), "utf8")) as { sets: InputSet[] };
const set = sets[0]!, DRAFTS = "hospodar-yki:web:structured-input-drafts:v1";
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const row = (page: Page) => page.locator(`[data-opens="input:${set.id}"]`);
const choose = (page: Page, i: Item, right = true) => page.getByRole("group", { name: i.question_uk }).getByRole("button").nth(right ? i.correct_index : (i.correct_index + 1) % i.options_uk.length).click();

async function open(page: Page) {
  await page.goto("./");
  await page.getByTestId("nav-meaning").click();
  await expect(page.getByRole("heading", { name: "Форма і значення", level: 1 })).toBeVisible();
}

test("what an ending decides: understanding comes first and open; two answers without the rule, then the rule; an unfinished run resumes; the own form gets its key after a repair; both results are saved apart", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId("meaning-input")).toHaveAttribute("open", "");               // before producing: understanding is the open group
  await expect(page.getByTestId("meaning-form")).not.toHaveAttribute("open", "");
  await expect(page.getByRole("list", { name: "Що вирішує закінчення" }).getByRole("button")).toHaveCount(sets.length);
  await expect(row(page)).toContainText("ще не пройдено");
  await expect(row(page)).not.toContainText(set.focus_uk);                                      // the focus states the rule: not before the first run
  expect(await serious(page)).toEqual([]);
  await row(page).click();

  await expect(page.getByRole("heading", { name: "Речення 1 з 5" })).toBeFocused();
  await expect(page.getByText(set.items[0]!.text_fi, { exact: true })).toBeVisible();
  await choose(page, set.items[0]!, false);                                                     // a wrong first answer stays wrong
  await expect(page.getByRole("heading", { name: "Тут інше значення" })).toBeFocused();
  await expect(page.locator("mark.discovery-target")).toHaveText(set.items[0]!.cue_fi);
  await expect(page.getByRole("heading", { name: "Правило" })).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Далі: нове речення" }).click();
  await choose(page, set.items[1]!);
  await expect(page.getByRole("heading", { name: "Правило" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Закінчення і значення" })).toBeVisible();

  await page.reload();                                                                          // mid-run: the same step, the first answer kept
  await page.getByTestId("nav-meaning").click();
  await expect(row(page)).toContainText("незавершене — продовжиться з того самого кроку");
  await row(page).click();
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  for (const i of set.items.slice(2)) {
    await page.getByRole("button", { name: "Далі: нове речення" }).click();
    await choose(page, i);
  }
  await page.getByRole("button", { name: "Далі: написати форму" }).click();

  await expect(page.getByRole("heading", { name: "Тепер напиши форму" })).toBeFocused();
  await expect(page.locator("main")).not.toContainText(set.form.answer_fi);
  await page.getByLabel(/Впиши форму слова/).fill("väärä");
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByRole("heading", { name: "Ще одна спроба" })).toBeVisible();
  await expect(page.locator("main")).not.toContainText(set.form.answer_fi);                     // still no key: the rule only
  expect(await serious(page)).toEqual([]);
  await page.getByLabel(/Ще раз форма слова/).fill(set.form.answer_fi);
  await page.getByRole("button", { name: "Перевірити ще раз" }).click();
  await expect(page.getByText("Зрозуміло одразу: 4 з 5.")).toBeVisible();
  await expect(page.getByText("Форма: ще не та.")).toBeVisible();
  await expect(page.getByText(/керована спроба, не самостійна/)).toBeVisible();
  await page.getByRole("button", { name: "Далі: твій текст" }).click();
  await page.getByLabel(/Твій текст фінською/).fill("Huomenna matkustan kotiin.");
  await page.getByRole("button", { name: "Завершити" }).click();
  await expect(page.getByTestId("input-done")).toContainText("Збережено на цьому пристрої");
  await expect(page.getByTestId("input-done")).toContainText("спершу нові речення, правило після них");
  expect(await page.evaluate(k => localStorage.getItem(k), DRAFTS)).toBeNull();
});

test("what an ending decides: by ear the sentence is hidden and cannot be answered before it sounds; asking for the text counts as reading, and the screen names the synthetic voice", async ({ page }) => {
  await open(page);
  await expect(page.getByRole("button", { name: "Читати" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "На слух" }).click();
  await expect(page.getByTestId("input-mode-note")).toContainText("Голос синтетичний, один; записи ніхто не прослуховував");
  await row(page).click();
  const [one, two] = [set.items[0]!, set.items[1]!];
  await expect(page.locator("main")).not.toContainText(one.text_fi);
  const answers = page.getByRole("group", { name: one.question_uk }).getByRole("button");
  await expect(answers.first()).toBeDisabled();
  const audio = page.getByTestId("input-by-ear").locator("audio");
  expect(await audio.evaluate(e => { const a = e as HTMLAudioElement; return [a.paused, a.autoplay, a.preload]; })).toEqual([true, false, "none"]);
  const file = await page.request.get(await audio.evaluate(e => (e as HTMLAudioElement).src));
  expect((await file.body()).subarray(0, 4).toString("latin1")).toBe("OggS");
  expect(await serious(page)).toEqual([]);
  await audio.evaluate(e => e.dispatchEvent(new Event("playing")));
  await expect(answers.first()).toBeEnabled();
  await choose(page, one);
  await expect(page.getByText(one.text_fi, { exact: true })).toBeVisible();                     // the text comes with the key
  await page.getByRole("button", { name: "Далі: нове речення" }).click();
  await expect(page.locator("main")).not.toContainText(two.text_fi);
  await page.getByRole("button", { name: "Показати текст" }).click();
  await expect(page.getByText(two.text_fi, { exact: true })).toBeVisible();
  await choose(page, two);
  const draft = await page.evaluate(k => localStorage.getItem(k), DRAFTS);
  expect(JSON.parse(draft!)[set.id].events.filter((e: { type: string }) => e.type === "CHOOSE").map((e: { by: string }) => e.by)).toEqual(["ear", "text"]);
});

test("what an ending decides: after seven days new sentences and a new form come before the rule, with no key in between; Home counts the check and the list tells both runs", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-22T09:00:00+02:00") });
  await open(page);
  await row(page).click();
  for (const [n, i] of set.items.entries()) {
    await choose(page, i);
    await page.getByRole("button", { name: n < 4 ? "Далі: нове речення" : "Далі: написати форму" }).click();
  }
  await page.getByLabel(/Впиши форму слова/).fill(set.form.answer_fi);
  await page.getByRole("button", { name: "Перевірити" }).click();
  await page.getByRole("button", { name: "Далі: твій текст" }).click();
  await page.getByLabel(/Твій текст фінською/).fill("Matkustan huomenna.");
  await page.getByRole("button", { name: "Завершити" }).click();
  await page.getByRole("button", { name: "До списку" }).click();
  await expect(row(page)).toBeFocused();
  await expect(row(page)).toContainText("перевірка на нових реченнях");
  await row(page).click();                                                                      // between the runs: to reread, never the check's sentences
  await expect(page.getByRole("heading", { name: "Перший раз" })).toBeVisible();
  for (const i of set.delayed_check.items) await expect(page.locator("main")).not.toContainText(i.text_fi);

  await page.clock.setFixedTime(new Date("2026-12-29T09:00:00+02:00"));
  await page.reload();
  await expect(page.getByTestId("nav-meaning")).toContainText("на сьогодні: 1");
  await page.getByTestId("nav-meaning").click();
  await expect(row(page)).toContainText("перевірка сьогодні: нові речення, без правила");
  await expect(row(page)).not.toContainText(set.focus_uk);
  await row(page).click();
  const [a, b] = [set.delayed_check.items[0]!, set.delayed_check.items[1]!];
  await expect(page.getByRole("heading", { name: "Речення 1 з 2" })).toBeVisible();
  await choose(page, a, false);
  await expect(page.getByRole("heading", { name: "Речення 2 з 2" })).toBeFocused();              // no key, no rule: straight on
  await expect(page.locator("mark.discovery-target")).toHaveCount(0);
  await choose(page, b);
  await page.getByLabel(/Впиши форму слова/).fill(set.delayed_check.form.answer_fi);
  await expect(page.locator("main")).not.toContainText(a.text_fi);
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByText("Зрозуміло одразу: 1 з 2.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Речення перевірки" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Правило" })).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Далі: твій текст" }).click();
  await page.getByLabel(/Твій текст фінською/).fill("Tulin eilen kotiin.");
  await page.getByRole("button", { name: "Завершити" }).click();
  await expect(page.getByTestId("input-done")).toContainText("Цей набір завершено.");
  await page.getByRole("button", { name: "До списку" }).click();
  await expect(row(page)).toContainText("пройдено · через тиждень: зрозуміло 1 з 2, форма з першої спроби");
});
