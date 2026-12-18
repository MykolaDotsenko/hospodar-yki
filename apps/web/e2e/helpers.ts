import { expect, type Page } from "@playwright/test";

/**
 * Open the LEARN cloze mission from Home. Home re-lays out once the stored progress has loaded (`.today` appears);
 * a click sent before that layout shift can land on another button (seen on CI Firefox). Always wait for Home first.
 */
export async function openLearn(page: Page) {
  await expect(page.locator(".today")).toBeVisible();
  await page.getByRole("button", { name: /Навчання/ }).click();
}

/** S2 reviewer workspace: pass the learner warning first (it shows keys to every task). */
export async function openReviewer(page: Page) {
  await page.goto("./#review");
  await page.getByRole("button", { name: "Я рецензент(ка) — відкрити" }).click();
  await expect(page.getByRole("heading", { name: "Робоче місце рецензента S2" })).toBeVisible();
}

/** Exam set-up: the practice conditions (profile, timer, practice rules) sit in a collapsed «Умови репетиції»; open it once. */
export async function openConditions(page: Page) {
  const d = page.getByTestId("exam-conditions");
  if (!(await d.evaluate(e => (e as HTMLDetailsElement).open))) await d.locator("summary").click();
}

/**
 * Words broken between lines inside `root` (visible text only): «Пис/ьмо», «mih/in?», «-ssa / -/ssä». `main` lets text
 * break anywhere so nothing overflows; a table may then squeeze its columns until words split — in a grammar table that
 * looks like a morpheme boundary. Returns the broken words (empty = none).
 */
export async function brokenWords(page: Page, selector: string): Promise<string[]> {
  return page.locator(selector).evaluate(root => {
    const out: string[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement!;
      if (el.closest(".visually-hidden, .col-full") || getComputedStyle(el).display === "none") continue;
      const text = n.textContent ?? "";
      for (const m of text.matchAll(/\S+/g)) {
        const r = document.createRange(); r.setStart(n, m.index!); r.setEnd(n, m.index! + m[0].length);
        if (new Set([...r.getClientRects()].map(x => Math.round(x.top))).size > 1) out.push(m[0]);
      }
    }
    return out;
  });
}
