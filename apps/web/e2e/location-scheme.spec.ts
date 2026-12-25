import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, openTile } from "./fixtures";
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
  await expect(table.getByRole("row")).toHaveCount(9);                                    // head + two series, each a title row and three relations
  for (const t of ["missä?", "mistä?", "mihin?", "-ssa / -ssä", "-sta / -stä", "-Vn / -hVn / -seen", "-lla / -llä", "-lta / -ltä", "-lle"]) await expect(table).toContainText(t);
  await expect(table.locator("tbody[data-series=inner]")).toContainText("Усередині чогось");
  await expect(table.locator("tbody[data-series=outer]")).toContainText("На поверхні, на відкритому місці");
  await expect(table.locator('tr[aria-current="true"]')).toHaveCount(1);                  // the own form sits in one row only: its series, its relation
  await expect(table.locator('tbody[data-series=inner] tr[aria-current="true"]')).toContainText("kirjastoon");
  await expect(page.locator("svg[data-series=inner]")).toBeVisible();                     // a house for an inner case
  await expect(page.getByTestId("location-note")).toContainText("asemalla, torilla, pysäkillä");   // which series a place takes is often lexical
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

/** Майстерня → «Де, звідки, куди»: a fresh learner meets inessiivi, elatiivi, illatiivi, adessiivi and then ablatiivi (the forms go round). */
async function finishMission(page: Page, answer: string) {
  await page.getByLabel("Впиши пропущену форму фінською").fill(answer);
  await page.getByRole("button", { name: "Перевірити" }).click();
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await page.getByLabel(/Твоє власне речення/).fill("Menen kotiin.");
  await page.getByRole("button", { name: "Зберегти місію" }).click();
  await expect(page.getByText(/Збережено на цьому пристрої/)).toBeVisible();
  await page.getByRole("button", { name: "До майстерні слабких місць" }).click();
  await expect(page.getByRole("heading", { name: "Майстерня слабких місць", level: 1 })).toBeVisible();
}

test("UIO-06 outer cases: a place task in -lla/-lta/-lle gets a platform, not a house — on / off / onto, the own form in the outer rows of the table; a means («bussilla») gets no picture", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("./");
  await expect(page.locator(".today")).toBeVisible();
  await openTile(page, "nav-workshop");
  const open = () => page.getByTestId("workshop-location").click();
  const prompt = page.locator(".prompt[lang=fi]");
  // interleaving-grammar: the workshop never serves the form just practised again while another form has a new task.
  for (const [word, key] of [["(koulu)", "koulussa"], ["(kauppa)", "kaupasta"], ["(kirjasto)", "kirjastoon"]] as const) {
    await open();
    await expect(prompt).toContainText(word);
    await finishMission(page, key);
  }
  await open();
  await expect(prompt).toContainText("(bussi)");                                          // adessive of means: not a place
  await page.getByLabel("Впиши пропущену форму фінською").fill("bussilla");
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByText("Правильно з першої спроби.")).toBeVisible();
  await expect(page.locator(".location-scheme")).toHaveCount(0);                          // no platform for «на автобусі»
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await page.getByLabel(/Твоє власне речення/).fill("Menen kotiin.");
  await page.getByRole("button", { name: "Зберегти місію" }).click();
  await page.getByRole("button", { name: "До майстерні слабких місць" }).click();

  await open();
  await expect(prompt).toContainText("(pöytä)");                                          // «Ota avaimet ___ (pöytä).»
  await expect(page.locator(".location-scheme")).toHaveCount(0);                          // nothing before the own answer
  await expect(page.locator("main")).not.toContainText("звідки?");                        // the meaning of the form is not given away either
  await page.getByLabel("Впиши пропущену форму фінською").fill("pöydästä");               // the inner case: the very confusion the scheme is for
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.locator(".location-scheme")).toHaveCount(0);                          // not during the own repair
  await page.getByLabel("Впиши пропущену форму фінською").fill("pöydältä");
  await page.getByRole("button", { name: "Перевірити ще раз" }).click();
  await expect(page.locator(".meaning-first")).toContainText("рух із місця: звідки?");

  const scheme = page.locator("details.location-scheme");
  await expect(scheme).not.toHaveAttribute("open", "");
  await scheme.locator("summary").click();
  const svg = page.locator("svg[data-series=outer]");
  await expect(svg).toBeVisible();
  await expect(svg).toHaveAttribute("data-relation", "from");                             // the task's own relation first
  await expect(page.getByRole("img", { name: /mistä\? звідки\? — з поверхні.*pöydältä/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /звідки\?/ })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: /куди\?/ }).click();
  await expect(svg).toHaveAttribute("data-relation", "into");
  await expect(page.getByRole("img", { name: /mihin\? куди\? — на поверхню/ })).toBeVisible();
  await expect(page.locator("figcaption")).not.toContainText("pöydältä");                 // the own form belongs to its own relation only
  const table = page.getByRole("table", { name: "Те саме таблицею" });
  await expect(table.locator('tr[aria-current="true"]')).toHaveCount(1);
  await expect(table.locator('tbody[data-series=outer] tr[aria-current="true"]')).toContainText("у цьому реченні: pöydältä");
  await expect(table.locator('tbody[data-series=outer] tr[aria-current="true"]')).toContainText("mistä?");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  expect(await brokenWords(page, ".location-table")).toEqual([]);
  expect(await page.locator(".location-scheme svg, .location-scheme svg *").evaluateAll(els =>
    els.every(e => { const s = getComputedStyle(e); return s.animationName === "none" && (parseFloat(s.transitionDuration) || 0) === 0; }))).toBe(true);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await expect(page.locator(".location-scheme")).toHaveCount(0);                          // the new situation hides it (R7-06)
});

test("SENS-08 one short motion on the learner's press: a mark goes into the place once, or out of it, and is gone; nothing moves by itself, and the still picture, words and table are the same without it — no button with reduced motion, in the calm view or where nothing moves", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("./");
  await openLearn(page);
  await page.getByLabel("Впиши пропущену форму фінською").fill("kirjastoon");
  await page.getByRole("button", { name: "Перевірити" }).click();
  const scheme = page.locator("details.location-scheme"), mark = scheme.locator("[data-traveller]"), show = scheme.getByRole("button", { name: "Показати рух" });
  await scheme.locator("summary").click();
  await expect(show).toBeVisible();
  const running = () => page.evaluate(() => document.getAnimations().filter(a => a.playState === "running" && (a.effect as KeyframeEffect).target instanceof SVGElement).length);
  expect(await running()).toBe(0);                                                        // nothing moves by itself
  const words = await scheme.innerText(), still = await scheme.locator("svg").innerHTML();
  const box = () => mark.evaluate(e => e.getBoundingClientRect().x);
  await show.click();
  await show.click();                                                                     // a double press: one mark, from the start
  await expect(mark).toHaveCount(1);
  const start = await box();
  await expect.poll(box).toBeGreaterThan(start + 20);                                     // into the place, from the left
  await expect(mark).toHaveCount(0);                                                      // once, then only the still picture
  expect(await scheme.locator("svg").innerHTML()).toBe(still);
  expect(await scheme.innerText()).toBe(words);
  await page.getByRole("button", { name: /звідки\?/ }).click();
  await show.focus();
  await page.keyboard.press("Enter");
  await expect(mark).toHaveCount(1);
  await expect(mark).toHaveCount(0);
  await expect(show).toBeFocused();
  await page.getByRole("button", { name: /^де\?/ }).click();
  await expect(show).toHaveCount(0);                                                      // «де» — nothing goes anywhere
  await page.getByRole("button", { name: /куди\?/ }).click();
  await page.getByRole("button", { name: "Спокійний режим" }).click();
  await expect(show).toHaveCount(0);
  await page.getByRole("button", { name: "Спокійний режим" }).click();
  await expect(show).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: /звідки\?/ }).click();
  await expect(show).toHaveCount(0);
  await expect(page.getByRole("img", { name: /mistä\? звідки\?/ })).toBeVisible();
});
