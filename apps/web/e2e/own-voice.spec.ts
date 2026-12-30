import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, openList, openTile } from "./fixtures";

/**
 * LEARN-10 / research #31 R04-L2: in a speaking practice card the learner may record the own spoken answer and hear it
 * again beside the model, and record again in the new situation — only after the own consent tick, only in this tab:
 * never stored, never sent, never scored. The typed text stays the saved answer.
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { mics: number; tracksStopped: number };
    w.mics = 0; w.tracksStopped = 0;
    class FakeRecorder {
      state = "inactive"; mimeType = "audio/webm"; ondataavailable: ((e: { data: Blob }) => void) | null = null; onstop: (() => void) | null = null;
      start() { this.state = "recording"; }
      stop() { this.state = "inactive"; this.ondataavailable?.({ data: new Blob([new Uint8Array(900).fill(5)], { type: "audio/webm" }) }); setTimeout(() => this.onstop?.(), 0); }
    }
    Object.defineProperty(window, "MediaRecorder", { value: FakeRecorder, configurable: true });
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: {
      getUserMedia: async () => { w.mics++; return { getTracks: () => [{ stop() { w.tracksStopped++; } }] }; },
    } });
  });
});

async function openReaction(page: Page) {
  await page.goto("./");
  await openTile(page, "nav-practice");
  await page.getByRole("button", { name: /Реакція в ситуації/ }).click();
  await page.getByRole("button", { name: /^Картка 1 / }).click();
}
const counts = (page: Page) => page.evaluate(() => {
  const w = window as unknown as { mics: number; tracksStopped: number };
  return { mics: w.mics, stopped: w.tracksStopped };
});
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);

test("LEARN-10: a spoken practice answer can be recorded after consent, heard again beside the model and in the new situation; the microphone is released, nothing is stored", async ({ page }) => {
  await openReaction(page);
  const consent = page.getByLabel(/дозволяю записати мій голос лише в цій вкладці/);
  const record = page.getByRole("button", { name: "Записати себе" });
  await expect(consent).not.toBeChecked();
  await expect(record).toBeDisabled();                                         // no microphone without the own tick
  expect((await counts(page)).mics).toBe(0);
  await consent.check();
  await record.click();
  await expect(page.getByText("Іде запис…")).toBeVisible();
  await page.getByRole("button", { name: "Зупинити запис" }).click();
  await expect(page.getByLabel("Твій запис відповіді")).toBeVisible();
  expect(await counts(page)).toEqual({ mics: 1, stopped: 1 });                // the microphone is released after the take
  expect(await serious(page)).toEqual([]);

  await page.getByLabel("Скажи вголос і запиши свої репліки фінською (без оцінки)").fill("Anteeksi, voisitteko auttaa?");
  await page.getByRole("button", { name: "Відповісти" }).click();
  const beside = page.getByTestId("own-take-beside-model");                    // the own voice beside the model
  await expect(beside).toBeVisible();
  await expect(beside.getByLabel("Твій запис відповіді")).toHaveAttribute("src", /^blob:/);
  await page.getByRole("button", { name: "Частково" }).click();
  await page.getByRole("button", { name: "Далі" }).click();

  await expect(consent).toBeChecked();                                          // the choice stays; a new take for the new situation
  await expect(page.getByLabel("Твій запис у новій ситуації")).toHaveCount(0);
  await page.getByRole("button", { name: "Записати себе" }).click();
  await page.getByRole("button", { name: "Зупинити запис" }).click();
  await expect(page.getByLabel("Твій запис у новій ситуації")).toBeVisible();
  await page.getByRole("textbox").fill("Hei, voisitko auttaa minua hetken?");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Картку збережено/)).toBeVisible();

  const stored = await page.evaluate(async () => {                               // nothing of the voice in the saved progress
    const dump: string[] = [];
    for (const info of await indexedDB.databases()) {
      const db = await new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open(info.name!); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
      for (const name of Array.from(db.objectStoreNames)) {
        const all = await new Promise<unknown[]>((ok, no) => { const r = db.transaction(name).objectStore(name).getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
        for (const row of all) dump.push(JSON.stringify(row, (_k, v) => v instanceof Blob ? `[BLOB ${v.size}]` : v));
      }
      db.close();
    }
    for (let i = 0; i < localStorage.length; i++) dump.push(localStorage.getItem(localStorage.key(i)!) ?? "");
    return dump.join("\n");
  });
  expect(stored).toContain("voisitko auttaa minua hetken");                    // the typed text is the saved answer…
  expect(stored).not.toMatch(/blob:|\[BLOB|audio\/webm/);                       // …the voice is nowhere
  await page.reload();
  await openTile(page, "nav-practice");
  await expect(page.locator("audio")).toHaveCount(0);
});

test("LEARN-10: withdrawing the consent removes the take at once; a refused microphone says so and the text answer works the same", async ({ page }) => {
  await openReaction(page);
  const consent = page.getByLabel(/дозволяю записати мій голос лише в цій вкладці/);
  await consent.check();
  await page.getByRole("button", { name: "Записати себе" }).click();
  await page.getByRole("button", { name: "Зупинити запис" }).click();
  await expect(page.getByLabel("Твій запис відповіді")).toBeVisible();
  await consent.uncheck();
  await expect(page.getByLabel("Твій запис відповіді")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Записати себе" })).toBeDisabled();

  await page.evaluate(() => { (navigator.mediaDevices as { getUserMedia: () => Promise<never> }).getUserMedia = async () => { throw new DOMException("denied", "NotAllowedError"); }; });
  await consent.check();
  await page.getByRole("button", { name: "Записати себе" }).click();
  await expect(page.getByRole("alert")).toHaveText("Мікрофон недоступний або доступ не дозволено. Скажи вголос без запису й запиши текстом.");
  await page.getByLabel("Скажи вголос і запиши свої репліки фінською (без оцінки)").fill("Anteeksi, voisitteko auttaa?");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByTestId("own-take-beside-model")).toHaveCount(0);       // no take, no empty player
  await expect(page.getByRole("button", { name: "Частково" })).toBeVisible();
});

test("a written practice card has no recorder: the own voice is for spoken answers only", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-practice");
  await page.getByRole("button", { name: /Фрази для життя/ }).click();
  await page.getByRole("button", { name: /^Картка 1 / }).click();
  await expect(page.getByRole("textbox")).toBeVisible();
  await expect(page.getByRole("button", { name: "Записати себе" })).toHaveCount(0);
});

test("LEARN-10 in a dialogue: the own role-play can be recorded, is heard again when the condition changes, and the changed reply gets its own take; nothing stored", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-speaking"); await openList(page, "dialogues");
  await page.getByRole("button", { name: /Ensimmäinen kerta kielikahvilassa/ }).click();
  await page.getByLabel(/Твоя репліка фінською/).fill("Hei! Olen uusi täällä.");
  await page.getByRole("button", { name: "Сказати" }).click();
  for (let i = 0; i < 3; i++) {
    await page.getByRole("button", { name: "Далі" }).click();
    await page.getByRole("button", { name: "Далі" }).click();
    await page.getByRole("button", { name: "Пропустити й подивитися сценарій" }).click();
  }
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByLabel(/Miksi Oksana tuli/).fill("Hän haluaa puhua suomea.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Частково" }).click();
  await page.getByLabel(/Pitääkö ryhmään/).fill("Ei tarvitse.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Те саме за змістом" }).click();
  await expect(page.getByRole("heading", { name: "Твоя ситуація" })).toBeVisible();

  await expect(page.getByRole("button", { name: "Записати себе" })).toBeDisabled();
  await page.getByLabel(/дозволяю записати мій голос лише в цій вкладці/).check();
  await page.getByRole("button", { name: "Записати себе" }).click();
  await page.getByRole("button", { name: "Зупинити запис" }).click();
  await expect(page.getByLabel("Твій запис ролі")).toBeVisible();
  await page.getByLabel(/Твої репліки фінською/).fill("Hei, olen Oksana. Voisitko puhua vähän hitaammin?");
  await page.getByRole("button", { name: "Далі" }).click();
  await expect(page.getByRole("heading", { name: "Умова змінилася" })).toBeVisible();
  await expect(page.getByLabel("Твій запис ролі")).toHaveAttribute("src", /^blob:/);       // heard again beside «Ти сказав(ла)»
  await page.getByRole("button", { name: "Записати себе" }).click();
  await page.getByRole("button", { name: "Зупинити запис" }).click();
  await expect(page.getByLabel("Твій запис у зміненій ситуації")).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await page.getByLabel(/Що ти скажеш тепер/).fill("Sopiiko, jos tulen ensi viikolla?");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByLabel(/Твій запис/)).toHaveCount(0);                                // gone with the finished dialogue
  const exported = await page.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage))));
  expect(exported).not.toMatch(/blob:|audio\/webm/);
});
