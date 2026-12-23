import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "./fixtures";

/** «Весь предмет чи частина» (explicit-context-grammar, contrast-uk-fi; M03, M3-05): the sentence decides the form of the object; a week later four new sentences. */
interface Word { lemma_fi: string; prompt_fi: string; answer_fi: string; accepted_alternatives_fi: string[]; reason: string; why_uk: string; other_forms: { form_fi: string; case_uk: string }[] }
interface Set_ { id: string; title_uk: string; focus_uk: string; rule_uk: string; cue_uk: string; words: Word[]; delayed_check: { words: Word[] } }
const { sets } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/grammar/object-case-v1.json", import.meta.url), "utf8")) as { sets: Set_[] };
const set = sets.find(s => s.id === "ob-kesken")!, kasky = sets.find(s => s.id === "ob-kasky")!;
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const row = (page: Page, id = set.id) => page.locator(`[data-opens="stem:${id}"]`);
const write = async (page: Page, form: string, button = "Перевірити") => { await page.getByLabel(/Впиши форму слова/).fill(form); await page.getByRole("button", { name: button, exact: true }).click(); };
const slip = (page: Page) => page.getByTestId("stem-slip");
const rule = (page: Page) => page.locator(".discovery-rule").filter({ visible: true });

async function open(page: Page) {
  await page.goto("./");
  await page.getByTestId("nav-meaning").click();
  const group = page.getByTestId("meaning-object");
  if (await group.getAttribute("open") === null) await group.locator("summary").click();
}

test("object case: the sentence decides the form; a right word in another form is named, the set's question is asked again and the reason comes only with the key", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId("meaning-object").getByRole("button")).toHaveCount(sets.length);
  await expect(row(page)).not.toContainText(set.focus_uk);
  expect(await serious(page)).toEqual([]);
  await row(page).click();

  const [one, two] = set.words as [Word, Word];
  await expect(page.getByRole("heading", { name: "Слово 1 з 6" })).toBeFocused();
  await expect(page.getByRole("list", { name: "Приклади" }).getByRole("listitem")).toHaveCount(3);
  await expect(rule(page)).toHaveCount(0);
  await write(page, one.other_forms[0]!.form_fi);
  await expect(page.getByRole("heading", { name: "Ще одна спроба" })).toBeFocused();
  await expect(slip(page)).toHaveAttribute("data-slip", "case");
  await expect(slip(page)).toHaveText(`Слово правильне, але це ${one.other_forms[0]!.case_uk}. ${set.cue_uk}`);
  for (const hidden of [one.answer_fi, one.why_uk]) await expect(page.locator("main")).not.toContainText(hidden);
  expect(await serious(page)).toEqual([]);
  await write(page, one.answer_fi, "Перевірити ще раз");
  await expect(page.getByRole("heading", { name: "Тепер так" })).toBeFocused();
  await expect(page.locator(".stem-pair")).toHaveText(`${one.lemma_fi} → ${one.answer_fi}`);
  await expect(page.locator("main")).toContainText(one.why_uk);
  await expect(rule(page)).toHaveText(set.rule_uk);
  await page.getByRole("button", { name: "Далі: слово 2 з 6" }).click();
  await write(page, two.accepted_alternatives_fi[0]!);                                         // «raporttini» is right too
  await expect(page.getByText(`Твоя форма ${two.accepted_alternatives_fi[0]!} теж правильна.`)).toBeVisible();
  await page.getByRole("button", { name: "Далі: слово 3 з 6" }).click();
  const three = set.words[2]!, place = three.other_forms.find(o => o.case_uk === "missä?")!;
  await write(page, place.form_fi);
  await expect(slip(page)).toHaveText(`Слово правильне, але це форма «missä?». ${set.cue_uk}`);
  await write(page, three.answer_fi, "Перевірити ще раз");
  for (const [i, w] of set.words.slice(3).entries()) { await page.getByRole("button", { name: `Далі: слово ${i + 4} з 6` }).click(); await write(page, w.answer_fi); }
  await page.getByRole("button", { name: "Далі: твій текст" }).click();
  await page.getByLabel(/Твій текст фінською/).fill("Luin eilen kirjaa. Kirjoitin viestin.");
  await page.getByRole("button", { name: "Завершити" }).click();
  await expect(page.getByTestId("stem-done")).toContainText("Правильно з першої спроби: 4 з 6. Слово правильне, а форма інша: 2.");
  await expect(page.getByTestId("stem-done")).toContainText("чотири нові речення, правило після них");
  expect(await serious(page)).toEqual([]);
});

test("object case: after a request the whole object keeps its dictionary form, and the key shows it without an arrow", async ({ page }) => {
  await open(page);
  await row(page, kasky.id).click();
  const one = kasky.words[0]!;
  expect([one.reason, one.answer_fi]).toEqual(["no_n", one.lemma_fi]);
  await write(page, one.other_forms.find(o => o.case_uk === "форма на -n")!.form_fi);
  await expect(slip(page)).toHaveText(`Слово правильне, але це форма на -n. ${kasky.cue_uk}`);
  await write(page, one.lemma_fi, "Перевірити ще раз");
  await expect(page.locator(".stem-pair")).toHaveText(one.lemma_fi);
});

test("object case: seven days later four new sentences, no verdict and no rule before the last one", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-23T09:00:00+02:00") });
  await open(page);
  await row(page).click();
  for (const [i, w] of set.words.entries()) { if (i > 0) await page.getByRole("button", { name: `Далі: слово ${i + 1} з 6` }).click(); await write(page, w.answer_fi); }
  await page.getByRole("button", { name: "Далі: твій текст" }).click();
  await page.getByLabel(/Твій текст фінською/).fill("Luin eilen kirjaa.");
  await page.getByRole("button", { name: "Завершити" }).click();
  await page.getByRole("button", { name: "До списку" }).click();
  await expect(row(page)).toContainText("перевірка на нових реченнях");

  await page.clock.setFixedTime(new Date("2026-12-30T09:00:00+02:00"));
  await page.reload();
  await expect(page.getByTestId("nav-meaning")).toContainText("на сьогодні: 1");
  await page.getByTestId("nav-meaning").click();
  await expect(row(page)).toContainText("перевірка сьогодні: нові речення, без правила");
  await row(page).click();
  const words = set.delayed_check.words;
  await expect(page.getByText(/Чотири нові речення/)).toBeVisible();
  await write(page, words[0]!.other_forms[0]!.form_fi, "Далі");
  await expect(slip(page)).toHaveCount(0);
  for (const w of words.slice(1)) { await expect(rule(page)).toHaveCount(0); await write(page, w.answer_fi, "Далі"); }
  await expect(page.getByText("Правильно з першої спроби: 3 з 4.")).toBeVisible();
  await expect(rule(page)).toHaveText(set.rule_uk);
  expect(await serious(page)).toEqual([]);
});

test("object case: where either form is right, the same sentence comes twice and the translation decides; the other form is called right Finnish that says something else (explicit-context-grammar, contrast-uk-fi)", async ({ page }) => {
  const both = sets.find(s => s.id === "ob-kaksi-muotoa")!, [one] = both.words as [Word], twin = both.words.find(w => w !== one && w.prompt_fi === one.prompt_fi)!;
  await open(page);
  await row(page, both.id).click();
  await expect(page.getByText(/граматично правильні обидві форми/)).toBeVisible();
  await write(page, twin.answer_fi);
  await expect(slip(page)).toHaveText(`Речення правильне, але каже інше: ти обираєш форму на -n. ${both.cue_uk}`);
  await expect(page.locator("main")).not.toContainText(one.why_uk);
  expect(await serious(page)).toEqual([]);
  await write(page, one.answer_fi, "Перевірити ще раз");
  await expect(rule(page)).toHaveText(both.rule_uk);
  for (const [i, w] of both.words.slice(1).entries()) { await page.getByRole("button", { name: `Далі: слово ${i + 2} з 6` }).click(); await write(page, w.answer_fi); }
  await page.getByRole("button", { name: "Далі: твій текст" }).click();
  await expect(page.getByText(/^Слова набору/)).toHaveText(`Слова набору: ${[...new Set(both.words.map(w => w.lemma_fi))].join(", ")}`);
  await page.getByLabel(/Твій текст фінською/).fill("Luin eilen kirjaa. Luin kirjan.");
  await page.getByRole("button", { name: "Завершити" }).click();
  await expect(page.getByTestId("stem-done")).toContainText("Правильно з першої спроби: 5 з 6. Слово правильне, а форма інша: 1.");
  await expect(page.getByTestId("stem-done")).toContainText("два нові речення, кожне двічі, правило після них");
});
