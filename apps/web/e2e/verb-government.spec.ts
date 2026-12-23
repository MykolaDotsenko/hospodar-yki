import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "./fixtures";

/** «Дієслово вирішує відмінок» (chunk-learning, contrast-uk-fi; M3-06): the learner recalls the case a verb asks for; a week later the same verbs in new sentences. */
interface Word { verb_fi: string; governs_fi: string; lemma_fi: string; prompt_fi: string; answer_fi: string; accepted_alternatives_fi: string[]; other_forms: { form_fi: string; case_uk: string }[]; spoken_forms_fi?: string[] }
interface Set_ { id: string; title_uk: string; focus_uk: string; rule_uk: string; mixed?: boolean; words: Word[]; delayed_check: { words: Word[] } }
const { sets } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/grammar/verb-government-v1.json", import.meta.url), "utf8")) as { sets: Set_[] };
const set = sets.find(s => s.id === "rk-pitaa")!, oppia = sets.find(s => s.id === "rk-oppia")!;
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const row = (page: Page, id = set.id) => page.locator(`[data-opens="stem:${id}"]`);
const write = async (page: Page, form: string, button = "Перевірити") => { await page.getByLabel(/Впиши форму слова/).fill(form); await page.getByRole("button", { name: button, exact: true }).click(); };
const slip = (page: Page) => page.getByTestId("stem-slip");
/** The first sentence of the rule names the verbs of the set with their questions. */
const ruleShown = (page: Page) => page.locator(".discovery-rule").filter({ visible: true });

async function open(page: Page) {
  await page.goto("./");
  await page.getByTestId("nav-meaning").click();
  const group = page.getByTestId("meaning-rektio");
  if (await group.getAttribute("open") === null) await group.locator("summary").click();
}
async function rest(page: Page, words: Word[], from: number) {
  for (let n = from; n < words.length; n++) {
    await page.getByRole("button", { name: `Далі: слово ${n + 1} з ${words.length}` }).click();
    await write(page, words[n]!.answer_fi);
  }
}

test("verb government: the case is the learner's own decision; a right word in another case is named as such without the key, and the list of verbs stays closed until the last word", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId("meaning-rektio").getByRole("button")).toHaveCount(sets.length);
  await expect(row(page)).toContainText("ще не пройдено");
  await expect(row(page)).not.toContainText(set.focus_uk);
  expect(await serious(page)).toEqual([]);
  await row(page).click();

  const [one, two] = set.words as [Word, Word];
  await expect(page.getByRole("heading", { name: "Слово 1 з 6" })).toBeFocused();
  await expect(page.getByRole("list", { name: "Приклади" }).getByRole("listitem")).toHaveCount(3);
  await expect(page.locator("main")).not.toContainText(`${one.verb_fi} ${one.governs_fi}`);       // the question of this verb is what has to be recalled
  expect(await serious(page)).toEqual([]);
  await write(page, one.other_forms[0]!.form_fi);
  await expect(page.getByRole("heading", { name: "Ще одна спроба" })).toBeFocused();
  await expect(slip(page)).toHaveAttribute("data-slip", "case");
  await expect(slip(page)).toHaveText("Слово правильне, але це партитив (mitä? ketä?). Після pitää потрібна інша форма.");
  await expect(page.locator("main")).not.toContainText(one.answer_fi);
  await expect(page.locator("main")).not.toContainText(`${one.verb_fi} ${one.governs_fi}`);
  expect(await serious(page)).toEqual([]);
  await write(page, one.answer_fi, "Перевірити ще раз");
  await expect(page.getByRole("heading", { name: "Тепер так" })).toBeFocused();
  await expect(page.locator(".stem-pair")).toHaveText(`${one.verb_fi} ${one.governs_fi} → ${one.answer_fi}`);   // the chunk: verb, question, form
  await expect(ruleShown(page)).toHaveCount(0);                                                  // the rule would answer the five verbs to come

  await page.getByRole("button", { name: "Далі: слово 2 з 6" }).click();
  await write(page, two.accepted_alternatives_fi[0]!);
  await expect(page.getByRole("heading", { name: "Так", exact: true })).toBeVisible();
  await expect(page.getByText(`Твоя форма ${two.accepted_alternatives_fi[0]!} теж правильна.`)).toBeVisible();
  await rest(page, set.words, 2);
  await page.getByRole("button", { name: "Далі: твій текст" }).click();
  await expect(ruleShown(page)).toHaveCount(0);
  await expect(page.getByText(/Дієслова набору:/)).toContainText(set.words.map(w => w.verb_fi).join(", "));
  await page.getByText("Який відмінок після кожного").click();
  await expect(ruleShown(page)).toHaveText(set.rule_uk);
  await page.getByLabel(/Твій текст фінською/).fill("Pidän keväästä. Odotan lomaa.");
  await page.getByRole("button", { name: "Завершити" }).click();
  await expect(page.getByTestId("stem-done")).toContainText("Правильно з першої спроби: 5 з 6. Слово правильне, а відмінок інший: 1.");
  await expect(page.getByTestId("stem-done")).toContainText("ті самі дієслова в нових реченнях, правило після них");
  expect(await serious(page)).toEqual([]);
});

test("verb government: a form people say is called spoken, not wrong", async ({ page }) => {
  await open(page);
  await row(page, oppia.id).click();
  const at = oppia.words.findIndex(w => w.spoken_forms_fi);
  for (const w of oppia.words.slice(0, at)) { await write(page, w.answer_fi); await page.getByRole("button", { name: /^Далі: слово/ }).click(); }
  await write(page, oppia.words[at]!.spoken_forms_fi![0]!);
  await expect(slip(page)).toHaveAttribute("data-slip", "spoken");
  await expect(slip(page)).toHaveText("Так кажуть у розмові. У листі чи офіційному тексті потрібна інша форма.");
});

test("verb government: seven days later the same six verbs come back in new sentences, without a verdict or the rule before the last one", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-23T09:00:00+02:00") });
  await open(page);
  await row(page).click();
  await write(page, set.words[0]!.answer_fi);
  await rest(page, set.words, 1);
  await page.getByRole("button", { name: "Далі: твій текст" }).click();
  await page.getByLabel(/Твій текст фінською/).fill("Pidän keväästä.");
  await page.getByRole("button", { name: "Завершити" }).click();
  await page.getByRole("button", { name: "До списку" }).click();
  await expect(row(page)).toContainText("перевірка на нових реченнях");
  await row(page).click();
  await expect(page.getByText(/Навчання · дієслово й відмінок/)).toBeVisible();
  for (const w of set.delayed_check.words) await expect(page.locator("main")).not.toContainText(w.answer_fi);

  await page.clock.setFixedTime(new Date("2026-12-30T09:00:00+02:00"));
  await page.reload();
  await expect(page.getByTestId("nav-meaning")).toContainText("на сьогодні: 1");
  await page.getByTestId("nav-meaning").click();
  await expect(row(page)).toContainText("перевірка сьогодні: ті самі дієслова, нові речення, без правила");
  await expect(row(page)).not.toContainText(set.focus_uk);
  await row(page).click();
  const words = set.delayed_check.words;
  await expect(page.getByText(/Ті самі шість дієслів у нових реченнях/)).toBeVisible();
  await write(page, words[0]!.other_forms[0]!.form_fi, "Далі");
  await expect(page.getByRole("heading", { name: "Слово 2 з 6" })).toBeFocused();
  await expect(slip(page)).toHaveCount(0);
  for (const w of words.slice(1)) { await expect(ruleShown(page)).toHaveCount(0); await write(page, w.answer_fi, "Далі"); }
  await expect(page.getByText("Правильно з першої спроби: 5 з 6.")).toBeVisible();
  await expect(page.locator("mark.discovery-target")).toHaveCount(6);
  await expect(ruleShown(page)).toHaveText(set.rule_uk);
  expect(await serious(page)).toEqual([]);
});
