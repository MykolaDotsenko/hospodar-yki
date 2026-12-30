import AxeBuilder from "@axe-core/playwright";
import { expect, test, openTile, openExam, openLearnPage, openSettings } from "./fixtures";
import { openLearn, allQuests } from "./helpers.ts";

/** «Моє господарство» — the name made visible, with game elements only where research allows (R08-MOT, GAM-01, UIO-09). */
test("Господарство: nine places, never locked; a door opens after the first own attempt and a key only for a correct first independent answer", async ({ page }) => {
  await page.goto("./");
  await openLearnPage(page);
  const tiles = page.locator(".estate-grid .place-tile");
  await expect(tiles).toHaveCount(9);
  await expect(page.locator(".place-tile[data-door=open]")).toHaveCount(0);        // nothing tried yet
  for (const t of await tiles.all()) await expect(t).toBeEnabled();                 // MOT-04: nothing is locked
  await expect(page.locator(".estate-count")).toContainText("Відчинено дверей: 0 з 9 · ключів: 0");

  await openTile(page, "place-identity");
  await expect(page.getByRole("heading", { name: "Я і моє життя" })).toBeVisible();
  await expect(page.getByTestId("place-door")).toContainText("ще зачинені");
  await expect(page.getByText(/Застосунок цього не перевіряє/)).toBeVisible();       // MOT-03: nothing is tracked by default
  await expect(page.getByTestId("deed").getByRole("status")).toHaveCount(0);         // a private mark only if the learner sets it
  await expect(page.locator("main")).toContainText(/\d+ (картка|картки|карток) · пройдено \d+/);   // count first, agreeing noun
  await expect(page.locator("main")).not.toContainText("карток: ");
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze()).violations
    .filter(v => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);

  // A place opens its real mission directly: the reading text of this life situation.
  await (await allQuests(page)).getByRole("button", { name: /Читання · Kirjaston kielikahvila/ }).click();
  await expect(page.getByRole("heading", { name: "Прочитай і відповідай" })).toBeVisible();
  await page.getByLabel("Vapaa-ajasta ja ystävistä").check();                                     // correct first answer
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByLabel("Oikein").check();                                          // wrong first answer
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByLabel(/Mitä tehdään tapaamisen alussa/).fill("He tutustuvat toisiinsa.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Частково" }).click();
  await page.getByRole("button", { name: "Далі: написати" }).click();
  await page.getByLabel(/Твій текст фінською/).fill("Hei! Haluaisin tulla kielikahvilaan keskiviikkona.");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Збережено на цьому пристрої/)).toBeVisible();

  await page.goto("./");
  await openLearnPage(page);
  const identity = page.getByTestId("place-identity");
  await expect(identity).toHaveAttribute("data-door", "open");
  await expect(identity).toContainText("ключів: 1 · спроб фінською: 2");           // 1 correct first answer; open answer + text = practice
  await expect(page.locator(".estate-count")).toContainText("Відчинено дверей: 1 з 9 · ключів: 1");
  await identity.click();
  await expect(page.getByTestId("place-door")).toContainText("відчинені");
  await expect(page.getByTestId("place-keys")).toContainText("1");
  // No streak, XP, level, rank or percentage anywhere in the game layer (MOT-05/06, UX-05).
  expect(await page.locator("main").innerText()).not.toMatch(/стрік|\bXP\b|рівень \d|рейтинг|\d\s*%/i);

  // EXAM never shows the game layer (MOT-01/15).
  await page.getByRole("button", { name: "На головну" }).click();
  await openExam(page);
  await expect(page.locator(".estate, .place-tile, .place-glyph")).toHaveCount(0);
});

test("private real-life deed mark (real-world-interaction, MOT-03 opt-in with revoke): only on this device, survives reload, never in progress, erased with LEARN data", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "place-housing");
  const deed = page.getByTestId("deed");
  await deed.getByRole("button", { name: "Я зробив(ла) це в житті" }).click();
  await expect(deed.getByRole("status")).toContainText("Ти позначив(ла): зроблено");
  expect(await page.evaluate(() => localStorage.getItem("hospodar-yki:web:deeds:v1"))).toMatch(/"housing":"\d{4}-\d{2}-\d{2}"/);
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze()).violations
    .filter(v => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);

  await page.reload();
  await openTile(page, "place-housing");
  await expect(deed.getByRole("status")).toContainText("зроблено");                  // kept on this device
  await page.goto("./");
  await openLearnPage(page);
  await expect(page.locator(".estate-count")).toContainText("Відчинено дверей: 0 з 9 · ключів: 0");   // no door, key or count from a deed
  await page.locator("header .brand").click();
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.locator("main")).not.toContainText("в житті");                   // never part of progress or a level

  await page.goto("./");
  await openTile(page, "place-housing");
  await deed.getByRole("button", { name: "Зняти позначку" }).click();                 // revocable
  await expect(deed.getByRole("status")).toHaveCount(0);
  await deed.getByRole("button", { name: "Я зробив(ла) це в житті" }).click();

  await page.goto("./");
  await page.getByRole("button", { name: "Мої дані: копія й видалення" }).click();
  await page.getByRole("radio", { name: /Увесь прогрес навчання/ }).check();          // enabled by the mark alone
  await page.getByLabel(/введи слово ВИДАЛИТИ/).fill("ВИДАЛИТИ");
  await page.getByRole("button", { name: "Видалити прогрес навчання" }).click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("hospodar-yki:web:deeds:v1"))).toBeNull();
  await page.goto("./");
  await openTile(page, "place-housing");
  await expect(deed.getByRole("status")).toHaveCount(0);
});

test("deed marks from two tabs never overwrite each other, and an erase in one tab is never resurrected by another", async ({ page, context }) => {
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem("hospodar-yki:web:deeds:v1") ?? "null"));
  await page.goto("./");
  await openTile(page, "place-housing");
  const other = await context.newPage();
  await other.goto("./");
  await openTile(other, "place-work");                                      // both tabs read the empty log now
  await page.getByTestId("deed").getByRole("button", { name: "Я зробив(ла) це в житті" }).click();
  await other.getByTestId("deed").getByRole("button", { name: "Я зробив(ла) це в житті" }).click();
  expect(Object.keys((await stored()).done).sort()).toEqual(["housing", "work"]);   // the second tab did not erase the first mark

  await page.goto("./");
  await page.getByRole("button", { name: "Мої дані: копія й видалення" }).click();
  await page.getByRole("radio", { name: /Увесь прогрес навчання/ }).check();
  await page.getByLabel(/введи слово ВИДАЛИТИ/).fill("ВИДАЛИТИ");
  await page.getByRole("button", { name: "Видалити прогрес навчання" }).click();
  await expect.poll(stored).toBeNull();
  await expect(other.getByTestId("deed").getByRole("status")).toHaveCount(0);        // the open tab sees the erase
  await other.getByTestId("deed").getByRole("button", { name: "Я зробив(ла) це в житті" }).click();
  expect(Object.keys((await stored()).done)).toEqual(["work"]);                       // housing is not resurrected
});

test("Господар persona: guides on the learning page and place screens only — never while answering, in feedback or in EXAM; hide and calm mode remove him", async ({ page }) => {
  await page.goto("./");
  const guide = page.locator("figure.hospodar");
  await openLearnPage(page);
  await expect(guide).toHaveCount(1);
  await expect(guide.locator("figcaption")).toContainText("Я Господар");                // first visit greeting, real text
  await expect(guide.locator("svg")).toHaveAttribute("aria-hidden", "true");
  await page.getByTestId("place-housing").click();
  await expect(guide).toContainText("Ці двері чекають на твою першу спробу");

  // Inside a task: answer step and feedback — no persona (COG-07, IV-14).
  await (await allQuests(page)).getByRole("button", { name: /Діалог · Soitto huoltoyhtiöön/ }).click();
  await expect(guide).toHaveCount(0);
  await page.goto("./");
  await openLearn(page);
  await expect(guide).toHaveCount(0);
  await page.getByLabel("Впиши пропущену форму фінською").fill("kirjasto");
  await page.getByRole("button", { name: "Перевірити" }).click();
  await expect(guide).toHaveCount(0);

  // EXAM: never (MOT-15, UIO-10).
  await page.goto("./");
  await openExam(page);
  await expect(guide).toHaveCount(0);

  // One click hides him, and it persists; calm mode hides him too.
  await page.goto("./");
  await openLearnPage(page);
  await expect(guide).toHaveCount(1);
  await openSettings(page);
  await page.getByLabel("Показувати Господаря").uncheck();
  await expect(guide).toHaveCount(0);
  await page.reload();
  await openLearnPage(page);
  await expect(guide).toHaveCount(0);
  await openSettings(page);
  await page.getByLabel("Показувати Господаря").check();
  await expect(guide).toHaveCount(1);
  await page.getByRole("button", { name: "Спокійний режим" }).click();
  await expect(guide).toHaveCount(0);
});

test("deed reflection (real-world-interaction): after a real-life mark an optional private note — how it went and what next time — comes back at the top of the place; removed with the mark", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "place-housing");
  const deed = page.getByTestId("deed");
  await expect(page.getByTestId("deed-reflection")).toHaveCount(0);                      // nothing to reflect on before a mark
  await deed.getByRole("button", { name: "Я зробив(ла) це в житті" }).click();
  const form = page.getByTestId("deed-reflection");
  await form.getByRole("button", { name: "Зберегти нотатку" }).click();
  await expect(form.getByRole("alert")).toContainText("Обери, як пройшло");
  await form.getByLabel("Частково").check();
  await form.getByLabel(/Що наступного разу/).fill("Попрошу говорити повільніше: Voisitteko puhua hitaammin?");
  await form.getByRole("button", { name: "Зберегти нотатку" }).click();
  await expect(page.getByTestId("deed-note")).toContainText("Частково");
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze()).violations
    .filter(v => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);

  await page.reload();
  await openTile(page, "place-housing");
  await expect(page.getByTestId("deed-last-time")).toContainText("Минулого разу в житті — частково");
  await expect(page.getByTestId("deed-last-time")).toContainText("Voisitteko puhua hitaammin?");
  await expect(page.getByTestId("deed-last-time")).toContainText("потренувати цю ситуацію");
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.locator("main")).not.toContainText("hitaammin");                     // never part of progress

  await page.goto("./");
  await openTile(page, "place-housing");
  await deed.getByRole("button", { name: "Зняти позначку" }).click();                     // the reflection goes with the mark
  await expect(page.getByTestId("deed-last-time")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("hospodar-yki:web:deeds:v1"))).not.toContain("hitaammin");
});

test("«Перед справою» warm-up (mobile-contextual-micropractice): phrases of this place, each shown only after the own recall; the first line to take along; nothing stored or scored", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "place-services");
  const before = await page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));
  const box = page.getByTestId("warm-up");
  await box.getByRole("button", { name: "Іду зараз — розминка на 2 хвилини" }).click();
  await expect(box).toContainText("Фраза 1 з 3");
  await expect(box).toContainText("подати рекламацію");
  await expect(box.getByText("tehdä reklamaatio")).toHaveCount(0);                                // the phrase only after the own try
  await box.getByRole("button", { name: "Показати фразу" }).click();
  await expect(box.getByRole("alert")).toContainText("Спершу напиши");
  await box.getByLabel("Пригадай фінською").fill("tehdä valitus");
  await box.getByRole("button", { name: "Показати фразу" }).click();
  await expect(box.getByTestId("warm-up-own")).toContainText("tehdä valitus");
  await expect(box.getByTestId("warm-up-reveal")).toContainText("tehdä reklamaatio");
  await expect(box.getByLabel("Пригадай фінською")).toHaveCount(0);                               // the own try is frozen
  expect(await box.innerText()).not.toMatch(/правильно|неправильно|бал/i);                         // no automatic judgement
  await (async () => {
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze();
    expect(r.violations.filter(v => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);
  })();
  await box.getByRole("button", { name: "Наступна фраза" }).click();
  await expect(box).toContainText("повернути товар");
  await box.getByRole("button", { name: "Не пригадую" }).click();
  await expect(box.getByTestId("warm-up-own")).toContainText("не пригадалося");
  await box.getByRole("button", { name: "Наступна фраза" }).click();
  await box.getByLabel("Пригадай фінською").fill("vaihtaa kokoa");
  await box.getByRole("button", { name: "Показати фразу" }).click();
  await box.getByRole("button", { name: "Далі: моє перше речення" }).click();
  await box.getByLabel(/Що ти скажеш першим/).fill("Hei, haluaisin palauttaa tämän tuotteen.");
  await box.getByRole("button", { name: "Готово" }).click();
  await expect(box.getByTestId("warm-up-done")).toContainText("Hei, haluaisin palauttaa tämän tuotteen.");
  expect(await page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])))).toBe(before);   // nothing stored

  await page.reload();
  await openTile(page, "place-services");
  await expect(page.getByTestId("warm-up-done")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Іду зараз — розминка на 2 хвилини" })).toBeVisible();
});

test("«Перед справою» at 320 px and 200 % text: the own-try and first-line fields are full-width answer fields that never widen the page (WCAG 1.4.10)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("./");
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  await openTile(page, "place-services");
  const box = page.getByTestId("warm-up");
  const pageScroll = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const fills = async (field: ReturnType<typeof box.getByLabel>) => {
    await expect(field).toHaveClass(/\banswer\b/);                                              // the app's own answer field, not a browser default
    const [f, b] = [(await field.boundingBox())!, (await box.boundingBox())!];
    expect(Math.abs(f.width - b.width)).toBeLessThanOrEqual(1);                                // as wide as its column, no wider
  };
  await box.getByRole("button", { name: "Іду зараз — розминка на 2 хвилини" }).click();
  await fills(box.getByLabel("Пригадай фінською"));
  expect(await pageScroll()).toBe(0);
  for (let i = 0; i < 3; i++) {
    await box.getByRole("button", { name: "Не пригадую" }).click();
    await box.getByRole("button", { name: /Наступна фраза|Далі: моє перше речення/ }).click();
  }
  await fills(box.getByLabel(/Що ти скажеш першим/));
  expect(await pageScroll()).toBe(0);
});

test("«Перед справою»: the learner's own note from the last deed comes first in the warm-up", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "place-services");
  const deed = page.getByTestId("deed");
  await deed.getByRole("button", { name: "Я зробив(ла) це в житті" }).click();
  await deed.getByLabel("Частково").check();
  await deed.getByLabel(/Що наступного разу скажеш/).fill("Спитати про чек");
  await deed.getByRole("button", { name: "Зберегти нотатку" }).click();
  await page.getByRole("button", { name: "Іду зараз — розминка на 2 хвилини" }).click();
  await expect(page.getByTestId("warm-up-last-time")).toContainText("Спитати про чек");
});

test("a place by exam parts (yki-constructive-alignment, UIO-01, UIO-08): the four YKI parts in exam order, one quest to start with in each, the rest of a long part one step away and never locked; after an own attempt the part names the next one", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await openTile(page, "place-travel");
  const quests = page.getByTestId("place-quests");
  // The exam's own parts first and in its order, then what belongs to no single part.
  await expect(quests.locator("h3")).toHaveText([
    "Читання · Tekstin ymmärtäminen", "Аудіювання · Puheen ymmärtäminen", "Говоріння · Puhuminen", "Письмо · Kirjoittaminen",
    "Фрази й слова", "Фото, живий голос і зовнішні джерела"]);
  await expect(quests.locator("h3 [lang=fi]")).toHaveCount(4);
  // A long part shows ONE quest to start with; a short one is shown whole. Nothing is hidden for good.
  const writing = page.getByTestId("part-writing"), reading = page.getByTestId("part-reading"), world = page.getByTestId("part-world");
  await expect(page.getByTestId("part-writing-count")).toHaveText("Ти вже пробував(ла): 0 з 8.");
  await expect(writing.getByRole("list", { name: "Письмо: наступна справа" }).getByRole("button")).toHaveCount(1);
  await expect(writing.getByRole("list", { name: "Письмо: наступна справа" }).getByRole("button")).toContainText("Autolla vai bussilla?");
  await expect(reading.getByRole("list", { name: "Читання: наступна справа" }).getByRole("button")).toHaveCount(1);
  await expect(reading.locator("summary")).toHaveText("Ще 3 справи у цьому розділі");        // four quests: the first one and one step to the rest
  const visibleRows = await quests.locator("button.choice:visible").count();
  expect(visibleRows).toBeLessThanOrEqual(12);                                                // was one list of 37 rows
  await expect(page.locator("main")).not.toContainText(/замкнено до|відкриється після|спершу пройди/i);   // MOT-04: no gate
  const rest = writing.locator("details");
  await expect(rest.locator("summary")).toHaveText("Ще 7 справ у цьому розділі");
  await rest.locator("summary").click();
  await expect(writing.getByRole("list", { name: "Письмо: решта справ" }).getByRole("button")).toHaveCount(7);
  await expect(writing.getByRole("button").last()).toContainText("Від завдання до тексту B2.1");    // the harder one last, and it says so
  for (const b of await writing.getByRole("button").all()) await expect(b).toBeEnabled();     // any of them opens at once
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze()).violations
    .filter(v => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);

  // An own attempt in the first writing quest: back in the place the part counts it and names the next new one.
  await writing.getByRole("button", { name: /Письмо · Autolla vai bussilla\?/ }).click();
  await page.getByLabel(/Твій текст фінською|фінською/).first().fill("Minun mielestäni bussi on parempi, koska se on halvempi kuin auto.");
  await page.getByRole("button", { name: /Зберегти та вийти/ }).click();
  await openTile(page, "place-travel");
  await expect(page.getByTestId("part-writing-count")).toHaveText("Ти вже пробував(ла): 0 з 8.");   // a draft is not an attempt yet
  // The long part the learner unfolded stays unfolded for this visit of the app.
  await expect(page.getByTestId("part-writing").locator("details")).toHaveAttribute("open", "");
  await expect(world.locator("details")).not.toHaveAttribute("open", "");
  // No score, percentage, level or streak in the parts (MOT-06, MOT-08).
  expect(await quests.innerText()).not.toMatch(/стрік|\bXP\b|рівень \d|рейтинг|\d\s*%|бал/i);
  // A part of three quests stands whole, with no extra step.
  await page.goto("./");
  await openTile(page, "place-services");
  await expect(reading.getByRole("list", { name: "Читання: справи" }).getByRole("button")).toHaveCount(3);
  await expect(reading.locator("details")).toHaveCount(0);
});
