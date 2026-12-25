import { dealFates, dealNode, type Deal } from "@hospodar/domain";
import { expect, type Page } from "./fixtures";

/** What the tests of the branching talks share: «Домовитися» and the talk inside «Справа на 20 хвилин». */
export const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
export const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true }).click();
export const main = (page: Page) => page.locator("main");
export const partner = (page: Page) => page.locator("audio[data-media-context=learn-task]");
export const now = (page: Page) => page.locator(".call-now");
export const mics = (page: Page) => page.evaluate(() => { const w = window as unknown as { mics: number; stopped: number; takes: number }; return [w.mics, w.stopped, w.takes]; });
/** The partner's line is over. `id`: the line that must have been the one that sounded. */
export const lineEnds = async (page: Page, deal: Deal, id: string) => {
  await expect(now(page)).toHaveAttribute("data-line", "partner");
  await expect.poll(() => partner(page).evaluate(a => (a as HTMLAudioElement).src)).toMatch(new RegExp(`${deal.id}-${id}\\b.*\\.ogg$`));
  await partner(page).evaluate(a => { (a as HTMLAudioElement).pause(); a.dispatchEvent(new Event("ended")); });
  await expect(now(page)).toHaveAttribute("data-line", "mine");
};
/** A recorder that gives real sound and counts the microphones opened and let go. */
export async function fakeRecorder(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { mics: number; stopped: number; takes: number; refuse?: boolean };
    w.mics = 0; w.stopped = 0; w.takes = 0;
    // seconds of silence and of voice in turn: the first answer starts late, the others soon
    const plans = [[6, 3], [1, 3], [1, 2, 0.4, 2], [1, 3], [1, 3], [1, 2]];
    const wav = (plan: number[]) => {
      const rate = 16_000, sound: number[] = [];
      plan.forEach((s, i) => { for (let n = 0; n < s * rate; n++) sound.push(i % 2 === 0 ? 0 : 0.4 * (((n / rate) % 0.22) < 0.16 ? 1 : 0.25) * Math.sin(2 * Math.PI * 180 * n / rate)); });
      const v = new DataView(new ArrayBuffer(44 + sound.length * 2)), text = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
      text(0, "RIFF"); v.setUint32(4, 36 + sound.length * 2, true); text(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); text(36, "data"); v.setUint32(40, sound.length * 2, true);
      sound.forEach((x, i) => v.setInt16(44 + i * 2, (x + (Math.random() - 0.5) * 0.001) * 32_000, true));
      return new Blob([v.buffer], { type: "audio/wav" });
    };
    class FakeRecorder {
      state = "inactive"; mimeType = "audio/wav"; ondataavailable: ((e: { data: Blob }) => void) | null = null; onstop: (() => void) | null = null;
      start() { this.state = "recording"; }
      // A take that is thrown away (the line is asked for again) has no `onstop` left and is not one of the six.
      stop() { this.state = "inactive"; const kept = !!this.onstop; this.ondataavailable?.({ data: wav(kept ? plans[w.takes % plans.length]! : [0.2, 0.2]) }); if (kept) w.takes++; setTimeout(() => this.onstop?.(), 0); }
    }
    Object.defineProperty(window, "MediaRecorder", { value: FakeRecorder, configurable: true });
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: {
      getUserMedia: async () => { if (w.refuse) throw new DOMException("no", "NotAllowedError"); w.mics++; return { getTracks: () => [{ stop() { w.stopped++; } }] }; },
    } });
  });
}

/** Goes the way given by `ways` (one number for each answer) and hears the last line. Returns the steps. */
export async function talk(page: Page, deal: Deal, ways: number[], write?: (i: number) => string, from = { node: deal.nodes[0]!.id, i: 0 }) {
  const steps: { node: string; way: number }[] = [];
  let at = from.node;
  for (let i = from.i; dealNode(deal, at); i++) {
    const node = dealNode(deal, at)!, way = ways[i]!;
    await lineEnds(page, deal, at);
    if (write) await page.locator("#deal-text").fill(write(i));
    await press(page, "Готово");
    if (node.ways.length > 1) await press(page, node.ways[way]!.label_uk!);
    steps.push({ node: at, way });
    at = node.ways[way]!.to;
  }
  await lineEnds(page, deal, at);
  await press(page, "Завершити розмову");
  return { steps, end: at };
}
export const fateUk = { kept: "Так, як мені треба", broken: "Ні, вийшло інакше", open: "Про це не було мови" } as const;
export async function fillCard(page: Page, deal: Deal, steps: { node: string; way: number }[], wrong: number | null = null) {
  const key = dealFates(deal, steps);
  for (const [i, box] of (await main(page).locator(".deal-fate").all()).entries())
    await box.getByLabel(fateUk[i === wrong ? key[i] === "open" ? "kept" : "open" : key[i]!]).check();
}
/** The own look: the same mark on every question. */
export async function look(page: Page, label = "Так") { for (const f of await main(page).locator(".call-did").all()) await f.getByLabel(label, { exact: true }).check(); }
