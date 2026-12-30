import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, PAST_FIRST_PAGE, openTile, tileSays, tileSilentOn } from "./fixtures";

/** «Перший запуск» (docs/29 stage 3, code queue 8; MOT-02, MOT-11; R08-MOT §3). A new learner who has just pressed «Почати» on the first page (about.spec.ts): nothing else is stored. */
test.use({ storageState: PAST_FIRST_PAGE });

const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const GOALS = "hospodar-yki:web:goals:v1";
const stored = (page: Page) => page.evaluate(k => localStorage.getItem(k), GOALS);
/** The goals wait one tap away, so the way to begin stands on the first screen. */
const openGoals = (page: Page) => welcome(page).getByText("Обрати, що тобі потрібно фінською").click();
const welcome = (page: Page) => page.getByRole("region", { name: "Перший раз тут" });

test("first run: what the app is, the three sections, an optional real-life goal and an optional diagnostic; no level asked; one main action, on the first screen of a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 740 });
  await page.goto("./");
  await expect(welcome(page)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Перший раз тут" })).toBeFocused();
  await expect(page.getByRole("heading", { name: "Твій наступний крок" })).toHaveCount(0);   // the first run takes the card's place
  await expect(welcome(page).getByRole("button", { name: "Почати з короткого знайомства" })).toBeInViewport({ ratio: 1 });
  const sections = page.getByRole("navigation", { name: "Три розділи" });                    // each section explains itself once, on its own door
  await expect(sections.getByRole("button")).toContainText([/01\s*Вивчення фінської/, /02\s*Підготовка до YKI/, /03\s*Симуляція YKI.*Не офіційний YKI/]);
  await expect(welcome(page).getByRole("checkbox")).toHaveCount(0);
  await openGoals(page);
  await expect(welcome(page).getByRole("checkbox")).toHaveCount(10);                        // nine life places + YKI
  await expect(welcome(page).locator(".btn:not(.secondary)")).toHaveCount(1);
  expect(await welcome(page).innerText()).not.toMatch(/твій рівень|який у тебе рівень|A1|A2|B1|B2|вік|країна/i);
  expect(await stored(page)).toBeNull();                                                    // nothing is stored before a button is pressed
  expect(await serious(page)).toEqual([]);
  await expect(page.locator(".my-goals")).toHaveCount(0);

  await welcome(page).getByLabel(/Житло та побут/).check();
  await welcome(page).getByLabel(/Робота та навчання/).check();
  await expect(welcome(page).locator("summary")).toHaveText("Що тобі потрібно фінською: обрано 2");
  await welcome(page).getByRole("button", { name: "Без знайомства — одразу до справ" }).click();

  await expect(welcome(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Твій наступний крок" })).toBeVisible();
  await expect(page.locator(".my-goals")).toContainText("Житло та побут, Робота та навчання");
  await tileSays(page, "place-housing", "твоя мета");
  await tileSays(page, "place-work", "твоя мета");
  await tileSilentOn(page, "place-health", "твоя мета");
  expect(JSON.parse((await stored(page))!)).toMatchObject({ version: 1, goals: ["housing", "work"] });

  await page.reload();
  await expect(page.getByRole("heading", { name: "Твій наступний крок" })).toBeVisible();
  await expect(welcome(page)).toHaveCount(0);                                               // shown once
  await expect(page.locator(".my-goals")).toContainText("Житло та побут, Робота та навчання");
});

test("the short diagnostic is offered, not required: «Почати з короткого знайомства» opens it; skipping without a goal is fine too", async ({ page }) => {
  await page.goto("./");
  await expect(welcome(page)).toContainText("Знайомство — по одному завданню на читання, аудіювання, письмо й говоріння, кілька хвилин.");
  await welcome(page).getByRole("button", { name: "Почати з короткого знайомства" }).click();
  await expect(page.locator("#dg-title")).toBeVisible();                                    // the starting diagnostic itself
  expect(JSON.parse((await stored(page))!)).toMatchObject({ version: 1, goals: [] });      // closed without a goal: still closed
  await page.goto("./");
  await expect(welcome(page)).toHaveCount(0);
  await expect(page.locator(".my-goals")).toContainText("ще не обрано");
});

test("goals can be changed or cleared at any time, steer the session plan with a visible reason, and go with LEARN data", async ({ page }) => {
  await page.goto("./");
  await openGoals(page);
  await welcome(page).getByLabel(/Робота та навчання/).check();
  await welcome(page).getByRole("button", { name: "Без знайомства — одразу до справ" }).click();

  await page.getByRole("group", { name: "Або склади план заняття:" }).getByRole("button", { name: "20 хв" }).click();
  const goalBlock = page.getByTestId("plan-block").filter({ hasText: "це місце — твоя мета" });
  await expect(goalBlock.first()).toContainText("Робота та навчання");
  await page.getByRole("button", { name: "Закрити план" }).click();

  await page.getByRole("button", { name: "Змінити мету" }).click();
  await page.getByLabel(/Робота та навчання/).uncheck();
  await page.getByLabel(/Скласти іспит YKI/).check();
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Зберегти" }).click();
  await expect(page.locator(".my-goals")).toContainText("Скласти іспит YKI");
  await tileSilentOn(page, "place-work", "твоя мета");
  expect(JSON.parse((await stored(page))!)).toMatchObject({ goals: ["yki"] });

  await page.getByRole("button", { name: "Мої дані: копія й видалення" }).click();
  await page.getByLabel("Увесь прогрес навчання").check();
  await page.getByLabel(/введи слово ВИДАЛИТИ/).fill("ВИДАЛИТИ");
  await page.getByRole("button", { name: "Видалити прогрес навчання" }).click();
  await expect(page.getByText(/Прогрес навчання видалено й перевірено/)).toBeVisible();
  expect(await stored(page)).toBeNull();                                                    // goals go with LEARN data
  await page.getByRole("button", { name: "На головну" }).click();
  await expect(welcome(page)).toBeVisible();                                                // a new learner again
});

test("320 px first run: no horizontal scroll, every goal and both buttons reachable, touch targets at least 44 px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("./");
  await expect(welcome(page)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  for (const name of ["Почати з короткого знайомства", "Без знайомства — одразу до справ"]) {
    const box = await welcome(page).getByRole("button", { name }).boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(box!.x + box!.width).toBeLessThanOrEqual(320);
  }
  await openGoals(page);
  for (const label of await welcome(page).locator(".goal-choice label").all()) {
    const box = (await label.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
  }
  // A label flows as one line of text: no word of the Ukrainian or Finnish name is split across two lines
  // (the label is a flex row; separate flex items once broke «Yhteiskunta» into «Yhteiskunt» + «a»).
  const splitWords = await welcome(page).locator(".goal-choice label").evaluateAll(labels => labels.flatMap(label => {
    const out: string[] = [];
    const walker = document.createTreeWalker(label, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      for (const m of (n.textContent ?? "").matchAll(/[\p{L}]+/gu)) {
        const r = document.createRange(); r.setStart(n, m.index!); r.setEnd(n, m.index! + m[0].length);
        if (new Set([...r.getClientRects()].map(x => Math.round(x.top))).size > 1) out.push(m[0]);
      }
    }
    return out;
  }));
  expect(splitWords).toEqual([]);
  expect(await serious(page)).toEqual([]);
});

test("a learner who has already saved something never sees the first run", async ({ page }) => {
  await page.goto("./");
  await welcome(page).getByRole("button", { name: "Без знайомства — одразу до справ" }).click();
  await openTile(page, "nav-practice");
  await page.getByRole("button", { name: /Фрази для життя/ }).click();
  await page.getByRole("button", { name: /^Картка 1 / }).click();
  await page.getByRole("textbox").fill("muuttaa Suomeen");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Те саме за змістом" }).click();
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByRole("textbox").fill("Ystäväni muutti Suomeen.");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Картку збережено/)).toBeVisible();
  await page.evaluate(k => localStorage.removeItem(k), GOALS);                              // even if the mark is lost
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Твій наступний крок" })).toBeVisible();
  await expect(welcome(page)).toHaveCount(0);
});

test("if-then plan (micro-missions, R08-MOT): optional, in the learner's own words; «Почати зараз» opens the chosen skill; no reminder or count; changed, deleted and erased with LEARN data", async ({ page }) => {
  await page.goto("./");
  await welcome(page).getByRole("button", { name: "Без знайомства — одразу до справ" }).click();
  const box = page.getByTestId("study-plan");
  await expect(box.getByRole("button", { name: "Почати зараз" })).toHaveCount(0);           // nothing is planned for the learner
  await box.locator("summary").click();
  await expect(box).toContainText("Сам план не нагадує");
  await box.getByRole("button", { name: "Зберегти план" }).click();
  await expect(box.getByRole("alert")).toContainText("своїми словами");
  await box.getByLabel(/Коли\? Своїми словами/).fill("коли сідаю в автобус до роботи");
  await box.getByLabel("Аудіювання").check();
  await box.getByRole("radio", { name: "5 хв" }).check();
  expect(await serious(page)).toEqual([]);
  await box.getByRole("button", { name: "Зберегти план" }).click();
  await expect(box).toContainText("Мій план: Коли сідаю в автобус до роботи, я 5 хв слухатиму фінську.");
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem("hospodar-yki:web:study-plan:v1")))!)).toMatchObject({ skill: "listening", minutes: 5 });
  expect(await page.locator("main").innerText()).not.toMatch(/серія|streak|днів поспіль/i);

  await page.reload();
  await page.getByTestId("study-plan").getByRole("button", { name: "Почати зараз" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /^Аудіювання/ })).toBeVisible();              // the chosen skill opens
  await page.goto("./");
  await page.getByTestId("study-plan").getByRole("button", { name: "Змінити" }).click();
  await page.getByTestId("study-plan").getByLabel("Говоріння").check();
  await page.getByTestId("study-plan").getByRole("button", { name: "Зберегти план" }).click();
  await expect(page.getByTestId("study-plan")).toContainText("говоритиму фінською");

  await page.getByRole("button", { name: "Мої дані: копія й видалення" }).click();
  await page.getByLabel("Увесь прогрес навчання").check();
  await page.getByLabel(/введи слово ВИДАЛИТИ/).fill("ВИДАЛИТИ");
  await page.getByRole("button", { name: "Видалити прогрес навчання" }).click();
  await expect(page.getByText(/Прогрес навчання видалено й перевірено/)).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("hospodar-yki:web:study-plan:v1"))).toBeNull();
});

test("LE-12/COG-12 reminders only for those who ask: a file for the learner's own calendar with their days and daytime hour, up to the day before the exam; no permission asked, no notification, nothing kept", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-25T12:00:00"));
  await page.addInitScript(() => {
    const w = window as unknown as { __asked: number };
    w.__asked = 0;
    if (typeof Notification !== "undefined") Notification.requestPermission = () => { w.__asked++; return Promise.resolve("denied" as NotificationPermission); };
  });
  await page.goto("./");
  await page.evaluate(() => localStorage.setItem("hospodar-yki:web:goals:v1", JSON.stringify({ version: 1, goals: ["yki"], seen: "2026-12-20", exam: { date: "2027-01-16" } })));
  await page.reload();
  const box = page.getByTestId("reminders");
  await expect(box).not.toHaveAttribute("open", "");                                  // nothing is offered twice or by itself
  await box.locator("summary").click();
  await expect(box).toContainText("Застосунок сам не нагадує й не надсилає сповіщень");
  await expect(box).toContainText("до дня перед іспитом");
  const kept = await page.evaluate(() => JSON.stringify(localStorage));
  const make = box.getByRole("button", { name: "Зробити файл для календаря" });
  await make.click();
  await expect(box.getByRole("alert")).toHaveText("Познач хоча б один день.");
  await box.getByLabel("понеділок").check();
  await box.getByLabel("четвер").check();
  await box.getByLabel("О котрій?").fill("23:30");
  await make.click();
  await expect(box.getByRole("alert")).toHaveText("Обери час від 7:00 до 21:00.");
  await box.getByLabel("О котрій?").fill("17:45");
  await box.getByLabel("10 хв").check();
  const [file] = await Promise.all([page.waitForEvent("download"), make.click()]);
  expect(file.suggestedFilename()).toBe("finska-nahaduvannia.ics");
  const ics = readFileSync(await file.path(), "utf8");
  for (const line of ["DTSTART:20261228T174500", "DURATION:PT10M", "RRULE:FREQ=WEEKLY;BYDAY=MO,TH;UNTIL=20270115T235959"]) expect(ics).toContain(line);
  await expect(box.getByRole("status")).toContainText("Перше нагадування — 28.12.2026, останнє — не пізніше 15.01.2027");
  expect(await page.evaluate(() => (window as unknown as { __asked: number }).__asked)).toBe(0);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(kept);
});
