import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, openList, openTile, goOn } from "./fixtures";
import { throughSecondListen } from "./helpers.ts";

/**
 * Words met in a text come back for review (methods glosses, spaced-retrieval, keyword-mnemonic-retrieval; research #27
 * COG-01/COG-08/PSY-04; registry «isolated-word-lists-only»): marked only after the meaning was shown, scheduled by the
 * text's final save, back the next day in its own sentence — the own meaning first, the gloss only after, then an own
 * new Finnish sentence. Nothing here is scored.
 */
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const DAY1 = new Date("2026-12-20T09:00:00+02:00"), DAY2 = new Date("2026-12-21T09:00:00+02:00");

test("words met in reading come back the next day: marked after the gloss (kept over a reload), scheduled by the final save; the card asks the meaning in its sentence first, the gloss only after", async ({ page }) => {
  await page.clock.install({ time: DAY1 });
  await page.goto("./");
  await openTile(page, "nav-reading"); await openList(page, "texts");
  await page.getByRole("button", { name: /^Kirjaston kielikahvila/ }).click();
  const box = page.getByTestId("gloss-box");
  await expect(page.getByTestId("mark-word")).toHaveCount(0);                                        // nothing to mark before a meaning is open
  await page.getByLabel("Vapaa-ajasta ja ystävistä").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "kokoontuu" }).click();
  const mark = box.getByRole("checkbox", { name: "Повторити це слово згодом" });
  await expect(mark).not.toBeChecked();
  await mark.check();
  await expect(mark).toBeChecked();
  await expect(page.getByTestId("word-marked")).toContainText("слово з'явиться в «Моєму словнику» і повернеться завтра");
  await page.getByRole("button", { name: "Ohjaaja" }).click();                                          // marked and unmarked again: not scheduled
  await expect(mark).not.toBeChecked();
  await mark.check();
  await mark.uncheck();
  await expect(mark).not.toBeChecked();
  expect(await serious(page)).toEqual([]);

  await page.getByRole("button", { name: "Зберегти та вийти" }).click();                               // a verified save of the unfinished text
  await expect(page.getByTestId("door-learn")).toBeVisible();
  await page.reload();                                                                                 // the mark is kept with it
  await openTile(page, "nav-reading"); await goOn(page);
  await expect(page.getByText("Незавершене читання відновлено з цього пристрою.")).toBeVisible();
  await page.getByRole("button", { name: "kokoontuu" }).click();
  await expect(box.getByRole("checkbox", { name: "Повторити це слово згодом" })).toBeChecked();
  await page.getByLabel("Väärin").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByLabel(/Mitä tehdään tapaamisen alussa/).fill("Lyhyt tutustumisharjoitus.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Те саме за змістом" }).click();
  await page.getByRole("button", { name: "Далі: написати" }).click();
  await page.getByLabel(/Твій текст фінською/).fill("Hei! Tulen kielikahvilaan ensi keskiviikkona.");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByTestId("words-scheduled")).toContainText("Позначене слово тепер у «Моєму словнику» і повернеться завтра");

  // The same day: listed as the learner's own word with its date, not yet due, never pushed.
  await page.goto("./");
  await openTile(page, "nav-practice");
  await expect(page.getByText(/Сьогодні на повторення/)).toHaveCount(0);
  await expect(page.getByTestId("my-words")).toContainText("позначено 1");
  await page.getByTestId("my-words").click();
  const row = page.getByRole("list", { name: "Мої слова" }).getByRole("button");
  await expect(row).toHaveCount(1);                                                                    // «Ohjaaja» was unmarked
  await expect(row).toContainText("kokoontuu");
  await expect(row).toContainText("наступне повторення 21.12.2026");

  // The next day: due on Home and in «Практика»; the card itself.
  await page.clock.setFixedTime(DAY2);
  await page.goto("./");
  await expect(page.getByText("Повтори слова зі свого словника: 1 слово.")).toBeVisible();
  await openTile(page, "nav-practice");
  await expect(page.getByRole("status").filter({ hasText: "Сьогодні на повторення" })).toContainText("1 — слова, які ти позначив(ла).");
  await page.getByRole("button", { name: "Повторити" }).click();
  await expect(page.locator("#pr-run [lang=fi]")).toHaveText("Kirjaston kielikahvila");
  await expect(page.locator(".word-asked")).toHaveText("kokoontuu");
  await expect(page.locator(".skill-lines")).toContainText("Ryhmä kokoontuu keskiviikkoisin kello 17–18.30.");
  await expect(page.getByText(/збирається|збиратися/)).toHaveCount(0);                                 // no meaning before the own answer
  const own = page.getByLabel(/Що означає «kokoontuu» у цьому реченні\? Напиши українською/);
  await expect(own).toHaveAttribute("lang", "uk");
  expect(await serious(page)).toEqual([]);
  await own.fill("група зустрічається");
  await page.getByRole("button", { name: "Відповісти" }).click();
  const reveal = page.locator(".skill-lines").last();                                                  // the sentence stays above for comparison
  await expect(page.locator(".skill-lines").first()).toContainText("Ryhmä kokoontuu keskiviikkoisin");
  await expect(reveal).toContainText("Значення в цьому реченні");
  await expect(reveal).toContainText("збирається, зустрічається");
  await expect(reveal.locator("dd[lang=fi]", { hasText: /^kokoontua$/ })).toHaveCount(1);
  await expect(page.locator("p", { hasText: "Твоя відповідь:" }).locator("[lang=uk]")).toHaveText("група зустрічається");
  await page.getByRole("button", { name: "Те саме за змістом" }).click();
  await page.getByRole("button", { name: "Далі" }).click();
  await expect(page.locator("form [lang=uk]").first()).toContainText("Склади власне речення фінською з «kokoontua»");
  await page.getByRole("textbox").fill("Meidän kuoro kokoontuu joka torstai.");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText("Наступне повторення — через 1 день.")).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Інших слів на повторення сьогодні немає." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Наступна картка" })).toHaveCount(0);               // nothing not yet due is pushed
  await page.getByRole("button", { name: "До списку карток" }).click();
  await expect(page.getByText(/Сьогодні на повторення/)).toHaveCount(0);
  await page.getByTestId("my-words").click();
  await expect(page.getByRole("list", { name: "Мої слова" }).getByRole("button")).toContainText("наступне повторення 22.12.2026");

  // Its next return asks the other way round (COG-09): the meaning is given, the word is written into the same sentence.
  await page.clock.setFixedTime(new Date("2026-12-22T09:00:00+02:00"));
  await page.goto("./");
  await openTile(page, "nav-practice");
  await page.getByRole("button", { name: "Повторити" }).click();
  await expect(page.locator(".skill-lines")).toContainText("збирається, зустрічається");
  await expect(page.locator(".skill-lines")).toContainText("Ryhmä _____ keskiviikkoisin kello 17–18.30.");
  await expect(page.locator("main")).not.toContainText(/kokoontu/);
  await expect(page.locator("#pr-first")).toHaveAttribute("lang", "fi");
  await expect(page.locator(".draft-note")).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
  await page.getByLabel(/Яке фінське слово пропущено/).fill("kokoontuu");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.locator(".skill-lines").last()).toContainText("Ryhmä kokoontuu keskiviikkoisin");
  await expect(page.getByText("Ти написав(ла) те саме слово в тій самій формі?")).toBeVisible();
});

test("a word met in a listening transcript: marked in the review after the own answers, kept over a reload, back the next day as a sentence from the recording", async ({ page }) => {
  await page.clock.install({ time: DAY1 });
  await page.goto("./");
  await openTile(page, "nav-listening"); await openList(page, "recordings");
  await page.getByRole("list", { name: "Аудіозаписи" }).getByRole("button", { name: /Kun verkkokaupan tilaus meni pieleen/ }).click();
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await page.locator("audio").evaluate(a => a.dispatchEvent(new Event("playing")));
  await page.getByRole("button", { name: "До питань" }).click();
  for (let i = 0; i < 4; i++) {
    await expect(page.getByText(`Питання ${i + 1} з 4`)).toBeVisible();
    await page.locator('input[name="lq"]').first().check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await throughSecondListen(page);
  await page.getByRole("button", { name: /Послухати ще раз із текстом/ }).click();
  await page.locator(".transcript .gloss-term").first().click();
  const box = page.getByTestId("gloss-box");
  await expect(box.getByRole("status")).toHaveText("kokotaulukon — таблицю розмірів");
  await box.getByRole("checkbox", { name: "Повторити це слово згодом" }).check();
  await expect(page.getByTestId("word-marked")).toBeVisible();
  await expect(page.getByText(/Переклади слів — чернетка/)).toHaveCount(0);                    // editor-checked glosses: no draft label

  await page.getByRole("button", { name: "Зберегти та вийти" }).click();
  await expect(page.getByTestId("door-learn")).toBeVisible();
  await page.reload();
  await openTile(page, "nav-listening"); await goOn(page);
  await page.locator(".transcript .gloss-term").first().click();
  await expect(page.getByTestId("gloss-box").getByRole("checkbox", { name: "Повторити це слово згодом" })).toBeChecked();
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/Самостійні відповіді записано окремо/)).toBeVisible();                // marking changed no answer
  await expect(page.getByTestId("words-scheduled")).toContainText("Позначене слово тепер у «Моєму словнику» і повернеться завтра");

  await page.clock.setFixedTime(DAY2);
  await page.goto("./");
  await openTile(page, "nav-practice");
  await page.getByRole("button", { name: "Повторити" }).click();
  await expect(page.locator(".skill-lines")).toContainText("Речення із запису, який ти слухав(ла)");
  await expect(page.locator(".word-asked")).toHaveText("kokotaulukon");
  await expect(page.getByText(/таблиц/)).toHaveCount(0);
});
