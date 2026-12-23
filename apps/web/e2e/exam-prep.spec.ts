import AxeBuilder from "@axe-core/playwright";
import { expect, test, startRehearsal, type Page, openExam, ownSettings } from "./fixtures";

/** The preparation cycle around the rehearsal (TZ-EXAM-14 exposure part, TZ-EXAM-19, EXAM-09/10/11, EXV-03, AC-20). */
const T0 = new Date("2026-11-03T09:00:00+02:00");
const DAY14 = new Date("2026-11-17T09:00:00+02:00");
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const setLabel = (page: Page, name: RegExp) => page.locator("label.radio").filter({ hasText: name });

async function openSetUp(page: Page) {
  await page.goto("./");
  await expect(page.locator(".today")).toBeVisible();
  await openExam(page);
  await expect(page.getByRole("heading", { name: "Симуляція YKI" })).toBeVisible();
}
async function finishEmpty(page: Page) {
  await startRehearsal(page);
  for (let n = 1; n < 9; n++) { await expect(page.getByText(`Tehtävä ${n} / 9`)).toBeVisible(); await page.getByRole("button", { name: "Seuraava" }).click(); }
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeVisible();
}

test("after a rehearsal: LEARN review per skill, the next rehearsal defaults to an UNSEEN set, a repeat is named as one, day 14 offers the re-check; no warning while other unseen sets remain", async ({ page }) => {
  await page.clock.install({ time: T0 });
  await openSetUp(page);
  await expect(setLabel(page, /Міні-репетиція A/)).toContainText("ще не бачив(ла)");
  await expect(page.getByTestId("exam-retest")).toHaveCount(0);
  await finishEmpty(page);

  const next = page.locator(".exam-next");
  await expect(next.getByRole("list", { name: "Що покращити" }).getByRole("listitem")).toHaveCount(3);   // the most tasks left empty first
  await expect(next.getByText(/ці завдання іспиту там не з'являються/)).toHaveCount(1);       // said once, not once per skill
  await expect(next.getByRole("listitem").first()).toContainText(/відповідай на все\. Без відповіді — \d+ завдан(ня|ь)\./);
  await expect(page.getByTestId("exam-next-retest")).toContainText("з 17.11.2026");
  expect(await page.locator("main").innerText()).not.toMatch(/рівень \d|\d\s*%|прогноз склад|taso [A-C]/i);
  expect(await serious(page)).toEqual([]);

  await page.getByRole("button", { name: "Нова репетиція" }).click();

  await page.locator("#ex-setup").waitFor(); await ownSettings(page);
  await expect(setLabel(page, /Міні-репетиція B/).locator("input")).toBeChecked();          // unseen set by default
  await expect(setLabel(page, /Міні-репетиція A/)).toContainText("уже бачив(ла): Читання, Аудіювання, Письмо, Говоріння");
  await expect(page.getByTestId("exam-retest")).toContainText("з 17.11.2026");
  await expect(page.getByTestId("exam-spends-retest")).toHaveCount(0);                                    // other unseen sets remain: nothing to warn about
  await expect(page.getByRole("button", { name: /Ohjeet/ })).toBeEnabled();
  await setLabel(page, /Міні-репетиція A/).locator("input").check();
  await expect(page.getByText(/ти вже бачив\(ла\)\. Результат покаже повторення знайомого/)).toBeVisible();
  await expect(page.getByTestId("exam-spends-retest")).toHaveCount(0);                                    // a repeat spends nothing
  await finishEmpty(page);
  await page.getByRole("button", { name: "Нова репетиція" }).click();
  await page.locator("#ex-setup").waitFor(); await ownSettings(page);
  await expect(page.locator(".exam-history li")).toHaveCount(2);
  await expect(page.locator(".exam-history")).toContainText("повторення знайомого: Читання, Аудіювання, Письмо, Говоріння");

  await page.clock.setFixedTime(DAY14);
  await openSetUp(page);
  await expect(page.getByTestId("exam-retest")).toContainText("Сьогодні — повторна перевірка");
  await expect(page.getByTestId("exam-retest")).toContainText("Міні-репетиція B");
  await expect(setLabel(page, /Міні-репетиція B/).locator("input")).toBeChecked();
  await expect(page.getByTestId("exam-spends-retest")).toHaveCount(0);                                    // due: this IS the re-check
});

test("the re-check after a large set is offered on another large set, not on a shorter one (EXAM-11, YKI-FID-06): in the plan, in the preselected set and on day 14", async ({ page }) => {
  await page.clock.install({ time: T0 });
  await openSetUp(page);
  for (const s of ["Читання", "Аудіювання", "Говоріння"]) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
  await page.locator('.set-group[data-size="large"] > summary').click();
  await setLabel(page, /Велика репетиція 1/).locator("input").check();
  await startRehearsal(page);
  await expect(page.getByText("Tehtävä 1 / 3")).toBeVisible();
  for (let n = 2; n < 4; n++) { await page.getByRole("button", { name: "Seuraava" }).click(); await expect(page.getByText(`Tehtävä ${n} / 3`)).toBeVisible(); }
  await page.getByRole("button", { name: "Lopeta koe" }).click(); await page.getByRole("button", { name: "Lopeta koe" }).click();
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeVisible();
  await page.getByRole("button", { name: "Нова репетиція" }).click();
  await page.locator("#ex-setup").waitFor(); await ownSettings(page);
  await expect(page.getByTestId("exam-retest")).toContainText("на незнайомому наборі (Велика репетиція 2) — з 17.11.2026");
  await expect(setLabel(page, /Велика репетиція 2/).locator("input")).toBeChecked();
  await expect(setLabel(page, /Міні-репетиція A/)).toContainText("ще не бачив(ла)");                    // unseen too, but a shorter set
  await page.clock.setFixedTime(DAY14);
  await openSetUp(page);
  await expect(page.getByTestId("exam-retest")).toContainText("Незнайомий набір: Велика репетиція 2.");
  await expect(setLabel(page, /Велика репетиція 2/).locator("input")).toBeChecked();
});

test("the last unseen set (speaking-only subtest, seven of eight sets done; after a large set the next one offered is large): before day 14 it says the re-check would have no new tasks, never blocks the start; after it the plan says no unseen set is left", async ({ page }) => {
  test.setTimeout(120_000);
  await page.clock.install({ time: T0 });
  await openSetUp(page);
  const speakingOnly = async () => { for (const s of ["Читання", "Аудіювання", "Письмо"]) { const box = page.getByLabel(new RegExp(`${s} ·`)); if (await box.isChecked()) await box.uncheck(); } };
  const finish = async () => {
    await startRehearsal(page);
    const end = page.getByRole("button", { name: "Lopeta koe" });
    await expect(page.getByText(/Tehtävä 1 \/ \d+/)).toBeVisible();
    for (let n = 0; n < 12 && !(await end.isVisible()); n++) { const now = await page.getByText(/Tehtävä \d+ \/ \d+/).innerText(); await page.getByRole("button", { name: "Seuraava" }).click(); await expect(page.getByText(now)).toHaveCount(0); }
    await end.click(); await end.click();
    await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeVisible();
    await page.getByRole("button", { name: "Нова репетиція" }).click();
    await page.locator("#ex-setup").waitFor(); await ownSettings(page);
  };
  for (const set of [/Міні-репетиція A/, /Міні-репетиція B/, /Міні-репетиція C/, /Міні-репетиція D/, /Міні-репетиція E/, /Велика репетиція 1/, /Велика репетиція 2/]) {
    await speakingOnly();
    await expect(setLabel(page, set).locator("input")).toBeChecked();                                    // always the first set still unseen for speaking
    await expect(page.getByTestId("exam-spends-retest")).toHaveCount(0);
    await finish();
  }
  await speakingOnly();
  await expect(setLabel(page, /Велика репетиція 3/).locator("input")).toBeChecked();
  await expect(setLabel(page, /Міні-репетиція E/)).toContainText("уже бачив(ла): Говоріння");
  await expect(page.getByTestId("exam-spends-retest")).toContainText("останній незнайомий набір");
  await expect(page.getByTestId("exam-spends-retest")).toContainText("з 17.11.2026 нових завдань не залишиться");
  await expect(page.getByRole("button", { name: /Ohjeet/ })).toBeEnabled();                              // told, never blocked
  expect(await serious(page)).toEqual([]);
  await finish();
  await speakingOnly();
  await expect(page.getByTestId("exam-retest")).toContainText("Незнайомих наборів для цих навичок більше немає");
});

test("Home names the rehearsal cycle on the «Симуляція YKI» entry (TZ-EXAM-19, MOT-02): no line without a goal or a rehearsal; the YKI goal says where to start; an open rehearsal is continued; after the finish the re-check date; from day 14 «Пройти повторну перевірку» with the days since — never a grade", async ({ page }) => {
  await page.clock.install({ time: T0 });
  await page.goto("./");
  await expect(page.locator(".today")).toBeVisible();
  const entry = page.locator(".mode-entry-exam");
  await expect(page.getByTestId("exam-cycle")).toHaveCount(0);                          // no goal, no rehearsal: the entry as it was
  await expect(entry.locator(".mode-cta")).toHaveText("Почати репетицію →");

  await page.getByRole("button", { name: "Змінити мету" }).click();                       // the learner's own goal (MOT-02)
  await page.getByLabel(/Скласти іспит YKI/).check();
  await page.getByRole("button", { name: "Зберегти" }).click();
  await expect(page.getByTestId("exam-cycle")).toHaveText("Твоя мета — YKI: на екрані репетиції спершу подивись, як виглядає іспит, а потім спробуй одну навичку.");

  await entry.click();
  await startRehearsal(page);
  await expect(page.getByText("Tehtävä 1 / 9")).toBeVisible();
  await expect(page.getByText("Tallennettu.", { exact: true })).toBeVisible();           // the start itself is on the device
  await page.goto("./");                                                                 // left mid-rehearsal
  await expect(page.getByTestId("exam-cycle")).toHaveText("Репетицію не завершено — відповіді збережено на цьому пристрої.");
  await expect(entry.locator(".mode-cta")).toHaveText("Продовжити репетицію →");
  await entry.click();
  await expect(page.getByText("Tehtävä 1 / 9")).toBeVisible();                           // the exam screen continues it
  for (let n = 1; n < 9; n++) await page.getByRole("button", { name: "Seuraava" }).click();
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeVisible();

  await page.goto("./");
  await expect(page.getByTestId("exam-cycle")).toHaveText("Остання репетиція — 03.11.2026. Повторна перевірка на незнайомому наборі — з 17.11.2026.");
  await expect(entry.locator(".mode-cta")).toHaveText("Почати репетицію →");
  expect(await entry.innerText()).not.toMatch(/рівень|\d\s*%|готов|taso|оцінк/i);
  expect(await serious(page)).toEqual([]);

  await page.clock.setFixedTime(new Date("2026-11-20T09:00:00+02:00"));                   // past day 14, the check not yet taken
  await page.goto("./");
  await expect(page.getByTestId("exam-cycle")).toHaveText("Сьогодні — повторна перевірка на незнайомому наборі: від репетиції 03.11.2026 минуло 17 днів.");
  await expect(entry.locator(".mode-cta")).toHaveText("Пройти повторну перевірку →");
  await entry.click();                                                                    // the last results are still open on the device
  const due = page.getByTestId("exam-recheck-due");
  await expect(due).toContainText("Сьогодні — повторна перевірка на незнайомому наборі (Міні-репетиція B: робота та суспільство): від репетиції 03.11.2026 минуло 17 днів.");
  await due.getByRole("button", { name: "Перейти до нової репетиції" }).click();
  await expect(page.getByRole("button", { name: "Нова репетиція" })).toBeFocused();
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Нова репетиція" }).click();                     // no own words in it: cleared at once
  await page.locator("#ex-setup").waitFor(); await ownSettings(page);
  await expect(page.getByTestId("exam-retest")).toContainText("Сьогодні — повторна перевірка");
  await expect(setLabel(page, /Міні-репетиція B/).locator("input")).toBeChecked();      // the unseen set is preselected
  await page.goto("./");
  await expect(page.getByTestId("exam-cycle")).toContainText("Сьогодні — повторна перевірка");   // still due until a rehearsal on B is finished
});

test("«Мій прогрес» → «Пробні іспити» names what comes next (TZ-EXAM-19) and keeps skipped tasks in the history (EXAM-09): an open rehearsal gets a row to continue it; after the finish the re-check date; on day 17 a row «Пройти повторну перевірку» — never a grade", async ({ page }) => {
  await page.clock.install({ time: T0 });
  await page.goto("./");
  const openTab = async () => {
    await page.getByRole("button", { name: "Мій прогрес" }).click();
    await page.getByRole("tab", { name: "Пробні іспити" }).click();
  };
  await openTab();
  await expect(page.getByTestId("progress-exam-next")).toHaveCount(0);                   // nothing yet: no line, no heading
  await expect(page.getByText("Ще немає завершених репетицій.")).toBeVisible();
  await page.getByRole("tab", { name: "Навчання" }).click();
  await expect(page.getByText("Ще не тренувалося в навчанні.")).toHaveCount(4);          // «в цій версії» meant nothing to a new learner

  await page.goto("./");
  await openSetUp(page);
  await startRehearsal(page);
  await page.clock.pauseAt(T0.getTime() + 60_000);                                       // timers stand still: no typing pause can end
  await page.getByLabel("Kellarissa").check();
  await expect(page.getByText("Tallennettu.", { exact: true })).toBeVisible();           // a choice is saved at once (EXAM-10)
  await page.clock.resume();
  await page.goto("./");                                                                 // left mid-rehearsal
  await openTab();
  await expect(page.getByTestId("progress-exam-next")).toHaveText("Репетицію не завершено — відповіді збережено на цьому пристрої.");
  await page.getByRole("button", { name: "Продовжити репетицію" }).click();
  await expect(page.getByText("Tehtävä 1 / 9")).toBeVisible();                           // the exam screen continues it
  await expect(page.getByLabel("Kellarissa")).toBeChecked();
  for (let n = 1; n < 9; n++) await page.getByRole("button", { name: "Seuraava" }).click();
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await expect(page.getByRole("heading", { name: /Tulokset/ })).toBeVisible();

  await page.goto("./");
  await openTab();
  const panel = page.getByRole("tabpanel");
  await expect(page.getByTestId("progress-exam-next")).toHaveText("Остання репетиція — 03.11.2026. Повторна перевірка на незнайомому наборі — з 17.11.2026.");
  await expect(panel.getByRole("button", { name: "Почати репетицію" })).toHaveCount(0);  // before day 14 nothing to press here
  const entry = page.locator(".exam-history li");
  await expect(entry).toHaveCount(1);
  for (const skill of ["Читання", "Аудіювання", "Письмо", "Говоріння"]) await expect(entry).toContainText(new RegExp(`${skill}: [^·]*\\d+ без відповіді`));
  expect(await panel.innerText()).not.toMatch(/рівень|\d\s*%|готов|taso|оцінка:/i);
  expect(await serious(page)).toEqual([]);

  await page.clock.setFixedTime(new Date("2026-11-20T09:00:00+02:00"));                   // past day 14, the check not yet taken
  await page.goto("./");
  await openTab();
  await expect(page.getByTestId("progress-exam-next")).toHaveText("Сьогодні — повторна перевірка на незнайомому наборі: від репетиції 03.11.2026 минуло 17 днів.");
  await page.getByRole("button", { name: "Пройти повторну перевірку" }).click();
  await expect(page.getByTestId("exam-recheck-due")).toContainText("Сьогодні — повторна перевірка на незнайомому наборі");
});

test("results lead into LEARN on other material; an interrupted rehearsal continues with a Finnish notice (EXAM-10)", async ({ page }) => {
  await openSetUp(page);
  await startRehearsal(page);
  await page.getByLabel("Kellarissa").check();
  await page.getByRole("button", { name: "Seuraava" }).click();
  await expect(page.getByText("Tehtävä 2 / 9")).toBeVisible();
  await page.reload();
  await openExam(page);
  await expect(page.getByText("Jatkat keskeytynyttä harjoitusta. Vastauksesi on tallennettu.")).toBeVisible();
  await expect(page.getByText("Tehtävä 2 / 9")).toBeVisible();
  await page.getByRole("button", { name: "Seuraava" }).click();
  await expect(page.getByText("Jatkat keskeytynyttä harjoitusta")).toHaveCount(0);           // only on the screen where it resumed

  for (let n = 3; n < 9; n++) await page.getByRole("button", { name: "Seuraava" }).click();
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await page.getByRole("button", { name: "Тренувати: аудіювання" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-mode", "learn");
  await expect(page.getByTestId("yki-banner")).toContainText("Підготовка до YKI · Аудіювання.");      // an exercise of this exam part, with a way back to the part
});
