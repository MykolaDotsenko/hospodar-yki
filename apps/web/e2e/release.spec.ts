import { openPictures } from "./helpers.ts";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, openList, openTile, openExam, openLearnPage } from "./fixtures";

/**
 * Release build (docs/29 stage 1, code queue 2; QL-01; owner decision 20.12.2026): no teacher-review gate. Learners get
 * every task except the few a language editor withheld for a named defect; nothing mentions a teacher review; the reviewer
 * workspace (keys to every task) is not reachable. Served by the second web server (port 4174).
 */
async function axe(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  return r.violations.filter(v => v.impact === "serious" || v.impact === "critical").map(v => `${v.id}: ${v.nodes.length}`);
}
const draftLabels = (page: Page) => page.locator("[data-trust-note]:not([data-trust-note='checked'])");
async function home(page: Page) {
  await page.goto("./");
  await expect(page.locator(".today")).toBeVisible();
}

test.describe("beta build (today's default)", () => {
  test("a proofread task carries no note, Home says an AI language editor proofread and corrected the content, and no teacher review is mentioned", async ({ page }) => {
    await home(page);
    await expect(page.locator(".qualification")).toContainText("вичитав і виправив мовний редактор-ШІ");
    await expect(page.locator("body")).not.toContainText("S2");
    const checked: [string, string, RegExp][] = [["nav-listening", "recordings", /Kun verkkokaupan tilaus meni pieleen/], ["nav-speaking", "dialogues", /Ensimmäinen kerta kielikahvilassa/],
      ["nav-reading", "texts", /Kirjaston kielikahvila/], ["nav-writing", "formal", /Kosteusvaurio epäilyttää/], ["nav-listening", "recordings", /Yhteinen piha, yhteinen päätös/]];
    for (const [nav, list, item] of checked) {
      await home(page);
      await openTile(page, nav); await openList(page, list);
      await page.getByRole("button", { name: item }).first().click();
      await expect(page.locator(".draft-note"), String(item)).toHaveCount(0);
      await expect(page.locator("body"), String(item)).not.toContainText("S2");
    }
    await home(page);
    await openTile(page, "nav-mission");
    await expect(page.locator(".draft-note")).toHaveCount(0);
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

  test("release build: Home says how many tasks it carries and who proofread them — an AI language editor; no teacher review is mentioned", async ({ page }) => {
    await home(page);
    await expect(page.getByTestId("release-notice")).toContainText(/Збірка випуску: завдань у ній зараз [1-9]\d*\./);
    await expect(page.locator(".qualification")).toContainText("вичитав і виправив мовний редактор-ШІ");
    await expect(page.locator(".qualification")).toContainText("Кілька завдань із невиправленою помилкою в цій збірці не показано.");
    // Since round 2026-12-21-media18 every exercise in this build is proofread, so Home no longer says some are marked.
    await expect(page.locator(".qualification")).not.toContainText("ще не вичитано");
    await expect(page.locator("footer")).toContainText("Збірка випуску.");
    await expect(page.locator("footer").getByRole("link", { name: /рецензента/ })).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText("S2");
    await expect(draftLabels(page)).toHaveCount(0);
    expect(await axe(page)).toEqual([]);
  });

  test("release build: every learning section and the YKI rehearsal open with tasks — no section is empty, no teacher review mentioned", async ({ page }) => {
    test.setTimeout(90_000);                                                 // twelve openings in a row: 27–31 s in Firefox in CI, each step keeps its own limit
    const tiles = ["nav-mission", "nav-workshop", "nav-practice", "nav-pictures", "nav-masterclass", "nav-reading", "nav-listening", "nav-writing", "nav-speaking"];
    const entries: [string, () => Promise<void>][] = [...tiles.map((id): [string, () => Promise<void>] => [id, () => openTile(page, id)]),
      ["learn", () => page.getByTestId("door-learn").click()], ["yki", () => page.getByTestId("nav-yki").click()], ["exam", () => openExam(page)]];
    for (const [name, open] of entries) {
      await home(page);
      await open();
      await expect(page.locator("main h1, main h2").first(), name).toBeVisible();
      await expect(page.getByRole("heading", { name: "Тут ще порожньо" }), name).toHaveCount(0);
      await expect(page.locator("body"), name).not.toContainText("S2");
    }
    expect(await axe(page)).toEqual([]);
  });

  test("release build: units proofread in the last round reach learners — a recording once held back, the new writing tasks", async ({ page }) => {
    await home(page);
    await openTile(page, "nav-listening"); await openList(page, "recordings");
    await expect(page.getByRole("button", { name: /Kun verkkokaupan tilaus meni pieleen/ }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Yhteinen piha, yhteinen päätös/ }).first()).toBeVisible();
    await home(page);
    await openTile(page, "nav-writing"); await openList(page, "formal");
    await expect(page.getByRole("button", { name: /Kosteusvaurio epäilyttää/ }).first()).toBeVisible();
    await page.goBack(); await openList(page, "message");
    await expect(page.getByRole("button", { name: /Ensimmäinen viesti uudelle ystävälle/ }).first()).toBeVisible();
    await expect(draftLabels(page)).toHaveCount(0);
  });

  test("release build: speaking keeps the echo player of licensed live voices — «Вимова за живим голосом» opens it in the media library, no draft label", async ({ page }) => {
    await home(page);
    await openTile(page, "nav-speaking");
    await page.getByTestId("nav-echo").click();
    await expect(page.locator('details[data-testid^="echo-"][open]').first()).toBeVisible();
    await expect(page.locator('details[data-testid^="echo-"] > summary').first()).toBeFocused();
    await expect(draftLabels(page)).toHaveCount(0);
    expect(await axe(page)).toEqual([]);
  });

  test("release build: the reviewer workspace is not reachable; the media library shows its proofread questions without a draft note", async ({ page }) => {
    await page.goto("./#review");
    await expect(page.locator(".today")).toBeVisible();
    await expect(page.locator("body")).not.toContainText("Робоче місце рецензента");
    await home(page);
    await openTile(page, "nav-media");
    await expect(page.getByRole("heading", { name: "Медіатека" })).toBeVisible();
    await page.getByRole("tab", { name: "Зовнішні джерела" }).click();
    await expect(page.locator("body")).toContainText("Питання до перегляду:");
    await expect(page.locator("body")).not.toContainText("ще не вичитано");
    // Publisher titles may name the subject «S2» (suomi toisena kielenä, e.g. the VIERKO S2 textbook); no teacher review is mentioned.
    await expect(page.locator("body")).not.toContainText(/S2-викладач|викладач\S* S2|рецензі/);
    await home(page);
    await openLearnPage(page);
    await page.locator("main button").filter({ hasText: "Я і моє життя" }).click();
    await expect(page.getByRole("heading", { name: "Я і моє життя" })).toBeVisible();
    await expect(draftLabels(page)).toHaveCount(0);
  });
});

test.describe("release build outdoor intake", () => {
  test.use({ baseURL: "http://127.0.0.1:4174/" });
  test("new licensed media mission reaches release; once proofread (round 2026-12-21-media18) it carries no not-yet-proofread note", async ({ page }) => {
    await home(page);
    await openPictures(page);
    await page.getByRole("button", { name: /Невимушена розмова: погода/ }).click();
    await expect(page.getByTestId("voice-source").locator("audio")).toHaveAttribute("src", /koirasuomea-3/);
    await expect(page.locator(".draft-note")).toHaveCount(0);
    await expect(page.locator("[data-trust-note]:not([data-trust-note=\"checked\"])")).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText("S2");
  });
});
