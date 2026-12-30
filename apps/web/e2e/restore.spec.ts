import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, openList, openTile, tileSays, tileSilentOn } from "./fixtures";
import { openLearn } from "./helpers.ts";

/** User-level recovery of a NEW Web export, never a legacy V1 file. */
async function oneMission(page: Page) {
  await openLearn(page);
  await page.getByLabel("Впиши пропущену форму фінською").fill("kirjasto");
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByRole("button", { name: "Перевірити ще раз" })).toBeVisible(); // first-answer ACK
  await page.getByLabel("Впиши пропущену форму фінською").fill("kirjastoon");
  await page.getByRole("button", { name: "Перевірити ще раз" }).click();
  await expect(page.getByRole("button", { name: "Далі: нова ситуація" })).toBeVisible(); // repair ACK
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await page.getByLabel(/Твоє власне речення/).fill("Menen kirjastoon.");
  await page.getByRole("button", { name: "Зберегти місію" }).click();
  await expect(page.getByText(/Збережено на цьому пристрої/)).toBeVisible();
  await page.getByRole("button", { name: "На головну" }).click();
}
async function exportText(page: Page) {
  await page.getByRole("button", { name: "Мої дані: копія й видалення" }).click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Завантажити мої дані (JSON)" }).click()]);
  return readFileSync((await download.path())!, "utf8");
}
async function eraseLearn(page: Page) {
  await page.getByLabel("Увесь прогрес навчання").check();
  await page.getByLabel(/введи слово ВИДАЛИТИ/).fill("ВИДАЛИТИ");
  await page.getByRole("button", { name: "Видалити прогрес навчання" }).click();
  await expect(page.getByText(/Прогрес навчання видалено й перевірено/)).toBeVisible();
}
const upload = (page: Page, content: string) =>
  page.getByLabel(/Копія даних з цієї версії/).setInputFiles({
    name: "my-data.json", mimeType: "application/json", buffer: Buffer.from(content, "utf8"),
  });

test("WEB-07: restore LEARN after explicit empty-profile check; preserve independent answers across reload", async ({ page }) => {
  await page.goto("./");
  await oneMission(page);
  const backup = await exportText(page);
  await eraseLearn(page);
  await upload(page, backup);
  await expect(page.getByText(/Копію прочитано без втрати записів: 1 місія/)).toBeVisible();
  await expect(page.getByText(/Симуляції іспиту та голосові записи з файлу не відновлюються/)).toBeVisible();
  const label = page.getByLabel(/Підтверджую: відновлюю лише навчання/);
  await expect(page.getByRole("button", { name: "Відновити навчання" })).toBeDisabled();
  await label.check();
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze();
  expect(axe.violations.filter(v => ["critical", "serious"].includes(v.impact ?? ""))).toEqual([]);
  await page.getByRole("button", { name: "Відновити навчання" }).click();
  await expect(page.getByText(/Навчання відновлено та перечитано зі сховища/)).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("grammar-count")).toContainText(/пройдено 1 з \d+/);
  // The export retains first independent answer and ungraded transfer; restore is not a score reset.
  const reexport = JSON.parse(await exportText(page));
  expect(reexport.learn.state.attempts[0]).toMatchObject({
    firstAnswer: "kirjasto", firstCorrect: false, transferText: "Menen kirjastoon.", transferScoring: "ungraded",
  });
});

test("keyword-mnemonic-retrieval: a problem phrase's own memory cue is exported, survives erase → restore → reload with its schedule", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-practice");
  await page.getByRole("button", { name: /Фрази для життя/ }).click();
  await page.getByRole("button", { name: /^Картка 1 / }).click();
  await page.getByRole("textbox").fill("mennä Suomeen");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Інакше" }).click();
  await page.getByLabel(/Своя асоціація для пам'яті/).fill("мітла мете до Суомі");
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByRole("textbox").fill("Ystäväni muutti Suomeen.");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Твою асоціацію збережено/)).toBeVisible();
  await page.getByRole("button", { name: "До списку карток" }).click();
  await page.getByRole("button", { name: "На головну" }).click();

  const backup = await exportText(page);
  const cards = Object.values(JSON.parse(backup).learn.state.cards) as Array<{ ownCue?: string; stage: number; due: string }>;
  expect(cards).toEqual([expect.objectContaining({ ownCue: "мітла мете до Суомі", stage: 0 })]);
  await eraseLearn(page);
  await upload(page, backup);
  await page.getByLabel(/Підтверджую: відновлюю лише навчання/).check();
  await page.getByRole("button", { name: "Відновити навчання" }).click();
  await expect(page.getByText(/Навчання відновлено та перечитано зі сховища/)).toBeVisible();
  await page.reload();
  const again = Object.values(JSON.parse(await exportText(page)).learn.state.cards);
  expect(again).toEqual(cards);                                                     // cue and schedule exactly as before
});

test("rejects tampered and foreign files; refuses silent merge with existing learning data", async ({ page }) => {
  await page.goto("./");
  await oneMission(page);
  const raw = JSON.parse(await exportText(page));
  await upload(page, JSON.stringify(raw));
  await expect(page.getByText(/Для відновлення потрібен порожній профіль навчання/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Відновити навчання" })).toHaveCount(0);
  await eraseLearn(page);
  raw.learn.state.attempts[0].firstCorrect = "maybe";
  await upload(page, JSON.stringify(raw));
  await expect(page.getByRole("alert")).toContainText("UNSAFE_LEARN_DATA");
  await expect(page.getByRole("button", { name: "Відновити навчання" })).toHaveCount(0);
  await upload(page, '{"format":"foreign"}');
  await expect(page.getByRole("alert")).toContainText("WRONG_FORMAT");
  await page.reload();
  // Nothing was restored: the erased device is new again, so the first run shows (goals went with LEARN data).
  await expect(page.getByRole("region", { name: "Перший раз тут" })).toBeVisible();
  await page.getByRole("button", { name: "Без знайомства — одразу до справ" }).click();
  await expect(page.getByTestId("grammar-count")).toContainText(/пройдено 0 з \d+/);
});

test("a second tab wins the race: restore is refused without overwriting its first attempts", async ({ page, context }) => {
  await page.goto("./");
  await oneMission(page);
  const backup = await exportText(page);
  await eraseLearn(page);
  await upload(page, backup);
  await page.getByLabel(/Підтверджую: відновлюю лише навчання/).check();
  const other = await context.newPage();
  await other.goto("./");
  await oneMission(other);
  await page.getByRole("button", { name: "Відновити навчання" }).click();
  await expect(page.getByRole("alert")).toContainText(/прогрес змінився в іншій вкладці/);
  await page.reload();
  await expect(page.getByTestId("grammar-count")).toContainText(/пройдено 1 з \d+/);
});

test("PSY-07 a text done long ago stays «уже прочитано» once its answers left the recent history (archive), and its repeat is still a repeat; Home says «ще раз» only after a finished diagnostic", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-reading"); await openList(page, "texts");
  await page.getByRole("button", { name: /^Kirjaston kielikahvila/ }).click();
  await page.getByLabel("Vapaa-ajasta ja ystävistä").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByLabel("Väärin").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByLabel(/Mitä tehdään tapaamisen alussa/).fill("Lyhyt tutustumisharjoitus.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Те саме за змістом" }).click();
  await page.getByRole("button", { name: "Далі: написати" }).click();
  await page.getByLabel(/Твій текст фінською/).fill("Hei! Tulen kielikahvilaan ensi viikolla.");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/відповіді з вибором — з першої спроби/)).toBeVisible();
  // A written retell is writing, not the starting diagnostic: no «ще раз» for a diagnostic never taken.
  await page.goto("./");
  await tileSays(page, "nav-diagnostic", "Стартова діагностика");
  await tileSilentOn(page, "nav-diagnostic", "ще раз");

  // As after 120 newer answers: the text's answers leave the recent history and only their ids stay in the archive.
  const backup = JSON.parse(await exportText(page));
  const st = backup.learn.state as { diagnostics: { taskId: string }[]; archivedDiagnosticIds?: string[] };
  st.archivedDiagnosticIds = [...new Set(st.diagnostics.map(d => d.taskId))];
  st.diagnostics = [];
  backup.counts.diagnostics = 0;
  await eraseLearn(page);
  await upload(page, JSON.stringify(backup));
  await page.getByLabel(/Підтверджую: відновлюю лише навчання/).check();
  await page.getByRole("button", { name: "Відновити навчання" }).click();
  await expect(page.getByText(/Навчання відновлено та перечитано зі сховища/)).toBeVisible();

  await page.goto("./");
  await openTile(page, "nav-reading"); await openList(page, "texts");
  const row = page.getByRole("button", { name: /^Kirjaston kielikahvila/ });
  await expect(row).toContainText("уже прочитано");
  await row.click();
  await expect(page.getByTestId("rd-repeat")).toContainText("цього разу відповіді — повторення, без балу");
});

test("MOT-04 progress counts every known answer: after the answers left the recent history (archive), the skill lines and the YKI map keep their totals, a skill trained before is never «ще не тренувалося», and Home never calls it untried", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-reading"); await openList(page, "texts");
  await page.getByRole("button", { name: /^Kirjaston kielikahvila/ }).click();
  await page.getByLabel("Vapaa-ajasta ja ystävistä").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByLabel("Väärin").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByLabel(/Mitä tehdään tapaamisen alussa/).fill("Lyhyt tutustumisharjoitus.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Те саме за змістом" }).click();
  await page.getByRole("button", { name: "Далі: написати" }).click();
  await page.getByLabel(/Твій текст фінською/).fill("Hei! Tulen kielikahvilaan ensi viikolla.");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/відповіді з вибором — з першої спроби/)).toBeVisible();
  const lines = async () => {
    await page.goto("./");
    await page.getByRole("button", { name: "Мій прогрес" }).click();
    const line = (name: string) => page.getByTestId("skill-totals").locator("> li").filter({ has: page.locator("strong", { hasText: new RegExp(`^${name}$`) }) });
    return { reading: await line("Читання").innerText(), writing: await line("Письмо").innerText(),
      map: await page.getByTestId("yki-map-summary").innerText() };
  };
  const before = await lines();
  expect(before.reading).toContain("2 з 2 перевірених відповідей правильні");
  expect(before.writing).toContain("без оцінки — відповіді збережено");
  expect(before.map).not.toMatch(/тема-навичка: 0 з/);

  // As after 120 newer answers: only the ids and the first outcomes stay (the archive), the texts are gone.
  await page.goto("./");
  const backup = JSON.parse(await exportText(page));
  type D = { skill: string; taskId: string; status: string; correct?: boolean };
  const st = backup.learn.state as { diagnostics: D[]; archivedDiagnosticIds?: string[]; archivedFirstDiagnostics?: unknown[] };
  st.archivedDiagnosticIds = st.diagnostics.map(d => d.taskId);
  st.archivedFirstDiagnostics = st.diagnostics.map(d => ({ taskId: d.taskId, skill: d.skill,
    outcome: d.status === "ungraded" ? "ungraded" : d.correct ? "correct" : "incorrect" }));
  st.diagnostics = [];
  backup.counts.diagnostics = 0;
  await eraseLearn(page);
  await upload(page, JSON.stringify(backup));
  await page.getByLabel(/Підтверджую: відновлюю лише навчання/).check();
  await page.getByRole("button", { name: "Відновити навчання" }).click();
  await expect(page.getByText(/Навчання відновлено та перечитано зі сховища/)).toBeVisible();

  const after = await lines();
  expect(after.reading).toContain("2 з 2 перевірених відповідей правильні");
  expect(after.reading.match(/(\d+) без оцінки/)![1]).toBe(before.reading.match(/(\d+) без оцінки/)![1]);
  expect(after.writing).not.toContain("Ще не тренувалося");
  expect(after.writing).not.toContain("відповіді збережено");                         // their texts are no longer kept
  await expect(page.getByTestId("skills-older")).toContainText("з давніших лишився результат першої спроби, без тексту");
  expect(after.map).toBe(before.map);                                                   // the YKI map keeps the tried theme
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Перший раз тут" })).toHaveCount(0);        // old answers only, and no goal: still not a new learner
  await expect(page.getByText("Чому це: з цієї навички ще немає жодної твоєї відповіді.")).toHaveCount(1);   // listening/speaking only…
  await expect(page.locator(".today")).not.toContainText(/Читання|Письмо/);                // …never reading or writing
});
