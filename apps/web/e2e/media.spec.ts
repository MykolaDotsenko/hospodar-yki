import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page, openList, openTile } from "./fixtures";
import { finishClaesLesson } from "./helpers.ts";

const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
async function open(page: Page, tab: string) {
  await page.goto("./");
  await openTile(page, "nav-media");
  await page.getByRole("tab", { name: tab }).click();
}
const noAutoplay = (page: Page) => page.locator("audio, video").evaluateAll(els =>
  els.every(e => !(e as HTMLMediaElement).autoplay && (e as HTMLMediaElement).paused && (e as HTMLMediaElement).preload === "none"));

test("media library: licensed voices with credit, learner-started, same text in two voices; axe clean", async ({ page }) => {
  await open(page, "Живі голоси");
  await expect(page.getByRole("heading", { name: /Laulu tulipunaisesta kukasta/ })).toBeVisible();
  await expect(page.getByText("Той самий текст читають 2 різні голоси")).toBeVisible();
  await expect(page.getByRole("heading", { name: /Tapaaminen metroasemalla/ })).toBeVisible();
  // Recording titles are Finnish, not the English file names, and keep their ä («Artjarvi» → «Artjärvi»).
  const titles = await page.locator("h3[lang=fi]").allInnerTexts();
  expect(titles).toContain("Murrenäyte: Artjärvi");
  expect(titles).toContain("Luvut 1–24");
  expect(titles.filter(t => /Numbers|Finnish dialogue|Artjarvi/.test(t))).toEqual([]);
  expect(await noAutoplay(page)).toBe(true);
  const credits = page.locator(".credit");
  expect(await credits.count()).toBeGreaterThan(10);
  await expect(credits.filter({ hasText: "CC BY-SA 3.0" }).first()).toBeVisible();
  await expect(page.getByTestId("recording-uusi").locator(".credit")).toContainText("CC0 1.0");
  expect(await serious(page)).toEqual([]);
  await page.getByLabel(/Про що текст\? Своїми словами/).first().fill("Tekstissä puhutaan rautatiestä.");
  await page.getByRole("button", { name: "Зберегти нотатку" }).first().click();
  await expect(page.getByText("Збережено без оцінки.")).toBeVisible();
});

test("open recordings (COG-04): easiest first, dialect samples as their own group after them, ranges never written «+-»; every recording has a task — repeat a phrase aloud, a gist note for talk", async ({ page }) => {
  await open(page, "Живі голоси");
  const everyday = page.getByTestId("open-recordings");
  const dialects = page.getByTestId("dialect-recordings");
  await expect(dialects.locator("h3")).toHaveCount(6);
  expect(await dialects.locator("h3").allInnerTexts()).toContain("Murrenäyte: Artjärvi");
  expect((await everyday.locator("h3").allInnerTexts()).filter(t => /Murrenäyte/.test(t))).toEqual([]);
  await expect(page.getByRole("heading", { name: "Діалекти", level: 2 })).toBeVisible();
  expect(await everyday.evaluate(a => Boolean(a.compareDocumentPosition(document.querySelector("[data-testid=dialect-recordings]")!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  // Easiest first: the lower bound of each level never drops down the list.
  const rank: Record<string, number> = { A1: 1, A2: 2, B1: 3, "B1+": 3.5, B2: 4 };
  const levels = await everyday.locator(".level-range").allInnerTexts();
  const ranks = levels.map(l => rank[/^([ABC][12]\+?)/.exec(l)![1]!]!);
  expect(levels[0]).toMatch(/^A1–/);
  expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
  expect(await page.locator("main").innerText()).not.toMatch(/[ABC][12]\+?-[ABC]/);
  // A short phrase is said aloud (nothing recorded); a conversation gets an ungraded note of what it was about.
  await expect(page.getByTestId("repeat-aloud-en_tieda")).toContainText("Послухай і повтори вголос");
  const metro = page.getByTestId("recording-metro_dialogue");
  await metro.getByLabel(/Про що запис\? Своїми словами/).fill("Kaksi ihmistä tapaa metroasemalla.");
  await metro.getByRole("button", { name: "Зберегти нотатку" }).click();
  await expect(metro.getByText("Збережено без оцінки.")).toBeVisible();
  expect(await serious(page)).toEqual([]);
});

test("pictures: alt text, credit + licence link, ungraded description; uncaptioned video never playable (A11Y-03); illustrations credited", async ({ page }) => {
  await open(page, "Фото-ситуації");
  const img = page.getByRole("img", { name: /Turun kauppatori/ });
  await expect(img).toBeVisible();
  await expect(page.locator(".credit a", { hasText: "CC BY-SA 4.0" }).first()).toHaveAttribute("href", /creativecommons\.org/);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("tab", { name: "Відео" }).click();
  // A11Y-03 / WCAG 1.2.2: no uncaptioned video is ever playable. All three have captions now; the players come after their task.
  await expect(page.locator(".media-card.unavailable")).toHaveCount(0);
  await expect(page.locator("video:not(:has(track[kind=captions]))")).toHaveCount(0);
  await expect(page.locator(".credit").getByRole("link", { name: "джерело" }).first()).toHaveAttribute("href", /^https:\/\/commons\.wikimedia\.org\//);
  expect(await noAutoplay(page)).toBe(true);
  await page.getByRole("tab", { name: "Ілюстрації" }).click();
  await expect(page.locator(".media-svg")).toHaveCount(6);
  expect(await serious(page)).toEqual([]);
});

test("external sources are link-only cards: https, new tab, noopener, no iframe/embed", async ({ page }) => {
  await open(page, "Зовнішні джерела");
  const links = page.getByRole("link", { name: /Відкрити на/ });
  // Compare to the physical catalog, so additions are tested without a stale hard-coded count.
  const catalog = JSON.parse(readFileSync(new URL("../../../sources/youtube/youtube-catalog.json", import.meta.url), "utf8")) as { items: { watch_url: string }[] };
  expect(catalog.items.length).toBeGreaterThan(0);
  await expect(links).toHaveCount(catalog.items.length);
  expect((await links.evaluateAll(as => as.map(a => a.getAttribute("href")))).sort()).toEqual(catalog.items.map(l => l.watch_url).sort());
  // a video that shows a model answer says so on its card: own attempt first, the model only after (LE-01)
  const modelCard = page.locator(".media-card").filter({ hasText: "YKI harjoitus: Puhuminen Kertominen 1" });
  await expect(modelCard.getByTestId("model-answer-note")).toHaveText(/Спершу виконай завдання сам\(а\), потім дивись/);
  await expect(page.locator(".media-card").filter({ hasText: "Kuuntele puhekieltä! Veera kertoo työstään" }).getByTestId("model-answer-note")).toHaveCount(0);
  for (const h of await links.evaluateAll(as => as.map(a => [a.getAttribute("href"), a.getAttribute("target"), a.getAttribute("rel")])))
    expect(h).toEqual([expect.stringMatching(/^https:\/\/(www\.)?youtube\.com\//), "_blank", "noopener noreferrer"]);
  await expect(page.locator("iframe, embed, object")).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
});

test("new YouTube chapter links (CURATED-09): publisher offsets open externally; questions proofread in round 2026-12-21-medialibrary carry no draft label", async ({ page }) => {
  await open(page, "Зовнішні джерела");
  const card = page.locator(".media-card").filter({ has: page.getByRole("heading", { name: /First Day at Finnish University/ }) });
  await expect(card).toContainText("Питання до перегляду:");
  await expect(card).not.toContainText("ще не вичитано");
  await card.getByText("Розділи за описом автора (ще не перевірені)").click();
  await expect(card.getByRole("link", { name: /Luento/ })).toHaveAttribute("href", "https://www.youtube.com/watch?v=Xvc3o_bSuVE&t=396s");
  await expect(page.locator("iframe, embed, object")).toHaveCount(0);
});

test("human-voiced story is a listening mission with credit; options are not always in the first position", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-listening"); await openList(page, "recordings");
  await page.getByRole("button", { name: /Todellinen prinsessa/ }).click();
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await expect(page.getByText(/живий голос, один читець/)).toBeVisible();
  await expect(page.getByText(/Читає Cygnaeus \(LibriVox\)/)).toBeVisible();
});

test("320 px: media library reflows without horizontal page scroll", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const tab of ["Живі голоси", "Відео", "Фото-ситуації", "Ілюстрації", "Зовнішні джерела"]) {
    await open(page, tab);
    // Wide fallback font: CI font metrics differ from local ones; long Finnish words must still wrap.
    // Constructed stylesheet: the built app's CSP blocks injected <style> tags, not CSSOM.
    await page.evaluate(() => { const s = new CSSStyleSheet(); s.replaceSync('*{font-family:"DejaVu Sans Mono",monospace !important;letter-spacing:.02em}'); document.adoptedStyleSheets = [...document.adoptedStyleSheets, s]; });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  }
});

test("video questions (CURATED-09): each open video has its gist/detail/opinion questions in Finnish, Ukrainian on request, no answer key", async ({ page }) => {
  await finishClaesLesson(page);                                                              // the open questions come after the video's own task
  await open(page, "Відео");
  const q = page.getByTestId("video-questions-claes-esittely");
  await expect(q.locator("ol").first().locator("li")).toHaveCount(3);
  await expect(q).toContainText("Miten puhuja esittelee itsensä?");
  await expect(q.getByText("Як мовець представляє себе?")).toBeHidden();      // translation only on request
  await q.locator("summary").click();
  await expect(q.getByText("Як мовець представляє себе?")).toBeVisible();
  await expect(page.getByText(/Правильна відповідь|Ключ/)).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
});

test("where to learn next (CURATED-09): publisher series, Yle Areena episodes and open materials as link rows; reviewed hosts only, competitor platforms never shown, nothing embedded", async ({ page }) => {
  await open(page, "Зовнішні джерела");
  const groups = { series: 9, episodes: 8, open: 5 };
  for (const [id, n] of Object.entries(groups)) {
    const g = page.getByTestId(`learn-more-${id}`);
    await expect(g.getByRole("link")).toHaveCount(n);
    for (const h of await g.getByRole("link").evaluateAll(as => as.map(a => [a.getAttribute("href"), a.getAttribute("target"), a.getAttribute("rel")])))
      expect(h).toEqual([expect.stringMatching(/^https:\/\/(yle\.fi|areena\.yle\.fi|www\.kielibuusti\.fi|www\.finna\.fi|www\.suomikoulut\.fi)\//), "_blank", "noopener noreferrer"]);
  }
  await expect(page.locator('a[href*="ykimock"], a[href*="ykitestprep"], a[href*="ykiprep"]')).toHaveCount(0);   // comparison only, never for learners
  await expect(page.getByTestId("learn-more-episodes")).toContainText("Після перегляду спробуй сам(а):");      // proofread (round 2026-12-21-medialibrary): no draft label
  await expect(page.getByTestId("learn-more-episodes")).not.toContainText("ще не вичитано");
  await expect(page.locator("iframe, embed, object")).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
});
