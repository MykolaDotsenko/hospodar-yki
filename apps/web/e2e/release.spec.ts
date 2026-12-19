import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";

/**
 * Release build (docs/29 stage 1, code queue 2; QL-01): learners get only S2-published content. Nothing is published yet,
 * so every learning section must say «Ще не перевірено» instead of falling back to drafts, no draft label may appear,
 * and the reviewer workspace (keys to every task) must not be reachable. Served by the second web server (port 4174).
 */
async function axe(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  return r.violations.filter(v => v.impact === "serious" || v.impact === "critical").map(v => `${v.id}: ${v.nodes.length}`);
}
const draftLabels = (page: Page) => page.locator("[data-trust-note]:not([data-trust-note='release'])");
async function home(page: Page) {
  await page.goto("./");
  await expect(page.locator(".today")).toBeVisible();
}

test.describe("beta build (today's default)", () => {
  test("an editor-checked task carries no draft label, a task left unchecked keeps it, and Home says who checked", async ({ page }) => {
    await home(page);
    // One honest sentence on Home: an AI language editor checked the exercises; an S2 teacher has not (owner decision 19.12.2026).
    await expect(page.locator(".qualification")).toContainText("перевірив мовний редактор-ШІ; викладач фінської як другої мови (S2) їх ще не перевіряв");
    await expect(page.locator(".qualification")).toContainText("Завдання, які цю перевірку не пройшли, позначено як чернетки.");
    const checked: [string, RegExp][] = [["nav-listening", /Kun verkkokaupan tilaus meni pieleen/], ["nav-speaking", /Ensimmäinen kerta kielikahvilassa/],
      ["nav-reading", /Kirjaston kielikahvila/], ["nav-writing", /Kosteusvaurio epäilyttää/]];
    for (const [nav, item] of checked) {
      await home(page);
      await page.getByTestId(nav).click();
      await page.getByRole("button", { name: item }).first().click();
      await expect(page.locator(".draft-note"), nav).toHaveCount(0);
    }
    await home(page);
    await page.getByRole("button", { name: /Почати місію/ }).click();
    await expect(page.locator(".draft-note")).toHaveCount(0);
    // b1long-05: a doubtful sentence is spoken in its recording, so it stays a labelled draft until it is re-recorded.
    await home(page);
    await page.getByTestId("nav-listening").click();
    await page.getByRole("button", { name: /Yhteinen piha, yhteinen päätös/ }).first().click();
    await expect(draftLabels(page).first()).toContainText("Чернетка: ще не перевірено S2-викладачем.");
  });
});

test.describe("release build", () => {
  test.use({ baseURL: "http://127.0.0.1:4174/" });

  test("release build publishes no source maps (docs/RELEASE.md)", async ({ page, request }) => {
    await home(page);
    const scripts = await page.locator("script[src]").evaluateAll(xs => xs.map(x => (x as HTMLScriptElement).src));
    expect(scripts.length).toBeGreaterThan(0);
    for (const src of scripts) {
      const js = await request.get(src);
      expect(await js.text()).not.toContain("sourceMappingURL");
      const map = await request.get(`${src}.map`);                      // the preview server may answer a missing file with the app shell
      expect(map.ok() && (await map.text()).trimStart().startsWith('{"version":3'), `${src}.map`).toBe(false);
    }
  });

  test("release build: a session plan offers no draft — with nothing published it says so instead of planning", async ({ page }) => {
    await home(page);
    await page.getByRole("group", { name: "Або склади план заняття:" }).getByRole("button", { name: "30 хв" }).click();
    await expect(page.getByRole("heading", { name: /План заняття · ≈ 0 хв із 30/ })).toBeVisible();
    await expect(page.getByTestId("plan-block")).toHaveCount(0);
    await expect(page.locator(".session-plan")).toContainText("Поки немає завдань для плану на цьому пристрої.");
    await expect(draftLabels(page)).toHaveCount(0);
  });

  test("release build: Home says how many S2-published tasks it carries (0) and labels nothing as a draft", async ({ page }) => {
    await home(page);
    await expect(page.getByTestId("release-notice")).toContainText("перевірені викладачем S2 (зараз 0)");
    await expect(page.locator("footer")).toContainText("Збірка випуску: лише завдання, перевірені викладачем S2.");
    await expect(page.locator("footer").getByRole("link", { name: /рецензента/ })).toHaveCount(0);
    await expect(draftLabels(page)).toHaveCount(0);
    expect(await axe(page)).toEqual([]);
  });

  test("release build: every learning section and the YKI rehearsal show «Ще не перевірено» instead of drafts", async ({ page }) => {
    const entries = [/Почати місію/, /Почати репетицію/, /Почати діагностику/, /Майстерня слабких місць/, /Практика без підказки/, /Фото-місії/,
      /^Читання/, /^Аудіювання/, /^Письмо/, /^Говоріння/];
    for (const name of entries) {
      await home(page);
      await page.locator("main button").filter({ hasText: name }).first().click();
      await expect(page.getByRole("heading", { name: "Ще не перевірено" }), String(name)).toBeVisible();
      await expect(page.locator(".prompt[lang=fi], textarea, input[type=text]")).toHaveCount(0);           // no task is offered
      await expect(draftLabels(page)).toHaveCount(0);
    }
    expect(await axe(page)).toEqual([]);
  });

  test("release build: speaking and listening point to what is already usable — licensed live voices, no draft; speaking opens the echo player", async ({ page }) => {
    await home(page);
    await page.locator("main button").filter({ hasText: /^Говоріння/ }).first().click();
    await expect(page.getByRole("heading", { name: "Ще не перевірено" })).toBeVisible();
    await page.getByRole("list", { name: "Поки що можна" }).getByRole("button", { name: /Вимова: повторювати за живим голосом/ }).click();
    await expect(page.locator('details[data-testid^="echo-"][open]').first()).toBeVisible();
    await expect(page.locator('details[data-testid^="echo-"] > summary').first()).toBeFocused();
    await expect(draftLabels(page)).toHaveCount(0);
    expect(await axe(page)).toEqual([]);
    await page.getByRole("button", { name: "Назад до говоріння" }).click();
    await expect(page.getByRole("heading", { name: "Ще не перевірено" })).toBeVisible();
    await home(page);
    await page.locator("main button").filter({ hasText: /^Аудіювання/ }).first().click();
    await page.getByRole("list", { name: "Поки що можна" }).getByRole("button", { name: /Живі голоси в медіатеці/ }).click();
    await expect(page.getByRole("heading", { name: "Медіатека" })).toBeVisible();
    await expect(page.getByTestId("open-recordings")).toBeVisible();
    for (const name of [/^Читання/, /^Письмо/, /Почати місію/]) {                      // nothing of the kind there: no pointer
      await home(page);
      await page.locator("main button").filter({ hasText: name }).first().click();
      await expect(page.getByRole("heading", { name: "Ще не перевірено" })).toBeVisible();
      await expect(page.getByTestId("meanwhile")).toHaveCount(0);
    }
  });

  test("release build: the reviewer workspace is not reachable and the media library hides draft questions", async ({ page }) => {
    await page.goto("./#review");
    await expect(page.locator(".today")).toBeVisible();
    await expect(page.locator("body")).not.toContainText("Робоче місце рецензента");
    await home(page);
    await page.locator("main button").filter({ hasText: "Медіатека" }).click();
    await expect(page.getByRole("heading", { name: "Медіатека" })).toBeVisible();
    await expect(page.locator("body")).not.toContainText("Питання до перегляду");
    await expect(draftLabels(page)).toHaveCount(0);
    await home(page);
    await page.locator("main button").filter({ hasText: "Я і моє життя" }).click();
    await expect(page.getByRole("heading", { name: "Я і моє життя" })).toBeVisible();
    await expect(draftLabels(page)).toHaveCount(0);
  });
});
