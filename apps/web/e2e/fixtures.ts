/**
 * Every E2E test runs with one standing check (A11Y, WCAG 2.2 SC 3.1.2 Language of Parts): Ukrainian text is never
 * marked as Finnish. A screen reader would read «У сценарії:» with Finnish pronunciation, and Finlandica, which has no
 * Cyrillic, would hand the words to a fallback face. The page reports each Cyrillic text node whose nearest `lang` is
 * Finnish as soon as it appears, across reloads, and the test fails with the list at the end.
 * The other way round too: Finnish quoted in Ukrainian prose — «monta päivää», «(ilmoitustaulu)» — must sit in a
 * `lang="fi"` element (see `ui/UkWithFi.tsx`), or a screen reader reads it with Ukrainian pronunciation.
 *
 * And a second one (CURATED-09, owner decision 20.12.2026): every unit a learner opens is proofread, so no task may stand
 * under «Чернетка: ще не вичитано мовним редактором». A screen that hands the note a wrapper instead of the unit would
 * call proofread content a draft. A bank with a really unproofread unit fails here until its editor round.
 */
import { test as base, expect, type Page } from "@playwright/test";
export * from "@playwright/test";

/**
 * What the browser itself said, printed only when a test fails (e2e/reporters/print-failure-context.ts). CI keeps no trace,
 * and an app that never started looks the same on the page whether its script was refused, broken or slow.
 */
const BROWSER_LINES = 60;
/** The last presses as the page received them: a click that «did nothing» was cancelled, went to another place, or never came. */
const recordPresses = () => {
  const w = window as unknown as { __presses: { at: number; y: number; box: string; name: string; e: MouseEvent }[] };
  w.__presses = [];
  const name = (t: EventTarget | null) => t instanceof Element ? `${t.tagName.toLowerCase()} «${(t.closest("button, a, label")?.textContent ?? t.textContent ?? "").trim().slice(0, 30)}»` : String(t);
  const box = (t: EventTarget | null) => { if (!(t instanceof Element)) return ""; const b = t.getBoundingClientRect(); return `${Math.round(b.left)},${Math.round(b.top)} ${Math.round(b.width)}×${Math.round(b.height)}`; };
  for (const kind of ["pointerdown", "pointerup", "click", "focusin"]) window.addEventListener(kind, e => {
    w.__presses.push({ at: performance.now(), y: scrollY, box: box(e.target), name: name(e.target), e: e as MouseEvent });
    if (w.__presses.length > 24) w.__presses.shift();
  }, true);
};
const presses = (page: Page) => page.evaluate(() => (window as unknown as { __presses: { at: number; y: number; box: string; name: string; e: PointerEvent }[] }).__presses
  .map(p => `${Math.round(p.at)} ms ${p.e.type} ${p.name} box ${p.box}, page at ${Math.round(p.y)}${p.e.type === "focusin" ? "" : `, at ${Math.round(p.e.clientX)},${Math.round(p.e.clientY)} ${p.e.pointerType ?? ""} count ${p.e.detail}${p.e.defaultPrevented ? " CANCELLED" : ""}`}`));
const appState = (page: Page) => page.evaluate(async () => {
  const files = [...document.querySelectorAll<HTMLScriptElement | HTMLLinkElement>("script[src], link[rel=modulepreload], link[rel=stylesheet]")].map(e => "src" in e ? e.src : e.href);
  const seen = new Map((performance.getEntriesByType("resource") as PerformanceResourceTiming[]).map(e => [e.name, e]));
  const name = (u: string) => u.split("/").pop();
  const again = await Promise.all(files.map(u => fetch(u, { signal: AbortSignal.timeout(3000) }).then(async r => `${r.status}/${(await r.arrayBuffer()).byteLength}`, e => String(e))));
  const caches_ = await Promise.all((await caches.keys()).map(async k => `${k}: ${(await (await caches.open(k)).keys()).length}`));
  return [`document ${document.readyState}, controller ${navigator.serviceWorker?.controller?.state ?? "none"}, ${caches_.join(", ") || "no caches"}`,
    ...files.map((u, i) => { const e = seen.get(u); return `${name(u)}: ${e ? `status ${e.responseStatus}, ${e.decodedBodySize} bytes, ${Math.round(e.startTime)}–${Math.round(e.responseEnd)} ms` : "not requested"}; fetched again ${again[i]}`; })];
});

export const test = base.extend<{ languageOfParts: void; browserLog: void }>({
  browserLog: [async ({ context }, use, info) => {
    const log: string[] = [], at = Date.now(), say = (s: string) => { log.push(`${((Date.now() - at) / 1000).toFixed(1)} s · ${s.slice(0, 300)}`); };
    await context.addInitScript(recordPresses);
    context.on("requestfailed", q => say(`request failed: ${q.url()} ${q.failure()?.errorText ?? ""}`));
    context.on("console", m => { if (m.type() === "error" || m.type() === "warning") say(`console ${m.type()}: ${m.text()}`); });
    context.on("weberror", e => say(`page error: ${e.error().message}`));
    // When each opening began, was drawn and ended: a page that stops answering tells nothing itself (Chromium and WebKit in CI, 29.12.2026).
    context.on("page", p => {
      p.on("framenavigated", f => { if (f === p.mainFrame()) say(`opened: ${f.url()}`); });
      p.on("domcontentloaded", () => say("document read")); p.on("load", () => say("page loaded")); p.on("crash", () => say("the page crashed"));
    });
    await use();
    if (info.status === info.expectedStatus) return;
    const open = context.pages()[0];
    const late = new Promise<string[]>(done => { setTimeout(() => done(["the page did not answer"]), 5000); });
    const state = open ? await Promise.race([Promise.all([appState(open), presses(open)]).then(x => x.flat()).catch(e => [String(e)]), late]) : ["no page open"];
    await info.attach("browser-log", { contentType: "text/plain", body: [...state, ...log.slice(-BROWSER_LINES)].join("\n") });
  }, { auto: true }],
  languageOfParts: [async ({ context }, use) => {
    const found = new Set<string>(), drafts = new Set<string>();
    await context.exposeBinding("__draftNote", (_src, s: string) => { drafts.add(s); });
    await context.exposeBinding("__ukUnderFi", (_src, s: string) => { found.add(s); });
    await context.addInitScript(() => {
      const report = (window as unknown as { __ukUnderFi: (s: string) => void }).__ukUnderFi;
      let queued = false;
      const unmarkedFi = (text: string) =>
        /«([^«»\u0400-\u04FF]*[a-zäöå]{2,}[^«»\u0400-\u04FF]*)»/.test(text) ||
        (/[\u0400-\u04FF]/.test(text) && /\(([a-zäöå][a-zäöå-]{2,}(?: [a-zäöå][a-zäöå-]{2,})?)\)/.test(text));
      const scan = () => {
        queued = false;
        for (const note of Array.from(document.querySelectorAll("p.draft-note[data-trust-note]")))
          if (note.textContent?.startsWith("Чернетка:")) (window as unknown as { __draftNote: (s: string) => void }).__draftNote(`${document.querySelector("h1")?.textContent ?? "?"} · ${note.textContent}`);
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
        for (let el = w.currentNode as Element | null; el; el = w.nextNode() as Element | null) {
          if (el.closest("script,style,textarea")) continue;                       // a textarea holds the learner's own text
          const owner = el.closest("[lang]") as HTMLElement | null;
          const inFi = !!owner && owner.lang.toLowerCase().startsWith("fi");
          // React writes «a{b}c» as adjacent text nodes: read each run of neighbouring text nodes as one string.
          let run = "";
          const flush = () => {
            const text = run.trim(); run = "";
            if (!text) return;
            if (inFi && /[\u0400-\u04FF]/.test(text)) report(`<${owner!.tagName.toLowerCase()} lang="${owner!.lang}">: «${text.slice(0, 80)}»`);
            if (!inFi && unmarkedFi(text)) report(`unmarked Finnish in <${el!.tagName.toLowerCase()}>: «${text.slice(0, 80)}»`);
          };
          for (const n of Array.from(el.childNodes)) { if (n.nodeType === Node.TEXT_NODE) run += n.textContent ?? ""; else flush(); }
          flush();
        }
      };
      const queue = () => { if (!queued) { queued = true; requestAnimationFrame(scan); } };
      const start = () => { scan(); new MutationObserver(queue).observe(document.body, { subtree: true, childList: true, characterData: true }); };
      if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
    });
    await use();
    expect([...found], "Language of parts (WCAG 3.1.2): Ukrainian marked lang=\"fi\", or Finnish quoted in Ukrainian left unmarked").toEqual([]);
    expect([...drafts], "A task shown as an unproofread draft: hand TrustNote the stored unit, or proofread the unit").toEqual([]);
  }, { auto: true }],
});
/** From the exam set-up to the first task: the Finnish instructions, then «Aloita» (EXAM-05). */
/** A new learner who has only passed the first page (the preview servers of both builds): no goals, no answers. */
export const PAST_FIRST_PAGE = { cookies: [], origins: ["http://127.0.0.1:4173", "http://127.0.0.1:4174"].map(origin => ({ origin, localStorage: [{ name: "hospodar-yki:web:about-seen", value: "yes" }] })) };

export async function startRehearsal(page: Page) {
  await ownSettings(page);
  await page.getByRole("button", { name: /Ohjeet/ }).click();
  await expect(page.getByRole("heading", { name: "Ohjeet", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Aloita", exact: true }).click();
}
/** From Home (or from the learning page itself) to a learning screen: the tiles live behind «01 · Вивчення фінської». */
export async function openLearnPage(page: Page) {
  const list = page.locator("#learn-title"), door = page.getByTestId("door-learn");
  await expect(list.or(door).first()).toBeVisible({ timeout: 10_000 });
  if (!(await list.isVisible())) { await door.click(); await expect(list).toBeVisible(); }
}
/** Exercises that stand on the page of their skill, not on the learning page itself (src/content/skillKinds.ts). */
const ON_SKILL: Record<string, string> = Object.fromEntries(Object.entries({
  reading: ["library", "longread", "real"], listening: ["sounds", "voices", "scenes", "media", "external"], speaking: ["practice", "pictures"], grammar: ["rules", "mission", "meaning", "discovery", "workshop"],
}).flatMap(([skill, ids]) => ids.map(id => [`nav-${id}`, skill])));
/** Checks that stand in «Мій прогрес». */
const ON_PROGRESS = ["nav-base", "nav-diagnostic"];
/** Brings the row of an exercise on the screen, the way a learner gets there. */
export async function showTile(page: Page, testId: string) {
  await openLearnPage(page);
  const skill = ON_SKILL[testId];
  if (ON_PROGRESS.includes(testId)) { await page.getByTestId("nav-progress").click(); await expect(page.getByTestId(testId)).toBeVisible(); }
  if (skill) { await page.getByTestId(`nav-${skill}`).click(); await expect(page.locator("#skill-title")).toBeVisible(); }
}
export async function openTile(page: Page, testId: string) {
  await showTile(page, testId);
  await page.getByTestId(testId).click();
}
/** Theme, contrast, font, the guide and the ä ö row stand folded at the foot of every page. */
export async function openSettings(page: Page) { await page.getByTestId("settings").evaluate(d => { (d as HTMLDetailsElement).open = true; }); }
/** Opens one long list from the page of its skill: «Аудіозаписи», «Діалоги», «Офіційне повідомлення»… */
export async function openList(page: Page, kind: string) { await page.getByTestId(`nav-${kind}`).click(); await expect(page.locator("#list-title")).toBeVisible(); }
/** The page of a skill offers the unfinished task first; this goes on with it. */
export async function goOn(page: Page) { await page.locator('[data-testid="skill-now"][data-kind="unfinished"]').getByTestId("skill-go").click(); }
/** What the row of an exercise says (or does not say); leaves the page on Home. */
export async function tileSays(page: Page, testId: string, text: string | RegExp) {
  await showTile(page, testId); await expect(page.getByTestId(testId)).toContainText(text); await page.locator("header .brand").click();
}
export async function tileSilentOn(page: Page, testId: string, text: string | RegExp) {
  await showTile(page, testId); await expect(page.getByTestId(testId)).toBeAttached(); await expect(page.getByTestId(testId)).not.toContainText(text); await page.locator("header .brand").click();
}
/** «03 · Симуляція YKI» from Home. On the set-up the learner's own settings are opened: most tests choose a set or a rule. */
export async function openExam(page: Page) { await page.getByTestId("door-exam").click(); await ownSettings(page); }
/** Opens «Налаштувати самостійно» when the set-up is on the screen (not in an attempt or on the results). */
export async function ownSettings(page: Page) {
  await page.locator("section.exam:not([aria-busy]) :is(h1, h2)").first().waitFor({ timeout: 10_000 });
  const own = page.getByTestId("exam-own");
  if (await own.count() && !(await own.evaluate(d => (d as HTMLDetailsElement).open))) await own.locator("summary").first().click();
}
export { expect };

/** «Мій прогрес» from the page the learner is on, with the older sections («Докладно») unfolded (DEC-09). */
export async function openProgressDetails(page: Page) {
  await page.getByRole("button", { name: /Мій прогрес/ }).first().click();
  await page.getByTestId("progress-more").locator("summary").first().click();
}
