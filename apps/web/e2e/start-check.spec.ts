import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, openTile } from "./fixtures";
import { DIAGNOSTIC_LISTENING_KEYS, throughDiagnosticListening } from "./helpers";
import bank from "../../../learning/exercises/b1/diagnostics/start-step-v1.json" with { type: "json" };

/** RANGE-01, RANGE-02, PER-01: «Звідки почати» — the diagnostic suggests where the course materials fit, and why. */
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
type Pack = "lower" | "upper";
const text = (p: Pack) => bank.texts.find(t => t.pack === p)!, recording = (p: Pack) => bank.lessons.find(l => l.pack === p)!;

/** The whole starting diagnostic: `right` = every reading and listening answer is the key, otherwise none is. */
async function diagnostic(page: Page, right: boolean) {
  await page.goto("./");
  await openTile(page, "nav-diagnostic");
  for (const a of right ? ["Keskiviikkona", "Kello 18.30"] : ["Maanantaina", "Kello 18"]) {
    await page.getByLabel(a, { exact: true }).check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await page.getByRole("button", { name: "Зберегти й далі: аудіювання" }).click();
  if (right) await throughDiagnosticListening(page);
  else {
    await page.locator("audio").evaluate(a => a.dispatchEvent(new Event("playing")));
    for (const key of DIAGNOSTIC_LISTENING_KEYS) {
      await expect(page.getByLabel(key, { exact: true })).toBeVisible();                       // this question, not the last one
      const options = page.locator("fieldset label.radio"), all = await options.allInnerTexts();
      await options.nth(all.findIndex(t => t.trim() !== key)).locator("input").check();
      await page.getByRole("button", { name: "Відповісти" }).click();
    }
    await page.getByRole("button", { name: "Зберегти й далі: письмо" }).click();
  }
  await page.getByLabel(/Твій текст фінською/).fill("Hei! Puhun suomea vähän. Sopiiko maanantai? Paljonko kurssi maksaa?");
  await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
  await page.getByRole("button", { name: /Зберегти без оцінки й далі/ }).click();
  await page.getByLabel(/усний план/).fill("Valitettavasti en pääse torstaina. Sopisiko perjantai tai maanantai?");
  await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
  await page.getByRole("button", { name: /Зберегти без оцінки й завершити/ }).click();
  await expect(page.getByTestId("dg-start")).toBeVisible();
}
async function answer(page: Page, q: { prompt_fi: string; options_fi: string[]; correct_index: number }, right = true) {
  await expect(page.locator(".question-focus")).toContainText(q.prompt_fi);
  await page.getByLabel(q.options_fi[right ? q.correct_index : (q.correct_index + 1) % 3]!, { exact: true }).check();
  await page.getByRole("button", { name: "Відповісти" }).click();
}
const sounds = (page: Page) => page.locator("audio").evaluate(a => a.dispatchEvent(new Event("playing")));

test("RANGE-01 RANGE-02 after an unlucky diagnostic an easier text and recording decide between two first stages: each first answer is saved at once, a reload goes on from the next question, keys come after three", async ({ page }) => {
  await diagnostic(page, false);
  const start = page.getByTestId("dg-start");
  await expect(start.getByRole("heading")).toContainText("Звідки почати: сходинка A2.2");
  await expect(start.getByTestId("start-why")).toContainText("правильно 0 з 6");
  await expect(start).toContainText("Це не твій рівень і не прогноз YKI");
  await start.getByRole("button", { name: /^Уточнити: простіший текст і запис/ }).click();

  const t = text("lower"), r = recording("lower");
  await expect(page.getByRole("heading", { name: "Короткий текст", level: 1 })).toBeFocused();
  await expect(page.locator("main")).toContainText(t.text_fi.slice(0, 30));
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByRole("alert")).toHaveText("Обери відповідь.");
  await answer(page, t.questions[0]!);
  await expect(page.locator(".question-focus")).toBeFocused();                                 // the next question, not the page's top
  await expect(page.locator(".learning-cue")).toHaveCount(0);
  expect(await serious(page)).toEqual([]);

  await page.goto("./");                                                                       // the answer is on the device already
  await openTile(page, "nav-course");
  await page.getByTestId("course-advice").getByRole("button").click();
  await expect(page.locator(".question-focus")).toContainText("Питання 2 з 3");
  await answer(page, t.questions[1]!, false);
  await answer(page, t.questions[2]!);
  await expect(page.getByRole("heading", { name: "Відповіді", level: 1 })).toBeFocused();
  const keys = page.locator("ol.skill-lines li");
  await expect(keys).toHaveCount(3);
  await expect(keys.nth(1)).toContainText("Ще не так · твоя відповідь:");
  await page.getByRole("button", { name: "Далі: короткий запис" }).click();

  await expect(page.locator("main")).not.toContainText(r.segments_fi[0]!);                     // sound first
  await expect(page.getByRole("button", { name: "Відповісти" })).toBeDisabled();
  await sounds(page);
  for (const q of r.questions) await answer(page, q);
  await page.getByText("Текст запису").click();
  await expect(page.locator("main")).toContainText(r.segments_fi[0]!);
  await page.getByRole("button", { name: "Далі: звідки почати" }).click();
  await expect(page.getByRole("status")).toContainText("Почни зі сходинки A2.2");
  await expect(page.getByTestId("start-why")).toContainText("Простіший текст і запис: правильно 5 з 6.");
  expect(await page.locator("main").innerText()).not.toMatch(/\d\s*%|твій рівень —|бал/);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "До путівника" }).click();
  await expect(page.getByRole("radio", { name: /^A2\.2 —/ })).toBeChecked();                   // chosen for the learner, free to change
  await expect(page.getByRole("radio")).toHaveCount(5);
  await page.getByRole("radio", { name: /^A1\.3–A2\.1 —/ }).check();
  await page.getByTestId("guide-start").click();
  await expect(page.getByTestId("road-a13").locator("summary")).toContainText("ти тут");
});

test("RANGE-01 after a perfect diagnostic a harder text and recording may lead to the hardest stage", async ({ page }) => {
  await diagnostic(page, true);
  await expect(page.getByTestId("dg-start").getByRole("heading")).toContainText("сходинка B1+");
  await page.getByRole("button", { name: /^Уточнити: складніший текст і запис/ }).click();
  for (const q of text("upper").questions) await answer(page, q);
  await page.getByRole("button", { name: "Далі: короткий запис" }).click();
  await sounds(page);
  for (const q of recording("upper").questions) await answer(page, q);
  await page.getByRole("button", { name: "Далі: звідки почати" }).click();
  await expect(page.getByRole("status")).toContainText("Почни зі сходинки B2.1");
  await page.getByRole("button", { name: "До путівника" }).click();
  await expect(page.getByRole("radio", { name: /^B2\.1 —/ })).toBeChecked();
  await expect(page.getByTestId("guide-advice")).toContainText("Складніший текст і запис: правильно 6 з 6.");
});

test.describe("a recording that does not load", () => {
  // The service worker would fetch the file itself; only Chromium lets a test reach its requests (PR #252, WebKit 4/4).
  test.use({ serviceWorkers: "block" });

  test("RANGE-01 a recording that does not play never blocks the advice: the learner finishes on reading alone", async ({ page }) => {
    await diagnostic(page, false);
    await page.route(/start-lower-recording.*\.ogg/, r => r.abort());
    await page.getByRole("button", { name: /^Уточнити: простіший/ }).click();
    for (const q of text("lower").questions) await answer(page, q, false);
    await page.getByRole("button", { name: "Далі: короткий запис" }).click();
    await page.locator("audio").evaluate((a: HTMLAudioElement) => a.play().catch(() => undefined));
    await page.getByRole("button", { name: "Завершити без запису" }).click();
    await expect(page.getByRole("radio", { name: /^A1\.3–A2\.1 —/ })).toBeChecked();
    await expect(page.getByTestId("start-why")).toContainText("Простіший текст: правильно 0 з 3.");
  });
});
