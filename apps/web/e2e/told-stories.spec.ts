import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page, openTile } from "./fixtures";

/** «Розкажи, як було» (yki-constructive-alignment, task-repetition-transfer, pre-task-planning, explicit-context-grammar): what happened when, the tense a meaning asks for, the learner's own story told twice. */
interface Gap { sense: string; before_fi: string; after_fi: string; forms_fi: Record<string, string>; why_uk: string }
interface Story { text_fi: string; translation_uk: string; events: { fi: string; evidence_fi: string }[] }
interface Set_ { id: string; title_uk: string; story: Story; tenses: Gap[]; own_fi: string; again_uk: string; delayed_check: { tenses: Gap[]; own_fi: string } }
const { sets } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/speaking/told-stories-v1.json", import.meta.url), "utf8")) as { sets: Set_[] };
const set = sets.find(s => s.id === "ta-housing")!;
const key = (g: Gap) => g.forms_fi[g.sense === "before" ? "pluskvamperfekti" : g.sense === "then" || g.sense === "closed" ? "imperfekti" : "perfekti"]!;
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const started = (page: Page) => page.locator("audio").first().evaluate(a => a.dispatchEvent(new Event("playing")));
const row = (page: Page, id = set.id) => page.locator(`[data-opens="told:${id}"]`);
const main = (page: Page) => page.locator("main");
const place = async (page: Page, order: number[]) => { for (const i of order) await page.locator(`[data-event="${i}"]`).click(); };

async function openList(page: Page) {
  await page.goto("./");
  await openTile(page, "nav-speaking");
  await page.locator('[data-opens="told:all"]').click();
  await expect(heading(page, "Розкажи, як було")).toBeVisible();
}
/** A first run without a miss, told aloud, up to its last button. */
async function firstRun(page: Page) {
  await started(page);
  await place(page, [0, 1, 2, 3, 4]);
  await press(page, "Перевірити");
  await press(page, "Далі: який час?");
  for (const [i, g] of set.tenses.entries()) await page.locator(`#told-t${i}`).fill(key(g));
  await press(page, "Перевірити");
  await press(page, "Далі: твоя історія");
  await press(page, "Далі: розказувати");
}

test("told stories: the order of the events by ear, a miss brings its own place once more; then the tense by meaning, with the learner's own form explained; then the own story twice (task-repetition-transfer, prompted-self-repair)", async ({ page }) => {
  await openList(page);
  await expect(page.getByRole("list", { name: "Історії за темами" }).getByRole("button")).toHaveCount(sets.length);
  await row(page).click();
  await expect(heading(page, "Що було раніше?")).toBeFocused();
  await expect(page.getByRole("button", { name: "Перевірити", exact: true })).toBeDisabled();
  for (const hidden of [set.story.text_fi, set.story.translation_uk, set.story.events[0]!.evidence_fi]) await expect(main(page)).not.toContainText(hidden);
  expect(await serious(page)).toEqual([]);

  await started(page);
  await place(page, [1, 0, 2]);
  await press(page, "Перевірити");
  await expect(page.getByRole("alert")).toHaveText("Познач усі п'ять подій.");
  await page.locator('[data-event="2"]').click();                                                   // a second press takes the number back
  await expect(page.locator('[data-event="2"]')).toHaveAttribute("aria-pressed", "false");
  await place(page, [2, 3, 4]);                                                                     // told order: the door before the keys
  await press(page, "Перевірити");
  await expect(heading(page, "Послухай ці місця ще раз")).toBeFocused();
  await expect(page.getByTestId("passage")).toHaveCount(1);                                         // only the event out of its place
  await expect(page.locator('[data-event="0"]')).toContainText("спершу в тебе: 2");
  await expect(main(page)).not.toContainText(set.story.events[0]!.evidence_fi);
  expect(await serious(page)).toEqual([]);
  await place(page, [1, 0, 2, 3, 4]);
  await press(page, "Перевірити ще раз");
  await expect(page.getByRole("alert")).toHaveText("Це той самий порядок. Зміни його або подивися відповідь.");
  await place(page, [1, 0, 2, 3, 4]);
  await place(page, [0, 1, 2, 3, 4]);
  await press(page, "Перевірити ще раз");
  await expect(heading(page, "Тепер порядок правильний")).toBeFocused();
  await expect(main(page)).toContainText(set.story.translation_uk);
  await expect(page.getByRole("list", { name: "Як це було" }).getByRole("listitem")).toHaveCount(5);
  expect(await serious(page)).toEqual([]);

  await press(page, "Далі: який час?");
  await expect(heading(page, "Який час тут потрібен?")).toBeFocused();
  for (const g of set.tenses) await expect(main(page)).not.toContainText(g.why_uk);
  await page.locator("#told-t0").fill(set.tenses[0]!.forms_fi.imperfekti!);                          // «asui»: a real form with another meaning
  await page.locator("#told-t1").fill("oli jo lähtenyt");                                            // «already» is no other form
  await page.locator("#told-t2").fill(key(set.tenses[2]!));
  await page.reload();                                                                              // an unfinished run comes back at the same step
  await openList(page);
  await expect(row(page)).toContainText("незавершене");
  await row(page).click();
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  await expect(page.locator("#told-t0")).toHaveValue("asui");
  await press(page, "Перевірити");
  await expect(heading(page, "Подивися на зміст ще раз")).toBeFocused();
  await expect(page.getByTestId("tense-slip")).toHaveCount(2);
  await expect(page.locator('[data-slip="imperfekti"]')).toContainText("Imperfekti каже, що все вже в минулому.");
  await expect(page.locator('[data-slip="empty"]')).toHaveText(/Поле лишилося порожнім/);
  for (const i of [0, 3]) await expect(main(page)).not.toContainText(key(set.tenses[i]!));
  await expect(main(page)).toContainText("olen syönyt");
  expect(await serious(page)).toEqual([]);
  for (const i of [0, 3]) await page.locator(`#told-t${i}`).fill(key(set.tenses[i]!));
  await press(page, "Перевірити ще раз");
  await expect(heading(page, "Тепер усі форми правильні")).toBeFocused();
  await expect(main(page)).toContainText("Твоя перша відповідь: asui");
  await expect(main(page)).toContainText("Твоя перша відповідь: порожньо");
  await press(page, "Далі: твоя історія");

  await expect(heading(page, "Твоя історія")).toBeFocused();
  await expect(main(page)).toContainText(set.own_fi);
  await page.locator("#told-p0").fill("viime syksynä, kotona");
  await press(page, "Далі: розказувати");
  await expect(heading(page, "Тепер розказуй")).toBeFocused();
  await expect(main(page)).toContainText("viime syksynä, kotona");
  await press(page, "Далі");
  await expect(page.getByRole("alert")).toHaveText("Спершу розкажи вголос або напиши.");
  const first = "Viime syksynä pesukone meni rikki. Olin juuri pessyt lakanat. Soitin huoltoon.";
  await page.locator("#told-text").fill(first);
  expect(await serious(page)).toEqual([]);
  await press(page, "Далі");
  await expect(heading(page, "Ще раз, для іншого слухача")).toBeFocused();
  await expect(main(page)).toContainText(first);
  await expect(main(page)).toContainText(set.again_uk);
  await expect(page.locator("#told-text")).toHaveValue("");
  await page.getByLabel("Розказано вголос").check();
  expect(await serious(page)).toEqual([]);
  await press(page, "Завершити");
  const done = page.getByTestId("told-done");
  await expect(done).toContainText("Збережено на цьому пристрої.");
  await expect(done).toContainText("Порядок подій: не з першого разу. Форми часу: 2 з 4.");         // the first answers, not the repaired ones
  await expect(done).not.toContainText("%");
  await press(page, "Наступна історія");
  await expect(heading(page, "Що було раніше?")).toBeFocused();
});

test("told stories: seven days later a new own story first, then three new sentences; Home, the speaking screen and the place all lead there (spaced-retrieval)", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-23T09:00:00+02:00") });
  await openList(page);
  await row(page).click();
  await firstRun(page);
  await page.locator("#told-text").fill("Viime talvena kadotin avaimet.");
  await press(page, "Далі");
  await press(page, "Завершити без другого разу");
  await expect(page.getByTestId("told-done")).toContainText("Порядок подій: правильний з першого разу. Форми часу: 4 з 4.");
  await press(page, "До списку");
  await expect(row(page)).toContainText("нова історія —");
  await row(page).click();                                                                          // between the runs: only what was already met
  await expect(main(page)).toContainText(set.story.translation_uk);
  await expect(main(page)).toContainText("Viime talvena kadotin avaimet.");
  await expect(main(page)).not.toContainText(set.delayed_check.own_fi);
  expect(await serious(page)).toEqual([]);

  await page.clock.setFixedTime(new Date("2026-12-30T09:00:00+02:00"));
  await page.goto("./");
  await expect(main(page)).toContainText("Розкажи нову історію");
  await openTile(page, "place-housing");
  await expect(page.locator("li button", { hasText: "Розкажи, як було" })).toContainText("сьогодні — нова історія");
  await page.goto("./");
  await openTile(page, "nav-speaking");
  await expect(page.getByTestId("nav-told")).toContainText("на сьогодні: 1");
  await page.getByTestId("nav-told").click();
  await expect(row(page)).toContainText("сьогодні: твоя нова історія");
  await row(page).click();
  await expect(heading(page, "Твоя нова історія")).toBeFocused();
  await expect(main(page)).toContainText(set.delayed_check.own_fi);
  await expect(page.locator("summary", { hasText: "Фрази для розповіді" })).toHaveCount(0);          // on one's own this time
  await page.locator("#told-text").fill("Sain vanhan kellon isoäidiltä. Hän oli ostanut sen torilta.");
  await press(page, "Далі: три речення");
  await expect(heading(page, "Який час тут потрібен?")).toBeFocused();
  for (const [i, g] of set.delayed_check.tenses.entries()) await page.locator(`#told-t${i}`).fill(i === 1 ? "" : key(g));
  await press(page, "Завершити");
  const done = page.getByTestId("told-done");
  await expect(done).toContainText("Форми часу: 2 з 3.");
  await expect(done).toContainText("Вийшло не все, тож це повернеться через 7 днів");
  await expect(main(page)).toContainText("Твоя перша відповідь: порожньо");
  await expect(main(page)).toContainText("Viime talvena kadotin avaimet.");                         // both stories side by side, no mark
  await expect(main(page)).toContainText("Sain vanhan kellon isoäidiltä.");
  expect(await serious(page)).toEqual([]);
});

test("told stories at 320 px: every step fits without horizontal scroll", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const fits = (at: string) => expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), at).toBe(true);
  await openList(page);
  await fits("list");
  await row(page).click();
  await started(page);
  await place(page, [4, 3, 2, 1, 0]);
  await fits("order");
  await press(page, "Перевірити");
  await fits("order again");
  await press(page, "Показати порядок");
  await fits("story");
  await press(page, "Далі: який час?");
  await fits("tenses");
  await page.locator("#told-t0").fill("oli asunut");
  await press(page, "Перевірити");
  await fits("tenses again");
  await press(page, "Показати відповіді");
  await fits("forms");
  await press(page, "Далі: твоя історія");
  await fits("plan");
  await press(page, "Далі: розказувати");
  await page.locator("summary", { hasText: "Фрази для розповіді" }).click();
  await fits("tell");
  await page.getByLabel("Розказано вголос").check();
  await press(page, "Далі");
  await fits("again");
  await press(page, "Завершити без другого разу");
  await fits("done");
});
