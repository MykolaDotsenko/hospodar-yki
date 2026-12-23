import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "./fixtures";

/** «Довгі тексти» (IV-05, IV-04, UC-03; yki-constructive-alignment, comprehensible-input, prompted-self-repair): a whole text of a real genre with six questions. */
interface Question { id: string; type: "choice" | "true_false" | "open"; evidence_fi: string; prompt_fi?: string; statement_fi?: string; answer?: boolean; model_answer_fi?: string; options?: { text_fi: string; trap?: string; why_uk: string }[] }
interface Text { id: string; level: string; title_fi: string; genre_uk: string; own_fi: string; questions: Question[]; glosses: { term_fi: string; gloss_uk: string }[]; blocks: { kind: string; sentences_fi?: string[] }[] }
const bank = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/long-texts/long-texts-v1.json", import.meta.url), "utf8")) as { items: Text[] };
const text = bank.items.find(t => t.id === "long-housing-ikkunat")!, DRAFTS = "hospodar-yki:web:long-reading-drafts:v1";
const main = (page: Page) => page.locator("main");
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const keyOf = (q: Question) => q.type === "choice" ? q.options!.find(o => !o.trap)!.text_fi : q.answer ? "Oikein" : "Väärin";
const wrongOf = (q: Question) => q.type === "choice" ? q.options!.find(o => o.trap)!.text_fi : q.answer ? "Väärin" : "Oikein";
const pick = (page: Page, i: number, label: string) => page.locator("fieldset.choices-set").nth(i).getByRole("radio", { name: label, exact: true }).check();
async function open(page: Page, t = text) {
  await page.goto("./");
  await page.getByTestId("nav-longread").click();
  await expect(page.getByRole("heading", { name: "Довгі тексти", level: 1 })).toBeVisible();
  await page.locator(`[data-opens="longread:${t.id}"]`).click();
  await expect(page.getByRole("heading", { name: "Прочитай і відповідай", level: 1 })).toBeFocused();
}
/** Answers every question; those whose numbers are listed are answered wrong. The open one stands last, so the choices keep their places. */
async function answer(page: Page, wrong: number[], own = "Koska työstä tulee pölyä.") {
  for (const [i, q] of text.questions.entries()) if (q.type !== "open") await pick(page, i, wrong.includes(i + 1) ? wrongOf(q) : keyOf(q));
  await page.locator("#long-q6").fill(own);
  await page.getByRole("button", { name: "Звірити відповіді" }).click();
}
async function toOwn(page: Page) {
  await page.getByRole("button", { name: "Те саме за змістом" }).click();
  await page.getByRole("button", { name: "Далі: твій текст" }).click();
  await expect(page.getByRole("heading", { name: "Твій текст — без цього тексту", level: 1 })).toBeFocused();
}

test("a long text on a phone: all six questions with the whole text and no meanings; each miss is looked up again in its part of the text; the key, the marked text and the words come after; the own text is written without it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await expect(main(page)).toContainText("Навчальний текст: люди, фірми й місця вигадані.");
  await expect(page.locator(".long-text table")).toHaveCount(1);                                   // the genre keeps its look: a timetable, a list, headings
  await expect(page.locator(".long-text li")).toHaveCount(text.blocks.find(b => b.kind === "list")!.sentences_fi!.length);
  await expect(page.locator("fieldset.choices-set")).toHaveCount(5);
  await expect(page.locator(".gloss-term, .evidence-span")).toHaveCount(0);                        // no meaning and no evidence before the own answers
  for (const q of text.questions) for (const o of q.options ?? []) await expect(main(page)).not.toContainText(o.why_uk);
  await expect(page.getByRole("button", { name: "Звірити відповіді" })).toBeDisabled();
  await expect(page.locator("#long-chosen")).toContainText("Вибрано 0 з 5");
  expect(await serious(page)).toEqual([]);
  await answer(page, [1, 4]);

  // question 1: why the own answer tempts, then the sentence and a second answer; the key is not shown yet
  const q1 = text.questions[0]!, q4 = text.questions[3]!;
  await expect(page.getByRole("heading", { name: "Питання 1: подивись іще раз", level: 1 })).toBeFocused();
  await expect(page.getByTestId("long-why")).toContainText(wrongOf(q1));
  await expect(page.getByTestId("long-why")).toContainText(q1.options!.find(o => o.trap)!.why_uk.replace(/[«»].*/s, "").trim());
  await expect(main(page)).not.toContainText(q1.options!.find(o => !o.trap)!.why_uk);
  await expect(page.getByRole("radio", { name: wrongOf(q1), exact: true })).toHaveCount(0);        // the answer already given is not offered again
  await expect(page.getByRole("button", { name: "Перевірити" })).toBeDisabled();
  expect(await serious(page)).toEqual([]);
  await page.getByRole("radio", { name: q1.evidence_fi, exact: true }).check();
  await page.getByRole("radio", { name: keyOf(q1), exact: true }).check();
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByRole("heading", { name: "Питання 1: що вирішує", level: 1 })).toBeFocused();
  await expect(page.getByTestId("long-repair-key")).toContainText("Речення знайдено. Тепер відповідь правильна.");
  await page.getByRole("button", { name: "Далі: наступна помилка" }).click();

  // question 4 is a statement: its sentence alone decides
  await expect(page.getByRole("heading", { name: "Питання 4: подивись іще раз", level: 1 })).toBeFocused();
  await expect(page.locator("[name=long-again]")).toHaveCount(0);
  await page.getByRole("radio").filter({ hasNot: page.getByText(q4.evidence_fi) }).first().check();
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.locator(".evidence-span")).toHaveText(q4.evidence_fi);
  await page.getByRole("button", { name: "Далі: усі питання" }).click();

  // the review: honest counts, every key, the text with its deciding sentences and explained words
  await expect(page.getByRole("heading", { name: "Розбір усіх питань", level: 1 })).toBeFocused();
  await expect(page.getByTestId("long-counts")).toHaveText(/З першої спроби правильно 3 з 5\. Після повторного пошуку в тексті — ще [12] з 2\./);
  for (const [i] of text.questions.entries()) await expect(page.locator(".cue-label").filter({ hasText: `питання ${i + 1}` })).toHaveCount(1);
  await expect(main(page)).toContainText(text.questions[5]!.model_answer_fi!);
  const word = text.glosses[0]!;
  await page.locator(".long-text").getByRole("button", { name: word.term_fi, exact: true }).click();
  await expect(page.getByTestId("gloss-box").getByRole("status")).toHaveText(`${word.term_fi} — ${word.gloss_uk}`);
  await expect(page.getByTestId("keep-word")).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Далі: твій текст" }).click();
  await expect(page.getByRole("alert")).toHaveText("Спершу порівняй свою відповідь із прикладом.");  // the own judgement comes first
  await toOwn(page);
  await expect(main(page)).toContainText(text.own_fi);
  await expect(page.locator(".long-text")).toHaveCount(0);
  await page.getByLabel(/Твій текст фінською/).fill("Hei! Asun B-rapussa. Olen keskiviikkona töissä, ja minulla on kissa.");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByTestId("long-done")).toContainText("Збережено на цьому пристрої. З першої спроби правильно 3 з 5.");
  await expect(page.getByTestId("long-done")).toContainText("Що збило цього разу:");
  await expect(page.getByTestId("long-done")).not.toContainText(/рівень|B1/);                        // no level is claimed
  expect(await page.evaluate(k => localStorage.getItem(k), DRAFTS)).toBeFalsy();
  await page.getByRole("button", { name: "До списку текстів" }).click();
  await expect(page.getByTestId("long-level-B1")).toContainText("пройдено 1");

  // the second time the same text is a repeat without a score
  const row = page.locator(`[data-opens="longread:${text.id}"]`);
  await expect(async () => {                                                                       // a tap right after the last one on the same spot is taken for its double and ignored
    if (!await row.isVisible()) await page.getByTestId("long-level-B1").getByText("Ще 3 тексти").click();
    await expect(row).toBeVisible({ timeout: 300 });
  }).toPass();
  await expect(row).toContainText("уже прочитано");
  await row.click();
  await expect(page.getByTestId("long-repeat")).toContainText("повторення, без балу");
});

test("a long text keeps the unfinished work: answers, the look-up step and the own text survive a reload", async ({ page }) => {
  await open(page);
  await pick(page, 0, keyOf(text.questions[0]!));
  await page.locator("#long-q6").fill("Pölyn takia");
  await page.reload();
  await page.getByTestId("nav-longread").click();
  await expect(page.locator(`[data-opens="longread:${text.id}"]`)).toContainText("незавершене");
  await page.locator(`[data-opens="longread:${text.id}"]`).click();
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  await expect(page.locator("fieldset.choices-set").nth(0).getByRole("radio", { name: keyOf(text.questions[0]!), exact: true })).toBeChecked();
  await expect(page.locator("#long-q6")).toHaveValue("Pölyn takia");
  await answer(page, [2], "");
  await page.reload();
  await page.getByTestId("nav-longread").click();
  await page.locator(`[data-opens="longread:${text.id}"]`).click();
  await expect(page.getByRole("heading", { name: "Питання 2: подивись іще раз", level: 1 })).toBeVisible();   // the first answers stay as they were given
  await page.getByRole("radio", { name: text.questions[1]!.evidence_fi, exact: true }).check();
  await page.locator("[name=long-again]").first().check();
  await page.getByRole("button", { name: "Перевірити" }).click();
  await page.getByRole("button", { name: "Далі: усі питання" }).click();
  await expect(page.getByTestId("long-judge")).toHaveCount(0);                                     // an empty answer has nothing to compare
  await page.getByRole("button", { name: "Далі: твій текст" }).click();
  await page.getByLabel(/Твій текст фінською/).fill("Hei! Asun B-rapussa.");
  await page.reload();
  await page.getByTestId("nav-longread").click();
  await page.locator(`[data-opens="longread:${text.id}"]`).click();
  await expect(page.getByLabel(/Твій текст фінською/)).toHaveValue("Hei! Asun B-rapussa.");
});

test("text and questions together: on a phone one pinned button leads between them, returns to the place left and never lies over what has the focus; a wide screen shows both", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page);
  const jump = page.getByTestId("pane-jump");
  // A finger does not scroll the page first; Playwright's own click may, for a pinned button.
  const tap = async () => { const r = (await jump.boundingBox())!; await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); };
  await page.locator(".long-text p").nth(1).scrollIntoViewIfNeeded();
  await expect(jump).toHaveText("До питань · відповідей 0 з 6");
  await tap();
  await expect(page.getByRole("heading", { name: "Питання", level: 2 })).toBeFocused();
  await expect(jump).toHaveText("До тексту");
  await pick(page, 2, keyOf(text.questions[2]!));
  const chosen = page.locator("fieldset.choices-set").nth(2).getByRole("radio", { name: keyOf(text.questions[2]!), exact: true });
  const place = await page.evaluate(() => window.scrollY);
  await tap();
  await expect(page.locator("#long-text-title")).toBeFocused();
  await expect(jump).toHaveText("До питань · відповідей 1 з 6");
  await tap();
  await expect(chosen).toBeFocused();
  expect(Math.abs(await page.evaluate(() => window.scrollY) - place)).toBeLessThan(4);
  // WCAG 2.4.11: tabbing on, each control that gets the focus is above the pinned button
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Tab");
    const covered = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement, bar = document.querySelector(".pane-jump")!;
      return !bar.contains(el) && el.getBoundingClientRect().top >= bar.getBoundingClientRect().top && bar.getBoundingClientRect().bottom >= el.getBoundingClientRect().bottom;
    });
    expect(covered, `Tab ${i + 1}`).toBe(false);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 1366, height: 800 });
  await expect(jump).toBeHidden();
  const a = (await page.locator(".split-source").boundingBox())!, b = (await page.locator(".split-task").boundingBox())!;
  expect(a.x + a.width).toBeLessThanOrEqual(b.x);
});

test("a long text belongs to its life place, but never to the twenty-minute «Ціла справа»", async ({ page }) => {
  await page.goto("./");
  await page.getByTestId("place-housing").click();
  const quest = main(page).getByRole("button", { name: new RegExp(`Довгий текст · ${text.title_fi}`) });
  if (!await quest.first().isVisible()) await page.evaluate(() => document.querySelectorAll("details").forEach(d => { d.open = true; }));
  await expect(page.locator(".scenario-steps")).not.toContainText(text.title_fi);
  await quest.first().click();
  await expect(page.getByRole("heading", { name: "Прочитай і відповідай", level: 1 })).toBeVisible();
});
