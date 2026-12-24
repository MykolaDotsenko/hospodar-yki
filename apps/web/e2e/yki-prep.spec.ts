import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, ownSettings } from "./fixtures";
import { blankState } from "@hospodar/domain";
import plan from "../../../learning/plans/yki-parts-v1.json" with { type: "json" };

/** «Підготовка до YKI» (yki-constructive-alignment, LEARN-02, EXAM-PILLAR-04, MOT-02, MOT-11): the four exam parts, each on its own page. */
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const open = async (page: Page) => {
  await page.goto("./");
  await page.getByTestId("nav-yki").click();
  await expect(page.getByRole("heading", { name: "Підготовка до YKI", level: 1 })).toBeFocused();
};

test("the exam day and parts are the learner's own choice: a countdown with two useful dates, kept after a reload, and Home proposes only the chosen parts", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-23T10:00:00"));
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await expect(page).toHaveTitle("Підготовка до YKI — Hospodar YKI");
  const day = page.getByTestId("yki-exam-day");
  await expect(day.getByRole("heading")).toHaveText("Коли твій іспит?");
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem("hospodar-yki:web:goals:v1") ?? "{}").exam);
  expect(await stored()).toBeUndefined();                                          // nothing is stored before «Зберегти»
  await page.getByTestId("yki-day").click();
  await expect(day.getByRole("heading")).toBeFocused();
  await expect(day.locator("[name=yki-day]")).toHaveCount(plan.official_days.length + 2);
  // A day with two parts offers only these two.
  await day.getByRole("radio", { name: /10\.03\.2027/ }).check();
  await expect(day.getByRole("checkbox")).toHaveCount(2);
  await day.getByRole("radio", { name: /13\.02\.2027/ }).check();
  await expect(day.getByRole("checkbox")).toHaveCount(4);
  for (const part of ["Читання", "Аудіювання", "Письмо", "Говоріння"]) await day.getByRole("checkbox", { name: new RegExp(part) }).uncheck();
  await expect(day.getByRole("button", { name: "Зберегти" })).toBeDisabled();
  await expect(day.getByRole("alert")).toHaveText("Обери хоча б одну частину.");
  await day.getByRole("checkbox", { name: /Письмо/ }).check();
  await day.getByRole("checkbox", { name: /Говоріння/ }).check();
  expect(await serious(page)).toEqual([]);
  await press(page, "Зберегти");
  await expect(day.getByRole("heading")).toHaveText("До іспиту 52 дні");
  await expect(day.getByRole("heading")).toBeFocused();
  await expect(day).toContainText("Запис відкриється 18.01.2027 і триватиме до 28.01.2027.");
  await expect(day).toContainText("Нову вправу варто почати до 05.02.2027");
  await expect(day).toContainText("Симуляцію варто почати до 29.01.2027");
  await expect(page.getByRole("list", { name: "Частини іспиту" }).getByRole("button")).toHaveText([/Письмо/, /Говоріння/, /Читання.*не у твоєму плані/, /Аудіювання.*не у твоєму плані/]);
  expect(await page.locator("main").innerText()).not.toMatch(/твій рівень|ти готов|прогноз|\d\s*%/i);   // a count of days, never a forecast
  expect(await serious(page)).toEqual([]);
  await page.reload();
  await expect(page.getByTestId("nav-yki")).toContainText("До іспиту 52 дні");
  await expect(page.getByTestId("nav-yki")).toContainText("13.02.2027, письмо й говоріння");
  expect(await stored()).toEqual({ date: "2027-02-13", parts: ["writing", "speaking"] });
  // A day behind asks for the next one; «Прибрати дату» leaves no plan.
  await page.clock.setFixedTime(new Date("2027-02-14T10:00:00"));
  await page.reload();
  await page.getByTestId("nav-yki").click();
  await expect(day.getByRole("heading")).toHaveText("Іспит уже позаду");
  await press(page, "Прибрати дату");
  await expect(day.getByRole("heading")).toHaveText("Коли твій іспит?");
  expect(await stored()).toBeUndefined();
});

test("a day of one's own: a past one is refused with a reason, a later one is kept", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-23T10:00:00"));
  await open(page);
  await page.getByTestId("yki-day").click();
  await page.getByRole("radio", { name: "Інший день" }).check();
  await page.getByLabel("Дата іспиту").fill("2026-12-01");
  await expect(page.getByRole("alert")).toContainText("Цей день уже минув.");
  await expect(page.getByRole("button", { name: "Зберегти" })).toBeDisabled();
  await page.getByLabel("Дата іспиту").fill("2026-12-27");
  await press(page, "Зберегти");
  const day = page.getByTestId("yki-exam-day");
  await expect(day.getByRole("heading")).toHaveText("До іспиту 4 дні");
  await expect(day).toContainText("Нова вправа вже не встигне повернутися до іспиту.");
  await expect(day).not.toContainText("Запис");                                    // registration dates are known for official days only
});

test("a part's page: what is asked, what nobody knows, the exercises in turn with a way back, and a rehearsal of this part alone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await page.getByTestId("yki-writing").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Письмо · Kirjoittaminen");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  const text = plan.items.find(i => i.skill === "writing")!, facts = page.getByTestId("yki-facts");
  await expect(facts).toHaveAttribute("open", "");                                  // not begun yet: the facts stand open
  for (const f of [...text.facts_uk, ...text.watch_uk!]) await expect(facts).toContainText(f);
  await expect(facts).toContainText(text.unknown_uk);
  for (const s of text.sources) await expect(facts.locator(`a[href="${s.url}"]`)).toBeVisible();
  const steps = page.getByRole("list", { name: "Вправи цієї частини" }).getByRole("button");
  await expect(steps).toHaveText([/Від завдання до тексту.*зроблено 0 з 12 · далі/s, /Фрази для листа.*зроблено 0 з 12/s, /Зв'язати думки.*зроблено 0 з 10/s, /Майстерня письма.*зроблено 0 з 37/s]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(await serious(page)).toEqual([]);

  // The exercise says where it was opened from and returns there, also by its own last button and by Back.
  await page.getByTestId("yki-part-go").click();
  await expect(page.getByTestId("yki-banner")).toContainText("Підготовка до YKI · Письмо.");
  await page.getByRole("button", { name: "Назад до частини" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Письмо · Kirjoittaminen");
  await page.goBack();
  await expect(page.getByTestId("yki-banner")).toBeVisible();
  await page.goBack();

  // The rehearsal opens with this part alone; the instructions keep it, and the way back is the part's page.
  await page.getByTestId("yki-rehearse").click();
  await expect(page.getByRole("heading", { name: "Симуляція YKI: письмо", level: 1 })).toBeVisible();
  await expect(page.getByTestId("format-large")).toContainText("3 завдання");
  await ownSettings(page);
  const skills = page.getByRole("group", { name: "Навички: усі чотири або частина" });
  await expect(skills.getByRole("checkbox", { checked: true })).toHaveCount(1);
  await expect(skills.getByRole("checkbox", { name: /Письмо/ })).toBeChecked();
  await page.getByRole("button", { name: /Ohjeet/ }).click();
  await expect(page.getByRole("button", { name: /Aloita/ })).toBeVisible();
  await page.goBack();
  await expect(skills.getByRole("checkbox", { checked: true })).toHaveCount(1);
  await press(page, "Назад до підготовки");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Письмо · Kirjoittaminen");
});

test("progress of a part: finished work is counted, the least tried kind comes next, and what returns today comes first", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-23T10:00:00"));
  await open(page);
  await press(page, "На головну");
  const save = (id: string, day: string) => page.evaluate(({ id, day, blank }) => new Promise<void>((done, fail) => {
    const req = indexedDB.open("hospodar-yki:web:v1");
    req.onerror = () => fail(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction("learner", "readwrite"), store = tx.objectStore("learner"), get = store.get("current");
      get.onsuccess = () => {
        const row = get.result ?? { id: "current", revision: 1, state: blank, updatedAt: `${day}T09:00:00.000Z` }, at = `${day}T09:00:00.000Z`;
        row.state.cards[id] = { stage: 1, due: new Date(Date.parse(at) + 7 * 86400000).toISOString().slice(0, 10), reviews: 1, failures: 0, lastCorrect: true, lastReviewed: at };
        row.state.attempts.push({ taskId: id, firstAnswer: "x", firstCorrect: true, finalCorrect: true, transfer: "x", completedAt: at });
        if (store.keyPath === null) store.put(row, "current"); else store.put(row);
      };
      tx.oncomplete = () => { req.result.close(); done(); };
      tx.onerror = () => fail(tx.error);
    };
  }), { id, day, blank: blankState() });
  await save("yt-w-uusi-tyo", "2026-12-22");
  await page.reload();
  await page.getByTestId("nav-yki").click();
  await page.getByTestId("yki-writing").click();
  await expect(page.getByTestId("yki-step-tasktext")).toContainText("зроблено 1 з 12");
  await expect(page.getByTestId("yki-part-go")).toHaveText("Далі: Фрази для листа");     // the next kind before a second one of the same
  await expect(page.getByTestId("yki-facts")).not.toHaveAttribute("open", "");          // begun: the exercises come first
  await save("yt-w-uusi-tyo", "2026-12-14");
  await page.reload();
  await page.getByTestId("nav-yki").click();
  await expect(page.getByTestId("yki-go")).toHaveText("Далі: письмо");
  await page.getByTestId("yki-writing").click();
  await expect(page.getByTestId("yki-part-go")).toHaveText("Повернулося сьогодні: Від завдання до тексту");
  await expect(page.getByTestId("yki-step-tasktext")).toContainText("сьогодні повернулося: 1");
});
