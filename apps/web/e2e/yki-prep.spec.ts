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

/** A finished set in the learner's stored history, as the app itself writes it. */
const saveSet = (page: Page, id: string, day: string, reviews = 1) => page.evaluate(({ id, day, blank, reviews }) => new Promise<void>((done, fail) => {
  const req = indexedDB.open("hospodar-yki:web:v1");
  req.onerror = () => fail(req.error);
  req.onsuccess = () => {
    const tx = req.result.transaction("learner", "readwrite"), store = tx.objectStore("learner"), get = store.get("current");
    get.onsuccess = () => {
      const row = get.result ?? { id: "current", revision: 1, state: blank, updatedAt: `${day}T09:00:00.000Z` }, at = `${day}T09:00:00.000Z`;
      row.state.cards[id] = { stage: 1, due: new Date(Date.parse(at) + 7 * 86400000).toISOString().slice(0, 10), reviews, failures: 0, lastCorrect: true, lastReviewed: at };
      row.state.attempts.push({ taskId: id, firstAnswer: "x", firstCorrect: true, finalCorrect: true, transfer: "x", completedAt: at });
      if (store.keyPath === null) store.put(row, "current"); else store.put(row);
    };
    tx.oncomplete = () => { req.result.close(); done(); };
    tx.onerror = () => fail(tx.error);
  };
}), { id, day, reviews, blank: blankState() });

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
  await expect(page.getByTestId("yki-dates")).not.toHaveAttribute("open", "");           // the next exercise first, the dates one tap away
  await page.getByTestId("yki-dates").locator("summary").click();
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
  // The registration is near, then open: it stands on the page without a tap.
  for (const [today, line] of [["2027-01-04", "Запис відкриється 18.01.2027 і триватиме до 28.01.2027."], ["2027-01-20", "Запис відкрито до 28.01.2027."]] as const) {
    await page.clock.setFixedTime(new Date(`${today}T10:00:00`));
    await page.reload();
    await page.getByTestId("nav-yki").click();
    await expect(page.getByTestId("yki-dates")).not.toHaveAttribute("open", "");
    await expect(day.getByText(line)).toBeVisible();
    await press(page, "На головну");
  }
  // A day behind asks for the next one; «Прибрати дату» leaves no plan.
  await page.clock.setFixedTime(new Date("2027-02-14T10:00:00"));
  await page.reload();
  await page.getByTestId("nav-yki").click();
  await expect(day.getByRole("heading")).toHaveText("Іспит уже позаду");
  await press(page, "Прибрати дату");
  await expect(day.getByRole("heading")).toHaveText("Коли твій іспит?");
  expect(await stored()).toBeUndefined();
});

test("for citizenship two parts are enough: the plan offers only the accepted pairs, says what a single part lacks, and keeps the rules with their date (yki-constructive-alignment)", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-01-02T10:00:00"));
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  const day = page.getByTestId("yki-exam-day"), pairs = page.getByTestId("yki-pairs"), save = day.getByRole("button", { name: "Зберегти" });
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem("hospodar-yki:web:goals:v1") ?? "{}").exam);
  await page.getByTestId("yki-day").click();
  await expect(pairs).toHaveCount(0);                                                    // nobody is asked about pairs before they name the purpose
  await expect(day).not.toContainText("пара підходить");
  await day.getByRole("radio", { name: /Для громадянства/ }).check();
  await expect(day.getByText("ця пара підходить для громадянства")).toHaveCount(3);
  await expect(pairs.getByRole("radio")).toHaveCount(5);
  await expect(pairs.getByRole("radio", { name: /Усі чотири/ })).toBeChecked();
  await expect(page.getByTestId("yki-citizen")).toContainText("Тоді платять за всі");      // what the choice costs is there before it is saved
  await expect(day.getByRole("checkbox")).toHaveCount(0);
  await expect(day.locator("[name=yki-target]")).toHaveCount(0);                         // level 3 is what the rule asks
  // A day with two parts holds one pair; the chosen pair stays when the next day has it too, and gives way when it does not.
  await day.getByRole("radio", { name: /10\.03\.2027/ }).check();
  await expect(pairs.getByRole("radio")).toHaveCount(2);
  await expect(pairs.getByRole("radio", { name: "Читання й говоріння" })).toBeChecked();
  await day.getByRole("radio", { name: /10\.04\.2027/ }).check();
  await expect(pairs.getByRole("radio", { name: "Читання й говоріння" })).toBeChecked();
  await day.getByRole("radio", { name: /12\.05\.2027/ }).check();
  await expect(pairs.getByRole("radio", { name: "Аудіювання й письмо" })).toBeChecked();
  // One part alone, when the other is in a certificate already: kept, with what it lacks said at once.
  await day.getByRole("radio", { name: /13\.02\.2027/ }).check();
  await pairs.getByRole("radio", { name: /Інший набір/ }).check();
  await expect(day.getByRole("checkbox")).toHaveCount(4);
  await expect(page.getByTestId("yki-pair-gap")).toHaveCount(0);
  await day.getByRole("checkbox", { name: /Аудіювання/ }).uncheck();
  await expect(page.getByTestId("yki-pair-gap")).toContainText("До пари потрібен іще рівень 3 за аудіювання або говоріння");
  await day.getByRole("checkbox", { name: /Письмо/ }).uncheck();
  await expect(save).toBeDisabled();
  await day.getByRole("checkbox", { name: /Говоріння/ }).check();
  await expect(page.getByTestId("yki-pair-gap")).toContainText("цієї частини замало. До пари потрібен іще рівень 3 за читання або письмо");
  expect(await serious(page)).toEqual([]);
  await pairs.getByRole("radio", { name: "Письмо й говоріння" }).check();
  await expect(day.getByRole("checkbox")).toHaveCount(0);
  await save.click();
  expect(await stored()).toEqual({ date: "2027-02-13", parts: ["writing", "speaking"], purpose: "citizenship" });
  await expect(day).toContainText("13.02.2027 · письмо й говоріння · для громадянства");
  await expect(page.getByTestId("yki-pair-gap")).toHaveCount(0);
  await expect(page.getByRole("list", { name: "Частини іспиту" }).getByRole("button")).toHaveText([/Письмо/, /Говоріння/, /Читання.*не у твоєму плані/, /Аудіювання.*не у твоєму плані/]);
  const rules = page.getByTestId("yki-citizen");
  await rules.locator("summary").click();
  await expect(rules).toContainText("іспит на громадянство (kansalaisuuskoe)");
  await expect(rules).toContainText("Перевірено 02.01.2027");
  await expect(rules.getByRole("link", { name: /Maahanmuuttovirasto/ })).toHaveAttribute("href", "https://migri.fi/kielitaito");
  expect(await serious(page)).toEqual([]);
  // The choice comes back in the form; without the purpose the plan is what it was before.
  await page.reload();
  await page.getByTestId("nav-yki").click();
  await page.getByTestId("yki-dates").locator("summary").click();
  await press(page, "Змінити план");
  await expect(pairs.getByRole("radio", { name: "Письмо й говоріння" })).toBeChecked();
  await day.getByRole("radio", { name: /Інше або ще не знаю/ }).check();
  await expect(day.getByRole("checkbox", { name: /Письмо/ })).toBeChecked();
  await save.click();
  expect(await stored()).toEqual({ date: "2027-02-13", parts: ["writing", "speaking"] });
  await expect(rules).toHaveCount(0);
  // The rules were read before the first exam day of 2027: once it has passed, the page says so in the open.
  await page.evaluate(() => { const k = "hospodar-yki:web:goals:v1", r = JSON.parse(localStorage.getItem(k)!); r.exam.purpose = "citizenship"; localStorage.setItem(k, JSON.stringify(r)); });
  await page.clock.setFixedTime(new Date("2027-01-20T10:00:00"));
  await page.reload();
  await page.getByTestId("nav-yki").click();
  await expect(day.getByTestId("yki-old-facts")).toBeVisible();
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
  // The first screen of a phone holds one line about the part and the first exercise; the facts and the reasons are one tap away (UIO-01, UX-05).
  await expect(page.getByTestId("yki-glance")).toHaveText(text.glance_uk!);
  await expect(page.getByTestId("yki-now")).toContainText("Почни звідсиВід завдання до тексту");
  await expect(page.getByTestId("yki-part-go")).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Від завдання до тексту", "1 Вправи", "2 На час", "3 Симуляція"]);
  await expect(facts).not.toHaveAttribute("open", "");
  await facts.locator("summary").click();
  for (const f of [...text.facts_uk, ...text.watch_uk!]) await expect(facts).toContainText(f);
  await expect(facts).toContainText(text.unknown_uk);
  for (const s of text.sources) await expect(facts.locator(`a[href="${s.url}"]`)).toBeVisible();
  for (const s of text.steps!) await expect(facts).toContainText(s.why_uk);          // why these exercises: kept, out of the way
  const steps = page.getByRole("list", { name: "Вправи цієї частини" }).getByRole("button");
  await expect(steps).toHaveText([/Від завдання до тексту.*20 завдань$/s, /Фрази для листа.*12 завдань$/s, /Зв'язати думки.*10 завдань$/s, /Майстерня письма.*47 завдань$/s]);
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

test("level 4 is the learner's own choice: its exercises stand in a group of their own, and come in turn only when the plan says so (yki-constructive-alignment)", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-23T10:00:00"));
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await page.getByTestId("yki-writing").click();
  const harder = page.getByRole("list", { name: "Вправи для рівня 4" }), fold = page.getByTestId("yki-harder");
  await expect(harder).toBeHidden();                                                // harder ones do not stand in the way of a learner who does not need them
  await fold.locator("summary").click();
  await expect(harder.getByRole("button")).toHaveText([/Від свого до загального.*8 завдань$/s, /Лист і думка: тон і доводи.*12 завдань$/s]);
  await expect(fold.locator("summary")).toHaveText("Складніші вправи для рівня 4 (2)");
  await press(page, "До всіх частин");
  await page.getByTestId("yki-speaking").click();
  await fold.locator("summary").click();
  await expect(harder.getByRole("button")).toHaveText([/Двом слухачам.*\d+ завдан\S+$/s, /Ситуації: тон і доводи.*12 завдань$/s]);
  await press(page, "До всіх частин");
  await page.getByTestId("yki-day").click();
  const level = page.getByRole("group", { name: "Який рівень тобі потрібен?" });
  await expect(level.getByRole("radio", { name: "3 або ще не знаю" })).toBeChecked();
  await level.getByRole("radio", { name: /^4/ }).check();
  expect(await serious(page)).toEqual([]);
  await press(page, "Зберегти");
  await expect(page.getByTestId("yki-exam-day")).toContainText("Готуєш: усі чотири частини. Потрібен рівень 4.");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("hospodar-yki:web:goals:v1") ?? "{}").exam)).toEqual({ date: null, parts: ["reading", "listening", "writing", "speaking"], target: 4 });
  await page.getByTestId("yki-writing").click();
  await expect(page.locator("main")).toContainText("У плані позначено рівень 4, тож ці вправи чергуються з рештою.");
  await expect(harder).toBeVisible();                                               // the learner's own plan opens them
  await expect(harder.getByRole("button")).toHaveCount(2);
  expect(await serious(page)).toEqual([]);
});

test("progress of a part: finished work is counted, the least tried kind comes next, and what returns today comes first", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-23T10:00:00"));
  await open(page);
  await press(page, "На головну");
  await saveSet(page, "yt-w-uusi-tyo", "2026-12-22");
  await page.reload();
  await page.getByTestId("nav-yki").click();
  await page.getByTestId("yki-writing").click();
  await expect(page.getByTestId("yki-step-tasktext")).toContainText("зроблено 1 з 20");
  await expect(page.getByTestId("yki-part-go")).toHaveText("Почати вправу");
  await expect(page.getByTestId("yki-now")).toContainText("ДаліФрази для листа");      // the next kind before a second one of the same
  await saveSet(page, "yt-w-uusi-tyo", "2026-12-14");
  await page.reload();
  await page.getByTestId("nav-yki").click();
  await expect(page.getByTestId("yki-now")).toContainText("Письмо · повернулося сьогодніВід завдання до тексту");
  await page.getByTestId("yki-writing").click();
  await expect(page.getByTestId("yki-now")).toContainText("Повернулося сьогодніВід завдання до тексту");
  await expect(page.getByTestId("yki-part-go")).toHaveText("Повторити");
  await expect(page.getByTestId("yki-step-tasktext")).toContainText("сьогодні повернулося: 1");
});

test("«Цей тиждень»: the learner's own pace counts new work by week, carries nothing over, and the last days offer only what is known (MOT-04)", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-24T10:00:00"));                 // a Thursday
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await expect(page.getByRole("heading", { name: "Чотири частини" })).toBeVisible();   // without a pace nothing is counted by week
  await expect(page.locator("main")).not.toContainText("цього тижня");
  await page.getByTestId("yki-day").click();
  const day = page.getByTestId("yki-exam-day"), pace = day.getByRole("group", { name: "Скільки нових вправ на тиждень?" });
  await expect(pace.getByRole("radio", { name: "Не рахувати" })).toBeChecked();
  await day.getByRole("radio", { name: /13\.02\.2027/ }).check();
  await expect(pace.getByRole("radio", { name: /^2 на кожну частину/ })).toHaveAccessibleName(/до іспиту — приблизно 14$/);
  await pace.getByRole("radio", { name: /^1 на кожну частину/ }).check();
  await expect(day).toContainText("пропущене не переноситься");
  expect(await serious(page)).toEqual([]);
  await press(page, "Зберегти");
  const parts = page.getByRole("list", { name: "Частини іспиту" }).getByRole("button");
  await expect(page.getByRole("heading", { name: "Цей тиждень · 21.12–27.12" })).toBeVisible();
  await expect(parts).toHaveText([/нових: 0 з 1/, /нових: 0 з 1/, /нових: 0 з 1/, /нових: 0 з 1/]);
  await press(page, "На головну");
  await expect(page.getByTestId("yki-week")).toHaveText("Нових вправ цього тижня: 0 з 4");

  // One new exercise in reading and in writing: the next part is one with none yet; work above the pace adds nothing for the others.
  for (const id of ["yt-w-uusi-tyo", "lp-kiittaa", "kt-yksi"]) await saveSet(page, id, "2026-12-23");
  await page.reload();
  await expect(page.getByTestId("yki-week")).toHaveText("Нових вправ цього тижня: 2 з 4");
  await page.getByTestId("nav-yki").click();
  await expect(parts).toHaveText([/Читання.*нових: 1 з 1/, /Аудіювання.*нових: 0 з 1/, /Письмо.*нових: 2 з 1/, /Говоріння.*нових: 0 з 1/]);
  await expect(page.getByTestId("yki-now")).toContainText("Аудіювання · почни звідси");
  for (const id of ["br-housing", "yt-s-tallinna"]) await saveSet(page, id, "2026-12-24");
  await page.reload();
  await page.getByTestId("nav-yki").click();
  await expect(page.getByTestId("yki-week-met")).toHaveText("Нове на цей тиждень зроблено. Далі — те, що повертається, або ще одна вправа, якщо хочеться.");
  await expect(page.getByTestId("yki-now")).toContainText("ще одна, якщо хочеться");
  expect(await serious(page)).toEqual([]);

  // A new week starts from nothing and says nothing about the one before.
  await page.clock.setFixedTime(new Date("2026-12-28T10:00:00"));
  await page.reload();
  await page.getByTestId("nav-yki").click();
  await expect(page.getByRole("heading", { name: "Цей тиждень · 28.12–03.01" })).toBeVisible();
  await expect(parts.first()).toContainText("нових: 0 з 1");
  expect(await page.locator("main").innerText()).not.toMatch(/відста|пропустив|минулого тижня|серія|\d\s*%/i);

  // The last week before the exam: no count and nothing new, only what came back or was not seen for the longest time.
  await page.clock.setFixedTime(new Date("2027-02-08T10:00:00"));
  for (const id of ["yt-w-uusi-tyo", "lp-kiittaa", "kt-yksi", "br-housing", "yt-s-tallinna"]) await saveSet(page, id, "2027-02-01", 2);
  await page.reload();
  await expect(page.getByTestId("yki-week")).toHaveCount(0);
  await page.getByTestId("nav-yki").click();
  await expect(page.getByRole("heading", { name: "Останні дні: лише знайоме" })).toBeVisible();
  await expect(page.getByTestId("yki-writing")).toContainText("знайоме: Фрази для листа");
  await expect(page.getByTestId("yki-now")).toContainText("Говоріння · знайоме перед іспитом");                 // the parts take turns by the day
  await page.getByTestId("yki-writing").click();
  await expect(page.getByTestId("yki-now")).toContainText("Знайоме перед іспитомФрази для листа");
  await page.getByTestId("yki-part-go").click();
  await expect(page.getByTestId("yki-banner")).toContainText("Письмо.");
  await expect(page.getByRole("heading", { name: /Можлив(ий|і) лист/ })).toBeVisible();   // the finished set, with its letters to read again
});

test("«День іспиту» (yki-constructive-alignment, digital-task-literacy, YKI-FID-02): the official rules of the day with their date and what they do not say, first under the date when the exam is near; its announcements and words lead back here", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-24T10:00:00"));
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await page.getByTestId("yki-day-page").click();
  await expect(page.getByRole("heading", { name: "День іспиту", level: 1 })).toBeFocused();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Заздалегідь", "Візьми з собою", "Під час іспиту", "Після іспиту", "Зрозуміти оголошення цього дня"]);
  const sheet = page.locator("section.panel");
  await expect(sheet).toContainText("Водійські права, електронне посвідчення й фото документа не підходять");
  await expect(sheet).toContainText("Чого ми не знаємо.");
  await expect(sheet).toContainText("Перевірено 24.12.2026");
  await expect(sheet.getByRole("link", { name: /Ennen YKI-testiä/ })).toHaveAttribute("href", "https://www.oph.fi/fi/koulutus-ja-tutkinnot/ennen-yki-testia");
  expect(await serious(page)).toEqual([]);
  // The recordings open with the way back to this page; the phone's Back does the same.
  await page.getByTestId("yki-day-briefs").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Запис 1 з 3: оголошення");
  await expect(page.locator("section.panel")).toContainText("Навчання · День мовного тесту");
  await expect(page.getByTestId("yki-banner")).toContainText("День іспиту");
  await press(page, "Назад до сторінки");
  await expect(page.getByRole("heading", { name: "День іспиту", level: 1 })).toBeVisible();
  await page.getByTestId("yki-day-words").click();
  await expect(page.getByRole("heading", { name: "Слова дня іспиту", level: 1 })).toBeVisible();
  await expect(page.locator(".word-set").first()).toContainText("henkilöllisyystodistus");
  await page.goBack();
  await expect(page.getByRole("heading", { name: "День іспиту", level: 1 })).toBeVisible();
  await press(page, "До всіх частин");
  // Far from the exam the page stands among the rest; two weeks before it, right under the date.
  const top = async (id: string) => (await page.getByTestId(id).boundingBox())!.y;
  await page.getByTestId("yki-day").click();
  await page.getByRole("radio", { name: /13\.02\.2027/ }).check();
  await press(page, "Зберегти");
  expect(await top("yki-day-page")).toBeGreaterThan(await top("yki-speaking"));
  await page.clock.setFixedTime(new Date("2027-01-30T10:00:00"));
  await page.reload();
  await page.getByTestId("nav-yki").click();
  expect(await top("yki-day-page")).toBeLessThan(await top("yki-reading"));
  await expect(page.getByTestId("yki-day-page")).toHaveCount(1);
});

test("YKI-FID-10: rules read before the first exam day of 2027 are called old once that day has passed, on every page that shows them", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-01-16T10:00:00"));
  await open(page);
  await expect(page.getByTestId("yki-old-facts")).toHaveCount(0);
  await page.clock.setFixedTime(new Date("2027-01-17T10:00:00"));
  await page.reload();
  await page.getByTestId("nav-yki").click();
  await expect(page.getByTestId("yki-old-facts")).toHaveText("Правила могли змінитися. Останній раз їх перевіряли 23.12.2026. Звір із джерелами, перш ніж на них покладатися.");
  await page.getByTestId("yki-day-page").click();
  await expect(page.getByTestId("yki-old-facts")).toContainText("24.12.2026");
  await press(page, "До всіх частин");
  await page.getByTestId("yki-writing").click();
  await expect(page.getByTestId("yki-old-facts")).toBeVisible();
});

test("the overview starts with an exercise, not with a text about the preparation: one tap opens it, and every part names its next one (UIO-01, UX-05)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  const first = plan.items.find(i => i.skill === "reading")!.steps![0]!;
  await expect(page.getByTestId("yki-now")).toContainText(first.title_uk);
  await expect(page.getByTestId("yki-now")).toContainText(first.do_uk!);
  await expect(page.getByTestId("yki-go")).toBeInViewport({ ratio: 1 });
  await expect(page.getByTestId("yki-reading")).toBeInViewport({ ratio: 1 });              // the four parts begin on the same screen
  for (const s of ["reading", "listening", "writing", "speaking"]) await expect(page.getByTestId(`yki-${s}`)).toContainText("далі: ");
  await expect(page.getByTestId("yki-general")).not.toHaveAttribute("open", "");
  expect(await serious(page)).toEqual([]);
  await page.getByTestId("yki-go").click();
  await expect(page.getByTestId("yki-banner")).toContainText("Підготовка до YKI · Читання.");
  await expect(page.locator("main h1")).toBeFocused();
  // On a phone the steps of an exercise take one line; a screen reader still hears every name.
  const steps = page.locator(".threshold-route li");
  await expect(steps).toHaveText([/01Питання/, /02Розбір/, /03Твій текст/]);
  expect(new Set(await steps.evaluateAll(els => els.map(e => Math.round(e.getBoundingClientRect().top)))).size).toBe(1);
  await page.getByRole("button", { name: "Назад до частини" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Читання · Tekstin ymmärtäminen");
});
