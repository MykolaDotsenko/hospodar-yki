/**
 * Every E2E test runs with one standing check (A11Y, WCAG 2.2 SC 3.1.2 Language of Parts): Ukrainian text is never
 * marked as Finnish. A screen reader would read «У сценарії:» with Finnish pronunciation, and Finlandica, which has no
 * Cyrillic, would hand the words to a fallback face. The page reports each Cyrillic text node whose nearest `lang` is
 * Finnish as soon as it appears, across reloads, and the test fails with the list at the end.
 */
import { test as base, expect } from "@playwright/test";
export * from "@playwright/test";

export const test = base.extend<{ languageOfParts: void }>({
  languageOfParts: [async ({ context }, use) => {
    const found = new Set<string>();
    await context.exposeBinding("__ukUnderFi", (_src, s: string) => { found.add(s); });
    await context.addInitScript(() => {
      const report = (window as unknown as { __ukUnderFi: (s: string) => void }).__ukUnderFi;
      let queued = false;
      const scan = () => {
        queued = false;
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n = w.nextNode(); n; n = w.nextNode()) {
          const text = (n.textContent ?? "").trim();
          if (!/[\u0400-\u04FF]/.test(text)) continue;
          const owner = n.parentElement?.closest("[lang]") as HTMLElement | null;
          if (owner && owner.lang.toLowerCase().startsWith("fi")) report(`<${owner.tagName.toLowerCase()} lang="${owner.lang}">: «${text.slice(0, 80)}»`);
        }
      };
      const queue = () => { if (!queued) { queued = true; requestAnimationFrame(scan); } };
      const start = () => { scan(); new MutationObserver(queue).observe(document.body, { subtree: true, childList: true, characterData: true }); };
      if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
    });
    await use();
    expect([...found], "Ukrainian text inside an element marked lang=\"fi\" (WCAG 3.1.2)").toEqual([]);
  }, { auto: true }],
});
export { expect };
