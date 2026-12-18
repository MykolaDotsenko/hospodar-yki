import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";

/** dictogloss: one short segment, heard at most twice → reconstruct from memory → transcript only after; ungraded. */
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const SEG1 = "Sofia oli tilannut verkkokaupasta uuden takin";

test("dictogloss: listen (max twice) → write from memory → only then the original, shared word forms marked, ungraded; next time the next segment", async ({ page }) => {
  await page.goto("./");
  await page.getByTestId("nav-listening").click();
  const item = page.getByRole("list", { name: "Диктоглос" }).getByRole("button", { name: /Kun verkkokaupan tilaus meni pieleen/ });
  await expect(item).toContainText("уривок 1 з 12");
  await expect(page.getByRole("list", { name: "Диктоглос" })).not.toContainText("Vesikatko");            // exam lessons stay out of LEARN
  await item.click();
  await expect(page.getByRole("heading", { name: "Послухай уривок" })).toBeVisible();
  await expect(page.getByText(SEG1)).toHaveCount(0);
  await page.getByRole("button", { name: "До письма" }).click();
  await expect(page.getByRole("alert")).toContainText("Спершу прослухай");
  await page.getByRole("button", { name: "Прослухати уривок" }).click();
  await page.getByRole("button", { name: "Прослухати ще раз (останній)" }).click();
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
