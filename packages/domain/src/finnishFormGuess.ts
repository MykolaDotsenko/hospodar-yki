/**
 * «Що ще варто перевірити»: which form of a word usually stands in a sentence like this one (LEARN-11, prompted-self-repair).
 *
 * The rules of finnishCheck.ts know why a form is wrong. This small table of weights only knows what is usual: it was fitted
 * beforehand on right Finnish sentences into which mistakes like a learner's had been put (scripts/form_model), and it does one
 * thing — for a word the learner wrote it says how likely each other form of the SAME word is here. It writes no text of its
 * own, is not updated on the device, needs no network, and the same sentence always gives the same answer.
 */
import { tokens, type Tok } from "./finnishCheckBase.ts";
import type { FinnishLexicon, Reading } from "./finnishLexicon.ts";
import type { CheckFinding } from "./textCheckNotes.ts";

/* ---------- the forms it tells apart ---------- */
const CASES = ["nom", "gen", "par", "ine", "ela", "ill", "ade", "abl", "all", "ess", "tra", "abe", "ins", "com", "acc"];
const persons = (t: string) => ["sg1", "sg2", "sg3", "pl1", "pl2", "pl3"].map(p => `${t}.${p}`);
export const FORM_LABELS: readonly string[] = ["w", ...CASES.filter(c => c !== "ins" && c !== "com").map(c => `sg.${c}`), ...CASES.filter(c => c !== "abe").map(c => `pl.${c}`), "adv",
  ...persons("pres"), "pres.pass", "pres.neg", ...persons("past"), "past.pass", ...persons("cond"), "cond.pass", "cond.neg", "imp.sg2", "imp.pl2",
  "inf1", "inf3.ill", "inf3.ine", "inf3.ela", "inf3.abe", "inf2", "NUT.sg", "NUT.pl", "TTU.sg", "oth"];
const KNOWN = new Set(FORM_LABELS);
export function formLabel(r: Reading): string {
  if (r.part === "nut" || r.part === "ttu") {
    if (r.tag === "sg.nom") return r.part === "nut" ? "NUT.sg" : "TTU.sg";
    if (r.tag === "pl.nom" && r.part === "nut") return "NUT.pl";
  }
  if (r.cls === "word" && r.tag !== "adv") return "w";
  if (KNOWN.has(r.tag)) return r.tag;
  return r.tag.startsWith("inf2") ? "inf2" : r.tag === "inf3.ade" ? "sg.ade" : r.tag === "pass.neg" ? "pres.neg" : "oth";
}
/** The form of the same word that carries this label: («lukea», «NUT.sg») → «lukenut». */
export function formWith(lex: FinnishLexicon, r: Reading, label: string): string | null {
  if (label === "NUT.sg") return lex.partNut(r.lemma, "sg.nom") ?? null;
  if (label === "NUT.pl") return lex.partNut(r.lemma, "pl.nom") ?? null;
  if (label === "TTU.sg") return lex.partTtu(r.lemma) ?? null;
  if (r.poss && /^(sg|pl)\./.test(label)) return lex.possessed1(r.lemma, label, r.poss === "Vn" ? (/[aou]/.test(r.lemma) ? "nsa" : "nsä") : r.poss);
  return (r.part && !/^(sg|pl)\./.test(label) ? lex.inflect(r.lemma, label, "verb") : lex.reinflect(r, label))[0] ?? null;
}
/** Small words that are taken for one another. */
export const NEAR_GROUPS: readonly (readonly string[])[] = ["kun kuin koska jos", "että jotta", "ja mutta", "mutta vaan vaikka", "aikana aikaan aikoina", "jälkeen päästä sitten kuluttua", "ennen ensin", "sitten niin silloin", "vain vaan vielä jo enää", "tai eli vai", "moni monta monet", "siellä sinne sieltä", "täällä tänne täältä", "missä mihin mistä minne", "jossa johon josta jolla jolle", "ulkona ulos ulkoa", "kotona kotiin kotoa", "luona luokse luota", "alla alle alta", "päällä päälle päältä", "edessä eteen edestä", "takana taakse takaa", "vieressä viereen vierestä", "lähellä lähelle läheltä", "sisällä sisään sisälle sisältä", "kaukana kauas kaukaa", "poissa pois", "mukana mukaan", "ei eikä", "mitään jotain mitä", "koskaan joskus", "missään jossain", "kukaan joku", "joka mikä kuka", "jonka minkä kenen", "jotka mitkä ketkä", "jota mitä ketä", "muut toiset", "muita toisia", "muiden toisten", "paljon monta", "hyvin hyvästi", "myös lisäksi", "takia vuoksi", "kanssa mukana", "jossain jonnekin", "joku jokin", "välillä väliin", "kesken keskellä"].map(s => s.split(" "));
export const SMALL_WORDS: readonly string[] = ["", ...new Set(NEAR_GROUPS.flat())];
const SMALL = new Map(SMALL_WORDS.map((w, i) => [w, i])), NEAR = new Map<string, string[]>();
for (const g of NEAR_GROUPS) for (const w of g) NEAR.set(w, [...(NEAR.get(w) ?? []), ...g.filter(x => x !== w)]);

/* ---------- a word as numbers ---------- */
export interface FormVocabulary { words: readonly string[]; lemmas: readonly string[]; forms: readonly string[] }
const ENDINGS = 1999;
const mix = (s: string): number => { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } x ^= x >>> 15; return Math.imul(x, 2246822519) >>> 8; };
export type WordCode = readonly [word: number, lemma: number, forms: number, ending: number, place: number];
export function wordCoder(v: FormVocabulary, lex: FinnishLexicon): (low: string, at: Pick<Tok, "first" | "cap" | "after">, comma: boolean) => WordCode {
  const index = (l: readonly string[]) => new Map(l.map((w, i) => [w, i + 2])), W = index(v.words), L = index(v.lemmas), T = index(v.forms);
  return (low, at, comma) => {
    const num = /^\d/.test(low), r = num ? [] : lex.readCommon(low), end = /[?]/.test(at.after) ? 3 : /[!]/.test(at.after) ? 2 : /[.…\n]/.test(at.after) ? 1 : /[:;()"”–]/.test(at.after) ? 4 : 0;
    return [num ? 1 : W.get(low) ?? 0, r.length ? L.get(r[0]!.lemma) ?? 0 : 0, num ? 1 : r.length ? T.get([...new Set(r.map(formLabel))].sort().join("/")) ?? 0 : 0, 1 + mix(low.slice(-3)) % ENDINGS, (at.first ? 1 : 0) | (at.cap ? 2 : 0) | (comma ? 4 : 0) | end << 3];
  };
}

/* ---------- the table of weights ---------- */
const ROOM = 12, EMBED = ["w", "l", "t", "s", "f"] as const;
export interface FormOdds { /** for word i: how likely each label is */ form(i: number, label: number): number; small(i: number, word: number): number; /** how likely the written form is not the right one */ wrong(i: number): number }
/** Reads the weights file: a header of names and shapes, then one byte per weight with a scale for each row. */
export class FormModel {
  private readonly p = new Map<string, { a: Float32Array; shape: number[] }>();
  private readonly layers: number;
  constructor(file: ArrayBuffer) {
    const n = new DataView(file).getUint32(0, true), head = JSON.parse(String.fromCharCode(...new Uint8Array(file, 4, n))) as [string, number[], number][], at0 = 4 + n;
    for (const [name, shape, at] of head) {
      const rows = shape.length > 1 ? shape[0]! : 1, size = shape.reduce((a, b) => a * b, 1), cols = size / rows, scale = new Float32Array(file, at0 + at, rows), q = new Int8Array(file, at0 + at + 4 * rows, size), a = new Float32Array(size);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) a[r * cols + c] = q[r * cols + c]! * scale[r]!;
      this.p.set(name, { a, shape });
    }
    let l = 0; while (this.p.has(`bl.${l}.q.weight`)) l++;
    this.layers = l;
  }
  private get(name: string) { const x = this.p.get(name); if (!x) throw new Error(`form model: ${name} is missing`); return x; }
  private linear(x: Float32Array, n: number, name: string): Float32Array {
    const { a: w, shape } = this.get(`${name}.weight`), b = this.get(`${name}.bias`).a, [out, inp] = shape as [number, number], y = new Float32Array(n * out);
    for (let i = 0; i < n; i++) for (let o = 0; o < out; o++) { let s = b[o]!; const at = o * inp, from = i * inp; for (let j = 0; j < inp; j++) s += w[at + j]! * x[from + j]!; y[i * out + o] = s; }
    return y;
  }
  private norm(x: Float32Array, n: number, name: string): Float32Array {
    const w = this.get(`${name}.weight`).a, b = this.get(`${name}.bias`).a, d = w.length, y = new Float32Array(n * d);
    for (let i = 0; i < n; i++) {
      let m = 0, v = 0; for (let j = 0; j < d; j++) m += x[i * d + j]!; m /= d;
      for (let j = 0; j < d; j++) v += (x[i * d + j]! - m) ** 2;
      v = Math.sqrt(v / d + 1e-5); for (let j = 0; j < d; j++) y[i * d + j] = (x[i * d + j]! - m) / v * w[j]! + b[j]!;
    }
    return y;
  }
  /** The odds for every word of one sentence. */
  read(words: readonly WordCode[]): FormOdds {
    const n = words.length, tables = EMBED.map(k => this.get(`${k}.weight`)), wide = tables.reduce((s, t) => s + t.shape[1]!, 0), e = new Float32Array(n * wide);
    words.forEach((w, i) => { let o = i * wide; tables.forEach((t, k) => { const d = t.shape[1]!; e.set(t.a.subarray(w[k]! * d, w[k]! * d + d), o); o += d; }); });
    let x = this.linear(e, n, "i"); const d = x.length / n;
    for (let l = 0; l < this.layers; l++) {
      const near = this.get(`bl.${l}.rel`), heads = near.shape[0]!, each = d / heads, q = this.linear(this.norm(x, n, `bl.${l}.n1`), n, `bl.${l}.q`), y = new Float32Array(n * d), odds = new Float32Array(n);
      for (let h = 0; h < heads; h++) for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) { let s = 0; const a = i * 3 * d + h * each, b = j * 3 * d + d + h * each; for (let k = 0; k < each; k++) s += q[a + k]! * q[b + k]!; odds[j] = s / Math.sqrt(each) + near.a[h * (2 * ROOM + 1) + Math.max(-ROOM, Math.min(ROOM, j - i)) + ROOM]!; }
        shares(odds, 0, n);
        for (let j = 0; j < n; j++) { const a = i * d + h * each, b = j * 3 * d + 2 * d + h * each; for (let k = 0; k < each; k++) y[a + k]! += odds[j]! * q[b + k]!; }
      }
      const o = this.linear(y, n, `bl.${l}.o`); for (let i = 0; i < x.length; i++) x[i]! += o[i]!;
      const f = this.linear(this.norm(x, n, `bl.${l}.n2`), n, `bl.${l}.a`); for (let i = 0; i < f.length; i++) if (f[i]! < 0) f[i] = 0;
      const z = this.linear(f, n, `bl.${l}.b`); for (let i = 0; i < x.length; i++) x[i]! += z[i]!;
    }
    x = this.norm(x, n, "n");
    const tag = this.linear(x, n, "tag"), small = this.linear(x, n, "small"), bad = this.linear(x, n, "bad"), nt = tag.length / n, ns = small.length / n;
    for (let i = 0; i < n; i++) { shares(tag, i * nt, nt); shares(small, i * ns, ns); }
    return { form: (i, l) => tag[i * nt + l]!, small: (i, w) => small[i * ns + w]!, wrong: i => 1 / (1 + Math.exp(-bad[i * 2]!)) };
  }
}
function shares(a: Float32Array, at: number, n: number): void {
  let m = -Infinity, s = 0; for (let i = 0; i < n; i++) m = Math.max(m, a[at + i]!);
  for (let i = 0; i < n; i++) s += a[at + i] = Math.exp(a[at + i]! - m);
  for (let i = 0; i < n; i++) a[at + i]! /= s;
}

export interface FormGuess {
  start: number; end: number; written: string;
  /** What the written form can be («sg.nom/sg.gen»). */
  have: string;
  better: string; /** which form it is; null for another small word */ label: string | null; lemma: string;
  /** Another form nearly as likely as `better`. */
  or: string | null;
  /** How much of what speaks for other forms speaks for this one, 0–1. */ share: number;
  /** how likely the written form is wrong, 0–1 */ wrong: number; /** how many times likelier the other form is, as a natural logarithm */ odds: number;
  /** the sentence has a word that may be a finite verb; a word of denial */ verb: boolean; not: boolean;
}
const FINITE = /^(pres|past|cond|imp)\./, DENIAL = new Set(["en", "et", "ei", "emme", "ette", "eivät", "älä", "älkää", "eikä", "enkä", "etkä", "emmekä", "ettekä", "eivätkä", "ettei", "etten", "jollei", "ellei"]);
/** For every word that has other forms: the likeliest other one and how much likelier it is than the written one. */
export function guessForms(text: string, lex: FinnishLexicon, model: FormModel, code: ReturnType<typeof wordCoder>): FormGuess[] {
  const all = tokens(text, lex), out: FormGuess[] = [], log = (a: number, b: number) => Math.log(a + 1e-6) - Math.log(b + 1e-6);
  for (let a = 0, b = 1; a < all.length; a = b++) {
    while (b < all.length && !all[b]!.first && b - a < 40) b++;
    const t = all.slice(a, b);
    if (t.length < 2) continue;
    const odds = model.read(t.map((k, j) => code(k.low, k, j > 0 && /^,/.test(k.gap))));
    const verb = t.some(k => k.r.some(r => FINITE.test(r.tag)) || DENIAL.has(k.low)), not = t.some(k => DENIAL.has(k.low));
    t.forEach((k, i) => {
      const near = NEAR.get(k.low), have = new Set(k.r.map(formLabel)), found: FormGuess[] = [], big = (w: string) => /^[A-ZÅÄÖ]/.test(k.text) ? w[0]!.toUpperCase() + w.slice(1) : w;
      const put = (better: string, p: number, own: number, label: string | null, lemma: string, or: string | null, share: number) =>
        found.push({ start: k.start, end: k.end, written: k.text, have: [...have].join("/"), better: big(better), label, lemma, or: or && big(or), share, wrong: odds.wrong(i), odds: log(p, own), verb, not });
      if (near) { const p = (w: string) => odds.small(i, SMALL.get(w)!), best = near.reduce((x, y) => p(y) > p(x) ? y : x); put(best, p(best), p(k.low), null, best, null, p(best) / near.reduce((q, w) => q + (w === k.low ? 0 : p(w)), 1e-6)); }
      if (k.r.length && !(k.cap && !k.first) && !k.r.some(r => r.clitic)) {
        const forms = new Map<string, { p: number; labels: string[]; lemma: string }>();
        for (const r of k.r) FORM_LABELS.forEach((label, q) => {
          const p = odds.form(i, q);
          if (p < 0.03 || label === "w" || label === "oth" || have.has(label)) return;
          const f = formWith(lex, r, label);
          if (!f || f === k.low) return;
          const x = forms.get(f);
          if (!x) forms.set(f, { p, labels: [label], lemma: r.lemma }); else if (!x.labels.includes(label)) { x.p += p; x.labels.push(label); }
        });
        const [best, next] = [...forms].sort((x, y) => y[1].p - x[1].p);
        if (best) put(best[0], best[1].p, [...have].reduce((s, l) => s + odds.form(i, FORM_LABELS.indexOf(l)), 0), best[1].labels[0]!, best[1].lemma, next && next[1].p > best[1].p / 4 ? next[0] : null, best[1].p / [...forms.values()].reduce((q, x) => q + x.p, 0));
      }
      const one = found.sort((x, y) => y.odds - x.odds)[0];
      if (one) out.push(one);
    });
  }
  return out;
}

/** From where on a guess is worth the learner's look; chosen on texts already read, then measured on unread ones (knowledge/dictionaries/fi/README.md). */
export const USUAL = { wrong: 0.8, odds: 4, most: 6 } as const;
/** Pairs where both forms are often right need better odds; a line without a verb and «kuuntelet» without «ei» are left alone. */
function worthAsking(g: FormGuess): boolean {
  if (g.wrong < USUAL.wrong || !g.verb || (g.label === "pres.neg" && !g.not)) return false;
  const was = (end: string) => g.have.split("/").some(h => h.endsWith(end));
  const more = g.label === null ? 0.5 : g.label.endsWith(".nom") && was(".par") ? 1.5 : g.label.endsWith(".sg1") && was(".sg3") ? 2 : 0;      // the subject may be left out in speech
  return g.odds >= USUAL.odds + more;
}
/** The questions for the learner: nothing where a rule has already spoken, the likeliest ones only, in the order of the text. */
export function usualForms(text: string, lex: FinnishLexicon, model: FormModel, code: ReturnType<typeof wordCoder>, taken: readonly CheckFinding[]): CheckFinding[] {
  return guessForms(text, lex, model, code)
    .filter(g => worthAsking(g) && !taken.some(f => f.start < g.end && f.end > g.start))
    .sort((a, b) => b.wrong * b.odds - a.wrong * a.odds).slice(0, USUAL.most).sort((a, b) => a.start - b.start)
    .map(g => ({ rule: "usual-form", layer: "form", start: g.start, end: g.end, fragment: g.written, sure: false, fix: g.better, ...(g.or ? { or: g.or } : {}), ...(g.label ? { lemma: g.lemma, form: { lemma: g.lemma, tag: g.label } } : {}) }));
}
