import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";

/**
 * Release build (docs/29 stage 1, code queue 2; QL-01; owner decision 19.12.2026): learners get only checked content —
 * S2-published or carrying the owner-accepted language-editor check — never an unchecked draft. No draft label may
 * appear, a section with nothing checked says «Ще не перевірено», and the reviewer workspace (keys to every task) must
 * not be reachable. Served by the second web server (port 4174).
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

  test("release build: a session plan offers only checked tasks — none carries a draft label", async ({ page }) => {
    await home(page);
    await page.getByRole("group", { name: "Або склади план заняття:" }).getByRole("button", { name: "30 хв" }).click();
    await expect(page.getByRole("heading", { name: /План заняття · ≈ \d+ хв із 30/ })).toBeVisible();
    await expect(page.getByTestId("plan-block").first()).toBeVisible();
    await expect(draftLabels(page)).toHaveCount(0);
  });

  test("release build: Home says how many checked tasks it carries and who checked them — an AI language editor, not an S2 teacher", async ({ page }) => {
    await home(page);
    await expect(page.getByTestId("release-notice")).toContainText(/Збірка випуску: тут лише перевірені завдання \(зараз [1-9]\d*\), чернеток немає\./);
    await expect(page.locator(".qualification")).toContainText("перевірив мовний редактор-ШІ; викладач фінської як другої мови (S2) їх ще не перевіряв");
    await expect(page.locator(".qualification")).toContainText("Завдання, які цю перевірку не пройшли, у цій збірці не показано.");
    await expect(page.locator("footer")).toContainText("Збірка випуску: лише перевірені завдання, без чернеток.");
    await expect(page.locator("footer").getByRole("link", { name: /рецензента/ })).toHaveCount(0);
    await expect(draftLabels(page)).toHaveCount(0);
    expect(await axe(page)).toEqual([]);
  });

  test("release build: every learning section opens its checked tasks without a draft label; the YKI rehearsal stays «Ще не перевірено» while its tasks are unchecked", async ({ page }) => {
    const entries = [/Почати місію/, /Майстерня слабких місць/, /Практика без підказки/, /Фото-місії/, /Майстер-класи/, /^Читання/, /^Аудіювання/, /^Письмо/, /^Говоріння/];
    for (const name of entries) {
      await home(page);
      await page.locator("main button").filter({ hasText: name }).first().click();
      await expect(page.locator("main h1, main h2").first(), String(name)).toBeVisible();
      await expect(page.getByRole("heading", { name: "Ще не перевірено" }), String(name)).toHaveCount(0);
      await expect(draftLabels(page), String(name)).toHaveCount(0);
    }
    expect(await axe(page)).toEqual([]);
    await home(page);
    await page.locator("main button").filter({ hasText: /Почати репетицію/ }).first().click();
    await expect(page.getByRole("heading", { name: "Ще не перевірено" })).toBeVisible();
    await expect(draftLabels(page)).toHaveCount(0);
  });

  test("release build: a unit the editor rounds left unchecked is not offered — a recording with a doubtful sentence; a writing task written after round 1 is offered once a separate editor checked it", async ({ page }) => {
    await home(page);
    await page.getByTestId("nav-listening").click();
    await expect(page.getByRole("button", { name: /Kun verkkokaupan tilaus meni pieleen/ }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Yhteinen piha, yhteinen päätös/ })).toHaveCount(0);
    await home(page);
    await page.getByTestId("nav-writing").click();
    await expect(page.getByRole("button", { name: /Kosteusvaurio epäilyttää/ }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Ensimmäinen viesti uudelle ystävälle/ }).first()).toBeVisible();   // round 2026-12-19-media
    await expect(draftLabels(page)).toHaveCount(0);
  });

  test("release build: speaking keeps the echo player of licensed live voices — «Вимова» opens it in the media library, no draft label", async ({ page }) => {
    await home(page);
    await page.getByTestId("nav-speaking").click();
    await page.getByRole("list", { name: "Вимова" }).getByRole("button", { name: /Повторювати за живим голосом — фраза за фразою/ }).click();
    await expect(page.locator('details[data-testid^="echo-"][open]').first()).toBeVisible();
    await expect(page.locator('details[data-testid^="echo-"] > summary').first()).toBeFocused();
    await expect(draftLabels(page)).toHaveCount(0);
    expect(await axe(page)).toEqual([]);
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
