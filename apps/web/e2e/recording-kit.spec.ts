import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./fixtures";

/**
 * The page for people who read the app's texts aloud (scripts/recording_kit.py; high-variability-phonetics, R05). It is a
 * file of its own, not a screen of the app: it must work from disk, ask for the consent first and send nothing.
 */
test("the recording kit: nothing is recorded before the name and the consent; takes stay in the page and leave it only as one saved file, with the texts they were read from", async ({ page }) => {
  await page.addInitScript(() => {
    class FakeRecorder {
      static isTypeSupported() { return true; }
      state = "inactive"; mimeType = "audio/webm"; ondataavailable: ((e: { data: Blob }) => void) | null = null; onstop: (() => void) | null = null;
      start() { this.state = "recording"; }
      stop() { this.state = "inactive"; this.ondataavailable?.({ data: new Blob([new Uint8Array(800).fill(7)], { type: "audio/webm" }) }); setTimeout(() => this.onstop?.(), 0); }
    }
    Object.defineProperty(window, "MediaRecorder", { value: FakeRecorder, configurable: true });
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) } });
  });
  const file = join(mkdtempSync(join(tmpdir(), "kit-")), "kit.html");
  execFileSync("python3", ["../../scripts/recording_kit.py", "build", "phone-calls", "--out", file]);
  const sent: string[] = [];
  page.on("request", r => { if (!/^(blob|data):/.test(r.url()) && !r.url().endsWith("/kit.html")) sent.push(r.url()); });
  await page.route("**/kit.html", route => route.fulfill({ contentType: "text/html; charset=utf-8", body: readFileSync(file, "utf8") }));
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("./kit.html");

  const record = page.locator("#rec"), line = page.locator("#line"), save = page.getByRole("button", { name: "Tallenna paketti" });
  await expect(record).toBeDisabled();
  await page.getByLabel(/^Nimi tai nimimerkki/).fill("Testi Lukija");
  await page.getByLabel("Olen täysi-ikäinen.").check();
  await page.getByLabel(/^Suomi on äidinkieleni/).check();
  await expect(record).toBeDisabled();                                                             // the licence is still open
  await page.getByLabel(/^Annan äänitteeni käyttöön/).check();
  await expect(record).toBeEnabled();
  await expect(save).toBeDisabled();
  const read: string[] = [];
  for (let i = 0; i < 2; i++) {
    read.push(await line.innerText());
    await record.click();
    await expect(record).toHaveText("Lopeta");
    await expect(page.getByRole("button", { name: "Seuraava" })).toBeDisabled();                    // a running take is not left behind
    await record.click();
    await expect(record).toHaveText("Äänitä uudestaan");
    await expect(page.locator("#take audio")).toBeVisible();
    if (!i) { await page.getByRole("button", { name: "Seuraava" }).click(); await expect(line).toBeFocused(); }
  }
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze()).violations.map(v => v.id)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  const [download] = await Promise.all([page.waitForEvent("download"), save.click()]);
  await expect(page.locator("#saved")).toContainText("Äänitteitä tallennettu: 2.");
  const pack = JSON.parse(readFileSync((await download.path())!, "utf8")) as { schema: string; reader: string; licence: string; adult: boolean; native_speaker: boolean; takes: { id: string; text_sha256: string; audio: string }[] };
  expect(pack).toMatchObject({ schema: "hospodar-reader-takes-v1", reader: "Testi Lukija", licence: "CC BY 4.0", adult: true, native_speaker: true });
  expect(pack.takes.map(t => t.text_sha256)).toEqual(read.map(t => createHash("sha256").update(t).digest("hex")));
  expect(pack.takes.every(t => t.audio.length > 100 && t.id.startsWith("assets/audio/phone-calls/"))).toBe(true);
  expect(sent).toEqual([]);
});
