import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page, openList, openTile } from "./fixtures";

/** Explained words of a talk (method glosses): a meaning on the learner's own tap, and one more tap keeps the word in «Мій словник» with its sentence. */
interface Gloss { term_fi: string; gloss_uk: string; base_uk?: string }
const read = <T,>(path: string) => JSON.parse(readFileSync(new URL(`../../../learning/exercises/b1/${path}`, import.meta.url), "utf8")) as T;
const dialogue = read<{ items: { id: string; title_fi: string; turns: { speaker: string; text_fi: string }[]; glosses: Gloss[] }[] }>("contextual/dialogues-v1.json").items.find(d => d.id === "ctx-dialog-02")!;
const scene = read<{ scenes: { id: string; questions: { correct_index: number }[]; glosses: Gloss[] }[] }>("listening/video-scenes-v1.json").scenes[2]!;
const wordOf = (term: string) => { const g = dialogue.glosses.find(x => x.term_fi === term)!; return { ...g, base: g.base_uk!.split(" — ")[0]!, meaning: g.base_uk!.split(" — ")[1]! }; };
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const box = (page: Page) => page.getByTestId("gloss-box");
const next = (page: Page) => page.getByRole("button", { name: "Далі", exact: true }).click();

test("explained words in a dialogue: only in lines already in view, one meaning at a time; one tap keeps the word with its sentence in «Мій словник», where it is learned", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await openTile(page, "nav-speaking"); await openList(page, "dialogues");
  await page.getByRole("button", { name: new RegExp(dialogue.title_fi) }).click();
  await expect(box(page)).toHaveCount(0);                                                        // no line of the talk yet, so no word to explain
  await page.getByLabel(/Твоя репліка фінською/).fill("Hei, ikkunasta tulee kylmää ilmaa.");
  await page.getByRole("button", { name: "Сказати" }).click();
  await next(page);
  const line = dialogue.turns[1]!.text_fi, w = wordOf("ilmoituksesta");
  await expect(page.locator(".dialogue .npc").last()).toContainText(line);
  await page.locator(".dialogue").getByRole("button", { name: w.term_fi, exact: true }).click();
  await expect(box(page).getByRole("status")).toHaveText(`${w.term_fi} — ${w.gloss_uk}`);
  await box(page).getByRole("button", { name: "Словникова форма" }).click();
  await expect(box(page)).toContainText(`Словникова форма: ${w.base} — ${w.meaning}`);
  expect(await serious(page)).toEqual([]);
  await page.getByTestId("keep-word").click();
  await expect(page.getByTestId("word-kept")).toBeFocused();                                      // the pressed button is gone: the result has the focus
  await expect(page.getByTestId("word-kept")).toHaveText("Додано в «Мій словник» разом із реченням.");
  await next(page);                                                                              // the talk goes on: the word closes, the own reply is untouched
  await expect(box(page)).toHaveAttribute("data-open", "false");
  await expect(page.getByLabel(/Твоя репліка фінською/)).toHaveValue("");
  await page.locator(".dialogue").getByRole("button", { name: w.term_fi, exact: true }).click();
  await expect(page.getByTestId("word-kept")).toHaveText("Це слово вже є у твоєму словнику.");
  await expect(page.getByTestId("keep-word")).toHaveCount(0);

  await page.goto("./");
  await openTile(page, "nav-words");
  const row = page.locator("main li", { hasText: w.base }).first();
  await expect(row).toContainText(w.meaning);
  await row.getByRole("button").first().click();
  await expect(page.locator(".word-sentence")).toHaveText(line.split(/(?<=\.) /)[0]!);              // the sentence it was met in came with it…
  await expect(page.locator(".word-sentence strong")).toHaveText(w.term_fi);                       // …with the form it had there marked
});

test("explained words by ear: a line that is only heard shows no word and no meaning until its text is shown", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-speaking"); await openList(page, "dialogues");
  await page.getByRole("button", { name: "На слух" }).click();
  await page.getByRole("button", { name: new RegExp(dialogue.title_fi) }).click();
  await page.getByRole("button", { name: "Пропустити й подивитися сценарій" }).click();
  await expect(page.locator(".dialogue")).toContainText(dialogue.turns[0]!.text_fi);
  const before = await page.locator(".gloss-term").count();                                      // the own line of the script may have its words
  await next(page);
  await expect(page.getByTestId("partner-by-ear")).toHaveCount(1);
  await expect(page.locator(".gloss-term")).toHaveCount(before);
  await page.getByRole("button", { name: "Показати текст репліки" }).click();
  await expect(page.locator(".gloss-term", { hasText: "ilmoituksesta" })).toBeVisible();
});

test("a word of a filmed scene is kept with one tap too, after the own answers", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-scenes");
  await page.locator(`[data-opens="scenes:${scene.id}"]`).click();
  for (const [i, q] of scene.questions.entries()) await page.locator("fieldset.choices-set").nth(i).getByRole("radio").nth(q.correct_index).check();
  await expect(page.locator(".gloss-term")).toHaveCount(0);
  await page.getByRole("button", { name: "Звірити відповіді" }).click();
  await page.locator(".scene-script").getByRole("button", { name: scene.glosses[0]!.term_fi, exact: true }).click();
  await page.getByTestId("keep-word").click();
  await expect(page.getByTestId("word-kept")).toBeFocused();
  await expect(page.getByTestId("word-kept")).toContainText("Додано в «Мій словник»");
});

test("WCAG 2.4.11 on a small phone: the meaning never lies over the word that was tapped, also after its dictionary form opens", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("./");
  await openTile(page, "nav-speaking"); await openList(page, "dialogues");
  await page.getByRole("button", { name: new RegExp(dialogue.title_fi) }).click();
  await page.getByLabel(/Твоя репліка фінською/).fill("Hei, ikkunasta tulee kylmää ilmaa.");
  await page.getByRole("button", { name: "Сказати" }).click();
  await next(page);
  const covered = () => page.evaluate(() => {
    const w = document.querySelector('.gloss-term[aria-expanded="true"]')!.getBoundingClientRect(), b = document.querySelector(".gloss-box")!.getBoundingClientRect();
    return { over: w.bottom > b.top && w.top < b.bottom, onScreen: w.top >= 0 && w.bottom <= innerHeight, box: b.bottom <= innerHeight + 1 };
  });
  const words = page.locator(".dialogue .gloss-term");
  for (let i = 0, n = await words.count(); i < n; i += 1) {
    await words.nth(i).evaluate(e => window.scrollBy(0, e.getBoundingClientRect().bottom - innerHeight + 20));      // the word at the very bottom of the screen
    await words.nth(i).click();
    await expect.poll(covered).toEqual({ over: false, onScreen: true, box: true });
    const base = box(page).getByRole("button", { name: "Словникова форма" });
    if (await base.count()) { await base.click(); await expect.poll(covered).toEqual({ over: false, onScreen: true, box: true }); }
    await box(page).getByRole("button", { name: "Сховати" }).click();
  }
});
