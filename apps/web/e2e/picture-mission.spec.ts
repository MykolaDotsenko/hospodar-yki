import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";

const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);

test("IV-REQ-06 picture mission: unassisted first, models + Ukrainian gloss only after, transfer without photo or translation; ungraded", async ({ page }) => {
  await page.goto("./");
  await page.getByTestId("nav-pictures").click();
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
  await expect(page.getByText(/Що на фото, українською \(лише на цьому кроці\): Ринкова площа Турку просто неба\./)).toBeVisible();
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
  await expect(page.locator(".skill-lines li").filter({ has: page.locator("strong", { hasText: /^Письмо$/ }) })).toContainText("2 без оцінки");
});

test("wide screen (IV2-10): the photo on the left stays in view while the learner writes about it on the right; a phone keeps one column without sideways scroll", async ({ page, browser }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("./");
  await page.getByTestId("nav-pictures").click();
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

  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, baseURL: test.info().project.use.baseURL });
  const ph = await phone.newPage();                                                          // a fresh learner, no draft
  await ph.goto("./");
  await ph.getByTestId("nav-pictures").click();
  await ph.getByRole("button", { name: /Ринкова площа Турку/ }).click();
  const [q, g] = [await ph.getByRole("img", { name: /Turun kauppatori/ }).boundingBox(), await ph.getByLabel(/Твоя відповідь фінською/).boundingBox()];
  expect(g!.y).toBeGreaterThan(q!.y + q!.height);                                            // stacked
  expect(await ph.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await phone.close();
});

test("A1.3–A2.2 live voice + photo (audio-visual lessons): the learner starts the voice and answers before any model; models, a self-check and the solution illustration only after; the new situation has neither photo nor voice; ungraded", async ({ page }) => {
  await page.goto("./");
  await page.getByTestId("nav-pictures").click();
  const voiced = page.getByRole("list", { name: "Місії з живим голосом" });
  await expect(voiced.getByRole("button")).toHaveCount(5);
  await voiced.getByRole("button", { name: /Магазин: попросити повторити/ }).click();
  await expect(page.getByRole("heading", { name: "Послухай і відповідай" })).toBeVisible();
  await expect(page.getByRole("img", { name: /S-market|kassat|Kassa/i })).toBeVisible();
  const voice = page.getByTestId("voice-source");
  await expect(voice.getByText("Kuuntele ilmaus kahdesti. Mitä puhuja sanoo?")).toBeVisible();
  await expect(voice.getByLabel("Запис живого голосу")).toHaveAttribute("preload", "none");
  await expect(voice).toContainText("Jyri Leskinen · суспільне надбання");                    // who speaks, under which licence
  await expect(voice).toContainText("У записі — лише фраза «En ymmärrä» живим голосом, а не розмова в магазині.");
  await expect(page.getByText("Продавця не зрозуміло: спочатку самостійно відповідай.")).toBeVisible();   // the task in Ukrainian, not a model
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
  await expect(page.getByText("Тепер автобус: попроси повторити назву зупинки.")).toBeVisible();
  await expect(page.getByTestId("voice-later")).toHaveCount(0);
  await page.getByLabel(/без фото й підказок/).fill("Anteeksi, voitko sanoa pysäkin nimen uudelleen?");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Збережено на цьому пристрої без оцінки/)).toBeVisible();
  await expect(page.getByTestId("voice-later")).toContainText("Kerro viikon päästä ilman mallia");
  await expect(page.getByTestId("voice-later")).toContainText("Нагадування не буде.");
  await page.getByRole("button", { name: "До списку фото-місій" }).click();
  await expect(page.getByRole("list", { name: "Місії з живим голосом" }).getByRole("button", { name: /Магазин: попросити повторити/ })).toContainText("уже пройдено");
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.locator(".skill-lines li").filter({ has: page.locator("strong", { hasText: /^Письмо$/ }) })).toContainText("2 без оцінки");
});
