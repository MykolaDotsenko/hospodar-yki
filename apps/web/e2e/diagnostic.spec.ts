import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";
import { DIAGNOSTIC_LISTENING_KEYS, throughDiagnosticListening, throughSecondListen } from "./helpers";

const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
async function throughReading(page: Page, listening: readonly string[] = DIAGNOSTIC_LISTENING_KEYS) {
  await page.goto("./");
  await page.getByRole("button", { name: "Стартова діагностика" }).click();
  await expect(page.locator(".learning-cue")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Відкинути чернетку" })).toHaveCount(0);   // nothing to discard yet
  await page.getByLabel("Tapaamispäivä").check();
  await expect(page.getByRole("button", { name: "Відкинути чернетку" })).toBeVisible();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByLabel("Täydellinen kielitaito").check();       // wrong on purpose
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByRole("heading", { name: "Читання: що вийшло" })).toBeVisible();
  // A wrong answer names both the learner's own choice and the key — a bare form read as «my answer».
  const lines = page.locator("ol.skill-lines li");
  await expect(lines.nth(0)).toContainText("Правильно з першої спроби · Tapaamispäivä");
  await expect(lines.nth(1)).toContainText("Ще не так · твоя відповідь: Täydellinen kielitaito · ключ: Ei kumpaakaan näistä");
  await page.getByRole("button", { name: "Зберегти й далі: аудіювання" }).click();
  await throughDiagnosticListening(page, listening);
}
async function throughWriting(page: Page) {
  await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
  await expect(page.getByRole("alert")).toContainText("щонайменше 20 символів");
  await page.getByLabel(/Твій текст фінською/).fill("Hei! Puhun suomea vähän. Sopiiko maanantai? Paljonko kurssi maksaa?");
  await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
  await page.getByLabel("oma kielitaso").check();
  await page.getByRole("button", { name: /Зберегти без оцінки й далі/ }).click();
}

test("UX-06 diagnostic: reading keys only after answers; writing/speaking ungraded self-check; no level; saved per step", async ({ page }) => {
  const [k1, , k3, k4] = DIAGNOSTIC_LISTENING_KEYS;
  await throughReading(page, [k1, "Odottamaan seuraavaa päivää", k3, k4]);
  await expect(page.getByRole("heading", { name: "Письмо" })).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await throughWriting(page);
  await expect(page.getByRole("heading", { name: "Говоріння" })).toBeVisible();
  await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
  await expect(page.getByRole("alert")).toContainText("Запиши голос або напиши");
  await page.getByLabel(/усний план/).fill("Valitettavasti en pääse torstaina. Sopisiko perjantai tai maanantai?");
  await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
  await page.getByLabel("uusi toivottu aika").check();
  await page.getByRole("button", { name: /Зберегти без оцінки й завершити/ }).click();
  const summary = page.getByRole("status");
  await expect(summary).toContainText("1 з 2 з першої спроби — замало питань для висновку");
  await expect(summary).toContainText("Аудіювання: «Muuttunut bussireitti»: 3 з 4 з першої спроби — замало питань для висновку");
  await expect(summary).not.toContainText("%");
  expect(await serious(page)).toEqual([]);
  await expect(page.locator("[data-next=listening_detail]")).toContainText("слухай спершу головне");   // a wrong answer: a how-to first
  await page.locator("[data-next=writing_points]").click();                                          // a next step opens its screen
  await expect(page).toHaveTitle(/^Письмо/);
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.locator(".skill-lines li").filter({ has: page.locator("strong", { hasText: /^Письмо$/ }) })).toContainText("1 без оцінки");
  await expect(page.locator(".skill-lines li").filter({ has: page.locator("strong", { hasText: /^Говоріння$/ }) })).toContainText("1 без оцінки");
});

test("speaking voice needs explicit consent; recording stays in the tab and only a flag is saved", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    (w as { __gum?: number }).__gum = 0;
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: async () => {
      (w as { __gum: number }).__gum++; return { getTracks: () => [{ stop() {} }] }; } } });
    w.MediaRecorder = class { state = "inactive"; mimeType = "audio/webm"; ondataavailable: ((e: { data: Blob }) => void) | null = null; onstop: (() => void) | null = null;
      stream: unknown; constructor(s: unknown) { this.stream = s; }
      start() { this.state = "recording"; } stop() { this.state = "inactive"; this.ondataavailable?.({ data: new Blob(["x"]) }); this.onstop?.(); } };
  });
  await throughReading(page);
  await throughWriting(page);
  const rec = page.getByRole("button", { name: "Почати запис" });
  await expect(rec).toBeDisabled();
  expect(await page.evaluate(() => (window as unknown as { __gum: number }).__gum)).toBe(0);
  await page.getByLabel(/Дозволяю записати мій голос/).check();
  await rec.click();
  await expect(page.getByText("Іде запис…")).toBeVisible();
  await page.getByRole("button", { name: "Зупинити" }).click();
  await expect(page.locator("audio")).toHaveCount(1);
  await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
  await expect(page.getByText(/Голосовий запис зроблено/)).toBeVisible();
  await page.getByRole("button", { name: /Зберегти без оцінки й завершити/ }).click();
  await expect(page.getByRole("status")).toContainText("голосом (запис не збережено)");
  const stored = await page.evaluate(() => new Promise<string>((res, rej) => {
    const r = indexedDB.open("hospodar-yki:web:v1");
    r.onerror = () => rej(r.error);
    r.onsuccess = () => { const db = r.result; const g = db.transaction("learner").objectStore("learner").getAll();
      g.onsuccess = () => res(JSON.stringify(g.result)); };
  }));
  expect(stored).toContain("Voice recorded this session (not retained)");
  expect(stored).not.toMatch(/blob:|data:audio/);
});

test("on a phone the second reading question takes the focus in place; the step still opens at its heading", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await page.getByRole("button", { name: "Стартова діагностика" }).click();
  await expect(page.getByRole("heading", { name: "Читання" })).toBeFocused();
  await page.getByLabel("Tapaamispäivä").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  const next = page.locator(".question-focus", { hasText: "Питання 2 з" });
  await expect(next).toBeFocused();
  const top = await next.evaluate(e => e.getBoundingClientRect().top);
  expect(top).toBeGreaterThanOrEqual(0);
  expect(top).toBeLessThan(844);
});

async function throughSpeaking(page: Page) {
  await page.getByLabel(/усний план/).fill("Valitettavasti en pääse torstaina. Sopisiko perjantai tai maanantai?");
  await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
  await page.getByRole("button", { name: /Зберегти без оцінки й завершити/ }).click();
}

test("PER-01 diagnostic listening: the recording answered here is «уже прослухано» in the listening list; answering it there again is a repeat, and the start stays the diagnostic's first answers", async ({ page }) => {
  await throughReading(page);
  await throughWriting(page);
  await throughSpeaking(page);
  const summary = page.locator("[role=status]").filter({ has: page.locator("ul.skill-lines") });
  const lines = page.locator("[role=status] > ul.skill-lines > li");
  await expect(lines.nth(0)).toContainText("Читання:");
  await expect(lines.nth(1)).toHaveText("Аудіювання: «Muuttunut bussireitti»: 4 з 4 з першої спроби — замало питань для висновку.");
  // Every next step is a row that opens its own LEARN screen; corrective steps first, then «go on», then grammar.
  const next = page.getByTestId("dg-next").locator("button");
  expect(await next.evaluateAll(els => els.map(e => e.getAttribute("data-next"))))
    .toEqual(["reading_detail", "writing_points", "speaking_points", "listening_next", "grammar_in_context"]);
  await expect(page.locator("[data-next=listening_next] small")).toHaveText("далі — нові записи, кожен зі своїми питаннями.");
  await expect(summary).not.toContainText("Наступні кроки");                       // the live result line holds results only
  expect(await serious(page)).toEqual([]);

  await page.locator("[data-next=listening_next]").click();                          // the row opens the listening missions
  const item = page.getByRole("list", { name: "Аудіозаписи" }).getByRole("button", { name: /Muuttunut bussireitti/ });
  await expect(item).toContainText("уже прослухано");
  await item.click();
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await page.locator("audio").first().evaluate(a => a.dispatchEvent(new Event("playing")));
  await page.getByRole("button", { name: "До питань" }).click();
  for (let i = 0; i < 4; i++) {
    await expect(page.getByText(`Питання ${i + 1} з 4`)).toBeVisible();
    await page.locator('input[name="lq"]').first().check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await throughSecondListen(page);
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/Це повторення: відповіді збережено без балу/)).toBeVisible();
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.locator(".skill-lines li").filter({ has: page.locator("strong", { hasText: /^Аудіювання$/ }) }))
    .toContainText("4 з 4 перевірених відповідей правильні");                          // the repeat adds no first answer
  await expect(page.getByTestId("check-line-listening")).toContainText("Початкова діагностика");
  await expect(page.getByTestId("check-line-listening")).toContainText("4 з 4 перших відповідей правильні");
});

test("PER-01 diagnostic listening: a recording this browser cannot play is said so; before the first answer the part may be skipped — nothing is scored, the summary says why and the listening start waits for a real recording", async ({ page }) => {
  await page.addInitScript(() => { HTMLMediaElement.prototype.canPlayType = () => ""; });
  await page.goto("./");
  await page.getByRole("button", { name: "Стартова діагностика" }).click();
  await page.getByLabel("Tapaamispäivä").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByLabel("Ei kumpaakaan näistä").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Зберегти й далі: аудіювання" }).click();
  const notice = page.getByTestId("recording-problem");
  await expect(notice).toHaveAttribute("data-problem", "unsupported");
  await expect(notice).toContainText("кнопка «Пропустити аудіювання цього разу» нижче");
  await expect(page.locator("input[name=dlq]").first()).toBeDisabled();              // never opened as if heard
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Пропустити аудіювання цього разу" }).click();
  await expect(page.getByRole("heading", { name: "Письмо", exact: true })).toBeVisible();
  await expect(page.getByText("Навчання · стартова діагностика · крок 3 з 5")).toBeVisible();
  await throughWriting(page);
  await throughSpeaking(page);
  const lines = page.locator("[role=status] > ul.skill-lines > li");
  await expect(lines.nth(1)).toHaveText("Аудіювання: пропущено — запис не відтворився на цьому пристрої.");
  await expect(page.locator("[data-next=listening_missions] small")).toHaveText("у цьому проході не перевірялося — почни з першого запису в місіях.");
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByTestId("check-line-listening")).toHaveText(/^Перевірки на нових завданнях — через 7, 14 і 30 днів/);
  await expect(page.locator(".skill-lines li").filter({ has: page.locator("strong", { hasText: /^Аудіювання$/ }) })).not.toContainText("правильні");
});

test("strategic audio notes in the diagnostic listening: own notes while listening (answers stay scored), back next to the keys, never stored — not even in the draft", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Стартова діагностика" }).click();
  await page.getByLabel("Tapaamispäivä").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByLabel("Ei kumpaakaan näistä").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Зберегти й далі: аудіювання" }).click();
  await page.locator("details.audio-notes summary").click();
  await page.getByLabel(/^Що/).fill("putkiremontti, kaksi viikkoa");
  await page.locator("audio").evaluate(a => a.dispatchEvent(new Event("playing")));
  for (const key of DIAGNOSTIC_LISTENING_KEYS) {
    await page.getByLabel(key, { exact: true }).check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await expect(page.getByRole("heading", { name: "Аудіювання: що вийшло" })).toBeVisible();
  await expect(page.getByTestId("audio-notes-back")).toContainText("putkiremontti, kaksi viikkoa");   // back for self-comparison
  await expect(page.getByText("Правильно з першої спроби")).toHaveCount(4);                          // notes are not support
  const stored = await page.evaluate(() => new Promise<string>((res, rej) => {
    const r = indexedDB.open("hospodar-yki:web:v1");
    r.onerror = () => rej(r.error);
    r.onsuccess = () => {
      const db = r.result, names = [...db.objectStoreNames], out: unknown[] = [];
      if (!names.length) { res(""); return; }
      const tx = db.transaction(names);
      for (const n of names) { const g = tx.objectStore(n).getAll(); g.onsuccess = () => out.push(g.result); }
      tx.oncomplete = () => res(JSON.stringify(out) + JSON.stringify({ ...localStorage }));
    };
  }));
  expect(stored).toContain("b1long-4-q1");                     // the answers are on record…
  expect(stored).not.toContain("putkiremontti");               // …the notes never are
});

test("PER-01 at 320 px the diagnostic's listening step and its review reflow without a horizontal page scroll — the player is never wider than its column (WCAG 1.4.10)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
  await page.goto("./");
  await page.getByRole("button", { name: "Стартова діагностика" }).click();
  await page.getByLabel("Tapaamispäivä").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByLabel("Ei kumpaakaan näistä").check();
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Зберегти й далі: аудіювання" }).click();
  await page.locator("details.audio-notes summary").click();
  expect(await fits()).toBe(true);
  const column = await page.locator("#dg-title").evaluate(h => h.parentElement!.getBoundingClientRect().right);
  expect(await page.locator("audio").evaluate(a => a.getBoundingClientRect().right)).toBeLessThanOrEqual(column + 1);
  await page.locator("audio").evaluate(a => a.dispatchEvent(new Event("playing")));
  for (const key of DIAGNOSTIC_LISTENING_KEYS) {
    await page.getByLabel(key, { exact: true }).check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await page.getByText("Текст запису — послухай ще раз і знайди відповіді").click();
  expect(await fits()).toBe(true);
  expect(await serious(page)).toEqual([]);
});
