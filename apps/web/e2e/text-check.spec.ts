import AxeBuilder from "@axe-core/playwright";
import { expect, openList, openTile, test, type Page } from "./fixtures";

/**
 * «Розбір тексту» as a whole: a text with many kinds of mistakes, narrow screen, no network
 * (LEARN-11, LE-06, CURATED-02; feedback-uptake-not-rewriting, error-bottleneck-deliberate).
 */
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const DRAFT = "Hei! Minä asun Turku kaksi vuotta. Minulla ei ole aika. Haluan ostan uusi hana. Odotan vastaus. Eilen minä soitan huolto. Tulkaa maanantai kello 9. Kiitos paljon. Terveisin Oleh";

async function draft(page: Page, text: string) {
  await page.goto("./");
  await openTile(page, "nav-writing"); await openList(page, "formal");
  await page.getByRole("button", { name: /Kosteusvaurio epäilyttää/ }).click();
  await page.getByLabel(/Твій текст фінською/).fill(text);
  await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
  await page.getByRole("button", { name: "Зберегти чернетку й далі" }).click();
  await page.getByRole("button", { name: "Показати, що варто змінити" }).click();
  await page.getByRole("button", { name: "Далі: зразок" }).click();
  await page.getByRole("button", { name: "Переписати свій текст" }).click();
}

test("a draft with many places: five at once, the rest one tap away; every place has a reason; nothing is wider than a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await draft(page, DRAFT);
  const box = page.getByTestId("own-text-cues"), rows = box.locator(".check-list > li");
  await expect(rows).toHaveCount(5);
  await box.getByRole("button", { name: /^Показати ще \d/ }).click();
  const n = await rows.count();
  expect(n).toBeGreaterThanOrEqual(7);
  await expect(box.getByTestId("check-text").locator("mark")).toHaveCount(n);                          // the text and the list say the same
  for (const rule of ["where", "infinitive", "government", "none"]) await expect(box.locator(`[data-rule='${rule}']`).first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await expect(box).not.toContainText(/рівень B|бал/i);
  expect(await serious(page)).toEqual([]);
});

test("the breakdown works without a network and sends nothing anywhere", async ({ page, context }) => {
  await page.goto("./");
  await openTile(page, "nav-writing"); await openList(page, "formal");
  await page.getByRole("button", { name: /Kosteusvaurio epäilyttää/ }).click();
  await page.getByLabel(/Твій текст фінською/).fill(DRAFT);
  await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
  await page.getByRole("button", { name: "Зберегти чернетку й далі" }).click();
  await page.getByRole("button", { name: "Показати, що варто змінити" }).click();
  await page.getByRole("button", { name: "Далі: зразок" }).click();
  const sent: string[] = [];
  page.on("request", r => { if (r.method() !== "GET" || new URL(r.url()).origin !== new URL(page.url()).origin || /Turku|hana/.test(r.url())) sent.push(r.url()); });
  await page.getByRole("button", { name: "Переписати свій текст" }).click();
  await expect(page.getByTestId("own-text-cues")).toHaveAttribute("data-ready", "yes");
  await context.setOffline(true);                                                                       // the word lists are here now: the next text needs no network
  await page.getByLabel(/Твій переписаний текст/).fill(DRAFT.replace("asun Turku", "asun Turussa"));
  await expect(page.getByTestId("own-text-cues").locator("[data-rule='where']").first()).toHaveAttribute("data-state", "fixed");
  await context.setOffline(false);
  expect(sent).toEqual([]);
});

const FLOW = "Hei Mari! Muutimme uudessa asunnossa lauantaina. Asunto on valoisa. En nuku siellä hyvin. Vaikka naapurit ovat mukavia, mutta heidän koiransa haukkuu yöllä. Tule käymään pian! Terveisin Oleh";
test("the course of thought comes before the forms: the program's question, the learner's own mark, and the words only after the relation is named; a form that says another thing stands first (R04-T02, R04-T04)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await draft(page, FLOW);
  const box = page.getByTestId("own-text-cues"), flow = box.getByTestId("own-flow");
  await expect(flow.locator("[data-rule='link-double']")).toContainText("Або vaikka, або mutta");
  await expect(box.getByTestId("check-other-list")).toContainText("Ця форма відповідає на питання «де?», а тут потрібне «куди?».");
  expect(await flow.evaluate(f => Boolean(f.compareDocumentPosition(document.querySelector("[data-testid=check-text]")!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  const at = flow.getByLabel("En nuku siellä hyvin.");
  await expect(flow.getByLabel("Що робить це речення?")).toHaveCount(0);
  for (const plain of ["Hei Mari!", "Terveisin Oleh"]) await expect(flow.getByLabel(plain)).toHaveCount(0);          // a greeting and a farewell need no link
  await at.check();
  await expect(flow).not.toContainText("kuitenkin");                                     // no word before the relation
  await flow.getByLabel("Що робить це речення?").selectOption({ label: "Каже протилежне" });
  await expect(flow).toContainText("kuitenkin");
  await flow.getByLabel("Що робить це речення?").selectOption({ label: "Читач і так зрозуміє" });
  await expect(flow).toContainText("Коротке речення — теж добре речення.");
  await expect(flow).not.toContainText("kuitenkin");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  expect(await serious(page)).toEqual([]);
  await page.getByLabel(/Твій переписаний текст/).fill(FLOW.replace(", mutta heidän", ", heidän"));
  await expect(flow.locator("[data-rule='link-double']")).toHaveAttribute("data-state", "changed");
  await at.uncheck();
  await expect(flow.getByLabel("Що робить це речення?")).toHaveCount(0);
});

test("after the last text the learner may look at it by the published criteria: five questions for writing, the task first, no sum and no level; the first «ні» says where to begin (R4-01, R4-02)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await draft(page, FLOW);
  await page.getByLabel(/Твій переписаний текст/).fill(FLOW);
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await page.getByLabel(/Твій новий текст/).fill(FLOW);
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  // the tall breakdown above has come; an answer given just as it comes is the next test (a press lost in WebKit in CI, 28.12.2026)
  await expect(page.locator(".text-check[data-ready=yes]")).toBeVisible();
  const look = page.getByTestId("criteria-writing");
  await look.locator("summary").click();
  await expect(look.locator("[data-point]")).toHaveCount(5);
  await expect(look.locator("[data-point]").first()).toContainText("Чи є в тексті все, про що просило завдання?");
  await expect(look.getByTestId("criteria-next")).toHaveCount(0);
  await look.locator("[data-point=forms]").getByLabel("Ні").check();
  await expect(look.getByTestId("criteria-next")).toContainText("форма каже щось інше");
  await look.locator("[data-point=linked]").getByLabel("Ні").check();                      // earlier in the list, so it comes first
  await expect(look.getByTestId("criteria-next")).toContainText("на якому читач спиниться");
  for (const p of ["task", "linked", "reader", "words", "forms"]) await look.locator(`[data-point=${p}]`).getByLabel("Так").check();
  await expect(look.getByTestId("criteria-next")).toHaveCount(0);
  await expect(look).not.toContainText(/твій рівень|\d+ з 5|бал/i);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  expect(await serious(page)).toEqual([]);
});

test("the breakdown comes late above the question the learner is answering: the page stays where it is and a press lands, also in a browser that does not hold the page by itself", async ({ page }) => {
  await page.addInitScript(() => {                                                             // the check answers only when the test says so
    const w = window as unknown as { answer: () => void; held: number; asked: number }, held: (() => void)[] = [], Real = window.Worker;
    w.held = 0; w.asked = 0; w.answer = () => { for (const f of held.splice(0)) f(); };
    window.Worker = class extends Real {
      set onmessage(f: ((e: MessageEvent) => void) | null) { this.addEventListener("message", e => { w.held++; held.push(() => f?.(e)); }); }
      override postMessage(m: unknown) { if ((m as { texts?: string[] }).texts) w.asked++; super.postMessage(m); }
    };
  });
  await page.setViewportSize({ width: 320, height: 640 });
  await draft(page, FLOW);
  await page.evaluate(() => { document.documentElement.style.setProperty("overflow-anchor", "none"); });   // as in Safari
  await page.getByLabel(/Твій переписаний текст/).fill(FLOW);
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await page.getByLabel(/Твій новий текст/).fill(FLOW);
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  const look = page.getByTestId("criteria-writing"), task = look.locator("[data-point=task]").getByLabel("Так");
  await look.locator("summary").click();
  // every answer is in hand: the word lists read ahead answer too, and before the texts do
  await page.waitForFunction(() => { const w = window as unknown as { held: number; asked: number }; return w.asked > 1 && w.held === w.asked; });
  await task.evaluate(el => window.scrollBy(0, el.getBoundingClientRect().top - 300));
  const tall = () => page.evaluate(() => document.documentElement.scrollHeight), y = async () => Math.round((await task.boundingBox())!.y);
  const [was, height] = [await y(), await tall()];
  await page.evaluate(() => (window as unknown as { answer: () => void }).answer());
  await task.check();                                                                          // the answer comes, and the press at the same moment lands where it was aimed
  expect(await tall()).toBeLessThan(height + 100);                                             // the tall block waits: nothing has moved
  expect(Math.abs(await y() - was)).toBeLessThanOrEqual(1);
  await page.getByTestId("own-text-new").evaluate(el => el.scrollIntoView());
  await expect(page.getByTestId("own-text-new")).toHaveAttribute("data-ready", "yes");          // drawn when the learner comes to it
  await expect.poll(tall).toBeGreaterThan(height + 300);
  await expect(task).toBeChecked();
});
