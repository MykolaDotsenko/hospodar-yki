import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "./fixtures";

/** «Зв'язати думки» (explicit-context-grammar, yki-constructive-alignment, writing-revision, contrast-uk-fi): two sentences become one, then a choppy text. */
interface Pair { a_fi: string; b_fi: string; say_uk: string; links_fi: string[]; answer_fi: string; also_fi: string[]; traps?: { text_fi: string; why_uk: string }[]; why_uk: string }
interface Set_ { id: string; title_uk: string; focus_uk: string; rule_uk: string; pairs: Pair[]; text: { rough_fi: string; model_fi: string; marks_fi: string[]; checks_uk: string[] }; delayed_check: { pairs: Pair[] } }
const { sets } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/grammar/link-ideas-v1.json", import.meta.url), "utf8")) as { sets: Set_[] };
const set = sets.find(s => s.id === "li-syy")!, [one, two] = set.pairs as [Pair, Pair];
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const row = (page: Page, id = set.id) => page.getByTestId("meaning-link").locator(`[data-opens="link:${id}"]`);
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const cue = (page: Page) => page.getByTestId("link-cue");
const rule = (page: Page) => page.locator(".discovery-rule").filter({ visible: true });
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const write = async (page: Page, text: string, button = "Перевірити") => { await page.locator("#link-answer").fill(text); await press(page, button); };

async function open(page: Page) {
  await page.goto("./");
  await page.getByTestId("nav-meaning").click();
  const group = page.getByTestId("meaning-link");
  if (await group.getAttribute("open") === null) await group.locator("summary").click();
}
/** Pairs from `from` on (0-based), each with its key. */
async function rest(page: Page, s: Set_, from: number) {
  for (const [i, p] of s.pairs.entries()) {
    if (i < from) continue;
    if (i > 0) await press(page, `Далі: пара ${i + 1} з 5`);
    await write(page, p.answer_fi);
  }
}

test("link ideas: a wrong link is named with what it says, the key waits for an own repair, and a sentence the app does not know is never called wrong (prompted-self-repair, M3-05)", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId("meaning-link").getByRole("button")).toHaveCount(sets.length);
  await expect(row(page)).not.toContainText(set.focus_uk);                                      // the links are the learner's to find
  await row(page).click();
  await expect(heading(page, "Пара 1 з 5")).toBeFocused();
  await expect(page.getByRole("list", { name: "Приклади" }).getByRole("listitem")).toHaveCount(3);
  await expect(page.getByTestId("link-thoughts").getByRole("listitem")).toHaveText([one.a_fi, one.b_fi]);
  await expect(rule(page)).toHaveCount(0);
  await press(page, "Перевірити");
  await expect(page.getByRole("alert")).toHaveText("Спершу напиши речення.");
  expect(await serious(page)).toEqual([]);

  // both sentences go into the field with one tap; side by side they still say no link
  await press(page, "Узяти обидві думки в поле");
  await expect(page.locator("#link-answer")).toHaveValue(`${one.a_fi} ${one.b_fi}`);
  await expect(page.locator("#link-answer")).toBeFocused();
  await press(page, "Перевірити");
  await expect(heading(page, "Ще раз поглянь")).toBeFocused();
  await expect(cue(page)).toHaveAttribute("data-verdict", "no_link");
  for (const hidden of [one.answer_fi, one.why_uk]) await expect(page.locator("main")).not.toContainText(hidden);
  await expect(page.locator("#link-answer")).toHaveValue(`${one.a_fi} ${one.b_fi}`);            // edited, not typed again
  await write(page, one.answer_fi.replace(",", ""), "Перевірити ще раз");
  await expect(heading(page, "Тепер так")).toBeFocused();
  await expect(page.getByText("Самовиправлення вдалося.")).toBeVisible();
  for (const other of one.also_fi) await expect(page.locator(".link-also")).toContainText(other);
  await expect(rule(page)).toHaveText(set.rule_uk);
  expect(await serious(page)).toEqual([]);

  // a sentence that says the reverse
  await press(page, "Далі: пара 2 з 5");
  await write(page, two.traps![0]!.text_fi);
  await expect(cue(page)).toHaveAttribute("data-verdict", "trap");
  await expect(cue(page)).toContainText(two.traps![0]!.why_uk);
  await press(page, "Порівняти з ключем");
  await expect(heading(page, "Одне з правильних речень")).toBeFocused();
  // another link
  await press(page, "Далі: пара 3 з 5");
  await write(page, `${set.pairs[2]!.a_fi.replace(".", "")}, vaikka tänään on pyhäpäivä.`);
  await expect(cue(page)).toHaveText("Ти вибрав(ла) vaikka, це «хоча». Перечитай українське речення: чи такий там зв'язок?");
  await write(page, set.pairs[2]!.answer_fi, "Перевірити ще раз");
  // a right sentence nobody listed
  await press(page, "Далі: пара 4 з 5");
  await write(page, "Hissi ei toimi, koska katkesivat sähköt.");
  await expect(cue(page)).toHaveAttribute("data-verdict", "open");
  await press(page, "Порівняти з ключем");
  await expect(heading(page, "Порівняй")).toBeFocused();
  await expect(page.getByText("тож він не каже, чи воно правильне")).toBeVisible();
  await press(page, "Далі: пара 5 з 5");
  await write(page, set.pairs[4]!.answer_fi);
  await expect(heading(page, "Так")).toBeFocused();
  // only the pair whose link never came out returns, once
  await press(page, "Далі: ще раз те, що не вийшло");
  await expect(heading(page, "Ще раз ця пара")).toBeFocused();
  await expect(page.getByTestId("link-thoughts")).toContainText(two.b_fi);
  await write(page, two.answer_fi);
  await expect(page.getByRole("button", { name: "Далі: цілий текст" })).toBeVisible();
});

test("link ideas: a choppy text is edited in place; the model comes only after an own version and nothing is scored (writing-revision)", async ({ page }) => {
  await open(page);
  await row(page).click();
  await write(page, one.answer_fi.replace(",", ""));
  await expect(page.getByTestId("link-comma")).toHaveText("Зв'язок на місці. Перед «koska» на письмі ставлять кому.");
  await rest(page, set, 1);
  await press(page, "Далі: цілий текст");
  await expect(heading(page, "Тепер цілий текст")).toBeFocused();
  const field = page.locator("#link-text"), own = set.text.rough_fi.replace("kurssille. Poikani", "kurssille, koska poikani");
  await expect(field).toHaveValue(set.text.rough_fi);
  await press(page, "Порівняти зі зразком");
  await expect(page.getByRole("alert")).toHaveText("Спершу зміни текст: зв'яжи хоча б дві думки.");
  await expect(page.getByTestId("link-model")).toHaveCount(0);
  await field.fill(own);

  // the same step after a reload, with the edited text
  await page.reload();
  await page.getByTestId("nav-meaning").click();
  await row(page).click();
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  await expect(field).toHaveValue(own);
  await press(page, "Порівняти зі зразком");
  await expect(heading(page, "Порівняй два тексти")).toBeFocused();
  await expect(page.getByTestId("link-own")).toHaveText(own);
  await expect(page.getByTestId("link-model")).toHaveText(set.text.model_fi);
  await expect(page.getByTestId("link-model").locator("mark")).toHaveText(set.text.marks_fi);
  for (const c of set.text.checks_uk) await expect(page.locator("main")).toContainText(c);
  await expect(page.getByText("Застосунок його не оцінює.")).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await press(page, "Завершити");
  await expect(page.getByTestId("link-done")).toContainText("Збережено на цьому пристрої.");
  await expect(page.getByTestId("link-done")).toContainText("Збіглося з ключем з першої спроби: 5 з 5.");
  await expect(page.getByTestId("link-done")).toContainText("три нові пари, без правила до останньої відповіді");
  await press(page, "Наступний набір");
  await expect(heading(page, "Пара 1 з 5")).toBeFocused();
});

test("link ideas: seven days later three new pairs, all written before any key or rule, then an own text without a model; the writing workshop offers the check (spaced-retrieval)", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-23T09:00:00+02:00") });
  await open(page);
  await row(page).click();
  await rest(page, set, 0);
  await press(page, "Далі: цілий текст");
  await page.locator("#link-text").fill(set.text.model_fi);
  await press(page, "Порівняти зі зразком");
  await press(page, "Завершити");
  await press(page, "До списку");
  await expect(row(page)).toContainText("перевірка на нових парах");
  await expect(row(page)).toContainText(set.focus_uk);
  await row(page).click();                                                                       // between the runs: the rule and the pairs met, never the new ones
  await expect(page.locator("main")).toContainText(one.answer_fi);
  for (const p of set.delayed_check.pairs) await expect(page.locator("main")).not.toContainText(p.answer_fi);
  await press(page, "До списку");

  await page.clock.setFixedTime(new Date("2026-12-30T09:00:00+02:00"));
  await page.reload();
  await expect(page.getByTestId("nav-meaning")).toContainText("на сьогодні: 1");
  await page.getByTestId("nav-writing").click();
  await page.getByRole("list", { name: "Перед текстом" }).getByRole("button").click();
  const [a, b, c] = set.delayed_check.pairs as [Pair, Pair, Pair];
  await expect(heading(page, "Пара 1 з 3")).toBeFocused();
  for (const [i, text] of [a.traps![0]!.text_fi, b.answer_fi, c.answer_fi].entries()) {
    await expect(heading(page, `Пара ${i + 1} з 3`)).toBeVisible();
    await expect(cue(page)).toHaveCount(0);
    await expect(rule(page)).toHaveCount(0);
    await write(page, text, "Далі");
  }
  await expect(heading(page, "Що вийшло")).toBeFocused();
  await expect(page.getByText("Збіглося з ключем з першої спроби: 2 з 3.")).toBeVisible();
  await expect(cue(page)).toHaveText(a.traps![0]!.why_uk);
  await expect(rule(page)).toHaveText(set.rule_uk);
  await press(page, "Далі: твій текст");
  await expect(page.locator("#link-text")).toHaveValue("");
  await page.locator("#link-text").fill("En pääse tänään juhliin, koska olen töissä. Siksi tulen huomenna.");
  await press(page, "Завершити");
  await expect(page.getByTestId("link-done")).toContainText("Цей набір завершено.");
});

test("link ideas at 320 px: the two thoughts, the field and both texts fit without horizontal scroll", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await open(page);
  expect(await fits()).toBe(true);
  await row(page, "li-onko").click();
  expect(await fits()).toBe(true);
  const s = sets.find(x => x.id === "li-onko")!;
  await write(page, s.pairs[0]!.traps![0]!.text_fi);
  expect(await fits()).toBe(true);
  await write(page, s.pairs[0]!.answer_fi, "Перевірити ще раз");
  await rest(page, s, 1);
  await press(page, "Далі: цілий текст");
  await page.locator("#link-text").fill(s.text.model_fi);
  await press(page, "Порівняти зі зразком");
  expect(await fits()).toBe(true);
});
