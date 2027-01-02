import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, startRehearsal, type Page, openList, openTile, openExam, tileSays } from "./fixtures";

/**
 * «Мій словник» (methods spaced-retrieval, multimedia-dual-code, chunk-learning, keyword-mnemonic-retrieval,
 * mobile-contextual-micropractice; registry «isolated-word-lists-only»): a word is kept with its sentence and photo, the
 * own recall comes before the meaning or the spelling, and the first answer alone moves the schedule.
 */
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => `${v.id}: ${v.nodes.map(n => n.target.join(" ")).join(", ")}`);
const wide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const DAY1 = new Date("2026-12-20T09:00:00+02:00"), DAY2 = new Date("2026-12-21T09:00:00+02:00");
const openWords = async (page: Page) => { await openTile(page, "nav-words"); await expect(page.getByRole("heading", { level: 1, name: "Мій словник" })).toBeVisible(); };
const field = (page: Page) => page.getByLabel("Фінське слово або фраза");

/** An own word with its sentence, through the form. */
async function addOwn(page: Page, fi: string, uk: string, sentence = "") {
  await field(page).fill(fi);
  await page.getByLabel("Значення українською").fill(uk);
  if (sentence) await page.getByLabel("Речення з цим словом").fill(sentence);
  await page.getByRole("button", { name: "Додати в словник" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Додано:" })).toContainText(fi);
}
/** Select `word` inside the first Finnish element that holds it, as a finger or a mouse would leave it. */
async function select(page: Page, word: string, scope = "#main") {
  await page.evaluate(([word, scope]) => {
    const w = document.createTreeWalker(document.querySelector(scope!)!, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const at = n.textContent!.indexOf(word!);
      if (at < 0) continue;
      const r = document.createRange(); r.setStart(n, at); r.setEnd(n, at + word!.length);
      n.parentElement!.scrollIntoView({ block: "center" });
      getSelection()!.removeAllRanges(); getSelection()!.addRange(r);
      return;
    }
    throw new Error(`no «${word}» in ${scope}`);
  }, [word, scope]);
}

test("«Мій словник»: a word from the app in one tap, an own word with its sentence; recall first, the meaning after; a missed word returns in the session and only the first answer moves the schedule", async ({ page }) => {
  await page.clock.install({ time: DAY1 });
  await page.goto("./");
  await openWords(page);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Додати перше слово" }).click();
  await field(page).fill("polku");
  const known = page.getByRole("list", { name: /Слова із застосунку/ }).getByRole("button").first();
  await expect(known).toContainText("стежка");
  await known.click();
  await expect(page.getByRole("status").filter({ hasText: "Додано:" })).toContainText("polku — стежка");
  await expect(field(page)).toBeFocused();                                                         // ready for the next word
  await field(page).fill("lasku");
  await page.getByLabel("Речення з цим словом").fill("Maksoin laskun eilen.");
  await expect(page.getByRole("button", { name: "laskun", exact: true })).toHaveAttribute("aria-pressed", "true");   // the form in the sentence is found
  await page.getByLabel("Значення українською").fill("рахунок");
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Додати в словник" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Додано:" })).toContainText("lasku — рахунок");
  await addOwn(page, "naapuri", "сусід, сусідка", "Naapuri auttoi minua.");
  await field(page).fill("Lasku");                                                                // once is enough
  await page.getByRole("button", { name: "Додати в словник" }).click();
  await expect(page.getByRole("alert")).toHaveText("Це слово вже є у словнику.");
  await page.getByRole("button", { name: "До словника" }).click();
  await expect(page.getByTestId("word-count")).toContainText("У словнику 3 слова. На сьогодні: 3.");

  await page.getByRole("button", { name: "Вчити: 3 слова" }).click();
  const run = page.getByTestId("word-study");
  await expect(run.getByRole("heading", { level: 1 })).toHaveText("Згадай значення");
  const asked: string[] = [];
  for (let i = 0; i < 4; i++) {
    await expect(run.getByRole("heading", { level: 1 })).toHaveText("Згадай значення");             // the previous answer is stored
    const word = (await run.locator(".prompt .word-big").textContent())!;
    asked.push(word);
    await expect(page.getByTestId("word-meaning")).toHaveCount(0);                                // the own recall first
    await expect(page.locator("#main img")).toHaveCount(0);                                       // a photo would answer for the learner
    await expect(run.locator(".prompt .word-asked")).toHaveCount(1);                              // always in its sentence
    if (i === 0) expect(await serious(page)).toEqual([]);
    await run.getByRole("button", { name: "Показати значення" }).click();
    await expect(page.getByTestId("word-meaning")).toBeVisible();
    if (i === 0) expect(await serious(page)).toEqual([]);
    await run.getByRole("button", { name: i === 0 ? "Ще ні" : "Пам'ятаю" }).click();
  }
  expect(asked[3]).toBe(asked[0]);                                                                 // the missed word came back
  expect(new Set(asked).size).toBe(3);
  const done = page.getByTestId("word-done");
  await expect(done).toContainText("З першої спроби згадано 2 з 3 слів.");
  await expect(done.getByRole("listitem").filter({ hasText: asked[0]! })).toContainText("не з першої спроби · повернеться завтра");
  await expect(done).not.toContainText(/бал|серія|рівень/i);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "До словника" }).click();
  await expect(page.getByTestId("word-count")).toContainText("На сьогодні все. Наступне повторення — завтра");
  await expect(page.getByRole("button", { name: /^Вчити:/ })).toHaveCount(0);

  await page.clock.setFixedTime(DAY2);
  await page.goto("./");                                                                          // kept on the device; Home names it on its day
  await tileSays(page, "nav-words", "на сьогодні: 3");
  await expect(page.locator(".today")).toContainText("Повтори слова зі свого словника: 3 слова.");
  await page.getByRole("button", { name: "Вчити слова" }).click();
  await expect(page.getByTestId("word-count")).toContainText("На сьогодні: 3");
});

test("«Мій словник»: a Finnish word selected in a reading text is saved with its own sentence and no meaning is shown in the task; never in EXAM", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-reading"); await openList(page, "texts");
  await page.getByRole("button", { name: /^Kirjaston kielikahvila/ }).click();
  const bar = page.getByTestId("word-catcher");
  await expect(bar).toBeHidden();
  await select(page, "keskiviikkoisin");
  const add = bar.getByRole("button", { name: "Додати в словник: keskiviikkoisin" });
  await expect(add).toBeVisible();
  expect(await bar.textContent()).toBe("Додати в словник: keskiviikkoisin");                      // no hint (LE-01)
  expect(await serious(page)).toEqual([]);
  await page.evaluate(() => getSelection()!.removeAllRanges());                                   // a phone drops the selection on the way to the button
  await add.click();
  await expect(bar.getByRole("status")).toContainText("Збережено в «Мій словник» разом із реченням.");
  await select(page, "eskiviikkoisi");                                                            // half a word is the whole word, and it is already there
  await bar.getByRole("button", { name: "Додати в словник: keskiviikkoisin" }).click();
  await expect(bar.getByRole("status")).toHaveText("Це слово вже є у твоєму словнику.");
  await select(page, "Відповісти");                                                               // Ukrainian interface text is not a word to learn
  await expect(bar.getByRole("button", { name: /Додати в словник/ })).toHaveCount(0);

  await page.goto("./");
  await openWords(page);
  await expect(page.getByTestId("word-row")).toHaveCount(1);
  await page.getByTestId("word-row").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("keskiviikkoisin");
  await expect(page.locator(".word-sentence")).toHaveText("Ryhmä kokoontuu keskiviikkoisin kello 17–18.30.");
  await expect(page.getByText("Значення ще немає, тому слово не потрапляє в картки.")).toBeVisible();
  await page.getByRole("button", { name: "Дописати значення" }).click();
  await page.getByLabel("Значення українською").fill("щосереди");
  await page.getByRole("button", { name: "Зберегти зміни" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("keskiviikkoisin");
  await expect(page.locator("#main")).toContainText("щосереди");
  await expect(page.locator("#main")).toContainText("Звідки: Читання");
  await page.goBack();                                                                            // the phone's Back walks the dictionary's own pages
  await expect(page.locator("#main")).toBeVisible();

  await page.goto("./");
  await openExam(page);
  await startRehearsal(page);
  await expect(page.getByText(/Tehtävä 1 \//)).toBeVisible();
  await expect(page.getByTestId("word-catcher")).toHaveCount(0);                                   // the exam has no dictionary
});

test("«Мій словник»: writing asks for the form its sentence needs; missing dots and letters are shown, then the word returns", async ({ page }) => {
  await page.goto("./");
  await openWords(page);
  await page.getByRole("button", { name: "Додати перше слово" }).click();
  await addOwn(page, "lääkäri", "лікар", "Varasin ajan lääkärille.");
  await addOwn(page, "kaappi", "шафа", "Kaapissa on kahvia.");
  await page.getByRole("button", { name: "До словника" }).click();
  await page.getByRole("button", { name: /^Написати слово/ }).click();
  const run = page.getByTestId("word-study"), answer = page.getByLabel("Слово у формі, якої потребує речення");
  const TARGET: Record<string, string> = { лікар: "lääkärille", шафа: "Kaapissa" };
  const uk = async () => (await run.locator(".prompt .word-big").textContent())!;
  const first = await uk();
  await expect(run).not.toContainText(TARGET[first]!);                                             // the answer is nowhere on the screen
  expect(await serious(page)).toEqual([]);
  // the first word: the letters are right, the dots or a letter are not
  await answer.fill(first === "лікар" ? "laakarille" : "kapissa");
  await answer.press("Enter");
  const verdict = page.getByTestId("word-verdict");
  await expect(verdict).toHaveAttribute("data-verdict", first === "лікар" ? "dots" : "close");
  await expect(verdict.locator("u").first()).toBeVisible();
  expect(await serious(page)).toEqual([]);
  // an own association is offered only for a word that did not come back
  await page.getByText("Додати свою асоціацію").click();
  await page.getByRole("textbox", { name: /Що допоможе згадати/ }).fill("звучить як знайоме слово");
  await page.getByRole("button", { name: "Зберегти асоціацію" }).click();
  await expect(run.getByRole("status").filter({ hasText: "Збережено." })).toBeVisible();
  await run.getByRole("button", { name: "Далі" }).click();
  const second = await uk();
  expect(second).not.toBe(first);
  await answer.fill(TARGET[second]!.toLowerCase());                                               // a capital letter is not a mistake
  await answer.press("Enter");
  await expect(run.getByRole("heading", { level: 1 })).toHaveText("Правильно");
  await run.getByRole("button", { name: "Далі" }).click();
  expect(await uk()).toBe(first);
  await answer.fill(TARGET[first]!);
  await run.getByRole("button", { name: "Перевірити" }).click();
  await run.getByRole("button", { name: "Далі" }).click();
  await expect(page.getByTestId("word-done")).toContainText("З першої спроби згадано 1 з 2 слів.");
  await page.getByLabel(/Своє речення зі словом/).fill("Menen lääkärille huomenna.");
  await page.getByRole("button", { name: "Зберегти речення" }).click();
  await expect(page.getByText("Збережено біля слова. Не оцінюється.")).toBeVisible();
});

test("«Мій словник»: a ready theme set adds chosen words with photos; pairs are a warm-up that moves no schedule; a pasted list and an own picture are kept", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("./");
  await openWords(page);
  await page.getByRole("button", { name: /^Готові набори за темами/ }).click();
  await page.getByRole("button", { name: /^Житло та побут/ }).click();
  const boxes = page.getByRole("list", { name: "Предмети з фото" }).getByRole("checkbox");
  const things = page.getByRole("list", { name: "Предмети з фото" }), more = page.locator("details", { hasText: "Фрази й слова" }).last();
  await page.locator("summary", { hasText: "Предмети з фото" }).click();
  expect(await things.getByRole("listitem").count()).toBeGreaterThanOrEqual(5);
  await expect(things.getByRole("listitem").locator("img")).toHaveCount(await things.getByRole("listitem").count());      // every thing has its photo
  await expect(more).not.toHaveAttribute("open", "");                                              // a long set opens part by part
  await more.locator("summary").click();
  await expect(more.getByRole("checkbox").first()).toBeVisible();
  await more.locator("summary").click();
  for (const i of [0, 1, 2]) await boxes.nth(i).check();
  expect(await wide(page)).toBeLessThanOrEqual(0);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));                       // the bar in its own place, over no row
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Додати: 3" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Додано: 3 слова." })).toBeVisible();
  await expect(boxes.nth(0)).toBeDisabled();
  await page.getByRole("button", { name: "Інші теми" }).click();
  await expect(page.getByRole("button", { name: /^Житло та побут/ })).toContainText("у словнику: 3");
  await page.getByRole("button", { name: "До словника" }).click();

  await page.getByRole("button", { name: /^Знайти пари/ }).click();
  const fi = page.getByRole("list", { name: "Фінські слова" }).getByRole("button"), uk = page.getByRole("list", { name: "Значення" }).getByRole("button");
  expect(await wide(page)).toBeLessThanOrEqual(0);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    if (await fi.nth(i).isDisabled()) break;
    if (await uk.nth(j).isDisabled()) continue;
    await fi.nth(i).click(); await uk.nth(j).click();
  }
  await expect(page.getByTestId("word-pairs").getByRole("status")).toHaveText("Усі пари знайдено.");
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "До словника" }).click();
  await expect(page.getByTestId("word-count")).toContainText("На сьогодні: 3");                    // recognition is not recall

  await page.getByRole("button", { name: /^Додати списком/ }).click();
  await page.getByRole("textbox").first().fill("sateenvarjo\tпарасоля\nkynttilä - свічка\n");
  await page.getByRole("button", { name: /^Додати/ }).click();
  await expect(page.getByRole("status").filter({ hasText: /Додано/ })).toContainText("2");
  await page.getByRole("button", { name: "До словника" }).click();
  await expect(page.getByTestId("word-row")).toHaveCount(5);
  await page.getByLabel("Знайти серед своїх слів").fill("парас");
  await expect(page.getByTestId("word-row")).toHaveCount(1);
  await page.getByTestId("word-row").click();
  await page.getByRole("button", { name: "Змінити" }).click();
  await page.getByLabel("Своя картинка з пристрою").setInputFiles({ name: "own.png", mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64") });
  await expect(page.locator(".word-preview")).toBeVisible();
  await page.getByRole("button", { name: "Зберегти зміни" }).click();
  await expect(page.locator(".word-photo img")).toHaveJSProperty("complete", true);
  await page.reload();
  await openWords(page);
  await page.getByRole("button", { name: /^sateenvarjo/ }).click();
  await expect.poll(() => page.locator(".word-photo img").evaluate(i => (i as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);   // stored on the device
  expect(await wide(page)).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: "Видалити" }).click();
  await page.getByRole("button", { name: "Так, видалити" }).click();
  await expect(page.getByTestId("word-row")).toHaveCount(4);
});

test("«Що на фото?»: only the photo of the thing asks for its name; the meaning is a tap away, the form from the sentence is told apart, and a scene never asks (multimedia-dual-code)", async ({ page }) => {
  await page.clock.install({ time: DAY1 });
  await page.goto("./");
  await openWords(page);
  await page.getByRole("button", { name: /^Готові набори за темами/ }).click();
  await page.getByRole("button", { name: /^Житло та побут/ }).click();
  await page.locator("summary", { hasText: "Предмети з фото" }).click();
  await page.getByRole("checkbox", { name: /^avain — / }).check();
  await page.getByRole("checkbox", { name: /^hissi — / }).check();
  await page.locator("summary", { hasText: "Фрази й слова" }).click();
  await page.getByRole("checkbox", { name: /^jätepiste — / }).check();                            // a word of a scene: its photo shows many things
  await page.getByRole("button", { name: "Додати: 3" }).click();
  await page.getByRole("button", { name: "Інші теми" }).click();
  await page.getByRole("button", { name: "До словника" }).click();
  const start = page.getByRole("button", { name: /^Що на фото\?/ });
  await expect(page.getByTestId("word-count")).toContainText("На сьогодні: 3");
  await expect(start).toHaveCount(0);                                                              // two things are not a session yet
  await page.getByRole("button", { name: /^Готові набори за темами/ }).click();
  await page.getByRole("button", { name: /^Житло та побут/ }).click();
  await page.locator("summary", { hasText: "Предмети з фото" }).click();
  await page.getByRole("checkbox", { name: /^lukko — / }).check();
  await page.getByRole("button", { name: "Додати: 1" }).click();
  await page.getByRole("button", { name: "Інші теми" }).click();
  await page.getByRole("button", { name: "До словника" }).click();
  await start.click();

  const run = page.getByTestId("word-study"), seen: string[] = [];
  const NAMES: Record<string, string> = { "ow-avain": "avain", "ow-hissi": "hissi", "ow-lukko": "lukko" };
  const answer = async (text: string) => { await run.getByLabel("Фінське слово").fill(text); await run.getByRole("button", { name: "Перевірити" }).click(); };
  const name = async () => { const src = (await run.locator(".word-photo img").getAttribute("src"))!; return Object.values(NAMES).find(n => src.includes(`/${n}-`) || src.includes(`/${n}.`))!; };
  await expect(run.getByRole("heading", { level: 1 })).toHaveText("Що на фото?");
  await expect(run.locator(".prompt")).toHaveCount(0);                                             // no translation and no sentence before the answer
  await expect(run.getByText("Значення українською")).toBeVisible();
  await expect(run.locator("details p")).toBeHidden();
  expect(await serious(page)).toEqual([]);
  for (let i = 0; i < 3; i++) {
    await expect(run.getByRole("heading", { level: 1 })).toHaveText("Що на фото?");
    const fi = await name();
    seen.push(fi);
    if (fi === "avain") {
      await answer("avaimen");
      await expect(page.getByTestId("word-verdict")).toContainText("Слово те саме, але у формі з речення.");
    } else {
      await answer(fi);
      await expect(run.getByRole("heading", { level: 1 })).toHaveText("Правильно");
    }
    await expect(run.locator(".word-sentence .word-asked")).toHaveCount(1);                        // then the word in its sentence
    await run.getByRole("button", { name: "Далі" }).click();
  }
  expect([...seen].sort()).toEqual(["avain", "hissi", "lukko"]);
  expect(await name()).toBe("avain");                                                              // the missed one comes back
  await answer("avain");
  await run.getByRole("button", { name: "Далі" }).click();
  const done = page.getByTestId("word-done");
  await expect(done).toContainText("З першої спроби згадано 2 з 3 слів.");
  await expect(done.getByRole("listitem").filter({ hasText: "avain" })).toContainText("не з першої спроби · повернеться завтра");
  expect(await serious(page)).toEqual([]);
});

test("«Мій словник» and WEB-07: own words are in the copy of my data, erased with LEARN and restored with their schedule", async ({ page }) => {
  await page.goto("./");
  await openWords(page);
  await page.getByRole("button", { name: "Додати перше слово" }).click();
  await addOwn(page, "naapuri", "сусід, сусідка", "Naapuri auttoi minua.");
  await page.getByRole("button", { name: "До словника" }).click();
  await page.getByRole("button", { name: "Вчити: 1 слово" }).click();
  await page.getByRole("button", { name: "Показати значення" }).click();
  await page.getByRole("button", { name: "Пам'ятаю" }).click();
  await expect(page.getByTestId("word-done")).toBeVisible();
  await page.getByRole("button", { name: "До словника" }).click();
  await page.getByRole("button", { name: "На головну" }).click();

  await page.getByRole("button", { name: "Мої дані: копія й видалення" }).click();
  await expect(page.getByRole("list", { name: "Збережені дані" })).toContainText("1 слово у словнику");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Завантажити мої дані (JSON)" }).click()]);
  const copy = readFileSync((await download.path())!, "utf8");
  expect(JSON.parse(copy).learn.words[0]).toMatchObject({ fi: "naapuri", uk: "сусід, сусідка", card: { reviews: 1, stage: 1 } });
  await page.getByLabel("Увесь прогрес навчання").check();
  await page.getByLabel(/введи слово ВИДАЛИТИ/).fill("ВИДАЛИТИ");
  await page.getByRole("button", { name: "Видалити прогрес навчання" }).click();
  await expect(page.getByText(/Прогрес навчання видалено й перевірено/)).toBeVisible();
  await page.getByRole("button", { name: "На головну" }).click();
  await openWords(page);
  await expect(page.getByRole("button", { name: "Додати перше слово" })).toBeVisible();            // gone with the progress
  await page.getByRole("button", { name: "На головну" }).click();
  await page.getByRole("button", { name: "Мої дані: копія й видалення" }).click();
  await page.getByLabel(/Копія даних з цієї версії/).setInputFiles({ name: "my-data.json", mimeType: "application/json", buffer: Buffer.from(copy, "utf8") });
  await expect(page.getByText(/Копію прочитано без втрати записів: 1 слово у словнику/)).toBeVisible();
  await page.getByLabel(/Підтверджую: відновлюю лише навчання/).check();
  await page.getByRole("button", { name: "Відновити навчання" }).click();
  await expect(page.getByText(/Навчання відновлено та перечитано зі сховища/)).toBeVisible();
  await page.reload();
  await openWords(page);
  await expect(page.getByTestId("word-row")).toContainText("naapuri");
  await expect(page.getByTestId("word-count")).toContainText("На сьогодні все. Наступне повторення — завтра");
});

test("«Слова теми» (R8-16): a theme's own verbs, nouns and adjectives, eight at a tap; the forms and the question of the verb come only after the own answer; the place of the theme opens its set; linking words are a set of their own", async ({ page }) => {
  await page.clock.install({ time: DAY1 });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("./");
  await openTile(page, "place-housing");
  const row = page.getByTestId("place-words");
  await expect(row).toContainText("обери, які вчити");
  await row.click();                                                                               // from the theme's place straight to its words
  await expect(page.getByRole("heading", { level: 1, name: "Житло та побут" })).toBeFocused();
  for (const part of ["Дієслова", "Іменники", "Прикметники й прислівники", "Предмети з фото", "Фрази й слова з фото"]) await expect(page.locator("summary", { hasText: part })).toHaveCount(1);
  await page.getByRole("button", { name: "Позначити наступні 8" }).click();
  await expect(page.getByRole("list", { name: "Дієслова" }).getByRole("checkbox", { checked: true })).toHaveCount(8);
  await expect(page.getByTestId("word-forms")).toHaveCount(0);
  expect(await wide(page)).toBeLessThanOrEqual(0);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Додати: 8" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Додано: 8 слів." })).toBeVisible();
  await page.getByRole("button", { name: "Вчити", exact: true }).click();

  const run = page.getByTestId("word-study");                                                      // the first card: «korjata» gives its stem away only after the answer
  await expect(run.getByRole("heading", { level: 1 })).toHaveText("Згадай значення");
  await expect(page.getByTestId("word-forms")).toHaveCount(0);
  await run.getByRole("button", { name: "Показати значення" }).click();
  await expect(page.getByTestId("word-forms")).toContainText(/Форми: .+ · .+ · on /);
  await expect(page.getByTestId("word-forms")).toContainText("Питання: ");
  expect(await wide(page)).toBeLessThanOrEqual(0);
  await run.getByRole("button", { name: "Завершити зараз" }).click();

  await page.getByRole("button", { name: /^Готові набори за темами/ }).click();
  await expect(page.getByRole("button", { name: /^Житло та побут/ })).toContainText("у словнику: 8");
  await page.getByRole("button", { name: /^Слова, що зв'язують думки/ }).click();
  await page.locator("summary", { hasText: "Протиставлення й умова" }).click();
  await page.getByRole("checkbox", { name: /^kuitenkin — / }).check();
  await page.getByRole("button", { name: "Додати: 1" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Додано: 1 слово." })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));                       // the bar in its own place, over no row
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Інші теми" }).click();
  await page.getByRole("button", { name: "До словника" }).click();
  await page.getByRole("button", { name: /^kuitenkin/ }).click();
  await expect(page.getByTestId("word-forms")).toHaveCount(0);                                     // a linking word has no forms to learn
});

test.describe("a recording that does not load", () => {
  // The service worker would fetch the file itself, out of reach of page.route.
  test.use({ serviceWorkers: "block" });

  test("«На слух» (evidence-guided-listening, spaced-retrieval): offered once three words have a recording, never for an own word without one; a new word is judged after its sentence was heard, the next day it is written as it sounds; a recording that does not play is passed and stays due", async ({ page }) => {
    let broken = "";
    await page.route("**/*.ogg", route => broken && route.request().url().includes(broken) ? route.abort() : route.continue());
    await page.clock.install({ time: DAY1 });
    await page.goto("./");
    await openWords(page);
    await page.getByRole("button", { name: "Додати перше слово" }).click();
    await addOwn(page, "naapuri", "сусід", "Naapuri soittaa pianoa.");
    await page.getByRole("button", { name: "До словника" }).click();
    await page.getByRole("button", { name: /^Готові набори за темами/ }).click();
    await page.getByRole("button", { name: /^Житло та побут/ }).click();
    const pick = async (fi: string) => { await page.getByRole("checkbox", { name: new RegExp(`^${fi} — `) }).check(); };
    await pick("häiritä"); await pick("korjata");
    await page.getByRole("button", { name: "Додати: 2" }).click();
    await page.getByRole("button", { name: "Інші теми" }).click();
    await page.getByRole("button", { name: "До словника" }).click();
    await expect(page.getByTestId("word-row")).toHaveCount(3);
    await expect(page.getByRole("button", { name: /^На слух/ })).toHaveCount(0);                      // two recordings among three words
    await page.getByRole("button", { name: /^Готові набори за темами/ }).click();
    await page.getByRole("button", { name: /^Житло та побут/ }).click();
    await pick("remontoida");
    await page.getByRole("button", { name: "Додати: 1" }).click();
    await page.getByRole("button", { name: "Інші теми" }).click();
    await page.getByRole("button", { name: "До словника" }).click();
    await page.getByRole("button", { name: /^На слух/ }).click();

    const run = page.getByTestId("word-study"), sounds = () => page.locator("audio").evaluate(a => a.dispatchEvent(new Event("playing")));
    await expect(run).toContainText("залишилося 3 слова");                                           // the own word has no recording and is not asked here
    expect(await serious(page)).toEqual([]);
    for (let i = 0; i < 3; i++) {
      await expect(run.getByRole("heading", { level: 1 })).toHaveText("Що ти чуєш?");
      await expect(run.locator("[lang=fi]")).toHaveCount(0);                                         // no Finnish text before the ear has worked
      await sounds();
      await expect(async () => { await run.getByRole("button", { name: "Показати текст і значення" }).click({ timeout: 500 }); await expect(run.getByTestId("word-meaning")).toBeVisible({ timeout: 500 }); }).toPass();
      if (i === 0) expect(await serious(page)).toEqual([]);
      await expect(async () => { await run.getByRole("button", { name: "Так", exact: true }).click({ timeout: 500 }); await expect(run.getByRole("button", { name: "Так", exact: true })).toHaveCount(0, { timeout: 500 }); }).toPass();
    }
    await expect(page.getByTestId("word-done")).toContainText("З першої спроби згадано 3 з 3 слів.");
    await expect(page.getByRole("button", { name: "Ті самі слова на слух" })).toHaveCount(0);         // they have just been heard
    await page.getByRole("button", { name: "До словника" }).click();

    await page.clock.setFixedTime(DAY2);
    broken = "tw-korjata";
    await page.reload();
    await openWords(page);
    await page.getByRole("button", { name: /^На слух/ }).click();
    const write = page.getByLabel("Пропущене слово — так, як воно звучить"), seen: string[] = [];
    const wanted: Record<string, string> = { "Kova musiikki": "häiritsee", "Naapuri": "remontoi" };
    for (let i = 0; i < 3; i++) {
      await expect(run.getByRole("heading", { level: 1 })).toHaveText("Яке слово ти чуєш?");
      const text = (await run.locator(".prompt").textContent())!;
      seen.push(text);
      if (text.startsWith("Huoltomies")) {
        await page.locator("audio").evaluate(a => { void (a as HTMLAudioElement).play().catch(() => undefined); });
        await expect(run.getByRole("button", { name: "Пропустити слово" })).toBeVisible();
        await expect(run.getByRole("button", { name: "Не розчути" })).toBeDisabled();
        await run.getByRole("button", { name: "Пропустити слово" }).click();
      } else {
        const form = Object.entries(wanted).find(([start]) => text.startsWith(start))![1];
        await write.fill(form);
        await expect(run.getByRole("button", { name: "Перевірити" })).toBeDisabled();                // written, but not heard yet
        await sounds();
        await run.getByRole("button", { name: "Перевірити" }).click();
        await expect(run.getByRole("heading", { level: 1 })).toHaveText("Правильно");
        await expect(run.locator(".word-sentence")).toContainText(form);
        await expect(async () => { await run.getByRole("button", { name: "Далі" }).click({ timeout: 500 }); await expect(run.getByRole("button", { name: "Далі" })).toHaveCount(0, { timeout: 500 }); }).toPass();
      }
      if (i < 2) await expect.poll(() => run.locator(".prompt").textContent()).not.toBe(text);
    }
    expect(new Set(seen).size).toBe(3);
    await expect(page.getByTestId("word-done")).toContainText("З першої спроби згадано 2 з 2 слів.");  // the silent one is no answer
    await page.getByRole("button", { name: "До словника" }).click();
    await expect(page.getByTestId("word-row").filter({ hasText: "korjata" })).toContainText("на сьогодні");
    await expect(page.getByTestId("word-row").filter({ hasText: "häiritä" })).not.toContainText("на сьогодні");
  });
});

test("a dictionary word in living speech (high-variability-phonetics, evidence-guided-listening): an own word without a recording of its sentence is heard in a phrase read by a native speaker, with no text before the answer; the card and the word's page play the phrase after it, with its credit", async ({ page }) => {
  await page.clock.install({ time: DAY1 });
  await page.goto("./");
  await openWords(page);
  await page.getByRole("button", { name: "Додати перше слово" }).click();
  await addOwn(page, "palkka", "зарплата", "Sain palkan eilen.");
  await addOwn(page, "järvi", "озеро", "Mökki on järven rannalla.");
  await addOwn(page, "sää", "погода", "Tänään on hyvä sää.");
  await page.getByRole("button", { name: "До словника" }).click();
  const run = page.getByTestId("word-study"), phrases: Record<string, string> = { palkka: "maksetaan jopa pientä palkkaa", järvi: "jokia ja järviä pitkin", sää: "Vaarallista säätä voi ilmetä" };
  await page.getByRole("button", { name: /^На слух/ }).click();
  for (let i = 0; i < 3; i++) {
    await expect(run.getByRole("heading", { level: 1 })).toHaveText("Що ти чуєш?");
    await expect(run.locator("[lang=fi]")).toHaveCount(0);
    await expect(run.locator("audio")).toHaveCount(1);
    await expect(run.locator("audio")).toHaveAttribute("src", /lw-\d+-1/);                            // the living voice, not the synthetic one
    await expect(run).toContainText("Google FLEURS");
    await page.locator("audio").evaluate(a => a.dispatchEvent(new Event("playing")));
    await expect(async () => { await run.getByRole("button", { name: "Показати текст і значення" }).click({ timeout: 500 }); await expect(run.getByTestId("word-meaning")).toBeVisible({ timeout: 500 }); }).toPass();
    const shown = (await run.textContent())!;
    expect(Object.values(phrases).filter(p => shown.includes(p))).toHaveLength(1);
    await expect(run.getByTestId("word-live")).toHaveCount(0);                                      // the same phrase is not offered a second time
    if (i === 0) expect(await serious(page)).toEqual([]);
    await expect(async () => { await run.getByRole("button", { name: "Так", exact: true }).click({ timeout: 500 }); await expect(run.getByRole("button", { name: "Так", exact: true })).toHaveCount(0, { timeout: 500 }); }).toPass();
  }
  await page.getByRole("button", { name: "До словника" }).click();
  await page.getByTestId("word-row").filter({ hasText: "palkka" }).click();
  const live = page.getByTestId("word-live");
  await expect(live).toContainText(phrases.palkka!);
  await expect(live).toContainText("CC BY 4.0");
  await expect(live.locator("audio").first()).toHaveAttribute("src", /lw-\d+-1/);
  expect(await serious(page)).toEqual([]);
  expect(await wide(page)).toBeLessThanOrEqual(0);
});
