import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, openList, openTile, goOn } from "./fixtures";

const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const DRAFT = "Hei! Kylpyhuoneen seinässä on tumma läikkä. Voitteko tulla katsomaan?";
const MODEL_START = "Huomasin kylpyhuoneen seinässä tumman läikän";

async function toTransfer(page: Page) {
  await page.goto("./");
  await openTile(page, "nav-writing"); await openList(page, "formal");
  await page.getByRole("button", { name: /Kosteusvaurio epäilyttää/ }).click();
  await expect(page.getByText(MODEL_START)).toHaveCount(0);
  await expect(page.getByText("Minulla on huono seinä")).toHaveCount(0);
  await page.getByLabel(/Твій текст фінською/).fill(DRAFT);
  await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
  await page.getByLabel("paikka").check();
  await page.getByRole("button", { name: "Зберегти чернетку й далі" }).click();
  await expect(page.getByRole("heading", { name: "Знайди проблеми в чужій чернетці" })).toBeVisible();
  await expect(page.locator(".learning-cue")).toHaveCount(0);
  // the other person's draft is judged against the task, so the task and its points stay in view
  await expect(page.getByTestId("clinic-task-again")).toContainText(/Завдання: Kirjoita isännöitsijälle.*що має бути в тексті: paikka · ajankohta/);
  await page.getByLabel(/Minulla on huono seinä kylpyhuone/).check();
  await page.getByRole("button", { name: "Показати, що варто змінити" }).click();
  await expect(page.getByText("Ти це помітив(ла).")).toHaveCount(1);
  await expect(page.getByText("Це варто змінити.")).toHaveCount(2);
  await expect(page.getByText(MODEL_START)).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Далі: зразок" }).click();
  await expect(page.getByText(MODEL_START)).toBeVisible();
  await expect(page.getByTestId("clinic-task-again")).toContainText("Kirjoita isännöitsijälle");
  await page.getByRole("button", { name: "Переписати свій текст" }).click();
  await expect(page.getByTestId("clinic-task-again")).toContainText("Kirjoita isännöitsijälle");   // rewriting to the task
  const rewrite = page.getByLabel(/Твій переписаний текст/);
  await expect(rewrite).toHaveValue(DRAFT);
  // CURATED-09: the rubric's criteria as a wider self-check — labels only, never a weight, score or YKI scale.
  const criteria = page.getByTestId("writing-criteria");
  await criteria.locator("summary").click();
  await expect(criteria.locator("li")).toHaveCount(5);
  await expect(criteria).toContainText("Виконання завдання");
  expect(await criteria.innerText()).not.toMatch(/\d+\s*%|\b(30|25|15)\b|бал[іи]в/);
  await rewrite.fill(DRAFT + " Olen kotona arkisin kello 17 jälkeen.");
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await expect(page.getByRole("heading", { name: "Нова ситуація — без зразка" })).toBeVisible();
  await expect(page.getByText(MODEL_START)).toHaveCount(0);
  await expect(page.getByTestId("clinic-task-again")).toHaveCount(0);                              // the new task has its own prompt
  await expect(page.getByText(DRAFT)).toHaveCount(0);
}

test("writing criteria (CURATED-09): the rewrite step offers the rubric's criteria as a wider self-check — labels only, no weight, score or YKI scale", async ({ page }) => {
  await toTransfer(page);                                    // the criteria are checked on the rewrite step inside toTransfer
  await expect(page.getByTestId("writing-criteria")).toHaveCount(0);   // the new situation has no criteria list (no model, no scale)
});

test("IV-REQ-07 writing clinic: own draft first → spot issues → model after attempt → rewrite diff → new task without model, all ungraded; the task stays in view while judging and rewriting", async ({ page }) => {
  await toTransfer(page);
  await page.getByLabel(/Твій новий текст/).fill("Hei! Keittiön ikkunasta vetää kylmää. Sopiiko huolto tiistaina tai torstaina?");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByRole("heading", { name: "Готово" })).toBeVisible();
  await expect(page.locator(".diff ins")).toHaveText("Olen kotona arkisin kello 17 jälkeen.");
  expect(await serious(page)).toEqual([]);
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByTestId("skill-totals").locator("> li").filter({ has: page.locator("strong", { hasText: /^Письмо$/ }) })).toContainText("3 без оцінки");
});

test("own draft before the rewrite (prompted-self-repair): every place with its reason, the form behind a tap; the rewrite is checked while it is typed; the new text is read afresh and a repeated place opens practice", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-writing"); await openList(page, "formal");
  await page.getByRole("button", { name: /Kosteusvaurio epäilyttää/ }).click();
  await page.getByLabel(/Твій текст фінською/).fill("Minun kylpyhuone on märkä jo monta päivä. Minä menen työ joka aamu, koska olen kokki. Tulkaa heti.");
  await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
  const cues = page.getByTestId("own-text-cues");
  await page.getByRole("button", { name: "Зберегти чернетку й далі" }).click();
  await page.getByRole("button", { name: "Показати, що варто змінити" }).click();
  await page.getByRole("button", { name: "Далі: зразок" }).click();
  await expect(cues).toHaveCount(0);                                                          // only when the learner rewrites
  await page.getByRole("button", { name: "Переписати свій текст" }).click();
  const rows = cues.locator(".check-list > li");
  await expect(rows).toHaveCount(2);
  await expect(cues.getByRole("status")).toHaveText("Знайдено 2 місця, які варто змінити.");
  await expect(cues.getByTestId("extra-cues").locator("li").first()).toBeVisible();              // greeting and tone: what only these rules see
  const where = cues.locator("[data-rule='where-to']");
  await expect(where).toContainText("У тебе: työ");
  await expect(cues).not.toContainText(/töihin|päivää/);                                       // the repaired form is the learner's to find
  expect(await serious(page)).toEqual([]);
  const rewrite = page.getByLabel(/Твій переписаний текст/);
  await rewrite.fill("Hei! Minun kylpyhuone on märkä jo monta päivä. Menen töihin joka aamu, koska olen kokki. Voisitteko tulla? Terveisin Oleh");
  await expect(where).toHaveAttribute("data-state", "fixed");
  await expect(where).toContainText("Виправлено: töihin");
  await expect(cues.getByRole("status")).toHaveText("Знайдено 2 місця, які варто змінити. Змінено: 1 з 2.");
  await expect(cues.locator("[data-rule='quantity']")).toHaveAttribute("data-state", "open");
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await expect(cues).toHaveCount(0);                                                          // no cues while writing the new text
  await page.getByLabel(/Твій новий текст/).fill("Hei! Keittiön ikkunasta vetää. Tulen koti kello viisi. Sopiiko huolto silloin? Terveisin Oleh");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  const after = page.getByTestId("own-text-after");
  await expect(after).toContainText("У чернетці місць, які варто змінити, було 2; у переписаному тексті з них лишилося 1.");
  await expect(after.locator(".check-list > li")).toHaveCount(1);
  await expect(after.locator(".check-list > li")).toContainText("У тебе: koti");
  await expect(after).toContainText("Таке місце було й у чернетці");
  await expect(after).not.toContainText(/бал|рівень [AB]|оцінка:/i);
  expect(await serious(page)).toEqual([]);
  // the same place in two unaided texts is listed in the workshop, and practice opens a new task of those forms
  await page.goto("./");
  await openTile(page, "nav-workshop");
  const own = page.getByTestId("workshop-own-texts");
  await expect(own.locator("li")).toHaveCount(1);
  await expect(own).toContainText("koti");
  expect(await serious(page)).toEqual([]);
  await own.getByRole("button", { name: /Потренувати: Місцеві відмінки/ }).click();
  await expect(page.locator(".eyebrow")).toContainText("Майстерня слабких місць");               // the mission belongs to the workshop and returns there
});

test("graduated task sequencing in the writing clinic: after the task is saved, the same message again with one more constraint per step; own text, ungraded self-check, stoppable", async ({ page }) => {
  await toTransfer(page);
  await expect(page.getByRole("button", { name: /Ускладнити/ })).toHaveCount(0);          // only after the task is saved
  await page.getByLabel(/Твій новий текст/).fill("Hei! Keittiön ikkunasta vetää kylmää. Sopiiko huolto tiistaina tai torstaina?");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByRole("heading", { name: "Готово" })).toBeVisible();
  await page.getByRole("button", { name: "Ускладнити (за бажанням)" }).click();
  const constraints = page.getByTestId("stepup-constraints").locator("li");
  await expect(constraints).toHaveCount(1);
  await expect(constraints.first()).toContainText("конкретну деталь");
  await expect(page.getByText(MODEL_START)).toHaveCount(0);                                 // own text again, never the model
  await page.getByLabel(/Твоя відповідь фінською/).fill(DRAFT + " Läikkä on noin 20 senttiä leveä.");
  await page.getByRole("radio", { name: "Так" }).check();
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Зберегти крок" }).click();
  await expect(page.getByRole("heading", { name: "Ускладнення 2 з 3" })).toBeVisible();
  await expect(constraints).toHaveCount(2);
  await expect(constraints.nth(1)).toContainText("сполучники");
  await page.getByRole("button", { name: "Досить на сьогодні" }).click();
  await expect(page.getByTestId("stepup-done")).toContainText("Ускладнень пройдено: 1 з 3");
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByTestId("skill-totals").locator("> li").filter({ has: page.locator("strong", { hasText: /^Письмо$/ }) })).toContainText("4 без оцінки");
});

test("final save conflict keeps the learner on the new-task step with their text (no fake 'done')", async ({ page, context }) => {
  await toTransfer(page);
  const other = await context.newPage();
  await other.goto("./");
  await openTile(other, "nav-diagnostic");
  await other.getByLabel("Keskiviikkona").check();
  await other.getByRole("button", { name: "Відповісти" }).click();
  await other.getByLabel("Kello 18", { exact: true }).check();
  await other.getByRole("button", { name: "Відповісти" }).click();
  await other.getByRole("button", { name: "Зберегти й далі: аудіювання" }).click();
  await expect(other.getByRole("heading", { name: "Аудіювання", exact: true })).toBeVisible();
  const T = "Hei! Keittiön ikkunasta vetää kylmää. Sopiiko huolto tiistaina?";
  await page.getByLabel(/Твій новий текст/).fill(T);
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByRole("alert")).toContainText("REVISION_CONFLICT");
  await expect(page.getByRole("heading", { name: "Нова ситуація — без зразка" })).toBeVisible();
  await expect(page.getByLabel(/Твій новий текст/)).toHaveValue(T);
});

test("pre-task planning: an optional own plan before writing stays in view while writing, comes back next to the model, and is absent in the new situation", async ({ page }) => {
  const PLAN = "huoltoyhtiölle: läikkä, kauanko, milloin kotona";
  await page.goto("./");
  await openTile(page, "nav-writing"); await openList(page, "formal");
  await page.getByRole("button", { name: /Kosteusvaurio epäilyttää/ }).click();
  await page.getByRole("button", { name: "Спершу скласти план (за бажанням)" }).click();
  await expect(page.locator(".plan-frame li")).toHaveCount(3);
  await expect(page.getByLabel(/Твій текст фінською/)).toHaveCount(0);                     // plan first, then the text
  expect(await serious(page)).toEqual([]);
  await page.getByLabel(/Твій план/).fill(PLAN);
  await page.getByRole("button", { name: "План готовий — писати" }).click();
  await expect(page.getByTestId("clinic-plan")).toContainText(PLAN);                          // an outline in view while writing
  await page.getByLabel(/Твій текст фінською/).fill(DRAFT);
  await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
  await expect(page.getByTestId("clinic-plan")).toHaveCount(0);                                // not during self-check / spotting
  await page.getByLabel("paikka").check();
  await page.getByRole("button", { name: "Зберегти чернетку й далі" }).click();
  await page.getByRole("button", { name: "Показати, що варто змінити" }).click();
  await page.getByRole("button", { name: "Далі: зразок" }).click();
  await expect(page.getByText(MODEL_START)).toBeVisible();
  await expect(page.getByTestId("clinic-plan")).toContainText(PLAN);                          // back for self-comparison
  await page.getByRole("button", { name: "Переписати свій текст" }).click();
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await expect(page.getByRole("heading", { name: "Нова ситуація — без зразка" })).toBeVisible();
  await expect(page.getByTestId("clinic-plan")).toHaveCount(0);                                // independent: no plan, no model
  await expect(page.getByRole("button", { name: /скласти план/ })).toHaveCount(0);
});

test("planning is optional: 'Без плану' goes straight to writing with no plan box", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-writing"); await openList(page, "formal");
  await page.getByRole("button", { name: /Kosteusvaurio epäilyttää/ }).click();
  await page.getByRole("button", { name: "Спершу скласти план (за бажанням)" }).click();
  await page.getByRole("button", { name: "Без плану" }).click();
  await expect(page.getByLabel(/Твій текст фінською/)).toBeVisible();
  await expect(page.getByTestId("clinic-plan")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /скласти план/ })).toHaveCount(0);           // offered once
});

test("«відновлено» only after a real return: saving the own draft and going on does not claim the workshop was restored; a reload does", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-writing"); await openList(page, "formal");
  await page.locator("main [data-opens^='task:']").first().click();
  await page.getByLabel(/Твій текст фінською/).fill("Hei! Kylpyhuoneessa on kosteutta. Huomasin sen viime viikolla. Voisitteko tulla katsomaan?");
  await page.getByRole("button", { name: /Готово — перевірити себе/ }).click();
  await page.getByRole("button", { name: "Зберегти чернетку й далі" }).click();
  await expect(page.getByRole("heading", { name: "Знайди проблеми в чужій чернетці" })).toBeVisible();
  await expect(page.getByText(/відновлено з перевіреної чернетки/)).toHaveCount(0);       // nothing was restored
  await page.reload();
  await openTile(page, "nav-writing"); await goOn(page);
  await expect(page.getByText(/відновлено з перевіреної чернетки/)).toBeVisible();        // now it was
});

test("a neutral word count under the own text: no target, no score", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-writing"); await openList(page, "formal");
  await page.locator("main [data-opens^='task:']").first().click();
  await expect(page.getByTestId("word-count")).toHaveText("Слів: 0");
  await page.getByLabel(/Твій текст фінською/).fill("Hei! Kylpyhuoneessa on kosteutta, ja se on huono asia. Yhteys-tiedot alla.");
  await expect(page.getByTestId("word-count")).toHaveText("Слів: 11");
  expect(await page.getByTestId("word-count").innerText()).not.toMatch(/%|з \d|мінімум|максимум|YKI/);
});

test("a fresh workshop: the Finnish task comes before the save notice; nothing to discard → no discard button; own text brings it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await openTile(page, "nav-writing"); await openList(page, "formal");
  await page.getByRole("button", { name: /Kosteusvaurio epäilyttää/ }).click();
  const discard = page.getByRole("button", { name: "Відкинути незавершену чернетку" });
  await expect(discard).toHaveCount(0);
  const prompt = await page.locator(".prompt[lang=fi]").first().boundingBox();
  const notice = await page.getByTestId("clinic-save-state").boundingBox();
  expect(prompt!.y).toBeLessThan(notice!.y);
  expect(prompt!.y + prompt!.height).toBeLessThan(844);                                        // the task is on the first screen
  await page.getByLabel(/Твій текст фінською/).fill(DRAFT);
  await expect(discard).toBeVisible();
  await expect(page.getByTestId("clinic-save-state")).toContainText("Чернетку збережено на цьому пристрої");
});

test("discarding a draft asks first (WCAG 3.3.4): «Залишити» keeps the text and gives focus back to the button; «Так, відкинути» removes it from the device, also after a reload", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await openTile(page, "nav-writing"); await openList(page, "formal");
  await page.getByRole("button", { name: /Kosteusvaurio epäilyttää/ }).click();
  const field = page.getByLabel(/Твій текст фінською/);
  await field.fill(DRAFT);
  await expect(page.getByTestId("clinic-save-state")).toContainText("Чернетку збережено на цьому пристрої");
  const discard = page.getByRole("button", { name: "Відкинути незавершену чернетку" });
  await discard.click();                                                                         // next to «Зберегти та вийти»: a mis-tap only asks
  const ask = page.getByTestId("discard-confirm");
  await expect(ask).toContainText("Відкинути чернетку? Твої відповіді в ній зникнуть з цього пристрою.");
  await expect(ask.locator("p")).toBeFocused();
  await expect(field).toHaveValue(DRAFT);
  expect(await serious(page)).toEqual([]);
  await ask.getByRole("button", { name: "Залишити" }).click();
  await expect(ask).toHaveCount(0);
  await expect(discard).toBeFocused();
  await page.reload();
  await openTile(page, "nav-writing"); await goOn(page);                                                 // the unfinished workshop reopens by itself
  await expect(field).toHaveValue(DRAFT);                                                        // kept on the device
  await discard.click();
  await page.getByRole("button", { name: "Так, відкинути" }).click();
  await openList(page, "formal");
  await page.getByRole("button", { name: /Kosteusvaurio epäilyttää/ }).click();
  await expect(field).toHaveValue("");
  await page.reload();
  await openTile(page, "nav-writing"); await openList(page, "formal");
  await page.getByRole("button", { name: /Kosteusvaurio epäilyttää/ }).click();
  await expect(field).toHaveValue("");                                                           // gone from the device
});

test("peer-writing-with-prompts: once the own text is frozen, the learner may send it with the partner's questions themselves — task, own text, questions, never the model; the partner's answer sits beside the rewrite for the session only", async ({ page }) => {
  await page.addInitScript(() => {                           // the OS share sheet and clipboard, observed instead of used
    const w = window as unknown as { __sent: string[] };
    w.__sent = [];
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (t: string) => { w.__sent.push(`copy:${t}`); } } });
    Object.defineProperty(navigator, "share", { configurable: true, value: async (d: { text: string }) => { w.__sent.push(`share:${d.text}`); } });
  });
  const sent = () => page.evaluate(() => (window as unknown as { __sent: string[] }).__sent);
  await page.goto("./");
  await openTile(page, "nav-writing"); await openList(page, "formal");
  await page.getByRole("button", { name: /Kosteusvaurio epäilyttää/ }).click();
  await expect(page.getByTestId("peer-share")).toHaveCount(0);                                   // the first attempt is the learner's own
  await page.getByLabel(/Твій текст фінською/).fill(DRAFT);
  await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
  await expect(page.getByRole("heading", { name: "Перевір себе" })).toBeVisible();

  const share = page.getByTestId("peer-share");
  await share.locator("summary").click();
  await expect(share.locator(".peer-questions li")).toHaveCount(6);
  await expect(share).not.toContainText("редакторська чернетка");                                // editor-checked questions (owner decision 19.12.2026): no draft label
  const sheet = await page.getByTestId("peer-sheet").inputValue();
  expect(sheet).toContain(DRAFT);
  expect(sheet).toContain("Kirjoita isännöitsijälle");
  expect(sheet).toContain("paikka · ajankohta");
  expect(sheet).toContain("Mitä puuttuu?");
  expect(sheet).toContain("не виправляй — виправлю сам(а)");
  expect(sheet).not.toContain(MODEL_START);
  expect(sheet).not.toMatch(/Olena|@|hospodar-yki:/);                                            // no name, address or device data
  await share.getByRole("button", { name: "Скопіювати лист" }).click();
  await expect(share.getByRole("status")).toContainText("Скопійовано");
  await share.getByRole("button", { name: "Поділитися" }).click();
  await expect(share.getByRole("status")).toContainText("Передано");
  expect(await sent()).toEqual([`copy:${sheet}`, `share:${sheet}`]);                             // exactly the sheet shown, only on the learner's press
  expect(await serious(page)).toEqual([]);

  // waiting for the partner: the workshop keeps the frozen text, and the model stays closed
  await page.getByRole("button", { name: "Зберегти та вийти" }).click();
  await page.reload();
  await openTile(page, "nav-writing"); await goOn(page);
  await expect(page.getByRole("heading", { name: "Перевір себе" })).toBeVisible();
  await expect(page.getByText(MODEL_START)).toHaveCount(0);
  await page.getByLabel("paikka").check();
  await page.getByRole("button", { name: "Зберегти чернетку й далі" }).click();
  await page.getByRole("button", { name: "Показати, що варто змінити" }).click();
  await page.getByRole("button", { name: "Далі: зразок" }).click();
  await page.getByRole("button", { name: "Переписати свій текст" }).click();

  const feedback = page.getByTestId("peer-feedback");
  await feedback.locator("summary").first().click();
  const note = "Rivi 2: mikä seinä? Kerro myös, milloin olet kotona.";
  await feedback.getByLabel(/Встав відповідь партнера/).fill(note);
  await expect(feedback).toContainText("Партнер теж може помилятися");
  await expect(page.getByLabel(/Твій переписаний текст/)).toHaveValue(DRAFT);                   // the author revises — nothing is applied for them
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Зберегти та вийти" }).click();
  await page.reload();
  await openTile(page, "nav-writing"); await goOn(page);
  await expect(page.getByRole("heading", { name: "Перепиши свій текст" })).toBeVisible();
  await page.getByTestId("peer-feedback").locator("summary").first().click();
  await expect(page.getByTestId("peer-feedback").getByLabel(/Встав відповідь партнера/)).toHaveValue("");   // never stored
  const stored = await page.evaluate(async () => {                                            // every store of every database, and localStorage
    const out: string[] = [JSON.stringify(Object.entries(localStorage))];
    for (const { name } of await indexedDB.databases()) {
      if (!name) continue;
      const db = await new Promise<IDBDatabase>((ok, fail) => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); });
      for (const store of Array.from(db.objectStoreNames)) out.push(JSON.stringify(await new Promise((ok, fail) => {
        const r = db.transaction(store).objectStore(store).getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error);
      })));
      db.close();
    }
    return out.join("\n");
  });
  expect(stored).toContain("Kylpyhuoneen seinässä");                                             // the own draft is kept…
  expect(stored).not.toContain("Rivi 2");                                                        // …the partner's answer never is
  await page.getByLabel(/Твій переписаний текст/).fill(DRAFT + " Olen kotona arkisin kello 17 jälkeen.");
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await expect(page.getByTestId("peer-feedback")).toHaveCount(0);                                // the new situation is independent
  await expect(page.getByTestId("peer-share")).toHaveCount(0);
});

test("writing by the YKI kind of text: three lists (personal message, formal message, opinion), each on its own page with all nine life places; Back returns to its row; an issue's kind is shown in Ukrainian, never as an internal key", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-writing");
  const groups = { message: "Особисте повідомлення", formal: "Офіційне повідомлення", opinion: "Думка з аргументами" };
  const placeNames = new Set<string>();
  for (const [kind, title] of Object.entries(groups)) {
    await openList(page, kind);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    const rows = page.getByRole("list", { name: title }).getByRole("listitem");
    expect(await rows.count()).toBeGreaterThanOrEqual(9);
    const notes = await rows.locator("small").allTextContents();
    const inGroup = new Set<string>();
    for (const note of notes) {
      expect(note).toMatch(/^[AB][\d.+–AB]* · [^·]+ · (ще не пройдено|уже пройдено)$/u);   // «<level> · <place> · <state>», no task count, no internal id
      inGroup.add(note.split(" · ")[1]!);
    }
    expect(inGroup.size).toBe(9);                                           // all nine life places in every kind of text
    inGroup.forEach(n => placeNames.add(n));
    await page.goBack();
    await expect(page.locator("#skill-title")).toBeVisible();
  }
  expect(placeNames.size).toBe(9);
  await openList(page, "opinion");
  // one new task up to the issue list: «rektio» is named in Ukrainian
  await page.getByRole("list", { name: groups.opinion }).getByRole("button", { name: /Kerrostalo vai omakotitalo\?/ }).click();
  await expect(page.getByText("Minun mielestäni kerrostalossa keskustassa on parempi asua")).toHaveCount(0);   // no model before the own text
  await page.getByLabel(/Твій текст фінською/).fill("Minusta kerrostalo on parempi, koska kaupat ovat lähellä. Toisaalta naapurit kuuluvat.");
  await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
  await page.getByLabel("selkeä kanta").check();
  await page.getByRole("button", { name: "Зберегти чернетку й далі" }).click();
  await expect(page.getByRole("heading", { name: "Знайди проблеми в чужій чернетці" })).toBeVisible();
  await page.getByLabel(/Minä en tykkää lumityöt/).check();
  await page.getByRole("button", { name: "Показати, що варто змінити" }).click();
  await expect(page.getByText("(керування дієслова)")).toBeVisible();
  await expect(page.getByText("(граматика)")).toBeVisible();
  await expect(page.getByText(/\((rektio|task_fulfilment|reasoning|completeness|relevance|grammar|coherence)\)/)).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
});

test("spoken forms in a formal message: named next to the learner's own text only after the draft is in, as a cue for the own rewrite; a text without them and a message to a friend get no such line", async ({ page }) => {
  const toModel = async (kind: string, title: RegExp, text: string) => {
    await page.goto("./");
    await openTile(page, "nav-writing"); await openList(page, kind);
    await page.getByRole("button", { name: title }).click();
    await page.getByLabel(/Твій текст фінською/).fill(text);
    await expect(page.getByTestId("clinic-spoken-left")).toHaveCount(0);                           // never while writing
    await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
    await expect(page.getByTestId("clinic-spoken-left")).toHaveCount(0);
    await page.getByRole("button", { name: "Зберегти чернетку й далі" }).click();
    await page.getByRole("button", { name: "Показати, що варто змінити" }).click();
    await page.getByRole("button", { name: "Далі: зразок" }).click();
    await expect(page.getByRole("heading", { name: "Зразок" })).toBeVisible();
  };
  const leave = async () => {
    await page.getByRole("button", { name: "Відкинути незавершену чернетку" }).click();
    await page.getByRole("button", { name: "Так, відкинути" }).click();
    await expect(page.getByRole("heading", { name: "Офіційне повідомлення" })).toBeVisible();
  };
  await toModel("formal", /Kosteusvaurio epäilyttää/, "Hei! Mä huomasin tumman läikän, mut en tiedä syytä. Voitteko tulla?");
  await expect(page.getByTestId("clinic-spoken-left")).toContainText("mä → minä, mut → mutta");
  expect(await serious(page)).toEqual([]);
  await leave();
  await toModel("formal", /Kosteusvaurio epäilyttää/, "Hei! Huomasin tumman läikän, mutta en tiedä syytä. Voitteko tulla?");
  await expect(page.getByTestId("clinic-spoken-left")).toHaveCount(0);
  await leave();
  await page.goto("./");
  await openTile(page, "nav-writing"); await openList(page, "message");
  const friend = page.getByRole("list", { name: /Особисте повідомлення/ }).getByRole("button").first();
  const title = (await friend.locator("[lang=fi]").textContent())!;
  await toModel("message", new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), "Moi! Mä oon kipee, mut nähdään ens viikolla!");
  await expect(page.getByTestId("clinic-spoken-left")).toHaveCount(0);
});
