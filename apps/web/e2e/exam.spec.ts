import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "./fixtures";
import { openConditions } from "./helpers.ts";

const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
/** EXAM firewall: no learning cue, evidence highlight, feedback, key or result anywhere during the attempt. */
async function noLearningAids(page: Page) {
  await expect(page.locator(".learning-cue, .evidence-span, .feedback:not(.error), .draft-note")).toHaveCount(0);
  await expect(page.getByText(/Правильно|ключ:|Tulokset|Підказка/)).toHaveCount(0);
}

test("EXAM rehearsal (XState): no aids before finish, persisted navigation survives reload, results only after a durable finish", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: /Симуляція YKI/ }).click();
  await expect(page.getByRole("heading", { name: "Тренувальна репетиція" })).toBeVisible();
  await expect(page.getByText(/Не офіційний YKI/).first()).toBeVisible();
  await expect(page.locator(".pill", { hasText: "02 · Симуляція YKI" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Aloita/ }).locator('[lang="fi"]')).toHaveText("Aloita");   // WCAG 3.1.2: «Aloita · Почати»
  await page.getByRole("button", { name: /Aloita/ }).click();
  await expect(page.getByText("Tehtävä 1 / 9")).toBeVisible();
  await expect(page.getByText("Harjoituskoe · epävirallinen")).toBeVisible();
  await noLearningAids(page);
  expect(await serious(page)).toEqual([]);
  const first = page.locator('input[type="radio"]').first();
  await first.check();
  await page.getByRole("button", { name: "Seuraava" }).click();
  await expect(page.getByText("Tehtävä 2 / 9")).toBeVisible();
  // A visible next task now implies the checkpoint was committed AND reread, not a pending transition.
  await expect(page.getByText("Tallennettu.", { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: /Симуляція YKI/ }).click();
  await expect(page.getByText("Tehtävä 2 / 9")).toBeVisible();          // resumed from the persisted checkpoint
  await page.getByRole("button", { name: "Edellinen" }).click();
  await expect(page.getByText("Tehtävä 1 / 9")).toBeVisible();
  await expect(page.locator('input[type="radio"]').first()).toBeChecked();
  for (let i = 1; i < 9; i++) {
    await page.getByRole("button", { name: "Seuraava" }).click();
    await expect(page.getByText(`Tehtävä ${i + 1} / 9`)).toBeVisible();
    await noLearningAids(page);
  }
  await page.getByRole("textbox").fill("Valitettavasti en pääse torstaina. Sopisiko perjantai?");
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await expect(page.getByText(/Haluatko lopettaa\? Vastaamatta: 7/)).toBeVisible();
  await noLearningAids(page);
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Tulokset/ }).locator('[lang="fi"]')).toHaveText("Tulokset");
  await expect(page.locator(".eyebrow [lang=\"fi\"]", { hasText: "harjoituskoe" })).toBeVisible();
  await expect(page.getByText(/не оцінюються автоматично/)).toBeVisible();
  await expect(page.locator(".skill-lines li", { hasText: "Говоріння" }).first()).toContainText("1 без оцінки");
  // Each answered item says what the learner chose: a wrong one names the own answer next to the key; an empty one has none.
  const rows = await page.locator("ol.skill-lines > li").allInnerTexts();
  expect(rows.filter(t => /Неправильно/.test(t) && !/твоя відповідь: .+ · ключ:/.test(t))).toEqual([]);
  expect(rows.filter(t => /Без відповіді/.test(t) && /твоя відповідь/.test(t))).toEqual([]);
  expect(rows.filter(t => /Правильно|Неправильно/.test(t))).toHaveLength(1);           // only the first item was answered
  expect(rows.find(t => /Неправильно/.test(t))).toContain("твоя відповідь: Pihalla · ключ: Kellarissa");   // its first shown option is wrong
  // The answers by part, as the attempt ran them: the part as a heading, its text or recording named once above its questions.
  const groups = page.locator(".answer-group");
  await expect(groups.locator("h3")).toHaveText(["Читання · Tekstin ymmärtäminen", "Аудіювання · Puheen ymmärtäminen", "Письмо · Kirjoittaminen", "Говоріння · Puhuminen"]);
  await expect(page.locator('.answer-group[data-skill="reading"] .answer-source')).toHaveText("Текст: Taloyhtiön vesikatko");
  await expect(page.locator('.answer-group[data-skill="listening"] .answer-source')).toHaveText("Запис: Vesikatko ja huoltokäynti");
  await expect(page.locator('.answer-group[data-skill="writing"] .answer-source, .answer-group[data-skill="speaking"] .answer-source')).toHaveCount(0);
  await expect(page.locator('.answer-group[data-skill="reading"] li').first()).toContainText("твоя відповідь: Pihalla · ключ: Kellarissa");
  await expect(page.locator('.answer-group[data-skill="listening"] li')).toHaveCount(4);
  await expect(page.getByText(/%|B1|taitotaso 3/)).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
  await page.reload();
  await page.getByRole("button", { name: /Симуляція YKI/ }).click();
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeVisible();   // finished state is durable
  await page.getByRole("button", { name: "Нова репетиція" }).click();
  await page.getByRole("button", { name: "Так, почати нову" }).click();          // it holds the learner's own words: confirmed first (WCAG 3.3.4)
  await expect(page.getByRole("heading", { name: "Тренувальна репетиція" })).toBeVisible();
});

test("an answered open reading question shows its authored example after the finish, beside «Без оцінки» (TZ-EXAM-16) — never a mark, never inside the attempt", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: /Симуляція YKI/ }).click();
  for (const s of ["Аудіювання", "Письмо", "Говоріння"]) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
  await page.getByRole("button", { name: /Aloita/ }).click();
  for (let i = 1; i < 3; i++) {
    await expect(page.getByText(`Tehtävä ${i} / 3`)).toBeVisible();
    await page.getByRole("button", { name: "Seuraava" }).click();
  }
  await expect(page.getByText("Tehtävä 3 / 3")).toBeVisible();
  await page.getByRole("textbox").fill("Soittaa huoltoyhtiöön heti.");
  await expect(page.getByTestId("exam-example")).toHaveCount(0);                                  // nothing of the kind inside the attempt
  expect(await page.locator("main").innerText()).not.toContain("Ilmoittaa huoltoyhtiölle mahdollisimman pian.");   // the text itself says it otherwise
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeVisible();
  const open = page.locator("ol.skill-lines > li", { hasText: "Mitä asukkaan pitää tehdä, jos hän huomaa töiden jälkeen vesivuodon?" });
  await expect(open).toContainText("Без оцінки · приклад відповіді: Ilmoittaa huoltoyhtiölle mahdollisimman pian.");
  await expect(open.getByTestId("exam-example")).toHaveAttribute("lang", "fi");
  await expect(open.getByTestId("exam-own-text").locator("summary")).toHaveText("Твоя відповідь · 3 слова");   // own words stay beside it
  await expect(page.getByTestId("exam-example")).toHaveCount(1);                                  // a choice keeps its key, no example
  expect(await page.locator("main").innerText()).not.toMatch(/рівень|\d\s*%|бал(?:и|ів)?\b|taso/i);
  expect(await serious(page)).toEqual([]);
});

test("after the finish an open answer can be read again — the learner's own words with their line breaks, collapsed, with a word count; never before the finish, never for a choice or an empty answer", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: /Симуляція YKI/ }).click();
  await page.getByRole("button", { name: /Aloita/ }).click();
  await expect(page.getByText("Tehtävä 1 / 9")).toBeVisible();
  await page.locator('input[type="radio"]').first().check();
  for (let i = 1; i < 8; i++) {
    await page.getByRole("button", { name: "Seuraava" }).click();
    await expect(page.getByText(`Tehtävä ${i + 1} / 9`)).toBeVisible();
  }
  await page.getByRole("textbox").fill("Hei!\nHaluaisin kysyä kurssista.");                       // writing, two lines
  await page.getByRole("button", { name: "Seuraava" }).click();
  await expect(page.getByText("Tehtävä 9 / 9")).toBeVisible();
  await page.getByRole("textbox").fill("Valitettavasti en pääse torstaina.");                     // a typed speaking plan
  await expect(page.getByTestId("exam-own-text")).toHaveCount(0);                                 // nothing of the kind inside the attempt
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeVisible();
  const own = page.getByTestId("exam-own-text");
  await expect(own).toHaveCount(2);                                                               // writing + speaking plan; the empty open reading answer has none
  const writing = page.locator("ol.skill-lines > li", { hasText: "Kirjoita kurssin järjestäjälle" }).getByTestId("exam-own-text");
  await expect(writing.locator("summary")).toHaveText("Твоя відповідь · 4 слова");
  await expect(writing.locator(".own-answer-text")).toBeHidden();                                 // collapsed: the list stays short
  await writing.locator("summary").click();
  const text = writing.locator(".own-answer-text");
  await expect(text).toHaveAttribute("lang", "fi");
  expect(await text.evaluate(e => e.textContent)).toBe("Hei!\nHaluaisin kysyä kurssista.");
  expect(await text.evaluate(e => getComputedStyle(e).whiteSpace)).toBe("pre-wrap");              // the line break stays a line break
  await expect(page.locator("ol.skill-lines > li", { hasText: "Missä huoltotyöt tehdään?" }).getByTestId("exam-own-text")).toHaveCount(0);
  await expect(page.locator("ol.skill-lines > li", { hasText: "Mitä pitää tehdä" }).getByTestId("exam-example")).toHaveCount(0);   // unanswered: no example
  await expect(page.locator("ol.skill-lines > li", { hasText: "Sinun pitää muuttaa" }).getByTestId("exam-own-text").locator("summary")).toHaveText("Твоя відповідь · 4 слова");
  expect(await serious(page)).toEqual([]);
});

test("EXAM practice timer is labelled unofficial and visible; LEARN progress is untouched by the rehearsal", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: /Симуляція YKI/ }).click();
  await openConditions(page);
  await page.getByRole("radio", { name: "15 хв" }).check();
  await page.getByRole("button", { name: /Aloita/ }).click();
  await expect(page.locator(".pill", { hasText: /Harjoitusaika 1[45]:/ })).toBeVisible();
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  for (const skill of ["Читання", "Аудіювання", "Письмо", "Говоріння"])
    await expect(page.locator(".skill-lines li").filter({ has: page.locator("strong", { hasText: new RegExp(`^${skill}$`) }) })).toContainText("Ще не тренувалося");
});

test("EXAM-03 subtest (speaking only) + draft autosave survives reload without navigation + EXAM-09 history after finish", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: /Симуляція YKI/ }).click();
  await expect(page.getByText("Ще немає завершених репетицій.")).toBeVisible();
  for (const s of ["Читання", "Аудіювання", "Письмо"]) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
  await expect(page.getByText(/не «офіційний частковий YKI»/)).toBeVisible();
  await page.getByRole("button", { name: /Aloita/ }).click();
  await expect(page.getByText("Tehtävä 1 / 1")).toBeVisible();
  await expect(page.locator(".pill", { hasText: "Osakoeharjoitus: Puhuminen · epävirallinen" })).toBeVisible();
  await page.getByRole("textbox").fill("Valitettavasti en pääse torstaina. Sopisiko perjantai kello kymmenen?");
  await expect(page.getByText("Tallennettu.", { exact: true })).toBeVisible({ timeout: 5000 });        // autosaved, no navigation
  await page.reload();
  await page.getByRole("button", { name: /Симуляція YKI/ }).click();
  await expect(page.getByRole("textbox")).toHaveValue("Valitettavasti en pääse torstaina. Sopisiko perjantai kello kymmenen?");
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeVisible();
  await page.getByRole("button", { name: "Нова репетиція" }).click();
  // WCAG 3.3.4: the rehearsal holds the learner's own words, so clearing it is confirmed first — and can be cancelled.
  const confirm = page.getByTestId("exam-new-confirm");
  await expect(confirm).toContainText("Нова репетиція прибере цю з пристрою разом із твоїми відповідями — 1 текст. В історії лишиться тільки підсумок.");
  await expect(confirm).toContainText("Письмо й говоріння можна спершу зберегти кнопкою «Завантажити пакет для викладача» вище.");
  await expect(confirm.locator("p")).toBeFocused();
  await page.getByRole("button", { name: "Скасувати" }).click();
  await expect(page.getByRole("button", { name: "Нова репетиція" })).toBeFocused();
  await expect(page.getByTestId("exam-own-text")).toHaveCount(1);                       // nothing was cleared
  await page.getByRole("button", { name: "Нова репетиція" }).click();
  await page.getByRole("button", { name: "Так, почати нову" }).click();
  const history = page.locator(".exam-history li");
  await expect(history).toHaveCount(1);
  await expect(history.first()).toContainText("Говоріння: 1 без оцінки");
  await expect(history.first()).toContainText("Не прогноз складання YKI");
  expect(await serious(page)).toEqual([]);
});

test("EXAM-10: writing typed just before the page is hidden (another app, the phone locks) is saved at once — the attempt resumes with it after the tab is discarded", async ({ page, context }) => {
  await page.clock.install();                                                 // the page's timers run only when the test lets them
  await page.goto("./");
  await page.getByRole("button", { name: /Симуляція YKI/ }).click();
  for (const s of ["Читання", "Аудіювання", "Говоріння"]) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
  await page.getByRole("button", { name: /Aloita/ }).click();
  await expect(page.getByText(/Tehtävä 1 \//)).toBeVisible();
  // Time stops right after the typing: the editor's 1.2 s autosave pause can never end on its own, so only hiding the
  // page can save the text (a fixed short wait before closing was a race on a busy machine).
  await page.clock.pauseAt(Date.now() + 60_000);
  await page.getByRole("textbox").first().pressSequentially("Hei! Kirjoitan teille, koska", { delay: 5 });
  await expect(page.getByText("Luonnos tallentuu pian.")).toBeVisible();      // waiting for the pause, nothing written yet
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.getByText("Tallennettu.", { exact: true })).toBeVisible();   // saved by hiding, with the pause still running
  await page.close({ runBeforeUnload: false });
  await context.clock.resume();                                               // the clock belongs to the context: time runs again
  const again = await context.newPage();
  await again.goto("./");
  await again.getByRole("button", { name: /Симуляція YKI/ }).click();
  await expect(again.getByText("Jatkat keskeytynyttä harjoitusta. Vastauksesi on tallennettu.")).toBeVisible();
  await expect(again.getByRole("textbox").first()).toHaveValue("Hei! Kirjoitan teille, koska");
});

test("at least one skill must be chosen before starting", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: /Симуляція YKI/ }).click();
  for (const s of ["Читання", "Аудіювання", "Письмо", "Говоріння"]) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
  await expect(page.getByRole("button", { name: /Aloita/ })).toBeDisabled();
  await expect(page.getByRole("alert")).toContainText("Обери хоча б одну навичку");
});


test("E07: unfinished IME composition cannot finish writing; exact Finnish Unicode survives autosave, reload and final submission", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: /Симуляція YKI/ }).click();
  for (const s of ["Читання", "Аудіювання", "Говоріння"]) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
  await page.getByRole("button", { name: /Aloita/ }).click();
  await expect(page.getByText("Tehtävä 1 / 1")).toBeVisible();
  const editor = page.getByRole("textbox");
  const exact = "Hyvää päivää! Kävin Töölössä. ysta\u0308vä ja äiti.";
  await editor.focus(); // actual IME sessions start in the focused editor; avoid synthetic pre-focus composition races
  await editor.dispatchEvent("compositionstart", { data: "ä" });
  await expect(page.getByText(/Syöttö kesken/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Lopeta koe" })).toBeDisabled();
  // Playwright fill() finishes a synthetic IME composition in Firefox. Use the native
  // setter and a composing input event so all three browser engines exercise the
  // *intermediate* editor state without an implicit blur/compositionend.
  await editor.evaluate((node, text) => {
    const el = node as HTMLTextAreaElement;
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
    if (!setter) throw new Error("No native textarea setter");
    setter.call(el, text);
    el.dispatchEvent(new InputEvent("input", {
      bubbles: true, data: text, inputType: "insertCompositionText", isComposing: true,
    }));
  }, exact);
  await expect(editor).toHaveValue(exact);
  await expect(page.getByRole("button", { name: "Lopeta koe" })).toBeDisabled();
  await editor.dispatchEvent("compositionend", { data: "ä" });
  await expect(page.getByRole("button", { name: "Lopeta koe" })).toBeEnabled();
  await expect(page.getByText("Tallennettu.", { exact: true })).toBeVisible({ timeout: 8000 });
  await page.reload();
  await page.getByRole("button", { name: /Симуляція YKI/ }).click();
  await expect(page.getByRole("textbox")).toHaveValue(exact);
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeVisible();
  await page.getByRole("button", { name: "На головну" }).click();
  await page.getByRole("button", { name: "Мої дані: копія й видалення" }).click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Завантажити мої дані (JSON)" }).click()]);
  const exported = JSON.parse(readFileSync((await download.path())!, "utf8"));
  expect(exported.exam.current.session.answers["d-w1"]).toBe(exact);
  expect(exported.exam.current.session.finishedAt).not.toBeNull();
  expect(exported.exam.history[0].bySkill.writing.ungraded).toBe(1);
  expect(JSON.stringify(exported)).not.toMatch(/officialGrade|ykiPassPrediction/);
});

test("TZ-EXAM-03/04: three exam profiles with honest availability, six separate fidelity statuses, profile shown on every exam screen", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: /Симуляція YKI/ }).click();
  await openConditions(page);
  await expect(page.getByRole("radio", { name: /Тренувальний/ })).toBeChecked();
  await expect(page.getByRole("radio", { name: /За спостереженням демо OPH/ })).toBeDisabled();
  await expect(page.getByRole("radio", { name: /Підтверджений іспит 2027/ })).toBeDisabled();
  await expect(page.getByText(/Ще немає жодного спостереження демо OPH/)).toBeVisible();
  await expect(page.getByText(/Підтверджено 0 з 19 критичних параметрів/)).toBeVisible();
  const panel = page.locator(".exam-fidelity");
  await expect(panel.locator("[data-dimension]")).toHaveCount(6);
  await expect(panel.locator('[data-dimension="F4"]')).toContainText("не підтверджено");
  await expect(panel.locator('[data-dimension="F5"]')).toContainText("не підтверджено");
  await expect(panel.locator('[data-dimension="F6"]')).toContainText("не підтверджено");
  await expect(panel).toContainText("0 з 19");
  expect(await panel.innerText()).not.toMatch(/\d\s*%/);                                   // never one "accuracy" percentage
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: /Aloita/ }).click();
  await expect(page.getByText("Tehtävä 1 / 9")).toBeVisible();
  await expect(page.getByTestId("exam-profile")).toHaveText("Profiili: Harjoitus");
  await page.getByRole("button", { name: "Seuraava" }).click();
  await expect(page.getByText("Tehtävä 2 / 9")).toBeVisible();
  await expect(page.getByTestId("exam-profile")).toHaveText("Profiili: Harjoitus");
  await page.reload();
  await page.getByRole("button", { name: /Симуляція YKI/ }).click();
  await expect(page.getByText("Tehtävä 2 / 9")).toBeVisible();                            // resumed from the checkpoint
  await expect(page.getByTestId("exam-profile")).toHaveText("Profiili: Harjoitus");         // the pinned profile survives reload
});

test("rater package (TZ-EXAM-16): after a finished rehearsal the learner downloads their writing/speaking with the prompts, OPH criterion names and an empty rating form; the app rates nothing", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: /Симуляція YKI/ }).click();
  for (const s of ["Читання", "Аудіювання", "Письмо"]) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
  await page.getByRole("button", { name: /Aloita/ }).click();
  await expect(page.getByText("Tehtävä 1 / 1")).toBeVisible();                              // the item is open (its checkpoint is saved)
  const answer = page.getByRole("textbox");
  await expect(answer).toBeEnabled();
  await answer.fill("Valitettavasti en pääse torstaina. <b>Sopisiko</b> perjantai?");
  await expect(answer).toHaveValue("Valitettavasti en pääse torstaina. <b>Sopisiko</b> perjantai?");
  await expect(page.getByText("Tallennettu.", { exact: true })).toBeVisible({ timeout: 5000 });
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await expect(page.getByText(/Vastaamatta: 0/)).toBeVisible();                             // the answer counts before finishing
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeVisible();
  await expect(page.locator(".skill-lines li", { hasText: "Говоріння" }).first()).toContainText("1 без оцінки");
  const box = page.getByTestId("rater-package");
  await expect(box).toContainText("оцінку ставить лише людина");
  const [download] = await Promise.all([page.waitForEvent("download"), box.getByRole("button", { name: "Завантажити пакет для викладача" }).click()]);
  expect(download.suggestedFilename()).toMatch(/^hospodar-yki-rater-package-\d{4}-\d{2}-\d{2}\.html$/);
  const html = readFileSync(await download.path(), "utf8");
  expect(html).toContain("Valitettavasti en pääse torstaina. &lt;b&gt;Sopisiko&lt;/b&gt; perjantai?");   // escaped
  expect(html).toContain("Puhumisen_arviointikriteerit.pdf");
  expect(html).toContain("☐ 4");
  expect(html).not.toMatch(/☑|<script/);
});

test("rater package is offered only when there is writing or speaking to rate", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: /Симуляція YKI/ }).click();
  for (const s of ["Читання", "Аудіювання", "Письмо"]) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
  await page.getByRole("button", { name: /Aloita/ }).click();                         // speaking, left unanswered
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeVisible();
  await expect(page.getByTestId("rater-package")).toHaveCount(0);
});
