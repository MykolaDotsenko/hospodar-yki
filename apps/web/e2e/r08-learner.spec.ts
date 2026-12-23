import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";

/** «Значення → форма» for learners (explicit-context-grammar, structured-input-grammar, finnish-morph-contrast; R03/R08). */
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);

/** The group «Значення → форма»: open by itself when it holds something due or unfinished, else one tap away. */
async function openForms(page: Page) {
  const group = page.getByTestId("meaning-form");
  await expect(group).toBeVisible();
  if (!await group.evaluate(d => (d as HTMLDetailsElement).open)) await group.locator("summary").click();
}
async function openList(page: Page) {
  await page.goto("./");
  await expect(page.locator(".today")).toBeVisible();
  await page.getByTestId("nav-meaning").click();
  await expect(page.getByRole("heading", { name: "Форма і значення", level: 1 })).toBeVisible();
  await openForms(page);
}

test("R08 learner route: meaning first, then the form; the key only after an own repair attempt; an unfinished run resumes after a reload; saved with a 1/3/7 review; meaning and form shown apart", async ({ page }) => {
  await openList(page);
  await expect(page).toHaveTitle("Форма і значення — Hospodar YKI");
  const rows = page.getByRole("list", { name: "Завдання «значення → форма»" }).getByRole("button");
  await expect(rows).toHaveCount(14);
  await expect(page.locator("[data-trust-note]")).not.toContainText("ще не вичитано");     // every task proofread
  expect(await serious(page)).toEqual([]);
  await rows.filter({ hasText: "Olen ___ (kauppa)." }).click();

  await expect(page.getByRole("heading", { name: "Що означає ця ситуація?" })).toBeFocused();
  await expect(page.locator("main")).not.toContainText("kaupassa");                          // no key before the answers
  await page.getByRole("button", { name: /де\? — перебування/ }).click();
  await page.getByLabel(/Впиши форму слова/).fill("kaupasta");
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByRole("heading", { name: "Спробуй виправити сам(а)" })).toBeVisible();
  await expect(page.getByText("Обрано не той відмінок для цього значення.", { exact: true })).toBeVisible();
  await expect(page.locator("main")).not.toContainText("(M0");                                 // research codes are for reviewers
  await expect(page.locator("main")).not.toContainText("kaupassa");                          // the cause, still no key

  // A reload mid-run: Home, then the same task continues at the repair step with the first answers kept.
  await page.reload();
  await page.getByTestId("nav-meaning").click();
  await expect(rows.filter({ hasText: "Olen ___ (kauppa)." })).toContainText("незавершене — продовжиться з того самого кроку");
  await rows.filter({ hasText: "Olen ___ (kauppa)." }).click();
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Спробуй виправити сам(а)" })).toBeVisible();

  await page.getByLabel(/Ще раз форма слова/).fill("kaupassa");
  await page.getByRole("button", { name: "Перевірити ще раз" }).click();
  await expect(page.getByRole("heading", { name: "Що вийшло" })).toBeVisible();
  await expect(page.getByText("Значення: правильно з першої спроби", { exact: false })).toBeVisible();
  await expect(page.getByText(/Перша форма:.*ще не та/)).toBeVisible();
  await expect(page.getByText(/Самовиправлення:.*керована спроба, не самостійна/)).toBeVisible();
  // finnish-morph-contrast: nothing of kauppa is finished yet, so the other meanings are only counted, never shown.
  await expect(page.getByTestId("r08-contrast")).toContainText("Це слово є ще в 2 завданнях з іншим значенням — порівняєш, коли пройдеш їх.");
  await expect(page.getByTestId("r08-contrast")).not.toContainText("kauppaan");
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await page.getByLabel(/Твоє речення фінською/).fill("Odotan ystävää kahvilassa.");
  await page.getByRole("button", { name: "Завершити" }).click();
  await expect(page.getByTestId("r08-done")).toContainText("Збережено на цьому пристрої. Перша форма: ще не та.");
  await expect(page.getByTestId("r08-next-review")).toContainText("завтра");
  expect(await serious(page)).toEqual([]);

  // Saved for real: after a reload the row tells meaning and form apart, and no draft is left.
  await page.reload();
  await page.getByTestId("nav-meaning").click();
  await openForms(page);
  await expect(rows.filter({ hasText: "Olen ___ (kauppa)." })).toContainText("уже пройдено · значення: так · форма: ще не та");
  expect(await page.evaluate(() => localStorage.getItem("hospodar-yki:web:r08-drafts:v1"))).toBeNull();
});

test("R08 learner route: a task done today comes back the next day — first in the list and counted on Home — and a right first form is said as such; the same word in another meaning appears beside the key only once that task is done", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-21T09:00:00+02:00") });
  await openList(page);
  const rows = page.getByRole("list", { name: "Завдання «значення → форма»" }).getByRole("button");
  await rows.filter({ hasText: "Olen ___ (kauppa)." }).click();
  await page.getByRole("button", { name: /де\? — перебування/ }).click();
  await page.getByLabel(/Впиши форму слова/).fill("Kaupassa");                                  // capital letter: the same form
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByText(/Перша форма:.*правильна з першої спроби/)).toBeVisible();
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await page.getByLabel(/Твоє речення фінською/).fill("Odotan kahvilassa.");
  await page.getByRole("button", { name: "Завершити" }).click();
  await expect(page.getByTestId("r08-next-review")).toContainText("завтра (22.12");
  await expect(page.getByTestId("r08-next-review")).not.toContainText("першу форму");
  await expect(page.getByRole("button", { name: "Наступне завдання" })).toBeVisible();

  await page.clock.setFixedTime(new Date("2026-12-22T09:00:00+02:00"));
  await page.reload();
  await expect(page.getByTestId("nav-meaning")).toContainText("Форма і значення · на сьогодні: 1");
  await page.getByTestId("nav-meaning").click();
  await expect(rows.first()).toContainText("Olen ___ (kauppa).");
  await expect(rows.first()).toContainText("повторити сьогодні");
  // The next kauppa task: after its key, the finished one stands beside it — the same word, another meaning.
  await rows.filter({ hasText: "Tulen ___ (kauppa)." }).click();
  await page.getByRole("button", { name: /звідки\? — рух від/ }).click();
  await page.getByLabel(/Впиши форму слова/).fill("kaupasta");
  await page.getByRole("button", { name: "Перевірити" }).click();
  const contrast = page.getByTestId("r08-contrast");
  await expect(contrast.getByRole("list", { name: "Те саме слово в інших значеннях" })).toContainText("kaupassa — де? — перебування (missä?) Olen ___ (kauppa).");
  await expect(contrast).toContainText("І ще в 1 завданні з іншим значенням — порівняєш, коли пройдеш його.");
  await expect(contrast).not.toContainText("kauppaan");
});

test("R08 learner route: when the browser keeps a run's draft after the run was saved, the next opening starts a new run — the same answers are never saved twice", async ({ page }) => {
  await openList(page);
  const rows = page.getByRole("list", { name: "Завдання «значення → форма»" }).getByRole("button");
  await rows.filter({ hasText: "Olen ___ (kauppa)." }).click();
  await page.getByRole("button", { name: /де\? — перебування/ }).click();
  await page.getByLabel(/Впиши форму слова/).fill("kaupassa");
  await page.getByRole("button", { name: "Перевірити" }).click();
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await page.getByLabel(/Твоє речення фінською/).fill("Odotan kahvilassa.");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("hospodar-yki:web:r08-drafts:v1") ?? "")).toContain("Odotan kahvilassa.");
  // From now on this browser refuses to change the draft store: the clean-up after the save fails.
  await page.evaluate(() => {
    const key = "hospodar-yki:web:r08-drafts:v1";
    const set = Storage.prototype.setItem, remove = Storage.prototype.removeItem;
    Storage.prototype.setItem = function (k: string, v: string) { if (k === key) throw new Error("blocked"); return set.call(this, k, v); };
    Storage.prototype.removeItem = function (k: string) { if (k === key) throw new Error("blocked"); return remove.call(this, k); };
  });
  await page.getByRole("button", { name: "Завершити" }).click();
  await expect(page.getByTestId("r08-done")).toContainText("Збережено на цьому пристрої");
  await page.reload();
  expect(await page.evaluate(() => localStorage.getItem("hospodar-yki:web:r08-drafts:v1") ?? "")).toContain("Odotan kahvilassa.");   // left behind
  await page.getByTestId("nav-meaning").click();
  await openForms(page);
  await expect(rows.filter({ hasText: "Olen ___ (kauppa)." })).toContainText("уже пройдено · значення: так · форма: з першої спроби");
  await rows.filter({ hasText: "Olen ___ (kauppa)." }).click();
  await expect(page.getByRole("heading", { name: "Що означає ця ситуація?" })).toBeVisible();    // a new run, not the saved one
  await expect(page.getByTestId("lesson-restored")).toHaveCount(0);
});

test("R08 learner route: a task that returns a week later asks the same meaning with another word, not met before; the row shows that sentence, the key comes with the earlier ones, and a reload keeps the sentence", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-01T09:00:00+02:00") });
  await openList(page);
  const list = page.getByRole("list", { name: "Завдання «значення → форма»" }), row = list.locator('[data-opens="r08:r08-g-001"]');
  for (const day of ["2026-12-01", "2026-12-02", "2026-12-05"]) {                                // the same sentence while it is being learnt
    await page.clock.setFixedTime(new Date(`${day}T09:00:00+02:00`));
    await page.reload();
    await page.getByTestId("nav-meaning").click();
    await openForms(page);
    await expect(row).toContainText("Olen ___ (kauppa).");
    await row.click();
    await page.getByRole("button", { name: /де\? — перебування/ }).click();
    await page.getByLabel(/Впиши форму слова/).fill("kaupassa");
    await page.getByRole("button", { name: "Перевірити" }).click();
    await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
    await page.getByLabel(/Твоє речення фінською/).fill("Odotan kahvilassa.");
    await page.getByRole("button", { name: "Завершити" }).click();
    await expect(page.getByTestId("r08-done")).toContainText("правильна з першої спроби");
  }
  await expect(page.getByTestId("r08-next-review")).toContainText("з іншим словом, без підказки");

  await page.clock.setFixedTime(new Date("2026-12-12T09:00:00+02:00"));
  await page.reload();
  await expect(page.getByTestId("nav-meaning")).toContainText("на сьогодні: 1");
  await page.getByTestId("nav-meaning").click();
  await openForms(page);
  await expect(row).toContainText("Maito on ___ (jääkaappi).");
  await expect(row).toContainText("повторити сьогодні: нове речення");
  await expect(row).not.toContainText("kauppa");
  await row.click();
  await expect(page.locator("main")).not.toContainText("jääkaapissa");
  await page.getByRole("button", { name: /де\? — перебування/ }).click();
  await expect(page.getByLabel(/Впиши форму слова «jääkaappi» \(холодильник\)/)).toBeVisible();
  await page.reload();                                                                          // mid-run: the same new sentence
  await page.getByTestId("nav-meaning").click();
  await openForms(page);
  await expect(row).toContainText("незавершене");
  await row.click();
  await expect(page.getByText("Maito on ___ (jääkaappi).")).toBeVisible();
  await page.getByLabel(/Впиши форму слова/).fill("jääkaappissa");
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByText("Відмінок правильний, але основа слова тут інша.", { exact: true })).toBeVisible();
  await expect(page.getByTestId("r08-same-meaning")).toHaveCount(0);
  await page.getByLabel(/Ще раз форма слова/).fill("jääkaapissa");
  await page.getByRole("button", { name: "Перевірити ще раз" }).click();
  await expect(page.getByText("Молоко в холодильнику.")).toBeVisible();
  await expect(page.getByRole("list", { name: "Те саме значення в інших реченнях" }).getByRole("listitem")).toHaveText(["kaupassa Olen ___ (kauppa)."]);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await page.getByLabel(/Твоє речення фінською/).fill("Juusto on jääkaapissa.");
  await page.getByRole("button", { name: "Завершити" }).click();
  await expect(page.getByTestId("r08-done")).toContainText("Нове речення, перша форма: ще не та.");
  await expect(page.getByTestId("r08-next-review")).toContainText("завтра");
  await expect(page.getByTestId("r08-next-review")).not.toContainText("з іншим словом");        // missed: the same sentence tomorrow
  await page.getByRole("button", { name: "До списку" }).click();
  await expect(row).toContainText("форма: ще не та (на іншому слові)");
});
