import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "./fixtures";

/** «Де, звідки, куди» (contrast-uk-fi, explicit-context-grammar; M01, IV2-04, IV2-AC-08): a place form built from the verb's question and the type of place. */
type Relation = "in" | "from" | "into"; type Series = "inner" | "outer";
interface Word { lemma_fi: string; prompt_fi: string; answer_fi: string; verb_fi: string; relation: Relation; series: Series; why_uk: string; other_forms: { form_fi: string; relation: Relation; series: Series }[] }
interface Set_ { id: string; title_uk: string; focus_uk: string; rule_uk: string; cue_uk: string; words: Word[]; explain: { prompt_uk: string; model_uk: string }; delayed_check: { words: Word[] } }
const { sets } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/grammar/place-cases-v1.json", import.meta.url), "utf8")) as { sets: Set_[] };
const set = sets.find(s => s.id === "pa-unohtaa")!;
const FI: Record<Relation, string> = { in: "missä?", from: "mistä?", into: "mihin?" }, UK: Record<Relation, string> = { in: "де", from: "звідки", into: "куди" };
const WHERE: Record<Series, string> = { inner: "усередині", outer: "на поверхні чи відкритому місці" };
const says = (p: { relation: Relation; series: Series }) => `${FI[p.relation]} (${UK[p.relation]}), ${WHERE[p.series]}`;
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const row = (page: Page, id = set.id) => page.locator(`[data-opens="stem:${id}"]`);
const builder = (page: Page) => page.getByTestId("place-builder");
const pick = async (page: Page, p: { relation: Relation; series: Series }) => {
  await builder(page).getByRole("radio", { name: `${FI[p.relation]} ${UK[p.relation]}` }).check();
  await builder(page).getByRole("radio", { name: WHERE[p.series] }).check();
};
const write = async (page: Page, form: string, button = "Перевірити") => { await page.getByLabel(/Впиши форму слова/).fill(form); await page.getByRole("button", { name: button, exact: true }).click(); };
const slip = (page: Page) => page.getByTestId("stem-slip");
const rule = (page: Page) => page.locator(".discovery-rule").filter({ visible: true });

async function open(page: Page) {
  await page.goto("./");
  await page.getByTestId("nav-meaning").click();
  const group = page.getByTestId("meaning-place");
  if (await group.getAttribute("open") === null) await group.locator("summary").click();
}
/** Words from `from` on (0-based), all right, with the cards where they come. */
async function rest(page: Page, words: Word[], from: number) {
  for (const [i, w] of words.entries()) {
    if (i < from) continue;
    if (i > 0) await page.getByRole("button", { name: `Далі: слово ${i + 1} з 6` }).click();
    if (i < 4) await pick(page, w); else await expect(builder(page)).toHaveCount(0);
    await write(page, w.answer_fi);
  }
}

test("place builder (IV2-04, IV2-AC-08): the picture is drawn from the learner's own two choices, made in plain lists, and says nothing about right or wrong before the form is written", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId("meaning-place").getByRole("button")).toHaveCount(sets.length);
  await expect(row(page)).not.toContainText(set.focus_uk);
  await row(page).click();
  const one = set.words[0]!, said = one.other_forms.find(o => o.relation === "in" && o.series === one.series)!;

  await expect(page.getByRole("heading", { name: "Слово 1 з 6" })).toBeFocused();
  await expect(page.getByRole("list", { name: "Приклади" }).getByRole("listitem")).toHaveCount(3);
  await expect(builder(page).getByRole("img")).toHaveCount(0);
  await write(page, one.answer_fi);                                                            // no choice, no answer: the two decisions are the task
  await expect(page.getByRole("alert")).toHaveText("Спершу обери питання й тип місця.");
  await expect(page.getByRole("heading", { name: "Слово 1 з 6" })).toBeVisible();

  // keyboard alone: the first list, then the second; the picture follows
  await builder(page).getByRole("radio", { name: /missä/ }).focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await expect(builder(page).getByRole("img")).toHaveAttribute("data-relation", "in");
  await expect(builder(page).getByRole("img")).toHaveAttribute("data-series", "inner");
  await expect(builder(page).locator("figcaption")).toHaveText(`Твоя схема: ${says(said)}.`);
  for (const hidden of [one.why_uk, set.explain.model_uk]) await expect(page.locator("main")).not.toContainText(hidden);
  expect(await serious(page)).toEqual([]);

  // a wrong form is answered with what it says, in the same picture; the key stays away
  await write(page, said.form_fi);
  await expect(page.getByRole("heading", { name: "Ще одна спроба" })).toBeFocused();
  await expect(slip(page)).toHaveAttribute("data-slip", "case");
  await expect(slip(page).getByRole("img")).toHaveAttribute("data-relation", "in");
  await expect(slip(page)).toContainText(`Твоя форма каже: ${says(said)}.`);
  await expect(slip(page)).toContainText(`Тип місця правильний. Подумай, про що питає ${one.verb_fi}: уже там, звідти чи туди?`);
  for (const hidden of [one.answer_fi, one.why_uk]) await expect(page.locator("main")).not.toContainText(hidden);
  expect(await serious(page)).toEqual([]);
  await write(page, one.answer_fi, "Перевірити ще раз");
  await expect(page.getByText(`На схемі ти обрав(ла) інше: ${says(said)}.`)).toBeVisible();
  await expect(page.locator(".place-figure")).toContainText(`${one.verb_fi} → ${says(one)}`);
  await expect(page.locator(".place-figure").getByRole("img")).toHaveAttribute("data-relation", one.relation);
  expect(await serious(page)).toEqual([]);
});

test("place builder: the cards fall away after four words, an own explanation comes before the model and the rule, then an own text (contrast-uk-fi, explicit-context-grammar)", async ({ page }) => {
  await open(page);
  await row(page).click();
  const third = set.words[2]!, flat = third.other_forms.find(o => o.relation === third.relation) ?? third.other_forms.find(o => o.series !== third.series)!;
  await rest(page, set.words.slice(0, 2), 0);
  await page.getByRole("button", { name: "Далі: слово 3 з 6" }).click();
  await pick(page, flat);
  await write(page, flat.form_fi);
  if (flat.relation === third.relation) await expect(slip(page)).toContainText(`Питання ${FI[third.relation]} правильне. ${set.cue_uk}`);
  await write(page, third.answer_fi, "Перевірити ще раз");
  await rest(page, set.words, 3);
  await expect(rule(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Далі: поясни сам(а)" }).click();
  await expect(page.getByRole("heading", { name: "Поясни сам(а)" })).toBeFocused();
  await expect(page.locator("main")).toContainText(set.explain.prompt_uk);
  for (const hidden of [set.explain.model_uk]) await expect(page.locator("main")).not.toContainText(hidden);
  await page.getByRole("button", { name: "Порівняти зі зразком" }).click();
  await expect(page.getByRole("alert")).toHaveText("Спершу поясни своїми словами.");
  await page.getByLabel(/Твоє пояснення/).fill("Бо рукавички потрапили туди.");
  await page.getByRole("button", { name: "Порівняти зі зразком" }).click();
  await expect(page.getByRole("heading", { name: "Твій текст" })).toBeFocused();
  await expect(page.getByTestId("stem-explained")).toContainText("Твоє пояснення: Бо рукавички потрапили туди.");
  await expect(page.getByTestId("stem-explained")).toContainText(set.explain.model_uk);
  await expect(rule(page)).toHaveText(set.rule_uk);
  expect(await serious(page)).toEqual([]);

  // the same step after a reload, with the explanation still there
  await page.getByLabel(/Твій текст фінською/).fill("Unohdin avaimet kotiin.");
  await page.reload();
  await page.getByTestId("nav-meaning").click();
  await row(page).click();
  await expect(page.getByTestId("stem-explained")).toContainText("Бо рукавички потрапили туди.");
  await expect(page.getByLabel(/Твій текст фінською/)).toHaveValue("Unohdin avaimet kotiin.");
  await page.getByRole("button", { name: "Завершити" }).click();
  await expect(page.getByTestId("stem-done")).toContainText("Правильно з першої спроби: 5 з 6. Схему складено правильно: 3 з 4. Слово правильне, а форма інша: 1.");
  await expect(page.getByTestId("stem-done")).toContainText("чотири нові речення, правило після них");
});

test("place builder: seven days later four new sentences without cards, and no verdict or rule before the last one", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-23T09:00:00+02:00") });
  await open(page);
  await row(page).click();
  await rest(page, set.words, 0);
  await page.getByRole("button", { name: "Далі: поясни сам(а)" }).click();
  await page.getByLabel(/Твоє пояснення/).fill("Бо туди.");
  await page.getByRole("button", { name: "Порівняти зі зразком" }).click();
  await page.getByLabel(/Твій текст фінською/).fill("Unohdin avaimet kotiin.");
  await page.getByRole("button", { name: "Завершити" }).click();
  await page.getByRole("button", { name: "До списку" }).click();

  await page.clock.setFixedTime(new Date("2026-12-30T09:00:00+02:00"));
  await page.reload();
  await expect(page.getByTestId("nav-meaning")).toContainText("на сьогодні: 1");
  await page.getByTestId("nav-meaning").click();
  await row(page).click();
  const words = set.delayed_check.words;
  for (const [i, w] of words.entries()) {
    await expect(builder(page)).toHaveCount(0);
    await expect(rule(page)).toHaveCount(0);
    await expect(slip(page)).toHaveCount(0);
    await write(page, i === 0 ? w.other_forms[0]!.form_fi : w.answer_fi, "Далі");
  }
  await expect(page.getByText("Правильно з першої спроби: 3 з 4.")).toBeVisible();
  await expect(rule(page)).toHaveText(set.rule_uk);
  await page.getByRole("button", { name: "Далі: твій текст" }).click();
  await expect(page.getByTestId("stem-explained")).toHaveCount(0);
});

test("place builder at 320 px: two lists, the picture beside its words and the field fit without horizontal scroll (IV2-10)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page);
  await row(page).click();
  await pick(page, set.words[0]!);
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(await fits()).toBe(true);
  const box = await builder(page).locator("figure").evaluate(f => { const [a, b] = [...f.children].map(c => c.getBoundingClientRect()) as [DOMRect, DOMRect]; return { beside: b.left >= a.right, inside: b.right <= window.innerWidth }; });
  expect(box).toEqual({ beside: true, inside: true });
  await write(page, set.words[0]!.other_forms[0]!.form_fi);
  expect(await fits()).toBe(true);
});
