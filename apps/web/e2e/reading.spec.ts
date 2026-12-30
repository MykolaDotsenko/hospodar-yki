import AxeBuilder from "@axe-core/playwright";
import { openProgressDetails, expect, test, type Page, openList, openTile, goOn } from "./fixtures";

const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);

test("IV-REQ-05 reading: answer first; keys + exact evidence span with label only after; EXAM texts excluded; saved honestly; the open-answer self-check asks its question on screen", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-reading"); await openList(page, "texts");
  await expect(page.getByRole("button", { name: /Kirjaston kielikahvila/ })).toBeVisible();
  // EXAM-11: texts used by the mini YKI rehearsals are not offered in LEARN
  await expect(page.getByRole("button", { name: /Taloyhtiön|Asukas|ctx-reading-02/ })).toHaveCount(0);
  await expect(page.locator('[data-opens^="text:"]')).toHaveCount(7);                                   // the rows of texts; below them stand the sets of «Кілька текстів разом»
  await page.getByRole("button", { name: /Kirjaston kielikahvila/ }).click();
  await expect(page.locator("mark.evidence-span")).toHaveCount(0);
  await expect(page.getByText("Lyhyt tutustumisharjoitus.", { exact: true })).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByRole("alert")).toContainText("Спершу дай відповідь");
  await page.getByLabel("Vapaa-ajasta ja ystävistä").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByRole("button", { name: "Відкинути чернетку" })).toBeVisible();   // no key seen yet: may discard
  await page.getByLabel("Oikein").check();                                  // wrong on purpose (statement is false)
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByLabel(/Mitä tehdään tapaamisen alussa/).fill("He tutustuvat toisiinsa.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByRole("heading", { name: "Що вийшло і де це в тексті" })).toBeVisible();
  await expect(page.locator("mark.evidence-span")).toHaveCount(3);
  await expect(page.locator("mark.evidence-span").first()).toContainText("← питання");
  await expect(page.locator("mark.evidence-span", { hasText: "Ensimmäisellä kerralla keskustellaan harrastuksista ja uusista ystävistä" })).toContainText("← питання 1");
  await expect(page.getByText("Правильно з першої спроби")).toHaveCount(1);
  await expect(page.getByText("Ще не так")).toHaveCount(1);
  // the own wrong choice is named beside the key, never a bare key after «Ще не так»
  await expect(page.locator("ol.skill-lines > li").nth(1)).toContainText("Ще не так · твоя відповідь: Oikein · ключ: Väärin");
  await expect(page.locator("ol.skill-lines > li").nth(0)).toContainText("Правильно з першої спроби · Vapaa-ajasta ja ystävistä");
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
  await openProgressDetails(page);
  await expect(page.getByTestId("skill-totals").locator("> li").filter({ has: page.locator("strong", { hasText: /^Читання$/ }) })).toContainText("1 з 2 перевірених відповідей правильні; 1 без оцінки");
});

test("a text read again is practice: the note says so before the questions, a match reads «Збігається з ключем» with a repeat note, and the checked-answer counts stay first exposures (LE-01)", async ({ page }) => {
  const readOnce = async () => {
    await page.getByLabel("Vapaa-ajasta ja ystävistä").check();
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
    await openProgressDetails(page);
    return page.getByTestId("skill-totals").locator("> li").filter({ has: page.locator("strong", { hasText: /^Читання$/ }) });
  };
  await page.goto("./");
  await openTile(page, "nav-reading"); await openList(page, "texts");
  await page.getByRole("button", { name: /^Kirjaston kielikahvila/ }).click();
  await expect(page.getByTestId("rd-repeat")).toHaveCount(0);                                         // the first reading is a first attempt
  await readOnce();
  await expect(page.getByText("Правильно з першої спроби")).toHaveCount(2);
  await finish();
  await expect(page.getByText(/відповіді з вибором — з першої спроби/)).toBeVisible();
  await expect(await readingLine()).toContainText("2 з 2 перевірених відповідей правильні; 1 без оцінки");

  await page.goto("./");
  await openTile(page, "nav-reading"); await openList(page, "texts");
  await page.getByRole("button", { name: /^Kirjaston kielikahvila/ }).click();
  await expect(page.getByTestId("rd-repeat")).toContainText("цього разу відповіді — повторення, без балу");
  await readOnce();
  await expect(page.getByText("Правильно з першої спроби")).toHaveCount(0);                        // never a second «first attempt»
  await expect(page.locator("ol.skill-lines > li").nth(0)).toContainText("Збігається з ключем · Vapaa-ajasta ja ystävistä");
  await expect(page.getByTestId("repeat-1")).toHaveText("Повторення: на це питання ти вже відповідав(ла) — без балу.");
  await finish();
  await expect(page.getByText(/відповіді з вибором — повторення, без балу/)).toBeVisible();
  await expect(await readingLine()).toContainText("2 з 2 перевірених відповідей правильні; 4 без оцінки");   // not «4 з 4»
});

test("mediation after reading: explain the notice in Ukrainian to a friend without Finnish; no model, own self-check, ungraded", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-reading"); await openList(page, "texts");
  await page.getByRole("button", { name: /Kirjaston kielikahvila/ }).click();
  await page.getByLabel("Vapaa-ajasta ja ystävistä").check();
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
  const look = page.getByTestId("own-text-look");
  await expect(look).toContainText("це не оцінка й не рівень");                                  // the breakdown of the Finnish message says it itself
  expect((await page.locator("main").innerText()).replace("це не оцінка й не рівень", "")).not.toMatch(/\d\s*%|рівень|бал:/);
});

test("on a phone the next question takes the focus in place: no jump back above the whole text after each answer; the screen still opens at its heading", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await openTile(page, "nav-reading"); await openList(page, "texts");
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
  await openTile(page, "nav-reading"); await openList(page, "texts");
  await page.getByRole("button", { name: /^Kirjaston kielikahvila/ }).click();
  const box = page.getByTestId("gloss-box");
  await expect(box).toContainText("пунктирним підкресленням");
  await expect(page.getByTestId("gloss-rule")).toContainText("якщо відкриєш його");
  await expect(page.locator(".reading-text .gloss-term")).toHaveCount(6);
  await page.getByLabel("Vapaa-ajasta ja ystävistä").check();                                                   // question 1 answered independently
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
  await openTile(page, "nav-reading"); await goOn(page);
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

test("A10-06 (WCAG 2.4.11): with a word's meaning open — pinned to the bottom of the screen or of the text's column — nothing the keyboard moves to is hidden under it; closed, the page keeps no reserved space", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "WebKit does not tab to buttons by default (a platform setting), as in the R10-03 focus walk");
  await page.goto("./");
  await openTile(page, "nav-reading"); await openList(page, "texts");
  await page.getByRole("button", { name: /^Kirjaston kielikahvila/ }).click();
  for (const [width, height] of [[1280, 800], [1024, 600], [390, 844], [320, 640]] as const) {
    await page.setViewportSize({ width, height });
    const first = page.locator(".reading-text .gloss-term").first();
    await first.click();
    const box = page.getByTestId("gloss-box");
    await expect(box).toHaveAttribute("data-open", "true");
    expect(await box.evaluate(b => getComputedStyle(b).position)).toBe("sticky");          // the case this guards
    await first.focus();
    let visited = 0;
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press("Tab");
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(null)))));   // scrolled into view
      const r = await page.evaluate(() => {
        const el = document.activeElement, b = document.getElementById("gloss-box");
        if (!el || el === document.body || !b || b.dataset.open !== "true") return null;
        if (b.contains(el)) return { name: "", covered: 0 };
        const e = el.getBoundingClientRect(), g = b.getBoundingClientRect();
        const w = Math.max(0, Math.min(e.right, g.right) - Math.max(e.left, g.left)), h = Math.max(0, Math.min(e.bottom, g.bottom) - Math.max(e.top, g.top));
        return { name: `${el.tagName} ${el.textContent?.trim().slice(0, 30)}`, covered: (w * h) / Math.max(1, e.width * e.height) };
      });
      if (!r) break;
      visited++;
      expect(r.covered, `${width}px: «${r.name}» under the open meaning`).toBe(0);
    }
    expect(visited).toBeGreaterThan(8);                                                    // past the text into the questions
    await box.getByRole("button", { name: "Сховати" }).click();
    // The room of the meaning is given back. On a phone the button «До питань» is pinned again and keeps its own height free; a wide screen has no such button.
    const bar = () => page.getByTestId("pane-jump").locator("..").evaluate(b => b.getBoundingClientRect().height), kept = () => page.evaluate(() => document.documentElement.style.scrollPaddingBottom);
    expect(await bar() > 0, `${width}px`).toBe(width < 1100);
    await expect.poll(async () => { const h = await bar(); return await kept() === (h > 0 ? `${Math.ceil(h) + 8}px` : ""); }, { message: `${width}px` }).toBe(true);
  }
});

test("a tapped word's meaning opens in view: on a laptop the text's own column no longer leaves it below the screen, on a phone it is pinned to the bottom; the tapped word stays in view", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("./");
  await openTile(page, "nav-reading"); await openList(page, "texts");
  await page.getByRole("button", { name: /^Kirjaston kielikahvila/ }).click();
  const terms = page.locator(".reading-text .gloss-term");
  const box = page.getByTestId("gloss-box");
  for (const [width, height] of [[1280, 800], [1024, 600], [390, 844], [320, 640]] as const) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => scrollTo(0, 0));
    for (const i of [0, 5]) {                                                                // the first and the last word of the text
      await terms.nth(i).click();
      await expect(box).toHaveAttribute("data-open", "true");
      const r = await box.evaluate(b => { const x = b.getBoundingClientRect(); return { top: x.top, bottom: x.bottom, h: innerHeight }; });
      expect(r.top >= 0 && r.bottom <= r.h, `${width}×${height}, word ${i + 1}: meaning at ${Math.round(r.top)}–${Math.round(r.bottom)} of ${r.h}`).toBe(true);
      await expect(terms.nth(i)).toBeInViewport();
    }
    await box.getByRole("button", { name: "Сховати" }).click();
  }
});

test("wide screen (IV2-10): the text on the left and the question on the right are both in view; a phone keeps one column without sideways scroll", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("./");
  await openTile(page, "nav-reading"); await openList(page, "texts");
  await page.getByRole("button", { name: /^Kirjaston kielikahvila/ }).click();
  const text = page.locator(".reading-text"), question = page.getByRole("group", { name: /Питання 1 з 3/ });
  const [t, q] = [(await text.boundingBox())!, (await question.boundingBox())!];
  expect(q.x).toBeGreaterThan(t.x + t.width);                                                  // side by side
  expect(q.y).toBeLessThan(800);                                                                // the question is on the first screen
  expect(t.width).toBeLessThanOrEqual(700);                                                    // a readable measure, not the whole width
  await page.getByLabel("Vapaa-ajasta ja ystävistä").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByRole("group", { name: /Питання 2 з 3/ })).toBeInViewport();

  await page.setViewportSize({ width: 390, height: 844 });
  const [t2, q2] = [(await text.boundingBox())!, (await page.getByRole("group", { name: /Питання 2 з 3/ }).boundingBox())!];
  expect(q2.y).toBeGreaterThan(t2.y + t2.height - 1);                                          // one column: the question under the text
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
