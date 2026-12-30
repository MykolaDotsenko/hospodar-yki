import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, openList, goOn, openTile } from "./fixtures";

/** Dialogues where the learner decides (negotiation-repair-dialogues): own words → which way → the partner reacts to it. */
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const next = (page: Page) => page.getByRole("button", { name: "Далі", exact: true }).click();
const skip = (page: Page) => page.getByRole("button", { name: "Пропустити й подивитися сценарій" }).click();
const open = async (page: Page) => {
  await page.goto("./");
  await openTile(page, "nav-speaking"); await openList(page, "decide");
  await page.getByRole("list", { name: "Діалоги, де вирішуєш ти" }).getByRole("button", { name: /Juna on peruttu/ }).click();
};
const toDecision = async (page: Page) => {
  await skip(page); await next(page); await next(page);
  await skip(page); await next(page); await next(page);
};
const BUS = "Selvä. Bussi lähtee aseman edestä", TRAIN = "Selvä. Vaihdan lippusi siihen junaan.";

test("dialogue decision: the learner answers an open goal in their own words, says which way, and the partner reacts to that; after the end the same conversation can go the other way", async ({ page }) => {
  await open(page);
  await toDecision(page);
  await expect(page.getByTestId("dialogue-goal")).toContainText("Виріши: автобус за чверть години чи поїзд за дві години.");
  await expect(page.getByTestId("dialogue-decision")).toHaveCount(0);                         // own words first
  await page.getByLabel(/Твоя репліка фінською/).fill("Minä odotan junaa.");
  await page.getByRole("button", { name: "Сказати" }).click();
  const decision = page.getByTestId("dialogue-decision");
  await expect(decision.getByRole("button")).toHaveText(["Їхати автобусом", "Чекати на поїзд"]);
  await expect(page.getByText("Odotan mieluummin seuraavaa junaa.")).toHaveCount(0);           // no script line of either way yet
  await expect(page.getByText("Lähden mieluummin bussilla.")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Далі", exact: true })).toHaveCount(0);
  expect(await serious(page)).toEqual([]);

  await page.getByRole("button", { name: "Зберегти та вийти" }).click();                       // the pending decision survives a reload
  await expect(page.getByRole("heading", { name: "Що сьогодні робимо?" })).toBeVisible();
  await page.reload();
  await openTile(page, "nav-speaking"); await goOn(page);
  await expect(page.getByText("Minä odotan junaa.")).toBeVisible();
  await decision.getByRole("button", { name: "Чекати на поїзд" }).click();
  await expect(page.getByText("Odotan mieluummin seuraavaa junaa.")).toBeVisible();
  await expect(page.locator(".dialogue .line:last-child")).toBeFocused();                      // R10-02: not thrown to <body>
  await next(page);
  await expect(page.getByText(TRAIN)).toBeVisible();
  await expect(page.getByText(BUS)).toHaveCount(0);
  await next(page); await skip(page); await next(page); await next(page);
  for (const q of [/Miksi juna on peruttu/, /Paljonko lipun vaihtaminen maksaa/]) {
    await page.getByLabel(q).fill("Vastaus.");
    await page.getByRole("button", { name: "Відповісти" }).click();
    await page.getByRole("button", { name: "Те саме за змістом" }).click();
  }
  await page.getByLabel(/Твої репліки фінською/).fill("Hei, lentoni on myöhässä.");
  await next(page);
  await page.getByLabel(/Що ти скажеш тепер/).fill("Tulen sitten taksilla.");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Збережено на цьому пристрої без оцінки/)).toBeVisible();
  await expect(page.getByText(/правильн|неправильн/i)).toHaveCount(0);                          // neither way is the right one

  await page.getByRole("button", { name: "Та сама розмова — інше рішення" }).click();
  await expect(page.getByRole("heading", { name: "Розмова" })).toBeFocused();
  await expect(page.getByText("Minä odotan junaa.")).toHaveCount(0);                           // a new attempt from the first line
  await toDecision(page);
  await skip(page);
  await decision.getByRole("button", { name: "Їхати автобусом" }).click();
  await next(page);
  await expect(page.getByText(BUS)).toBeVisible();
  await expect(page.getByText(TRAIN)).toHaveCount(0);
});

test("dialogue decision by ear: the recording the learner hears after the decision belongs to the way they chose", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-speaking"); await openList(page, "decide");
  await page.getByRole("button", { name: "На слух" }).click();
  await page.getByRole("button", { name: /Juna on peruttu/ }).click();
  await toDecision(page);
  await skip(page);
  await page.getByTestId("dialogue-decision").getByRole("button", { name: "Чекати на поїзд" }).click();
  await next(page);
  await expect(page.getByTestId("partner-by-ear").locator("audio")).toHaveAttribute("src", /ctx-dialog-14-other-t05/);
  await expect(page.getByText(TRAIN)).toHaveCount(0);
});
