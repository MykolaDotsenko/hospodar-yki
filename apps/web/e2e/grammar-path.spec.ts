import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, openTile, test, type Page, tileSays } from "./fixtures";

/**
 * «Граматика крок за кроком» (explicit-context-grammar, contrast-uk-fi, interleaving, spaced-retrieval): one path of
 * rules A1.3 → B2.1. Own guess → rule → ten sentences → own sentence; new sentences after a week and after a month.
 */
interface Item { kind: "choose" | "write"; prompt_fi: string; uk: string; answer_fi: string; options_fi?: string[]; why_uk: string; slips: { fi: string; uk: string }[] }
interface Rule { id: string; level: string; title_uk: string; guess: { answer: number }; rule_uk: string[]; lesson: Item[]; mix: Item[]; check: Item[]; check_later: Item[] }
const { rules } = JSON.parse(readFileSync(new URL("../../../learning/exercises/grammar/path/grammar-path-v1.json", import.meta.url), "utf8")) as { rules: Rule[] };
const { rules: further } = JSON.parse(readFileSync(new URL("../../../learning/exercises/grammar/path/grammar-path-again-v1.json", import.meta.url), "utf8")) as { rules: { rule_id: string; items: Item[] }[] };
const again = further.find(f => f.rule_id === rules[0]!.id)!.items;
const byPrompt = new Map([...rules.flatMap(r => [...r.lesson, ...r.mix, ...r.check, ...r.check_later]), ...again].map(i => [i.prompt_fi + i.uk, i] as const));
const [one, two] = rules as [Rule, Rule], DRAFTS = "hospodar-yki:web:grammar-path-drafts:v1";
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true }).click();
const shot = async (page: Page, name: string) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }); };
const now = async (page: Page) => byPrompt.get(await page.locator("p.prompt").first().evaluate(p => p.textContent! + p.previousElementSibling!.textContent!))!;
async function give(page: Page, item: Item, form = item.answer_fi, button = "Перевірити") {
  if (item.kind === "choose") await page.getByRole("radio", { name: form, exact: true }).check(); else await page.getByLabel(/Впиши потрібну форму/).fill(form);
  await press(page, button);
}
async function openPath(page: Page) {
  await openTile(page, "nav-rules");
  await expect(heading(page, "Граматика крок за кроком")).toBeVisible();
}
/** From «Що тут спільного?» to the first sentence. */
async function throughRule(page: Page, rule: Rule) {
  await expect(heading(page, "Що тут спільного?")).toBeVisible();
  await page.getByRole("radio").nth(rule.guess.answer).check();
  await press(page, "Перевірити здогад");
  await expect(heading(page, "Правило")).toBeFocused();
  await press(page, "До вправ");
}
/** Right answers to the end of the sentences, from the one on the screen. */
async function rest(page: Page, from: number, of: number) {
  for (let n = from; n <= of; n++) {
    await expect(heading(page, `Речення ${n} з ${of}`)).toBeVisible();
    await give(page, await now(page));
    await expect(heading(page, "Так")).toBeVisible();
    if (n < of) await press(page, "Наступне речення");
  }
}
async function lesson(page: Page, rule: Rule, of = 10) {
  await throughRule(page, rule);
  await rest(page, 1, of);
  await press(page, "До власного речення");
  await page.getByLabel(/Твій текст фінською/).fill("Minä asun Oulussa ja opiskelen suomea.");
  await press(page, "Завершити");
  await expect(page.getByTestId("path-done")).toContainText("Збережено на цьому пристрої");
}

test("the path of rules: own guess before the rule, a wrong form is named without the key and repaired, what never came out returns at the end, a reload keeps the place", async ({ page }) => {
  await page.goto("./");
  await tileSays(page, "nav-grammar", "Перше правило");
  await openPath(page);
  await expect(page.getByTestId("path-lead")).toContainText("Почни звідси");
  await expect(page.locator("details[data-testid^='path-']")).toHaveCount(6);
  await expect(page.getByTestId("path-mix")).toHaveCount(0);                                     // nothing to mix yet
  expect(await serious(page)).toEqual([]);
  await shot(page, "path-list");
  await page.getByTestId("path-lead").getByRole("button").click();
  await expect(heading(page, "Що тут спільного?")).toBeVisible();
  await expect(page.getByTestId("rule-text")).toHaveCount(0);
  await press(page, "Перевірити здогад");
  await expect(page.getByRole("alert")).toContainText("Спершу обери один варіант");
  expect(await serious(page)).toEqual([]);
  await shot(page, "path-guess");
  await page.getByRole("radio").nth((one.guess.answer + 1) % 3).check();
  await press(page, "Перевірити здогад");
  await expect(page.locator("main")).toContainText("Насправді інакше.");
  await expect(page.getByTestId("rule-text")).toContainText("Порівняй з українською");
  expect(await serious(page)).toEqual([]);
  await shot(page, "path-rule");
  await press(page, "До вправ");

  const first = one.lesson[0]!, wrong = first.slips[0]!;
  await expect(heading(page, "Речення 1 з 10")).toBeFocused();
  await shot(page, "path-item");
  await give(page, first, wrong.fi);
  await expect(heading(page, "Ще одна спроба")).toBeFocused();
  await expect(page.getByTestId("path-slip")).toHaveText(wrong.uk);
  await expect(page.locator("main")).not.toContainText(first.why_uk);
  expect(await serious(page)).toEqual([]);
  await shot(page, "path-repair");
  await page.reload();
  await openPath(page);
  await expect(page.getByTestId("path-lead")).toContainText("Не завершено");
  await press(page, "Продовжити");
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  await give(page, first, first.answer_fi, "Перевірити ще раз");
  await expect(heading(page, "Тепер так")).toBeFocused();
  await press(page, "Наступне речення");

  const second = one.lesson[1]!;                                                                 // given up: it returns after the others
  await give(page, second, second.slips[0]!.fi);
  await press(page, "Показати відповідь");
  await expect(page.locator("main")).toContainText(second.answer_fi);
  await press(page, "Наступне речення");
  await rest(page, 3, 10);
  await press(page, "Ще раз те, що не вийшло");
  await expect(heading(page, "Ще раз це речення")).toBeFocused();
  await expect(page.locator("p.prompt")).toHaveText(second.prompt_fi);
  await give(page, second);
  await press(page, "До власного речення");
  await expect(heading(page, "Твоє речення")).toBeFocused();
  expect(await serious(page)).toEqual([]);
  await shot(page, "path-own");
  await page.getByLabel(/Твій текст фінською/).fill("Minä asun Oulussa ja opiskelen suomea.");
  await press(page, "Завершити");
  await expect(page.getByTestId("path-done")).toContainText("Правильно з першої спроби: 8 з 10");
  await expect(page.getByTestId("path-done")).toContainText("П'ять нових речень на це правило");
  expect(await serious(page)).toEqual([]);
  await shot(page, "path-done");
  expect(await page.evaluate(k => localStorage.getItem(k), DRAFTS)).toBeNull();
  await press(page, "До списку");
  await expect(page.locator(`[data-opens="path:${one.id}"]`)).toContainText("востаннє 8 з 10");
});

test("the path of rules: a week later five new sentences come before any key, Home names the check; the second rule ends with a sentence of the first, and «Впереміш» opens", async ({ page }) => {
  test.slow();
  await page.clock.install({ time: new Date("2026-12-23T09:00:00+02:00") });
  await page.goto("./");
  await openPath(page);
  await page.getByTestId("path-lead").getByRole("button").click();
  await lesson(page, one);
  await press(page, /^Наступне правило/);
  await throughRule(page, two);
  for (let n = 1; n <= 10; n++) { await give(page, await now(page)); await press(page, "Наступне речення"); }
  const mixed = await now(page);
  expect(one.mix.map(i => i.prompt_fi)).toContain(mixed.prompt_fi);                              // an earlier rule, in sentences of its own
  await give(page, mixed);
  await expect(page.locator("main")).toContainText(`Правило: ${one.title_uk}`);
  await press(page, "До власного речення");
  await page.getByLabel(/Твій текст фінською/).fill("Me puhumme suomea.");
  await press(page, "Завершити");
  await expect(page.getByTestId("path-done")).toContainText("Попередні правила");
  await press(page, "До списку");
  await expect(page.getByTestId("path-mix")).toBeVisible();
  await page.locator(`[data-opens="path:${one.id}"]`).click();                                    // waiting: the rule may be read, the coming sentences are not here
  for (const i of one.check) await expect(page.locator("main")).not.toContainText(i.prompt_fi.replace("___", "").trim());
  await shot(page, "path-read");

  await page.clock.setFixedTime(new Date("2026-12-30T09:00:00+02:00"));
  await page.reload();
  await tileSays(page, "nav-rules", "на сьогодні: 2");
  await openPath(page);
  await expect(page.getByTestId("path-lead")).toContainText("Перевірка сьогодні");
  await press(page, "Почати перевірку");
  await expect(heading(page, "Речення 1 з 5")).toBeVisible();
  await expect(page.getByTestId("rule-text")).toHaveCount(0);
  const [bad, ...good] = one.check as [Item, ...Item[]];
  await give(page, bad, bad.slips[0]!.fi, "Далі");
  await expect(heading(page, "Речення 2 з 5")).toBeFocused();                                    // no verdict, no key: straight on
  await expect(page.getByTestId("path-slip")).toHaveCount(0);
  for (const i of good) await give(page, i, i.answer_fi, "Далі");
  await expect(page.locator("main")).toContainText("Правильно з першої спроби: 4 з 5");
  await expect(page.locator("mark.discovery-target")).toHaveCount(5);
  expect(await serious(page)).toEqual([]);
  await shot(page, "path-check");
});

test("the path of rules: the short check of a level says where to start and locks nothing; no sideways scroll at 320 px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("./");
  await openPath(page);
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  expect(await fits()).toBe(true);
  const level = rules.filter(r => r.level === "A2.1"), group = page.getByTestId("path-A2.1");
  await group.locator("summary").click();
  await group.getByRole("button", { name: /^Що вже знаєш/ }).click();
  for (let n = 1; n <= level.length; n++) {
    await expect(heading(page, `Речення ${n} з ${level.length}`)).toBeVisible();
    const item = await now(page);
    await give(page, item, n === 2 ? item.slips[0]!.fi : item.answer_fi, "Далі");
  }
  await expect(page.locator("main")).toContainText(`${level.length - 1} з ${level.length}`);
  await press(page, "Зберегти й побачити, з чого почати");
  await expect(page.getByTestId("path-done")).toContainText(level[1]!.title_uk);
  expect(await serious(page)).toEqual([]);
  expect(await fits()).toBe(true);
  await shot(page, "path-probe");
  await press(page, "До цього правила");
  await expect(heading(page, "Що тут спільного?")).toBeVisible();
  await page.getByRole("radio").first().check();
  await press(page, "Перевірити здогад");
  expect(await fits()).toBe(true);
  await shot(page, "path-rule-320");
});

test("the path of rules: a rule that did not hold after a month comes back in a week with sentences not met before, and is done only when a month later it held", async ({ page }) => {
  test.slow();
  const on = async (day: string) => { await page.clock.setFixedTime(new Date(`${day}T09:00:00+02:00`)); await page.reload(); await openPath(page); await press(page, "Почати перевірку"); };
  /** Five sentences, the first `wrong` of them with a slip; the prompts that were asked. */
  const five = async (wrong: number) => {
    const asked: string[] = [];
    for (let n = 1; n <= 5; n++) {
      await expect(heading(page, `Речення ${n} з 5`)).toBeVisible();
      const item = await now(page);
      asked.push(item.prompt_fi);
      await give(page, item, n <= wrong ? item.slips[0]!.fi : item.answer_fi, "Далі");
    }
    await expect(page.locator("main")).toContainText(`Правильно з першої спроби: ${5 - wrong} з 5`);
    return asked;
  };
  const own = async () => { await press(page, "До власного речення"); await page.getByLabel(/Твій текст фінською/).fill("Me puhumme suomea."); await press(page, "Завершити"); };
  await page.clock.install({ time: new Date("2026-12-23T09:00:00+02:00") });
  await page.goto("./");
  await openPath(page);
  await page.getByTestId("path-lead").getByRole("button").click();
  await lesson(page, one);
  await on("2026-12-30");
  await five(0);
  await own();
  await expect(page.getByTestId("path-done")).toContainText("Тримається. Ще одна перевірка");
  await on("2027-01-29");
  await five(2);
  await own();
  await expect(page.getByTestId("path-done")).toContainText("Поки не тримається, тож правило повернеться");
  expect(await serious(page)).toEqual([]);
  await shot(page, "path-returns");

  await on("2027-02-05");
  await expect(page.locator(".eyebrow")).toContainText("ще раз без правила");
  await expect(page.getByTestId("rule-text")).toHaveCount(0);
  expect(await five(1)).toEqual(again.slice(0, 5).map(i => i.prompt_fi));
  expect(await serious(page)).toEqual([]);
  await shot(page, "path-again");
  await press(page, "Завершити");                                                                // sentences only: no own text is asked again
  await expect(page.getByTestId("path-done")).toContainText("Тримається. Ще одна перевірка");
  await on("2027-03-07");
  expect(await five(0)).toEqual(again.slice(5).map(i => i.prompt_fi));
  await press(page, "Завершити");
  await expect(page.getByTestId("path-done")).toContainText("Через місяць правило тримається.");
  await shot(page, "path-held");
  await press(page, "До списку");
  await expect(page.locator(`[data-opens="path:${one.id}"]`)).toContainText("востаннє 5 з 5");
});
