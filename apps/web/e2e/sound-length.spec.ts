import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "./fixtures";

/** «Довгі й короткі звуки» (high-variability-phonetics, finnish-quantity-dual-track): the ear decides first, on real voices. */
interface Pair { short_fi: string; long_fi: string }
interface Item { text_fi: string; target_fi: string; translation_uk: string }
interface Part { items: Item[]; dictation: Item }
interface SoundSet extends Part { id: string; title_uk: string; pairs: Pair[]; say: number[]; delayed_check: Part }
const { sets } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/listening/sound-length-v1.json", import.meta.url), "utf8")) as { sets: SoundSet[] };
const set = sets[0]!, DRAFTS = "hospodar-yki:web:sound-length-drafts:v1";
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const row = (page: Page) => page.locator(`[data-opens="sound:${set.id}"]`);
const answers = (page: Page) => page.getByRole("group", { name: "Яке слово прозвучало?" }).getByRole("button");
const isLong = (i: Item) => set.pairs.some(p => p.long_fi.toLowerCase() === i.target_fi.toLowerCase());
/** The recording sounds (no real playback is needed for the rule), then the learner decides. */
async function hear(page: Page) { await page.locator("audio[data-media-context=learn-task]").evaluate(e => e.dispatchEvent(new Event("playing"))); }
async function choose(page: Page, i: Item, right = true) { await hear(page); await answers(page).nth(isLong(i) === right ? 1 : 0).click(); }
async function open(page: Page) {
  await page.goto("./");
  await page.getByTestId("nav-sounds").click();
  await expect(page.getByRole("heading", { name: "Довгі й короткі звуки", level: 1 })).toBeVisible();
}
async function run(page: Page) {
  for (const [n, i] of set.items.entries()) {
    await choose(page, i);
    await page.getByRole("button", { name: n < set.items.length - 1 ? "Далі: нова фраза" : "Далі: написати почуте" }).click();
  }
  await hear(page);
  await page.getByLabel("Фраза фінською").fill(set.dictation.text_fi);
  await page.getByRole("button", { name: "Порівняти із записом" }).click();
  await page.getByRole("button", { name: "Далі: сказати вголос" }).click();
  await page.getByRole("button", { name: "Завершити" }).click();
}

test("long and short sounds: the phrase stays unwritten until the ear has decided; the key brings both words, the meaning and other voices; an unfinished run resumes; hearing and spelling are reported apart", async ({ page }) => {
  await open(page);
  await expect(page.getByRole("list", { name: "Набори звуків" }).getByRole("button")).toHaveCount(sets.length);
  await expect(page.locator("main")).toContainText("на слух їх ніхто не перевіряв");
  await expect(page.locator("main")).toContainText("CC BY 4.0");
  expect(await serious(page)).toEqual([]);
  await row(page).click();
  const [one, two] = [set.items[0]!, set.items[1]!];
  await expect(page.getByRole("heading", { name: "Фраза 1 з 8" })).toBeFocused();
  await expect(page.locator("main")).not.toContainText(one.text_fi);
  await expect(page.locator("main")).not.toContainText(one.translation_uk);
  await expect(answers(page)).toHaveCount(2);
  await expect(answers(page).first()).toBeDisabled();                                            // no guess before the voice
  const src = await page.locator("audio").evaluate(e => (e as HTMLAudioElement).src);
  expect((await (await page.request.get(src)).body()).subarray(0, 4).toString("latin1")).toBe("OggS");
  expect(await serious(page)).toEqual([]);
  await choose(page, one, false);                                                                // a wrong first answer stays wrong
  await expect(page.getByRole("heading", { name: "Тут інше слово" })).toBeFocused();
  await expect(page.locator("main")).toContainText(one.text_fi);
  await expect(page.locator("main")).toContainText(one.translation_uk);
  await expect(page.locator("main")).toContainText("Твоя відповідь:");
  await expect(page.getByTestId("voices").getByRole("button", { name: /^Лише слово: голос 1$/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "На що зважати" })).toHaveCount(0);              // two answers first, then what to listen for
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Далі: нова фраза" }).click();
  await choose(page, two);
  await expect(page.getByRole("heading", { name: "Так, саме це слово" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "На що зважати" })).toBeVisible();

  await page.reload();                                                                           // mid-run: the same step, the first answers kept
  await page.getByTestId("nav-sounds").click();
  await expect(row(page)).toContainText("незавершене — продовжиться з того самого кроку");
  await row(page).click();
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  for (const i of set.items.slice(2)) {
    await page.getByRole("button", { name: "Далі: нова фраза" }).click();
    await choose(page, i);
  }
  await page.getByRole("button", { name: "Далі: написати почуте" }).click();

  await expect(page.getByRole("heading", { name: "Тепер напиши, що чуєш" })).toBeFocused();
  await expect(page.locator("main")).not.toContainText(set.dictation.text_fi);
  await expect(page.getByRole("button", { name: "Порівняти із записом" })).toBeDisabled();
  await hear(page);
  const pair = set.pairs.find(p => [p.short_fi, p.long_fi].some(w => w.toLowerCase() === set.dictation.target_fi.toLowerCase()))!;
  const other = pair.short_fi.toLowerCase() === set.dictation.target_fi.toLowerCase() ? pair.long_fi : pair.short_fi;
  await page.getByLabel("Фраза фінською").fill(set.dictation.text_fi.replace(set.dictation.target_fi, other));
  await page.getByRole("button", { name: "Порівняти із записом" }).click();
  await expect(page.getByText(/^Довжина звука: прозвучало/)).toHaveText(new RegExp(`прозвучало ${set.dictation.target_fi}, у тебе ${other}`, "i"));
  await expect(page.locator("main")).toContainText(set.dictation.text_fi);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Далі: сказати вголос" }).click();
  for (const i of set.say) await expect(page.locator("main")).toContainText(set.items[i]!.text_fi);
  await expect(page.locator("main")).toContainText("вимову тут не оцінюємо");
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Завершити" }).click();
  const done = page.getByTestId("sound-done");
  await expect(done).toContainText("Збережено на цьому пристрої");
  await expect(done).toContainText("Розрізнено одразу: 7 з 8.");
  await expect(done).toContainText("Слово на письмі: ще не так.");
  await expect(done).toContainText("з новими голосами");
  await expect(done).not.toContainText(/рівень|бал/i);
  expect(await page.evaluate(k => localStorage.getItem(k), DRAFTS)).toBeNull();
});

test("long and short sounds: after seven days new phrases in new voices come without a key in between; Home names the check, and the list tells both runs", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-22T09:00:00+02:00") });
  await open(page);
  await row(page).click();
  await run(page);
  await page.getByRole("button", { name: "До списку" }).click();
  await expect(row(page)).toBeFocused();
  await expect(row(page)).toContainText("перевірка з новими голосами");
  await row(page).click();                                                                       // between the runs: to hear again, never the check's phrases
  await expect(page.getByRole("heading", { name: "Перший раз" })).toBeVisible();
  for (const i of [...set.delayed_check.items, set.delayed_check.dictation]) await expect(page.locator("main")).not.toContainText(i.text_fi);
  expect(await serious(page)).toEqual([]);

  await page.clock.setFixedTime(new Date("2026-12-29T09:00:00+02:00"));
  await page.reload();
  await expect(page.getByTestId("nav-sounds")).toContainText("перевірка сьогодні: 1");
  await expect(page.locator("main")).toContainText("Перевір слух на нових голосах");
  await page.getByTestId("nav-sounds").click();
  await expect(row(page)).toContainText("перевірка сьогодні: нові фрази, нові голоси");
  await row(page).click();
  const { items, dictation } = set.delayed_check;
  await expect(page.getByRole("heading", { name: "Фраза 1 з 4" })).toBeVisible();
  await choose(page, items[0]!, false);
  await expect(page.getByRole("heading", { name: "Фраза 2 з 4" })).toBeFocused();                 // no key: straight on
  for (const i of items.slice(1)) { await expect(page.locator("main")).not.toContainText(items[0]!.text_fi); await choose(page, i); }
  await hear(page);
  await page.getByLabel("Фраза фінською").fill(dictation.text_fi);
  await expect(page.locator("main")).not.toContainText(items[0]!.text_fi);
  await page.getByRole("button", { name: "Порівняти із записом" }).click();
  await expect(page.getByRole("heading", { name: "Фрази перевірки" })).toBeVisible();
  for (const i of items) await expect(page.locator("main")).toContainText(i.text_fi);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Завершити" }).click();
  await expect(page.getByTestId("sound-done")).toContainText("Розрізнено одразу: 3 з 4.");
  await expect(page.getByTestId("sound-done")).toContainText("Цей набір завершено.");
  await page.getByRole("button", { name: "До списку" }).click();
  await expect(row(page)).toContainText("пройдено · нові голоси через тиждень: 3 з 4");
});
