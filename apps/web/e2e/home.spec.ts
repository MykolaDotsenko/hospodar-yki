import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, openTile, tileSays, tileSilentOn, openLearnPage, startRehearsal } from "./fixtures";

const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);

test("UIO-01 home: one recommended next step with its reason; four skills with constant colour, icon, Ukrainian and Finnish name", async ({ page }) => {
  await page.goto("./");
  const today = page.locator(".today");
  await expect(today.getByRole("heading", { name: "Твій наступний крок" })).toBeVisible();
  await expect(today.locator(".btn:not(.secondary)")).toHaveCount(1);                       // exactly one primary action
  // brand-new learner; the invitation names every skill the run tries (PER-01: listening too, on a recording)
  await expect(today).toContainText("Почни з короткого знайомства: по одному завданню на читання, аудіювання, письмо й говоріння.");
  await expect(today).toContainText(/Чому з цього:.*Рівень чи оцінку він не визначає/);     // visible reason, no level claim
  expect(await page.locator("main").innerText()).not.toMatch(/\d\s*%/);

  await openLearnPage(page);                                                                // the four skills live behind «Вивчення фінської»
  const tiles = page.locator(".skill-tile:not([data-accent=grammar])");
  await expect(tiles).toHaveCount(4);
  for (const [id, uk, fi] of [["reading", "Читання", "Tekstin ymmärtäminen"], ["listening", "Аудіювання", "Puheen ymmärtäminen"],
    ["writing", "Письмо", "Kirjoittaminen"], ["speaking", "Говоріння", "Puhuminen"]] as const) {
    const t = page.getByTestId(`nav-${id}`);
    await expect(t).toContainText(uk); await expect(t.locator("[lang=fi]")).toHaveText(fi);
    await expect(t.locator("svg.icon")).toHaveCount(1);                                      // never colour alone
    await expect(t).toContainText(/\d+ (вид|види|видів) вправ/); await expect(t).not.toContainText("збережено відповідей");
  }
  const colours = await tiles.evaluateAll(els => els.map(e => getComputedStyle(e).borderTopColor));   // the rule each skill hangs from
  expect(new Set(colours).size).toBe(4);                                                    // one constant colour per skill
  // ≥44 px targets; polled, because «Мій прогрес» swaps its plain row for the full one once its part has loaded, and a row just taken out measures 0
  await expect.poll(() => page.locator("main button:visible").evaluateAll(els => els.filter(e => e.getBoundingClientRect().height < 44).map(e => e.textContent))).toEqual([]);
  expect(await page.locator("main").innerText()).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u);     // own icons, no emoji
  const css = await page.evaluate(() => [...document.styleSheets].flatMap(sh => [...sh.cssRules].map(r => r.cssText)).join("\n"));
  expect(css.length).toBeGreaterThan(2000);
  expect(css).not.toMatch(/gradient\(|backdrop-filter|@keyframes/);                         // DESIGN-11: no gradients, glass or animation loops
  expect(await serious(page)).toEqual([]);
});

test("home follows the learner: after first practice the next step names the skill never practised, with the reason", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-practice");
  await page.getByRole("button", { name: /Фрази для життя/ }).click();
  await page.getByRole("button", { name: /^Картка 1 / }).click();
  await expect(page.locator(".threshold-route [aria-current=step]")).toHaveText(/Твоя відповідь/);   // shared mission route
  await page.getByRole("textbox").fill("muuttaa Suomeen");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.locator(".threshold-route [aria-current=step]")).toHaveText(/Зразок/);
  await page.getByRole("button", { name: "Те саме за змістом" }).click();
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByRole("textbox").fill("Muutin Suomeen viime vuonna.");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Картку збережено/)).toBeVisible();
  await expect(page.locator(".threshold-route [aria-current=step]")).toHaveCount(0);                  // all steps done
  await page.goto("./");
  await expect(page.locator(".today")).toContainText("Потренуй читання.");
  await expect(page.locator(".today")).toContainText("ще немає жодної твоєї відповіді");
  await tileSays(page, "nav-writing", "збережено відповідей: 2");
  await page.locator(".today .btn:not(.secondary)").click();
  await expect(page.getByRole("heading", { level: 1, name: /^Читання/ })).toBeVisible();
});

test("MODE-05/LEARN-03/AC-09 learning focus: chosen in «Моя мета» and kept on the device; Home's next step and a new plan follow it; back to all four, the next step follows the new choice at once and no answer is lost", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-practice");                                               // one phrase card: writing evidence
  await page.getByRole("button", { name: /Фрази для життя/ }).click();
  await page.getByRole("button", { name: /^Картка 1 / }).click();
  await page.getByRole("textbox").fill("muuttaa Suomeen");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Те саме за змістом" }).click();
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByRole("textbox").fill("Muutin Suomeen viime vuonna.");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Картку збережено/)).toBeVisible();
  await page.goto("./");
  const today = page.locator(".today");
  await expect(today).toContainText("Потренуй читання.");                                      // all four in turn: a never-practised skill
  await expect(page.getByTestId("learn-focus")).toHaveText("Фокус навчання: усі чотири навички по черзі.");

  await page.getByRole("button", { name: "Змінити мету" }).click();
  await expect(page.getByRole("radio", { name: /^Усі чотири навички по черзі/ })).toBeChecked();
  await page.getByRole("radio", { name: /^Говоріння/ }).check();
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Зберегти" }).click();
  await expect(page.getByTestId("learn-focus")).toHaveText("Фокус навчання: говоріння.");
  await expect(today).toContainText("Потренуй говоріння.");
  await expect(today).toContainText("Чому це: це твій фокус навчання. Змінити його можна в «Моя мета».");
  await tileSays(page, "nav-speaking", "твій фокус");
  await tileSilentOn(page, "nav-reading", "твій фокус");

  await page.reload();                                                                           // kept on this device
  await expect(today).toContainText("Потренуй говоріння.");
  await page.getByRole("group", { name: "Або склади план заняття:" }).getByRole("button", { name: "20 хв" }).click();
  await expect(page.locator("#plan-skill")).toHaveValue("speaking");                            // a new plan starts from the focus…
  const newTasks = page.locator("[data-testid=plan-block][data-kind=new_task]");
  await expect(newTasks.first()).toBeVisible();
  for (const text of await newTasks.locator(".plan-kind").allInnerTexts()) expect(text).toContain("Нова справа · Говоріння");
  await page.locator("#plan-skill").selectOption("");                                           // …and can be changed for this session only
  await page.getByRole("button", { name: "Закрити план" }).click();
  await expect(page.getByTestId("learn-focus")).toHaveText("Фокус навчання: говоріння.");

  await page.getByRole("button", { name: "Змінити мету" }).click();
  await page.getByRole("radio", { name: /^Усі чотири навички по черзі/ }).check();
  await page.getByRole("button", { name: "Зберегти" }).click();
  await expect(today).toContainText("Потренуй читання.");                                      // the next step follows the new choice at once
  await tileSays(page, "nav-writing", "збережено відповідей: 2");      // no answer lost by either change
  await tileSilentOn(page, "nav-speaking", "твій фокус");
});

test("MODE-02 a mix of the learner's own: two or three skills take turns, one or four are asked again, the plan takes new tasks from the chosen ones only, and it is kept on the device", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-practice");
  await page.getByRole("button", { name: /Фрази для життя/ }).click();
  await page.getByRole("button", { name: /^Картка 1 / }).click();
  await page.getByRole("textbox").fill("muuttaa Suomeen");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Те саме за змістом" }).click();
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByRole("textbox").fill("Muutin Suomeen viime vuonna.");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Картку збережено/)).toBeVisible();
  await page.goto("./");
  await page.getByRole("button", { name: "Змінити мету" }).click();
  await page.getByRole("radio", { name: /^Дві або три навички/ }).check();
  const pick = page.getByRole("group", { name: "Обери дві або три" });
  await pick.getByRole("checkbox", { name: "Говоріння" }).check();
  await page.getByRole("button", { name: "Зберегти" }).click();
  await expect(page.locator(".my-goals").getByRole("alert")).toHaveText("Познач дві або три навички.");
  await pick.getByRole("checkbox", { name: "Аудіювання" }).check();
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Зберегти" }).click();
  await expect(page.getByTestId("learn-focus")).toHaveText("Фокус навчання: аудіювання й говоріння по черзі.");
  const today = page.locator(".today");
  await expect(today).toContainText("Потренуй аудіювання.");                                    // reading was next with all four
  await tileSays(page, "nav-speaking", "твій фокус");
  await tileSilentOn(page, "nav-reading", "твій фокус");
  await page.reload();
  await page.getByRole("group", { name: "Або склади план заняття:" }).getByRole("button", { name: "30 хв" }).click();
  await expect(page.locator("#plan-skill option").first()).toHaveText("З обраних: аудіювання, говоріння");
  const kinds = await page.locator("[data-testid=plan-block][data-kind=new_task] .plan-kind").allInnerTexts();
  expect(kinds.length).toBeGreaterThan(0);
  for (const k of kinds) expect(k).toMatch(/Нова справа · (Аудіювання|Говоріння)/);
});

test("Home appears whole once the progress is read: on a slow device it says «Відкриваю…», and then no tile moves under the learner's finger", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  // A slow device: every IndexedDB open answers 1.2 s late (the open request's success handler is deferred).
  await page.addInitScript(() => {
    const open = IDBFactory.prototype.open;
    const onsuccess = Object.getOwnPropertyDescriptor(IDBRequest.prototype, "onsuccess")!;
    IDBFactory.prototype.open = function (this: IDBFactory, name: string, version?: number) {
      const req = version === undefined ? open.call(this, name) : open.call(this, name, version);
      Object.defineProperty(req, "onsuccess", { configurable: true, get: () => null,
        set: (fn: ((e: Event) => unknown) | null) => onsuccess.set!.call(req, fn ? (e: Event) => { setTimeout(() => fn.call(req, e), 1200); } : null) });
      return req;
    };
  });
  await page.goto("./");
  await expect(page.getByText("Відкриваю…")).toBeVisible();
  await expect(page.getByTestId("door-exam")).toHaveCount(0);                    // nothing to tap that will still move
  const tile = page.getByTestId("door-exam");
  await expect(tile).toBeVisible({ timeout: 10_000 });
  const first = await tile.boundingBox();
  await page.waitForTimeout(1500);
  expect(await tile.boundingBox()).toEqual(first);
  await tile.click();
  await expect(page.getByRole("heading", { name: "Симуляція YKI" })).toBeVisible();
});

test("before the app's script has arrived the page already shows the brand and «Відкриваю…», not a blank screen; the app then takes over in the same place", async ({ browser }) => {
  // Phones (the calm-mode switch wraps under the brand) up to the widest phone layout: the brand never jumps.
  // Each width is a first visit in its own browser profile: an installed service worker would serve the script at once.
  const { baseURL, storageState } = test.info().project.use;
  for (const width of [320, 390, 560]) {
    const context = await browser.newContext({ baseURL, storageState, viewport: { width, height: 640 }, serviceWorkers: "block" });
    const page = await context.newPage();
    let arrive!: () => void;
    const gate = new Promise<void>(r => { arrive = r; });
    const slow = /\/assets\/index-[^/]*\.js$/;
    await page.route(slow, async route => { await gate; await route.continue(); });   // a slow connection
    await page.goto("./", { waitUntil: "commit" });
    await expect(page.getByRole("status")).toHaveText("Відкриваю…");
    await expect(page.locator("header .brand")).toContainText("Hospodar YKI");
    // Measured as a person sees it: the stylesheet applied (its faces are then listed) and the brand's two faces loaded. `fonts.ready`
    // is not enough: before the stylesheet has arrived nothing is loading yet, so it is already resolved.
    await expect.poll(() => page.evaluate(async () => document.fonts.size > 0 &&
      (await Promise.all([document.fonts.load("700 16px Arsenal", "Hospodar YKI"), document.fonts.load("400 16px Arsenal", "Фінська для життя.")])).every(f => f.length > 0))).toBe(true);
    const shell = await page.locator("header .brand").boundingBox();
    expect(shell?.x).toBeLessThan(40);                                          // at the left, where the app draws it
    arrive();
    await expect(page.locator(".today")).toBeVisible();
    expect(await page.locator("header .brand").boundingBox(), `${width} px`).toEqual(shell);   // nothing moves when the app takes over
    await expect(page.locator("main")).toHaveCount(1);
    await expect(page.locator("header")).toHaveCount(1);
    expect(await serious(page)).toEqual([]);
    await context.close();
  }
});

test("320 px home: no horizontal scroll, tiles stack, utility links stay reachable", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("./");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await expect(page.getByRole("button", { name: "Мої дані: копія й видалення" })).toBeVisible();
  expect(await serious(page)).toEqual([]);
});

test("a screen opened from low on Home starts at its top with its heading focused; returning to Home starts at the top too (phone)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await expect(page.locator(".today")).toBeVisible();
  const atTop = async (heading: string | RegExp) => {
    const h = page.locator("main h1");
    await expect(h).toHaveText(heading);
    await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(0);
    await expect(h).toBeInViewport();
    await expect(h).toBeFocused();                                                 // a screen reader hears the new screen
  };
  const openFromLow = async (name: RegExp | string, heading: string | RegExp) => {
    const target = page.getByRole("button", { name });
    await target.scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(400);              // the learner really is low on the page
    await target.click();
    await atTop(heading);
  };
  await openFromLow("Мої дані: копія й видалення", "Мої дані");
  await page.getByRole("button", { name: "На головну" }).first().click();
  await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(0);
  await openTile(page, "nav-listening");
  await openFromLow(/Місії із зовнішніми джерелами/, "Місії із зовнішніми джерелами");
  await page.getByRole("button", { name: "На головну" }).first().click();
  await openFromLow("Мій прогрес", "Що вже вмієш і що далі");
  await page.getByRole("button", { name: "На головну" }).first().click();
  await openLearnPage(page);
  const place = page.locator("[data-testid^=place-]").first();
  await place.scrollIntoViewIfNeeded();
  await place.click();
  await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(0);
  await expect(page.locator("main h1")).toBeFocused();
});

test("UX-05 three sections: Home offers learning Finnish, preparing for YKI and the simulation as three doors; the header names the section the learner is in and moves between them on every screen; an exam attempt hides the menu", async ({ page }) => {
  for (const width of [320, 1000]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("./");
    const doors = page.locator(".mode-entry");
    await expect(doors).toHaveCount(3);
    await expect(doors).toContainText([/01\s*Вивчення фінської/, /02\s*Підготовка до YKI/, /03\s*Симуляція YKI/]);
    const menu = page.getByRole("navigation", { name: "Розділи" }), current = menu.locator("[aria-current=page]");
    await expect(menu.getByRole("button")).toHaveCount(4);
    await expect(current).toHaveAccessibleName("Головна");                        // Home belongs to no section, but the menu leads there
    const rows = await menu.getByRole("button").evaluateAll(els => new Set(els.map(e => Math.round(e.getBoundingClientRect().top))).size);
    expect(rows).toBe(1);                                                         // one row, also on a 320 px phone
    for (const b of await menu.getByRole("button").all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);

    await page.getByTestId("door-learn").click();
    await expect(page.getByRole("heading", { level: 1, name: "Вивчення фінської" })).toBeFocused();
    await expect(current).toHaveAccessibleName("Вивчення фінської");              // the whole name for a screen reader on a phone too
    await openTile(page, "nav-reading");
    await expect(current).toHaveAccessibleName("Вивчення фінської");              // a task screen still says where it belongs
    await menu.getByRole("button", { name: "Підготовка до YKI" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Підготовка до YKI" })).toBeFocused();
    await expect(current).toHaveAccessibleName("Підготовка до YKI");
    expect(await serious(page)).toEqual([]);
    await menu.getByRole("button", { name: "Симуляція YKI" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Симуляція YKI");
    await expect(current).toHaveAccessibleName("Симуляція YKI");
    await menu.getByRole("button", { name: "Головна" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Що сьогодні робимо?" })).toBeFocused();
    await expect(current).toHaveAccessibleName("Головна");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  }
  await page.getByTestId("section-exam").click();
  await startRehearsal(page);
  await expect(page.getByText(/Tehtävä 1 \//)).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Розділи" })).toHaveCount(0);  // EXAM-PILLAR-04: no way into LEARN from an attempt
  await expect(page.locator("header .pill")).toHaveText("03 · Симуляція YKI");
});

test("Home gives back the lesson left in the middle, before anything new, and it opens where it was left (COG-11, AC-19)", async ({ page }) => {
  const today = page.locator(".today"), card = page.getByRole("button", { name: "Продовжити вправу" });
  await page.goto("./");
  await expect(today).toBeVisible();
  await expect(card).toHaveCount(0);                                                       // nothing begun: nothing to continue
  await openTile(page, "nav-reading");
  await page.locator('[data-opens="thought:all"]').click();
  await page.locator('[data-opens^="thought:"]').first().click();
  const title = await page.locator("main h1").innerText();
  await page.getByRole("radio").first().check();
  await page.getByRole("navigation", { name: "Розділи" }).getByRole("button", { name: "Головна" }).click();
  await expect(today.locator(".today-title")).toContainText("Продовж незакінчене");
  await expect(today.locator(".today-why")).toContainText("Твої відповіді збережено на цьому пристрої");
  await expect(today.locator(".btn:not(.secondary)")).toHaveCount(1);
  expect(await serious(page)).toEqual([]);
  await page.reload();
  await card.click();
  await expect(page.locator("main h1")).toHaveText(title);
  await expect(page.getByRole("radio").first()).toBeChecked();
});

test("with an exam day and a weekly pace Home's next step is the learner's own preparation, the same part «Підготовка до YKI» names; the course stands after it (yki-constructive-alignment, LEARN-15)", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-24T10:00:00"));
  await page.addInitScript(() => localStorage.setItem("hospodar-yki:web:goals:v1", JSON.stringify({ version: 1, goals: ["yki"], seen: "2026-12-20", course: { on: true, at: null },
    exam: { date: "2027-02-13", parts: ["reading", "listening", "writing", "speaking"], pace: 1 } })));
  await page.goto("./");
  const today = page.locator(".today"), rest = page.getByRole("list", { name: "Також на сьогодні" }).getByRole("button");
  await expect(today.locator(".today-title")).toContainText("Курс ·");                      // a new learner: the course and the diagnostic, the exam after them
  await expect(rest).toContainText([/знайомства/, /Підготовка до YKI · Читання: Довгі тексти/]);
  // One saved answer: from now on the week's exam work goes first.
  await openTile(page, "nav-practice");
  await page.getByRole("button", { name: /Фрази для життя/ }).click();
  await page.getByRole("button", { name: /^Картка 1 / }).click();
  await page.getByRole("textbox").fill("muuttaa Suomeen");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Те саме за змістом" }).click();
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByRole("textbox").fill("Muutin Suomeen viime vuonna.");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Картку збережено/)).toBeVisible();
  await page.goto("./");
  await expect(today.locator(".today-title")).toHaveText("Підготовка до YKI · Читання: Довгі тексти.");
  await expect(today.locator(".today-why")).toHaveText("Чому це: до іспиту 51 день, нових вправ цього тижня: 0 з 4. Обрано частину, з якої зроблено найменше.");
  await expect(rest.first()).toContainText("Курс ·");
  expect(await today.innerText()).not.toMatch(/\d\s*%|готовність|рівень/i);
  expect(await serious(page)).toEqual([]);
  await today.getByRole("button", { name: "Почати вправу" }).click();                       // the exercise itself, not a page about it
  await expect(page.getByTestId("yki-banner")).toContainText("Підготовка до YKI · Читання.");
  await expect(page.getByRole("navigation", { name: "Розділи" }).locator("[aria-current=page]")).toHaveAccessibleName("Підготовка до YKI");
  await page.getByTestId("section-yki").click();
  await expect(page.getByTestId("yki-now")).toContainText("Читання · почни звідси");                      // the two screens name the same part
});
