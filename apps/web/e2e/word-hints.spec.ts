import AxeBuilder from "@axe-core/playwright";
import { expect, test, openTile, type Page } from "./fixtures";

/**
 * Hints in «Мій словник» (keyword-mnemonic-retrieval, spaced-retrieval; LE-01, DEC-08): one at a time, only when the learner
 * asks, named before they open. A word recalled with a hint is no miss: it comes once more and returns sooner.
 */
const DAY1 = new Date("2026-12-27T09:00:00+02:00"), DAY2 = new Date("2026-12-28T09:00:00+02:00");
const calm = async (page: Page) => {
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze()).violations.map(v => v.id)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
};
const openWords = async (page: Page) => { await openTile(page, "nav-words"); await expect(page.getByRole("heading", { level: 1, name: "Мій словник" })).toBeVisible(); };
async function addOwn(page: Page, fi: string, uk: string, sentence: string) {
  await page.getByLabel("Фінське слово або фраза").fill(fi);
  await page.getByLabel("Речення з цим словом").fill(sentence);
  await page.getByLabel("Значення українською").fill(uk);
  await page.getByRole("button", { name: "Додати в словник" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Додано:" })).toContainText(fi);
}
async function addFromHousing(page: Page, words: string[], things: boolean) {
  await page.getByRole("button", { name: /^Готові набори за темами/ }).click();
  await page.getByRole("button", { name: /^Житло та побут/ }).click();
  if (things) await page.locator("summary", { hasText: "Предмети з фото" }).click();
  for (const w of words) await page.getByRole("checkbox", { name: new RegExp(`^${w} — `) }).check();
  await page.getByRole("button", { name: `Додати: ${words.length}` }).click();
  await page.getByRole("button", { name: "Інші теми" }).click();
  await page.getByRole("button", { name: "До словника" }).click();
}
const hints = (page: Page) => page.getByTestId("word-hints");
const heading = (page: Page) => page.getByTestId("word-study").getByRole("heading", { level: 1 });

test("a meaning recalled with hints: the photo and one letter, never the meaning; the word comes once more, counts as recalled and keeps its step, so it returns sooner than a word recalled alone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.clock.install({ time: DAY1 });
  await page.goto("./");
  await openWords(page);
  await addFromHousing(page, ["avain", "hissi"], true);
  await page.getByRole("button", { name: /^Вчити: 2/ }).click();
  const run = page.getByTestId("word-study"), big = run.locator(".prompt .word-big"), UK: Record<string, string> = { avain: "ключ", hissi: "ліфт" };
  const first = (await big.textContent())!;
  await expect(run.locator("img")).toHaveCount(0);                                                // no hint before it is asked for
  await expect(hints(page).getByRole("listitem")).toHaveCount(0);
  for (;;) {                                                                                       // every hint there is, one tap each
    const more = hints(page).getByRole("button");
    if (!await more.count()) break;
    const named = (await more.textContent())!.replace(/^.*?: /, "");
    await more.click();
    const newest = hints(page).getByRole("listitem").last();
    await expect(newest).toBeFocused();
    await expect(newest).toContainText(new RegExp(named, "i"));                                    // the button said what it would open
  }
  await expect(hints(page).locator("[data-hint=photo] img")).toHaveAttribute("alt", "Фото до цього слова");
  await expect(hints(page).locator("[data-hint=letter]")).toContainText(`${UK[first]![0]}, усього 4 літери`);
  await expect(hints(page)).not.toContainText(UK[first]!);
  await calm(page);
  await run.getByRole("button", { name: "Показати значення" }).click();
  await expect(hints(page)).toHaveCount(0);
  await run.getByRole("button", { name: "Пам'ятаю" }).click();
  await expect(big).not.toHaveText(first);
  await expect(hints(page).getByRole("listitem")).toHaveCount(0);                                  // the hints belonged to the other word
  await run.getByRole("button", { name: "Показати значення" }).click();
  await run.getByRole("button", { name: "Пам'ятаю" }).click();
  await expect(big).toHaveText(first);
  await expect(run).toContainText("Це слово згадалося з підказкою, тому прийшло ще раз.");
  await run.getByRole("button", { name: "Показати значення" }).click();
  await run.getByRole("button", { name: "Пам'ятаю" }).click();
  const done = page.getByTestId("word-done"), row = done.getByRole("listitem").filter({ hasText: first });
  await expect(done).toContainText("З першої спроби згадано 2 з 2 слів, з них 1 з підказкою.");
  await expect(row).toContainText("згадано з підказкою · повернеться завтра");
  await calm(page);

  // the next day the word recalled alone is written and waits three days; the helped one is still asked for its meaning
  await page.clock.setFixedTime(DAY2);
  await page.goto("./"); await openWords(page);
  await page.getByRole("button", { name: /^Вчити: 2/ }).click();
  for (let i = 0; i < 2; i++) {
    await expect(heading(page)).toHaveText(/Згадай значення|Напиши фінською/);
    if (await heading(page).textContent() === "Згадай значення") {
      await expect(big).toHaveText(first);
      await run.getByRole("button", { name: "Показати значення" }).click(); await run.getByRole("button", { name: "Пам'ятаю" }).click();
    } else {
      await run.getByLabel(/Слово у формі/).fill(first === "avain" ? "Hissi" : "avaimen");
      await run.getByRole("button", { name: "Перевірити" }).click();
      await expect(heading(page)).toHaveText("Правильно");
      await run.getByRole("button", { name: "Далі" }).click();
    }
  }
  const other = first === "avain" ? "hissi" : "avain";
  await expect(done.getByRole("listitem").filter({ hasText: first })).toContainText("згадано · повернеться завтра");
  await expect(done.getByRole("listitem").filter({ hasText: other })).toContainText("згадано · повернеться через 3 дні");
});

test("a written word: the first letter, half of the word, then its dictionary form; what was typed stays, a wrong form is still wrong, and the own association is the first hint next time", async ({ page }) => {
  await page.clock.install({ time: DAY1 });
  await page.goto("./");
  await openWords(page);
  await page.getByRole("button", { name: "Додати перше слово" }).click();
  await addOwn(page, "lääkäri", "лікар", "Varasin ajan lääkärille.");
  await page.getByRole("button", { name: "До словника" }).click();
  const run = page.getByTestId("word-study"), answer = page.getByLabel("Слово у формі, якої потребує речення");
  const more = (name: string) => hints(page).getByRole("button", { name }), check = () => run.getByRole("button", { name: "Перевірити" }).click();
  await page.getByRole("button", { name: /^Написати слово/ }).click();
  await answer.fill("lää");
  await more("Підказка: перша літера").click();
  await expect(hints(page).locator("[data-hint=letter]")).toContainText("l, усього 10 літер");
  await expect(answer).toHaveValue("lää");
  await more("Ще підказка: половина слова").click();
  await expect(hints(page).locator("[data-hint=half]")).toContainText("lääkä, усього 10 літер");
  await expect(run).not.toContainText("lääkäri");                                                 // two hints, and the word is still to be recalled
  await more("Ще підказка: словникова форма").click();
  await expect(hints(page).locator("[data-hint=base]")).toContainText("lääkäri");
  await expect(hints(page).getByRole("button")).toHaveCount(0);
  await calm(page);
  await answer.fill("lääkäri"); await check();
  await expect(page.getByTestId("word-verdict")).toHaveAttribute("data-verdict", "base");         // a hint makes no wrong form right
  await run.getByRole("button", { name: "Далі" }).click();
  await expect(run).toContainText("Це слово щойно не вдалося згадати");
  await answer.fill("lääkärille"); await check();
  await run.getByRole("button", { name: "Далі" }).click();
  await expect(page.getByTestId("word-done")).toContainText("З першої спроби згадано 0 з 1 слова.");

  await page.clock.setFixedTime(DAY2);
  await page.goto("./"); await openWords(page);
  await page.getByRole("button", { name: /^Написати слово/ }).click();
  await more("Підказка: перша літера").click();
  await answer.fill("lääkärille"); await check();
  await expect(heading(page)).toHaveText("Правильно");
  await expect(run).toContainText("Згадано з підказкою. Слово прийде ще раз у цьому занятті.");
  await run.getByText("Додати свою асоціацію").click();
  await run.getByRole("textbox", { name: /Що допоможе згадати/ }).fill("білий халат");
  await run.getByRole("button", { name: "Зберегти асоціацію" }).click();
  await expect(run.getByRole("status").filter({ hasText: "Збережено." })).toBeVisible();
  await calm(page);
  await run.getByRole("button", { name: "Далі" }).click();
  await more("Підказка: твоя асоціація").click();
  await expect(hints(page).locator("[data-hint=cue]")).toContainText("білий халат");
  await expect(hints(page).locator("[data-hint=cue]")).toBeFocused();
});

test("a photo asks and its sentence with a gap helps; by ear a hint waits until the sentence has sounded", async ({ page }) => {
  await page.goto("./");
  await openWords(page);
  await addFromHousing(page, ["avain", "hissi", "lukko"], true);
  await page.getByRole("button", { name: /^Що на фото\?/ }).click();
  const run = page.getByTestId("word-study");
  await hints(page).getByRole("button", { name: "Підказка: речення з пропуском" }).click();
  await expect(hints(page).locator("[data-hint=gap]")).toContainText("пропуск");
  await expect(run.locator(".word-asked")).toHaveCount(0);
  await expect(hints(page).getByRole("button", { name: "Ще підказка: перша літера" })).toBeVisible();
  await calm(page);
  await run.getByRole("button", { name: "Завершити зараз" }).click();
  await page.getByRole("button", { name: /^На слух/ }).click();
  const open = hints(page).getByRole("button", { name: "Підказка: фото" });
  await expect(open).toBeDisabled();
  await page.locator("audio").evaluate(a => a.dispatchEvent(new Event("playing")));
  await open.click();
  await expect(hints(page).locator("[data-hint=photo] img")).toBeVisible();
  await expect(run.locator(".prompt")).toHaveCount(0);                                             // the text of the sentence is still not shown
});
