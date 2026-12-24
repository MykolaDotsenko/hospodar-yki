import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";

/**
 * A start or a screen that does not come (MVP-07, UX-04): the learner reads what is happening and has a way on, instead of
 * «Відкриваю…» for ever or an empty page. Seen once in CI on 24.12.2026: Home waited over 5 s for the browser's storage.
 */
test.use({ serviceWorkers: "block" });                                        // the files asked for below go past the offline copy
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => `${v.id}: ${v.nodes[0]?.target}`);
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test("the browser's storage does not answer: after some seconds Home says so, says that nothing was deleted, and «Спробувати ще раз» opens it", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => {                                            // silent on the first visit only
    if (sessionStorage.getItem("e2e-stalled")) return;
    sessionStorage.setItem("e2e-stalled", "1");
    const open = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function (this: IDBFactory, name: string, version?: number) {
      const req = version === undefined ? open.call(this, name) : open.call(this, name, version);
      Object.defineProperty(req, "onsuccess", { configurable: true, get: () => null, set: () => {} });
      return req;
    };
  });
  await page.goto("./");
  await expect(page.getByRole("status")).toHaveText("Відкриваю…");             // an ordinary wait stays one quiet line
  await expect(page.getByRole("button", { name: "Спробувати ще раз" })).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText("Це триває довше, ніж звичайно", { timeout: 15_000 });
  await expect(page.getByRole("status")).toContainText("Нічого не видалено");
  expect(await serious(page)).toEqual([]);
  expect(await fits(page)).toBe(true);
  await page.getByRole("button", { name: "Спробувати ще раз" }).click();
  await expect(page.getByRole("heading", { name: "Що сьогодні робимо?" })).toBeVisible();
});

test("the app's own script does not arrive: after some seconds the page explains the wait, and its link opens the app once the network is back", async ({ browser }) => {
  // A first visit in a browser profile of its own: the shared helpers' scan of the page asks for styles before the stylesheet
  // is here, and the line's delay (@starting-style) then has nothing to start from.
  const { baseURL, storageState } = test.info().project.use;
  const context = await browser.newContext({ baseURL, storageState, viewport: { width: 320, height: 640 }, serviceWorkers: "block" });
  const page = await context.newPage();
  const script = /\/assets\/index-[^/]*\.js$/;
  await page.route(script, route => route.abort());
  await page.goto("./");
  await expect(page.getByRole("status")).toHaveText("Відкриваю…");
  const line = page.getByText("Перше відкриття на повільному зв'язку триває довше");
  await expect(line).toBeHidden();                                            // an ordinary wait stays one quiet line
  await expect(line).toBeVisible({ timeout: 10_000 });
  expect(await serious(page)).toEqual([]);
  expect(await fits(page)).toBe(true);
  await page.unroute(script);
  await page.getByRole("link", { name: "відкрий сторінку ще раз" }).click();
  await expect(page.getByRole("heading", { name: "Що сьогодні робимо?" })).toBeVisible();
  await expect(line).toHaveCount(0);
  await context.close();
});

test("a screen whose file does not arrive: the app stays, names it and offers to try again; the other sections still open", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const file = /\/assets\/ExamScreen-[^/]*\.js$/;
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Що сьогодні робимо?" })).toBeVisible();
  await page.route(file, route => route.abort());
  await page.getByTestId("door-exam").click();
  const heading = page.getByRole("heading", { name: "Розділ не завантажився", level: 1 });
  await expect(heading).toBeFocused();
  await expect(page.locator("main")).toContainText("Збережені відповіді на місці");
  expect(await serious(page)).toEqual([]);
  expect(await fits(page)).toBe(true);
  await page.getByRole("navigation", { name: "Розділи" }).getByRole("button", { name: /Підготовка/ }).click();
  await expect(page.getByRole("heading", { name: "Підготовка до YKI", level: 1 })).toBeVisible();
  await page.getByRole("navigation", { name: "Розділи" }).getByRole("button", { name: /Симуляція/ }).click();
  await page.unroute(file);
  await page.getByRole("button", { name: "Спробувати ще раз" }).click();
  await expect(page.getByRole("heading", { name: "Що сьогодні робимо?" })).toBeVisible();
  await page.getByTestId("door-exam").click();
  await expect(page.getByRole("heading", { name: "Симуляція YKI" })).toBeVisible();
  // Safari keeps a failed <link rel="modulepreload"> over a reload (WebKit bug 270357), and the new try failed there: none is made.
  expect(await page.locator("link[rel=modulepreload]").count()).toBe(0);
});

test("the browser refuses the storage: no tile that leads to an empty page and no «Навчання працює», but the reason, what to check and a new try", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => {                                            // refused on the first visit only
    if (sessionStorage.getItem("e2e-refused")) return;                        // the second one reads as usual
    sessionStorage.setItem("e2e-refused", "1");
    IDBFactory.prototype.open = () => { throw new DOMException("denied", "SecurityError"); };
  });
  await page.goto("./");
  const sections = page.getByRole("navigation", { name: "Розділи" });
  const heading = page.getByRole("heading", { name: "Прогрес не вдалося прочитати", level: 1 });
  await expect(heading).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("нічого не видаляв");
  await expect(page.getByTestId("door-exam")).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
  expect(await fits(page)).toBe(true);
  await expect(page.getByRole("button", { name: "Спробувати ще раз" })).toBeVisible();
  for (const name of [/Вивчення/, /Підготовка/]) {
    await sections.getByRole("button", { name }).click();
    await expect(heading).toBeFocused();
  }
  // The simulation has a store of its own: it opens, and says at once, before the first answer, that nothing is being saved.
  await sections.getByRole("button", { name: /Симуляція/ }).click();
  await expect(page.getByRole("heading", { name: "Симуляція YKI" })).toBeVisible();
  await expect(heading).toHaveCount(0);
  await page.getByRole("button", { name: "Почати коротку" }).click();
  await page.getByRole("button", { name: "Aloita", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("НЕ збережено");
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Що сьогодні робимо?" })).toBeVisible();
});
