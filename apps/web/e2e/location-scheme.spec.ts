import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";
import { brokenWords, openLearn } from "./helpers.ts";

/** UIO-06: one meaningful picture of a place (in / out of / into), on request after the first attempt, with a static table. */
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => `${v.id}: ${v.nodes.map(n => n.target.join(" ")).join(", ")}`);

test("UIO-06 location scheme: only after the first attempt, on request; choose a relation to see it; same content as a static table; never in the new situation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await openLearn(page);
  await expect(page.locator(".location-scheme")).toHaveCount(0);                          // nothing before the own answer
  await page.getByLabel("Впиши пропущену форму фінською").fill("kirjastoon");
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByText("Правильно з першої спроби.")).toBeVisible();

  const scheme = page.locator("details.location-scheme");
  await expect(scheme).toHaveCount(1);
  await expect(scheme).not.toHaveAttribute("open", "");                                   // on request, not pushed
  const marker = () => scheme.locator("summary").evaluate(e => getComputedStyle(e, "::before").content);
  expect(await marker()).toMatch(/▶/);                                                    // it looks openable (a flex summary loses the default one)
  await scheme.locator("summary").focus();
  await page.keyboard.press("Enter");                                                     // keyboard opens it
  expect(await marker()).toMatch(/▼/);
  await expect(page.getByRole("img", { name: /mihin\? куди\?/ })).toBeVisible();          // the task's own relation first
  await expect(page.locator("figcaption")).toContainText("kirjastoon");
  await expect(page.getByRole("button", { name: /куди\?/ })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: /звідки\?/ }).click();
  await expect(page.locator("svg[data-relation=from]")).toBeVisible();
  await expect(page.getByRole("img", { name: /mistä\? звідки\?/ })).toBeVisible();
  await expect(page.locator("figcaption")).not.toContainText("kirjastoon");

  const table = page.getByRole("table", { name: "Те саме таблицею" });                    // equivalent static content
  await expect(table.getByRole("row")).toHaveCount(4);
  for (const t of ["missä?", "mistä?", "mihin?", "-ssa / -ssä", "-sta / -stä", "-Vn / -hVn / -seen"]) await expect(table).toContainText(t);
  await expect(table.locator('tr[aria-current="true"]')).toContainText("kirjastoon");
  // No motion anywhere in the picture.
  expect(await page.locator(".location-scheme svg, .location-scheme svg *").evaluateAll(els =>
    els.every(e => { const s = getComputedStyle(e); return s.animationName === "none" && (parseFloat(s.transitionDuration) || 0) === 0; }))).toBe(true);
  expect(await serious(page)).toEqual([]);

  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await expect(page.getByLabel(/Твоє власне речення/)).toBeVisible();
  await expect(page.locator(".location-scheme")).toHaveCount(0);                          // the new situation hides it (R7-06)
});

test("UIO-06 at 320 px: the scheme and its table fit without horizontal scroll — and without splitting a Finnish form or an ending between lines", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("./");
  await openLearn(page);
  await page.getByLabel("Впиши пропущену форму фінською").fill("kirjastoon");
  await page.getByRole("button", { name: "Перевірити" }).click();
  await page.locator("details.location-scheme summary").click();
  await expect(page.getByRole("table", { name: "Те саме таблицею" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  // Fitting by breaking words is no fit: «mih/in?», «kirjasto/on», «-ssa / -/ssä» read like morpheme boundaries.
  expect(await brokenWords(page, ".location-table")).toEqual([]);
  const table = page.getByRole("table", { name: "Те саме таблицею" });
  await expect(table.locator('tr[aria-current="true"]')).toContainText("у цьому реченні: kirjastoon");
  const box = page.locator(".table-scroll");
  expect(await box.evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1);       // at 100 % text the table fits its own box too («Закінчення» was cut by 10 px)
  await expect(box).not.toHaveAttribute("tabindex");                                           // it fits: no extra tab stop
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });            // 200 % text: the table may scroll in its box, never the page
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  expect(await brokenWords(page, ".location-table")).toEqual([]);
  // WCAG 2.1.1: a box that scrolls must scroll without a mouse — now a named region in the tab order; the arrow keys move it.
  const region = page.getByRole("region", { name: /Те саме таблицею/ });
  await expect(region).toHaveAttribute("tabindex", "0");
  await region.focus();
  await expect(region).toBeFocused();
  for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowRight");
  await expect.poll(() => region.evaluate(e => e.scrollLeft)).toBeGreaterThan(0);
  expect(await serious(page)).toEqual([]);                                                     // scrollable-region-focusable among them
});
