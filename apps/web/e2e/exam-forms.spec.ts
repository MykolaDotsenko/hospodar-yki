import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";

const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
/** EXAM firewall: no learning cue, feedback, key, example answer or result anywhere during the attempt. */
async function noLearningAids(page: Page) {
  await expect(page.locator(".learning-cue, .evidence-span, .feedback:not(.error), .draft-note")).toHaveCount(0);
  await expect(page.getByText(/Правильно|ключ:|приклад відповіді|Tulokset|Підказка/)).toHaveCount(0);
}
async function openSetup(page: Page) {
  await page.goto("./");
  await page.getByRole("button", { name: /Симуляція YKI/ }).click();
  await expect(page.getByRole("heading", { name: "Тренувальна репетиція" })).toBeVisible();
}
const next = (page: Page) => page.getByRole("button", { name: "Seuraava" }).click();

test("exam practice forms: six sets with their size; a mini set is called a practice subset, the large set covers 13 of 13 task families, 9 topics and 6 functions without being called a real exam; all sets together reach every family and topic", async ({ page }) => {
  await openSetup(page);
  const sets = page.locator("fieldset", { has: page.locator("legend", { hasText: "Набір завдань" }) }).first();
  await expect(sets.locator('input[name="bp"]')).toHaveCount(6);
  await expect(sets.getByText("Міні-репетиція C: здоров'я й довкілля")).toBeVisible();
  await expect(sets.locator("label", { hasText: "Велика репетиція: усі 13 типів завдань" }).locator("small")).toContainText("37 завдань · ще не бачив(ла)");
  await expect(sets.locator("label", { hasText: "Міні-репетиція D" }).locator("small")).toContainText("15 завдань");
  await sets.getByLabel(/Міні-репетиція C/).check();
  const coverage = page.getByTestId("exam-coverage");
  await expect(coverage.locator("summary")).toHaveText("Що охоплює цей набір: 8 з 13 типів завдань — тренувальна міні-форма, не повний іспит");
  await coverage.locator("summary").click();
  await expect(coverage).toContainText("аудіювання: вибір із трьох, так / ні, коротка відповідь");
  await expect(coverage).toContainText("Теми: 3 з 9. Комунікативні функції: 4 з 6.");
  await expect(page.getByTestId("exam-coverage-all")).toHaveText("Усі набори разом: 13 з 13 типів завдань, 9 з 9 тем.");
  await sets.getByLabel(/Велика репетиція/).check();
  await expect(coverage.locator("summary")).toHaveText("Що охоплює цей набір: 13 з 13 типів завдань — усі типи, теми й функції; обсяг і час не як на справжньому іспиті");
  await expect(coverage).toContainText("Теми: 9 з 9. Комунікативні функції: 6 з 6.");
  await expect(coverage.locator(".coverage-lines li")).toHaveText(["читання: вибір із трьох, так / ні, коротка відповідь", "аудіювання: вибір із трьох, так / ні, коротка відповідь", "письмо: особисте повідомлення, офіційний лист чи запит, думка з аргументами", "говоріння: розповідь, діалог, ситуації, думка"]);
  await expect(coverage.getByText("Немає:")).toHaveCount(0);
  await expect(page.getByText(/Не офіційний YKI/).first()).toBeVisible();
  expect(await serious(page)).toEqual([]);
});

test("exam bank form (listening true/false and open): a synthetic recording with its length, Oikein / Väärin and a short written answer, no key or example inside the attempt; after the finish the open answer is «Без оцінки» beside its example", async ({ page }) => {
  await openSetup(page);
  await page.getByLabel(/Міні-репетиція C/).check();
  for (const s of ["Читання", "Письмо", "Говоріння"]) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
  await page.getByRole("button", { name: /Aloita/ }).click();
  await expect(page.getByText("Tehtävä 1 / 5")).toBeVisible();
  await expect(page.locator(".pill", { hasText: "Osakoeharjoitus: Puheen ymmärtäminen · epävirallinen" })).toBeVisible();
  await expect(page.locator(".exam-audio audio, .exam-audio button").first()).toBeVisible();
  await expect(page.getByTestId("exam-audio-length")).toContainText("Äänitteen kesto");
  await expect(page.locator(".exam-passage")).toHaveCount(0);                       // the script is never shown in the attempt
  await noLearningAids(page);
  await page.locator('input[type="radio"]').first().check();
  await next(page); await expect(page.getByText("Tehtävä 2 / 5")).toBeVisible();
  await next(page); await expect(page.getByText("Tehtävä 3 / 5")).toBeVisible();
  await expect(page.locator("legend", { hasText: "Biojätteen saa viedä astiaan tavallisessa muovipussissa." })).toBeVisible();
  await expect(page.locator("label.radio")).toHaveText(["Oikein", "Väärin"]);
  await page.getByLabel("Väärin").check();
  await next(page); await next(page);
  await expect(page.getByText("Tehtävä 5 / 5")).toBeVisible();
  await expect(page.locator(".exam-prompt")).toHaveText("Minne lasi ja metalli viedään?");
  await page.getByLabel("Vastauksesi").fill("Kauppakeskukseen.");
  await noLearningAids(page);
  await expect(page.getByText("kierrätyspisteeseen")).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeVisible();
  const rows = page.locator('.answer-group[data-skill="listening"] li');
  await expect(rows).toHaveCount(5);
  await expect(page.locator('.answer-group[data-skill="listening"] .answer-source')).toHaveText("Запис: Isännöitsijän viesti: lajittelu muuttuu");
  const open = rows.filter({ hasText: "Minne lasi ja metalli viedään?" });
  await expect(open).toContainText("Без оцінки");
  await expect(open.getByTestId("exam-example")).toHaveText("Kauppakeskuksen kierrätyspisteeseen.");
  await expect(open).not.toContainText(/Правильно|Неправильно|ключ:/);
  await expect(page.getByText(/%|B1|taitotaso 3/)).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
});

test("exam bank form (speaking dialogue): every turn is its own task with the situation in view, in the order of the conversation; three writing tasks and four speaking parts in the large set; results name the part, nothing is marked", async ({ page }) => {
  await openSetup(page);
  await page.getByLabel(/Велика репетиція/).check();
  for (const s of ["Читання", "Аудіювання"]) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
  await page.getByRole("button", { name: /Aloita/ }).click();
  await expect(page.getByText("Tehtävä 1 / 12")).toBeVisible();                       // 3 writing + 1 + 4 + 3 + 1 speaking
  await expect(page.locator(".exam-prompt")).toContainText("Kirjoita naapurillesi viesti");
  await page.getByRole("textbox").fill("Hei Liisa! Olen matkalla kaksi viikkoa. Voisitko kastella kukkani?");
  for (let i = 1; i < 5; i++) await next(page);
  await expect(page.getByText("Tehtävä 5 / 12")).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Keskustelu: pöytävaraus puhelimessa" })).toBeVisible();
  await expect(page.locator(".exam-passage")).toContainText("Soitat ravintolaan");
  await expect(page.locator(".exam-prompt")).toHaveText("Työntekijä: Ravintola Kuusi, Minna puhelimessa. Kuinka voin auttaa?");
  await page.getByRole("textbox").fill("Hei! Haluaisin varata pöydän perjantai-illaksi.");
  await next(page);
  await expect(page.locator(".exam-passage")).toContainText("Soitat ravintolaan");    // the situation stays in view at the next turn
  await expect(page.locator(".exam-prompt")).toContainText("Perjantaina kello 19 meillä on valitettavasti täyttä");
  await noLearningAids(page);
  expect(await serious(page)).toEqual([]);
  for (let i = 6; i < 12; i++) await next(page);
  await expect(page.getByText("Tehtävä 12 / 12")).toBeVisible();
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeVisible();
  await expect(page.locator('.answer-group[data-skill="speaking"] .answer-source')).toHaveText(["Завдання: Keskustelu: pöytävaraus puhelimessa", "Завдання: Tilanteet: bussissa, ystävän kanssa ja naapurin ovella"]);
  await expect(page.locator('.answer-group[data-skill="writing"] li')).toHaveCount(3);
  await expect(page.locator('.answer-group[data-skill="speaking"] li')).toHaveCount(9);
  await expect(page.locator(".answer-group li").filter({ hasText: /Правильно|Неправильно|ключ:|приклад відповіді/ })).toHaveCount(0);
  await expect(page.locator(".skill-lines li", { hasText: "Письмо" }).first()).toContainText("1 без оцінки; 2 без відповіді");
});
