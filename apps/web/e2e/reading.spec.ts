import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";

const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);

test("IV-REQ-05 reading: answer first; keys + exact evidence span with label only after; EXAM texts excluded; saved honestly; the open-answer self-check asks its question on screen", async ({ page }) => {
  await page.goto("./");
  await page.getByTestId("nav-reading").click();
  await expect(page.getByRole("button", { name: /Kirjaston kielikahvila/ })).toBeVisible();
  // EXAM-11: texts used by the mini YKI rehearsals are not offered in LEARN
  await expect(page.getByRole("button", { name: /Taloyhtiön|Asukas|ctx-reading-02/ })).toHaveCount(0);
  expect(await page.locator(".choices .choice").count()).toBe(7);
  await page.getByRole("button", { name: /Kirjaston kielikahvila/ }).click();
  await expect(page.locator("mark.evidence-span")).toHaveCount(0);
  await expect(page.getByText("Lyhyt tutustumisharjoitus.", { exact: true })).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByRole("alert")).toContainText("Спершу дай відповідь");
  await page.getByLabel("Ei tarvitse").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByRole("button", { name: "Відкинути чернетку" })).toBeVisible();   // no key seen yet: may discard
  await page.getByLabel("Oikein").check();                                  // wrong on purpose (statement is false)
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByLabel(/Mitä tehdään tapaamisen alussa/).fill("He tutustuvat toisiinsa.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByRole("heading", { name: "Що вийшло і де це в тексті" })).toBeVisible();
  await expect(page.locator("mark.evidence-span")).toHaveCount(3);
  await expect(page.locator("mark.evidence-span").first()).toContainText("← питання");
  await expect(page.locator("mark.evidence-span", { hasText: "eikä osallistuminen maksa mitään" })).toContainText("← питання 1");
  await expect(page.getByText("Правильно з першої спроби")).toHaveCount(1);
  await expect(page.getByText("Ще не так")).toHaveCount(1);
  // the own wrong choice is named beside the key, never a bare key after «Ще не так»
  await expect(page.locator("ol.skill-lines > li").nth(1)).toContainText("Ще не так · твоя відповідь: Oikein · ключ: Väärin");
  await expect(page.locator("ol.skill-lines > li").nth(0)).toContainText("Правильно з першої спроби · Ei tarvitse");
  await expect(page.locator("ol.skill-lines > li").nth(0)).not.toContainText("твоя відповідь");
  // the keys are on screen: no discard that would let the same text be first-answered again with them known (MOT-07)
  await expect(page.getByRole("button", { name: "Відкинути чернетку" })).toHaveCount(0);
  await expect(page.getByTestId("no-discard")).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Далі: написати" }).click();
  await expect(page.getByRole("alert")).toContainText("порівняй свої відкриті відповіді");
  const judge = page.getByRole("group", { name: /Твоя відповідь означає те саме, що й приклад\? \(оцінюєш ти — це не бал\)/ });
  await expect(judge).toBeVisible();                                                               // a visible question, not three bare buttons
  await expect(judge.getByRole("button")).toHaveText(["Те саме за змістом", "Частково", "Інше"]);
  await judge.getByRole("button", { name: "Частково" }).click();
  await expect(judge.getByRole("button", { name: "Частково" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Далі: написати" }).click();
  await expect(page.getByRole("heading", { name: "Нове завдання — без тексту" })).toBeVisible();
  await expect(page.locator(".reading-text")).toHaveCount(0);
  await page.getByLabel(/Твій текст фінською/).fill("Hei! Haluaisin tulla kielikahvilaan keskiviikkona, koska haluan puhua enemmän.");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Збережено на цьому пристрої/)).toBeVisible();
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.locator(".skill-lines li").filter({ has: page.locator("strong", { hasText: /^Читання$/ }) })).toContainText("1 з 2 перевірених відповідей правильні; 1 без оцінки");
});

test("a text read again is practice: the note says so before the questions, a match reads «Збігається з ключем» with a repeat note, and the checked-answer counts stay first exposures (LE-01)", async ({ page }) => {
  const readOnce = async () => {
    await page.getByLabel("Ei tarvitse").check();
    await page.getByRole("button", { name: "Відповісти" }).click();
    await page.getByLabel("Väärin").check();
    await page.getByRole("button", { name: "Відповісти" }).click();
    await page.getByLabel(/Mitä tehdään tapaamisen alussa/).fill("Lyhyt tutustumisharjoitus.");
    await page.getByRole("button", { name: "Відповісти" }).click();
    await expect(page.getByRole("heading", { name: "Що вийшло і де це в тексті" })).toBeVisible();
  };
  const finish = async () => {
    await page.getByRole("button", { name: "Те саме за змістом" }).click();
    await page.getByRole("button", { name: "Далі: написати" }).click();
    await page.getByLabel(/Твій текст фінською/).fill("Hei! Tulen kielikahvilaan ensi viikolla.");
    await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  };
  const readingLine = async () => {
    await page.goto("./");
    await page.getByRole("button", { name: "Мій прогрес" }).click();
    return page.locator(".skill-lines li").filter({ has: page.locator("strong", { hasText: /^Читання$/ }) });
  };
  await page.goto("./");
  await page.getByTestId("nav-reading").click();
  await page.getByRole("button", { name: /^Kirjaston kielikahvila/ }).click();
  await expect(page.getByTestId("rd-repeat")).toHaveCount(0);                                         // the first reading is a first attempt
  await readOnce();
  await expect(page.getByText("Правильно з першої спроби")).toHaveCount(2);
  await finish();
  await expect(page.getByText(/відповіді з вибором — з першої спроби/)).toBeVisible();
  await expect(await readingLine()).toContainText("2 з 2 перевірених відповідей правильні; 1 без оцінки");

  await page.goto("./");
  await page.getByTestId("nav-reading").click();
  await page.getByRole("button", { name: /^Kirjaston kielikahvila/ }).click();
  await expect(page.getByTestId("rd-repeat")).toContainText("цього разу відповіді — повторення, без балу");
  await readOnce();
  await expect(page.getByText("Правильно з першої спроби")).toHaveCount(0);                        // never a second «first attempt»
  await expect(page.locator("ol.skill-lines > li").nth(0)).toContainText("Збігається з ключем · Ei tarvitse");
  await expect(page.getByTestId("repeat-1")).toHaveText("Повторення: на це питання ти вже відповідав(ла) — без балу.");
  await finish();
  await expect(page.getByText(/відповіді з вибором — повторення, без балу/)).toBeVisible();
  await expect(await readingLine()).toContainText("2 з 2 перевірених відповідей правильні; 4 без оцінки");   // not «4 з 4»
});

test("mediation after reading: explain the notice in Ukrainian to a friend without Finnish; no model, own self-check, ungraded", async ({ page }) => {
  await page.goto("./");
  await page.getByTestId("nav-reading").click();
  await page.getByRole("button", { name: /Kirjaston kielikahvila/ }).click();
  await page.getByLabel("Ei tarvitse").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByLabel("Väärin").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByLabel(/Mitä tehdään tapaamisen alussa/).fill("He tutustuvat toisiinsa.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Частково" }).click();
  await page.getByRole("button", { name: "Далі: написати" }).click();
  await expect(page.getByRole("button", { name: /Українською — другові/ })).toHaveCount(0);        // only after the own reading work is saved
  await page.getByLabel(/Твій текст фінською/).fill("Hei! Haluaisin tulla kielikahvilaan keskiviikkona.");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();

  await page.getByRole("button", { name: /Українською — другові/ }).click();
  await expect(page.getByLabel("Твоє пояснення українською")).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Зберегти пояснення" }).click();
  await expect(page.getByRole("alert")).toContainText("Спершу напиши");
  await page.getByLabel("Твоє пояснення українською").fill("У бібліотеці з наступного місяця мовне кафе по середах о 17, безкоштовно й без запису.");
  await page.getByLabel("Коли й де?").check();
  await page.getByLabel("Що людині треба зробити?").check();
  await page.getByRole("button", { name: "Зберегти пояснення" }).click();
  await expect(page.getByTestId("mediation-done")).toContainText("без оцінки");
  expect(await page.locator("main").innerText()).not.toMatch(/\d\s*%|рівень|бал:/);
});

test("on a phone the next question takes the focus in place: no jump back above the whole text after each answer; the screen still opens at its heading", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await page.getByTestId("nav-reading").click();
  await page.locator("main ul button.choice").first().click();
  await expect(page.getByRole("heading", { name: "Прочитай і відповідай" })).toBeFocused();
  await page.locator('main input[type="radio"]').first().check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  const next = page.locator(".question-focus", { hasText: "Питання 2 з" });
  await expect(next).toBeFocused();
  const top = await next.evaluate(e => e.getBoundingClientRect().top);
  expect(top).toBeGreaterThanOrEqual(0);
  expect(top).toBeLessThan(844);                                                         // the question is on screen
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(200);                        // not sent back to the top
});

test("word gloss on demand (glosses, IV2-01): one meaning at a time, dictionary form on request; answers after it are saved as supported, kept over a reload; no gloss in the new task", async ({ page }) => {
  await page.goto("./");
  await page.getByTestId("nav-reading").click();
  await page.getByRole("button", { name: /^Kirjaston kielikahvila/ }).click();
  const box = page.getByTestId("gloss-box");
  await expect(box).toContainText("пунктирним підкресленням");
  await expect(page.getByTestId("gloss-rule")).toContainText("якщо відкриєш його");
  await expect(page.locator(".reading-text .gloss-term")).toHaveCount(6);
  await page.getByLabel("Ei tarvitse").check();                                                   // question 1 answered independently
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "kokoontuu" }).click();
  await expect(box.getByRole("status")).toHaveText("kokoontuu — збирається, зустрічається");
  await expect(page.getByRole("button", { name: "kokoontuu" })).toHaveAttribute("aria-expanded", "true");
  await box.getByRole("button", { name: "Словникова форма" }).click();
  await expect(box).toContainText("Словникова форма: kokoontua — збиратися (про групу)");
  await page.getByRole("button", { name: "Ohjaaja" }).click();                                    // one at a time
  await expect(box.getByRole("status")).toHaveText("Ohjaaja — ведучий, інструктор групи");
  await expect(page.getByRole("button", { name: "kokoontuu" })).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByTestId("gloss-rule")).toContainText("відповіді з питання 2 збережуться як «з підтримкою»");
  expect(await serious(page)).toEqual([]);

  await page.reload();                                                                             // the support record survives
  await page.getByTestId("nav-reading").click();
  await expect(page.getByText("Незавершене читання відновлено з цього пристрою.")).toBeVisible();
  await expect(page.getByTestId("gloss-rule")).toContainText("відповіді з питання 2");
  await page.getByLabel("Väärin").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByLabel(/Mitä tehdään tapaamisen alussa/).fill("Lyhyt tutustumisharjoitus.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByText("Правильно з першої спроби")).toHaveCount(1);                       // question 1 only
  await expect(page.getByTestId("supported-2")).toHaveText("Після перекладу слова — з підтримкою, без балу.");
  await expect(page.getByText("Збігається з ключем")).toHaveCount(1);
  await page.getByRole("button", { name: "Те саме за змістом" }).click();
  await page.getByRole("button", { name: "Далі: написати" }).click();
  await expect(page.locator(".gloss-term")).toHaveCount(0);                                       // the new task has no text and no gloss
  await expect(page.getByTestId("gloss-box")).toHaveCount(0);
  await page.getByLabel(/Твій текст фінською/).fill("Hei! Tulen kielikahvilaan ensi keskiviikkona.");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/після перекладу слова — з підтримкою, без балу/)).toBeVisible();
});

test("wide screen (IV2-10): the text on the left and the question on the right are both in view; a phone keeps one column without sideways scroll", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("./");
  await page.getByTestId("nav-reading").click();
  await page.getByRole("button", { name: /^Kirjaston kielikahvila/ }).click();
  const text = page.locator(".reading-text"), question = page.getByRole("group", { name: /Питання 1 з 3/ });
  const [t, q] = [(await text.boundingBox())!, (await question.boundingBox())!];
  expect(q.x).toBeGreaterThan(t.x + t.width);                                                  // side by side
  expect(q.y).toBeLessThan(800);                                                                // the question is on the first screen
  expect(t.width).toBeLessThanOrEqual(700);                                                    // a readable measure, not the whole width
  await page.getByLabel("Ei tarvitse").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByRole("group", { name: /Питання 2 з 3/ })).toBeInViewport();

  await page.setViewportSize({ width: 390, height: 844 });
  const [t2, q2] = [(await text.boundingBox())!, (await page.getByRole("group", { name: /Питання 2 з 3/ }).boundingBox())!];
  expect(q2.y).toBeGreaterThan(t2.y + t2.height - 1);                                          // one column: the question under the text
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
