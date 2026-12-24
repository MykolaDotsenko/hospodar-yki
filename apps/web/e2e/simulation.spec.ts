import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "./fixtures";

/** «Симуляція YKI»: one choice to start, exam conditions inside, and an answer to «how did it go and what now» (EXAM-09, EXAM-PILLAR-01/06). */
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => `${v.id}: ${v.nodes[0]?.target}`);
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const next = (page: Page) => page.getByRole("button", { name: "Seuraava" });
const NO_LEVEL = /твій рівень|\d\s*%|прогноз складання|складеш|taso [A-C1-6]/i;
async function begin(page: Page, name: string) {
  await page.goto("./");
  await page.getByTestId("door-exam").click();
  await page.getByRole("button", { name }).click();
  await expect(page.getByRole("heading", { name: "Ohjeet", level: 1 })).toBeVisible();
}
/** Goes through the whole attempt; `answer` fills the task in hand (or leaves it empty). */
async function walk(page: Page, tasks: number, answer: (n: number) => Promise<void>) {
  await page.getByRole("button", { name: "Aloita", exact: true }).click();
  for (let n = 1; n <= tasks; n++) {
    await expect(page.getByText(`Tehtävä ${n} / ${tasks}`)).toBeVisible();
    await answer(n);
    if (n < tasks) await next(page).click();
  }
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeFocused();
}
const part = (page: Page, skill: string) => page.getByTestId("exam-points").locator(`[data-skill=${skill}]`);

test("the simulation starts from one choice: full, middle or short, each with its size, own practice time and an unseen set; recordings sound twice and speaking has no way back, parts close; the own settings stay one tap away", async ({ page }) => {
  await page.goto("./");
  await page.getByTestId("door-exam").click();
  const full = page.getByTestId("format-full"), middle = page.getByTestId("format-large"), short = page.getByTestId("format-mini");
  await expect(full).toContainText("71 завдання · до");
  await expect(full).toContainText("час на кожну частину");
  await expect(full.locator(".exam-parts li")).toHaveText([/Читання 28 завдань · \d+ хв/, /Аудіювання 28 завдань · \d+ хв/, /Письмо 3 завдання · 45 хв/, /Говоріння 12 завдань · \d+ хв/]);
  await expect(full).toContainText("ці завдання ти ще не бачив(ла)");
  await expect(middle).toContainText("37 завдань · до 1 год 50 хв, час на кожну частину");
  await expect(short).toContainText("без таймера");
  await expect(page.locator("main")).toContainText("Часу на частини OPH не публікує, тож тут він навчальний.");
  await expect(page.locator("main")).toContainText("не офіційний YKI");
  await expect(page.getByLabel("Скільки разів можна слухати запис")).toBeHidden();             // the settings are folded: nothing to decide before the start
  expect(await serious(page)).toEqual([]);

  await page.getByRole("button", { name: "Почати середню" }).click();
  const ohjeet = page.locator("main");
  await expect(ohjeet).toContainText("Puhumisen osassa et voi palata edelliseen tehtävään.");
  await page.getByRole("button", { name: "Aloita", exact: true }).click();
  await expect(page.getByText("Tehtävä 1 / 37")).toBeVisible();
  await expect(page.getByTestId("exam-rules")).toContainText("Правила цієї спроби");
  await next(page).click();
  await expect(page.getByText("Tehtävä 2 / 37")).toBeVisible();
  await expect(page.getByRole("button", { name: "Edellinen" })).toBeEnabled();                 // inside reading the learner may go back
  for (let n = 3; n <= 13; n++) await next(page).click();
  await expect(page.getByText("Tehtävä 13 / 37")).toBeVisible();
  await expect(page.getByRole("button", { name: "Kuuntele äänite (jäljellä 2)" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edellinen" })).toBeDisabled();                // the reading part is closed
  for (let n = 14; n <= 30; n++) await next(page).click();
  await expect(page.getByText("Tehtävä 30 / 37")).toBeVisible();
  await expect(page.getByRole("button", { name: "Edellinen" })).toHaveCount(0);                // speaking: only forward
});

test("the full simulation, from the first text to the results (EXAM-02, EXAM-PILLAR-06): 28 questions on five texts, 28 on six recordings, three texts to write, then the told story, a conversation that speaks, situations and an opinion; two points of 56 for two right answers, and no example or key before the end", async ({ page }) => {
  test.setTimeout(240_000);
  const set = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/exam-patterns/full-sets/set-01.json", import.meta.url), "utf8"));
  await begin(page, "Почати повну симуляцію");
  await expect(page.locator("main")).toContainText("Keskustelussa kuulet toisen ihmisen puheenvuorot");
  await page.getByRole("button", { name: "Aloita", exact: true }).click();
  const at = (n: number) => expect(page.getByText(`Tehtävä ${n} / 71`)).toBeVisible();
  /** Answers with the option the bank calls right (`right`), or leaves the task empty. */
  const choose = async (q: { type: string; options_fi?: string[]; correct_index?: number; answer?: boolean }) =>               // by its text: the options stand in another order on the sheet
    page.locator(".choices-set").getByLabel(q.type === "true_false" ? (q.answer ? "Oikein" : "Väärin") : q.options_fi![q.correct_index!]!, { exact: true }).check();
  const reading = set.reading.flatMap((u: { questions: object[] }) => u.questions), listening = set.listening.flatMap((u: { questions: object[] }) => u.questions);
  expect([reading.length, listening.length]).toEqual([28, 28]);
  const heard = 29 + listening.findIndex((q: { type: string }) => q.type !== "open");             // the first question on a recording that has options
  for (let n = 1; n <= 28; n++) { await at(n); if (n === 1) await choose(reading[0]); await next(page).click(); }
  for (let n = 29; n <= 56; n++) { await at(n); if (n === heard) await choose(listening[n - 29]); if (n === 30) await expect(page.locator(".exam-passage")).toHaveCount(0); await next(page).click(); }
  for (let n = 57; n <= 59; n++) { await at(n); await page.getByRole("textbox").fill("Hei! Kiitos viestistä. Tulen mielelläni."); await next(page).click(); }
  await at(60);                                                                                  // the told story: one of two topics, each on its own line
  expect((await page.locator(".exam-prompt").innerText()).split("\n").length).toBeGreaterThan(2);
  await next(page).click();
  await expect(page.locator(".exam-talk")).toBeVisible();                                     // the conversation is one sheet: the other person speaks
  await expect(page.getByText(set.speaking.find((u: { kind: string }) => u.kind === "dialogue").turns[0].line_fi)).toHaveCount(0);
  await expect(page.getByText(/ключ:|Можлива відповідь|Правильно/)).toHaveCount(0);
  for (let n = 61; n <= 70; n++) { await at(n); await next(page).click(); }                       // five turns, five situations, then the opinion
  await at(71);
  await page.getByRole("button", { name: "Lopeta koe" }).click(); await page.getByRole("button", { name: "Lopeta koe" }).click();
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeFocused();
  await expect(part(page, "reading").getByTestId("exam-points-n")).toHaveText(/^1 з \d+$/);
  await expect(part(page, "listening").getByTestId("exam-points-n")).toHaveText(/^1 з \d+$/);
  expect(await page.locator("main").innerText()).not.toMatch(NO_LEVEL);
  expect(await serious(page)).toEqual([]);
});

test("results: points per part, weak spots and at most three things to improve, each opening an exercise of that part; the own check of writing and speaking is kept; no level, percentage or forecast", async ({ page }) => {
  await begin(page, "Почати коротку");
  await walk(page, 9, async n => {
    const options = page.locator(".choices-set input[type=radio]"), text = page.locator("textarea.answer");
    if (n === 2) return;                                                                          // left empty on purpose
    if (await options.count()) await options.last().check();
    else await text.fill("Hei! Voin tulla perjantaina, koska minulla on silloin aikaa.");
  });
  const main = page.locator("main");
  await expect(main.locator("h2")).toContainText(["Твої бали", "Слабкі місця", "Що покращити", "Відповіді по завданнях"]);
  await expect(page.getByTestId("exam-points").locator("> li")).toHaveCount(4);
  await expect(part(page, "reading").getByTestId("exam-points-n")).toHaveText(/^\d з 2$|^\d з 3$/);
  await expect(part(page, "reading")).toContainText("1 завдання без відповіді");
  await expect(part(page, "writing")).toContainText("Автоматичних балів тут немає.");
  await expect(part(page, "writing").getByTestId("exam-points-n")).toHaveCount(0);               // no number before the learner has looked
  await expect(main).toContainText("Як бали переходять у рівень, OPH не публікує");
  const moves = page.locator(".exam-moves > li");
  await expect(moves.first()).toContainText("Читання: відповідай на все.");
  expect(await moves.count()).toBeLessThanOrEqual(3);
  expect(await main.innerText()).not.toMatch(NO_LEVEL);
  expect(await serious(page)).toEqual([]);

  // The own check: the points of the task beside the own text, then the number, then the advice that follows from it.
  await part(page, "writing").getByRole("button", { name: "Перевірити: письмо" }).click();
  const writing = page.locator(".answer-group[data-skill=writing]"), task = writing.getByTestId("own-check").first();
  await expect(task.getByRole("radio").first()).toBeFocused();
  await expect(writing.getByTestId("exam-own-text").first()).toContainText("Voin tulla perjantaina");
  const rows = task.getByRole("radiogroup"), n = await rows.count();
  for (let i = 0; i < n; i++) await rows.nth(i).getByRole("radio", { name: i === 0 ? "Немає" : "Є", exact: true }).check();
  await expect(part(page, "writing").getByTestId("exam-points-n")).toHaveText(`${n - 1} з ${n}`);
  await expect(part(page, "writing")).toContainText("не оцінка екзаменатора");
  await expect(page.getByTestId("exam-weak")).toContainText("Письмо — прохання із завдання, яких немає в тексті");
  await expect(moves.filter({ hasText: "Письмо: прохання із завдання" })).toHaveCount(1);
  expect(await serious(page)).toEqual([]);

  await page.reload();                                                                           // kept with the finished attempt
  await page.getByTestId("section-exam").click();
  await expect(part(page, "writing").getByTestId("exam-points-n")).toHaveText(`${n - 1} з ${n}`);
  await moves.filter({ hasText: "Письмо" }).getByRole("button", { name: "Тренувати: письмо" }).click();
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toHaveCount(0);
  await expect(page.locator("main h1")).toBeFocused();
  await expect(main).toContainText("Письмо");                                                    // an exercise of this exam part, with the way back to it
  await page.goBack();
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeVisible();                   // the results wait
});

test("the simulation on a 320 px phone: the full format starts within one screen and a half, the results show the points first, no sideways scroll", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("./");
  await page.getByTestId("door-exam").click();
  const start = page.getByRole("button", { name: "Почати повну симуляцію" });
  await expect(start).toBeVisible();
  expect(await start.evaluate(b => b.getBoundingClientRect().bottom + scrollY)).toBeLessThan(720 * 1.5);
  expect(await overflow(page)).toBe(0);
  await page.getByRole("button", { name: "Почати коротку" }).click();
  await walk(page, 9, async () => { const t = page.locator("textarea.answer"); if (await t.count()) await t.fill("Hei!"); });
  const points = page.getByTestId("exam-points");
  expect(await points.evaluate(p => p.getBoundingClientRect().top + scrollY)).toBeLessThan(400);
  expect(await overflow(page)).toBe(0);
  await part(page, "speaking").getByRole("button", { name: "Перевірити: говоріння" }).click();
  await expect(page.locator(".answer-group[data-skill=speaking]").getByTestId("own-check").first()).toBeInViewport();
  expect(await overflow(page)).toBe(0);
  for (const b of await page.getByTestId("own-check").first().locator("label").all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});
