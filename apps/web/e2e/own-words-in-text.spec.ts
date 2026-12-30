import AxeBuilder from "@axe-core/playwright";
import { expect, test, openList, openTile, type Page } from "./fixtures";

/**
 * From a word on a card to a word in an own text (chunk-learning, spaced-retrieval, yki-constructive-alignment): before
 * writing, a few words the learner has already recalled, meaning first; after it, the words of the dictionary that stand in
 * the text in any form. Nothing is scored and the schedule does not move.
 */
const calm = async (page: Page) => {
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze()).violations.map(v => v.id)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
};
const WORDS: [fi: string, uk: string, stage: number][] = [["kylpyhuone", "ванна кімната", 3], ["seinä", "стіна", 2], ["korjata", "ремонтувати", 2], ["kerros", "поверх", 0]];

/** Adds the words as a learner does, then sets how often each was recalled: the days between cannot be walked here. */
async function dictionary(page: Page) {
  await openTile(page, "nav-words");
  await page.getByRole("button", { name: /^Додати списком/ }).click();
  await page.getByRole("textbox").fill(WORDS.map(([fi, uk]) => `${fi} — ${uk}`).join("\n"));
  await page.getByRole("button", { name: /^Додати/ }).click();
  await expect(page.getByRole("status").filter({ hasText: /Додано|У словнику/ })).toBeVisible();
  await page.evaluate(stages => new Promise<void>((done, fail) => {
    const req = indexedDB.open("hospodar-yki:web-words:v1");
    req.onerror = () => fail(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction("words", "readwrite"), all = tx.objectStore("words").getAll();
      all.onsuccess = () => { for (const r of all.result) {
        const stage = stages.find(s => s[0] === r.word.fi)![2];
        if (stage) r.word.card = { stage, due: "2099-01-01", reviews: stage, failures: 0, lastCorrect: true, lastReviewed: "2026-12-20" };
        tx.objectStore("words").put(r);
      } };
      tx.oncomplete = () => { req.result.close(); done(); };
      tx.onerror = () => fail(tx.error);
    };
  }), WORDS);
  await page.goto("./");
}
const cards = (page: Page) => page.evaluate(() => new Promise<string>(done => {
  const req = indexedDB.open("hospodar-yki:web-words:v1");
  req.onsuccess = () => { const all = req.result.transaction("words").objectStore("words").getAll(); all.onsuccess = () => { req.result.close(); done(JSON.stringify(all.result.map(r => [r.word.fi, r.word.card]))); }; };
}));
const saved = (page: Page) => page.evaluate(() => new Promise<string[]>(done => {
  const req = indexedDB.open("hospodar-yki:web:v1");
  req.onsuccess = () => { const get = req.result.transaction("learner").objectStore("learner").get("current"); get.onsuccess = () => { req.result.close(); done((get.result?.state.diagnostics ?? []).map((d: { response: string }) => d.response)); }; };
}));
const openClinic = async (page: Page) => { await openTile(page, "nav-writing"); await openList(page, "formal"); await page.getByRole("button", { name: /Kosteusvaurio epäilyttää/ }).click(); };
const offer = (page: Page) => page.getByTestId("words-for-text"), named = (page: Page) => page.getByTestId("words-in-text");

test("own dictionary words before and after a text: recalled words only, the meaning first and the Finnish one tap away; the new situation is without them; afterwards the words in the text are named in their forms, nothing is scored", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("./");
  await dictionary(page);
  const before = await cards(page);
  await openClinic(page);
  await expect(offer(page)).not.toHaveAttribute("open", "");                                          // closed until the learner asks
  await offer(page).locator("summary").click();
  const rows = offer(page).getByRole("listitem");
  await expect(rows).toHaveCount(3);
  await expect(offer(page)).not.toContainText("поверх");                                             // never recalled yet: not offered
  await expect(offer(page)).not.toContainText(/kylpyhuone|seinä|korjata/);
  await calm(page);
  await rows.filter({ hasText: "стіна" }).getByRole("button").click();
  await expect(rows.filter({ hasText: "стіна" }).locator("[lang=fi]")).toHaveText("seinä");
  await expect(rows.filter({ hasText: "стіна" }).locator("[lang=fi]")).toBeFocused();
  await expect(offer(page)).not.toContainText(/kylpyhuone|korjata/);
  await page.getByLabel(/Твій текст фінською/).fill("Hei! Kylpyhuoneen seinässä on tumma läikkä kolmannessa kerroksessa. Terveisin Olena");
  await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
  await page.getByRole("button", { name: "Зберегти чернетку й далі" }).click();
  await page.getByRole("button", { name: "Показати, що варто змінити" }).click();
  await page.getByRole("button", { name: "Далі: зразок" }).click();
  await page.getByRole("button", { name: "Переписати свій текст" }).click();
  await page.getByLabel(/Твій переписаний текст/).fill("Hei! Kylpyhuoneen seinässä on tumma läikkä. Voisitteko tulla katsomaan? Terveisin Olena");
  await page.getByRole("button", { name: "Далі: нова ситуація" }).click();
  await expect(page.getByLabel(/Твій новий текст/)).toBeVisible();
  await expect(offer(page)).toHaveCount(0);
  await page.getByLabel(/Твій новий текст/).fill("Hei! Keittiön ikkunasta vetää kylmää. Voitteko korjata ikkunan? Terveisin Olena");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(named(page)).toHaveText("Слова з твого словника в цих текстах: Kylpyhuoneen (kylpyhuone), seinässä (seinä), kerroksessa (kerros), korjata.");
  await expect(named(page)).not.toContainText(/бал|рівень|правильно|%/);
  await calm(page);
  const texts = await saved(page);
  expect(texts.find(t => t.includes("tumma läikkä kolmannessa"))).toMatch(/^\[independent draft with own dictionary words shown; self-check /);
  expect(texts.find(t => t.includes("Voitteko korjata"))).not.toContain("dictionary");
  expect(await cards(page)).toBe(before);                                                             // using a word freely is not a review
});

test("own dictionary words in the dictionary: a word's page shows the learner's own sentence with it, and the list can show the words of the recent own texts", async ({ page }) => {
  await page.goto("./");
  await dictionary(page);
  await openClinic(page);
  await page.getByLabel(/Твій текст фінською/).fill("Hei! Meidän seinään tuli vettä. Terveisin Olena ja Ivan");
  await page.getByRole("button", { name: "Готово — перевірити себе" }).click();
  await page.getByRole("button", { name: "Зберегти чернетку й далі" }).click();
  await expect(page.getByRole("heading", { name: "Знайди проблеми в чужій чернетці" })).toBeVisible();
  expect((await saved(page)).find(t => t.includes("seinään"))).toMatch(/^\[independent draft; self-check /);   // the words were not opened
  await page.goto("./");
  await openTile(page, "nav-words");
  await page.getByLabel("Показати", { exact: true }).selectOption("used");
  await expect(page.getByTestId("word-row")).toHaveCount(1);
  await expect(page.getByTestId("word-row")).toContainText("seinä");
  await page.getByTestId("word-row").click();
  await expect(page.getByTestId("word-in-my-texts").locator("li")).toHaveText(["Meidän seinään tuli vettä."]);
  await calm(page);
});
