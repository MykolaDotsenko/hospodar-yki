import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, openLearnPage, test, type Page } from "./fixtures";

/**
 * «Які тексти даються важче» (E03-G02, UX-05): every task says its genre and level, the purpose of a text waits for the
 * answers, and the progress page tells from first answers which kind of text went worse and opens tasks of that kind.
 */
interface Text { id: string; title_fi: string; questions: { id: string; type: string; correct_index?: number; options?: string[]; answer?: boolean }[] }
const read = <T,>(path: string) => JSON.parse(readFileSync(new URL(`../../../learning/${path}`, import.meta.url), "utf8")) as T;
const library = read<{ items: Text[] }>("exercises/b1/reading-library/graded-reading-v1.json").items;
const labels = Object.assign({}, ...read<{ banks: { units: Record<string, string> }[] }>("plans/task-labels-v1.json").banks.map(b => b.units)) as Record<string, string>;
const ofGenre = (genre: string) => library.filter(t => labels[t.id]!.split(" ")[1] === genre);
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const answers = (texts: Text[], correct: boolean) => texts.flatMap(t => t.questions.filter(q => q.type !== "open").map(q => (
  { skill: "reading", taskId: q.id, status: "scored", correct, response: "x", completedAt: "2026-12-20T10:00:00.000Z" })));

async function withProgress(page: Page, diagnostics: object[]) {
  await page.addInitScript(v => { if (!localStorage.getItem("hospodar-yki:mvp:v1")) localStorage.setItem("hospodar-yki:mvp:v1", v); },
    JSON.stringify({ version: 1, attempts: [], cards: {}, diagnostics, errors: [], retention: [] }));
  await page.goto("./");
  await page.getByRole("button", { name: "Перенести прогрес з попередньої версії" }).click();
  await page.getByRole("button", { name: /Знайдено на цьому пристрої/ }).click();
  await page.getByLabel("У мене вже є копія оригіналу").check();
  await page.getByRole("button", { name: "Перенести прогрес" }).click();
  await expect(page.getByText(/Перенесено й перевірено/)).toBeVisible();
  await page.getByRole("button", { name: "На головну" }).click();
}
const openProgress = (page: Page) => page.getByRole("button", { name: /Мій прогрес/ }).first().click();

test("progress names the kind of text that goes worse, in counts, and opens a task of that kind; its purpose is not told before the answers (E03-G02, UX-05)", async ({ page }) => {
  const opinions = ofGenre("opinion").slice(0, 6), notices = ofGenre("notice").slice(0, 6);
  await withProgress(page, [...answers(opinions, false), ...answers(notices, true)]);
  await openProgress(page);
  const kinds = page.getByTestId("text-kinds"), reading = kinds.getByTestId("kinds-reading");
  await expect(reading.getByTestId("kinds-verdict")).toHaveText("Поки що найважче дається такий вид: думка.");
  const n = answers(opinions, false).length;
  await expect(reading.getByRole("listitem").first()).toContainText(new RegExp(`Думка — правильно 0\\s*з\\s*${n} · 6 текстів`));
  await expect(kinds).not.toContainText("%");
  await expect(kinds.getByTestId("kinds-listening")).toContainText("Таких відповідей ще немає.");
  await reading.getByText("Читання: за метою і складністю").click();
  await expect(reading.getByRole("list", { name: "Читання: за складністю" })).toContainText("правильно");
  expect(await serious(page)).toEqual([]);
  if (process.env.SHOT) await kinds.screenshot({ path: `${process.env.SHOT}/kinds-${page.viewportSize()!.width}.png` });
  const next = reading.getByRole("list", { name: "Читання: що потренувати" }).getByRole("button");
  await expect(next).toHaveCount(3);
  await expect(next.first()).toContainText("Думка · ");
  await next.first().click();
  await expect(page.getByTestId("task-kind")).toContainText("Думка · ");
  await expect(page.getByTestId("task-kind")).not.toContainText("мета:");
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/kinds-task.png` });
});

test("before the first task progress says in one sentence what will stand here, without empty rows (E03-G02)", async ({ page }) => {
  await page.goto("./");
  await openProgress(page);
  await expect(page.getByTestId("text-kinds")).toContainText("Після перших завдань тут буде видно");
  await expect(page.getByTestId("text-kinds").getByRole("listitem")).toHaveCount(0);
});

test("with few answers progress compares nothing and says how much is needed (E03-G02)", async ({ page }) => {
  await withProgress(page, answers(ofGenre("opinion").slice(0, 1), false));
  await openProgress(page);
  await expect(page.getByTestId("kinds-reading").getByTestId("kinds-verdict")).toHaveText("Порівнювати ще зарано. Для одного виду треба щонайменше 3 тексти і 12 відповідей, і стільки ж для решти.");
  await expect(page.getByRole("list", { name: "Читання: що потренувати" })).toHaveCount(0);
});

test("an own writing task says its genre, purpose and level at once (E03-G02)", async ({ page }) => {
  await page.goto("./");
  await openLearnPage(page);
  await page.getByRole("button", { name: /Письмо/ }).first().click();
  await page.locator('[data-opens="task:b1-clinic-001"]').click();
  await expect(page.getByTestId("task-kind")).toContainText("Лист до установи · мета: попросити або домовитися · B1");
});
