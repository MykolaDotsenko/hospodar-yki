import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, openList, openTile } from "./fixtures";

/** dictogloss: one short segment, heard at most twice → reconstruct from memory → transcript only after; ungraded. */
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const SEG1 = "Sofia oli tilannut verkkokaupasta uuden takin";

/** Hear the real segment twice without a forced seek racing the next press in Firefox/WebKit. */
async function hearSegment(page: Page, button: string) {
  await page.getByRole("button", { name: button }).click();
  // On failure, say what the player was doing (CI engines differ in their media events).
  const state = () => page.locator("audio").evaluate(a => { const m = a as HTMLAudioElement;
    return JSON.stringify({ t: m.currentTime, paused: m.paused, seeking: m.seeking, ready: m.readyState, net: m.networkState, err: m.error?.code ?? null, ended: m.ended }); });
  await expect(page.getByRole("button", { name: "Уривок звучить…" })).toBeDisabled({ timeout: 10_000 })
    .catch(async e => { throw new Error(`${(e as Error).message}\naudio after wait: ${await state()}`); });
  await expect.poll(() => page.locator("audio").evaluate(a => {
    const m = a as HTMLAudioElement;
    return m.paused && !m.seeking && m.currentTime >= 10.7; // cue 1 ends at 10.703 s
  }), { timeout: 20_000 }).toBe(true);
  await expect(page.getByRole("button", { name: "Уривок звучить…" })).toHaveCount(0);
}

test("dictogloss: listen (max twice) → write from memory → only then the original, shared word forms marked, ungraded; next time the next segment", async ({ page }) => {
  test.setTimeout(75_000);
  await page.goto("./");
  await openTile(page, "nav-listening"); await openList(page, "dicto");
  const item = page.getByRole("list", { name: "Диктоглос" }).getByRole("button", { name: /Kun verkkokaupan tilaus meni pieleen/ });
  await expect(item).toContainText("уривок 1 з 12");
  await expect(page.getByRole("list", { name: "Диктоглос" })).not.toContainText("Vesikatko");            // exam lessons stay out of LEARN
  await item.click();
  await expect(page.getByRole("heading", { name: "Послухай уривок" })).toBeVisible();
  await expect(page.getByText(SEG1)).toHaveCount(0);
  await page.getByRole("button", { name: "До письма" }).click();
  await expect(page.getByRole("alert")).toContainText("Спершу прослухай");
  await hearSegment(page, "Прослухати уривок");
  await hearSegment(page, "Прослухати ще раз (останній)");
  await expect(page.getByRole("button", { name: "Прослухано двічі" })).toBeDisabled();
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "До письма" }).click();
  await expect(page.getByText(SEG1)).toHaveCount(0);                                                   // still no transcript while writing
  await page.getByLabel(/Твій текст фінською/).fill("Sofia tilasi uuden takin verkkokaupasta, koska vanha ei pitänyt sadetta.");
  await page.getByRole("button", { name: "Показати оригінал" }).click();
  await expect(page.getByTestId("dg-original")).toContainText(SEG1);
  await expect(page.getByTestId("dg-original").locator("mark", { hasText: "uuden" })).toHaveCount(1);
  await expect(page.getByTestId("dg-original").locator("mark", { hasText: /^tilannut$/ })).toHaveCount(0);   // a different form is not marked
  // the shared word is told by its underline alone: it must be visible against the box (WCAG 1.4.11, ≥ 3:1)
  expect(await page.getByTestId("dg-original").locator("mark", { hasText: "uuden" }).evaluate(m => {
    const rgb = (c: string) => (c.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number);
    const lum = (c: string) => { const [r, g, b] = rgb(c).map(v => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
    const a = lum(getComputedStyle(m).borderBottomColor), b = lum(getComputedStyle(m.closest(".prompt")!).backgroundColor);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  })).toBeGreaterThanOrEqual(3);
  await expect(page.getByText(/^Підкреслено слова, які є і у твоєму тексті/)).toBeVisible();   // says what the screen shows
  expect(await page.locator("main").innerText()).not.toMatch(/\d\s*%|рівень|бал:/);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Зберегти" }).click();
  await expect(page.getByRole("alert")).toContainText("оціни");
  await page.getByRole("button", { name: "Головне" }).click();
  await page.getByRole("button", { name: "Зберегти" }).click();
  await expect(page.getByText(/Збережено на цьому пристрої без оцінки/)).toBeVisible();
  await page.getByRole("button", { name: "До списку записів" }).click();
  await expect(page.getByRole("list", { name: "Диктоглос" }).getByRole("button", { name: /Kun verkkokaupan/ })).toContainText("уривок 2 з 12");
});

test.describe("a listen is one that was heard", () => {
  // The service worker would fetch the file itself, out of reach of page.route.
  test.use({ serviceWorkers: "block" });

  test("dictogloss counts a listen only when the segment sounds: a recording that failed to load spends none, says so and keeps the writing step closed; the same button tries again; a double tap spends one listen (R7-10, R11-13)", async ({ page }) => {
    let fail = true;
    await page.route("**/*.ogg", route => fail ? route.abort() : route.continue());
    await page.goto("./");
    await openTile(page, "nav-listening"); await openList(page, "dicto");
    await page.getByRole("list", { name: "Диктоглос" }).getByRole("button", { name: /Kun verkkokaupan tilaus meni pieleen/ }).click();
    await expect(page.getByRole("heading", { name: "Послухай уривок" })).toBeVisible();
    const notice = page.getByTestId("recording-problem");
    await expect(notice).toHaveCount(0);                                           // the recording loads on the press, not before
    const first = page.getByRole("button", { name: "Прослухати уривок" });
    await first.click();                                                           // nothing sounds …
    await expect(notice).toHaveAttribute("data-problem", "failed");
    await expect(notice).toHaveText("Запис не завантажився. Прослуховування не витрачено. Та сама кнопка спробує ще раз.");
    await expect(first).toBeEnabled();                                             // … so both listens are still there
    await page.getByRole("button", { name: "До письма" }).click();                 // and nothing heard is nothing to write down
    await expect(page.getByRole("alert").filter({ hasText: "Спершу прослухай уривок." })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Послухай уривок" })).toBeVisible();
    expect(await serious(page)).toEqual([]);

    fail = false;
    await first.dblclick();                                                        // the same button tries again; an impatient double tap
    await expect(page.getByRole("button", { name: "Уривок звучить…" })).toBeDisabled();
    await expect(notice).toHaveCount(0);
    await page.locator("audio").evaluate(a => { (a as HTMLAudioElement).currentTime = 30; });
    const again = page.getByRole("button", { name: "Прослухати ще раз (останній)" });
    await expect(again).toBeEnabled();                                             // one listen spent, not two
    // After the segment the learner is at the row of that button: not on <body>, and not on the button, where Space
    // would spend the last listen.
    await expect(page.locator(".actions").filter({ has: again })).toBeFocused();
    await expect(again).not.toBeFocused();
    await page.getByRole("button", { name: "До письма" }).click();
    await expect(page.getByRole("heading", { name: "Відтвори, що почув(ла)" })).toBeVisible();
  });
});

