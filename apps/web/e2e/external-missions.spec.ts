import AxeBuilder from "@axe-core/playwright";
import { allQuests } from "./helpers.ts";
import { expect, test } from "./fixtures";

const serious = async (page: import("@playwright/test").Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);

test("external mission (CURATED-09): the publisher's audio index first; own words; the teacher answer page only after; a new situation; nothing scored", async ({ page }) => {
  await page.goto("./");
  await page.getByTestId("nav-external").click();
  await expect(page.getByRole("button", { name: /Kurssivaraus/ })).toBeVisible();
  expect(await page.locator("section ul.choices > li").count()).toBe(87);                         // 27 publisher missions + 60 video missions
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: /Kurssivaraus/ }).click();
  const source = page.getByTestId("ext-source");
  await expect(source).toHaveAttribute("href", "https://www.oph.fi/fi/oppimateriaali/paivaa/aanitteet");
  await expect(source).toHaveAttribute("rel", "noopener noreferrer");
  await expect(page.locator('a[href*="opettajan-aineistot"]')).toHaveCount(0);                     // teacher answers held back
  await expect(page.locator("audio, video, iframe, embed")).toHaveCount(0);                         // nothing embedded
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByRole("alert")).toContainText("Спершу напиши");
  await page.getByLabel(/Твоя відповідь фінською/).fill("Asiakas haluaa varata paikan kurssilta.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByTestId("ext-reflection")).toBeVisible();
  await expect(page.getByTestId("ext-teacher-page").getByRole("link")).toHaveAttribute("href", /opettajan-aineistot/);
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await expect(page.getByTestId("ext-source")).toHaveCount(0);
  await page.getByLabel(/Скажи вголос/).fill("Hei! Verkkolomake ei toimi. Voitteko auttaa?");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Місію збережено на цьому пристрої — без оцінки/)).toBeVisible();
  await expect(page.getByTestId("ext-later")).toBeVisible();
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.locator(".skill-lines li", { hasText: "Аудіювання" })).toContainText("1 без оцінки");
});

test("video mission (CURATED-10): a YouTube video in its life place — opened only as a link, own answer about what was heard first, self-check after, a new situation without the video, a recall in a week; nothing scored", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-01T10:00:00") });
  await page.goto("./");
  await page.getByTestId("place-housing").click();
  await allQuests(page);
  const row = (await allQuests(page)).getByRole("button", { name: /Місія з джерелом · Kuuntelu \(B1\/B2\): Asumiskustannukset/ });
  await expect(row).toBeVisible();
  await row.click();
  const source = page.getByTestId("ext-source");
  await expect(source).toHaveText("Відкрити відео на YouTube ↗");
  expect(await source.evaluate(a => getComputedStyle(a).display)).toBe("inline-block");              // one box on a phone, not two pieces
  await expect(source).toHaveAttribute("href", /^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/);
  await expect(source).toHaveAttribute("target", "_blank");
  await expect(page.locator("audio, video, iframe, embed")).toHaveCount(0);                         // link only, never embedded
  await expect(page.getByText(/Відео відкривається на YouTube у новій вкладці/)).toBeVisible();
  await expect(page.getByText("Чернетка", { exact: false })).toHaveCount(0);                        // editor-checked, like every learner text
  await expect(page.getByTestId("ext-reflection")).toHaveCount(0);                                  // the self-check comes after the own answer
  expect(await serious(page)).toEqual([]);
  await page.getByLabel(/Твоя відповідь фінською/).fill("Videossa puhutaan vuokrasta, sähköstä ja vedestä.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByTestId("ext-reflection")).toContainText("Подивися відео ще раз");
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await expect(page.getByTestId("ext-source")).toHaveCount(0);                                      // the new situation has no video
  await expect(page.locator(".prompt[lang=fi]")).toContainText("Ystäväsi muuttaa");
  await page.getByLabel(/Скажи вголос/).fill("Vuokran lisäksi maksat sähköstä, vedestä ja kotivakuutuksesta.");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Місію збережено на цьому пристрої — без оцінки/)).toBeVisible();
  await expect(page.getByTestId("ext-later")).toContainText("через 7 днів");
  expect(await page.locator("main").innerText()).not.toMatch(/\d\s*%|бал:|рівень B/);
  await page.goto("./");
  await page.getByTestId("place-housing").click();
  await allQuests(page);
  await expect(row).toContainText("з пам'яті — через 7 днів (08.12.2026)");
});

test("video mission: a video that does not open ends the mission honestly — said in its own words, nothing saved", async ({ page }) => {
  await page.goto("./");
  await page.getByTestId("nav-external").click();
  await page.getByRole("list", { name: /Відео на YouTube/ }).getByRole("button", { name: /Työvuoron vaihtaminen/ }).click();
  await page.getByRole("button", { name: "Відео не відкривається" }).click();
  await expect(page.getByTestId("ext-not-found")).toContainText("Відео на YouTube іноді прибирають");
});

test("video mission (chapters and time codes): a long video names its part with player times; the link opens at that part, before and after the own answer", async ({ page }) => {
  await page.goto("./");
  await page.getByTestId("nav-external").click();
  await page.getByRole("list", { name: /Відео на YouTube/ }).getByRole("button", { name: /Yhteisöllisyys Suomessa/ }).click();
  await expect(page.getByTestId("ext-segment")).toHaveText("Дивись лише розділ «Maaseutu ja Helsinki»: 7:32–10:00. Посилання відкриває відео одразу з 7:32.");
  await expect(page.getByTestId("ext-segment").locator("span[lang=fi]")).toHaveText("«Maaseutu ja Helsinki»");
  await expect(page.getByTestId("ext-source")).toHaveAttribute("href", "https://www.youtube.com/watch?v=dKVH9RdVWe4&t=452s");
  await expect(page.locator(".prompt")).toContainText("Katso jakso «Maaseutu ja Helsinki»");
  await page.getByLabel(/Твоя відповідь фінською/).fill("Maalla naapurit tuntevat toisensa.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  // The self-check asks to watch again: the same part and the same link are right there, no going back.
  await expect(page.getByTestId("ext-reflection")).toBeVisible();
  await expect(page.getByTestId("ext-segment")).toContainText("7:32–10:00");
  await expect(page.getByTestId("ext-source-again")).toHaveAttribute("href", "https://www.youtube.com/watch?v=dKVH9RdVWe4&t=452s");
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: /Далі: нова ситуація/ }).click();
  await expect(page.getByTestId("ext-source-again")).toHaveCount(0);                            // the new situation has no video
  await expect(page.getByTestId("ext-segment")).toHaveCount(0);
});

test("external mission (CURATED-09): a track that cannot be found ends the mission honestly — nothing saved, nothing invented", async ({ page }) => {
  await page.goto("./");
  await page.getByTestId("nav-external").click();
  await page.getByRole("button", { name: /Kurssivaraus/ }).click();
  await page.getByRole("button", { name: "Не можу знайти запис чи матеріал" }).click();
  await expect(page.getByTestId("ext-not-found")).toContainText("нічого не збережено");
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.locator(".skill-lines li", { hasText: "Аудіювання" })).not.toContainText("без оцінки");
});

test("external missions in their places (docs/29 queue 10): a place lists its source missions; one opens straight into that mission; a done mission says so in its place", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-01T10:00:00") });
  await page.goto("./");
  await page.getByTestId("place-health").click();
  await allQuests(page);
  const quests = await allQuests(page);
  const mission = quests.getByRole("button", { name: /Місія з джерелом · Terveyskeskuksessa/ });
  await expect(mission).toContainText("ще не пробував(ла)");
  await expect(quests.getByRole("button", { name: /Місія з джерелом/ })).toHaveCount(13);      // six publisher + seven video missions
  await mission.click();
  await expect(page.getByTestId("ext-source")).toBeVisible();                                    // straight into the mission
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Terveyskeskuksessa");
  await page.getByLabel(/Твоя відповідь фінською/).fill("Potilas varaa ajan lääkärille.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: /Далі/ }).first().click();
  await page.getByLabel(/фінською/).fill("Soitan terveyskeskukseen ja kysyn aikaa.");
  await page.getByRole("button", { name: /Зберегти/ }).click();
  await expect(page.getByText(/Місію збережено на цьому пристрої — без оцінки/)).toBeVisible();
  await page.goto("./");
  await page.getByTestId("place-health").click();
  await allQuests(page);
  const done = () => page.getByTestId("place-quests").getByRole("button", { name: /Місія з джерелом · Terveyskeskuksessa/ });
  // «Kerro seuraavalla viikolla …»: the place names the day of the own recall …
  await expect(done()).toContainText("ти вже пробував(ла) · з пам'яті — через 7 днів (08.12.2026)");
  expect(await serious(page)).toEqual([]);
  // … and on that day the same row opens the recall itself, not the source mission again.
  await page.clock.setFixedTime(new Date("2026-12-08T09:00:00"));
  await page.goto("./");
  await page.getByTestId("place-health").click();
  await allQuests(page);
  await expect(done()).toContainText("сьогодні — з пам'яті, без зразка");
  await done().click();
  await expect(page.getByTestId("ext-recall-when")).toContainText("Місію пройдено 01.12.2026 — 7 днів тому.");
  await expect(page.getByTestId("ext-source")).toHaveCount(0);
});

test("pause and resume (COG-11): an unfinished external mission keeps the own answer after a reload; the teacher page stays after-only; «not found» keeps nothing", async ({ page }) => {
  await page.goto("./");
  await page.getByTestId("nav-external").click();
  await page.getByRole("button", { name: /Kurssivaraus/ }).click();
  await page.getByLabel(/Твоя відповідь фінською/).fill("Asiakas haluaa varata paikan.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByTestId("ext-reflection")).toBeVisible();
  await page.reload();
  await page.getByTestId("nav-external").click();
  await expect(page.getByRole("button", { name: /Kurssivaraus/ })).toContainText("незавершена — продовжиться з того самого місця");
  await page.getByRole("button", { name: /Kurssivaraus/ }).click();
  await expect(page.getByTestId("lesson-restored")).toBeVisible();
  await expect(page.getByTestId("ext-reflection")).toBeVisible();                                     // the same step
  await expect(page.getByText("Asiakas haluaa varata paikan.")).toBeVisible();                        // the own answer, unchanged
  await expect(page.getByLabel(/Твоя відповідь фінською/)).toHaveCount(0);                           // not asked again
  await page.goto("./");
  await page.getByTestId("nav-external").click();
  await page.getByRole("button", { name: /Terveyskeskuksessa/ }).click();
  await page.getByRole("button", { name: /Не можу знайти/ }).click();
  const drafts = await page.evaluate(() => JSON.parse(localStorage.getItem("hospodar-yki:web:external-drafts:v1") ?? "{}"));
  expect(Object.keys(drafts)).toEqual(["oph-everyday-course-booking"]);                              // «not found» left nothing
});

test("external mission list: each row says the situation in Ukrainian; a group of one publisher names it once, not in every row", async ({ page }) => {
  await page.goto("./");
  await page.getByTestId("nav-external").click();
  const row = page.getByRole("button", { name: /^Kurssivaraus/ });
  await expect(row).toContainText("запис на курс");
  await expect(row).not.toContainText("Слухання");
  await expect(row).not.toContainText("Opetushallitus");                                            // said once under the heading
  const oph = page.getByRole("region", { name: /Päivää!/ });
  await expect(oph.getByText(/^Видавець: Opetushallitus/)).toHaveCount(1);
  const mixed = page.getByRole("list", { name: /VIERKO/ });
  await expect(mixed.getByRole("button", { name: /^Arkisen äänitteen pääajatus/ })).toContainText("Opetushallitus");   // mixed group keeps it per row
  await expect(mixed.getByRole("button", { name: /^Arkisen äänitteen pääajatus/ })).toContainText("головна думка побутового запису");
  expect(await page.locator("section ul.choices > li .choice-uk").count()).toBe(87);
  const email = page.getByRole("button", { name: /^Asiakaspalvelun yhteydenottoviesti/ });               // «Kirjoita noin 70 sanan viesti…»
  await expect(email).toContainText("Письмо · джерело: запис");
  await expect(email).not.toContainText("Аудіювання");
  await email.click();
  await expect(page.getByText(/Місія із зовнішнім джерелом · Письмо · джерело: запис/)).toBeVisible();
});

/** Finish «Kurssivaraus» on 01.12.2026 (its later task: «Muodosta kolmen päivän päästä …» = 3 days). */
async function finishKurssivaraus(page: import("@playwright/test").Page) {
  await page.clock.install({ time: new Date("2026-12-01T10:00:00") });
  await page.goto("./");
  await page.getByTestId("nav-external").click();
  await page.getByRole("button", { name: /Kurssivaraus/ }).click();
  await page.getByLabel(/Твоя відповідь фінською/).fill("Asiakas haluaa varata paikan kurssilta.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await page.getByLabel(/Скажи вголос/).fill("Hei! Verkkolomake ei toimi. Voitteko auttaa?");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Місію збережено на цьому пристрої — без оцінки/)).toBeVisible();
}

test("external recall (spaced retrieval, MEM-01): on the day the task names, the mission comes back without source, model or earlier answer; ungraded, once; the earlier text only after saving", async ({ page }) => {
  await finishKurssivaraus(page);
  // «Muodosta kolmen päivän päästä …» — the task names three days, so the app says the day instead of «через кілька днів».
  await expect(page.getByTestId("ext-later")).toContainText("Відповісти ще раз, з пам'яті — через 3 дні (04.12.2026)");
  await page.getByRole("button", { name: "До списку місій" }).click();
  await expect(page.getByTestId("ext-recalls-due")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Kurssivaraus/ })).toContainText("уже пройдено · без зразка — через 3 дні (04.12.2026)");
  await page.goto("./");
  await expect(page.getByRole("button", { name: "Відповісти з пам'яті" })).toHaveCount(0);           // nothing before the day
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByTestId("next-review")).toContainText("Наступне повторення — через 3 дні (04.12.2026): 1 завдання.");

  await page.clock.setFixedTime(new Date("2026-12-04T09:00:00"));
  await page.goto("./");
  await expect(page.locator(".today-title")).toContainText("Відповідай з пам'яті, без джерела й зразка: 1 місія із зовнішнім джерелом.");
  await page.getByRole("button", { name: "Мій прогрес" }).click();                                 // progress no longer says «nothing today»
  await expect(page.getByTestId("next-review")).toHaveCount(0);
  await page.getByRole("button", { name: "Відповісти з пам'яті: 1 місія із зовнішнім джерелом" }).click();
  await page.getByTestId("ext-recalls-due").getByRole("button", { name: /Kurssivaraus/ }).click();
  await expect(page.getByTestId("ext-recall-when")).toContainText("Місію пройдено 01.12.2026 — 3 дні тому.");
  await expect(page.locator(".prompt[lang=fi]")).toHaveText("Muodosta kolmen päivän päästä uusi ilmoittautumiskysymys ilman mallia.");
  // From memory: no source link, no teacher page, no model, not even the learner's own earlier texts.
  await expect(page.getByTestId("ext-source")).toHaveCount(0);
  await expect(page.locator('a[href*="oph.fi"]')).toHaveCount(0);
  await expect(page.getByText(/Verkkolomake ei toimi|varata paikan/)).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Зберегти" }).click();
  await expect(page.getByRole("alert")).toContainText("Спершу напиши");
  await page.getByLabel(/Скажи вголос і запиши/).fill("Voinko vielä ilmoittautua");
  await page.reload();                                                                             // a break keeps the text
  await page.getByTestId("nav-external").click();
  await expect(page.getByTestId("ext-recalls-due")).toContainText("незавершена відповідь — продовжиться");
  await page.getByTestId("ext-recalls-due").getByRole("button", { name: /Kurssivaraus/ }).click();
  await expect(page.getByTestId("ext-recall-restored")).toBeVisible();
  await expect(page.getByLabel(/Скажи вголос і запиши/)).toHaveValue("Voinko vielä ilmoittautua");
  await page.getByLabel(/Скажи вголос і запиши/).fill("Voinko vielä ilmoittautua iltakurssille? Mitä kurssi maksaa?");
  await page.getByRole("button", { name: "Зберегти" }).click();
  await expect(page.getByTestId("ext-recall-saved")).toContainText("без оцінки");
  await expect(page.getByTestId("ext-recall-now")).toHaveText("Voinko vielä ilmoittautua iltakurssille? Mitä kurssi maksaa?");
  await expect(page.getByTestId("ext-recall-earlier")).toHaveText("Hei! Verkkolomake ei toimi. Voitteko auttaa?");
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "До списку місій" }).click();
  await expect(page.getByTestId("ext-recalls-due")).toHaveCount(0);                                // once only
  await expect(page.getByRole("button", { name: /Kurssivaraus/ })).toContainText("уже пройдено · з пам'яті — зроблено");
  await page.reload();
  await expect(page.getByRole("button", { name: "Відповісти з пам'яті" })).toHaveCount(0);
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.locator(".skill-lines li", { hasText: "Говоріння" })).toContainText("2 без оцінки");
});

test("external recall in «План заняття»: the review block names it after grammar; «Почати» opens the recall itself; saving it marks the block done", async ({ page }) => {
  await finishKurssivaraus(page);
  await page.clock.setFixedTime(new Date("2026-12-04T09:00:00"));
  await page.goto("./");
  await expect(page.locator(".today")).toBeVisible();
  await page.getByRole("group", { name: "Або склади план заняття:" }).getByRole("button", { name: "10 хв" }).click();
  const review = page.getByTestId("plan-block").filter({ hasText: "Повторення" });
  await expect(review).toContainText("Повтори: відповідь з пам'яті — 1");
  await expect(review).toContainText("настав день, який назвало завдання місії із зовнішнім джерелом");
  await review.getByRole("button", { name: "Почати" }).click();
  await expect(page.getByTestId("ext-recall-when")).toContainText("3 дні тому");                // straight into the recall, not the list
  await page.getByLabel(/Скажи вголос і запиши/).fill("Voinko vielä ilmoittautua iltakurssille?");
  await page.getByRole("button", { name: "Зберегти" }).click();
  await expect(page.getByTestId("ext-recall-saved")).toBeVisible();
  await page.getByRole("button", { name: "До списку місій" }).click();
  await page.getByRole("button", { name: "На головну" }).click();
  await expect(page.getByTestId("plan-block").filter({ hasText: "Повторення" })).toHaveAttribute("data-done", "yes");
});

test("everyday intake: remote-work mission opens the publisher chapter as a link and hides it on transfer", async ({ page }) => {
  await page.goto("./");
  await page.getByTestId("place-work").click();
  await allQuests(page);
  await (await allQuests(page)).getByRole("button", { name: /Місія з джерелом · Etätyöstä sopiminen/ }).click();
  await expect(page.getByTestId("ext-source")).toHaveAttribute("href", "https://www.youtube.com/watch?v=Pr8vZqbZI1w&t=875s");
  await expect(page.getByTestId("ext-segment")).toContainText("14:35–15:52");
  await expect(page.locator("iframe, video, audio")).toHaveCount(0);
  await expect(page.getByTestId("ext-reflection")).toHaveCount(0);
  await page.getByLabel(/Твоя відповідь фінською/).fill("Työntekijä kysyy etätyöstä.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByTestId("ext-reflection")).toBeVisible();
  await page.getByRole("button", { name: /Далі: нова ситуація/ }).click();
  await expect(page.getByTestId("ext-source-again")).toHaveCount(0);
  await expect(page.getByTestId("ext-segment")).toHaveCount(0);
});
