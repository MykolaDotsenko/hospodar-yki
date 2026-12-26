import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, openTile, openLearnPage } from "./fixtures";
import { readFileSync } from "node:fs";
import { DIAGNOSTIC_LISTENING_KEYS, throughDiagnosticListening } from "./helpers";

const WRITTEN = "Hei! Puhun suomea vähän. Sopiiko maanantai? Milloin kurssi alkaa?";
const SPOKEN = "Valitettavasti en pääse torstaina. Sopisiko perjantai tai maanantai?";
const PRIVATE = "Tämä on minun henkilökohtainen keskeneräinen diagnostinen vastaukseni.";

async function open(page: Page) {
  await openTile(page, "nav-diagnostic");
}
async function start(page: Page) { await page.goto("./"); await open(page); }
async function exit(page: Page) {
  await page.getByRole("button", { name: "Зберегти та вийти" }).click();
  await expect(page.getByRole("heading", { name: "Що сьогодні робимо?" })).toBeVisible();
}
async function resume(page: Page) {
  await page.reload(); await open(page);
  await expect(page.getByText("Відновлено незавершену діагностику з цього пристрою.")).toBeVisible();
}

test("Diagnostic v9: independent answers, text, self-check and skill-evidence are replayed across real reloads", async ({ page }) => {
  test.setTimeout(75_000);                                                   // up to 27 s in Firefox in CI
  await start(page);
  await expect(page.locator(".learning-cue")).toHaveCount(0);
  await page.getByLabel("Keskiviikkona").check();
  await exit(page);
  await resume(page);
  await expect(page.getByLabel("Keskiviikkona")).toBeChecked();
  await expect(page.locator(".learning-cue")).toHaveCount(0);
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByText(/Питання 2 з 2/)).toBeVisible();
  await exit(page);
  await resume(page);
  await expect(page.getByText(/Питання 2 з 2/)).toBeVisible();
  await expect(page.locator(".learning-cue")).toHaveCount(0);
  await page.getByLabel("Kello 18", { exact: true }).check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByRole("heading", { name: "Читання: що вийшло" })).toBeVisible();
  await exit(page); await resume(page);
  await expect(page.getByRole("heading", { name: "Читання: що вийшло" })).toBeVisible();
  await page.getByRole("button", { name: "Зберегти й далі: аудіювання" }).click();
  await expect(page.getByRole("heading", { name: "Аудіювання", exact: true })).toBeVisible();
  await exit(page); await resume(page);
  await expect(page.getByRole("heading", { name: "Аудіювання", exact: true })).toBeVisible();
  await expect(page.locator("input[name=dlq]").first()).toBeDisabled();              // not heard yet: still closed after a reload
  await page.locator("audio").evaluate(a => a.dispatchEvent(new Event("playing")));
  await page.getByLabel(DIAGNOSTIC_LISTENING_KEYS[0], { exact: true }).check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByText(/Питання 2 з 4/)).toBeVisible();
  await exit(page); await resume(page);
  await expect(page.getByText(/Питання 2 з 4/)).toBeVisible();                       // the frozen first answer stays given
  await expect(page.locator("input[name=dlq]").first()).toBeEnabled();               // heard in this run: open after a reload
  await expect(page.locator(".learning-cue, .transcript")).toHaveCount(0);           // no key or text before the last answer
  for (const key of DIAGNOSTIC_LISTENING_KEYS.slice(1)) {
    await page.getByLabel(key, { exact: true }).check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await expect(page.getByRole("heading", { name: "Аудіювання: що вийшло" })).toBeVisible();
  await exit(page); await resume(page);
  await expect(page.getByRole("heading", { name: "Аудіювання: що вийшло" })).toBeVisible();
  await expect(page.getByText("Правильно з першої спроби")).toHaveCount(4);
  await page.getByRole("button", { name: "Зберегти й далі: письмо" }).click();
  await expect(page.getByRole("heading", { name: "Письмо" })).toBeVisible();
  await page.getByLabel(/Твій текст фінською/).fill(WRITTEN);
  await exit(page); await resume(page);
  await expect(page.getByLabel(/Твій текст фінською/)).toHaveValue(WRITTEN);
  await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
  await expect(page.getByRole("heading", { name: "Письмо: перевір себе" })).toBeVisible();
  await page.getByLabel("oma kielitaso").check();
  await exit(page); await resume(page);
  await expect(page.getByLabel("oma kielitaso")).toBeChecked();
  await page.getByRole("button", { name: /Зберегти без оцінки й далі/ }).click();
  await expect(page.getByRole("heading", { name: "Говоріння" })).toBeVisible();
  await page.getByLabel(/усний план/).fill(SPOKEN);
  await exit(page); await resume(page);
  await expect(page.getByLabel(/усний план/)).toHaveValue(SPOKEN);
  await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
  await expect(page.getByRole("heading", { name: "Говоріння: перевір себе" })).toBeVisible();
  await page.getByRole("button", { name: /Зберегти без оцінки й завершити/ }).click();
  await expect(page.getByRole("status").filter({ hasText: /Аудіювання: «Muuttunut bussireitti»: 4 з 4 з першої спроби/ })).toBeVisible();
  const a11y = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze();
  expect(a11y.violations.filter(v => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);
  await page.reload(); await open(page);
  await expect(page.getByRole("heading", { name: "Читання" })).toBeVisible();
  await page.getByRole("button", { name: "Зберегти та вийти" }).click();
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByTestId("skill-totals").locator("> li").filter({ has: page.locator("strong", { hasText: /^Аудіювання$/ }) })).toContainText("4 з 4 перевірених відповідей правильні");
  await expect(page.getByTestId("skill-totals").locator("> li").filter({ has: page.locator("strong", { hasText: /^Письмо$/ }) })).toContainText("1 без оцінки");
  await expect(page.getByTestId("skill-totals").locator("> li").filter({ has: page.locator("strong", { hasText: /^Говоріння$/ }) })).toContainText("1 без оцінки");
});

test("Diagnostic self-check: ticks given in one quick burst all stay ticked, are saved, survive a reload and the summary names none as missing", async ({ page }) => {
  await start(page);
  await page.getByLabel("Keskiviikkona").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByLabel("Kello 18.30").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Зберегти й далі: аудіювання" }).click();
  await throughDiagnosticListening(page);
  await page.getByLabel(/Твій текст фінською/).fill(WRITTEN);
  await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
  await expect(page.getByRole("heading", { name: "Письмо: перевір себе" })).toBeVisible();
  // All three in one task: the second and third land while the first tick is still being saved. They used to be dropped
  // (the boxes sprang back) and the summary then told the learner they had not ticked them.
  await page.locator("fieldset input[type=checkbox]").evaluateAll(boxes => boxes.forEach(b => (b as HTMLInputElement).click()));
  for (const point of ["oma kielitaso", "sopiva aikataulu", "tarkka kysymys"]) await expect(page.getByLabel(point)).toBeChecked();
  await expect(page.getByText("Чернетка збережена на пристрої.")).toBeVisible();
  await page.reload(); await open(page);
  for (const point of ["oma kielitaso", "sopiva aikataulu", "tarkka kysymys"]) await expect(page.getByLabel(point)).toBeChecked();
  await page.getByLabel("sopiva aikataulu").uncheck();                                             // a tick can still be taken back
  await expect(page.getByLabel("sopiva aikataulu")).not.toBeChecked();
  await page.getByLabel("sopiva aikataulu").check();
  await page.getByRole("button", { name: /Зберегти без оцінки й далі/ }).click();
  await page.getByLabel(/усний план/).fill(SPOKEN);
  await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
  await expect(page.getByRole("heading", { name: "Говоріння: перевір себе" })).toBeVisible();
  await page.locator("fieldset input[type=checkbox]").evaluateAll(boxes => boxes.forEach(b => (b as HTMLInputElement).click()));
  for (const point of ["alkuperäinen aika", "syy lyhyesti", "uusi toivottu aika"]) await expect(page.getByLabel(point)).toBeChecked();
  await page.getByRole("button", { name: /Зберегти без оцінки й завершити/ }).click();
  const summary = page.getByRole("status").filter({ hasText: /Аудіювання:/ });
  await expect(summary).toBeVisible();
  await expect(page.locator("main")).not.toContainText("не позначив(ла)");
  await expect(page.locator("main")).not.toContainText("Не позначено");
});

test("Diagnostic: no discard once the reading keys are shown; «ще раз» repeats the questions as practice and the reading count stays the first run (LE-01, MOT-07)", async ({ page }) => {
  const runReading = async () => {
    await page.getByLabel("Keskiviikkona").check();
    await page.getByRole("button", { name: "Відповісти" }).click();
    await page.getByLabel("Kello 18.30").check();
    await page.getByRole("button", { name: "Відповісти" }).click();
    await expect(page.getByRole("heading", { name: "Читання: що вийшло" })).toBeVisible();
  };
  const runRest = async (listening: readonly string[]) => {
    await page.getByRole("button", { name: "Зберегти й далі: аудіювання" }).click();
    await throughDiagnosticListening(page, listening);
    await page.getByLabel(/Твій текст фінською/).fill(WRITTEN);
    await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
    await page.getByRole("button", { name: /Зберегти без оцінки й далі/ }).click();
    await page.getByLabel(/усний план/).fill(SPOKEN);
    await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
    await page.getByRole("button", { name: /Зберегти без оцінки й завершити/ }).click();
  };
  const readingLine = async () => {
    await page.goto("./");
    await page.getByRole("button", { name: "Мій прогрес" }).click();
    return page.getByTestId("skill-totals").locator("> li").filter({ has: page.locator("strong", { hasText: /^Читання$/ }) });
  };
  await start(page);
  await expect(page.getByTestId("dg-repeat")).toHaveCount(0);
  await runReading();
  await expect(page.getByRole("button", { name: "Відкинути чернетку" })).toHaveCount(0);           // keys on screen: no restart
  await expect(page.getByTestId("no-discard")).toContainText("Ключі вже показано");
  await expect(page.getByText("Правильно з першої спроби")).toHaveCount(2);
  await runRest(DIAGNOSTIC_LISTENING_KEYS);
  await expect(page.getByRole("status").filter({ hasText: /Читання: 2 з 2 з першої спроби/ })).toBeVisible();
  await expect(await readingLine()).toContainText("2 з 2 перевірених відповідей правильні");

  await page.goto("./");
  await openLearnPage(page);
  await page.getByRole("button", { name: "Стартова діагностика (ще раз)" }).click();
  await expect(page.getByTestId("dg-repeat")).toContainText("цього разу відповіді — повторення, без балу");
  await runReading();
  await expect(page.getByText("Правильно з першої спроби")).toHaveCount(0);
  await expect(page.getByText("Збігається з ключем · повторення")).toHaveCount(2);
  // The reading questions repeat; the listening part plays another recording, one not met yet — a first answer again.
  await runRest(["Takin väri", "Mitä ohjetta pitää noudattaa", "Uusi paketti oli vielä lähettämättä", "Ehtiikö takki perille ennen matkaa"]);
  const summary = page.getByRole("status").filter({ hasText: /Аудіювання:/ });
  await expect(summary).toContainText("Читання: 2 з 2 збіглися з ключем — це повторення тих самих питань, без балу");
  await expect(summary).toContainText("Аудіювання: «Kun verkkokaupan tilaus meni pieleen»: 4 з 4 з першої спроби");
  await expect(summary).not.toContainText("Читання: 2 з 2 з першої спроби");
  await expect(await readingLine()).toContainText("2 з 2 перевірених відповідей правильні; 2 без оцінки");   // not «4 з 4»
});

test("Diagnostic v9: a competing tab cannot rewrite a frozen answer or leak reading keys", async ({ page, context }) => {
  await start(page);
  await page.getByLabel("Keskiviikkona").check();
  await exit(page); await open(page);
  const stale = await context.newPage();
  await stale.goto("./"); await open(stale);
  await expect(stale.getByLabel("Keskiviikkona")).toBeChecked();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByText(/Питання 2 з 2/)).toBeVisible();
  await stale.getByRole("button", { name: "Відповісти" }).click();
  await expect(stale.getByRole("alert")).toContainText("REVISION_CONFLICT");
  await expect(stale.getByText(/Питання 1 з 2/)).toBeVisible();
  await stale.reload(); await open(stale);
  await expect(stale.getByText(/Питання 2 з 2/)).toBeVisible();
  await expect(stale.locator(".learning-cue")).toHaveCount(0);
});

test("Diagnostic v9: private unfinished text stays outside portable JSON and is removed by typed-confirmation wipe", async ({ page }) => {
  await start(page);
  await page.getByLabel("Keskiviikkona").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByLabel("Kello 18", { exact: true }).check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Зберегти й далі: аудіювання" }).click();
  await throughDiagnosticListening(page);
  await page.getByLabel(/Твій текст фінською/).fill(PRIVATE);
  await exit(page);
  await page.getByRole("button", { name: "Мої дані: копія й видалення" }).click();
  await expect(page.getByRole("list", { name: "Збережені дані" })).toContainText("Незавершене в навчанні: 1 діагностика");
  await expect(page.getByText(/не експортуються незавершені чернетки місій навчання/)).toContainText("діагностик");
  const [dl] = await Promise.all([
    page.waitForEvent("download"), page.getByRole("button", { name: "Завантажити мої дані (JSON)" }).click(),
  ]);
  expect(readFileSync((await dl.path())!, "utf8")).not.toContain(PRIVATE);
  await page.getByRole("radio", { name: /Увесь прогрес навчання/ }).check();
  await page.getByLabel(/Щоб підтвердити/).fill("ВИДАЛИТИ");
  await page.getByRole("button", { name: "Видалити прогрес навчання" }).click();
  await expect(page.getByRole("status").filter({ hasText: /Прогрес навчання видалено/ })).toBeVisible();
  await page.reload(); await open(page);
  await expect(page.getByRole("heading", { name: "Читання" })).toBeVisible();
});

test("Diagnostic: injected IDB quota abort rolls back evidence AND phase; reload safely retries once", async ({ page }) => {
  await page.addInitScript(() => {
    const original = IDBObjectStore.prototype.put;
    (window as unknown as { __diagnosticQuotaFault: boolean }).__diagnosticQuotaFault = false;
    IDBObjectStore.prototype.put = function (...args) {
      const flag = window as unknown as { __diagnosticQuotaFault: boolean };
      if (this.name === "diagnosticDraft" && flag.__diagnosticQuotaFault) {
        flag.__diagnosticQuotaFault = false;
        this.transaction.abort();
        throw new DOMException("Simulated disk quota during atomic phase write", "QuotaExceededError");
      }
      return Reflect.apply(original, this, args) as IDBRequest;
    };
  });
  await start(page);
  await page.getByLabel("Keskiviikkona").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByLabel("Kello 18", { exact: true }).check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByRole("heading", { name: "Читання: що вийшло" })).toBeVisible();
  await page.evaluate(() => { (window as unknown as { __diagnosticQuotaFault: boolean }).__diagnosticQuotaFault = true; });
  await page.getByRole("button", { name: "Зберегти й далі: аудіювання" }).click();
  await expect(page.getByRole("alert")).toContainText("QUOTA_OR_DISK_FULL");
  await expect(page.getByRole("heading", { name: "Читання: що вийшло" })).toBeVisible();

  // The previous learner write was queued but aborted when the next-stage
  // draft write failed. Both records must still describe the OLD stage.
  await page.reload(); await open(page);
  await expect(page.getByRole("heading", { name: "Читання: що вийшло" })).toBeVisible();
  await page.getByRole("button", { name: "Зберегти й далі: аудіювання" }).click();
  await expect(page.getByRole("heading", { name: "Аудіювання", exact: true })).toBeVisible();
  await exit(page); await resume(page);
  await expect(page.getByRole("heading", { name: "Аудіювання", exact: true })).toBeVisible();

  // The same at the listening step: its four first answers and the move to writing are one write.
  await page.locator("audio").evaluate(a => a.dispatchEvent(new Event("playing")));
  for (const key of DIAGNOSTIC_LISTENING_KEYS) {
    await page.getByLabel(key, { exact: true }).check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await expect(page.getByRole("heading", { name: "Аудіювання: що вийшло" })).toBeVisible();
  await page.evaluate(() => { (window as unknown as { __diagnosticQuotaFault: boolean }).__diagnosticQuotaFault = true; });
  await page.getByRole("button", { name: "Зберегти й далі: письмо" }).click();
  await expect(page.getByRole("alert")).toContainText("QUOTA_OR_DISK_FULL");
  await expect(page.getByRole("heading", { name: "Аудіювання: що вийшло" })).toBeVisible();
  await page.reload(); await open(page);
  await expect(page.getByRole("heading", { name: "Аудіювання: що вийшло" })).toBeVisible();
  await page.getByRole("button", { name: "Зберегти й далі: письмо" }).click();
  await expect(page.getByRole("heading", { name: "Письмо" })).toBeVisible();
  await exit(page); await resume(page);
  await expect(page.getByRole("heading", { name: "Письмо" })).toBeVisible();
  await page.getByRole("button", { name: "Зберегти та вийти" }).click();
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  const listening = page.getByTestId("skill-totals").locator("> li").filter({ has: page.locator("strong", { hasText: /^Аудіювання$/ }) });
  await expect(listening).toContainText("4 з 4 перевірених відповідей правильні; 0 без оцінки");   // once: the aborted write left nothing
});
