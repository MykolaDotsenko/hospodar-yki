import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, openSettings } from "./fixtures";
import { openLearn } from "./helpers.ts";

const bg = (page: Page, sel: string) => page.locator(sel).first().evaluate(e => getComputedStyle(e).backgroundColor);
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);

test("DESIGN-16 calm mode: fewer fills, no decoration, same content and answer policy; persists", async ({ page }) => {
  await page.goto("./");
  await openLearn(page);
  const standardPrompt = await bg(page, ".prompt");
  const text = await page.locator("main").innerText();
  await page.getByRole("button", { name: "Спокійний режим" }).click();
  await expect(page.getByRole("button", { name: "Спокійний режим" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "calm");
  expect(await bg(page, ".prompt")).toBe("rgb(255, 255, 255)");
  expect(standardPrompt).not.toBe("rgb(255, 255, 255)");
  expect(await page.locator("main").innerText()).toBe(text);                 // presentation only
  expect(await serious(page)).toEqual([]);
  await page.getByLabel("Впиши пропущену форму фінською").fill("kirjasto");
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.locator(".learning-cue")).toHaveCount(0);                 // COLOR-18: same key policy
  await expect(page.getByRole("heading", { name: "Спробуй виправити сам(а)" })).toBeVisible();   // the repair step renders before a new answer
  await page.getByLabel("Впиши пропущену форму фінською").fill("kirjastoon");
  await page.getByRole("button", { name: "Перевірити ще раз" }).click();
  const cue = page.locator(".learning-cue");
  await expect(cue).toHaveText("kirjastoon");
  expect(await cue.evaluate(e => getComputedStyle(e).textDecorationLine)).toContain("underline"); // not colour-only
  expect(await serious(page)).toEqual([]);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "calm");
  await page.goto("./");
  expect(await page.locator(".mode-entry").first().evaluate(e => getComputedStyle(e, "::after").display)).toBe("none");
});

test("DESIGN-16 calm mode stays reachable on a phone: at 320 and 390 px the header keeps the switch (≥ 44 px, inside the page, beside the brand, never over it) while only the mode label steps back; it switches and persists", async ({ page }) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 720 });
    await page.goto("./");
    const toggle = page.locator("header").getByRole("button", { name: "Спокійний режим" });
    await expect(toggle).toBeVisible();                                         // it used to vanish below 561 px with the mode label
    await expect(page.locator("header .pill:not(.toggle)")).toBeHidden();       // on a phone the section menu names the section
    const box = (await toggle.boundingBox())!;
    const brand = (await page.locator("header .brand").boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);                              // WCAG 2.5.8 / DESIGN-14 main target
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(box.x >= brand.x + brand.width || box.y >= brand.y + brand.height).toBe(true);   // beside the brand (under it when the text is enlarged), never over it
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  }
  const toggle = page.locator("header").getByRole("button", { name: "Спокійний режим" });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "calm");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "calm");
  await page.locator("header").getByRole("button", { name: "Спокійний режим" }).click();   // and can be switched off on the phone too
  await expect(page.locator("html")).not.toHaveAttribute("data-appearance", "calm");
});

test("COLOR-07/COLOR-18 high contrast changes the presentation only: every text at 7:1 or more in light and dark, the same words, answers and key policy; it follows the device until the learner chooses, and persists", async ({ page, browserName }) => {
  const strong = async () => (await new AxeBuilder({ page }).withRules(["color-contrast-enhanced"]).options({ rules: { "color-contrast-enhanced": { enabled: true } } }).analyze())
    .violations.flatMap(v => v.nodes.map(n => `${n.target.join(" ")} ${n.any[0]?.message ?? ""}`));
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("./");
  await expect(page.locator("html")).not.toHaveAttribute("data-contrast", "high");
  await openSettings(page);
  await page.getByLabel("Контраст").selectOption("high");
  await expect(page.locator("html")).toHaveAttribute("data-contrast", "high");
  await expect(page.locator(".today")).toBeVisible();
  expect(await strong()).toEqual([]);
  await openLearn(page);
  await expect(page.getByLabel("Впиши пропущену форму фінською")).toBeVisible();   // the task itself, not «Перевіряю незавершену місію…»
  const text = await page.locator("main").innerText();
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    expect(await strong(), colorScheme).toEqual([]);
    expect(await serious(page), colorScheme).toEqual([]);
  }
  await page.getByLabel("Контраст").selectOption("normal");
  expect(await page.locator("main").innerText()).toBe(text);                 // the same content either way
  await page.getByLabel("Контраст").selectOption("high");
  await page.getByLabel("Впиши пропущену форму фінською").fill("kirjasto");
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(page.locator(".learning-cue")).toHaveCount(0);                 // the same key policy
  await expect(page.getByRole("heading", { name: "Спробуй виправити сам(а)" })).toBeVisible();
  await page.getByLabel("Впиши пропущену форму фінською").fill("kirjastoon");
  await page.getByRole("button", { name: "Перевірити ще раз" }).click();
  await expect(page.locator(".learning-cue")).toHaveText("kirjastoon");
  expect(await strong()).toEqual([]);
  await page.emulateMedia({ colorScheme: "light" });
  expect(await strong()).toEqual([]);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-contrast", "high");

  // Playwright's Firefox does not pass an emulated contrast on to an open page (PR #252, Firefox 1/4); an ordinary Firefox 153
  // does, checked by hand 25.12.2026. There the device's setting is played by a stand-in the test switches itself.
  const standIn = browserName === "firefox";
  if (standIn) await page.addInitScript(() => {
    const own = window.matchMedia.bind(window), device = Object.assign(new EventTarget(), { matches: false });
    window.matchMedia = q => q === "(prefers-contrast: more)" ? device as unknown as MediaQueryList : own(q);
    (window as unknown as { deviceContrast: () => void }).deviceContrast = () => { device.matches = true; device.dispatchEvent(new Event("change")); };
  });
  await page.goto("./");
  await openSettings(page);
  await page.getByLabel("Контраст").selectOption("system");                    // «Як у системі»: the device decides, also while the app is open
  await expect(page.locator("html")).not.toHaveAttribute("data-contrast", "high");
  if (standIn) await page.evaluate(() => (window as unknown as { deviceContrast: () => void }).deviceContrast());
  else await page.emulateMedia({ contrast: "more" });
  await expect(page.locator("html")).toHaveAttribute("data-contrast", "high");
  await page.getByLabel("Контраст").selectOption("normal");                    // the learner's own choice wins
  await expect(page.locator("html")).not.toHaveAttribute("data-contrast", "high");
});
