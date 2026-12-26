/**
 * «Розбір тексту» for the screens: the text goes to a worker on this device and comes back as places with a right form
 * (LEARN-11). Without a worker (an old browser, a test) the same rules run on the page itself.
 */
import type { CheckFinding } from "@hospodar/domain";
import type { CheckReply, CheckRequest } from "./textCheckEngine.ts";

const cache = new Map<string, CheckFinding[]>(), waiting = new Map<number, { done: (r: CheckFinding[][]) => void; fail: () => void }>();
let worker: Worker | null | undefined, last = 0;

function start(): Worker | null {
  if (worker !== undefined) return worker;
  if (typeof Worker === "undefined") return worker = null;
  try {
    const w = new Worker(new URL("./textCheck.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e: MessageEvent<CheckReply>) => { const x = waiting.get(e.data.id); waiting.delete(e.data.id); if (e.data.findings) x?.done(e.data.findings); else x?.fail(); };
    w.onerror = () => { w.terminate(); worker = null; for (const x of waiting.values()) x.fail(); waiting.clear(); };
    return worker = w;
  } catch { return worker = null; }
}
const here = async (texts: string[], spoken: boolean) => { const { runCheck } = await import("./textCheckEngine.ts"); return runCheck(texts, spoken); };

const keyOf = (text: string, spoken: boolean) => `${spoken ? "s" : "w"}|${text}`;
/** The findings when every one of the texts has been checked already, at once; otherwise null. */
export function knownChecks(texts: readonly string[], spoken: boolean): CheckFinding[][] | null {
  const found = texts.map(t => cache.get(keyOf(t, spoken)));
  return found.every(f => f !== undefined) ? found : null;
}

/** Every finding in each of the texts, in the order of the text. Rejects only when the rules could not be loaded at all. */
export async function checkTexts(texts: readonly string[], spoken: boolean): Promise<CheckFinding[][]> {
  const key = (t: string) => keyOf(t, spoken), need = [...new Set(texts)].filter(t => !cache.has(key(t)));
  if (need.length) {
    const w = start();
    const found = w ? await new Promise<CheckFinding[][]>((done, fail) => {
      const id = ++last; waiting.set(id, { done, fail: () => fail(new Error("worker")) }); w.postMessage({ id, texts: need, spoken } satisfies CheckRequest);
    }).catch(() => here(need, spoken)) : await here(need, spoken);
    if (cache.size > 60) cache.clear();
    need.forEach((t, i) => cache.set(key(t), found[i]!));
  }
  return texts.map(t => cache.get(key(t)) ?? []);
}
