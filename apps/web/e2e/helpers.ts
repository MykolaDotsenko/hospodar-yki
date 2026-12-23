import { expect, type Page } from "@playwright/test";

/**
 * Open the LEARN cloze mission from Home. Home re-lays out once the stored progress has loaded (`.today` appears);
 * a click sent before that layout shift can land on another button (seen on CI Firefox). Always wait for Home first.
 */
export async function openLearn(page: Page) {
  await expect(page.locator(".today")).toBeVisible();
  await page.getByRole("button", { name: /Навчання/ }).click();
}

/** S2 reviewer workspace: pass the learner warning first (it shows keys to every task). */
export async function openReviewer(page: Page) {
  await page.goto("./#review");
  await page.getByRole("button", { name: "Я рецензент(ка) — відкрити" }).click();
  await expect(page.getByRole("heading", { name: "Робоче місце рецензента" })).toBeVisible();
}

/** Exam set-up: the practice conditions (profile, timer, practice rules) sit in a collapsed «Умови репетиції»; open it once. */
export async function openConditions(page: Page) {
  const d = page.getByTestId("exam-conditions");
  if (!(await d.evaluate(e => (e as HTMLDetailsElement).open))) await d.locator("summary").click();
}

/**
 * Words broken between lines inside `root` (visible text only): «Пис/ьмо», «mih/in?», «-ssa / -/ssä». `main` lets text
 * break anywhere so nothing overflows; a table may then squeeze its columns until words split — in a grammar table that
 * looks like a morpheme boundary. Returns the broken words (empty = none).
 */
export async function brokenWords(page: Page, selector: string): Promise<string[]> {
  return page.locator(selector).evaluate(root => {
    const out: string[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement!;
      if (el.closest(".visually-hidden, .col-full") || getComputedStyle(el).display === "none") continue;
      const text = n.textContent ?? "";
      for (const m of text.matchAll(/\S+/g)) {
        const r = document.createRange(); r.setStart(n, m.index!); r.setEnd(n, m.index! + m[0].length);
        if (new Set([...r.getClientRects()].map(x => Math.round(x.top))).size > 1) out.push(m[0]);
      }
    }
    return out;
  });
}

/**
 * About how many characters fit on one line of `selector` (the brand's measure for long Finnish text is ~70). The canvas
 * ignores font-size-adjust, so the x-heights are compared to get the real glyph width (as in design.spec).
 */
export async function charsPerLine(page: Page, selector: string): Promise<number> {
  return page.locator(selector).first().evaluate(e => {
    const cs = getComputedStyle(e), c = document.createElement("canvas").getContext("2d")!;
    c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const text = (e.textContent ?? "").trim(), avg = c.measureText(text).width / text.length;
    const scale = 0.53 / (c.measureText("x").actualBoundingBoxAscent / parseFloat(cs.fontSize));
    return (e.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) / (avg * scale);
  });
}

/** The keys of the starting diagnostic's first listening recording (PER-01: «Muuttunut bussireitti», a LEARN lesson). */
export const DIAGNOSTIC_LISTENING_KEYS = ["Putkiremontin takia", "Jäämään pois suurella pysäkillä ja kävelemään",
  "Hän saattaisi hieman myöhästyä", "Noin kaksi viikkoa"] as const;

/**
 * Starting diagnostic, listening part (PER-01): the questions stay closed until the recording sounds; start it, give one
 * first answer per question — `picks` are option texts (default: the keys) — then save and go on to writing.
 */
export async function throughDiagnosticListening(page: Page, picks: readonly string[] = DIAGNOSTIC_LISTENING_KEYS) {
  await expect(page.getByRole("heading", { name: "Аудіювання", exact: true })).toBeVisible();
  await expect(page.locator("input[name=dlq]").first()).toBeDisabled();
  await page.locator("audio").evaluate(a => a.dispatchEvent(new Event("playing")));
  for (const [i, pick] of picks.entries()) {
    await expect(page.locator(".question-focus")).toContainText(`Питання ${i + 1} з ${picks.length}`);
    await page.getByLabel(pick, { exact: true }).check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await expect(page.getByRole("heading", { name: "Аудіювання: що вийшло" })).toBeVisible();
  await page.getByRole("button", { name: "Зберегти й далі: письмо" }).click();
  await expect(page.getByRole("heading", { name: "Письмо", exact: true })).toBeVisible();
}

/**
 * A place lists its quests by exam part: a long part shows its next quest and keeps the rest folded. Unfolds every
 * part (safe to call again) and returns the region that holds all quest rows.
 */
export async function allQuests(page: Page) {
  const region = page.getByTestId("place-quests");
  await region.waitFor();
  const folded = region.locator("details:not([open]) > summary");
  while (await folded.count()) await folded.first().click();       // the set shrinks with every click: never index into it
  return region;
}

/** «Фото-місії» opens one level of each list and folds the rest: open them all, then any mission can be clicked. */
export async function unfoldPictures(page: Page) {
  await expect(page.getByRole("heading", { name: "Фото-місії", exact: true })).toBeVisible();
  const folded = page.locator("details.part-rest:not([open]) > summary");
  while (await folded.count()) await folded.first().click();
}
export async function openPictures(page: Page) {
  await page.getByTestId("nav-pictures").click();
  await unfoldPictures(page);
}

/** A video lesson (Listening → «Живі люди на відео») up to the listening step, nothing started yet. */
export async function openVideoLesson(page: Page, title: RegExp) {
  await page.goto("./");
  await page.getByTestId("nav-listening").click();
  await page.getByRole("list", { name: "Відео" }).getByRole("button", { name: title }).click();
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await expect(page.getByRole("heading", { name: "Слухай" })).toBeVisible();
}
/**
 * After the last answer of a listening mission: the missed places are heard again before the keys (IV-04). Goes through
 * them with «Показати ключ»; with nothing missed the keys are there at once.
 */
export async function throughSecondListen(page: Page) {
  const again = page.getByTestId("second-listen"), keys = page.getByRole("heading", { name: "Що вийшло" });
  await expect(again.or(keys).first()).toBeVisible();
  for (let i = 0; i < 8 && await again.count(); i++) {
    const title = await page.locator("h1").innerText();
    await again.getByRole("button", { name: "Показати ключ" }).click();
    await again.getByRole("button", { name: /^Далі/ }).click();
    await expect(page.locator("h1")).not.toHaveText(title);
  }
  await expect(keys).toBeVisible();
}
/** Answers every question of the open lesson with its first shown option, one checkpoint at a time. */
export async function answerLessonQuestions(page: Page, count: number) {
  for (let i = 0; i < count; i++) {
    await expect(page.getByText(`Питання ${i + 1} з ${count}`)).toBeVisible();
    await page.locator('input[name="lq"]').first().check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await throughSecondListen(page);
}
/** The whole «Claes esittelee itsensä» lesson: heard, five own answers, saved. */
export async function finishClaesLesson(page: Page) {
  await openVideoLesson(page, /Claes esittelee itsensä/);
  await page.locator("video").evaluate(v => v.dispatchEvent(new Event("playing")));
  await page.getByRole("button", { name: "До питань" }).click();
  await answerLessonQuestions(page, 5);
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/Самостійні відповіді записано окремо/)).toBeVisible();
}
