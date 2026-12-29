import AxeBuilder from "@axe-core/playwright";
import { allQuests, openPictures, unfoldPictures } from "./helpers.ts";
import { expect, test, type Page, PAST_FIRST_PAGE, openTile, tileSays, openLearnPage } from "./fixtures";

const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);

test("IV-REQ-06 picture mission: unassisted first, models + Ukrainian gloss only after, transfer without photo or translation; ungraded", async ({ page }) => {
  await page.goto("./");
  await openPictures(page);
  // The row names the place only: the rest of the Ukrainian description says what to look for, so it waits for the step after the own answer.
  await expect(page.locator("main")).toContainText("Ринкова площа Турку");
  await expect(page.locator("main")).not.toContainText("Тут можна робити покупки");
  await page.getByRole("button", { name: /Ринкова площа Турку/ }).click();
  await expect(page.getByRole("img", { name: /Turun kauppatori/ })).toBeVisible();
  await expect(page.getByText("Torilla voi ostaa ruokaa.")).toHaveCount(0);
  await expect(page.getByText(/Що на фото, українською/)).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Готово" }).click();
  await expect(page.getByRole("alert")).toContainText("Спершу напиши");
  await page.getByLabel(/Твоя відповідь фінською \(без підказок\)/).fill("Tässä on tori ja ihmisiä.");
  await page.getByRole("button", { name: "Готово" }).click();
  await expect(page.getByText("Torilla voi ostaa ruokaa.")).toBeVisible();
  // the Ukrainian line describes the photo — it is not a translation of the example sentences, and says so
  await expect(page.getByText(/Що на фото, українською \(лише на цьому кроці\): Ринкова площа Турку просто неба\. Тут можна робити покупки\./)).toBeVisible();
  await expect(page.getByText(/^Переклад/)).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await expect(page.getByRole("heading", { name: "Нова ситуація — без фото" })).toBeVisible();
  await expect(page.locator("img")).toHaveCount(1);                         // only the brand mark remains
  await expect(page.getByText(/Ринкова площа/)).toHaveCount(0);
  await expect(page.getByText("Torilla voi ostaa ruokaa.")).toHaveCount(0);
  await page.getByLabel(/без фото й підказок/).fill("Anteeksi, paljonko yksi omena maksaa?");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Збережено на цьому пристрої без оцінки/)).toBeVisible();
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByTestId("skill-totals").locator("> li").filter({ has: page.locator("strong", { hasText: /^Письмо$/ }) })).toContainText("2 без оцінки");
});

test("wide screen (IV2-10): the photo on the left stays in view while the learner writes about it on the right; a phone keeps one column without sideways scroll", async ({ page, browser }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("./");
  await openPictures(page);
  await page.getByRole("button", { name: /Ринкова площа Турку/ }).click();
  const photo = page.getByRole("img", { name: /Turun kauppatori/ });
  const field = page.getByLabel(/Твоя відповідь фінською \(без підказок\)/);
  await expect(page.getByTestId("picture-layout")).toHaveClass(/split/);
  await field.scrollIntoViewIfNeeded();
  const [p, f] = [await photo.boundingBox(), await field.boundingBox()];
  expect(p!.x + p!.width).toBeLessThanOrEqual(f!.x);                                       // side by side
  for (const b of [p!, f!]) { expect(b.y).toBeGreaterThanOrEqual(0); expect(b.y + Math.min(b.height, 120)).toBeLessThanOrEqual(800); }
  await field.fill("Tässä on tori.");
  await page.getByRole("button", { name: "Готово" }).click();
  await expect(page.getByText("Torilla voi ostaa ruokaa.")).toBeVisible();                   // models next to the same photo
  expect((await page.getByText("Torilla voi ostaa ruokaa.").boundingBox())!.x).toBeGreaterThan(p!.x + p!.width);
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await expect(page.getByTestId("picture-layout")).not.toHaveClass(/split/);                 // no photo, one column

  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, baseURL: test.info().project.use.baseURL, storageState: PAST_FIRST_PAGE });
  const ph = await phone.newPage();                                                          // a fresh learner, no draft
  await ph.goto("./");
  await openPictures(ph);
  await ph.getByRole("button", { name: /Ринкова площа Турку/ }).click();
  const [q, g] = [await ph.getByRole("img", { name: /Turun kauppatori/ }).boundingBox(), await ph.getByLabel(/Твоя відповідь фінською/).boundingBox()];
  expect(g!.y).toBeGreaterThan(q!.y + q!.height);                                            // stacked
  expect(await ph.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await phone.close();
});

test("A1.3–A2.2 live voice + photo (audio-visual lessons): the learner starts the voice and answers before any model; models, a self-check and the solution illustration only after; the new situation has neither photo nor voice; ungraded", async ({ page }) => {
  await page.goto("./");
  await openPictures(page);
  const voiced = page.getByTestId("voice-missions");
  await expect(voiced.getByRole("button")).toHaveCount(18);
  await voiced.getByRole("button", { name: /Магазин: попросити повторити/ }).click();
  await expect(page.getByRole("heading", { name: "Послухай і відповідай" })).toBeVisible();
  await expect(page.getByRole("img", { name: /S-market|kassat|Kassa/i })).toBeVisible();
  const voice = page.getByTestId("voice-source");
  await expect(voice.getByText("Kuuntele ilmaus kahdesti. Mitä puhuja sanoo?")).toBeVisible();
  await expect(voice.getByLabel("Запис живого голосу")).toHaveAttribute("preload", "none");
  await expect(voice).toContainText("Jyri Leskinen · суспільне надбання");                    // who speaks, under which licence
  await expect(voice).toContainText("У записі — лише фраза «En ymmärrä» живим голосом, а не розмова в магазині.");
  await expect(page.getByText("Ти не розумієш продавця: спершу відповідай самостійно та ввічливо.")).toBeVisible();   // the task in Ukrainian, not a model
  await expect(page.getByText("Voisitko sanoa uudelleen, kiitos?")).toHaveCount(0);
  await expect(page.getByTestId("voice-self-check")).toHaveCount(0);
  await expect(page.getByTestId("voice-illustration")).toHaveCount(0);
  expect(await serious(page)).toEqual([]);

  await page.getByLabel(/Твоя відповідь фінською \(без підказок\)/).fill("Anteeksi, en ymmärrä. Voitko toistaa?");
  await page.getByRole("button", { name: "Готово" }).click();
  await expect(page.getByRole("heading", { name: "Приклади й перевірка" })).toBeVisible();
  await expect(page.getByText("Voisitko sanoa uudelleen, kiitos?")).toBeVisible();
  await expect(page.getByTestId("voice-self-check")).toContainText("Käytä kuulemaasi ilmausta");
  await expect(page.getByTestId("voice-illustration").getByRole("img", { name: /Три фрази для уточнення/ })).toBeVisible();
  await expect(page.getByTestId("voice-illustration")).toContainText("власний матеріал проєкту");
  const schemeText = page.getByTestId("voice-illustration-text");                              // the scheme's words as text (WCAG 1.4.5)
  await expect(schemeText).toHaveAttribute("lang", "fi");
  await expect(schemeText).toContainText("En ymmärrä, voisitko sanoa uudelleen ja voisitko puhua hitaammin");
  expect(await schemeText.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
  await expect(page.getByText("Послухати запис ще раз")).toBeVisible();
  await expect(page.getByText("Далі буде нова ситуація — без фото, запису й опису.")).toBeVisible();
  expect(await serious(page)).toEqual([]);

  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await expect(page.getByRole("heading", { name: "Нова ситуація — без фото й запису" })).toBeVisible();
  await expect(page.locator("audio")).toHaveCount(0);
  await expect(page.locator("img")).toHaveCount(1);                                             // only the brand mark remains
  await expect(page.getByText(/Kuuntele ilmaus/)).toHaveCount(0);
  await expect(page.getByText("Voisitko sanoa uudelleen, kiitos?")).toHaveCount(0);
  await expect(page.getByText("Тепер кав'ярня: попроси повторити ціну.")).toBeVisible();
  await expect(page.getByTestId("voice-later")).toHaveCount(0);
  await page.getByLabel(/без фото й підказок/).fill("Anteeksi, voitko sanoa pysäkin nimen uudelleen?");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Збережено на цьому пристрої без оцінки/)).toBeVisible();
  await expect(page.getByTestId("voice-later")).toContainText("Kerro viikon päästä ilman mallia");
  await expect(page.getByTestId("voice-later")).toContainText(/Ще раз, з пам'яті — через 7 днів \(\d\d\.\d\d\.\d{4}\):/);   // the day the task names
  await page.getByRole("button", { name: "До списку фото-місій" }).click();
  await expect(page.getByTestId("voice-missions").getByRole("button", { name: /Магазин: попросити повторити/ })).toContainText("уже пройдено");
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByTestId("skill-totals").locator("> li").filter({ has: page.locator("strong", { hasText: /^Письмо$/ }) })).toContainText("2 без оцінки");
});

/** Finish a live-voice mission (on whatever day the page clock says): first answer, models, new situation, saved ungraded. */
async function finishVoice(page: Page, name: RegExp, first: string, transfer: string) {
  await page.goto("./");
  await openPictures(page);
  await page.getByTestId("voice-missions").getByRole("button", { name }).click();
  await page.getByLabel(/Твоя відповідь фінською \(без підказок\)/).fill(first);
  await page.getByRole("button", { name: "Готово" }).click();
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await page.getByLabel(/без фото й підказок/).fill(transfer);
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Збережено на цьому пристрої без оцінки/)).toBeVisible();
}

test("voice mission recall (spaced retrieval, MEM-01): on the day its Finnish later task names, the mission comes back without photo, recording, model or earlier answer; ungraded, once; the earlier text only after saving", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-01T10:00:00") });
  await finishVoice(page, /Магазин: попросити повторити/, "Anteeksi, en ymmärrä.", "Anteeksi, voitko sanoa pysäkin nimen uudelleen?");
  // «Kerro viikon päästä …» names a week, so the app names the day instead of «на інший день».
  await expect(page.getByTestId("voice-later")).toContainText("Ще раз, з пам'яті — через 7 днів (08.12.2026):");
  await expect(page.getByTestId("voice-later")).toContainText("Kerro viikon päästä ilman mallia, miten pyydät puhumaan hitaammin.");
  await expect(page.getByTestId("voice-later")).toContainText("Нагадувань поза застосунком не буде.");
  await page.getByRole("button", { name: "До списку фото-місій" }).click();
  await expect(page.getByTestId("voice-recalls-due")).toHaveCount(0);
  await expect(page.getByTestId("voice-missions").getByRole("button", { name: /Магазин: попросити повторити/ }))
    .toContainText("уже пройдено · з пам'яті — через 7 днів (08.12.2026)");
  await page.goto("./");
  await expect(page.getByRole("button", { name: /Відпові(сти|дай) з пам'яті/ })).toHaveCount(0);           // nothing before the day
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByTestId("next-review")).toContainText("Наступне повторення — через 7 днів (08.12.2026): 1 завдання.");

  await page.clock.setFixedTime(new Date("2026-12-08T09:00:00"));
  await page.goto("./");
  // Day 7 is also the writing skill's delayed check, which comes first; the recall is the next step of the day.
  const today = page.locator(".today");
  await expect(today.locator(".today-title")).toContainText("відкладена перевірка");
  // «why now» names the day and the skill, not «7, 14 or 30 days»
  await expect(today.locator(".today-why")).toHaveText("Чому зараз: настав 7-й день після початку практики — письмо. Так видно, що справді залишилося в пам'яті.");
  const recallStep = today.getByRole("list", { name: "Також на сьогодні" }).getByRole("listitem").filter({ hasText: "з живим голосом" });
  await expect(recallStep).toContainText("Відповідай з пам'яті, без фото, запису й зразка: 1 фото-місія з живим голосом.");
  await tileSays(page, "nav-pictures", "Фото-місії · з пам'яті сьогодні: 1");
  await recallStep.getByRole("button").click();
  const due = page.getByTestId("voice-recalls-due");
  await expect(due).toContainText("місію пройдено 01.12.2026 · відповісти з пам'яті");
  await due.getByRole("button", { name: /Магазин: попросити повторити/ }).click();
  await expect(page.getByText("Голос і фото · з пам'яті · Говоріння")).toBeVisible();
  await expect(page.getByTestId("voice-recall-when")).toContainText("Місію пройдено 01.12.2026 — 7 днів тому.");
  await expect(page.locator(".prompt[lang=fi]")).toHaveText("Kerro viikon päästä ilman mallia, miten pyydät puhumaan hitaammin.");
  // From memory: no photo, no recording, no model, not even the learner's own earlier texts.
  await expect(page.locator("audio")).toHaveCount(0);
  await expect(page.locator("img")).toHaveCount(1);                                               // only the brand mark
  await expect(page.getByText(/Voisitko sanoa uudelleen|pysäkin nimen|Anteeksi, en ymmärrä/)).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Зберегти" }).click();
  await expect(page.getByRole("alert")).toContainText("Спершу напиши");
  await page.getByLabel(/Скажи вголос і запиши/).fill("Voitko puhua");
  await page.reload();                                                                             // a break keeps the text
  await openTile(page, "nav-pictures");
  await expect(page.getByTestId("voice-recalls-due")).toContainText("незавершена відповідь — продовжиться");
  await page.getByTestId("voice-recalls-due").getByRole("button", { name: /Магазин: попросити повторити/ }).click();
  await expect(page.getByTestId("voice-recall-restored")).toBeVisible();
  await expect(page.getByLabel(/Скажи вголос і запиши/)).toHaveValue("Voitko puhua");
  await page.getByLabel(/Скажи вголос і запиши/).fill("Voitko puhua hitaammin, kiitos?");
  await page.getByRole("button", { name: "Зберегти" }).click();
  await expect(page.getByTestId("voice-recall-saved")).toContainText("без оцінки");
  await expect(page.getByTestId("voice-recall-now")).toHaveText("Voitko puhua hitaammin, kiitos?");
  await expect(page.getByText(/одразу після фото й запису/)).toBeVisible();
  await expect(page.getByTestId("voice-recall-earlier")).toHaveText("Anteeksi, voitko sanoa pysäkin nimen uudelleen?");
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "До списку фото-місій" }).click();
  await expect(page.getByTestId("voice-recalls-due")).toHaveCount(0);                              // once only
  await unfoldPictures(page);
  await expect(page.getByTestId("voice-missions").getByRole("button", { name: /Магазин: попросити повторити/ }))
    .toContainText("уже пройдено · з пам'яті — зроблено");
  await page.reload();
  await expect(page.getByRole("button", { name: /Відпові(сти|дай) з пам'яті/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByTestId("skill-totals").locator("> li").filter({ has: page.locator("strong", { hasText: /^Говоріння$/ }) })).toContainText("1 без оцінки");
  await expect(page.getByTestId("skill-totals").locator("> li").filter({ has: page.locator("strong", { hasText: /^Письмо$/ }) })).toContainText("2 без оцінки");
});

test("voice mission recall in «План заняття»: the review block names a live-voice mission; «Почати» opens the recall itself; saving it marks the block done", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-01T10:00:00") });
  await finishVoice(page, /Ринок: числа й ціни/, "Kaksi euroa.", "Paljonko omenat maksavat?");
  await expect(page.getByTestId("voice-later")).toContainText("Ще раз, з пам'яті — завтра (02.12.2026):");   // «Keksi huomenna …»
  await page.clock.setFixedTime(new Date("2026-12-02T09:00:00"));
  await page.goto("./");
  await expect(page.locator(".today")).toBeVisible();
  await page.getByRole("group", { name: "Або склади план заняття:" }).getByRole("button", { name: "10 хв" }).click();
  const review = page.getByTestId("plan-block").filter({ hasText: "Повторення" });
  await expect(review).toContainText("Повтори: відповідь з пам'яті — 1");
  await expect(review).toContainText("настав день, який назвало завдання місії з живим голосом");
  await review.getByRole("button", { name: "Почати" }).click();
  await expect(page.getByTestId("voice-recall-when")).toContainText("1 день тому");               // straight into the recall, not the list
  await page.getByLabel(/Скажи вголос і запиши/).fill("Haluaisin ostaa kolme kurkkua. Paljonko ne maksavat?");
  await page.getByRole("button", { name: "Зберегти" }).click();
  await expect(page.getByTestId("voice-recall-saved")).toBeVisible();
  await page.getByRole("button", { name: "До списку фото-місій" }).click();
  await page.getByRole("button", { name: "На головну" }).click();
  await expect(page.getByTestId("plan-block").filter({ hasText: "Повторення" })).toHaveAttribute("data-done", "yes");
});

test("a voice mission lives in its place: «Магазини та послуги» lists it with its level and opens it; the own answers open the door without any YKI map cell; on the named day the same row opens the recall", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-01T10:00:00") });
  await page.goto("./");
  await openLearnPage(page);
  await expect(page.getByTestId("place-services")).toHaveAttribute("data-door", "closed");
  await openTile(page, "place-services");
  await allQuests(page);
  const row = () => page.getByTestId("place-quests").getByRole("button", { name: /Голос і фото A1\.3 · Ринок: числа й ціни/ });
  await expect(row()).toContainText("ще не пробував(ла)");
  await expect((await allQuests(page)).getByRole("button", { name: /Фото-місія A1\.3 · Ринкова площа Турку/ })).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await row().click();
  await expect(page.getByRole("heading", { name: "Послухай і відповідай" })).toBeVisible();             // straight into the mission
  await page.getByLabel(/Твоя відповідь фінською \(без підказок\)/).fill("Kaksi euroa.");
  await page.getByRole("button", { name: "Готово" }).click();
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await page.getByLabel(/без фото й підказок/).fill("Paljonko omenat maksavat?");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Збережено на цьому пристрої без оцінки/)).toBeVisible();
  await page.goto("./");
  await openLearnPage(page);
  const tile = page.getByTestId("place-services");
  await expect(tile).toHaveAttribute("data-door", "open");
  await expect(tile).toContainText("ключів: 0 · спроб фінською: 2");                                    // own answers, never keys
  await page.locator("header .brand").click();
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByTestId("yki-map-summary")).toContainText("Спробувано поєднань тема-навичка: 0 з");  // no YKI cell from an A1.3 mission
  await page.goto("./");
  await openTile(page, "place-services");
  await allQuests(page);
  await expect(page.getByTestId("place-door")).toContainText("відчинені");
  await expect(row()).toContainText("ти вже пробував(ла) · з пам'яті — завтра (02.12.2026)");          // «Keksi huomenna …»
  await page.clock.setFixedTime(new Date("2026-12-02T09:00:00"));
  await page.goto("./");
  await openTile(page, "place-services");
  await allQuests(page);
  await expect(row()).toContainText("сьогодні — з пам'яті, без фото, запису й зразка");
  await row().click();
  await expect(page.getByTestId("voice-recall-when")).toContainText("Місію пройдено 01.12.2026 — 1 день тому.");
  await expect(page.locator("audio")).toHaveCount(0);
  await expect(page.locator("img")).toHaveCount(1);                                                     // only the brand mark: no photo
});

test("search round 19.12.2026 (CURATED-10): a new open-licensed photo lives in its life place with its own mission — author and licence shown, no draft note, the row title does not give the first answer away", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "place-health");
  await allQuests(page);
  const list = await allQuests(page);
  await expect(list.getByRole("button", { name: /Фото-місія B1\.1 · Біля входу до лікарні/ })).toBeVisible();     // päivystys
  const row = list.getByRole("button", { name: /Фото-місія A2\.2 · Вітрина на вулиці/ });                       // not «Аптека»: the task asks what shop it is
  await row.click();
  await expect(page.getByRole("heading", { name: "Що на фото?" })).toBeVisible();
  await expect(page.locator("main img").first()).toHaveAttribute("alt", /APTEEKKI/);
  await expect(page.locator("main figure")).toContainText("Estormiz");
  await expect(page.getByRole("link", { name: "CC0" })).toHaveAttribute("href", "https://creativecommons.org/publicdomain/zero/1.0/");
  await expect(page.locator("main")).not.toContainText("Чернетка");                                     // checked by a separate AI editor
  await expect(page.getByText(/Sieltä voi ostaa lääkkeitä/)).toHaveCount(0);                            // models only after the own answer
  expect(await serious(page)).toEqual([]);
  await page.getByLabel(/Твоя відповідь фінською \(без підказок\)/).fill("Se on apteekki.");
  await page.getByRole("button", { name: "Готово" }).click();
  await expect(page.getByText(/Sieltä voi ostaa lääkkeitä/)).toBeVisible();
});

test("Kielibuusti transport: local audio, publisher examples and credit only after first answer, then source-free transfer", async ({ page }) => {
  await page.goto("./");
  await openPictures(page);
  await page.getByRole("button", { name: /Поїздка на роботу: розмова/ }).click();
  const audio = page.getByTestId("voice-source").locator("audio");
  await expect(audio).toHaveAttribute("src", /julkiset-1/);
  await expect(page.getByTestId("publisher-script-credit")).toHaveCount(0);
  await expect(page.getByText("Onks sulla kuukausilippu?")).toHaveCount(0);
  await page.getByLabel(/Твоя відповідь фінською \(без підказок\)/).fill("He puhuvat työmatkasta.");
  await page.getByRole("button", { name: "Готово" }).click();
  await expect(page.getByText("Onks sulla kuukausilippu?")).toBeVisible();
  await expect(page.getByTestId("publisher-script-credit")).toContainText("Emmi Pollari");
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await expect(page.locator("audio")).toHaveCount(0);
  await expect(page.getByTestId("publisher-script-credit")).toHaveCount(0);
  await expect(page.getByText("Onks sulla kuukausilippu?")).toHaveCount(0);
});

test("Kielibuusti outdoors: B1 local voice and real Finnish photo, licensed publisher model after first answer, source hidden in transfer", async ({ page }) => {
  await page.goto("./");
  await openPictures(page);
  await page.getByRole("button", { name: /Невимушена розмова: погода/ }).click();
  await expect(page.getByRole("img", { name: /Aidattu koirapuisto/ })).toBeVisible();
  await expect(page.getByTestId("voice-source").locator("audio")).toHaveAttribute("src", /koirasuomea-3/);
  await expect(page.getByTestId("publisher-script-credit")).toHaveCount(0);
  await expect(page.getByText("Taitaa olla vielä pentu?")).toHaveCount(0);
  await page.getByLabel(/Твоя відповідь фінською \(без підказок\)/).fill("He puhuvat säästä ja koirista.");
  await page.getByRole("button", { name: "Готово" }).click();
  await expect(page.getByText("Taitaa olla vielä pentu?")).toBeVisible();
  await expect(page.getByTestId("publisher-script-credit")).toContainText("Taija Udd");
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await expect(page.locator("main audio")).toHaveCount(0);
  await expect(page.getByRole("img", { name: /Aidattu koirapuisto/ })).toHaveCount(0);
  await expect(page.getByText("Taitaa olla vielä pentu?")).toHaveCount(0);
});

test("everyday intake: a locally bundled Commons phrase and photo offer original examples only after first answer", async ({ page }) => {
  await page.goto("./");
  await openPictures(page);
  await page.getByRole("button", { name: /Каса: запитання про ціну/ }).click();
  await expect(page.getByRole("img", { name: /Ruokakaupan kassalinja/ })).toBeVisible();
  const audio = page.getByTestId("voice-source").locator("audio");
  await expect(audio).toHaveAttribute("src", /kuinka-paljon-2026/);
  await expect(page.getByText("Kuinka paljon tämä maksaa?")).toHaveCount(0);
  await page.getByLabel(/Твоя відповідь фінською \(без підказок\)/).fill("Paljonko omena maksaa?");
  await page.getByRole("button", { name: "Готово" }).click();
  await expect(page.getByText("Kuinka paljon tämä maksaa?")).toBeVisible();
  await expect(page.getByTestId("publisher-script-credit")).toHaveCount(0);
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await expect(page.locator("main audio")).toHaveCount(0);
  await expect(page.getByRole("img", { name: /Ruokakaupan kassalinja/ })).toHaveCount(0);
});

test("photo missions by level: one level open with its next three rows, the others one line each; back from a folded row its level is open and the row has the focus", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-pictures");
  const list = page.getByTestId("photo-missions"), level = page.getByTestId("photo-missions-A2.2");
  await expect(list.locator(":scope > details")).toHaveCount(6);
  await expect(list.locator(":scope > details[open]")).toHaveCount(1);
  await expect(page.getByTestId("photo-missions-A1.3").getByRole("listitem")).toHaveCount(3);
  await expect(page.getByTestId("photo-situations").locator(":scope > details[open]")).toHaveCount(1);
  await level.locator("summary").first().click();
  await expect(level.getByRole("listitem")).toHaveCount(3);
  await level.locator("details > summary").click();
  const last = level.getByRole("button").last();
  const title = (await last.locator("span").textContent())!;
  await last.click();
  await expect(level).toHaveCount(0);
  await page.getByLabel(/Твоя відповідь фінською/).fill("Tämä on paikka.");
  await page.getByRole("button", { name: "Відкинути чернетку" }).click();
  await page.getByRole("button", { name: "Так, відкинути" }).click();
  await expect(level.getByRole("button", { name: title })).toBeFocused();
  await expect(level.getByRole("button", { name: title })).toBeInViewport();
  expect(await serious(page)).toEqual([]);
});

test("IV-REQ-06 another photo after a week: the place comes back with a photo never described, first alone; at the end the learner's own two descriptions stand side by side, ungraded; the week then starts again", async ({ page }) => {
  const finish = async (own: string, next: string) => {
    await page.getByLabel(/Твоя відповідь фінською \(без підказок\)/).fill(own);
    await page.getByRole("button", { name: "Готово" }).click();
    await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
    await page.getByLabel(/без фото й підказок/).fill(next);
    await page.getByRole("button", { name: "Зберегти й завершити" }).click();
    await expect(page.getByText(/Збережено на цьому пристрої без оцінки/)).toBeVisible();
  };
  await page.clock.install({ time: new Date("2026-12-01T10:00:00") });
  await page.goto("./");
  await openPictures(page);
  await expect(page.getByTestId("photo-repeats-due")).toHaveCount(0);
  await page.getByRole("button", { name: /Ринкова площа Турку/ }).click();
  await finish("Tässä on tori ja ihmisiä.", "Anteeksi, paljonko yksi omena maksaa?");
  await expect(page.getByTestId("two-descriptions")).toHaveCount(0);                       // nothing earlier to compare with

  await page.clock.setFixedTime(new Date("2026-12-07T09:00:00"));                          // six days: not yet, and Progress names the day
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByTestId("next-review")).toContainText("Наступне повторення — завтра (08.12.2026)");

  await page.clock.setFixedTime(new Date("2026-12-08T09:00:00"));
  await page.goto("./");
  await expect(page.locator(".today")).toContainText("Опиши нове фото:");
  await openPictures(page);
  const due = page.getByTestId("photo-repeats-due");
  await expect(due.getByRole("button")).toHaveCount(1);
  await expect(due.getByRole("button")).toContainText(/A1\.3 · тиждень тому: Ринкова площа Турку/);
  expect(await serious(page)).toEqual([]);
  await due.getByRole("button").click();
  await expect(page.getByRole("heading", { name: "Що на фото?" })).toBeVisible();
  await expect(page.getByText("Tässä on tori ja ihmisiä.")).toHaveCount(0);                // the earlier text waits for the end
  await expect(page.getByRole("img", { name: /Turun kauppatori/ })).toHaveCount(0);
  await finish("Kuvassa on kauppa. Ihmiset ostavat ruokaa.", "Anteeksi, missä maito on?");
  const two = page.getByTestId("two-descriptions");
  await expect(two.getByRole("heading", { level: 3 })).toHaveText(["7 днів тому", "Сьогодні"]);
  await expect(two.locator(".own-description")).toHaveText(["Tässä on tori ja ihmisiä.", "Kuvassa on kauppa. Ihmiset ostavat ruokaa."]);
  await expect(two.getByRole("img")).toHaveCount(2);
  await expect(two).not.toContainText(/краще|бал|рівень/i);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "До списку фото-місій" }).click();
  await expect(page.getByTestId("photo-repeats-due")).toHaveCount(0);                      // done: the next one is a week away
});
