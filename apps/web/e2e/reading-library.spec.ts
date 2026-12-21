import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";

/** Graded reading library (extensive-reading, comprehensible-input): choose one of three → own gist → main idea → why → keys + place → new situation. */
type Q = { prompt_fi: string; options_fi?: string[]; correct_index?: number; evidence_fi: string };
type Text = { id: string; level: string; text_type: string; title_fi: string; questions: Q[] };
const texts: Text[] = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/reading-library/graded-reading-v1.json", import.meta.url), "utf8")).items;
const a22 = texts.filter(t => t.level === "A2.2");
const notice = a22.find(t => t.text_type === "ilmoitus")!;
const nextNotice = a22.filter(t => t.text_type === "ilmoitus")[1]!;
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const choice = (page: Page) => page.getByRole("list", { name: "На вибір сьогодні" }).getByRole("button");
async function openLibrary(page: Page) {
  await page.goto("./");
  await expect(page.locator(".today")).toBeVisible();
  await page.getByTestId("nav-library").click();
  await expect(page.getByRole("heading", { name: "Бібліотека для читання", level: 1 })).toBeVisible();
}

test("reading library: one of three texts at the suggested level, own gist then main idea and why with first answers frozen, keys with their place only after, resumes after a reload, back to the library with the volume counted; a week later a new text of the same kind comes first", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-01T10:00:00") });
  await openLibrary(page);
  await expect(page).toHaveTitle("Бібліотека для читання — Hospodar YKI");
  await expect(page.getByRole("button", { name: /A2\.2 \(радимо\)/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("library-reason")).toContainText("Почни з A2.2");
  await expect(choice(page)).toHaveCount(3);
  for (const b of await choice(page).all()) await expect(b).toContainText(/слів|слова/);
  await expect(page.getByTestId("library-volume")).toContainText("Ще не прочитано жодного тексту");
  expect(await serious(page)).toEqual([]);

  await choice(page).filter({ hasText: notice.title_fi }).click();
  await expect(page.getByRole("heading", { name: "Прочитай і відповідай" })).toBeVisible();
  await expect(page.locator("mark.evidence-span")).toHaveCount(0);
  const [gist, main, why] = notice.questions;
  await page.getByLabel(/Mistä tekstissä on kyse/).fill("Pesutupaan tulee varaukset.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.locator(".split-task")).toContainText(main!.prompt_fi);

  // A reload after the first answer: the library names the unfinished text, and it opens at the same question.
  await page.reload();
  await page.getByTestId("nav-library").click();
  const unfinished = page.getByRole("list", { name: "Незавершене читання" }).getByRole("button");
  await expect(unfinished).toContainText(notice.title_fi);
  await expect(unfinished).toContainText("незавершене");
  await unfinished.click();
  await expect(page.locator(".split-task")).toContainText(main!.prompt_fi);
  await expect(page.getByLabel(/Mistä tekstissä on kyse/)).toHaveCount(0);                // the own gist is not asked again

  await page.getByLabel(main!.options_fi![main!.correct_index!]!, { exact: true }).check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.locator(".split-task")).toContainText(why!.prompt_fi);
  await page.getByLabel(why!.options_fi![(why!.correct_index! + 1) % 3]!, { exact: true }).check();      // wrong on purpose
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByRole("heading", { name: "Що вийшло і де це в тексті" })).toBeVisible();
  await expect(page.locator("mark.evidence-span")).toHaveCount(3);
  await expect(page.locator("mark.evidence-span", { hasText: gist!.evidence_fi })).toContainText("← питання 1");
  await expect(page.getByText("Правильно з першої спроби")).toHaveCount(1);
  await expect(page.getByText("Ще не так")).toHaveCount(1);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Те саме за змістом" }).click();
  await page.getByRole("button", { name: "Далі: написати" }).click();
  await expect(page.getByRole("heading", { name: "Нове завдання — без тексту" })).toBeVisible();
  await page.getByLabel(/Твій текст фінською/).fill("Hei! Voiko pesuvuoron varata kahdeksi viikoksi, koska olen ensi viikolla matkalla?");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Збережено на цьому пристрої/)).toBeVisible();
  await page.getByRole("button", { name: "До бібліотеки" }).click();

  await expect(page.getByRole("heading", { name: "Бібліотека для читання", level: 1 })).toBeVisible();
  await expect(page.getByRole("list", { name: "Незавершене читання" })).toHaveCount(0);
  await expect(page.getByTestId("library-volume")).toContainText(/Прочитано: 1 текст · \d+ фінськ/);
  await expect(page.getByTestId("library-volume")).toContainText("не оцінка рівня");
  await expect(page.getByRole("list", { name: "Усі тексти рівня A2.2" }).getByRole("button", { name: new RegExp(notice.title_fi) }))
    .toContainText("прочитано: одна відповідь правильна");
  await expect(choice(page).filter({ hasText: notice.title_fi })).toHaveCount(0);           // a read text is not offered again
  await expect(page.getByTestId("library-reason")).toContainText("після трьох текстів поспіль");

  // Six days later: no weekly return yet. Seven days later: Home names it, and a new notice comes first.
  await page.clock.setFixedTime(new Date("2026-12-07T09:00:00"));
  await page.goto("./");
  await expect(page.getByTestId("nav-library")).not.toContainText("того ж типу");
  await page.clock.setFixedTime(new Date("2026-12-08T09:00:00"));
  await page.goto("./");
  await expect(page.getByTestId("nav-library")).toContainText("новий текст того ж типу, що тиждень тому");
  await page.getByTestId("nav-library").click();
  await expect(choice(page).first()).toContainText(nextNotice.title_fi);
  await expect(choice(page).first()).toContainText("тиждень тому ти читав(ла) такий самий тип тексту");

  // Any level can be chosen: the choice follows it.
  await page.getByRole("button", { name: "B1.2" }).click();
  await expect(page.getByRole("button", { name: "B1.2" })).toHaveAttribute("aria-pressed", "true");
  for (const b of await choice(page).all()) {
    const title = (await b.locator("span[lang=fi]").textContent())!;
    expect(texts.find(t => t.title_fi === title)?.level).toBe("B1.2");
  }
  // The top level, B2.1 (YKI keskitaso level 4): longer argument and inference texts, chosen the same way.
  await page.getByRole("button", { name: "B2.1" }).click();
  await expect(page.getByRole("button", { name: "B2.1" })).toHaveAttribute("aria-pressed", "true");
  for (const b of await choice(page).all()) {
    const title = (await b.locator("span[lang=fi]").textContent())!;
    expect(texts.find(t => t.title_fi === title)?.level).toBe("B2.1");
  }
  expect(await serious(page)).toEqual([]);
});
