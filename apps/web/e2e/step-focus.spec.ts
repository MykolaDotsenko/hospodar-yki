/**
 * Where the learner is after an action (R10-02, A11Y-05; WCAG 2.4.3 focus order):
 * - saving never takes the focus (EXAM rehearsal: a thinking pause must not stop the typing);
 * - a sub-screen opened from a list starts at its top, and the list comes back at the row it was opened from;
 * - inside a step the focus follows what the action brought, without moving the page;
 * - a new step places its focus while it is drawn, so it never takes it from a field the learner already touched;
 * - the rule never puts the focus on a control: a second Enter or Space must not start anything.
 */
import { expect, test, startRehearsal, type Page, openList, openTile, openLearnPage, openExam, ownSettings } from "./fixtures";

const PHONE = { width: 390, height: 844 };
const scrollTop = (page: Page) => page.evaluate(() => Math.round(window.scrollY));
/** A new (sub-)screen: its heading has the focus and is on the screen. */
async function startsAtItsHeading(page: Page) {
  const heading = page.locator("main h1");
  await expect(heading).toBeFocused();
  await expect(heading).toBeInViewport();
  expect(await scrollTop(page)).toBe(0);
}
/** The cafe dialogue up to its questions (own first line, the rest of the turns skipped). */
async function toDialogueQuestions(page: Page) {
  await page.goto("./");
  await openTile(page, "nav-speaking"); await openList(page, "dialogues");
  await page.getByRole("button", { name: /Ensimmäinen kerta kielikahvilassa/ }).click();
  await page.getByLabel(/Твоя репліка фінською/).fill("Hei! Olen uusi täällä.");
  await page.getByRole("button", { name: "Сказати" }).click();
  for (let i = 0; i < 3; i++) {
    await page.getByRole("button", { name: "Далі" }).click();
    await page.getByRole("button", { name: "Далі" }).click();
    await page.getByRole("button", { name: "Пропустити й подивитися сценарій" }).click();
  }
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByRole("button", { name: "Далі" }).click();
  await expect(page.getByRole("heading", { name: "Що ти зрозумів(ла)?" })).toBeVisible();
}

test("EXAM rehearsal keeps the focus with the learner's work: a thinking pause does not stop the typing and a choice low on a long task does not throw it back to its top; a new task starts at its heading; the finish question takes the focus and «Jatka» gives it back (R10-02, EXAM-10)", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto("./");
  await page.getByTestId("door-exam").click();
  await expect(page.getByRole("heading", { name: "Симуляція YKI" })).toBeFocused();   // the exam loads first: its heading still gets the focus
  await ownSettings(page);
  await startRehearsal(page);
  await expect(page.getByText("Tehtävä 1 / 9")).toBeVisible();
  await expect(page.locator("main h1")).toBeFocused();

  // A choice at the end of a long reading task is saved at once — and the learner stays where they are.
  // Chosen from the keyboard: a click does not focus a radio in every browser, the keyboard always does.
  const choice = page.locator('main input[type="radio"]').last();
  await choice.focus();
  const before = await scrollTop(page);
  expect(before).toBeGreaterThan(250);                                   // the task is longer than the phone's screen
  await page.keyboard.press("Space");
  await expect(choice).toBeChecked();
  await expect(page.getByText("Tallennettu.", { exact: true })).toBeVisible();
  await expect(choice).toBeFocused();
  expect(Math.abs((await scrollTop(page)) - before)).toBeLessThanOrEqual(2);

  await page.getByRole("button", { name: "Seuraava" }).click();
  await expect(page.getByText("Tehtävä 2 / 9")).toBeVisible();
  await expect(page.locator("main h1")).toBeFocused();                   // a new task: from its heading
  await page.getByRole("button", { name: "Seuraava" }).click();
  await expect(page.getByText("Tehtävä 3 / 9")).toBeVisible();

  // Writing: a pause to think (the draft is saved 1.2 s after the last key), then more typing — into the same field.
  const field = page.locator("main textarea");
  await field.click();
  await page.keyboard.type("Hei! Kiitos viestistä.");
  await expect(page.getByText("Tallennettu.", { exact: true })).toBeVisible({ timeout: 5000 });
  await expect(field).toBeFocused();
  await page.keyboard.type(" Perjantai sopii.");
  await expect(field).toHaveValue("Hei! Kiitos viestistä. Perjantai sopii.");

  for (let i = 3; i < 9; i++) {
    await page.getByRole("button", { name: "Seuraava" }).click();
    await expect(page.getByText(`Tehtävä ${i + 1} / 9`)).toBeVisible();
  }
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await expect(page.getByRole("alertdialog")).toBeFocused();             // the question itself, not the heading above it
  await expect(page.getByRole("alertdialog")).toBeInViewport();
  await page.getByRole("button", { name: "Jatka" }).click();
  await expect(page.getByRole("button", { name: "Lopeta koe" })).toBeFocused();
});

test("a card, a lesson or a mission opened from the end of a long list starts at its top with its heading in focus, and the list comes back at the row it was opened from (R10-02)", async ({ page }) => {
  await page.setViewportSize(PHONE);
  const rows = page.locator("main .choices .choice");

  await page.goto("./");
  await openTile(page, "nav-practice");
  await rows.filter({ hasText: "Форма слова в реченні" }).click();       // the last kind on the list: 120 cards
  await startsAtItsHeading(page);
  const cards = await rows.count();
  expect(cards).toBeGreaterThan(40);
  await rows.nth(cards - 3).click();                                     // a card near the end of the list
  await startsAtItsHeading(page);
  await page.getByRole("button", { name: "До списку карток" }).click();
  await expect(rows.nth(cards - 3)).toBeFocused();                       // back at the row just left, not at card 1
  await expect(rows.nth(cards - 3)).toBeInViewport();
  await page.getByRole("button", { name: "Інші види практики" }).click();
  await expect(rows.filter({ hasText: "Форма слова в реченні" })).toBeFocused();
  await expect(rows.filter({ hasText: "Форма слова в реченні" })).toBeInViewport();

  await page.goto("./");
  await openTile(page, "nav-masterclass");
  await rows.last().click();
  await startsAtItsHeading(page);
  await page.getByRole("button", { name: "До списку майстер-класів" }).click();
  await expect(rows.last()).toBeFocused();
  await expect(rows.last()).toBeInViewport();

  await page.goto("./");
  await openTile(page, "nav-external");
  await rows.last().click();
  await startsAtItsHeading(page);
  await page.getByRole("button", { name: "До списку місій" }).click();
  await expect(rows.last()).toBeFocused();
  await expect(rows.last()).toBeInViewport();

  await page.goto("./");
  await openTile(page, "nav-listening"); await openList(page, "dicto");
  await expect(page.getByRole("heading", { name: "Диктоглос" })).toBeFocused();   // this screen first looks for a draft: its heading comes later
  const excerpts = page.locator('main ul[aria-label="Диктоглос"] .choice');
  await excerpts.last().click();
  await startsAtItsHeading(page);
  await expect(page.locator("main h1")).toHaveText("Послухай уривок");
});

/** A slow device: every store of the app's database stays busy until `release()`, so a screen that first reads it waits. */
async function busyStorage(page: Page) {
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open("hospodar-yki:web:v1"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const w = window as unknown as { releaseStorage?: boolean };
    w.releaseStorage = false;
    const names = [...db.objectStoreNames], tx = db.transaction(names, "readwrite"), store = tx.objectStore(names[0]!);
    const spin = () => { if (w.releaseStorage) return; store.count().onsuccess = spin; };   // a transaction with requests stays open
    tx.oncomplete = () => db.close();
    spin();
  });
  return () => page.evaluate(() => { (window as unknown as { releaseStorage?: boolean }).releaseStorage = true; });
}

test("a slow device: while a screen still looks for a draft its waiting line holds the focus, and the heading takes it over as soon as the screen is there — not only when the look-up is quick (R10-02)", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto("./");
  await openLearnPage(page);
  const release = await busyStorage(page);
  await page.getByTestId("nav-listening").click();
  const waiting = page.getByText("Перевіряю незавершене аудіювання…");
  await expect(waiting).toBeFocused();                                   // not <body>: there is something to read while waiting
  await release();
  await expect(page.getByRole("heading", { level: 1, name: /^Аудіювання/ })).toBeFocused();
  expect(await scrollTop(page)).toBe(0);
  await expect(page.locator("main section[tabindex]")).toHaveCount(0);    // the waiting line leaves no mark behind
});

test("inside a step the focus follows what the action brought: the own answer → its comparison, the next step → its first line, the next question → the question, a closed word meaning → the word (R10-02, A11Y-05)", async ({ page }) => {
  const focused = page.locator(":focus");
  await page.goto("./");
  await openTile(page, "nav-practice");
  await page.locator("main .choices .choice", { hasText: "Фрази для життя" }).click();
  await page.locator("main .choices .choice").first().click();
  await page.locator("main textarea").fill("Olen asunut Suomessa kaksi vuotta.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(focused).toContainText("Твоя відповідь");                 // not <body>: a keyboard goes on from the comparison
  await page.getByRole("button", { name: "Частково" }).click();
  await page.getByRole("button", { name: "Далі" }).click();
  await expect(focused).toContainText("Нова ситуація");

  await page.goto("./");
  await openTile(page, "nav-masterclass");
  await page.locator("main .choices .choice").first().click();
  await page.locator('main input[type="radio"]').first().check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(focused).toContainText("Питання 2 з 2");                  // not the «Відповісти» of the question before

  await page.goto("./");
  await openTile(page, "nav-reading"); await openList(page, "texts");
  await page.locator("main .choices .choice").first().click();
  const word = page.locator(".gloss-term").first();
  await word.click();
  await page.getByRole("button", { name: "Словникова форма" }).click();
  await expect(focused).toContainText("Словникова форма:");
  await page.getByRole("button", { name: "Сховати" }).click();
  await expect(word).toBeFocused();
});

test("the focus rule never puts the focus on a button: a form opens at its question and closes on the line it belongs to; only the pressed button itself, switched off for a moment, gets the focus back (R10-02, WCAG 3.3.4)", async ({ page }) => {
  const focused = page.locator(":focus");
  await page.goto("./");
  const change = page.getByRole("button", { name: "Змінити мету" });
  await change.click();
  await expect(focused).toContainText("Що тобі треба робити фінською?");  // the form's question — not <body>, not its first tick box
  await page.getByRole("button", { name: "Скасувати" }).click();
  await expect(focused).toContainText("Моя мета:");                       // the whole line: a second Enter cannot reopen or start anything
  await expect(change).not.toBeFocused();
  await page.keyboard.press("Tab");                                       // …and the button is the next stop
  await expect(change).toBeFocused();

  // The test sound switches its own button off for a second and a half: the focus comes back to that same button.
  await openExam(page);
  const tone = page.getByRole("button", { name: /Програти тестовий звук/ });
  await tone.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Чую звук" })).toBeVisible();   // the sound is over
  await expect(tone).toBeFocused();
});

test("dialogue questions on a phone: the comparison takes the focus after an answer and the next question after the self-check — the page is not thrown back to its top; the optional plan opens and closes with the focus on it (R10-02)", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await toDialogueQuestions(page);
  await page.getByLabel(/Miksi Oksana tuli/).fill("Hän haluaa puhua suomea.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByTestId("dlg-q-compare")).toBeFocused();
  await page.getByRole("button", { name: "Частково" }).click();
  await expect(page.locator(".question-focus")).toBeFocused();
  await expect(page.locator(".question-focus")).toContainText("Pitääkö ryhmään");
  await expect(page.getByLabel(/Pitääkö ryhmään/)).toBeInViewport();
  expect(await scrollTop(page)).toBeGreaterThan(250);                    // still down at the questions, under the conversation
  await page.getByLabel(/Pitääkö ryhmään/).fill("Ei tarvitse.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Те саме за змістом" }).click();
  await expect(page.getByRole("heading", { name: "Твоя ситуація" })).toBeFocused();   // a new step: from its heading

  await page.getByRole("button", { name: "Спершу скласти план (за бажанням)" }).click();
  await expect(page.locator(":focus")).toContainText("Короткий план перед розмовою");
  await page.getByLabel(/Твій план/).fill("tavoite: esittäytyä; jos ei ymmärrä: puhu hitaammin");
  await page.getByRole("button", { name: "План готовий — говорити" }).click();
  await expect(page.locator("main .prompt:focus")).toBeVisible();        // back at the task the reply is for
});

test("wide screen (IV2-10): while the dialogue's questions are answered the conversation stays beside the question, so the line that carries the answer and the comparison are on one screen; a phone keeps one column", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await toDialogueQuestions(page);
  const layout = page.getByTestId("dialogue-layout");
  const talk = layout.locator(".split-source"), task = layout.locator(".split-task");
  const [a, b] = [(await talk.boundingBox())!, (await task.boundingBox())!];
  expect(b.x).toBeGreaterThan(a.x + a.width - 1);                        // side by side
  await page.getByLabel(/Miksi Oksana tuli/).fill("Hän haluaa puhua suomea.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByTestId("dlg-q-compare")).toBeInViewport();
  await expect(page.locator(".learning-cue")).toBeInViewport();          // the evidence line, without scrolling away from the comparison

  await page.setViewportSize(PHONE);
  const [a2, b2] = [(await talk.boundingBox())!, (await task.boundingBox())!];
  expect(b2.y).toBeGreaterThan(a2.y + a2.height - 1);                    // one column: the question under the conversation
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("a field touched the moment a new step appears keeps the focus and the typed text: the step puts the focus on its heading as it is drawn, never after the learner has already acted", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-mission");
  const field = page.getByLabel("Впиши пропущену форму фінською");
  await field.fill("kirjasto");
  // The earliest a learner can touch the next step: as soon as its field is switched on again after the save.
  await page.evaluate(() => {
    const field = document.getElementById("mission-input") as HTMLInputElement;
    const seen = window as unknown as { headingFirst?: boolean };
    let wasOff = false;
    new MutationObserver((_, watching) => {
      if (field.disabled) { wasOff = true; return; }
      if (!wasOff) return;
      watching.disconnect();
      seen.headingFirst = document.activeElement?.tagName === "H1";       // the step has already placed its focus
      field.focus();
    }).observe(field, { attributes: true, attributeFilter: ["disabled"] });
  });
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByRole("heading", { name: "Спробуй виправити сам(а)" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as unknown as { headingFirst?: boolean }).headingFirst)).toBe(true);
  await page.waitForTimeout(200);                                       // nothing late takes the focus from the field
  await expect(field).toBeFocused();
  await page.keyboard.type("kirjastoon");
  await expect(field).toHaveValue("kirjastoon");
  await page.getByRole("button", { name: "Перевірити ще раз" }).click();
  await expect(page.getByTestId("mission-key")).toContainText("kirjastoon");
});

test("R10-03 offline page: the list of packs stands in place while the saved files are checked, so a control the learner is on never leaves the screen", async ({ page }) => {
  // A slow device: the check of the saved files ends only when the test lets it.
  await page.addInitScript(() => {
    const w = window as unknown as { finishCheck: () => void };
    const held = new Promise<void>(done => { w.finishCheck = done; });
    const open = CacheStorage.prototype.open;
    CacheStorage.prototype.open = async function (name: string) { await held; return open.call(this, name); };
  });
  await page.goto("./");
  await page.getByRole("button", { name: "Офлайн-доступ" }).click();
  const packs = page.getByRole("list", { name: "Офлайн-пакети" }), home = page.locator("main").getByRole("button", { name: "На головну" });
  await expect(page.getByText("Перевіряю збережені файли…")).toBeVisible();
  await home.focus();
  await expect(home).toBeInViewport();
  const before = await home.boundingBox();
  await page.evaluate(() => (window as unknown as { finishCheck: () => void }).finishCheck());
  await expect(packs.getByRole("listitem").first()).toContainText("лише з інтернетом");
  await expect(home).toBeFocused();
  await expect(home).toBeInViewport();
  expect(Math.abs((await home.boundingBox())!.y - before!.y)).toBeLessThanOrEqual(2);
  await expect(page.getByText("Збережені файли перевірено.")).toBeVisible();
});
