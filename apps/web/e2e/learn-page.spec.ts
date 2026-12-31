import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test, openLearnPage, openList, goOn, openTile } from "./fixtures";

/** «Вивчення фінської» (owner requests 25.12 and 30.12.2026): one step to do now, the basis, four clean skills, one page per skill. */
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze()).violations
  .filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const wide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const pages = (page: Page) => page.evaluate(() => document.querySelector("main")!.scrollHeight / innerHeight);
const SKILLS = { reading: ["Читання", 7], listening: ["Аудіювання", 15], writing: ["Письмо", 8], speaking: ["Говоріння", 13], grammar: ["Граматика", 5] } as const;

test("the learning page: one thing to do now with one button on the first phone screen, then the basis, the four skills, life by places; every row stands once and nothing is asked twice (UX-05, UIO-01)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await openLearnPage(page);
  await expect(page.locator("main nav h2")).toHaveText(["Основа", "За навичкою", "Моє господарство у Фінляндії", "Ігри й уроки"]);
  const go = page.getByTestId("learn-go"), box = (await go.boundingBox())!;
  expect(box.y + box.height).toBeLessThan(844);
  await expect(page.locator("main .btn")).toHaveCount(1);                              // one loud thing on the page
  const ids = await page.locator("main [data-testid^=nav-]").evaluateAll(els => els.map(e => e.getAttribute("data-testid")!));
  expect(ids).toEqual(["guide", "progress", "grammar", "sentences", "words", "reading", "listening", "writing", "speaking", "course", "games", "masterclass"].map(x => `nav-${x}`));
  expect(await page.locator("main [data-testid^=nav-] svg.icon").evaluateAll(els => els.filter(e => e.childElementCount === 0).length)).toBe(0);
  expect((await page.locator(".estate").boundingBox())!.y).toBeLessThan(1.6 * 844);    // everything up to the skills takes a screen and a half
  expect(await pages(page)).toBeLessThan(2.8);                                         // was 3.7 phone screens
  expect(await wide(page)).toBeLessThanOrEqual(0);
  expect(await serious(page)).toEqual([]);
});

test("the learning page and Home name the same next step, and one press leads to it (UIO-01, MODE-05)", async ({ page }) => {
  await page.goto("./");
  const said = await page.locator(".today .today-title").innerText();
  await openLearnPage(page);
  await expect(page.locator("#learn-now")).toHaveText(said);
  await page.getByTestId("learn-go").click();
  await expect(page.locator("#learn-title")).toHaveCount(0);
  await expect(page.locator("main h1")).toBeFocused();
});

for (const width of [390, 320]) test(`a page for every skill: one thing to do now, then every kind of exercise as one row, short enough to look through; at ${width} px (UX-05, UIO-01, LEARN-02)`, async ({ page }) => {
  await page.setViewportSize({ width, height: 844 });
  await page.goto("./");
  for (const [skill, [title, kinds]] of Object.entries(SKILLS)) {
    await openLearnPage(page);
    if (skill !== "grammar") await expect(page.getByTestId(`nav-${skill}`)).toContainText(new RegExp(`${kinds} вид`));
    await page.getByTestId(`nav-${skill}`).click();
    await expect(page.locator("#skill-title")).toContainText(title);
    await expect(page.getByTestId("skill-now")).toContainText("Почни звідси");
    await expect(page.locator("main .btn")).toHaveCount(1);
    const box = (await page.getByTestId("skill-go").boundingBox())!;
    expect(box.y + box.height, skill).toBeLessThan(844);
    await expect(page.locator("main .choice")).toHaveCount(kinds);
    if (width === 390) expect(await pages(page), skill).toBeLessThan(3.2);              // the listening page was thirteen screens long
    expect(await wide(page), skill).toBeLessThanOrEqual(0);
    expect(await serious(page), skill).toEqual([]);
    await page.getByTestId("up").click();
  }
});

test("one step up is always in the same place: a list returns to its skill, a skill to the learning page, Back does the same and finds the row again; at the top of a section there is nothing above (UX-05, UIO-08)", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByTestId("up")).toHaveCount(0);
  await openTile(page, "nav-listening");
  await openList(page, "recordings");
  const levels = (await page.getByRole("list", { name: "Аудіозаписи" }).locator("small").allInnerTexts()).map(t => /[ABC]\d\.\d\+?|[ABC]\d\+?/.exec(t)![0]);
  expect(levels).toEqual([...levels].sort());                                          // from the easier to the harder
  // What voice it is stands in one line above the list and in every row; the rest is one tap away.
  await expect(page.getByText("Майже всі озвучив синтетичний голос.", { exact: true })).toBeVisible();
  const more = page.getByTestId("voices-more"), what = more.getByText(/Так, як на YKI, він не звучить/);
  await expect(what).toBeHidden();
  await more.locator("summary").click();
  await expect(what).toBeVisible();
  await page.goBack();
  await expect(page.locator("#skill-title")).toBeVisible();
  await expect(page.getByTestId("nav-recordings")).toBeInViewport();
  await openList(page, "videos");
  await expect(page.getByTestId("up")).toHaveText("Аудіювання");
  await page.getByTestId("up").click();
  await expect(page.locator("#skill-title")).toBeFocused();
  await page.getByTestId("nav-briefs").click();                                        // a kind with a screen of its own
  await expect(page.getByTestId("up")).toHaveText("Аудіювання");
  await page.getByTestId("up").click();
  await expect(page.getByTestId("up")).toHaveText("Вивчення фінської");
  await page.getByTestId("up").click();
  await expect(page.locator("#learn-title")).toBeFocused();
  await expect(page.getByTestId("up")).toHaveCount(0);
  await page.getByTestId("section-yki").click();
  await expect(page.getByTestId("up")).toHaveCount(0);
  await page.getByTestId("yki-reading").click();
  await expect(page.getByTestId("up")).toHaveText("Підготовка до YKI");
});

test("what came back today leads the page of its skill and stands on its row; the learning page counts it (UIO-08, COG-11)", async ({ page }) => {
  await page.goto("./");
  await openLearnPage(page);
  await expect(page.getByTestId("nav-speaking")).not.toContainText("на сьогодні");
  await openTile(page, "nav-practice");
  await page.getByRole("button", { name: /Фрази для життя/ }).click();
  await page.getByRole("button", { name: /^Картка 1 / }).click();
  await page.getByRole("textbox").fill("muuttaa");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: /Інакше/ }).click();
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByRole("textbox").fill("Muutin Suomeen viime vuonna.");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Картку збережено/)).toBeVisible();
  await page.clock.setFixedTime(new Date(Date.now() + 2 * 86_400_000));
  await page.goto("./");
  await openLearnPage(page);
  await expect(page.getByTestId("nav-speaking")).toContainText("на сьогодні: 1");
  await expect(page.getByTestId("nav-reading")).not.toContainText("на сьогодні");
  await page.getByTestId("nav-speaking").click();
  await expect(page.getByTestId("skill-now")).toContainText("Повернулося сьогодні");
  await expect(page.getByTestId("skill-now")).toHaveAttribute("data-kind", "practice");
  await expect(page.getByTestId("nav-practice")).toContainText("на сьогодні: 1");
  await page.getByTestId("skill-go").click();
  await expect(page.getByRole("button", { name: /Фрази для життя/ })).toBeVisible();
});

test("settings are one line at the foot of the page and open whole; the task on a phone starts higher (UIO-01, COG-07)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await expect(page.locator("#home-title")).toBeVisible();                              // while the app opens the foot stands higher: a press then misses the line as it moves down
  await expect(page.locator("#theme")).toBeHidden();
  await page.getByTestId("settings").locator("summary").click();
  for (const id of ["#theme", "#contrast", "#font"]) await expect(page.locator(id)).toBeVisible();
  await openTile(page, "nav-mission");
  expect((await page.locator(".prompt[lang=fi]").boundingBox())!.y).toBeLessThan(340);
  const marks = await page.locator(".confidence-set .radio").evaluateAll(els => new Set(els.map(e => Math.round(e.getBoundingClientRect().top))).size);
  expect(marks).toBeLessThanOrEqual(2);                                                 // the optional mark takes a line or two, not three rows
});

test("Back from a task never opens it again: the page of the skill offers the unfinished task first and keeps every other exercise open (COG-11, UIO-08, LEARN-02)", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-writing"); await openList(page, "formal");
  await page.getByRole("button", { name: /Kosteusvaurio epäilyttää/ }).click();
  const box = page.getByLabel(/Твій текст фінською/);
  await box.fill("Hei! Kylpyhuoneessa on läikkä.");
  await page.goBack();
  const now = page.getByTestId("skill-now");
  await expect(page.locator("#skill-title")).toBeVisible();
  await expect(now).toHaveAttribute("data-kind", "unfinished");
  await expect(now.locator("h2 span")).toHaveAttribute("lang", "fi");
  await expect(now).toContainText("Твої відповіді збережено");
  await page.getByTestId("nav-letter").click();                                      // another kind of writing is not held back
  await expect(page.locator("#skill-title")).toHaveCount(0);
  await expect(page.getByTestId("up")).toHaveText("Письмо");
  await page.getByTestId("up").click();
  await goOn(page);
  await expect(box).toHaveValue("Hei! Kylpyhuoneessa on läikkä.");
});

test.describe("a slow connection", () => {
  test.use({ serviceWorkers: "block" });
  test("UX-05 «Мій прогрес» on the learning page: its line comes late, the button stays the same one, so a press that has begun is not lost and the focus stays", async ({ page }) => {
    let open = () => { /* set below */ };
    const held = new Promise<void>(done => { open = done; });
    await page.route(/\/ProgressBoard-[^/]*\.js/, async route => { await held; await route.continue(); });
    await page.goto("./");
    await openLearnPage(page);
    const row = page.getByTestId("nav-progress");
    await expect(row).toBeVisible();
    await row.focus();
    const same = await row.elementHandle(), box = (await row.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    const came = page.waitForResponse(/ProgressBoard-[^/]*\.js/);
    open(); await came;
    await page.waitForTimeout(400);                                                                 // time enough to draw what came
    expect(await same!.evaluate(b => b.isConnected && document.activeElement === b)).toBe(true);
    await page.mouse.up();
    await expect(page.locator("#prog-title")).toBeVisible();
  });
});
