/**
 * «Знайти слово»: a word as it stands in a text → its dictionary form and what each of its endings says (methods
 * finnish-morph-contrast, glosses, chunk-learning; LEARN-05). A learner who meets «taloissani» cannot look it up: dictionaries
 * hold «talo». Here the form is read with the word list of the text check and taken apart: talo·i·ssa·ni.
 *
 * Several words can share one form («kuusi», «voi»), so every common one is given and none is called right: the sentence
 * decides. A form that is not known is said to be not known, with the nearest existing words beside it. No model, no network.
 */
import type { PartKind } from "./finnishForms.ts";
import { SPOKEN, writtenForm, type FinnishLexicon, type Reading, type WordClass } from "./finnishLexicon.ts";

/** What one piece of a form says: `id` leads to its explanation; `text` is the piece, or null where it cannot be cut out. */
export interface FormMark { id: string; text: string | null }
export interface FormReading {
  /** The part that carries the meaning of the word: «talo», «vede», «lue»; null when the form cannot be cut. */
  stem: string | null;
  marks: FormMark[];
  /** «taloni»: also «of my house» and «my houses». */
  also?: true;
}
export interface LookedItem {
  lemma: string; cls: WordClass;
  readings: FormReading[];
  /** «kielikurssi» → kieli + kurssi. */
  parts: string[];
  /** A few forms worth knowing, the dictionary form first: [tag, form]. */
  forms: [string, string][];
}
export interface LookedWord {
  /** What was asked, in small letters. */
  word: string;
  /** «oon» → «olen»: the form used in writing. */
  written: string | null;
  items: LookedItem[];
  /** For a word that is not known: existing forms it may stand for. */
  near: string[];
  /** A person's name. */
  name: boolean;
}
export const LOOK_ITEMS = 3;
/** A second word is shown while it is not much rarer than the first: its place in the list of frequent words. */
const RARER = 6, COMMON = 1500;

const PERSON: Readonly<Record<string, string>> = { ni: "poss.sg1", si: "poss.sg2", nsa: "poss.3", "nsä": "poss.3", Vn: "poss.3", mme: "poss.pl1", nne: "poss.pl2" };
const CLITIC: Readonly<Record<string, string>> = { kin: "clitic.kin", kaan: "clitic.kaan", "kään": "clitic.kaan", ko: "clitic.ko", "kö": "clitic.ko", han: "clitic.han", "hän": "clitic.han", pa: "clitic.pa", "pä": "clitic.pa" };
const CASE_END: Readonly<Record<string, RegExp>> = {
  gen: /n$/, par: /(tt[aä]|t[aä]|[aä])$/, ine: /ss[aä]$/, ela: /st[aä]$/, ill: /(h[aeiouyäö]n|seen|siin|(?<=([aeiouyäö]))\2n)$/, ade: /ll[aä]$/, abl: /lt[aä]$/, all: /lle$/, ess: /n[aä]$/, tra: /ks[ie]$/, abe: /tt[aä]$/, ins: /n$/, com: /ne$/,
};
const PLURAL_END: Readonly<Record<string, RegExp>> = { ...CASE_END, gen: /(tten|ten|den|en)$/, par: /(t[aä]|[aä])$/, ill: /(h[aeiouyäö]n|siin|(?<=([aeiouyäö]))\2n)$/, ins: /n$/ };
const PERSON_END: Readonly<Record<string, RegExp>> = { sg1: /n$/, sg2: /t$/, sg3: /$^/, pl1: /mme$/, pl2: /tte$/, pl3: /v[aä]t$/ };
const INF_END: Readonly<Record<string, RegExp>> = {
  "inf1.tra": /kse$/, "inf2.ine": /(e|i)ss[aä]$/, "inf2.pass": /t[aä]ess[aä]$/, "inf2.ins": /(e|i)n$/, "inf3.ine": /m[aä]ss[aä]$/, "inf3.ela": /m[aä]st[aä]$/, "inf3.ill": /m(aan|ään)$/, "inf3.ade": /m[aä]ll[aä]$/, "inf3.abe": /m[aä]tt[aä]$/,
};
const PASSIVE_END: Readonly<Record<string, RegExp>> = { pres: /(t|d|(?<=l)l|(?<=r)r|(?<=n)n)(aan|ään)$/, past: /tt?iin$/, cond: /tt?[aä]isiin$/, pot: /tt?[aä]neen$/ };

/** Takes the pieces off the end of a form, the last one first. */
class Cutter {
  private left: string; private cut = true;
  readonly marks: FormMark[] = [];
  constructor(form: string) { this.left = form; }
  take(id: string, end: RegExp | string): void {
    const at = !this.cut ? -1 : typeof end === "string" ? (this.left.endsWith(end) ? this.left.length - end.length : -1) : this.left.search(end);
    if (at < 1 || at === this.left.length) { this.cut = this.cut && at === this.left.length; this.marks.unshift({ id, text: null }); return; }
    this.marks.unshift({ id, text: this.left.slice(at) }); this.left = this.left.slice(0, at);
  }
  /** A change inside the word that has no letters of its own to show. */
  name(id: string): void { this.marks.unshift({ id, text: null }); }
  get stem(): string | null { return this.cut && this.marks.some(m => m.text) ? this.left : null; }
}

/** «sg.ine», «pl.par» … of a noun, an adjective, a participle. */
function nominalMarks(c: Cutter, tag: string, owned: boolean): void {
  const [num, cas] = tag.split(".") as [string, string];
  if (tag === "sg.nom") return;
  if (tag === "pl.nom") { c.take("pl.nom", /t$/); return; }
  if (cas === "acc") { c.take(num === "pl" ? "pl.acc" : "case.acc", /(t|n)$/); return; }
  // with an owner the last n is dropped: taloon → talooni, talojen → talojeni
  const end = owned && cas === "ill" ? /(h[aeiouyäö]|see|sii|(?<=([aeiouyäö]))\2)$/ : owned && num === "pl" && cas === "gen" ? /(tte|te|de|e)$/ : (num === "pl" ? PLURAL_END : CASE_END)[cas];
  if (end) c.take(`case.${cas}`, end); else c.name(`case.${cas}`);
  if (num === "pl") c.take("pl", cas === "gen" ? /[ij]$|$/ : /[ij]$/);
}
function verbMarks(c: Cutter, tag: string): void {
  const [mood, who] = tag.split(".") as [string, string | undefined];
  if (tag === "inf1") return;
  if (INF_END[tag]) { c.take(tag, INF_END[tag]!); return; }
  if (who === "pass" && mood !== "imp") { c.take(mood === "pres" ? "pass" : `pass.${mood}`, PASSIVE_END[mood]!); return; }
  if (who === "neg" || mood === "imp" || !who) { c.name(tag); return; }
  if (who === "sg3") c.name("person.sg3"); else c.take(`person.${who}`, PERSON_END[who]!);
  if (mood === "past") c.take("past", /i$/);
  else if (mood === "cond") c.take("cond", /isi$/);
  else if (mood === "pot") c.take("pot", /(n|l|r|s)e$/);
}
const PART_ID: Readonly<Record<PartKind, string>> = { nut: "part.nut", ttu: "part.ttu", va: "part.va", tava: "part.tava", ma: "part.ma", minen: "part.minen", maton: "part.maton" };
const PART_END: Readonly<Record<PartKind, RegExp>> = { nut: /[nlrs][uy]t$/, ttu: /tt?[uy]$/, va: /v[aä]$/, tava: /tt?[aä]v[aä]$/, ma: /m[aä]$/, minen: /minen$/, maton: /m[aä]t[oö]n$/ };

/** What the endings of this reading of the form say, in the order they stand. */
export function formReading(form: string, r: Reading, lemma = r.lemma): FormReading {
  const c = new Cutter(form), owned = !!r.poss, clitics: string[] = [];
  for (let rest = r.clitic ?? ""; rest;) { const k = Object.keys(CLITIC).find(x => rest.endsWith(x)); if (!k) break; clitics.push(k); rest = rest.slice(0, -k.length); }
  for (const k of clitics) c.take(CLITIC[k]!, k);
  if (r.poss) c.take(PERSON[r.poss] ?? "poss.3", r.poss === "Vn" ? /[aeiouyäö]n$/ : r.poss);
  const nominal = /^(sg|pl)\./.test(r.tag), after = r.part === "ttu" && r.tag === "sg.par" && owned;
  if (after) c.take("after", /[aä]$/);
  else if (r.tag === "adv" && form.endsWith("mmin")) { c.take("adv", /in$/); r.type === SUPERLATIVE ? c.take("sup", /imm$/) : c.take("comp", /mm$/); }          // nopea·mm·in faster, nope·imm·in fastest
  else if (r.tag === "adv") c.take("adv", /sti$/);
  else if (nominal) nominalMarks(c, r.tag, owned);
  else if (r.tag) verbMarks(c, r.tag);
  const bare = r.tag === "sg.nom" && !owned;
  if (r.part && !after) { if (bare) c.take(PART_ID[r.part], PART_END[r.part]); else c.name(PART_ID[r.part]); }
  else if (r.cls === "adj" && r.type === 16 && !lemma.endsWith("mpi")) { if (bare) c.take("comp", /mpi$/); else c.name("comp"); }
  else if (r.cls === "adj" && r.type === 36 && !lemma.endsWith("in")) { if (bare) c.take("sup", /in$/); else c.name("sup"); }
  const marks = c.marks.length ? c.marks : [{ id: "base", text: null }];
  return { stem: c.stem, marks, ...(owned && r.tag === "sg.nom" && !r.part ? { also: true as const } : {}) };
}

const COMPARATIVE = 16, SUPERLATIVE = 36;
/** «nopeammin» is the adverb «faster»; the list reads it also as a plural of «nopeampi», which only says which degree it is. */
const degreeOf = (rs: readonly Reading[], r: Reading): Reading => r.tag === "adv" && rs.some(x => x.tag === "pl.ins" && x.type === SUPERLATIVE) && !rs.some(x => x.tag === "pl.ins" && x.type === COMPARATIVE) ? { ...r, type: SUPERLATIVE } : r;
/** Of readings that say the same, one; what another reading already covers is left out. */
function told(rs: readonly Reading[]): Reading[] {
  const has = (f: (r: Reading) => boolean) => rs.some(f), same = (a: Reading, b: Reading) => a.poss === b.poss && a.clitic === b.clitic;
  return rs.filter(r => {
    if (r.part === "ma" && has(x => x.tag.startsWith("inf3") && same(x, r))) return false;
    if (r.tag === "pl.ins" && has(x => x.tag === "adv" && same(x, r))) return false;
    if (r.cls === "adj" && r.type === 36 && r.lemma.endsWith("mpi")) return false;                     // «paremmin» is «better», no superlative of «parempi»
    if (r.clitic && has(x => !x.clitic && x.poss === r.poss)) return false;                             // maahan: into the country, not «maa» with -han
    if (r.tag === "imp.neg" && has(x => x.tag === "imp.sg2" && same(x, r))) return false;
    if (r.poss && /^(sg\.gen|pl\.nom)$/.test(r.tag) && has(x => x.tag === "sg.nom" && same(x, r) && x.part === r.part)) return false;
    return true;
  }).map(r => degreeOf(rs, r)).sort((a, b) => ORDER(a) - ORDER(b));
}
/** The order things are said in: who does it, then a request, then what stands after «en, et, ei». */
const ORDER = (r: Reading) => r.tag.startsWith("imp.") ? 1 : r.tag.endsWith(".neg") ? 2 : 0;

const NOUN_FORMS = ["sg.nom", "sg.gen", "sg.par", "sg.ill", "pl.nom", "pl.par"], PLURAL_FORMS = ["pl.nom", "pl.gen", "pl.par", "pl.ill"], VERB_FORMS = ["inf1", "pres.sg1", "pres.sg3", "past.sg3"];
/** The spruce has the same dictionary form; the number is the one asked for. */
const SIX: [string, string][] = [["sg.nom", "kuusi"], ["sg.gen", "kuuden"], ["sg.par", "kuutta"], ["sg.ill", "kuuteen"], ["pl.nom", "kuudet"], ["pl.par", "kuusia"]];
/** The forms a learner meets first. Empty for a word that has no forms. */
function usefulForms(lex: FinnishLexicon, lemma: string, cls: WordClass): [string, string][] {
  if (cls === "word" || cls === "neg") return [];
  if (lemma === "kuusi" && cls === "num") return SIX;
  const of = (tag: string) => lex.inflect(lemma, tag, cls === "part" ? undefined : cls)[0];
  const row = (tags: readonly string[]) => tags.flatMap((t): [string, string][] => { const f = of(t); return f ? [[t, f]] : []; });
  if (cls === "verb" || cls === "part") { const f = row(VERB_FORMS), done = lex.partNut(lemma, "sg.nom"); return f.length < 2 ? [] : done ? [...f, ["part.nut", done]] : f; }
  const f = row(NOUN_FORMS);
  return of("sg.nom") === undefined && of("pl.nom") !== undefined ? row(PLURAL_FORMS) : f.length < 2 ? [] : f;
}

export function lookWord(asked: string, lex: FinnishLexicon): LookedWord {
  const word = asked.normalize("NFC").trim().toLocaleLowerCase("fi-FI").replace(/[’´`]/g, "'");
  const known = (w: string) => lex.read(w).some(r => !r.guess), spoken = writtenForm(word, known);
  // «mä», «ois»: the list may hold the spoken word itself; what it says stands under the written form
  const common = lex.readCommon(word);
  // a dictionary lists a word under its own form even when that form is mostly another word: «voi» is also butter, «maksa» liver
  const own = [...common, ...lex.read(word).filter(r => r.lemma === word && r.tag === "sg.nom" && r.cls !== "word" && lex.rank.has(word) && !common.some(c => c.lemma === word))], name = lex.isPerson(word) && own.every(r => r.cls === "noun");
  const written = spoken && !spoken.includes(" ") && (own.length === 0 || !!SPOKEN[word] && (lex.rare(own) || own.every(r => r.cls === "word"))) ? spoken : null;
  const form = written ?? word, rs = written ? lex.readCommon(written) : own;
  const groups = new Map<string, Reading[]>();
  for (const r of rs) { const k = `${r.lemma}|${r.cls === "verb" || r.part ? "v" : r.cls === "num" ? "n" : ""}`, g = groups.get(k); if (g) g.push(r); else groups.set(k, [r]); }
  const rank = (g: readonly Reading[]) => g.some(r => r.type === 0) ? -1 : lex.rank.get(g[0]!.lemma) ?? 1e6;
  const plain = (g: readonly Reading[]) => g.some(r => !r.poss && !r.clitic), sorted = [...groups.values()].sort((a, b) => rank(a) - rank(b));
  // a word of its own whose only common reading says nothing: «lähemmin»
  if (sorted.length > 0 && sorted.every(g => told(g).length === 0)) { const self = lex.read(form).filter(r => r.lemma === form); if (self.length) sorted.unshift(self); }
  // «kuusi» is six or a spruce, hardly «your moon»; «kirjoja» is books, hardly «spectra»
  const items = sorted.filter((g, i) => i === 0 || g[0]!.lemma === form || (plain(g) || !sorted.some(plain)) && rank(g) <= Math.max(rank(sorted[0]!), 0) * RARER + COMMON).map((g): LookedItem => {
    const lemma = g[0]!.lemma, cls = (g.find(r => !r.part) ?? g[0]!).cls, seen = new Set<string>();
    const readings = told(g).map(r => formReading(form, r)).filter(r => { const k = r.marks.map(m => m.id).join(); return !seen.has(k) && !!seen.add(k); });
    return { lemma, cls: g[0]!.part && cls !== "verb" ? "verb" : cls, readings, parts: lex.compoundParts(lemma), forms: usefulForms(lex, lemma, g[0]!.part ? "verb" : cls) };
    // «paremmin» is no form of «parempi»: a word that no reading is left for is no answer
  }).filter(i => i.readings.length > 0).slice(0, LOOK_ITEMS);
  return { word, written, items, name, near: name || written || items.length && !lex.rare(rs) ? [] : [...new Set(lex.guess(word, 4).map(g => g.form))].filter(f => f !== word) };
}
