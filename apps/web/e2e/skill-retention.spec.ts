import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";
import { DIAGNOSTIC_LISTENING_KEYS, throughDiagnosticListening } from "./helpers";

const T0 = new Date("2026-11-03T09:00:00+02:00");
const DAY7 = new Date("2026-11-10T09:00:00+02:00");
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);

/** A paraphrase card leaves reading (scored choice) and writing (retell, transfer) evidence = both skills start counting. */
async function paraphraseCard(page: Page) {
  await page.getByTestId("nav-practice").click();
  await page.getByRole("button", { name: /Те саме іншими словами/ }).click();
  await page.getByRole("button", { name: /^Картка 1 / }).click();
  await page.getByLabel("Liike palvelee asiakkaita eri aikoihin ensi viikosta lähtien.").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByRole("textbox").fill("Kauppa on auki eri aikaan.");
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByRole("textbox").fill("Kirjasto on auki myöhempään.");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Картку збережено/)).toBeVisible();
}
async function openChecks(page: Page) {
  await page.goto("./");
  await page.getByRole("button", { name: "Пройти" }).click();
  await expect(page.getByRole("heading", { name: "Відкладені перевірки за навичками" })).toBeVisible();
}

test("GL-03 reading: day-7 check on a withheld text; first answers frozen; keys only after a durable save; not repeatable; alone on the screen; a wrong answer names the key as «ключ»", async ({ page }) => {
  await page.clock.install({ time: T0 });
  await page.goto("./");
  await paraphraseCard(page);
  await page.goto("./");
  await expect(page.getByText(/Сьогодні є відкладена перевірка/)).toHaveCount(0);       // nothing before day 7

  await page.clock.setFixedTime(DAY7);
  await openChecks(page);
  expect(await serious(page)).toEqual([]);
  // Untried skills (listening, speaking here) share one line, not one identical line each.
  await expect(page.getByTestId("skill-checks-untried")).toContainText("Аудіювання, говоріння");
  await expect(page.getByText(/Почнеться через 7 днів|почнеться через 7 днів/)).toHaveCount(1);
  // Nothing is due in grammar: its empty note sits below the due skill checks, not above them.
  const order = await page.evaluate(() => { const hs = [...document.querySelectorAll("main h2")].map(h => h.textContent); return [hs.indexOf("Відкладені перевірки за навичками"), hs.indexOf("Граматика в новій ситуації")]; });
  expect(order[0]).toBeGreaterThanOrEqual(0);
  expect(order[0]).toBeLessThan(order[1]!);
  // One main action (UIO-01): the first open check is the filled button; the next one is secondary.
  const checks = page.locator(".skill-lines").getByRole("button", { name: "Пройти перевірку дня 7" });
  await expect(checks).toHaveCount(2);
  await expect(checks.nth(0)).toHaveAttribute("data-main", "true");
  await expect(checks.nth(1)).toHaveClass(/secondary/);
  await page.getByRole("button", { name: "Пройти перевірку дня 7" }).first().click();
  await expect(page.getByText("Korjaustyö ja kulku porraskäytävässä")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Граматика в новій ситуації" })).toHaveCount(0);   // one task on the screen
  await expect(page.getByText(/Правильно з першої спроби|Ще не так/)).toHaveCount(0);
  await page.getByLabel("Pääovesta").check();                                             // wrong on purpose
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByText("Питання 2 з 4")).toBeVisible();
  await expect(page.getByLabel("Pääovesta")).toHaveCount(0);                              // frozen: no way back
  await page.getByLabel("Väärin").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByLabel(/Mihin mennessä/).fill("Perjantaina.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByText(/Правильно з першої спроби|Ще не так/)).toHaveCount(0);
  await page.getByLabel("Oikein").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByText("Перевірку збережено на цьому пристрої.")).toBeVisible();
  await expect(page.getByText("Ще не так").first()).toBeVisible();
  await expect(page.getByText("Sisäpihan ovesta")).toBeVisible();
  await expect(page.locator(".skill-lines li").first()).toContainText(/Твоя відповідь: Pääovesta\s*Ще не так · ключ: Sisäpihan ovesta/);  // the key is named as the key
  await page.getByRole("button", { name: "Готово" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Пройти" }).click();
  await expect(page.locator(".skill-lines li", { hasText: "Читання" })).toContainText("Виконано: день 7");
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByTestId("check-line-reading")).toContainText("День 7, нове завдання (10.11.2026): 2 з 3 перших відповідей правильні");
});

test("GL-03 writing: withheld prompt, own text saved ungraded; task points appear only afterwards as self-check", async ({ page }) => {
  await page.clock.install({ time: T0 });
  await page.goto("./");
  await paraphraseCard(page);
  await page.clock.setFixedTime(DAY7);
  await openChecks(page);
  await page.locator(".skill-lines li", { hasText: "Письмо" }).getByRole("button", { name: "Пройти перевірку дня 7" }).click();
  await expect(page.getByText(/Самоперевірка/)).toHaveCount(0);
  await page.getByLabel(/Твій текст фінською/).fill("Hei Mira! Voisitko kastella kukkani ensi viikolla? Kiitos!");
  await page.getByRole("button", { name: "Зберегти відповідь" }).click();
  await expect(page.getByText("Перевірку збережено на цьому пристрої.")).toBeVisible();
  await expect(page.getByText(/Самоперевірка — чи є у твоїй відповіді ці пункти/)).toBeVisible();
  await page.getByRole("button", { name: "Готово" }).click();
  await expect(page.locator(".skill-lines li", { hasText: "Письмо" })).toContainText("Виконано: день 7");
});

test("GL-03 listening: audio first, a lesson never met before; text support saves ungraded", async ({ page }) => {
  await page.clock.install({ time: T0 });
  await page.goto("./");
  await page.getByTestId("nav-listening").click();
  await page.getByRole("list", { name: "Аудіозаписи" }).getByRole("button", { name: /Kun verkkokaupan tilaus meni pieleen/ }).click();
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await page.locator("audio").evaluate(a => a.dispatchEvent(new Event("playing")));
  await page.getByRole("button", { name: "До питань" }).click();
  for (let i = 0; i < 4; i++) {
    await expect(page.getByText(`Питання ${i + 1} з 4`)).toBeVisible();
    await page.locator('input[name="lq"]').first().check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await page.getByRole("button", { name: /Послухати ще раз із текстом/ }).click();
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/Самостійні відповіді записано окремо/)).toBeVisible();

  await page.clock.setFixedTime(DAY7);
  await openChecks(page);
  await page.locator(".skill-lines li", { hasText: "Аудіювання" }).getByRole("button", { name: "Пройти перевірку дня 7" }).click();
  await expect(page.getByText("Kun verkkokaupan tilaus meni pieleen")).toHaveCount(0);              // a lesson never met, not the known one
  await expect(page.locator('input[name="skq"]').first()).toBeDisabled();                 // audio first
  await expect(page.locator(".transcript")).toHaveCount(0);
  await page.getByRole("button", { name: "Показати текст (тоді без оцінки)" }).click();
  await expect(page.locator(".transcript")).toBeVisible();
  for (let i = 0; i < 20 && await page.getByText(/Питання \d+ з \d+/).count(); i++) {
    await page.locator('input[name="skq"]').first().check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await expect(page.getByText("Перевірку збережено на цьому пристрої.")).toBeVisible();
  await expect(page.getByText("З показаним текстом — збережено без оцінки.")).toBeVisible();
  await expect(page.getByText(/Правильно з першої спроби|Ще не так/)).toHaveCount(0);
});

test("LE-01 after a delayed listening check showed its keys, the same recording opened in «Аудіювання» is a repeat: no new first answers, no new key", async ({ page }) => {
  await page.clock.install({ time: T0 });
  await page.goto("./");
  await page.getByTestId("nav-listening").click();
  await page.getByRole("list", { name: "Аудіозаписи" }).getByRole("button", { name: /Kun verkkokaupan tilaus meni pieleen/ }).click();
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await page.locator("audio").evaluate(a => a.dispatchEvent(new Event("playing")));
  await page.getByRole("button", { name: "До питань" }).click();
  for (let i = 0; i < 4; i++) {
    await expect(page.getByText(`Питання ${i + 1} з 4`)).toBeVisible();
    await page.locator('input[name="lq"]').first().check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/Самостійні відповіді записано окремо/)).toBeVisible();

  // Day 7: the check takes a recording never met before, answered without help — scored, then its keys are shown.
  await page.clock.setFixedTime(DAY7);
  await openChecks(page);
  await page.locator(".skill-lines li", { hasText: "Аудіювання" }).getByRole("button", { name: "Пройти перевірку дня 7" }).click();
  const title = (await page.locator('section[aria-labelledby="skc-title"] p[lang="fi"] strong').innerText()).trim();
  await page.locator("audio").evaluate(a => a.dispatchEvent(new Event("playing")));
  const n = Number((await page.getByText(/Питання 1 з \d+/).innerText()).match(/Питання 1 з (\d+)/)![1]);
  for (let i = 0; i < n; i++) {
    await expect(page.getByText(`Питання ${i + 1} з ${n}`)).toBeVisible();
    await page.locator('input[name="skq"]').first().check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await expect(page.getByText("Перевірку збережено на цьому пристрої.")).toBeVisible();
  await expect(page.getByText(/Правильно з першої спроби|Ще не так/).first()).toBeVisible();   // the keys are now known
  await page.getByRole("button", { name: "Готово" }).click();
  const line = async () => {
    await page.goto("./");
    await page.getByRole("button", { name: "Мій прогрес" }).click();
    return (await page.locator(".skill-lines li", { hasText: "Аудіювання" }).first().innerText()).match(/(\d+) з (\d+) перевірених відповідей правильні/)?.slice(1);
  };
  const before = await line();
  expect(before).toBeDefined();

  // The same recording in LEARN: said to be a repeat before the first answer; saved without points.
  await page.goto("./");
  await page.getByTestId("nav-listening").click();
  const row = page.getByRole("list", { name: "Аудіозаписи" }).getByRole("button", { name: title }).first();
  await expect(row).toContainText("уже прослухано");                    // the list knows it too, before it is opened
  await row.click();
  const skip = page.getByRole("button", { name: "Пропустити й слухати" });
  if (await skip.count()) await skip.click();
  await page.locator("audio").first().evaluate(a => a.dispatchEvent(new Event("playing")));
  await page.getByRole("button", { name: "До питань" }).click();
  await expect(page.getByTestId("ls-repeat")).toContainText("цього разу відповіді — повторення, без балу");
  for (let i = 0; i < n; i++) {
    await expect(page.getByText(`Питання ${i + 1} з ${n}`)).toBeVisible();
    await page.locator('input[name="lq"]').first().check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await expect(page.locator("ol.skill-lines > li strong", { hasText: /^Правильно$/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/Це повторення: відповіді збережено без балу/)).toBeVisible();
  expect(await line()).toEqual(before);                     // first-answer counts unchanged by the repeat
});

test("unseen-diagnostics: per-skill line in progress — the start and each new-task check are separate points, no %, no level", async ({ page }) => {
  await page.clock.install({ time: T0 });
  await page.goto("./");
  await page.getByRole("button", { name: "Стартова діагностика" }).click();
  await page.getByLabel("Tapaamispäivä").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByLabel("Täydellinen kielitaito").check();                                // wrong on purpose
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Зберегти й далі: аудіювання" }).click();
  const [k1, k2, , k4] = DIAGNOSTIC_LISTENING_KEYS;
  await throughDiagnosticListening(page, [k1, k2, "Hän oli sairas", k4]);                  // one wrong on purpose
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  const reading = page.getByTestId("check-line-reading");
  await expect(reading).toContainText("Початкова діагностика (03.11.2026): 1 з 2 перших відповідей правильні");
  await expect(reading).toContainText("День 7, нове завдання: ще попереду — відкриється 10.11.2026");   // a day to plan for
  await expect(reading).toContainText("День 30, нове завдання: ще попереду — відкриється 03.12.2026");
  // A skill with no answer yet: one sentence, not four «ще попереду» lines.
  await expect(page.getByTestId("check-line-writing")).toHaveText("Перевірки на нових завданнях — через 7, 14 і 30 днів після першої відповіді в цій навичці.");
  // PER-01: listening has its own start now — the diagnostic's recording, not a guess from the reading part.
  const listening = page.getByTestId("check-line-listening");
  await expect(listening).toContainText("Початкова діагностика (03.11.2026): 3 з 4 перших відповідей правильні");
  await expect(listening).toContainText("День 7, нове завдання: ще попереду — відкриється 10.11.2026");

  await page.clock.setFixedTime(DAY7);
  await openChecks(page);
  await page.getByRole("button", { name: "Пройти перевірку дня 7" }).first().click();
  await expect(page.getByText("Korjaustyö ja kulku porraskäytävässä")).toBeVisible();
  await page.getByLabel("Pääovesta").check();                                             // wrong on purpose
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByLabel("Väärin").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByLabel(/Mihin mennessä/).fill("Perjantaina.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByLabel("Oikein").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByText("Перевірку збережено на цьому пристрої.")).toBeVisible();
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(reading).toContainText("Початкова діагностика (03.11.2026): 1 з 2 перших відповідей правильні");   // the start point is untouched
  await expect(reading).toContainText("День 7, нове завдання (10.11.2026): 2 з 3 перших відповідей правильні");
  await expect(reading).toContainText("День 14, нове завдання: ще попереду — відкриється 17.11.2026");
  await expect(listening).toContainText("Початкова діагностика (03.11.2026): 3 з 4 перших відповідей правильні");
  await expect(listening).toContainText("День 7, нове завдання: відкрита зараз");                  // another recording waits
  await expect(page.getByText(/точки не складаються в лінію рівня/)).toBeVisible();
  const panel = await page.getByRole("tabpanel").innerText();
  expect(panel).not.toMatch(/\d\s*%/);
  expect(panel).not.toMatch(/\b(A1|A2|B1|B2)\b(?! і не прогноз)/);
  expect(await serious(page)).toEqual([]);
});

test("one main action on the checks screen (UIO-01): a due grammar check above keeps its save as the filled button; every skill check below is secondary", async ({ page }) => {
  await page.clock.install({ time: T0 });
  await page.goto("./");
  await page.getByRole("button", { name: /Навчання/ }).click();
  await page.getByLabel("Впиши пропущену форму фінською").fill("kirjasto");
  await page.getByRole("button", { name: "Перевірити" }).click();
  await page.getByLabel("Впиши пропущену форму фінською").fill("kirjastoon");
  await page.getByRole("button", { name: "Перевірити ще раз" }).click();
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await page.getByLabel(/Твоє власне речення/).fill("Menen kauppaan.");
  await page.getByRole("button", { name: "Зберегти місію" }).click();
  await expect(page.getByText(/Збережено на цьому пристрої/)).toBeVisible();
  await page.goto("./");
  await paraphraseCard(page);
  await page.clock.setFixedTime(DAY7);
  await openChecks(page);
  await expect(page.getByRole("button", { name: "Зберегти відповідь" })).toHaveClass(/^btn$/);   // the grammar check's own save
  const checks = page.locator(".skill-lines").getByRole("button", { name: "Пройти перевірку дня 7" });
  await expect(checks).toHaveCount(2);
  for (const b of await checks.all()) await expect(b).toHaveClass(/secondary/);
  await expect(page.locator(".skill-lines [data-main]")).toHaveCount(0);
});
