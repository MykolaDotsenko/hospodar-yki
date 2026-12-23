import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "./fixtures";

/** Майстерня слабких місць (error-bottleneck-deliberate, interleaving-grammar; PSY-06, COG-10, GL-03). */
const T0 = new Date("2026-11-03T09:00:00+02:00");
const DAY7 = new Date("2026-11-10T09:00:00+02:00");
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);

async function openWorkshop(page: Page) {
  await page.goto("./");
  await expect(page.locator(".today")).toBeVisible();
  await page.getByTestId("nav-workshop").click();
  await expect(page.getByRole("heading", { name: "Майстерня слабких місць", level: 1 })).toBeVisible();
}
/** One full grammar mission with a deliberately wrong first answer and a wrong repair; returns to the workshop. */
async function wrongMission(page: Page) {
  await expect(page.getByRole("heading", { name: "Твоя відповідь" })).toBeVisible();
  await expect(page.locator(".eyebrow")).toContainText("Майстерня слабких місць");
  await page.getByLabel("Впиши пропущену форму фінською").fill("väärin");
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByRole("heading", { name: "Спробуй виправити сам(а)" })).toBeVisible();
  await page.getByLabel("Впиши пропущену форму фінською").fill("väärin taas");
  await page.getByRole("button", { name: "Перевірити ще раз" }).click();
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await page.getByLabel(/Твоє власне речення/).fill("Menen kotiin.");
  await page.getByRole("button", { name: "Зберегти місію" }).click();
  await expect(page.getByText(/Збережено на цьому пристрої/)).toBeVisible();
  await expect(page.locator("main .btn:not(.secondary):visible")).toHaveCount(1);          // one primary action
  await page.getByRole("button", { name: "До майстерні слабких місць" }).click();
  await expect(page.getByRole("heading", { name: "Майстерня слабких місць", level: 1 })).toBeVisible();
}

test("workshop: two wrong FIRST answers make a family a weak spot; the set mixes NEW tasks of confusable forms without naming which form comes next; a delayed check comes after 7 days", async ({ page }) => {
  await page.clock.install({ time: T0 });
  await openWorkshop(page);
  await expect(page.getByText(/Ще немає твоїх відповідей у граматичних місіях/)).toBeVisible();
  await expect(page.locator(".workshop-family")).toHaveCount(5);
  await expect(page.locator(".workshop-family[data-bottleneck=yes]")).toHaveCount(0);
  expect(await serious(page)).toEqual([]);

  const location = page.locator(".workshop-family[data-family=location]");
  await expect(location).toContainText("У наборі: 5 нових завдань упереміш (5 форм цієї родини) — яку де вжити, вирішуєш сам(а).");
  await expect(location).not.toContainText(" → ");                                         // the order of forms would name each next answer
  await expect(page.locator(".workshop-family[data-family=rektio]")).toContainText("У наборі: 5 нових завдань упереміш (2 форми цієї родини)");   // nouns agree with numbers
  await page.getByTestId("workshop-location").click();
  await wrongMission(page);
  await expect(location).toHaveAttribute("data-bottleneck", "no");                           // one wrong answer is not a pattern
  await expect(location).toContainText("Твоїх перших відповідей тут: 1, з них неправильних: 1.");
  await page.getByTestId("workshop-location").click();
  await wrongMission(page);

  await expect(location).toHaveAttribute("data-bottleneck", "yes");
  await expect(location.locator(".workshop-flag")).toContainText("Твоє слабке місце — перша відповідь неправильна у 2 різних завданнях");
  await expect(page.locator(".workshop-family").first()).toHaveAttribute("data-family", "location");   // weak spots first
  await expect(location).toContainText("Перевірка на новому завданні — з 10.11.2026");
  await expect(location).not.toContainText(" → ");                                         // seen tasks never come back in the set (domain test); no form order
  expect(await page.locator("main").innerText()).not.toMatch(/рівень \d|\d\s*%|опанован|mastered/i);   // no level, percentage or mastery claim
  expect(await serious(page)).toEqual([]);
  await page.goto("./");
  await expect(page.getByTestId("nav-workshop")).toContainText("слабких місць: 1");

  // Seven days later the next new task is a delayed check; its first answer is reported as delayed evidence.
  await page.clock.setFixedTime(DAY7);
  await openWorkshop(page);
  await expect(location.getByRole("status")).toContainText("Сьогодні — відкладена перевірка");
  await page.getByRole("button", { name: "Пройти перевірку на новому завданні" }).click();
  await wrongMission(page);
  await expect(location.getByRole("list", { name: "Відкладені перевірки" })).toContainText("Через 7 днів на новому завданні");
  await expect(location.getByRole("list", { name: "Відкладені перевірки" })).toContainText("ще не так");
});

test("at a weak spot the ending is understood first: the family offers its «what an ending decides» set, which comes back to the workshop; never beside a delayed check", async ({ page }) => {
  const { sets } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/grammar/structured-input-v1.json", import.meta.url), "utf8")) as
    { sets: { id: string; items: { question_uk: string; correct_index: number }[]; form: { answer_fi: string } }[] };
  const set = sets.find(s => s.id === "si-paikka")!;
  await page.clock.install({ time: T0 });
  await openWorkshop(page);
  const location = page.locator(".workshop-family[data-family=location]"), first = page.getByTestId("workshop-meaning-location");
  await expect(page.locator("[data-testid^=workshop-meaning-]")).toHaveCount(0);              // only where first answers were wrong
  for (let n = 0; n < 2; n++) { await page.getByTestId("workshop-location").click(); await wrongMission(page); }
  await expect(location).toHaveAttribute("data-bottleneck", "yes");
  await expect(first).toContainText("Спершу зрозумій: Turkuun чи Turusta?");
  expect(await serious(page)).toEqual([]);

  await first.click();
  await expect(page.getByRole("heading", { name: "Речення 1 з 5" })).toBeFocused();
  for (const [n, i] of set.items.entries()) {
    await page.getByRole("group", { name: i.question_uk }).getByRole("button").nth(i.correct_index).click();
    await page.getByRole("button", { name: n < set.items.length - 1 ? "Далі: нове речення" : "Далі: написати форму" }).click();
  }
  await page.getByLabel(/Впиши форму слова/).fill(set.form.answer_fi);
  await page.getByRole("button", { name: "Перевірити" }).click();
  await page.getByRole("button", { name: "Далі: твій текст" }).click();
  await page.getByLabel(/Твій текст фінською/).fill("Huomenna matkustan kotiin.");
  await page.getByRole("button", { name: "Завершити" }).click();
  await page.getByRole("button", { name: "До майстерні слабких місць" }).click();

  await expect(page.getByRole("heading", { name: "Майстерня слабких місць", level: 1 })).toBeVisible();
  await expect(location).toContainText("Твоїх перших відповідей тут: 2, з них неправильних: 2.");   // understanding is not a practice answer of this family
  await expect(first).toContainText("Спершу зрозумій:");     // the next set of the family
  await expect(first).not.toContainText("Turkuun чи Turusta?");
  await page.clock.setFixedTime(DAY7);
  await openWorkshop(page);
  await expect(location.getByRole("status")).toContainText("Сьогодні — відкладена перевірка");
  await expect(first).toHaveCount(0);                                                               // a check has no hint beside it
});

test("at a weak spot of verb forms the set about the stem of that very verb type stands beside the practice, runs there and returns; a family missed for its place forms gets the set about places, never one about the stem", async ({ page }) => {
  const { sets } = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/grammar/stem-forms-v1.json", import.meta.url), "utf8")) as { sets: { id: string; title_uk: string; words: { answer_fi: string }[] }[] };
  await page.clock.install({ time: T0 });
  await openWorkshop(page);
  await expect(page.locator("[data-testid^=workshop-stem-]")).toHaveCount(0);
  for (let n = 0; n < 2; n++) { await page.getByTestId("workshop-location").click(); await wrongMission(page); }
  await expect(page.locator(".workshop-family[data-family=location]")).toHaveAttribute("data-bottleneck", "yes");
  await expect(page.locator("[data-testid^=workshop-stem-]")).toHaveCount(1);
  await expect(page.getByTestId("workshop-stem-location")).toContainText("Форма місця:");      // a wrong case is not a wrong stem (M3-02)
  await expect(page.getByTestId("workshop-stem-location")).toContainText("Питання дієслова, тип місця, потім форма: шість речень");
  const other = page.locator(".workshop-family[data-family=verbs]"), stem = page.getByTestId("workshop-stem-verbs");
  for (let n = 0; n < 2; n++) { await page.getByTestId("workshop-verbs").click(); await wrongMission(page); }
  await expect(other).toHaveAttribute("data-bottleneck", "yes");
  await expect(stem).toContainText("Основа слова:");
  const title = (await stem.locator("span").first().innerText()).replace("Основа слова: ", ""), set = sets.find(s => s.title_uk === title)!;
  expect(["st-lukea", "st-tavata"]).toContain(set.id);
  expect(await serious(page)).toEqual([]);

  await stem.click();
  await expect(page.getByRole("heading", { name: "Слово 1 з 6" })).toBeFocused();
  for (const [n, w] of set.words.entries()) {
    await page.getByLabel(/Впиши форму слова/).fill(w.answer_fi);
    await page.getByRole("button", { name: "Перевірити" }).click();
    await page.getByRole("button", { name: n < 5 ? `Далі: слово ${n + 2} з 6` : "Далі: твій текст" }).click();
  }
  await page.getByLabel(/Твій текст фінською/).fill("Luen kirjaa.");
  await page.getByRole("button", { name: "Завершити" }).click();
  await page.getByRole("button", { name: "До майстерні слабких місць" }).click();
  await expect(page.getByRole("heading", { name: "Майстерня слабких місць", level: 1 })).toBeVisible();
  await expect(stem).not.toContainText(title);                                                  // the next set of the missed forms, not the same one
});

test("at a weak spot of verb government the set about the case after verbs stands beside the practice, named for what it is (M3-02, M3-06)", async ({ page }) => {
  await page.clock.install({ time: T0 });
  await openWorkshop(page);
  for (let n = 0; n < 2; n++) { await page.getByTestId("workshop-rektio").click(); await wrongMission(page); }
  await expect(page.locator(".workshop-family[data-family=rektio]")).toHaveAttribute("data-bottleneck", "yes");
  const set = page.getByTestId("workshop-stem-rektio");
  await expect(set).toContainText("Дієслово й відмінок:");
  await expect(set).toContainText("Якого відмінка вимагає дієслово: шість дієслів у реченнях");
  await set.click();
  await expect(page.getByRole("heading", { name: "Слово 1 з 6" })).toBeFocused();
  await expect(page.getByText(/Кожне дієслово ставить своє запитання/)).toBeVisible();
});

test("workshop never appears in the exam, and a normal mission keeps its own LEARN label", async ({ page }) => {
  await page.goto("./");
  await expect(page.locator(".today")).toBeVisible();
  await page.getByRole("button", { name: /Симуляція YKI/ }).click();
  await expect(page.locator(".workshop, [data-testid=nav-workshop]")).toHaveCount(0);
  await page.locator(".brand").click();
  await expect(page.locator(".today")).toBeVisible();
  await page.getByRole("button", { name: /Навчання/ }).click();
  await expect(page.locator(".eyebrow")).toContainText("Навчання · граматика в контексті");
});
