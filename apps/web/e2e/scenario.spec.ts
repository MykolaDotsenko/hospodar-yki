import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";
import { throughSecondListen } from "./helpers.ts";

/** task-based: «Ціла справа» — one life situation per place, understand → say → write; done = own attempt, never a grade. */
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const scenario = (page: Page) => page.locator("section.scenario");
async function openServices(page: Page) {
  await page.goto("./");
  await page.getByTestId("place-services").click();
  await expect(page.getByRole("heading", { name: "Магазини та послуги", level: 1 })).toBeVisible();
}

test("whole task in a place: ordered steps, the first opens its lesson directly, an own attempt moves the task to the next step", async ({ page }) => {
  await openServices(page);
  await expect(scenario(page).locator("li")).toHaveCount(3);
  await expect(scenario(page).locator("li").nth(0)).toContainText("Зрозумій на слух · Kun verkkokaupan tilaus meni pieleen");
  await expect(scenario(page).locator("li").nth(1)).toContainText("Скажи · Kahvinkeittimen palauttaminen");
  await expect(scenario(page).locator("li").nth(2)).toContainText("Напиши · Toimituksesta puuttuu osa");
  await expect(scenario(page).locator("li[data-status=todo]")).toHaveCount(3);
  expect(await scenario(page).innerText()).not.toMatch(/\d\s*%|рівень|бал|B1/);
  expect(await serious(page)).toEqual([]);

  await scenario(page).getByRole("button", { name: "Почати справу" }).click();
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await page.locator("audio").evaluate(a => a.dispatchEvent(new Event("playing")));
  await page.getByRole("button", { name: "До питань" }).click();
  for (let i = 0; i < 4; i++) {
    await expect(page.getByText(`Питання ${i + 1} з 4`)).toBeVisible();
    await page.locator('input[name="lq"]').first().check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await throughSecondListen(page);
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/Самостійні відповіді записано окремо/)).toBeVisible();

  await openServices(page);
  await expect(scenario(page).locator("li").nth(0)).toHaveAttribute("data-status", "done");
  await expect(scenario(page).locator("li").nth(1)).toContainText("наступний крок");
  await scenario(page).getByRole("button", { name: "Продовжити: крок 2 з 3" }).click();
  await expect(page.locator(".eyebrow")).toContainText("Kahvinkeittimen palauttaminen");        // the dialogue of this situation
});

test("since every place has something to understand, say AND write, each offers its whole task — «Хто я» ends in its own writing task (a place missing one gets none: domain scenario test)", async ({ page }) => {
  await page.goto("./");
  await page.getByTestId("place-identity").click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(scenario(page)).toHaveCount(1);
  await expect(scenario(page)).toContainText("Ensimmäinen viesti uudelle ystävälle");
});

test("whole task run (task-based): a role and goal; a purpose before understanding; a changed condition carried above the task screen; the learner checks task success after the step", async ({ page }) => {
  await openServices(page);
  const role = page.getByTestId("scenario-role");
  await expect(role).toContainText("Твоя роль:");
  await expect(role).toContainText("Орієнтовно 20 хвилин, без таймера");
  await expect(page.getByTestId("scenario-condition")).toContainText("Слухай із метою");
  await expect(page.getByTestId("scenario-check-listening")).toHaveCount(0);                // criteria only after an own attempt
  await scenario(page).getByRole("button", { name: "Почати справу" }).click();
  await expect(page.getByTestId("scenario-banner")).toContainText("Ціла справа · Магазини та послуги.");
  await expect(page.getByTestId("scenario-banner")).toContainText("Слухай із метою");      // the purpose stays in view on the task screen
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await page.locator("audio").evaluate(a => a.dispatchEvent(new Event("playing")));
  await page.getByRole("button", { name: "До питань" }).click();
  for (let i = 0; i < 4; i++) {
    await expect(page.getByText(`Питання ${i + 1} з 4`)).toBeVisible();
    await page.locator('input[name="lq"]').first().check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await throughSecondListen(page);
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/Самостійні відповіді записано окремо/)).toBeVisible();
  await page.getByTestId("scenario-banner").getByRole("button", { name: "Назад до справи" }).click();

  const check = page.getByTestId("scenario-check-listening");
  await expect(check.getByRole("checkbox")).toHaveCount(3);
  await check.getByLabel("Я знаю, як повернути товар.").check();
  await check.getByRole("button", { name: "Зберегти самоперевірку" }).click();
  await expect(page.getByTestId("scenario-checked-listening")).toContainText("Твоя самоперевірка: 1 з 3");
  await expect(page.getByTestId("scenario-condition")).toContainText("Зміна:");              // the next step brings a changed condition
  expect(await serious(page)).toEqual([]);
  expect(await scenario(page).innerText()).not.toMatch(/\d\s*%|рівень|бал|B1/);

  await page.reload();
  await page.getByTestId("place-services").click();
  await expect(page.getByTestId("scenario-checked-listening")).toContainText("1 з 3");       // kept on this device
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.locator("main")).not.toContainText("самоперевірка");                    // never part of progress
  expect(await page.evaluate(() => localStorage.getItem("hospodar-yki:web:scenario-checks:v1"))).toContain("services:listening");
});


test("a completed scenario step can be revisited with its original purpose", async ({ page }) => {
  await openServices(page);
  await scenario(page).getByRole("button", { name: "Почати справу" }).click();
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await page.locator("audio").evaluate(a => a.dispatchEvent(new Event("playing")));
  await page.getByRole("button", { name: "До питань" }).click();
  for (let i = 0; i < 4; i++) {
    // The previous answer's IndexedDB checkpoint must finish before selecting the next radio.
    await expect(page.getByText(`Питання ${i + 1} з 4`)).toBeVisible();
    const choice = page.locator('input[name="lq"]').first();
    await expect(choice).toBeEnabled();
    await choice.check();
    await expect(choice).toBeChecked();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await throughSecondListen(page);
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/Самостійні відповіді записано окремо/)).toBeVisible();
  await page.getByTestId("scenario-banner").getByRole("button", { name: "Назад до справи" }).click();
  await expect(scenario(page).locator("li").nth(0)).toHaveAttribute("data-status", "done");
  await expect(scenario(page).locator("li").nth(1)).toContainText("наступний крок");
  await scenario(page).getByRole("button", { name: "Повторити крок: Зрозумій на слух · Kun verkkokaupan tilaus meni pieleen" }).click();
  await expect(page.getByTestId("scenario-banner")).toContainText("Слухай із метою");
  await page.getByTestId("scenario-banner").getByRole("button", { name: "Назад до справи" }).click();
  await expect(scenario(page).locator("li").nth(1)).toContainText("наступний крок");
  expect(await serious(page)).toEqual([]);
});

test("a step leads back to its whole task (task-based): save-and-exit returns to the place and the step resumes; when done the screen offers «Назад до справи», not the skill's list", async ({ page }) => {
  await openServices(page);
  await scenario(page).getByRole("button", { name: "Почати справу" }).click();
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await page.getByRole("button", { name: "Зберегти та вийти" }).click();
  await expect(page.getByRole("heading", { name: "Магазини та послуги", level: 1 })).toBeVisible();   // the place, not Home
  await scenario(page).getByRole("button", { name: "Почати справу" }).click();
  await expect(page.getByRole("heading", { name: "Слухай" })).toBeVisible();                         // the saved step goes on
  await page.locator("audio").evaluate(a => a.dispatchEvent(new Event("playing")));
  await page.getByRole("button", { name: "До питань" }).click();
  for (let i = 0; i < 4; i++) {
    await expect(page.getByText(`Питання ${i + 1} з 4`)).toBeVisible();
    const choice = page.locator('input[name="lq"]').first();
    await expect(choice).toBeEnabled();
    await choice.check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await throughSecondListen(page);
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  const done = page.locator(".feedback", { hasText: "Самостійні відповіді записано окремо" });
  await expect(done).toBeVisible();
  await expect(page.getByRole("button", { name: "До списку записів" })).toHaveCount(0);
  await done.getByRole("button", { name: "Назад до справи" }).click();
  await expect(page.getByRole("heading", { name: "Магазини та послуги", level: 1 })).toBeVisible();
  await expect(page.getByTestId("scenario-check-listening").getByRole("checkbox")).toHaveCount(3);    // the step's self-check waits here
  await expect(scenario(page).locator("li").nth(1)).toContainText("наступний крок");
  // Outside a whole task the same lesson still ends with its own list.
  await page.goto("./");
  await page.getByTestId("nav-listening").click();
  await expect(page.getByTestId("scenario-banner")).toHaveCount(0);
});
