import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { openReviewer } from "./helpers.ts";

/** S2 reviewer workspace (docs/29 stage 1, QL-01): walk on the real screen in a sandbox, keys beside it, decide, download. */
const REPO = resolve(process.cwd(), "../..");
if (!existsSync(resolve(REPO, "scripts/apply_review_decisions.py"))) throw new Error(`run from apps/web (repo root not found at ${REPO})`);

async function axe(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  return r.violations.filter(v => v.impact === "serious" || v.impact === "critical").map(v => `${v.id}: ${v.nodes.length}`);
}
/** Revision of the learner's own progress row (null = never written). */
const learnerRevision = (page: Page) => page.evaluate(() => new Promise<number | null>((done, fail) => {
  const req = indexedDB.open("hospodar-yki:web:v1");
  req.onerror = () => fail(req.error);
  req.onsuccess = () => {
    const db = req.result;
    if (!db.objectStoreNames.contains("learner")) { db.close(); done(null); return; }
    const get = db.transaction("learner").objectStore("learner").get("current");
    get.onsuccess = () => { db.close(); done((get.result as { revision?: number } | undefined)?.revision ?? null); };
  };
}));
const sandboxes = (page: Page) => page.evaluate(async () =>
  (await indexedDB.databases()).map(d => d.name ?? "").filter(n => n.startsWith("hospodar-yki:review-sandbox:")));

test("a learner is warned before keys are shown; the workspace lists every LEARN bank and is accessible", async ({ page }) => {
  await page.goto("./#review");
  await expect(page.getByRole("heading", { name: "Робоче місце рецензента" })).toBeVisible();
  await expect(page.getByText(/Якщо ти вчишся з цим застосунком, не відкривай/)).toBeVisible();
  expect(await axe(page)).toEqual([]);
  await page.getByRole("button", { name: "Я рецензент(ка) — відкрити" }).click();
  await expect(page.getByRole("heading", { name: "Робоче місце рецензента" })).toBeVisible();
  await expect(page.locator("tr[data-bank]")).toHaveCount(104);                      // + short meanings and what an ending says (glosses, finnish-morph-contrast); + further sentences for a rule that did not hold, six sentences near a course set (spaced-retrieval, graduated-task-sequencing); + new sentences for what a check missed (spaced-retrieval); + real Finnish by themes (extensive-reading, evidence-guided-listening); + trainings with a clock (yki-constructive-alignment, digital-task-literacy); + two games: people and the café (gamification); + a writer's line of thought (yki-constructive-alignment); + the attitude of a speaker (evidence-guided-listening, graduated-task-sequencing); + dictionary words in phrases read by native speakers (high-variability-phonetics, evidence-guided-listening); + one matter for two listeners (pragmatic-speech-acts, yki-constructive-alignment); + fast speech of real conversations (evidence-guided-listening, kirja-puhe); + two opinions on one question (yki-constructive-alignment, graduated-task-sequencing); + a personal sentence said about everybody (writing-revision, contrast-uk-fi); + the core words (R8-16, spaced-retrieval); + several texts at a time (QL-07, unseen-diagnostics); + listening twice (QL-07, evidence-guided-listening); + speaking tasks (LEARN-10, yki-constructive-alignment); + writing tasks (yki-constructive-alignment, writing-revision); + phone calls (LEARN-10, negotiation-repair-dialogues); + an unscripted conversation (kirja-puhe); + told stories (yki-constructive-alignment, task-repetition-transfer); + the parts of a long word (chunk-learning, productive-paraphrasing); + two thoughts as one sentence (explicit-context-grammar, writing-revision); + the form of a place (contrast-uk-fi, IV2-04); + theme words (R8-16); + long texts (IV-05); + words of tasks and instructions (EXAM-05); + the form of the object (explicit-context-grammar, M3-05); + the case a verb asks for (chunk-learning, M3-06); + new sentences for a returning «Значення → форма» task (explicit-context-grammar); + the stem of a word (finnish-morph-contrast); + stories read by a person (comprehensible-input); + one sentence in two voices (high-variability-phonetics, shadowing); + video lessons (CURATED-10); + long and short sounds (high-variability-phonetics); + speech acts (pragmatic-speech-acts); + cues on the learner's own text (LEARN-11); + course recordings and the course plan (LEARN-02); + spoken and written Finnish (kirja-puhe); + collocation sets (corpus-collocation-noticing); + media library questions under YouTube links and Yle episodes; + photo as a YKI situation (information-gap-decisions); + words of a photo (multimedia-dual-code); + graded reading library (extensive-reading); + corpus discovery sets (guided-corpus-discovery); + listening transcript glosses; + questions for a writing partner (peer-writing-with-prompts); + reading word glosses (IV2-01); + recordings, corpus forms, tenses, clock, video questions, masterclasses, external missions (CURATED-09); + YouTube video missions (CURATED-10); rubric labels hold no Finnish; + the reasons of the text breakdown (feedback-uptake)
  await expect(page.getByTestId("review-summary")).toContainText("Твоїх рішень у цьому браузері: 0");
  await expect(page.getByText(/Завдання симуляції тут не показано/)).toBeVisible();
  expect(await axe(page)).toEqual([]);
});

test("walking a task saves only into a throwaway sandbox: learner progress is never written and the sandbox is deleted", async ({ page }) => {
  await page.goto("./");
  await expect(page.locator(".today")).toBeVisible();
  expect(await learnerRevision(page)).toBeNull();
  await openReviewer(page);
  await page.getByRole("button", { name: "Граматика в контексті (пропуск у реченні)" }).click();
  await page.getByRole("list", { name: "Одиниці банку" }).getByRole("button").first().click();
  await expect(page.locator(".review-key").first()).toBeVisible();                          // keys beside the task, before walking
  await page.getByRole("button", { name: "Пройти як учень" }).click();
  await expect(page.getByText(/Пісочниця рецензента/)).toBeVisible();
  await expect(page.locator(".review-key")).toHaveCount(0);                                   // the walk shows what a learner sees
  await page.getByLabel("Впиши пропущену форму фінською").fill("väärä");
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByRole("heading", { name: "Спробуй виправити сам(а)" })).toBeVisible();
  await page.getByLabel("Впиши пропущену форму фінською").fill("väärä");
  await page.getByRole("button", { name: "Перевірити ще раз" }).click();
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await page.getByLabel(/Твоє власне речення/).fill("Oma lause.");
  await page.getByRole("button", { name: "Зберегти місію" }).click();
  await expect(page.getByText(/Збережено на цьому пристрої/)).toBeVisible();
  expect(await sandboxes(page)).toHaveLength(1);                                             // the save landed in the sandbox
  expect(await learnerRevision(page)).toBeNull();                                            // …and never in learner progress
  expect(await axe(page)).toEqual([]);
  await page.getByRole("button", { name: "Вийти з проходження" }).click();
  await expect(page.getByRole("heading", { name: "Рішення рецензента" })).toBeVisible();
  await expect.poll(() => sandboxes(page)).toEqual([]);
  expect(await learnerRevision(page)).toBeNull();
  await page.goto("./");
  await expect(page.getByTestId("grammar-count")).toContainText(/пройдено 0 з \d+/);
});

test("an approval without the required card fields is refused; complete decisions survive a reload and download as a file the repository script accepts", async ({ page }) => {
  await openReviewer(page);
  await page.getByLabel("Псевдонімний ідентифікатор рецензента").fill("s2-rev-01");
  await page.getByLabel("Псевдонімний ідентифікатор рецензента").press("Tab");
  await page.getByRole("button", { name: "Фрази для життя" }).click();
  await page.getByRole("list", { name: "Одиниці банку" }).getByRole("button").first().click();
  await page.getByLabel(/Схвалити: фінська, ключ, варіанти й права перевірено/).check();
  await page.getByRole("button", { name: "Записати рішення" }).click();
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("Рішення не записано");
  await expect(alert).toContainText("Обери рівень");
  await expect(alert).toContainText("що учень зможе зробити фінською");
  await expect(alert).toContainText("ключ і всі прийнятні варіанти");
  expect(await axe(page)).toEqual([]);
  await page.getByLabel("Рівень").selectOption("B1.1");
  await page.getByLabel("Що учень зможе зробити фінською після завдання").fill("Розповісти, коли переїхав(ла) до Фінляндії.");
  await page.getByLabel("Я перевірив(ла) ключ і всі прийнятні варіанти відповіді").check();
  await page.getByRole("button", { name: "Записати рішення" }).click();
  await expect(page.getByText(/Рішення «схвалити» записано/)).toBeVisible();
  await expect(page.getByTestId("repo-status")).toHaveText("Не рецензовано");                // nothing reaches the repository from the browser

  await page.getByRole("button", { name: "Наступна одиниця" }).click();
  await page.getByLabel("Повернути автору з причиною").check();
  await page.getByRole("button", { name: "Записати рішення" }).click();
  await expect(page.getByRole("alert")).toContainText("Обери хоча б одну причину повернення");
  await page.getByLabel(RegExp("Ключ або прийнятні варіанти")).check();
  await page.getByLabel("Що саме виправити").fill("Додай варіант без займенника: «Muutin tänne syksyllä».");
  await page.getByRole("button", { name: "Записати рішення" }).click();
  await expect(page.getByText(/Рішення «повернути» записано/)).toBeVisible();

  await page.reload();
  await page.getByRole("button", { name: "Я рецензент(ка) — відкрити" }).click();
  await expect(page.getByTestId("review-summary")).toContainText("Твоїх рішень у цьому браузері: 2");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /Завантажити файл рецензій \(2\)/ }).click()]);
  const path = (await download.path())!;
  const file = JSON.parse(readFileSync(path, "utf8"));
  expect(file.schema).toBe("hospodar-review-decisions-v1");
  expect(file.decisions.map((d: { decision: string }) => d.decision).sort()).toEqual(["approve", "return"]);
  expect(file.decisions.every((d: { reviewer_id: string; file: string }) => d.reviewer_id === "s2-rev-01" && d.file === "knowledge/dictionaries/b1/contextual-chunks-v1.json")).toBe(true);
  const out = execFileSync("python3", ["scripts/apply_review_decisions.py", path, "--dry-run"], { cwd: REPO, encoding: "utf8" });
  expect(out).toContain("PASS 2 decisions: 1 approved (s2_reviewed), 1 returned");             // the browser hash = the repository hash
});

test("a 0-based key reads as the option it points at; each unit opens at its title; a bank is worked through from decision to decision, and back in a list the row the reviewer came from keeps the focus", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });                                    // a long unit on a phone: the form is far below the task
  await openReviewer(page);
  await page.getByLabel("Псевдонімний ідентифікатор рецензента").fill("s2-rev-01");
  await page.getByLabel("Псевдонімний ідентифікатор рецензента").press("Tab");
  await page.getByRole("button", { name: "Тексти для читання", exact: true }).click();
  const units = page.getByRole("list", { name: "Одиниці банку" }).getByRole("button");
  await expect(units.first()).toBeVisible();
  const total = await units.count();
  await expect(page.getByTestId("bank-progress")).toHaveText(`Твоїх рішень у цьому банку: 0 з ${total}.`);
  await units.first().click();

  // correct_index counts from 0: the row names the option itself, the same words as that line of the options list
  const keyRow = page.locator(".review-key").filter({ has: page.locator("dt", { hasText: /^correct_index/ }) }).first();
  const index = Number(await keyRow.locator("dd > code").first().innerText());
  const options = keyRow.locator("xpath=preceding-sibling::div[dt[starts-with(normalize-space(.), 'options_fi')]]").locator("dd li");
  await expect(keyRow.getByTestId("review-key-option").locator('[lang="fi"]')).toHaveText(await options.nth(index).innerText());
  await expect(page.locator("#rv-level-file")).toHaveCount(0);                                   // the author's level waits for the approval card…
  await page.getByLabel(/Схвалити: фінська, ключ, варіанти й права перевірено/).check();
  await expect(page.locator("#rv-level-file")).toContainText("У файлі: level_hint = ");        // …and is shown beside the choice, never chosen
  await expect(page.getByLabel("Рівень")).toHaveValue("");

  // the next unit opens at its title — not at its decision form with the new task off-screen above
  await page.getByRole("button", { name: "Наступна одиниця" }).click();
  await expect(page.locator("#unit-title")).toBeFocused();
  await expect(page.locator("#unit-title")).toBeInViewport();
  await expect(page.locator(".review-unit .eyebrow")).toContainText(`2 з ${total}`);
  await page.getByLabel("Повернути автору з причиною").check();
  await page.getByLabel(RegExp("Ключ або прийнятні варіанти")).check();
  await page.getByLabel("Що саме виправити").fill("Перевір, чи в питанні 2 не дві правильні відповіді.");
  await page.getByRole("button", { name: "Записати рішення" }).click();
  await expect(page.getByText(/Рішення «повернути» записано/)).toBeVisible();
  await page.getByRole("button", { name: `Далі: одиниця без твого рішення (лишилось ${total - 1})` }).click();
  await expect(page.locator(".review-unit .eyebrow")).toContainText(`3 з ${total}`);
  await expect(page.locator("#unit-title")).toBeFocused();
  await expect(page.locator("#unit-title")).toBeInViewport();

  // back in the bank: the row of the unit just left keeps the focus, and the bank counts the decision
  await page.getByRole("button", { name: "До банку" }).click();
  await expect(units.nth(2)).toBeFocused();
  await expect(units.nth(2)).toBeInViewport();
  await expect(units.nth(1)).toContainText("твоє рішення: повернути");
  await expect(page.getByTestId("bank-progress")).toHaveText(`Твоїх рішень у цьому банку: 1 з ${total}.`);
  await page.getByRole("button", { name: "До всіх банків" }).click();
  await expect(page.locator('tr[data-bank="reading"] button')).toBeFocused();

  // a bank with every unit decided says where the decisions go next, and leads there
  await page.getByRole("button", { name: "Репліки партнера: уточнення й зміна умови" }).click();
  await page.getByRole("list", { name: "Одиниці банку" }).getByRole("button").first().click();
  await page.getByLabel("Повернути автору з причиною").check();
  await page.getByLabel(RegExp("Ключ або прийнятні варіанти")).check();
  await page.getByLabel("Що саме виправити").fill("Додай варіант відповіді з умовним способом.");
  await page.getByRole("button", { name: "Записати рішення" }).click();
  await expect(page.getByTestId("bank-all-decided")).toContainText("файл рецензій");
  await expect(page.getByRole("button", { name: /Далі: одиниця без твого рішення/ })).toHaveCount(0);
  await page.getByRole("button", { name: "До всіх банків" }).click();
  await expect(page.locator('tr[data-bank="negotiation"] button')).toBeFocused();
  await expect(page.getByRole("button", { name: /Завантажити файл рецензій \(2\)/ })).toBeEnabled();
  expect(await axe(page)).toEqual([]);
});

test("every unit's browser hash equals the repository hash (one file format, one hash, in every engine)", async ({ page }) => {
  test.setTimeout(75_000);                                                   // up to 24 s in WebKit in CI
  await openReviewer(page);
  const requests: { file: string; id: string; hash: string }[] = [];
  await expect(page.locator("tr[data-bank]").first()).toBeVisible();
  const banks = await page.locator("tr[data-bank]").count();
  for (let i = 0; i < banks; i++) {
    await page.locator("tr[data-bank]").nth(i).getByRole("button").click();
    const rows = page.locator("li[data-unit]");
    await expect(rows.first()).not.toHaveAttribute("data-hash", "");
    requests.push(...await rows.evaluateAll(els => els.map(e => ({ file: e.getAttribute("data-file")!, id: e.getAttribute("data-unit")!, hash: e.getAttribute("data-hash")! }))));
    await page.getByRole("button", { name: "До всіх банків" }).click();
  }
  expect(requests.length).toBeGreaterThan(400);
  const python = JSON.parse(execFileSync("python3", ["scripts/validate_content_publication.py", "--hash-items"],
    { cwd: REPO, encoding: "utf8", input: JSON.stringify(requests.map(r => ({ file: r.file, id: r.id }))) })) as { file: string; id: string; matches: number; hash: string }[];
  const mismatched = requests.filter((r, i) => python[i]!.matches !== 1 || python[i]!.hash !== r.hash).map(r => `${r.file}#${r.id}`);
  expect(mismatched).toEqual([]);
});

test("item-writing cues beside a key: «clearly the longest» and «only option word for word in the text» are named for the reviewer to judge; a key without them gets none", async ({ page }) => {
  await openReviewer(page);
  const units = page.getByRole("list", { name: "Одиниці банку" });
  const keyRow = () => page.locator(".review-key").filter({ has: page.locator("dt", { hasText: /^correct_index/ }) }).first();
  const TEXTS = "Тексти для читання";
  const cases: [string, RegExp, string | null][] = [
    ["Сталі звороти: яке дієслово? Речення з корпусу UD Finnish-FTB (CC BY 4.0)", /Звернути увагу/, "ключ помітно найдовший із варіантів — уважний учень може вгадати за довжиною; вирішуєш ти"],
    [TEXTS, /Lauantain poikkeusreitti/, "ключ дослівно є в тексті, а інших варіантів там немає — його можна знайти пошуком слова, не розуміючи; вирішуєш ти"],
    [TEXTS, /Kirjaston kielikahvila/, null],
  ];
  for (const [bank, title, cue] of cases) {
    await page.getByRole("button", { name: bank, exact: true }).click();
    await units.getByRole("button", { name: title }).click();
    await expect(page.locator("#unit-title")).toContainText(title);
    if (cue) await expect(keyRow().getByTestId("review-key-cue")).toHaveText(cue);
    else await expect(keyRow().getByTestId("review-key-cue")).toHaveCount(0);
    await page.getByRole("button", { name: "До банку", exact: true }).click();
    await page.getByRole("button", { name: "До всіх банків" }).click();
  }
  expect(await axe(page)).toEqual([]);
});

test("a decision never waits for the hashes of the other units: with a slow hash the opened unit is recorded at once (regression: every unit was hashed one after another, so a growing repository blocked the first decision)", async ({ page }) => {
  await page.addInitScript(() => {
    const real = crypto.subtle.digest.bind(crypto.subtle);
    crypto.subtle.digest = ((algorithm: AlgorithmIdentifier, data: BufferSource) => new Promise(r => setTimeout(r, 40)).then(() => real(algorithm, data))) as typeof crypto.subtle.digest;
  });
  await openReviewer(page);
  await page.getByLabel("Псевдонімний ідентифікатор рецензента").fill("ed-01");
  await page.getByLabel("Псевдонімний ідентифікатор рецензента").press("Tab");
  await page.getByRole("button", { name: "Фрази для життя" }).click();
  await page.getByRole("list", { name: "Одиниці банку" }).getByRole("button").first().click();
  await page.getByLabel("Повернути автору з причиною").check();
  await page.getByLabel(RegExp("Ключ або прийнятні варіанти")).check();
  await page.getByLabel("Що саме виправити").fill("Додай варіант без займенника.");
  await page.getByRole("button", { name: "Записати рішення" }).click();
  await expect(page.getByText(/Рішення «повернути» записано/)).toBeVisible({ timeout: 3000 });   // one after another: 40 ms × hundreds of units
  await expect(page.getByRole("alert")).toHaveCount(0);
});
