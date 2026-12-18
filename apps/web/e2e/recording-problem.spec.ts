import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";
import { openConditions } from "./helpers.ts";

/**
 * R7-10 / R11-13: a task recording that cannot play on this device is said so under the player, with the screen's honest
 * way on — never a silent dead player, a spent exam listen, or questions opened as if the recording had been heard.
 */
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => `${v.id}: ${v.nodes.map(n => n.target.join(" ")).join(", ")}`);

async function openListening(page: Page) {
  await expect(page.locator(".today")).toBeVisible();
  await page.getByTestId("nav-listening").click();
  await page.getByRole("list", { name: "Аудіозаписи" }).getByRole("button", { name: /Kun verkkokaupan tilaus meni pieleen/ }).click();
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await expect(page.getByRole("heading", { name: "Слухай" })).toBeVisible();
}

test.describe("offline", () => {
  test.skip(({ browserName }) => browserName !== "chromium", "offline + service-worker E2E is Chromium-only (as offline.spec.ts)");

  test("offline without the audio saved: the task says so, the text opens the questions as support; once the audio pack is saved the same recording plays offline with no notice", async ({ page, context }) => {
    await page.goto("./");
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await context.setOffline(true);
    await openListening(page);
    const notice = page.getByTestId("recording-problem");
    await expect(notice).toHaveAttribute("data-problem", "offline_missing");
    await expect(notice).toContainText("Немає мережі, а цей запис не збережений на пристрої.");
    await expect(notice).toContainText("«Офлайн-доступ» на головній");
    await expect(notice).toContainText("кнопка «Показати текст» нижче");
    expect(await serious(page)).toEqual([]);
    await page.getByRole("button", { name: "До питань" }).click();
    await expect(page.getByRole("alert")).toContainText("Запис тут зараз не грає");
    await page.getByRole("button", { name: "Показати текст (підтримка)" }).click();
    await expect(notice).not.toContainText("Показати текст");                 // the way on is taken: the hint goes
    await page.getByRole("button", { name: "До питань" }).click();
    await expect(page.getByRole("heading", { name: "Головне: про що це?" })).toBeVisible();
    await expect(page.getByText("З підтримкою відповіді зберігаються без оцінки")).toBeVisible();
    await context.setOffline(false);
    await expect(notice).toHaveCount(0);                                       // the network is back: nothing to explain

    await page.getByRole("button", { name: "Зберегти та вийти" }).click();          // back on Home, the draft kept
    await page.getByRole("button", { name: "Офлайн-доступ" }).click();
    await page.getByRole("list", { name: "Офлайн-пакети" }).getByRole("button", { name: "Зберегти для офлайну" }).first().click();
    await expect(page.getByText(/збережено для офлайну \(\d+ (?:файл|файли|файлів)/)).toBeVisible({ timeout: 30_000 });
    await page.getByRole("button", { name: "На головну" }).click();
    await context.setOffline(true);
    await expect(page.locator(".today")).toBeVisible();
    await page.getByTestId("nav-listening").click();                              // the saved draft resumes at once
    await expect(page.getByRole("heading", { name: "Головне: про що це?" })).toBeVisible();
    const played = await page.locator("audio").evaluate(async a => {
      const m = a as HTMLAudioElement;
      m.muted = true;
      await m.play();
      await new Promise(r => setTimeout(r, 300));
      return { error: m.error?.code ?? null, time: m.currentTime > 0 };
    });
    expect(played).toEqual({ error: null, time: true });                     // really plays from the device, offline
    await expect(notice).toHaveCount(0);
    await context.setOffline(false);
  });
});

test("a format this browser cannot play: the LEARN player names it; in the EXAM the counted listen stays unspent with its button off", async ({ page }) => {
  await page.addInitScript(() => { HTMLMediaElement.prototype.canPlayType = () => ""; });
  await page.goto("./");
  await openListening(page);
  const notice = page.getByTestId("recording-problem");
  await expect(notice).toHaveAttribute("data-problem", "unsupported");
  await expect(notice).toContainText("Браузер на цьому пристрої не відтворює записи формату OGG.");
  await expect(notice).toContainText("Слухати можна в іншому браузері");
  await expect(notice).toHaveAttribute("role", "status");

  await page.goto("./");
  await page.getByRole("button", { name: /Симуляція YKI/ }).click();
  for (const s of ["Читання", "Письмо", "Говоріння"]) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
  await openConditions(page);
  await page.getByLabel("1 раз").check();
  await page.getByRole("button", { name: /Aloita/ }).click();
  await expect(page.getByText(/Tehtävä 1 \//)).toBeVisible();
  const play = page.getByRole("button", { name: /Kuuntele äänite \(jäljellä 1\)/ });
  await expect(play).toBeDisabled();
  const exam = page.getByTestId("recording-problem");
  await expect(exam).toHaveAttribute("data-system-notice");                    // Ukrainian system notice, outside the Finnish task
  await expect(exam).toContainText("Прослуховування не витрачено.");
  expect(await serious(page)).toEqual([]);
  await page.reload();
  await page.getByRole("button", { name: /Симуляція YKI/ }).click();
  await expect(page.getByRole("button", { name: /Kuuntele äänite \(jäljellä 1\)/ })).toBeDisabled();   // still one left
});

test.describe("failed load", () => {
  // The service worker would fetch the file itself, out of reach of page.route.
  test.use({ serviceWorkers: "block" });

  test("a load that fails: «Запис не завантажився» as an alert, the questions stay closed, «Спробувати ще раз» loads again", async ({ page }) => {
    await page.route("**/*.ogg", route => route.abort());
    await page.goto("./");
    await openListening(page);
    await page.locator("audio").evaluate(a => (a as HTMLAudioElement).play().catch(() => undefined));
    const notice = page.getByTestId("recording-problem");
    await expect(notice).toHaveAttribute("data-problem", "failed");
    await expect(notice).toHaveAttribute("role", "alert");
    await expect(notice).toContainText("Запис не завантажився.");
    await page.getByRole("button", { name: "До питань" }).click();               // a ▶ that never sounded is not «heard»
    await expect(page.getByRole("alert").filter({ hasText: "Запис тут зараз не грає" })).toBeVisible();
    await page.unroute("**/*.ogg");
    await notice.getByRole("button", { name: "Спробувати ще раз" }).click();
    await expect(notice).toHaveCount(0);
    expect(await page.locator("audio").evaluate(a => (a as HTMLAudioElement).error)).toBeNull();
  });
});
