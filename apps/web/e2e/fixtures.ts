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

export const test = base.extend<{ languageOfParts: void }>({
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
export async function startRehearsal(page: Page) {
  await page.getByRole("button", { name: /Ohjeet/ }).click();
  await expect(page.getByRole("heading", { name: "Ohjeet", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Aloita", exact: true }).click();
}
export { expect };
