import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";
import { openLearn } from "./helpers.ts";

// First unattempted exercise for a fresh profile: b1-g-001 "Huomenna menen ___ (kirjasto)." → kirjastoon
const KEY = "kirjastoon";

async function axe(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  return r.violations.filter(v => v.impact === "serious" || v.impact === "critical").map(v => `${v.id}: ${v.nodes.length}`);
}
async function startMission(page: Page) {
  await page.goto("./");
  await openLearn(page);   // waits for Home's progress (layout shift) before clicking
  await expect(page.getByRole("heading", { name: "Твоя відповідь" })).toBeVisible();
}

/** Independent native IndexedDB read: UI success must match actual durable bytes. */
async function storedClozeInput(page: Page): Promise<string | null> {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open("hospodar-yki:web:v1");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    try {
      const req = db.transaction("missionDraft", "readonly").objectStore("missionDraft").get("active");
      const row = await new Promise<{ input?: string } | undefined>((resolve, reject) => {
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      return row?.input ?? null;
    } finally { db.close(); }
  });
}

test("home: three sections, honest exam status, no serious axe violations", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Що сьогодні робимо?" })).toBeVisible();
  await expect(page.getByText("01")).toBeVisible();
  await expect(page.getByTestId("door-exam")).toContainText("Симуляція YKI");
  await expect(page.getByText(/Не офіційний YKI: правила цифрового іспиту 2027 ще не підтверджено/)).toBeVisible();
  expect(await axe(page)).toEqual([]);
});

test("wrong → repair without key → feedback with key in its sentence beside the own tries → transfer → saved; survives reload", async ({ page }) => {
  await startMission(page);
  await expect(page.locator(".prompt[lang=fi]")).toContainText("kirjasto");
  await expect(page.locator(".draft-note")).toHaveCount(0);                     // editor-checked task: no per-task draft note (owner decision 19.12.2026)
  expect(await axe(page)).toEqual([]);
  await page.getByLabel("Впиши пропущену форму фінською").fill("kirjasto");
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByRole("heading", { name: "Спробуй виправити сам(а)" })).toBeVisible();
  await expect(page.locator(".learning-cue")).toHaveCount(0);           // COLOR-02: no key during repair
  await expect(page.getByText(KEY, { exact: true })).toHaveCount(0);
  await page.getByLabel("Впиши пропущену форму фінською").fill(KEY);
  await page.getByRole("button", { name: "Перевірити ще раз" }).click();
  await expect(page.locator(".learning-cue")).toHaveText(KEY);          // key only in feedback
  await expect(page.getByTestId("mission-key")).toHaveText(`Huomenna menen ${KEY}.`);   // …in its own sentence, the hint gone
  await expect(page.getByTestId("mission-own")).toHaveText(`Твоя перша спроба: kirjasto · друга: ${KEY}`);
  await expect(page.getByText(/керована підказка/)).toBeVisible();
  expect(await axe(page)).toEqual([]);
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await expect(page.locator(".learning-cue")).toHaveCount(0);           // COLOR-03: none in transfer
  await page.getByLabel(/Твоє власне речення/).fill("Huomenna menen kauppaan.");
  await page.getByRole("button", { name: "Зберегти місію" }).click();
  await expect(page.getByText(/Збережено на цьому пристрої/)).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("grammar-count")).toContainText(/Граматичні місії: пройдено 1 з \d+/);
  // nothing due today, but the missed task is planned for tomorrow: «Сьогодні» says when, never «nothing planned»
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByTestId("next-review")).toHaveText(/^Сьогодні повторювати нічого\. Наступне повторення — завтра \(\d\d\.\d\d\.\d{4}\): 1 завдання\./);
  await expect(page.getByText(/Немає запланованих повторень|Запланованих повторень немає/)).toHaveCount(0);
});

test("retrieval-cloze: a form people say is called spoken, never wrong, and another right form is said to be right beside the key (M3-05, M3-06)", async ({ page }) => {
  await startMission(page);
  await page.getByLabel("Впиши пропущену форму фінською").fill("kirjastoo");
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByTestId("spoken-hint")).toBeVisible();
  await expect(page.locator("main")).not.toContainText(/Поки не так/);
  await expect(page.locator("main")).not.toContainText(KEY);
  expect(await axe(page)).toEqual([]);
  await page.getByLabel("Впиши пропущену форму фінською").fill("kirjastolle");
  await page.getByRole("button", { name: "Перевірити ще раз" }).click();
  await expect(page.getByTestId("mission-also-right")).toHaveText("Твоя форма kirjastolle тут теж правильна.");
  await expect(page.getByTestId("mission-key")).toHaveText(`Huomenna menen ${KEY}.`);
  await expect(page.getByTestId("mission-own")).toHaveText("Твоя перша спроба: kirjastoo (так кажуть, а не пишуть) · друга: kirjastolle");
  expect(await axe(page)).toEqual([]);
});

test("AC-47 first answer frozen: past it there is no discard that would restart the same task — not in repair, not after the key; leaving and coming back keeps the step", async ({ page }) => {
  await startMission(page);
  await page.getByLabel("Впиши пропущену форму фінською").fill("kirjasto");
  await expect(page.getByRole("button", { name: "Відкинути чернетку та почати заново" })).toBeVisible();   // nothing frozen yet
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByRole("heading", { name: "Спробуй виправити сам(а)" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Відкинути/ })).toHaveCount(0);
  await expect(page.getByTestId("no-discard")).toContainText("Перша відповідь уже зафіксована");
  await page.getByLabel("Впиши пропущену форму фінською").fill(KEY);
  await page.getByRole("button", { name: "Перевірити ще раз" }).click();
  await expect(page.locator(".learning-cue")).toHaveText(KEY);
  await expect(page.getByRole("button", { name: /Відкинути/ })).toHaveCount(0);                            // the key is on screen
  await page.goto("./");                                                                                    // leave…
  await openLearn(page);                                                                                    // …and come back
  await expect(page.getByRole("heading", { name: "Що вийшло" })).toBeVisible();
  await expect(page.getByTestId("mission-own")).toHaveText(`Твоя перша спроба: kirjasto · друга: ${KEY}`);
  await expect(page.getByRole("button", { name: /Відкинути/ })).toHaveCount(0);
});

test("empty answer is refused with an accessible error; keyboard-only flow works", async ({ page }) => {
  await page.goto("./");
  await expect(page.locator(".today")).toBeVisible();      // progress loaded: the tab order no longer shifts under the keyboard
  const tabTo = async (testId: string) => {                  // reach the entry with Tab only
    for (let i = 0; i < 40; i++) { await page.keyboard.press("Tab"); if (await page.evaluate(id => document.activeElement?.getAttribute("data-testid") === id, testId)) return; }
    throw new Error(`${testId} is not in the tab order`);
  };
  await tabTo("door-learn");
  await page.keyboard.press("Enter");
  await expect(page.locator("#learn-title")).toBeFocused();
  await tabTo("nav-grammar");
  await page.keyboard.press("Enter");
  await expect(page.locator("#skill-title")).toBeFocused();
  await tabTo("nav-mission");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Твоя відповідь" })).toBeFocused();
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByRole("alert")).toHaveText("Спершу напиши відповідь.");
  await page.getByLabel("Впиши пропущену форму фінською").fill(KEY);
  await page.keyboard.press("Enter");
  await expect(page.getByText("Правильно з першої спроби.")).toBeVisible();
});

test("second tab with a stale snapshot never overwrites a first answer (REVISION_CONFLICT)", async ({ page, context }) => {
  const other = await context.newPage();
  await startMission(page);
  await other.goto("./");
  await openLearn(other);
  await page.getByLabel("Впиши пропущену форму фінською").fill(KEY);
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByText("Правильно з першої спроби.")).toBeVisible();
  await other.getByLabel("Впиши пропущену форму фінською").fill("kirjasto");
  await other.getByRole("button", { name: "Перевірити" }).click();
  await expect(other.getByRole("alert")).toContainText("REVISION_CONFLICT");
  await expect(other.getByRole("heading", { name: "Твоя відповідь" })).toBeVisible();
  await expect(other.locator(".learning-cue")).toHaveCount(0);
  await other.reload();
  await openLearn(other);
  await expect(other.getByText("Правильно з першої спроби.")).toBeVisible();
  await expect(other.locator(".learning-cue")).toHaveText(KEY);
});

test("320 px wide and 200% text: no horizontal page scroll", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await startMission(page);
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });   // 200 % text (CSSOM: allowed by the app's CSP)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("COG-05: repair asks about the actual grammar tag, not generic location for verb valency", async ({ page }) => {
  await startMission(page);
  await page.getByText("Чому це завдання зараз?").click();
  await page.getByRole("button", { name: "Обрати інше завдання" }).click();
  await page.getByRole("button", { name: /Odotan/ }).click();
  await expect(page.locator(".prompt[lang=fi]")).toContainText("Odotan");
  await page.getByLabel("Впиши пропущену форму фінською").fill("bussi");
  await page.getByRole("button", { name: "Перевірити" }).click();
  const hint = page.locator(".feedback.warn");
  await expect(hint).toContainText("керування");
  await expect(hint).not.toContainText("де? куди? звідки?");
  await expect(page.locator(".learning-cue")).toHaveCount(0);
  await expect(page.getByText("bussia", { exact: true })).toHaveCount(0);
  expect(await axe(page)).toEqual([]);
  await page.getByLabel("Впиши пропущену форму фінською").fill("bussia");
  await page.getByRole("button", { name: "Перевірити ще раз" }).click();
  await expect(page.locator(".learning-cue")).toHaveText("bussia");
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await expect(page.locator(".learning-cue")).toHaveCount(0);
});

test("PSY-02: a location-task repair remains about direction, without leaking its key", async ({ page }) => {
  await startMission(page);
  await page.getByLabel("Впиши пропущену форму фінською").fill("kirjasto");
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.locator(".feedback.warn")).toContainText("куди");
  await expect(page.getByText(KEY, { exact: true })).toHaveCount(0);
  await expect(page.locator(".learning-cue")).toHaveCount(0);
  expect(await axe(page)).toEqual([]);
});

test("PSY-07: wrong first attempt and repair text survive reload with NO answer key", async ({ page }) => {
  await startMission(page);
  await page.getByLabel("Впиши пропущену форму фінською").fill("kirjasto");
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByRole("heading", { name: "Спробуй виправити сам(а)" })).toBeVisible();
  await expect(page.locator(".learning-cue")).toHaveCount(0);
  await page.getByLabel("Впиши пропущену форму фінською").fill("kirjasto**");
  await page.getByRole("button", { name: "Зберегти та вийти" }).click();
  await expect(page.getByTestId("grammar-count")).toContainText(/пройдено 0 з \d+/);
  await page.reload();
  await openLearn(page);
  await expect(page.getByText(/Продовжуємо незавершену місію/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Спробуй виправити сам(а)" })).toBeVisible();
  await expect(page.getByLabel("Впиши пропущену форму фінською")).toHaveValue("kirjasto**");
  await expect(page.locator(".learning-cue")).toHaveCount(0);
  await page.getByLabel("Впиши пропущену форму фінською").fill(KEY);
  await page.getByRole("button", { name: "Перевірити ще раз" }).click();
  await expect(page.locator(".learning-cue")).toHaveText(KEY);
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await expect(page.locator(".learning-cue")).toHaveCount(0);
  await page.getByLabel(/Твоє власне речення/).fill("Menen tänään kauppaan.");
  await page.getByRole("button", { name: "Зберегти та вийти" }).click();
  expect(await storedClozeInput(page)).toBe("Menen tänään kauppaan."); // actual IDB bytes, not toast
  await page.reload();
  expect(await storedClozeInput(page)).toBe("Menen tänään kauppaan.");
  await openLearn(page);
  await expect(page.getByRole("heading", { name: "Скажи це про себе" })).toBeVisible();
  await expect(page.getByLabel(/Твоє власне речення/)).toHaveValue("Menen tänään kauppaan.");
  await expect(page.locator(".learning-cue")).toHaveCount(0);
  await page.getByRole("button", { name: "Зберегти місію" }).click();
  await expect(page.getByText(/Збережено на цьому пристрої/)).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("grammar-count")).toContainText(/пройдено 1 з \d+/);
  expect(await axe(page)).toEqual([]);
});

test("LEARN-07: autonomous answer field autosaves after a pause; discard is deliberate and verified", async ({ page }) => {
  await startMission(page);
  await page.getByLabel("Впиши пропущену форму фінською").fill("kirjast");
  await expect(page.getByText(/Чернетку збережено на цьому пристрої/)).toBeVisible();
  await page.reload();
  await openLearn(page);
  await expect(page.getByLabel("Впиши пропущену форму фінською")).toHaveValue("kirjast");
  await expect(page.getByText(/Продовжуємо незавершену місію/)).toBeVisible();
  await page.getByRole("button", { name: "Відкинути чернетку та почати заново" }).click();
  await expect(page.getByLabel("Впиши пропущену форму фінською")).toHaveValue("kirjast");     // asked first, nothing gone yet
  await page.getByRole("button", { name: "Так, відкинути" }).click();
  await expect(page.getByLabel("Впиши пропущену форму фінською")).toHaveValue("");
  await expect(page.getByRole("heading", { name: "Твоя відповідь" })).toBeFocused();           // the restarted mission starts at its heading, not on <body>
  await page.reload();
  await openLearn(page);
  await expect(page.getByText(/Продовжуємо незавершену місію/)).toHaveCount(0);
  await expect(page.getByTestId("grammar-count")).toHaveCount(0); // mission view, not Home statistics
});

test("LE-11 own confidence mark: optional, frozen with the first answer, survives a reload, one calm note after the key; counts only in progress", async ({ page }) => {
  await startMission(page);
  const marks = page.getByRole("group", { name: /Наскільки ти впевнений\(а\) у своїй відповіді/ });
  await expect(marks).toBeVisible();
  expect(await axe(page)).toEqual([]);
  await marks.getByLabel("Знаю").check();
  await page.getByLabel("Впиши пропущену форму фінською").fill("kirjasto");                       // sure, but wrong
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.getByRole("heading", { name: "Спробуй виправити сам(а)" })).toBeVisible();
  await expect(page.getByRole("group", { name: /Наскільки ти впевнений/ })).toHaveCount(0);       // frozen: no change after the answer
  await expect(page.getByTestId("confidence-note")).toHaveCount(0);                               // nothing before the key
  await page.reload();                                                                             // the draft keeps the mark
  await openLearn(page);
  await expect(page.getByText(/Продовжуємо незавершену місію/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Спробуй виправити сам(а)" })).toBeVisible();
  await page.getByLabel("Впиши пропущену форму фінською").fill(KEY);
  await page.getByRole("button", { name: "Перевірити ще раз" }).click();
  await expect(page.getByTestId("confidence-note")).toContainText("Ти був(ла) упевнений(а), а форма інша");
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await page.getByLabel(/Твоє власне речення/).fill("Huomenna menen kauppaan.");
  await page.getByRole("button", { name: "Зберегти місію" }).click();
  await expect(page.getByText(/Збережено на цьому пристрої/)).toBeVisible();

  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  const cal = page.getByTestId("calibration");
  await expect(cal).toContainText("Коли ти позначав(ла) «Знаю»: правильно 0 з 1");
  await expect(cal).not.toContainText("«Вгадую»");                                                // only marks that were used
  expect(await cal.innerText()).not.toMatch(/\d\s*%|B1|рівень YKI/);
});

test("LE-11: without a mark nothing changes — no note, no calibration block", async ({ page }) => {
  await startMission(page);
  await page.getByLabel("Впиши пропущену форму фінською").fill(KEY);
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.locator(".learning-cue")).toHaveText(KEY);
  await expect(page.getByTestId("confidence-note")).toHaveCount(0);
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await page.getByLabel(/Твоє власне речення/).fill("Menen kirjastoon.");
  await page.getByRole("button", { name: "Зберегти місію" }).click();
  await expect(page.getByText(/Збережено на цьому пристрої/)).toBeVisible();
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByTestId("calibration")).toHaveCount(0);
});

test("a fresh mission on a phone: the Finnish task comes before the save notice; nothing to discard → no discard button; a typed answer brings it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startMission(page);
  const discard = page.getByRole("button", { name: "Відкинути чернетку та почати заново" });
  await expect(discard).toHaveCount(0);
  const prompt = await page.locator(".prompt[lang=fi]").first().boundingBox();
  const notice = await page.getByTestId("mission-save-state").boundingBox();
  const submit = await page.getByRole("button", { name: "Перевірити" }).boundingBox();
  expect(prompt!.y).toBeLessThan(notice!.y);
  expect(submit!.y).toBeLessThan(notice!.y);                                                     // the notice sits under the buttons
  expect(prompt!.y + prompt!.height).toBeLessThan(844);                                          // the task is on the first screen
  await page.getByLabel("Впиши пропущену форму фінською").fill("kirjast");
  await expect(discard).toBeVisible();
  await expect(page.getByTestId("mission-save-state")).toContainText("Чернетку збережено на цьому пристрої");
  await discard.click();
  await page.getByRole("button", { name: "Так, відкинути" }).click();
  await expect(page.getByLabel("Впиши пропущену форму фінською")).toHaveValue("");
  await expect(discard).toHaveCount(0);
});
