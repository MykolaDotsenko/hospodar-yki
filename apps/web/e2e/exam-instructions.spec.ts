import { expect, startRehearsal, test, type Page } from "./fixtures";

/**
 * The Finnish instructions before a rehearsal (EXAM-05, EXAM-PILLAR-04): made from the rules this attempt will really
 * run by, in Finnish only, with the clock not started; the Ukrainian meaning only in the results.
 */
const CYRILLIC = /[\u0400-\u04FF]/;
const openSetup = async (page: Page, ...leave: string[]) => {
  await page.goto("./");
  await page.getByRole("button", { name: /Симуляція YKI/ }).click();
  for (const s of leave) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
};
const instructions = (page: Page) => page.getByTestId("exam-instructions");

test("EXAM-05: the instructions are Finnish only and follow the chosen rules; the clock starts with «Aloita», not while reading; Back and «Takaisin» keep the choices", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-23T10:00:00") });
  await openSetup(page, "Письмо", "Говоріння");
  await page.getByTestId("exam-conditions").locator("summary").click();
  await page.getByLabel("30 хв", { exact: true }).check();
  await page.getByLabel("1 раз", { exact: true }).check();
  await page.getByLabel(/Можна повертатися до попередніх завдань/).uncheck();
  await page.getByRole("button", { name: /Ohjeet/ }).click();

  const screen = instructions(page);
  await expect(screen.getByRole("heading", { name: "Ohjeet", level: 1 })).toBeFocused();
  await expect(screen).toHaveAttribute("lang", "fi");
  await expect(screen).toHaveAttribute("translate", "no");
  expect(await screen.innerText()).not.toMatch(CYRILLIC);
  await expect(screen).toContainText("Tämä on epävirallinen harjoituskoe.");
  await expect(screen).toContainText("Kokeessa on kaksi osaa");
  await expect(screen).toContainText("Aikaa on 30 minuuttia.");
  await expect(screen).toContainText("Et voi palata edellisiin tehtäviin.");
  await expect(screen.locator('[data-part="listening"]')).toContainText("vain yhden kerran");
  await expect(screen.locator("[data-part]")).toHaveCount(2);                 // only the parts of this attempt
  await expect(page.getByText(/Tehtävä 1 \//)).toHaveCount(0);

  await screen.getByRole("button", { name: "Takaisin" }).click();
  await expect(page.getByTestId("exam-conditions-now")).toContainText("таймер 30 хв");
  await expect(page.getByLabel(/Письмо ·/)).not.toBeChecked();
  await page.getByRole("button", { name: /Ohjeet/ }).click();
  await expect(screen).toBeVisible();
  await page.goBack();                                                        // the phone's Back: the set-up, not Home
  await expect(page.getByTestId("exam-conditions-now")).toContainText("запис 1 раз");
  await page.getByRole("button", { name: /Ohjeet/ }).click();

  await page.clock.fastForward("05:00");                                      // five minutes of reading cost no exam time
  await screen.getByRole("button", { name: "Aloita", exact: true }).click();
  await expect(page.getByText(/Tehtävä 1 \//)).toBeVisible();
  await expect(page.locator(".exam-bar")).toContainText(/Harjoitusaika (30:00|29:5\d)/);
});

test("a reload on the instructions starts nothing: no rehearsal waits, the exam opens on its set-up", async ({ page }) => {
  await openSetup(page);
  await page.getByRole("button", { name: /Ohjeet/ }).click();
  await expect(instructions(page)).toBeVisible();
  await page.reload();                                                        // the app opens on Home
  await expect(page.locator(".today")).toBeVisible();
  await expect(page.getByText("Репетицію не завершено")).toHaveCount(0);
  await page.getByRole("button", { name: /Симуляція YKI/ }).click();
  await expect(page.getByRole("heading", { name: "Тренувальна репетиція" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Ohjeet/ })).toBeVisible();
});

test("EXAM-PILLAR-04: inside the attempt the instructions stay Finnish and closed; their Ukrainian meaning and the word set come only with the results", async ({ page }) => {
  await openSetup(page, "Читання", "Аудіювання", "Говоріння");
  await startRehearsal(page);
  const again = page.getByTestId("exam-instructions-again");
  await expect(again).not.toHaveAttribute("open");
  await again.locator("summary").click();
  await expect(again).toContainText("Lue tehtävänanto tarkasti ja vastaa sen kaikkiin kohtiin.");
  await expect(again).not.toContainText("Kuuntele");                          // the open part only
  expect(await again.innerText()).not.toMatch(CYRILLIC);
  await expect(page.getByTestId("exam-instructions-uk")).toHaveCount(0);

  await page.getByRole("textbox").fill("Hei! Kiitos viestistä.");
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  await page.getByRole("button", { name: "Lopeta koe" }).click();
  const meaning = page.getByTestId("exam-instructions-uk");
  await meaning.locator("summary").click();
  await expect(meaning).toContainText("Lue tehtävänanto tarkasti ja vastaa sen kaikkiin kohtiin.");
  await expect(meaning).toContainText("дай відповідь на всі його пункти");
  for (const line of await meaning.getByRole("listitem").all()) {
    expect(await line.locator('[lang="fi"]').innerText()).not.toMatch(CYRILLIC);
    await expect(line).toContainText(CYRILLIC);
  }

  await meaning.getByRole("button", { name: "Відкрити набір слів" }).click();
  await expect(page.getByRole("heading", { name: "Слова завдань та інструкцій", level: 1 })).toBeVisible();
  await expect(page.locator(".word-set").first().getByRole("listitem")).not.toHaveCount(0);
  await page.getByRole("checkbox", { name: /perustella/ }).check();
  await page.getByRole("button", { name: "Додати: 1" }).click();
  await expect(page.getByText("Додано: 1 слово.")).toBeVisible();
  await page.getByRole("button", { name: "Інші теми" }).click();
  await expect(page.getByRole("button", { name: /Слова завдань та інструкцій/ })).toContainText("у словнику: 1");
});
