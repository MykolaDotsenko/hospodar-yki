import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";

/**
 * Photo as a YKI situation (methods information-gap-decisions, task-based, yki-constructive-alignment): the photo holds
 * the fact the task needs. First answer to the photo question frozen (kept over a reload) → where on the photo it is →
 * own message beside the photo → own check against the task's three points → model → the situation changes and the
 * reply is written without photo or model → saved, the row says done.
 */
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);

test("photo as a YKI situation: the fact from the photo first (frozen over a reload), own message, self-check, model, then a changed situation without the photo", async ({ page }) => {
  await page.goto("./");
  await page.getByTestId("nav-pictures").click();
  const list = page.getByRole("list", { name: "Фото → ситуація YKI" });
  await expect(list.getByRole("listitem")).toHaveCount(7);
  await list.getByRole("button", { name: /Екопункт у паркінгу/ }).click();

  await expect(page.getByRole("heading", { name: "Що видно на фото?" })).toBeFocused();
  await expect(page.getByRole("img", { name: /Pysäköintihallin seinällä/ })).toBeVisible();
  // the signs as text for a screen reader (the image's description), closed by default for everyone else
  await expect(page.getByRole("img", { name: /Pysäköintihallin seinällä/ })).toHaveAccessibleDescription(/«Vaatteet \(UFF\)»/);
  const signs = page.getByTestId("situation-photo-text");
  await expect(signs.getByText(/«Paristot»/)).toBeHidden();
  await signs.getByText("Написи на фото — текстом").click();
  await expect(signs.getByText(/«Paristot»/)).toBeVisible();
  await expect(page.getByTestId("situation-evidence")).toHaveCount(0);                            // nothing before the own answer
  await expect(page.getByText(/Pysäköintihallissa on ekopiste/)).toHaveCount(0);                    // no model
  await expect(page.locator('[data-trust-note]:not([data-trust-note="checked"])')).toHaveCount(0);     // proofread: no draft note
  await expect(page.getByText("Навчальна ситуація: фото справжнє, люди й відповіді вигадані.", { exact: false })).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Kartonki" }).click();

  const evidence = page.getByTestId("situation-evidence");
  await expect(evidence).toContainText("Kartonki — на фото інше");
  await expect(evidence).toContainText("Правильно: Vaatteet");
  await expect(evidence).toContainText("Luukkujen yläpuolella lukee");
  await expect(page.getByRole("button", { name: "Vaatteet" })).toHaveCount(0);                     // the first answer is frozen
  await page.getByRole("button", { name: "Далі: повідомлення" }).click();

  await page.reload();
  await page.getByTestId("nav-pictures").click();
  const row = page.getByRole("list", { name: "Фото → ситуація YKI" }).getByRole("listitem").first();
  await expect(row).toContainText("незавершене — продовжиться з того самого кроку");
  await row.getByRole("button").click();
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Твоє повідомлення" })).toBeFocused();
  await expect(page.getByRole("button", { name: "Vaatteet" })).toHaveCount(0);
  await expect(page.getByRole("img", { name: /Pysäköintihallin seinällä/ })).toBeVisible();       // the photo stays in view while writing
  await expect(page.getByTestId("situation-model")).toHaveCount(0);

  await page.getByLabel(/Твоє повідомлення фінською/).fill("Hei");
  await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
  await expect(page.getByRole("alert")).toContainText("хоча б одне повне речення");
  await page.getByLabel(/Твоє повідомлення фінською/).fill("Hei! Ekopiste on pysäköintihallissa. Sinne voi viedä paperia ja lasia.");
  await page.getByRole("button", { name: "Готово — перевірити себе" }).click();

  await expect(page.getByRole("heading", { name: "Що є у твоєму тексті?" })).toBeFocused();
  await expect(page.getByTestId("situation-own")).toHaveText("Hei! Ekopiste on pysäköintihallissa. Sinne voi viedä paperia ja lasia.");
  await expect(page.getByTestId("situation-model")).toHaveCount(0);                                 // still no model
  await page.getByRole("checkbox", { name: "Де екопункт" }).check();
  await page.getByRole("checkbox", { name: "Що туди можна віднести" }).check();
  await page.getByRole("button", { name: "Показати зразок" }).click();

  await expect(page.getByTestId("situation-model")).toContainText("Pysäköintihallissa on ekopiste.");
  await expect(page.getByTestId("situation-covered")).toHaveText("За твоєю самоперевіркою: 2 з 3 пунктів. Чого бракує: чого туди віднести не можна.");
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Далі: ситуація змінюється" }).click();

  await expect(page.getByRole("heading", { name: "Ситуація змінилася" })).toBeFocused();
  await expect(page.getByRole("img", { name: /Pysäköintihallin seinällä/ })).toHaveCount(0);      // no photo
  await expect(page.getByTestId("situation-model")).toHaveCount(0);                                 // no model
  await expect(page.getByText(/vanha lamppu ja rikkinäinen puhelin/)).toBeVisible();
  await page.getByLabel(/без фото й зразка/).fill("En tiedä. Voit kysyä kaupasta.");
  await page.getByRole("button", { name: "Завершити" }).click();

  const done = page.getByTestId("situation-done");
  await expect(done).toContainText("Збережено на цьому пристрої. Факт із фото: з першої спроби — ще ні.");
  await expect(done).toContainText("за твоєю самоперевіркою 2 з 3 пунктів");
  await expect(done).toContainText("без автоматичної оцінки");
  await expect(done).not.toContainText(/рівень B1|бал|оцінка рівня:/);
  await done.getByRole("button", { name: "До списку" }).click();
  await expect(page.getByRole("list", { name: "Фото → ситуація YKI" }).getByRole("button", { name: /Екопункт у паркінгу/ }))
    .toContainText("уже пройдено · можна ще раз");
});
