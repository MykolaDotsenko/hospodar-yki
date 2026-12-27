import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, openTile, test, type Page } from "./fixtures";

/** Help after a miss is whole every time: the question and an example on another word. It does not get weaker (owner decision DEC-08). */
interface Task { id: string; grammar_tag: string; answer_fi: string }
const file = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/grammar/contextual-cloze.json", import.meta.url), "utf8"));
const bank: Task[] = Array.isArray(file) ? file : Object.values(file).find(v => Array.isArray(v) && typeof v[0] === "object") as Task[];
const PLACES = ["inessiivi", "elatiivi", "illatiivi", "adessiivi", "ablatiivi", "allatiivi"];
const before = (right: (i: number) => boolean) => PLACES.map((tag, i) => {
  const t = bank.find(x => x.grammar_tag === tag)!;
  return { taskId: t.id, grammarTag: tag, firstAnswer: right(i) ? t.answer_fi : "x", firstCorrect: right(i), secondAnswer: right(i) ? "" : "y", repairCorrect: right(i) ? null : false,
    transferText: "Oma.", transferScoring: "ungraded", skill: "grammar", completedAt: `2026-11-0${i + 1}T10:00:00.000Z` };
});

async function missATask(page: Page, attempts: ReturnType<typeof before>) {
  if (attempts.length) await page.addInitScript(v => { if (!localStorage.getItem("hospodar-yki:mvp:v1")) localStorage.setItem("hospodar-yki:mvp:v1", v); },
    JSON.stringify({ version: 1, attempts, cards: {}, diagnostics: [], errors: [], retention: [] }));
  await page.goto("./");
  if (attempts.length) {
    await page.getByRole("button", { name: "Перенести прогрес з попередньої версії" }).click();
    await page.getByRole("button", { name: /Знайдено на цьому пристрої/ }).click();
    await page.getByLabel("У мене вже є копія оригіналу").check();
    await page.getByRole("button", { name: "Перенести прогрес" }).click();
    await expect(page.getByText(/Перенесено й перевірено/)).toBeVisible();
    await page.getByRole("button", { name: "На головну" }).click();
  }
  await openTile(page, "nav-workshop");
  await page.getByTestId("workshop-location").click();
  await page.getByLabel("Впиши пропущену форму фінською").fill("väärin");
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByRole("heading", { name: "Спробуй виправити сам(а)" })).toBeFocused();
  await expect(page.getByTestId("mission-key")).toHaveCount(0);                             // the help does not give the key
}
const calm = async (page: Page) => expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze()).violations.map(v => v.id)).toEqual([]);

for (const [who, right] of [["with nothing right yet", null], ["also when the last ones all came out at the first try", () => true]] as const)
  test(`help after a miss ${who}: a question and a worked example on another word, never the key; the new situation has none`, async ({ page }) => {
    await missATask(page, right ? before(right) : []);
    await expect(page.getByTestId("help-question")).toBeVisible();
    await expect(page.getByTestId("help-example")).toContainText("Так змінюється інше слово:");
    await expect(page.getByRole("button", { name: "Показати підказку" })).toHaveCount(0);        // nothing to ask for: it is there
    await calm(page);
    await page.getByLabel("Впиши пропущену форму фінською").fill("väärin taas");
    await page.getByRole("button", { name: "Перевірити ще раз" }).click();
    await expect(page.getByTestId("mission-key")).toBeVisible();
    await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
    await expect(page.locator("[data-testid^=help-], [data-testid=mission-key]")).toHaveCount(0);
  });
