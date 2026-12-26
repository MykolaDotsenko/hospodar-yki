import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, openTile, test, type Page, tileSays } from "./fixtures";

/**
 * «Цілі речення» and «Чи тримається основа» (explicit-context-grammar, spaced-retrieval, prompted-self-repair,
 * contrast-uk-fi, unseen-diagnostics): a whole sentence from memory, the same set on other days until it is nearly clean
 * twice running, new sentences two weeks later; then the ground under the YKI preparation, without any help.
 */
interface Sentence { uk: string; fi: string; accept_fi: string[]; words: [string, string][]; why_uk: string }
interface Bank { sets: { id: string; title_uk: string; train: Sentence[]; fresh: Sentence[] }[] }
const read = (f: string) => JSON.parse(readFileSync(new URL(`../../../learning/exercises/grammar/sentences/${f}`, import.meta.url), "utf8"));
const { sets } = read("whole-sentences-v1.json") as Bank, stage = (read("base-check-v1.json") as { stages: { id: string; title_uk: string; forms: Sentence[][] }[] }).stages[0]!;
const [set] = sets as [Bank["sets"][number]], byUk = new Map([...set.train, ...set.fresh, ...stage.forms.flat()].map(x => [x.uk, x]));
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true }).click();
const field = (page: Page) => page.getByLabel("Усе речення фінською");
const asked = async (page: Page) => byUk.get((await page.locator("p.prompt").first().textContent())!)!;
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
const inFlatLetters = (s: string) => s.toLowerCase().replaceAll("ä", "a").replaceAll("ö", "o");
async function openSentences(page: Page) {
  await openTile(page, "nav-sentences");
  await expect(heading(page, "Цілі речення")).toBeVisible();
}
/** Every sentence right at first, from number `from`. */
async function clean(page: Page, from = 1) {
  for (let n = from; n <= 12; n++) {
    await expect(heading(page, `Речення ${n} з 12`)).toBeVisible();
    await field(page).fill((await asked(page)).fi);
    await press(page, "Перевірити");
    await expect(heading(page, "Так")).toBeVisible();
    await press(page, n < 12 ? "Наступне речення" : /^(Завершити|Ще раз те, що не вийшло)$/);
  }
}

test("whole sentences: the own answer comes first, the wrong words are named without the key, a reload keeps the place, a sentence given up returns until it comes", async ({ page }) => {
  await page.goto("./");
  await tileSays(page, "nav-sentences", "Правила в дії");
  await openSentences(page);
  await expect(page.getByTestId("sentences-lead")).toContainText(set.title_uk);
  expect(await serious(page)).toEqual([]);
  await press(page, "Почати: 12 речень");
  await expect(heading(page, "Речення 1 з 12")).toBeFocused();
  await press(page, "Перевірити");
  await expect(page.getByRole("alert")).toContainText("Спершу напиши речення");
  expect(await serious(page)).toEqual([]);

  const first = set.train.find(x => /[äö]/.test(x.fi) && !x.accept_fi.length)!;                   // go to a sentence with ä: the dots are the first slip of a keyboard
  let n = 1;
  while ((await asked(page)).uk !== first.uk) { await field(page).fill((await asked(page)).fi); await press(page, "Перевірити"); await press(page, "Наступне речення"); n++; }
  await field(page).fill(inFlatLetters(first.fi));
  await field(page).press("Enter");                                                               // Enter answers, it adds no line
  await expect(heading(page, "Ще одна спроба")).toBeFocused();
  await expect(page.getByTestId("sentence-look")).toContainText("літери ті, але крапки над ä чи ö інші");
  await expect(page.locator("main")).not.toContainText(first.why_uk);
  await expect(page.locator(".key-sentence")).toHaveCount(0);
  await expect(field(page)).toHaveValue(inFlatLetters(first.fi));                                  // the own sentence is there to be mended
  expect(await serious(page)).toEqual([]);
  await page.reload();
  await openSentences(page);
  await expect(page.getByTestId("sentences-lead")).toContainText("Не завершено");
  await press(page, "Продовжити");
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  await expect(heading(page, "Ще одна спроба")).toBeVisible();
  await field(page).fill(first.fi);
  await press(page, "Перевірити ще раз");
  await expect(heading(page, "Тепер так")).toBeFocused();
  await expect(page.locator("main")).toContainText(`Твоя перша відповідь: ${inFlatLetters(first.fi)}`);   // the first answer stays what it was
  await expect(page.locator("audio")).toHaveCount(1);
  await press(page, "Наступне речення");

  const second = await asked(page);
  await press(page, "Не знаю");
  await expect(heading(page, "Ось це речення")).toBeFocused();
  await expect(page.locator(".key-sentence")).toHaveText(second.fi);
  expect(await serious(page)).toEqual([]);
  await press(page, "Наступне речення");
  await clean(page, n + 2);
  for (const x of [first, second]) {                                                              // what did not come at first, mended or not, is written once more from memory
    await expect(heading(page, "Ще раз це речення")).toBeFocused();
    await expect(page.locator("p.prompt")).toHaveText(x.uk);
    await expect(field(page)).toHaveValue("");
    await field(page).fill(x.fi);
    await press(page, "Перевірити");
    await press(page, x === first ? "Далі" : "Завершити");
  }
  const done = page.getByTestId("sentences-done");
  await expect(done).toContainText("З першого разу: 10 з 12");
  await expect(done).toContainText("Майже без помилок");
  expect(await serious(page)).toEqual([]);
  await press(page, "До списку");
  await expect(page.locator(`[data-opens="sentences:${set.id}"]`)).toContainText("завтра");
});

test("whole sentences: nearly clean on two days brings eight new sentences two weeks later, with every key after the last answer; Home names them", async ({ page }) => {
  test.slow();
  await page.clock.install({ time: new Date("2026-12-27T09:00:00+02:00") });
  await page.goto("./");
  await openSentences(page);
  await press(page, "Почати: 12 речень");
  await clean(page);
  await expect(page.getByTestId("sentences-done")).toContainText("Ще одне таке заняття поспіль");
  await page.clock.setFixedTime(new Date("2026-12-28T09:00:00+02:00"));
  await page.reload();
  await openSentences(page);
  await expect(page.getByTestId("sentences-lead")).toContainText("На сьогодні");
  await press(page, "Ще раз ці речення");
  await expect(page.locator("details", { hasText: "Слова цього речення" })).not.toHaveAttribute("open", /.*/);   // the words are one tap away now
  await clean(page);
  await expect(page.getByTestId("sentences-done")).toContainText("вісім нових речень");

  await page.clock.setFixedTime(new Date("2027-01-11T09:00:00+02:00"));
  await page.reload();
  await expect(page.locator("main")).toContainText(`Вісім нових речень: «${set.title_uk}»`);          // Home names what is due
  await openSentences(page);
  await press(page, "До нових речень");
  const fresh = new Set(set.fresh.map(x => x.uk)), wrong: string[] = [];
  for (let n = 1; n <= 8; n++) {
    await expect(heading(page, `Речення ${n} з 8`)).toBeVisible();
    const x = await asked(page);
    expect(fresh.has(x.uk)).toBe(true);
    if (n === 1) wrong.push(x.fi);
    await field(page).fill(n === 1 ? "En tiedä vielä" : x.fi);
    await press(page, "Далі");
    await expect(page.locator(".key-sentence")).toHaveCount(n < 8 ? 0 : 8);                         // no verdict and no key before the last one
  }
  await expect(heading(page, "Що вийшло")).toBeFocused();
  await expect(page.locator("main")).toContainText("Вийшло з першого разу: 7 з 8");
  await expect(page.locator(".key-sentence").first()).toHaveText(wrong[0]!);
  await page.getByRole("checkbox", { name: /Зарахувати/ }).check();
  await expect(page.locator("main")).toContainText("Вийшло з першого разу: 8 з 8");
  expect(await serious(page)).toEqual([]);
  await press(page, "Зберегти");
  await expect(page.getByTestId("sentences-done")).toContainText("Набір пройдено");
  await expect(page.getByTestId("sentences-done")).toContainText("З них зараховано тобою: 1");
  await press(page, "До списку");
  await expect(page.locator(`[data-opens="sentences:${set.id}"]`)).toContainText("пройдено");
});

test("the ground before YKI: eight new sentences, five words and five by ear without help, every key at the end, what to go back to; nothing is locked and nothing scrolls sideways at 320 px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("./");
  await openTile(page, "nav-base");
  await expect(heading(page, "Чи тримається основа")).toBeVisible();
  expect(await fits(page)).toBe(true);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: new RegExp(`^${stage.title_uk}`) }).click();
  for (let n = 1; n <= 8; n++) {
    await expect(heading(page, `Завдання ${n} з 18`)).toBeVisible();
    if (n === 8) await press(page, "Пропустити"); else { await field(page).fill((await asked(page)).fi); await press(page, "Далі"); }
    await expect(page.locator(".key-sentence")).toHaveCount(0);
  }
  await expect(page.locator("main")).toContainText("Впиши пропущене слово в потрібній формі");
  expect(await fits(page)).toBe(true);
  await page.locator("#base-word").fill("xx");
  await press(page, "Далі");
  await page.reload();
  await openTile(page, "nav-base");
  await expect(page.locator(`[data-opens="sentences:${stage.id}"]`)).toContainText("не завершено");
  await page.locator(`[data-opens="sentences:${stage.id}"]`).click();
  await expect(heading(page, "Завдання 10 з 18")).toBeVisible();
  for (let n = 10; n <= 18; n++) {
    await expect(heading(page, `Завдання ${n} з 18`)).toBeVisible();
    await expect(page.locator("audio")).toHaveCount(n > 13 ? 1 : 0);
    if (n === 14) expect(await serious(page)).toEqual([]);
    await press(page, "Пропустити");
  }
  await expect(heading(page, "Відповіді")).toBeFocused();
  await expect(page.locator("main")).toContainText("Цілі речення: 7 з 8");
  await expect(page.locator(".key-sentence")).toHaveCount(18);
  expect(await fits(page)).toBe(true);
  expect(await serious(page)).toEqual([]);
  await press(page, "Що це означає");
  const done = page.getByTestId("base-done");
  await expect(done).toContainText("Цілі речення: 7 з 8 — тримається");
  await expect(done).toContainText("Слова: 0 з 5 — ще хитається");
  await expect(done).toContainText("нічого не замкнено");
  await press(page, /^Додати до мого словника: \d+$/);
  await expect(page.locator("main")).toContainText("Слова вже в «Моєму словнику»");
  expect(await fits(page)).toBe(true);
  expect(await serious(page)).toEqual([]);
  await press(page, "До підготовки до YKI");
  await expect(heading(page, "Підготовка до YKI")).toBeVisible();
});
