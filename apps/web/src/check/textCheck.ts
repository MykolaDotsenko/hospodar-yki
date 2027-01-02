/**
 * «Розбір тексту» for the screens: the text goes to a worker on this device and comes back as places with a right form
 * (LEARN-11). Without a worker (an old browser, a test) the same rules run on the page itself.
 */
import { forbiddenWords, type CheckFinding, type LookedFor, type LookedWord, type ToldWord, type UsedWord } from "@hospodar/domain";
import type { CheckReply, CheckRequest } from "./textCheckEngine.ts";

const cache = new Map<string, CheckFinding[]>(), waiting = new Map<number, { done: (r: CheckReply) => void; fail: () => void }>();
let worker: Worker | null | undefined, last = 0, ready = false;

function start(): Worker | null {
  if (worker !== undefined) return worker;
  if (typeof Worker === "undefined") return worker = null;
  try {
    const w = new Worker(new URL("./textCheck.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e: MessageEvent<CheckReply>) => { const x = waiting.get(e.data.id); waiting.delete(e.data.id); if (e.data.findings) x?.done(e.data); else x?.fail(); };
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

/** Has the word lists read in the worker ahead of the first text. Without a worker nothing is done ahead: it would freeze the page. */
export function readyCheck(): void {
  const w = start();
  if (!w || ready) return;
  ready = true;
  const id = ++last;
  waiting.set(id, { done: () => undefined, fail: () => { ready = false; } });
  w.postMessage({ id, texts: [], spoken: false } satisfies CheckRequest);
}

/** Every finding in each of the texts, in the order of the text. Rejects only when the rules could not be loaded at all. */
export async function checkTexts(texts: readonly string[], spoken: boolean): Promise<CheckFinding[][]> {
  const key = (t: string) => keyOf(t, spoken), need = [...new Set(texts)].filter(t => !cache.has(key(t)));
  if (need.length) {
    const w = start();
    const found = w ? await new Promise<CheckFinding[][]>((done, fail) => {
      const id = ++last; waiting.set(id, { done: r => done(r.findings ?? []), fail: () => fail(new Error("worker")) }); w.postMessage({ id, texts: need, spoken } satisfies CheckRequest);
    }).catch(() => here(need, spoken)) : await here(need, spoken);
    if (cache.size > 60) cache.clear();
    need.forEach((t, i) => cache.set(key(t), found[i]!));
  }
  return texts.map(t => cache.get(key(t)) ?? []);
}

/** «Поясни слово»: the words of a text that may not be used, in any of their forms. Without the word list: only as they are written. */
export async function forbiddenIn(text: string, word: Pick<ToldWord, "word_fi" | "avoid" | "accept_fi">): Promise<string[]> {
  const told = { word_fi: word.word_fi, avoid: word.avoid, accept_fi: word.accept_fi }, w = start();
  const alone = async () => { const { runForbidden } = await import("./textCheckEngine.ts"); return runForbidden(text, told); };
  try {
    return w ? await new Promise<string[]>((done, fail) => { const id = ++last; waiting.set(id, { done: r => done(r.forbidden ?? []), fail: () => fail(new Error("worker")) }); w.postMessage({ id, texts: [text], spoken: true, told } satisfies CheckRequest); }).catch(alone) : await alone();
  } catch { return forbiddenWords(text, told, null); }
}

/** «Свої слова в тексті»: which words of the dictionary stand in each text, in any of their forms. Rejects when the word list cannot be read. */
export async function usedIn(texts: readonly string[], looked: readonly LookedFor[]): Promise<UsedWord[][]> {
  const words = looked.map(({ key, fi, mark }) => ({ key, fi, mark })), w = start();
  const alone = async () => { const { runUsed } = await import("./textCheckEngine.ts"); return runUsed(texts, words); };
  if (texts.length === 0 || words.length === 0) return texts.map(() => []);
  return w ? await new Promise<UsedWord[][]>((done, fail) => { const id = ++last; waiting.set(id, { done: r => done(r.used ?? []), fail: () => fail(new Error("worker")) }); w.postMessage({ id, texts: [...texts], spoken: false, words } satisfies CheckRequest); }).catch(alone) : await alone();
}

/** «Знайти слово»: each word form read — its dictionary form and what its endings say. Rejects when the word list cannot be read. */
export async function lookWords(forms: readonly string[]): Promise<LookedWord[]> {
  if (forms.length === 0) return [];
  const w = start(), alone = async () => { const { runLook } = await import("./textCheckEngine.ts"); return runLook(forms); };
  return w ? await new Promise<LookedWord[]>((done, fail) => { const id = ++last; waiting.set(id, { done: r => r.looked ? done(r.looked) : fail(new Error("worker")), fail: () => fail(new Error("worker")) }); w.postMessage({ id, texts: [...forms], spoken: false, look: true } satisfies CheckRequest); }).catch(alone) : await alone();
}
