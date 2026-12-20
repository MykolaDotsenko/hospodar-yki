import { diagnoseMedia } from "./diagnose-media";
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

/** Answers every remaining task of a listening-only rehearsal with its first option and finishes it; returns the number of tasks. */
async function answerAllAndFinish(page: Page) {
  const bar = await page.getByText(/^Tehtävä \d+ \/ \d+$/).textContent();
  const [from, total] = bar!.match(/(\d+) \/ (\d+)/)!.slice(1).map(Number) as [number, number];
  for (let i = from; i <= total; i++) {
    await expect(page.getByText(`Tehtävä ${i} / ${total}`, { exact: true })).toBeVisible();
    await page.locator(".choices-set input[type=radio]").first().check();
    if (i < total) await page.getByRole("button", { name: "Seuraava", exact: true }).click();
  }
  await page.getByRole("button", { name: "Lopeta koe", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Lopeta koe", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Tulokset · Результати" })).toBeVisible();
  return total;
}
const forms = (n: number) => n % 10 === 1 && n % 100 !== 11 ? "відповідь" : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? "відповіді" : "відповідей";
/** R11-13: the results never count a listening answer given while its recording did not sound here. */
async function expectUnheard(page: Page, total: number, reason: string) {
  await expect(page.locator(".skill-lines li").filter({ hasText: "Аудіювання" }).first()).toHaveText(new RegExp(`${total} не враховано`));
  await expect(page.locator(".skill-lines li").filter({ hasText: "Аудіювання" }).first()).not.toContainText("із ключем правильні");
  await expect(page.getByTestId("exam-unheard-note")).toContainText("так і не прозвучав");
  const rows = page.locator("ol.skill-lines li").filter({ hasText: "Не враховано" });
  await expect(rows).toHaveCount(total);
  await expect(rows.first()).toContainText(reason);
  await expect(rows.first()).toContainText("твоя відповідь:");
  await expect(rows.first()).toContainText("ключ:");
  await expect(page.locator(".exam-next")).toContainText(`${total} ${forms(total)} не враховано: запис не прозвучав`);
  expect(await serious(page)).toEqual([]);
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
  // Answered anyway (guessing): the practice result does not count what was never heard (R11-13).
  const total = await answerAllAndFinish(page);
  await expectUnheard(page, total, "браузер на цьому пристрої не відтворює формат запису");
  await expect(page.locator(".exam-next")).toContainText("Слухати можна в іншому браузері");
});

test.describe("failed load", () => {
  // The service worker would fetch the file itself, out of reach of page.route.
  test.use({ serviceWorkers: "block" });

  test("a load that fails: «Запис не завантажився» as an alert, the questions stay closed, «Спробувати ще раз» loads again", async ({ page }) => {
    let fail = true;
    await page.route(/\.ogg(?:\?|$)/, route => fail ? route.abort() : route.continue());
    await page.goto("./");
    await openListening(page);
    await page.locator("audio").evaluate(a => (a as HTMLAudioElement).play().catch(() => undefined));
    const notice = page.getByTestId("recording-problem");
    await expect(notice).toHaveAttribute("data-problem", "failed");
    await expect(notice).toHaveAttribute("role", "alert");
    await expect(notice).toContainText("Запис не завантажився.");
    await page.getByRole("button", { name: "До питань" }).click();               // a ▶ that never sounded is not «heard»
    await expect(page.getByRole("alert").filter({ hasText: "Запис тут зараз не грає" })).toBeVisible();
    const original = await page.locator("audio").evaluate(a => (a as HTMLAudioElement).src);
    fail = false;
    await notice.getByRole("button", { name: "Спробувати ще раз" }).click();
    // It does what it says: the recording starts, as after ▶, and the player — not <body> — has the focus.
    await expect.poll(() => page.locator("audio").evaluate(a => {
      const m = a as HTMLAudioElement;
      return m.error === null && !m.paused && m.currentTime > 0;
    }), { timeout: 10_000 }).toBe(true);
    await expect(notice).toHaveCount(0);
    const retried = new URL(await page.locator("audio").evaluate(a => (a as HTMLAudioElement).src));
    expect(retried.pathname).toBe(new URL(original).pathname);
    expect(retried.searchParams.get("hyk-listen")).toBe("1");
    await expect(page.locator("audio")).toBeFocused();
  });

  test("R11-13 exam, counted listens: after a load that failed the learner's own button loads the recording anew — the next listen is heard, not spent on silence", async ({ page }) => {
    let fail = true;
    await page.route("**/*.ogg", route => fail ? route.abort() : route.continue());
    await page.goto("./");
    await page.getByRole("button", { name: /Симуляція YKI/ }).click();
    for (const s of ["Читання", "Письмо", "Говоріння"]) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
    await openConditions(page);
    await page.getByLabel("2 рази").check();
    await page.getByRole("button", { name: /Aloita/ }).click();
    await expect(page.getByText(/^Tehtävä 1 \//)).toBeVisible();
    await page.getByRole("button", { name: /Kuuntele äänite \(jäljellä 2\)/ }).click();
    const notice = page.getByTestId("recording-problem");
    await expect(notice).toHaveAttribute("data-problem", "failed");
    await expect(notice).toContainText("Цей запуск уже зараховано");
    await expect(notice).toContainText("Кнопка «Kuuntele äänite» спробує завантажити запис ще раз — це буде наступне прослуховування.");
    await expect(notice.getByRole("button")).toHaveCount(0);                             // one way to try again: the learner's own button
    expect(await serious(page)).toEqual([]);
    fail = false;
    await page.getByRole("button", { name: /Kuuntele äänite \(jäljellä 1\)/ }).click();
    await expect(page.getByRole("button", { name: /Äänite soi… \(jäljellä 0\)/ })).toBeDisabled();
    await expect(notice).toHaveCount(0);
    await expect.poll(() => page.locator("audio").evaluate(a => (a as HTMLAudioElement).currentTime)).toBeGreaterThan(0);   // it sounds
    // When the recording ends, the learner is at its row: not on <body>, and never on a button that spends a listen.
    await page.locator("audio").evaluate(a => { const m = a as HTMLAudioElement; m.currentTime = m.duration - 0.2; });
    await expect(page.getByRole("button", { name: /Kuuntele äänite \(jäljellä 0\)/ })).toBeDisabled();
    await expect(page.getByRole("group", { name: /^Äänite:/ })).toBeFocused();
    const total = await answerAllAndFinish(page);
    await expect(page.locator(".skill-lines li").filter({ hasText: "Аудіювання" }).first()).toContainText(`з ${total} із ключем`);
    await expect(page.getByTestId("exam-unheard-note")).toHaveCount(0);
  });

  test("R11-13 exam: a recording that failed to load is remembered across a reload, and its answers are not counted in the practice result", async ({ page }) => {
    await page.route("**/*.ogg", route => route.abort());
    await page.goto("./");
    await page.getByRole("button", { name: /Симуляція YKI/ }).click();
    for (const s of ["Читання", "Письмо", "Говоріння"]) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
    await page.getByRole("button", { name: /Aloita/ }).click();
    await expect(page.getByText(/^Tehtävä 1 \//)).toBeVisible();
    await page.locator("audio").evaluate(a => (a as HTMLAudioElement).play().catch(() => undefined));   // default rules: the player's own controls
    const notice = page.getByTestId("recording-problem");
    await expect(notice).toHaveAttribute("data-problem", "failed");
    await expect(notice).toHaveAttribute("data-system-notice");
    await page.locator(".choices-set input[type=radio]").first().check();
    await page.getByRole("button", { name: "Seuraava", exact: true }).click();          // saved with the move
    await expect(page.getByText(/^Tehtävä 2 \//)).toBeVisible();
    await page.reload();                                                               // nothing loads again by itself after a reload
    await page.getByRole("button", { name: /Симуляція YKI/ }).click();
    await expect(page.getByText(/^Tehtävä 2 \//)).toBeVisible();
    await expect(page.getByTestId("recording-problem")).toHaveCount(0);
    const total = await answerAllAndFinish(page);
    await expectUnheard(page, total, "запис не завантажився");
    await expect(page.locator("ul.skill-lines").first().locator("> li")).toHaveCount(1);   // a listening-only subtest lists only its own part
    await page.getByRole("button", { name: "Нова репетиція" }).click();                // the history keeps it the same way
    await expect(page.locator(".exam-history li").first()).toContainText(`Аудіювання: ${total} не враховано (запис не прозвучав)`);
  });

  test("R11-13 exam: a recording that sounded counts as usual, even after an earlier failed load", async ({ page }) => {
    let fail = true;
    await page.route("**/*.ogg", route => fail ? route.abort() : route.continue());
    await page.goto("./");
    await page.getByRole("button", { name: /Симуляція YKI/ }).click();
    for (const s of ["Читання", "Письмо", "Говоріння"]) await page.getByLabel(new RegExp(`${s} ·`)).uncheck();
    await page.getByRole("button", { name: /Aloita/ }).click();
    await expect(page.getByText(/^Tehtävä 1 \//)).toBeVisible();
    await page.locator("audio").evaluate(a => (a as HTMLAudioElement).play().catch(() => undefined));
    await expect(page.getByTestId("recording-problem")).toHaveAttribute("data-problem", "failed");
    fail = false;
    await page.getByTestId("recording-problem").getByRole("button", { name: "Спробувати ще раз" }).click();
    await expect(page.getByTestId("recording-problem")).toHaveCount(0);
    await page.locator("audio").evaluate(async a => { const m = a as HTMLAudioElement; m.muted = true; await m.play(); });   // it sounds now
    const total = await answerAllAndFinish(page);
    await expect(page.locator(".skill-lines li").filter({ hasText: "Аудіювання" }).first()).toContainText(`з ${total} із ключем`);
    await expect(page.getByTestId("exam-unheard-note")).toHaveCount(0);
    await expect(page.locator("ol.skill-lines li").filter({ hasText: "Не враховано" })).toHaveCount(0);
  });
});


test.beforeEach(async ({ page }) => { await diagnoseMedia(page); });
