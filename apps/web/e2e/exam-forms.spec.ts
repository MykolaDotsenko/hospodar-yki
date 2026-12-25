import AxeBuilder from "@axe-core/playwright";
import { expect, test, startRehearsal, type Page, openExam } from "./fixtures";

const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
/** EXAM firewall: no learning cue, feedback, key, example answer or result anywhere during the attempt. */
async function noLearningAids(page: Page) {
  await expect(page.locator(".learning-cue, .evidence-span, .feedback:not(.error), .draft-note")).toHaveCount(0);
  await expect(page.getByText(/Правильно|ключ:|приклад відповіді|Tulokset|Підказка/)).toHaveCount(0);
}
async function openSetup(page: Page) {
  await page.goto("./");
  await openExam(page);
  await expect(page.getByRole("heading", { name: "Симуляція YKI" })).toBeVisible();
}
const next = (page: Page) => page.getByRole("button", { name: "Seuraava" }).click();
/** The large sets are one line until opened (the size of the set in hand is the open group). */
const openLarge = (page: Page) => page.locator('.set-group[data-size="large"] > summary').click();

test("exam practice forms: five mini, three middle and ten full sets with their size; a mini set is called a practice subset, a middle set covers 13 of 13 task families, 9 topics and 6 functions without being called a real exam; all sets together reach every family and topic", async ({ page }) => {
  await openSetup(page);
  const sets = page.locator("fieldset", { has: page.locator("legend", { hasText: "Набір завдань" }) }).first();
  await expect(sets.locator('input[name="bp"]')).toHaveCount(18);
  await expect(sets.locator('[data-size="mini"] input')).toHaveCount(5);
  await expect(sets.locator('[data-size="large"] input')).toHaveCount(3);
  await expect(sets.locator('[data-size="full"] input')).toHaveCount(10);
  await expect(sets.locator("label", { hasText: "Повний набір 10" }).locator("small")).toContainText("83 завдання · ще не бачив(ла)");
  await expect(sets.getByText("Короткий набір C: здоров'я й довкілля")).toBeVisible();
  await expect(sets.locator("label", { hasText: "Середній набір 1" }).locator("small")).toContainText("37 завдань · ще не бачив(ла)");
  await expect(sets.locator("label", { hasText: "Короткий набір D" }).locator("small")).toContainText("15 завдань");
  await sets.getByLabel(/Короткий набір C/).check();
  const coverage = page.getByTestId("exam-coverage");
  await expect(coverage.locator("summary")).toHaveText("Що охоплює цей набір: 8 з 13 типів завдань — тренувальний набір, не справжній іспит");
  await coverage.locator("summary").click();
  await expect(coverage).toContainText("аудіювання: вибір із трьох, так / ні, коротка відповідь");
  await expect(coverage).toContainText("Теми: 3 з 9. Комунікативні функції: 4 з 6.");
  await expect(page.getByTestId("exam-coverage-all")).toHaveText("Усі набори разом: 13 з 13 типів завдань, 9 з 9 тем.");
  // One size at a time: the large sets open on request; a learner's choice there folds nothing (the page would jump).
  await expect(sets.getByLabel(/Середній набір 1/)).toBeHidden();
  await openLarge(page);
  const before = await sets.getByLabel(/Середній набір 1/).boundingBox();
  await sets.getByLabel(/Середній набір 1/).check();
  await expect(sets.getByText("Короткий набір C: здоров'я й довкілля")).toBeVisible();
  expect(await sets.getByLabel(/Середній набір 1/).boundingBox()).toEqual(before);
  await expect(coverage.locator("summary")).toHaveText("Що охоплює цей набір: 13 з 13 типів завдань — усі типи, теми й функції; обсяг і час не як на справжньому іспиті");
  await expect(coverage).toContainText("Теми: 9 з 9. Комунікативні функції: 6 з 6.");
  await expect(coverage.locator(".coverage-lines li")).toHaveText(["читання: вибір із трьох, так / ні, коротка відповідь", "аудіювання: вибір із трьох, так / ні, коротка відповідь", "письмо: особисте повідомлення, офіційний лист чи запит, думка з аргументами", "говоріння: розповідь, діалог, ситуації, думка"]);
  await expect(coverage.getByText("Немає:")).toHaveCount(0);
  await expect(page.getByText(/не офіційний YKI/i).first()).toBeVisible();
  expect(await serious(page)).toEqual([]);
});

test("exam bank form (listening true/false and open): a synthetic recording with its length, Oikein / Väärin and a short written answer, no key or example inside the attempt; after the finish the open answer is «Без ключа» beside its example", async ({ page }) => {
  await openSetup(page);
  await page.getByLabel(/Короткий набір C/).check();
  for (const s of ["Читання", "Письмо", "Говоріння"]) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
  await startRehearsal(page);
  await expect(page.getByText("Tehtävä 1 / 5")).toBeVisible();
  await expect(page.locator(".pill", { hasText: "Osakoeharjoitus: Puheen ymmärtäminen · epävirallinen" })).toBeVisible();
  await expect(page.locator(".exam-audio audio, .exam-audio button").first()).toBeVisible();
  await expect(page.getByTestId("exam-audio-length")).toContainText("Äänitteen kesto");
  await expect(page.locator(".exam-passage")).toHaveCount(0);                       // the script is never shown in the attempt
  await noLearningAids(page);
  await page.locator('input[type="radio"]').first().check();
  await next(page); await expect(page.getByText("Tehtävä 2 / 5")).toBeVisible();
  await next(page); await expect(page.getByText("Tehtävä 3 / 5")).toBeVisible();
  await expect(page.locator("legend", { hasText: "Likainen muovipakkaus kuuluu sekajätteeseen." })).toBeVisible();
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
  await expect(open).toContainText("Без ключа");
  await expect(open.getByTestId("exam-example")).toHaveText("Kauppakeskuksen kierrätyspisteeseen.");
  await expect(open).not.toContainText(/Правильно|Неправильно|ключ:/);
  await expect(page.getByText(/%|B1|taitotaso 3/)).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
});

test("a reading text in the rehearsal keeps its paragraphs (yki-constructive-alignment): every paragraph of the notice is its own block with space above it, on a phone without sideways scroll", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSetup(page);
  await openLarge(page);
  await page.getByLabel(/Середній набір 2/).check();
  for (const s of ["Письмо", "Аудіювання", "Говоріння"]) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
  await startRehearsal(page);
  await expect(page.getByText("Tehtävä 1 / 12")).toBeVisible();
  const paragraphs = page.locator(".exam-passage p");
  await expect(paragraphs).toHaveCount(5);
  await expect(paragraphs.first()).toContainText("Kaupunkipyörät palaavat kaduille");
  await expect(paragraphs.last()).toHaveText("Kausi päättyy lokakuun lopussa.");
  const [a, b] = [await paragraphs.nth(0).boundingBox(), await paragraphs.nth(1).boundingBox()];
  expect(b!.y - (a!.y + a!.height)).toBeGreaterThanOrEqual(8);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await noLearningAids(page);
});

test("exam bank form (speaking dialogue): every turn is its own task with the situation in view, in the order of the conversation; three writing tasks and four speaking parts in the large set; results name the part, nothing is marked", async ({ page }) => {
  await openSetup(page);
  await openLarge(page);
  await page.getByLabel(/Середній набір 1/).check();
  for (const s of ["Читання", "Аудіювання"]) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
  await startRehearsal(page);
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
  for (const [skill, n] of [["writing", 5], ["speaking", 7]] as const) {                    // R4-02: what each level expects, nothing to tick beside the results' own questions
    const look = page.getByTestId(`criteria-${skill}`);
    await look.locator("summary").click();
    await expect(look.locator("li")).toHaveCount(n);
    await expect(look.getByRole("radio")).toHaveCount(0);
    await look.locator("summary").click();
  }
  await expect(page.locator(".answer-group li").filter({ hasText: /Правильно|Неправильно|ключ:|приклад відповіді/ })).toHaveCount(0);
  await expect(page.getByTestId("exam-points").locator("[data-skill=writing]")).toContainText("2 завдання без відповіді");
});

test("review after a finished rehearsal (AC-20): nothing of it during the attempt; a wrong and a blank answer say why; the text comes back closed, with every answer's place marked by its question number", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await openSetup(page);
  await page.getByLabel(/Короткий набір C/).check();
  for (const s of ["Письмо", "Аудіювання", "Говоріння"]) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
  await startRehearsal(page);
  await expect(page.getByText("Tehtävä 1 / 5")).toBeVisible();
  await page.getByLabel("Ne pysyvät voimassa, mutta paikka vaihtuu.").check();              // wrong
  await noLearningAids(page);
  await expect(page.getByTestId("exam-review")).toHaveCount(0);
  await expect(page.getByTestId("exam-why")).toHaveCount(0);
  await next(page);
  await page.getByLabel("Jonottamaan aikaa paikan päällä").check();                                              // right
  for (let n = 3; n <= 5; n++) { await next(page); await expect(page.getByText(`Tehtävä ${n} / 5`)).toBeVisible(); }
  await page.getByRole("button", { name: "Lopeta koe" }).click(); await page.getByRole("button", { name: "Lopeta koe" }).click();
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeVisible();
  const answers = page.locator('.answer-group[data-skill="reading"] ol > li');
  await expect(answers.nth(0).getByTestId("exam-why")).toContainText("поліклініка телефонує сама");
  await expect(answers.nth(1).getByTestId("exam-why")).toHaveCount(0);                                     // right: its place is in the text below
  await expect(answers.nth(2).getByTestId("exam-why")).toContainText("Направлення лабораторія бачить у комп'ютері");              // left blank
  const review = page.getByTestId("exam-review");
  await expect(review).toHaveCount(1);
  await expect(review.getByTestId("exam-review-text")).toBeHidden();
  await review.locator("summary").click();
  await expect(review.getByTestId("exam-review-text").locator("p")).toHaveCount(5);
  await expect(review.locator("mark")).toHaveCount(5);
  await expect(review.locator("mark").first()).toContainText("uusi avataan torstaina 4.3. ← питання 4");             // in the order of the text
  await expect(review.locator("mark").nth(1)).toHaveText("terveysasema soittaa sinulle ja sopii uuden ajan ← питання 1");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(await serious(page)).toEqual([]);
});

test("review of a recording (evidence-guided-listening): after the finish the script is readable and a press plays the recording from roughly the place of that answer", async ({ page }) => {
  await openSetup(page);
  await page.getByLabel(/Короткий набір C/).check();
  for (const s of ["Письмо", "Читання", "Говоріння"]) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
  await startRehearsal(page);
  for (let n = 2; n <= 5; n++) { await next(page); await expect(page.getByText(`Tehtävä ${n} / 5`)).toBeVisible(); }
  await page.getByRole("button", { name: "Lopeta koe" }).click(); await page.getByRole("button", { name: "Lopeta koe" }).click();
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeVisible();
  const review = page.getByTestId("exam-review");
  await review.locator("summary").click();
  await expect(review.locator("mark")).toHaveCount(5);
  const places = review.getByRole("group", { name: "Послухати місце відповіді" }).getByRole("button");
  await expect(places).toHaveCount(5);
  const last = places.last();                                                                              // where the glass and the metal go
  const [m, sec] = (await last.innerText()).match(/(\d+):(\d\d)/)!.slice(1).map(Number) as [number, number];
  expect(m * 60 + sec).toBeGreaterThan(60);
  await last.click();
  await expect.poll(() => review.locator("audio").evaluate(a => (a as HTMLAudioElement).currentTime)).toBeGreaterThanOrEqual(m * 60 + sec);
  expect(await serious(page)).toEqual([]);
});

test("after the finish the answers are also told by kind of text, in counts; during the attempt no task names its genre, purpose or level (E03-G02, EXAM-02)", async ({ page }) => {
  await openSetup(page);
  await openLarge(page);
  await page.getByLabel(/Середній набір 1/).check();
  for (const s of ["Письмо", "Аудіювання", "Говоріння"]) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
  await startRehearsal(page);
  const total = Number(/\/ (\d+)/.exec(await page.getByText(/^Tehtävä 1 \/ \d+$/).innerText())![1]);
  let keyed = 0;
  for (let n = 1; n <= total; n++) {
    await expect(page.getByText(`Tehtävä ${n} / ${total}`)).toBeVisible();
    await expect(page.getByTestId("task-kind")).toHaveCount(0);
    const options = page.locator(".choices-set input[type=radio]");
    if (await options.count()) { keyed++; await options.first().check(); }
    if (n < total) await next(page);
  }
  await expect(page.getByTestId("exam-kinds")).toHaveCount(0);
  await page.getByRole("button", { name: "Lopeta koe" }).click(); await page.getByRole("button", { name: "Lopeta koe" }).click();
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeVisible();
  const kinds = page.getByTestId("exam-kinds");
  await expect(kinds.getByRole("listitem")).toHaveCount(1);                                          // reading only: the part that was sat
  const counts = [...(await kinds.innerText()).matchAll(/(\d+)\s*з\s*(\d+)/g)].map(m => Number(m[2]));
  expect(counts.length).toBeGreaterThan(1);
  expect(counts.reduce((a, b) => a + b, 0)).toBe(keyed);                                             // open answers have no key and are not counted
  expect(await kinds.innerText()).not.toMatch(/%|B1|B2/);
  expect(await serious(page)).toEqual([]);
  if (process.env.SHOT) await page.getByTestId("exam-weak").screenshot({ path: `${process.env.SHOT}/exam-kinds.png` });
});
