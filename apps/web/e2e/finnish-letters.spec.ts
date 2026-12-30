import AxeBuilder from "@axe-core/playwright";
import { expect, test, startRehearsal, type Page, openExam, openSettings } from "./fixtures";
import { openLearn } from "./helpers.ts";

/**
 * E07-G04 / SD-G08: a learner whose keyboard has no ä/ö (a Ukrainian + English layout on a computer) can still give the
 * exact key — 46 of the 162 typed keys contain ä or ö — through the ä ö row under every LEARN Finnish field. A slip that is
 * only the dots stays wrong (a and ä are different sounds), but the feedback names it. The exam has no such row.
 */
const KEY = "lääkärille";                         // b1-g-004 «Soitan huomenna ___ (lääkäri).»
const letters = (page: Page) => page.getByRole("group", { name: "Фінські літери: вставити в поле" });
const field = (page: Page) => page.getByLabel("Впиши пропущену форму фінською");

async function openDoctorTask(page: Page) {
  await page.goto("./");
  await openLearn(page);
  await expect(page.getByRole("heading", { name: "Твоя відповідь" })).toBeVisible();
  await page.locator("details.why > summary").click();
  await page.getByRole("button", { name: "Обрати інше завдання" }).click();
  await page.getByRole("button", { name: /\(lääkäri\)/ }).click();
  await expect(page.locator(".prompt[lang=fi]")).toContainText("(lääkäri)");
}
const focusedId = (page: Page) => page.evaluate(() => document.activeElement?.id ?? "");

test("E07-G04: the ä ö row types the exact key without a Finnish keyboard — at the cursor, the field keeps the focus, the draft keeps the letters, and the answer counts as the first try", async ({ page }) => {
  await openDoctorTask(page);
  await expect(letters(page)).toBeVisible();
  await expect(letters(page).getByRole("button")).toHaveText(["ä", "ö", "Ä", "Ö"]);
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(r.violations.filter(v => v.impact === "serious" || v.impact === "critical").map(v => v.id)).toEqual([]);
  for (const b of await letters(page).getByRole("button").all()) {                  // 44 px targets on a phone and a desktop
    const box = (await b.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44); expect(box.height).toBeGreaterThanOrEqual(44);
  }

  await field(page).click();
  await page.keyboard.type("l");
  await letters(page).getByRole("button", { name: "ä", exact: true }).click();
  await letters(page).getByRole("button", { name: "ä", exact: true }).click();
  await page.keyboard.type("krille");                                              // the caret stayed after the letters
  expect(await focusedId(page)).toBe("mission-input");                             // the phone keyboard would stay open
  await expect(field(page)).toHaveValue("lääkrille");
  await field(page).evaluate(el => (el as HTMLInputElement).setSelectionRange(4, 4));   // «lääk|rille»
  await letters(page).getByRole("button", { name: "ä", exact: true }).click();
  await expect(field(page)).toHaveValue(KEY);
  expect(await field(page).evaluate(el => (el as HTMLInputElement).selectionStart)).toBe(5);

  await expect(page.getByTestId("mission-save-state")).toHaveText(/Чернетку збережено на цьому пристрої/);
  await page.reload();                                                               // the letters went through the draft save
  await openLearn(page);
  await expect(field(page)).toHaveValue(KEY);
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByText("Правильно з першої спроби.")).toBeVisible();
});

test("E07-G04: keyboard only — Tab reaches the row, Enter puts the letter where the cursor was and returns to the text", async ({ page }) => {
  await openDoctorTask(page);
  await field(page).click();
  await page.keyboard.type("l");
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.activeElement?.textContent)).toBe("ä");
  await page.keyboard.press("Enter");
  expect(await focusedId(page)).toBe("mission-input");
  await page.keyboard.type("äkärille");
  await expect(field(page)).toHaveValue(KEY);
});

test("FEED: an answer wrong only in the dots stays wrong, the repair names the slip without the key, and the feedback names it beside the own try", async ({ page }) => {
  await openDoctorTask(page);
  await field(page).fill("laakarille");
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByRole("heading", { name: "Спробуй виправити сам(а)" })).toBeVisible();   // not forgiven
  await expect(page.getByTestId("dots-hint")).toContainText("різниця лише в крапках над літерами: a чи ä, o чи ö");
  await expect(page.getByTestId("dots-hint")).toContainText("Немає ä чи ö на клавіатурі — є кнопки під полем.");
  await expect(page.getByText(KEY)).toHaveCount(0);                                  // the hint never shows the key
  await expect(page.locator(".learning-cue")).toHaveCount(0);
  await field(page).fill("laakarille");
  await page.getByRole("button", { name: "Перевірити ще раз" }).click();
  await expect(page.getByText("Ось правильна форма. Повторимо завтра.")).toBeVisible();
  await expect(page.getByTestId("mission-own")).toContainText("Твоя перша спроба: laakarille · друга: laakarille");
  await expect(page.getByTestId("dots-note")).toHaveText(/Різниця лише в крапках над літерами \(a\/ä, o\/ö\)/);
});

test("a different slip keeps the grammar question; a learner with a Finnish keyboard can hide the row for the whole app, and the choice stays", async ({ page }) => {
  await openDoctorTask(page);
  await field(page).fill("lääkärin");
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByRole("heading", { name: "Спробуй виправити сам(а)" })).toBeVisible();
  await expect(page.getByTestId("dots-hint")).toHaveCount(0);
  await expect(letters(page)).toBeVisible();

  await openSettings(page);
  const choice = page.getByLabel("Кнопки ä ö під полями для фінської");          // the footer, beside theme and font
  await expect(choice).toBeChecked();
  await choice.uncheck();
  await expect(letters(page)).toBeHidden();
  await page.reload();
  await openLearn(page);
  await expect(page.getByRole("heading", { name: "Спробуй виправити сам(а)" })).toBeVisible();
  await expect(field(page)).toBeVisible();
  await expect(letters(page)).toBeHidden();
  await openSettings(page);
  await expect(page.getByLabel("Кнопки ä ö під полями для фінської")).not.toBeChecked();
  await page.getByLabel("Кнопки ä ö під полями для фінської").check();
  await expect(letters(page)).toBeVisible();
});

test("the exam's writing field has no letter row: the OPH 2027 editor is not verified, the exam has its own keyboard check", async ({ page }) => {
  await page.goto("./");
  await openExam(page);
  for (const s of ["Читання", "Аудіювання", "Говоріння"]) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
  await startRehearsal(page);
  await expect(page.getByText(/Tehtävä 1 \//)).toBeVisible();
  await expect(page.getByRole("textbox").first()).toBeVisible();
  await expect(page.locator(".fi-letters")).toHaveCount(0);
});
