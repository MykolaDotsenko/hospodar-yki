import { openPictures } from "./helpers.ts";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";

/**
 * Words of this photo (methods multimedia-dual-code, glosses, spaced-retrieval): after the own description, things
 * really visible on the photo — each in a sentence about it, with its meaning and dictionary form, the photo still in
 * view. A marked word is kept with the mission's draft, scheduled by its final save and comes back the next day in
 * «Практика» without the photo and without the meaning: the own meaning first, then the key, then an own sentence.
 */
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const DAY1 = new Date("2026-12-20T09:00:00+02:00"), DAY2 = new Date("2026-12-21T09:00:00+02:00");

test("words of this photo: only after the own description, beside the photo; a marked word (kept over a reload) comes back the next day without photo or meaning", async ({ page }) => {
  await page.clock.install({ time: DAY1 });
  await page.goto("./");
  await openPictures(page);
  await page.getByRole("button", { name: /Ринкова площа Турку/ }).click();
  await expect(page.getByTestId("photo-words")).toHaveCount(0);                                    // nothing before the own answer
  await expect(page.getByText("автобусна зупинка")).toHaveCount(0);
  await page.getByLabel(/Твоя відповідь фінською \(без підказок\)/).fill("Tässä on tori.");
  await page.getByRole("button", { name: "Готово" }).click();

  const words = page.getByTestId("photo-words");
  await expect(words.getByRole("heading", { name: "Слова з цього фото" })).toBeVisible();
  await expect(page.getByRole("img", { name: /Turun kauppatori/ })).toBeVisible();                 // the photo stays in view
  const rows = words.getByRole("list", { name: "Слова з цього фото" }).getByRole("listitem");
  await expect(rows).toHaveCount(5);
  const stop = rows.filter({ hasText: "Torin reunalla on bussipysäkki." });
  await expect(stop.locator("mark.photo-word")).toHaveText("bussipysäkki");                        // the word in its sentence
  await expect(stop).toContainText("bussipysäkki — автобусна зупинка");
  await expect(stop.locator('[lang="fi"]').first()).toHaveText("Torin reunalla on bussipysäkki.");
  await expect(stop).not.toContainText("Словникова форма");                                     // the same form and meaning: not repeated
  await expect(rows.filter({ hasText: "Katoksen vieressä on polkupyöriä." })).toContainText("Словникова форма: polkupyörä — велосипед");
  await expect(words.locator("[data-trust-note]")).toHaveCount(0);                                 // proofread: no draft note
  expect(await serious(page)).toEqual([]);

  const mark = stop.getByRole("checkbox", { name: "Повторити згодом" });
  await mark.check();
  await expect(page.getByTestId("photo-words-marked")).toHaveText("Позначено 1 слово — збережеться разом із місією.");
  const pole = rows.filter({ hasText: "Pysäkillä on katos." }).getByRole("checkbox", { name: "Повторити згодом" });
  await pole.check();
  await pole.uncheck();                                                                            // unmarked again: not scheduled
  await expect(page.getByText("Чернетка збережена на цьому пристрої.")).toBeVisible();

  await page.getByRole("button", { name: "Зберегти та вийти" }).click();
  await expect(page.getByTestId("nav-pictures")).toBeVisible();
  await page.reload();
  await page.getByTestId("nav-pictures").click();
  await expect(page.getByText("Незавершену фото-місію відновлено з цього пристрою.")).toBeVisible();
  await expect(page.getByTestId("photo-words").getByRole("listitem").filter({ hasText: "Torin reunalla" })
    .getByRole("checkbox", { name: "Повторити згодом" })).toBeChecked();
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await expect(page.getByTestId("photo-words")).toHaveCount(0);                                    // gone with the photo
  await page.getByLabel(/без фото й підказок/).fill("Bussipysäkki on torin vieressä.");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByTestId("words-scheduled")).toContainText("Позначене слово тепер у «Моєму словнику» і повернеться завтра");

  await page.goto("./");
  await page.getByTestId("nav-practice").click();
  await page.getByTestId("my-words").click();
  const mine = page.getByRole("list", { name: "Мої слова" }).getByRole("button");
  await expect(mine).toHaveCount(1);
  await expect(mine).toContainText("bussipysäkki");
  await expect(mine).toContainText("Turun kauppatori");

  await page.clock.setFixedTime(DAY2);
  await page.goto("./");
  await expect(page.getByText("Повтори слова зі свого словника: 1 слово.")).toBeVisible();
  await page.getByTestId("nav-practice").click();
  await page.getByRole("button", { name: "Повторити" }).click();
  await expect(page.locator(".skill-lines")).toContainText("Речення про фото, яке ти описував(ла)");
  await expect(page.locator(".skill-lines")).toContainText("Torin reunalla on bussipysäkki.");
  await expect(page.locator(".word-asked")).toHaveText("bussipysäkki");
  await expect(page.getByText(/автобусн/)).toHaveCount(0);                                         // no meaning before the own answer
  await expect(page.getByRole("img", { name: /Turun kauppatori/ })).toHaveCount(0);                // and no photo
  await page.getByLabel(/Що означає «bussipysäkki» у цьому реченні\?/).fill("автобусна зупинка");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.locator(".skill-lines").last()).toContainText("автобусна зупинка");
  expect(await serious(page)).toEqual([]);
});
