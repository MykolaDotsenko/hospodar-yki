import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "./fixtures";

/** «Живі сцени» (comprehensible-input, evidence-guided-listening, kirja-puhe, pragmatic-speech-acts, spaced-retrieval): filmed restaurant scenes on YouTube. */
interface Scene { id: string; video: string; order: number; title_uk: string; situation_uk: string; start_seconds: number; script: { text_fi: string }[]; own_fi: string;
  questions: { prompt_fi: string; options_fi: string[]; correct_index: number; evidence_fi: string }[]; lines: { spoken_fi: string; standard_fi: string; accepted_fi: string[]; meaning_uk: string }[]; glosses: { term_fi: string; gloss_uk: string }[] }
const bank = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/listening/video-scenes-v1.json", import.meta.url), "utf8")) as { scenes: Scene[]; videos: { id: string; title_uk: string; youtube_plain: string; youtube_subtitled: string }[] };
const scene = bank.scenes[2]!, video = bank.videos.find(v => v.id === scene.video)!, DRAFTS = "hospodar-yki:web:video-scene-drafts:v1";
const main = (page: Page) => page.locator("main"), row = (page: Page, s = scene) => page.locator(`[data-opens="scenes:${s.id}"]`);
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const pick = (page: Page, q: number, option: number) => page.locator("fieldset.choices-set").nth(q).getByRole("radio").nth(option).check();
async function open(page: Page) {
  await page.goto("./");
  await page.getByTestId("nav-scenes").click();
  await expect(page.getByRole("heading", { name: "Живі сцени", level: 1 })).toBeVisible();
}
async function writeLines(page: Page, scene = bank.scenes[2]!) {
  for (const [i, l] of scene.lines.entries()) {
    await page.getByLabel("Те саме стандартною мовою").fill(l.standard_fi);
    await page.getByRole("button", { name: "Перевірити" }).click();
    await expect(page.getByRole("heading", { name: "Так пишуть" })).toBeFocused();
    await page.getByRole("button", { name: i + 1 < scene.lines.length ? "Далі: наступна репліка" : "Далі: твоя ситуація" }).click();
  }
}

test("a filmed scene: YouTube opens at its second and nothing of it loads here; the script and the key come only after three answers; choices survive the way to YouTube; a missed line gets a cue, not the key; the own reply is not graded", async ({ page }) => {
  const outside: string[] = [];
  page.on("request", r => { if (!r.url().startsWith("http://127.0.0.1") && !r.url().startsWith("http://localhost") && /^https?:/.test(r.url())) outside.push(r.url()); });
  await open(page);
  for (const v of bank.videos) await expect(page.getByTestId(`scenes-${v.id}`)).toContainText(v.title_uk);
  await expect(main(page)).toContainText("CC BY-SA 4.0");
  await expect(main(page)).toContainText("потрібен інтернет");
  expect(await serious(page)).toEqual([]);
  await row(page).click();
  await expect(page.getByRole("heading", { name: scene.title_uk, level: 1 })).toBeFocused();
  await expect(page.getByTestId("scene-link")).toHaveAttribute("href", `https://www.youtube.com/watch?v=${video.youtube_plain}&t=${scene.start_seconds}s`);
  await expect(page.getByTestId("scene-subtitled")).toHaveCount(0);                              // subtitles only after the answers
  for (const t of scene.script.filter(t => t.text_fi.length > 25)) await expect(main(page)).not.toContainText(t.text_fi);
  const check = page.getByRole("button", { name: "Звірити відповіді" });
  await expect(check).toBeDisabled();
  await pick(page, 0, scene.questions[0]!.correct_index);
  expect(await serious(page)).toEqual([]);
  await page.reload();                                                                           // the phone dropped the app while YouTube was open
  await page.getByTestId("nav-scenes").click();
  await expect(row(page)).toContainText("незавершене — продовжиться з того самого кроку");
  await row(page).click();
  await expect(page.locator("fieldset.choices-set").first().getByRole("radio").nth(scene.questions[0]!.correct_index)).toBeChecked();
  await pick(page, 1, scene.questions[1]!.correct_index);
  await expect(check).toBeDisabled();
  const wrong = (scene.questions[2]!.correct_index + 1) % 3;
  await pick(page, 2, wrong);
  await check.click();

  await expect(page.getByRole("heading", { name: "Про що вони говорили" })).toBeFocused();
  await expect(main(page)).toContainText("Правильно: 2 з 3.");
  await expect(main(page)).toContainText(`Твоя відповідь: ${scene.questions[2]!.options_fi[wrong]}`);
  for (const q of scene.questions) await expect(main(page)).toContainText(`«${q.evidence_fi}»`);
  for (const t of scene.script) await expect(main(page)).toContainText(t.text_fi);
  await expect(page.getByTestId("scene-subtitled")).toHaveAttribute("href", `https://www.youtube.com/watch?v=${video.youtube_subtitled}&t=${scene.start_seconds}s`);
  const word = scene.glosses[0]!;
  await page.locator(".scene-script").getByRole("button", { name: word.term_fi, exact: true }).click();
  await expect(page.getByTestId("gloss-box")).toContainText(word.gloss_uk);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: /^Далі: 3 репліки/ }).click();

  const [line] = scene.lines;
  await expect(page.getByRole("heading", { name: "Репліка 1 з 3: стандартною мовою" })).toBeFocused();
  await page.getByLabel("Те саме стандартною мовою").fill(line!.spoken_fi);                       // copied as it is said
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByRole("heading", { name: "Спробуй ще раз" })).toBeFocused();
  await expect(page.getByTestId("scene-cue")).toContainText("Це не обов'язково помилка");
  await expect(page.getByTestId("scene-cue").locator("mark").first()).toHaveText("Mä");
  await expect(main(page)).not.toContainText(line!.standard_fi);
  const again = page.getByLabel("Твій виправлений варіант");
  await expect(again).toHaveValue(line!.spoken_fi);                                              // corrected, not typed anew
  expect(await serious(page)).toEqual([]);
  await again.fill(line!.standard_fi);
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(main(page)).toContainText("Після виправлення збігається.");
  await expect(main(page)).toContainText(`Кажуть: ${line!.spoken_fi}`);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Далі: наступна репліка" }).click();
  for (const [i, l] of scene.lines.slice(1).entries()) {
    await page.getByLabel("Те саме стандартною мовою").fill(l.accepted_fi[0]!);
    await page.getByRole("button", { name: "Перевірити" }).click();
    await expect(main(page)).toContainText("Збігається з першої спроби.");
    await page.getByRole("button", { name: i === 0 ? "Далі: наступна репліка" : "Далі: твоя ситуація" }).click();
  }

  await expect(page.getByRole("heading", { name: "Тепер твоя ситуація" })).toBeFocused();
  await expect(main(page)).toContainText(scene.own_fi);
  await expect(main(page)).toContainText("Відповідь не оцінюється");
  const end = page.getByRole("button", { name: "Завершити сцену" });
  await expect(end).toBeDisabled();
  await page.getByLabel("Відповідь сказано вголос").check();
  expect(await serious(page)).toEqual([]);
  await end.click();
  const done = page.getByTestId("scene-done");
  await expect(done).toContainText("Збережено на цьому пристрої");
  await expect(done).toContainText("Відповіді про розмову: 2 з 3. Репліки стандартною мовою з першої спроби: 2 з 3.");
  await expect(done).not.toContainText(/рівень|бал/i);
  expect(await page.evaluate(k => localStorage.getItem(k), DRAFTS)).toBeNull();
  await page.getByRole("button", { name: "Наступна сцена" }).click();
  await expect(page.getByRole("heading", { name: bank.scenes[3]!.title_uk, level: 1 })).toBeFocused();
  expect(outside).toEqual([]);
});

test("a filmed scene: after seven days Home and its place ask for the same lines from their meaning; no wording before the last one; what was said in the scene counts as recalled", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-23T09:00:00+02:00") });
  await open(page);
  await row(page).click();
  for (const [i, q] of scene.questions.entries()) await pick(page, i, q.correct_index);
  await page.getByRole("button", { name: "Звірити відповіді" }).click();
  await page.getByRole("button", { name: /^Далі: 3 репліки/ }).click();
  await writeLines(page);
  await page.getByLabel(/^Твоя відповідь фінською/).fill("Anteeksi, tässä on pähkinää. En voi syödä sitä.");
  await page.getByRole("button", { name: "Завершити сцену" }).click();
  await page.getByRole("button", { name: "До списку" }).click();
  await expect(row(page)).toBeFocused();
  await expect(row(page)).toContainText("репліки з пам'яті");
  await row(page).click();                                                                       // between the runs: to read again
  await expect(page.getByRole("heading", { name: "Текст розмови" })).toBeVisible();
  await expect(main(page)).toContainText("краще сюди не зазирати");
  expect(await serious(page)).toEqual([]);

  await page.clock.setFixedTime(new Date("2026-12-30T09:00:00+02:00"));
  await page.goto("./");
  await expect(page.getByTestId("nav-scenes")).toContainText("з пам'яті сьогодні: 1");
  await expect(main(page)).toContainText(`Скажи з пам'яті репліки зі сцени «${scene.title_uk}»`);
  await page.getByRole("button", { name: /Kaupat ja palvelut|Магазини|послуги/i }).first().click();
  await expect(main(page)).toContainText(/сцен.* на YouTube · пройдено 1 · сьогодні — з пам'яті: 1/);
  await page.getByRole("button", { name: new RegExp(`Живі сцени · ${video.title_uk}`) }).first().click();
  for (const [i, l] of scene.lines.entries()) {
    await expect(page.getByRole("heading", { name: `Репліка ${i + 1} з 3: з пам'яті` })).toBeFocused();
    await expect(main(page)).toContainText(l.meaning_uk);
    for (const x of scene.lines) await expect(main(page)).not.toContainText(x.standard_fi);
    await page.getByLabel(/^Спершу скажи вголос/).fill(i === 0 ? l.spoken_fi : i === 1 ? l.standard_fi : "En pysty syömään tällaista.");
    if (i === 0) expect(await serious(page)).toEqual([]);
    await page.getByRole("button", { name: i < 2 ? "Далі" : "Порівняти" }).click();
  }
  await expect(page.getByRole("heading", { name: "Порівняй із розмовою" })).toBeFocused();
  await expect(main(page)).toContainText("Згадано так, як у розмові.");
  await expect(main(page)).toContainText("Згадано стандартною мовою.");
  await expect(main(page)).toContainText("Інше формулювання: порівняй, чи каже воно те саме.");
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Завершити" }).click();
  await expect(page.getByTestId("scene-done")).toContainText("З пам'яті, як у розмові чи стандартною мовою: 2 з 3.");
  await page.getByRole("button", { name: "До списку" }).click();
  await expect(row(page)).toContainText("пройдено · через тиждень з пам'яті 2 з 3");
});

test("the last scene of a filmed conversation leads to one new recording that is only heard, on the same theme (IV2-02); a scene in the middle does not", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const dinner = bank.scenes.filter(s => s.video === "pariskunta").sort((a, b) => a.order - b.order), offer = page.getByTestId("next-by-ear");
  await open(page);
  await page.getByTestId("scenes-pariskunta").locator("summary").click();
  await row(page, dinner[0]!).click();
  for (const [n, s] of dinner.entries()) {
    await expect(page.getByRole("heading", { name: s.title_uk, level: 1 })).toBeVisible();
    for (const [i, q] of s.questions.entries()) await pick(page, i, q.correct_index);
    await page.getByRole("button", { name: "Звірити відповіді" }).click();
    await page.getByRole("button", { name: /^Далі: \d репліки/ }).click();
    await writeLines(page, s);
    await page.getByLabel("Відповідь сказано вголос").check();
    await page.getByRole("button", { name: "Завершити сцену" }).click();
    await expect(page.getByTestId("scene-done")).toBeVisible();
    await expect(offer).toHaveCount(n + 1 < dinner.length ? 0 : 1);
    if (n + 1 < dinner.length) await page.getByRole("button", { name: "Наступна сцена" }).click();
  }
  await expect(offer).toContainText("та сама тема: Магазини та послуги");
  expect(await serious(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await offer.getByRole("button").click();
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await expect(page.locator("audio")).toHaveCount(1);
  await expect(page.locator("video, track, .transcript")).toHaveCount(0);
});
