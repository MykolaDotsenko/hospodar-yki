import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "./fixtures";

/** «Речення двома голосами» (high-variability-phonetics, shadowing): meaning by ear in one voice, the missing words in another. */
interface Item { text_fi: string; question_fi: string; options_fi: string[]; correct_index: number; gap_fi: string; translation_uk: string }
interface VoiceSet { id: string; title_uk: string; items: Item[]; say: number[]; delayed_check: { items: Item[] } }
const { sets } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/listening/voice-sentences-v1.json", import.meta.url), "utf8")) as { sets: VoiceSet[] };
const set = sets[0]!, DRAFTS = "hospodar-yki:web:voice-sentence-drafts:v1";
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const row = (page: Page) => page.locator(`[data-opens="voices:${set.id}"]`);
const main = (page: Page) => page.locator("main");
const answers = (page: Page) => page.locator("fieldset.choices-set").getByRole("button");
const source = (page: Page) => page.locator("audio[data-media-context=learn-task]").evaluate(e => (e as HTMLAudioElement).src);
/** The recording sounds (no real playback is needed for the rule), then the learner decides. */
async function hear(page: Page) { await page.locator("audio[data-media-context=learn-task]").evaluate(e => e.dispatchEvent(new Event("playing"))); }
async function choose(page: Page, i: Item, right = true) { await hear(page); await answers(page).nth(right ? i.correct_index : (i.correct_index + 1) % 3).click(); }
async function write(page: Page, text: string, button = "Порівняти із записом") { await hear(page); await page.getByLabel(/^Пропущені слова/).fill(text); await page.getByRole("button", { name: button }).click(); }
async function open(page: Page) {
  await page.goto("./");
  await page.getByTestId("nav-voices").click();
  await expect(page.getByRole("heading", { name: "Речення двома голосами", level: 1 })).toBeVisible();
}

test("one sentence in two voices: no text before the meaning is decided, the second voice only for the missing words; the key brings the text, the translation and both voices; an unfinished run resumes; meaning and words are reported apart", async ({ page }) => {
  await open(page);
  await expect(page.getByRole("list", { name: "Набори речень" }).getByRole("button")).toHaveCount(sets.length);
  await expect(main(page)).toContainText("на слух їх ніхто не перевіряв");
  await expect(main(page)).toContainText("CC BY 4.0");
  expect(await serious(page)).toEqual([]);
  await row(page).click();
  const [one, two] = [set.items[0]!, set.items[1]!], [before] = one.text_fi.split(one.gap_fi);
  await expect(page.getByRole("heading", { name: "Речення 1 з 4: про що воно?" })).toBeFocused();
  await expect(main(page)).toContainText(one.question_fi);
  await expect(main(page)).not.toContainText(before!.trim());
  await expect(main(page)).not.toContainText(one.translation_uk);
  await expect(answers(page)).toHaveCount(3);
  await expect(answers(page).first()).toBeDisabled();                                            // no guess before the voice
  const first = await source(page);
  expect((await (await page.request.get(first)).body()).subarray(0, 4).toString("latin1")).toBe("OggS");
  expect(await serious(page)).toEqual([]);
  await choose(page, one, false);                                                                // a wrong first answer stays wrong

  await expect(page.getByRole("heading", { name: "Той самий текст, інший голос" })).toBeFocused();
  expect(await source(page)).not.toBe(first);                                                    // another reader
  await expect(main(page)).toContainText(before!.trim());
  await expect(main(page)).not.toContainText(one.gap_fi);
  await expect(main(page)).not.toContainText(one.translation_uk);
  await expect(page.getByRole("button", { name: "Порівняти із записом" })).toBeDisabled();
  expect(await serious(page)).toEqual([]);
  await page.reload();                                                                           // mid-sentence: the same step, the choice kept
  await page.getByTestId("nav-voices").click();
  await expect(row(page)).toContainText("незавершене — продовжиться з того самого кроку");
  await row(page).click();
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  await write(page, one.gap_fi.replace(/\S+$/, "väärin"));

  await expect(page.getByRole("heading", { name: "Тут ішлося про інше" })).toBeFocused();
  await expect(main(page)).toContainText(one.text_fi);
  await expect(main(page)).toContainText(one.translation_uk);
  await expect(main(page)).toContainText(one.options_fi[one.correct_index]!);
  await expect(main(page)).toContainText(one.options_fi[(one.correct_index + 1) % 3]!);
  await expect(main(page).locator(".input-answered mark", { hasText: one.gap_fi.split(" ").pop()! }).last()).toBeVisible();
  await expect(page.getByTestId("voices").getByRole("button", { name: /^Усе речення: голос [12]$/ })).toHaveCount(2);
  await expect(page.getByTestId("voices").getByRole("button", { name: /Лише слово/ })).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Далі: нове речення" }).click();
  await choose(page, two);
  await write(page, two.gap_fi.toUpperCase());
  await expect(page.getByRole("heading", { name: "Так, саме про це" })).toBeVisible();
  await expect(main(page)).toContainText("Пропущені слова записано правильно.");
  for (const i of set.items.slice(2)) {
    await page.getByRole("button", { name: "Далі: нове речення" }).click();
    await choose(page, i);
    await write(page, i.gap_fi);
  }
  await page.getByRole("button", { name: "Далі: сказати вголос" }).click();
  for (const i of set.say) await expect(main(page)).toContainText(set.items[i]!.text_fi);
  await expect(main(page)).toContainText("Вимову тут не оцінюємо");
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Завершити" }).click();
  const done = page.getByTestId("voice-done");
  await expect(done).toContainText("Збережено на цьому пристрої");
  await expect(done).toContainText("Зміст зрозуміло одразу: 3 з 4. Слова на слух: 3 з 4.");
  await expect(done).not.toContainText(/рівень|бал/i);
  expect(await page.evaluate(k => localStorage.getItem(k), DRAFTS)).toBeNull();
});

test("one sentence in two voices: after seven days two new sentences come without a key in between; Home names the check, and the list tells its result", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-23T09:00:00+02:00") });
  await open(page);
  await row(page).click();
  for (const [n, i] of set.items.entries()) {
    await choose(page, i);
    await write(page, i.gap_fi);
    await page.getByRole("button", { name: n < 3 ? "Далі: нове речення" : "Далі: сказати вголос" }).click();
  }
  await page.getByRole("button", { name: "Завершити" }).click();
  await page.getByRole("button", { name: "До списку" }).click();
  await expect(row(page)).toBeFocused();
  await expect(row(page)).toContainText("перевірка на нових реченнях");
  const check = set.delayed_check.items;
  await row(page).click();                                                                       // between the runs: to hear again, never the check's sentences
  await expect(page.getByRole("heading", { name: "Перший раз" })).toBeVisible();
  for (const i of check) await expect(main(page)).not.toContainText(i.text_fi);
  expect(await serious(page)).toEqual([]);

  await page.clock.setFixedTime(new Date("2026-12-30T09:00:00+02:00"));
  await page.reload();
  await expect(page.getByTestId("nav-voices")).toContainText("перевірка сьогодні: 1");
  await expect(main(page)).toContainText("Послухай нові речення двома голосами");
  await page.getByTestId("nav-voices").click();
  await expect(row(page)).toContainText("перевірка сьогодні: нові речення");
  await row(page).click();
  await expect(page.getByRole("heading", { name: "Речення 1 з 2: про що воно?" })).toBeVisible();
  await choose(page, check[0]!, false);
  await write(page, check[0]!.gap_fi, "Готово, далі");
  await expect(page.getByRole("heading", { name: "Речення 2 з 2: про що воно?" })).toBeFocused();  // no key: straight on
  await expect(main(page)).not.toContainText(check[0]!.translation_uk);
  await choose(page, check[1]!);
  await write(page, check[1]!.gap_fi, "Готово, далі");
  await expect(page.getByRole("heading", { name: "Речення перевірки" })).toBeFocused();
  for (const i of check) await expect(main(page)).toContainText(i.translation_uk);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Завершити" }).click();
  await expect(page.getByTestId("voice-done")).toContainText("Зміст зрозуміло одразу: 1 з 2. Слова на слух: 2 з 2.");
  await expect(page.getByTestId("voice-done")).toContainText("Цей набір завершено.");
  await page.getByRole("button", { name: "До списку" }).click();
  await expect(row(page)).toContainText("пройдено · через тиждень зміст 1 з 2, слова 2 з 2");
});
