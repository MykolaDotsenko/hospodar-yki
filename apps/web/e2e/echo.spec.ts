import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "./fixtures";

/**
 * Echo player (method shadowing, docs/29 stage 5) on licensed human recordings in the media library: one phrase at a
 * time from the learner's button, as often as wanted, no time pressure; an own take only after consent, only in the
 * tab, gone with the phrase. Phrase boundaries are automatic and the player says so. Nothing is stored or scored.
 */
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    class FakeRecorder {
      state = "inactive"; mimeType = "audio/webm"; ondataavailable: ((e: { data: Blob }) => void) | null = null; onstop: (() => void) | null = null;
      start() { this.state = "recording"; }
      stop() { this.state = "inactive"; this.ondataavailable?.({ data: new Blob([new Uint8Array(800).fill(7)], { type: "audio/webm" }) }); setTimeout(() => this.onstop?.(), 0); }
    }
    Object.defineProperty(window, "MediaRecorder", { value: FakeRecorder, configurable: true });
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) } });
  });
});

async function openEcho(page: Page, id: string): Promise<Locator> {
  await page.goto("./");
  await page.getByTestId("nav-media").click();
  const box = page.getByTestId(`echo-${id}`);
  await box.locator("summary").click();
  // No real playback in CI and an engine may not decode Ogg: record what the learner's buttons ask of the element.
  await box.locator("audio").first().evaluate(a => {
    let t = 0, paused = true;
    const w = window as unknown as { echo: { plays: number; to: (s: number) => void } };
    w.echo = { plays: 0, to: (s: number) => { t = s; a.dispatchEvent(new Event("timeupdate")); } };
    Object.defineProperty(a, "currentTime", { configurable: true, get: () => t, set: (v: number) => { t = v; } });
    Object.defineProperty(a, "paused", { configurable: true, get: () => paused });
    (a as HTMLAudioElement).play = () => { paused = false; w.echo.plays++; return Promise.resolve(); };
    (a as HTMLAudioElement).pause = () => { if (!paused) { paused = true; a.dispatchEvent(new Event("pause")); } };
  });
  return box;
}
const echo = (page: Page) => page.evaluate(() => (window as unknown as { echo: { plays: number } }).echo.plays);
const time = (box: Locator) => box.locator("audio").first().evaluate(a => (a as HTMLAudioElement).currentTime);
const to = (page: Page, s: number) => page.evaluate(sec => (window as unknown as { echo: { to: (s: number) => void } }).echo.to(sec), s);

test("echo player (shadowing): a phrase plays from its start and stops at its end, only from the learner's button; an own take is consented, tab-only and goes with the phrase", async ({ page }) => {
  const box = await openEcho(page, "numbers_1_24");
  const status = box.getByTestId("echo-status");
  await expect(status).toHaveText("Фраза 1 з 24");
  await expect(box.getByText("Межі фраз знайдено автоматично за паузами в записі; редактор їх ще не перевіряв — фраза може обірватися.")).toBeVisible();
  await expect(box.getByRole("button", { name: "Попередня" })).toBeDisabled();
  expect(await echo(page)).toBe(0);                                                             // nothing before the learner's button

  await box.getByRole("button", { name: "Наступна фраза" }).click();
  await expect(status).toHaveText("Фраза 2 з 24");
  await box.getByRole("button", { name: "Слухати фразу" }).click();
  expect(await echo(page)).toBe(1);
  expect(await time(box)).toBeCloseTo(1.47, 2);                                                 // the phrase's own start (assets/audio/echo/cues.json)
  await expect(status).toContainText("звучить");
  await to(page, 2.0);
  await expect(box.getByRole("button", { name: "Зупинити" })).toBeVisible();                   // still inside the phrase
  await to(page, 2.42);                                                                         // past its end: it stops by itself
  await expect(box.getByRole("button", { name: "Слухати ще раз" })).toBeVisible();
  await expect(status).toHaveText("Фраза 2 з 24");
  await box.getByRole("button", { name: "Слухати ще раз" }).click();                           // as often as wanted
  await box.getByRole("button", { name: "Зупинити" }).click();
  await expect(box.getByRole("button", { name: "Слухати ще раз" })).toBeVisible();
  expect(await echo(page)).toBe(2);

  const consent = box.getByLabel(/дозволяю записати мій голос лише в цій вкладці/);
  const take = box.getByRole("button", { name: "Записати себе" });
  await expect(take).toBeDisabled();                                                            // no microphone without consent
  await consent.check();
  await take.click();
  await expect(box.getByText("Іде запис…")).toBeVisible();
  await box.getByRole("button", { name: "Зупинити запис" }).click();
  await expect(box.getByLabel("Твій запис фрази 2")).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await box.getByRole("button", { name: "Наступна фраза" }).click();
  await expect(status).toHaveText("Фраза 3 з 24");
  await expect(box.getByLabel(/Твій запис фрази/)).toHaveCount(0);                             // the take went with its phrase
  await expect(consent).toBeChecked();                                                          // the choice stays
  await expect(box.getByRole("button", { name: "Слухати фразу" })).toBeVisible();             // a new phrase is not «heard» yet
});

test("echo player: a long phrase may be spoken along with the voice; a recording the browser cannot play says so", async ({ page }) => {
  const box = await openEcho(page, "metro_dialogue");
  const status = box.getByTestId("echo-status");
  await expect(status).toHaveText("Фраза 1 з 10");
  await box.getByRole("button", { name: "Наступна фраза" }).click();
  await box.getByRole("button", { name: "Наступна фраза" }).click();
  await expect(status).toContainText("Фраза 3 з 10 · довга: можна промовляти разом із голосом, пошепки");
  await box.locator("audio").first().evaluate(a => { (a as HTMLAudioElement).play = () => Promise.reject(new DOMException("unsupported", "NotSupportedError")); });
  await box.getByRole("button", { name: "Слухати фразу" }).click();
  await expect(box.getByRole("alert")).toHaveText("Цей браузер не відтворив запис. Спробуй інший браузер або послухай увесь запис вище.");
  await expect(box.getByRole("button", { name: "Слухати ще раз" })).toBeVisible();
});

test("echo player from the speaking area: «Діалоги» → «Вимова» opens the media library at the first echo player — card title in view, phrases open, focus on them; back returns to the dialogues", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await page.getByTestId("nav-speaking").click();
  await expect(page.getByRole("heading", { name: "Діалоги: твоя репліка" })).toBeVisible();
  const row = page.getByRole("list", { name: "Вимова" }).getByRole("button", { name: /Повторювати за живим голосом — фраза за фразою/ });
  await row.click();

  await expect(page.getByRole("heading", { level: 1, name: "Медіатека" })).toBeAttached();
  const box = page.locator('details[data-testid^="echo-"]').first();
  await expect(box).toHaveAttribute("open", "");
  await expect(box.locator("summary")).toBeFocused();
  await expect(box.getByTestId("echo-status")).toHaveText(/^Фраза 1 з \d+/);
  const id = (await box.getAttribute("data-testid"))!.replace(/^echo-/, "");
  await expect(page.getByTestId(`recording-${id}`).locator("h3")).toBeInViewport();                                          // the recording's title, not the middle of a card
  await expect(box.getByRole("button", { name: "Слухати фразу" })).toBeInViewport();
  expect(await box.locator("audio").first().evaluate(a => (a as HTMLAudioElement).paused)).toBe(true);   // opening plays nothing
  expect(await serious(page)).toEqual([]);

  await page.getByRole("button", { name: "Назад до діалогів" }).click();
  await expect(page.getByRole("heading", { name: "Діалоги: твоя репліка" })).toBeVisible();
  // From Home the library opens as before: at its top, nothing unfolded.
  await page.getByRole("button", { name: "На головну" }).click();
  await page.getByTestId("nav-media").click();
  await expect(page.locator('details[data-testid^="echo-"][open]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Назад до діалогів" })).toHaveCount(0);
});
