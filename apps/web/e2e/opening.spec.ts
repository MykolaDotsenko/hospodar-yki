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

test("the app's own script does not arrive: after some seconds the page explains the wait, and its link opens the app once the network is back", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const script = /\/assets\/index-[^/]*\.js$/;
  await page.route(script, route => route.abort());
  await page.goto("./");
  await expect(page.getByRole("status")).toHaveText("Відкриваю…");
  const line = page.getByText("Перше відкриття на повільному зв'язку триває довше");
  await expect(line).toBeVisible({ timeout: 10_000 });
  expect(await serious(page)).toEqual([]);
  expect(await fits(page)).toBe(true);
  await page.unroute(script);
  await page.getByRole("link", { name: "відкрий сторінку ще раз" }).click();
  await expect(page.getByRole("heading", { name: "Що сьогодні робимо?" })).toBeVisible();
  await expect(line).toHaveCount(0);
});

test("one of the app's files is interrupted on the way: the page opens itself once more and Home comes; if that fails too, it stops and explains", async ({ page }) => {
  const file = /\/assets\/dialogues-[^/]*\.js$/;                              // a file the app cannot start without
  const line = page.getByText("Перше відкриття на повільному зв'язку триває довше");
  let asked = 0, broken = 1;
  await page.route(file, route => { asked++; return broken-- > 0 ? route.abort() : route.continue(); });
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Що сьогодні робимо?" })).toBeVisible();
  expect(asked).toBe(2);
  expect(await page.evaluate(() => sessionStorage.length)).toBe(0);            // the next start has its own second try
  asked = 0; broken = Infinity;
  await page.goto("./");
  await expect(line).toBeVisible();
  await page.waitForTimeout(1000);
  expect(asked).toBe(2);                                                       // once, never in a loop
  await expect(page.getByRole("status")).toHaveText("Відкриваю…");
});

test("the app's script is only slow: one quiet line, then the explanation, and no opening of its own accord", async ({ page }) => {
  let go = () => {}, opened = 0;
  const wait = new Promise<void>(done => { go = done; });
  await page.route(/\/assets\/index-[^/]*\.js$/, async route => { await wait; await route.continue(); });
  page.on("request", r => { if (r.isNavigationRequest()) opened++; });
  await page.goto("./", { waitUntil: "commit" });
  const line = page.getByText("Перше відкриття на повільному зв'язку триває довше");
  await expect(page.getByRole("status")).toHaveText("Відкриваю…");
  // The small file runs first and is not async: WebKit may hold an async script back until the app's own script has come.
  expect(await page.locator("script[src]").evaluateAll(all => all.map(x => `${(x as HTMLScriptElement).src.match(/assets\/([a-z-]+?)-[\w-]{8}\.js/)?.[1]}${(x as HTMLScriptElement).async && (x as HTMLScriptElement).type !== "module" ? " async" : ""}`))).toEqual(["late-line", "index"]);
  await expect(line).toBeHidden();                                            // an ordinary wait stays one quiet line
  await expect(line).toBeVisible({ timeout: 10_000 });
  go();
  await expect(page.getByRole("heading", { name: "Що сьогодні робимо?" })).toBeVisible();
  expect(opened).toBe(1);
});

test("the letters of the first screens arrive while the app opens, so no heading changes its number of lines under the learner's finger", async ({ page }) => {
  let go = () => {};
  const wait = new Promise<void>(done => { go = done; }), came = new Set<string>();
  page.on("requestfinished", r => { const face = r.url().match(/\/assets\/(arsenal-cyrillic-700|finlandica-latin-wght)-/)?.[1]; if (face) came.add(face); });
  await page.route(/\/assets\/index-[^/]*\.js$/, async route => { await wait; await route.continue(); });
  await page.goto("./", { waitUntil: "commit" });
  await expect(page.getByRole("status")).toHaveText("Відкриваю…");
  await expect.poll(() => [...came].sort()).toEqual(["arsenal-cyrillic-700", "finlandica-latin-wght"]);   // the app's own script is still on its way
  await expect(page.locator(".first-letters")).toBeHidden();                    // for the browser, not for the learner
  go();
  await expect(page.getByRole("heading", { name: "Що сьогодні робимо?" })).toBeVisible();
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

// WebKit in CI, 02.01.2027: the learning page was drawn from what Home had read, went back to «Відкриваю…» while it read
// the unfinished lesson itself, and came a second time; the heading that already had the focus was gone with the first one.
test("a page opened from Home is drawn once: no step back to «Відкриваю…», and its heading has the focus", async ({ page }) => {
  await page.goto("./");
  await expect(page.locator(".today")).toBeVisible();
  await page.evaluate(() => {
    const w = window as unknown as { drawn: number };
    w.drawn = 0;
    new MutationObserver(all => { for (const r of all) for (const n of r.addedNodes) if (n instanceof Element && (n.matches("#learn-title") || n.querySelector("#learn-title"))) w.drawn++; })
      .observe(document.getElementById("main")!, { subtree: true, childList: true });
  });
  await page.getByTestId("door-learn").press("Enter");
  await expect(page.locator("#learn-title")).toBeFocused();
  await page.evaluate(() => new Promise(done => setTimeout(done, 1000)));      // the unfinished lesson is read by now, or given up after 0.8 s
  await expect(page.locator("#learn-title")).toBeFocused();
  expect(await page.evaluate(() => (window as unknown as { drawn: number }).drawn)).toBe(1);
});
