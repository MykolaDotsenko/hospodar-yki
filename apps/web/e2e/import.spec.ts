import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";

const at = "2026-11-01T10:00:00.000Z";
const V1 = JSON.stringify({
  version: 1,
  attempts: [
    { taskId: "b1-g-001", grammarTag: "illatiivi", firstAnswer: "kirjasto", firstCorrect: false, secondAnswer: "kirjastoon", repairCorrect: true, transferText: "Menen kauppaan.", transferScoring: "ungraded", skill: "grammar", completedAt: at },
    { taskId: "b1-g-002", grammarTag: "inessiivi", firstAnswer: "x", firstCorrect: true, secondAnswer: "", repairCorrect: null, transferText: "Oma.", transferScoring: "ungraded", skill: "grammar", completedAt: at },
  ],
  cards: { "b1-g-001": { stage: 0, due: "2026-11-02", reviews: 1, failures: 1, lastCorrect: false, lastReviewed: "2026-11-01" },
           "b1-g-002": { stage: 1, due: "2026-11-02", reviews: 1, failures: 0, lastCorrect: true, lastReviewed: "2026-11-01" } },
  diagnostics: [{ skill: "reading", taskId: "r1", status: "scored", correct: true, response: "", completedAt: at }],
  errors: [{ taskId: "b1-g-001", grammarTag: "illatiivi", at, resolution: "guided_repair" }],
  retention: [],
});
const seedOld = (page: Page, raw: string) => page.addInitScript(v => { if (!localStorage.getItem("hospodar-yki:mvp:v1")) localStorage.setItem("hospodar-yki:mvp:v1", v); }, raw);

test("imports legacy progress from this device: preview → backup download → confirm → verified; old data untouched", async ({ page }) => {
  await seedOld(page, V1);
  await page.goto("./");
  await page.getByRole("button", { name: "Перенести прогрес з попередньої версії" }).click();
  await expect(page.getByText(/^Або обери файл резервної копії/)).toBeVisible();               // a second way after the first
  await page.getByRole("button", { name: /Знайдено на цьому пристрої/ }).click();
  await expect(page.getByText("Дані можна перенести без втрат.")).toBeVisible();
  await expect(page.getByText("Місій:")).toContainText("2");
  await expect(page.getByText("Карток повторення:")).toContainText("2");
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze()).violations.filter(v => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);
  const importBtn = page.getByRole("button", { name: "Перенести прогрес" });
  await expect(importBtn).toBeDisabled();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Завантажити копію оригіналу" }).click()]);
  expect(await (await download.createReadStream()).toArray().then(c => Buffer.concat(c).toString("utf8"))).toBe(V1); // exact original bytes
  await page.getByLabel("У мене вже є копія оригіналу").check();
  await importBtn.click();
  await expect(page.getByText(/Перенесено й перевірено: 2 місії, 2 картки повторення, 1 діагностика\./)).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("hospodar-yki:mvp:v1"))).toBe(V1);
  await page.getByRole("button", { name: "На головну" }).click();
  await expect(page.getByTestId("grammar-count")).toContainText(/пройдено 2 з \d+/);
  // Second time: destination not empty → refused, nothing changed.
  await page.getByRole("button", { name: "Перенести прогрес з попередньої версії" }).click();
  await expect(page.getByText(/вже є прогрес/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Знайдено на цьому пристрої/ })).toHaveCount(0);
});

test("a backup file with unknown fields or truncation risk is blocked with a clear reason; with nothing found in this browser the screen says so", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Перенести прогрес з попередньої версії" }).click();
  // Nothing from the previous version in this browser: say so, and no «Або …» without a first way.
  await expect(page.getByTestId("import-none-here")).toHaveText("У цьому браузері даних попередньої версії не знайдено.");
  await expect(page.getByText("Обери файл резервної копії (.json) з попередньої версії", { exact: true })).toBeVisible();
  await expect(page.getByText(/Або обери файл/)).toHaveCount(0);
  // the browser's own file button is a 44 px target like every other button, not a small grey pill (WCAG 2.5.8)
  expect((await page.getByLabel(/(?:Або о|О)бери файл резервної копії/).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.getByLabel(/(?:Або о|О)бери файл резервної копії/).setInputFiles({ name: "old.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ ...JSON.parse(V1), extra: 1 })) });
  await expect(page.getByRole("alert")).toHaveText(/невідомі дані/);
  await expect(page.getByRole("button", { name: "Перенести прогрес" })).toHaveCount(0);
  const many = { ...JSON.parse(V1), attempts: Array.from({ length: 121 }, (_, i) => ({ ...JSON.parse(V1).attempts[1], taskId: "t" + i })) };
  await page.getByLabel(/(?:Або о|О)бери файл резервної копії/).setInputFiles({ name: "big.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(many)) });
  await expect(page.getByRole("alert")).toHaveText(/обрізано/);
});

test("a valid legacy export file imports the same way", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Перенести прогрес з попередньої версії" }).click();
  await page.getByLabel(/(?:Або о|О)бери файл резервної копії/).setInputFiles({ name: "hospodar-yki-progress.json", mimeType: "application/json", buffer: Buffer.from(V1) });
  await expect(page.getByText(/Джерело: hospodar-yki-progress.json/)).toBeVisible();
  await page.getByLabel("У мене вже є копія оригіналу").check();
  await page.getByRole("button", { name: "Перенести прогрес" }).click();
  await expect(page.getByText(/Перенесено й перевірено: 2 місії/)).toBeVisible();
});

test("a full mission history (120 kept on this device) is named on «Мій прогрес»: the grammar counts are the last 120, older records are not kept", async ({ page }) => {
  const full = { ...JSON.parse(V1), attempts: Array.from({ length: 120 }, (_, i) => ({ ...JSON.parse(V1).attempts[1], taskId: "t" + i })) };
  await page.goto("./");
  await page.getByRole("button", { name: "Перенести прогрес з попередньої версії" }).click();
  await page.getByLabel(/(?:Або о|О)бери файл резервної копії/).setInputFiles({ name: "full.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(full)) });
  await page.getByLabel("У мене вже є копія оригіналу").check();
  await page.getByRole("button", { name: "Перенести прогрес" }).click();
  await expect(page.getByText(/Перенесено й перевірено: 120 місій/)).toBeVisible();
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByText("Самостійно правильно з першої спроби:")).toContainText("120 з 120");
  await expect(page.getByTestId("grammar-history-limit")).toHaveText("Граматика: тут рахуються останні 120 місій — старіші записи цей пристрій не зберігає.");
});

test("fewer than 120 missions: no history note", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByRole("heading", { name: "Граматика в контексті" })).toBeVisible();
  await expect(page.getByTestId("grammar-history-limit")).toHaveCount(0);
});

test("quota abort after queued learner write leaves no partial import or receipt; retry succeeds", async ({ page }) => {
  await seedOld(page, V1);
  await page.addInitScript(() => {
    const original = IDBObjectStore.prototype.put;
    (window as unknown as { __importQuotaFault: boolean }).__importQuotaFault = false;
    IDBObjectStore.prototype.put = function (...args) {
      const flag = window as unknown as { __importQuotaFault: boolean };
      if (this.name === "imports" && flag.__importQuotaFault) {
        flag.__importQuotaFault = false;
        this.transaction.abort();
        throw new DOMException("Simulated quota exhaustion at receipt write", "QuotaExceededError");
      }
      return Reflect.apply(original, this, args) as IDBRequest;
    };
  });
  await page.goto("./");
  await page.getByRole("button", { name: "Перенести прогрес з попередньої версії" }).click();
  await page.getByRole("button", { name: /Знайдено на цьому пристрої/ }).click();
  await page.getByLabel("У мене вже є копія оригіналу").check();
  await page.evaluate(() => { (window as unknown as { __importQuotaFault: boolean }).__importQuotaFault = true; });
  await page.getByRole("button", { name: "Перенести прогрес" }).click();
  await expect(page.getByRole("alert")).toContainText("Недостатньо місця");
  expect(await page.evaluate(() => localStorage.getItem("hospodar-yki:mvp:v1"))).toBe(V1);

  // A rolled-back transaction must leave the original target truly empty.
  // A second user-initiated attempt can then write ONE complete receipt.
  await page.getByRole("button", { name: "Перенести прогрес" }).click();
  await expect(page.getByText(/Перенесено й перевірено: 2 місії, 2 картки повторення, 1 діагностика\./)).toBeVisible();
  await page.getByRole("button", { name: "На головну" }).click();
  await expect(page.getByTestId("grammar-count")).toContainText(/пройдено 2 з \d+/);
  await page.getByRole("button", { name: "Мої дані: копія й видалення" }).click();
  await expect(page.getByRole("list", { name: "Збережені дані" })).toContainText("1 запис про перенесення з попередньої версії");
});
