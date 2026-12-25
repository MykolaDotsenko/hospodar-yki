/**
 * Which of the found forms say another thing than the learner means (R04-T04). The published YKI criteria ask of the forms
 * whether the message gets through (level 3) and whether they cause misunderstandings (level 4), not how many mistakes there are.
 *
 * Two independent readings of 357 mistakes in learner-like Finnish showed what makes a reader stop: seldom the wrong ending
 * itself (about nine in ten were understood at once), but a written form that is right Finnish for ANOTHER meaning: «muutin
 * uudessa asunnossa» = moved about inside the flat, «tämä talo rakensi» = the house built something. So a finding gets a second
 * reading only when the verb lives with both forms and the written one means another thing. «Menen torissa», «puhun äidin
 * kanssa» are only not yet Finnish. No weight, no sum, no level.
 */
import type { FinnishLexicon, Reading } from "./finnishLexicon.ts";
import type { CheckFinding, OtherReading, PlaceQuestion } from "./textCheckNotes.ts";

const PLACE: Readonly<Record<string, PlaceQuestion>> = { ine: "where", ade: "where", ela: "from", abl: "from", ill: "to", all: "to" };
const caseOf = (r: Reading) => /^(sg|pl)\.(\w+)$/.exec(r.tag)?.[2] ?? "";
/** Verbs that take «where» and «where to», each with a meaning of its own; after the others («menen torissa») nothing else can be meant. */
const BOTH = new Set("muuttaa matkustaa tulla saapua juosta ajaa kävellä lentää uida pudota olla".split(" "));

const HOME: Readonly<Record<string, PlaceQuestion>> = { kotona: "where", kotoa: "from", kotiin: "to", ulkona: "where", ulos: "to", sisällä: "where", sisään: "to" };
/** The verb the place belongs to: the nearest one in the same clause, the words before it first. */
function verbOf(text: string, f: CheckFinding, lex: FinnishLexicon): string {
  const verbs = (s: string) => s.split(/[^\p{L}-]+/u).filter(Boolean).flatMap(w => { const r = lex.read(w); return r.length && r.every(x => x.cls === "verb") ? [r[0]!.lemma] : []; });
  return verbs(text.slice(0, f.start).split(/[.,;:!?\n]/).at(-1)!).at(-1) ?? verbs(text.slice(f.end).split(/[.,;:!?\n]/)[0]!)[0] ?? "";
}

export function otherReading(f: CheckFinding, lex: FinnishLexicon, text: string): OtherReading | null {
  if (!f.sure || f.layer === "tone" || f.fix === null) return null;
  const clean = (w: string) => w.replace(/[^\p{L}-]/gu, ""), words = f.fragment.split(/\s+/).map(clean), rs = lex.read(words.at(-1)!), needed = /^(sg|pl)\.(\w+)$/.exec(f.form?.tag ?? "")?.[2] ?? "";
  if (f.rule === "where-to" || f.rule === "where") {
    const last = words.at(-1)!.toLowerCase(), said = HOME[last] ? new Set([HOME[last]]) : new Set(rs.map(r => PLACE[caseOf(r)])), need = HOME[f.fix.toLowerCase()] ?? PLACE[needed], s = [...said][0];
    return need && said.size === 1 && s && s !== need && BOTH.has(verbOf(text, f, lex)) ? { kind: "place", said: s, needed: need } : null;
  }
  if (f.rule === "tell") {
    const c = new Set(rs.map(caseOf));
    return needed !== "all" ? null : c.has("ela") ? { kind: "whom", said: "about" } : c.has("abl") ? { kind: "whom", said: "from" } : null;
  }
  if (f.rule === "passive") return rs.some(r => /^(pres|past|cond)\.(sg|pl)3$/.test(r.tag) || r.part === "nut") ? { kind: "doer" } : null;
  if (f.rule === "as") return /^kuin$/i.test(words[0]!) ? { kind: "like" } : null;
  if (f.rule === "have") return words.length > 1 && words.some(w => /^(olen|olet|olemme|olette|ole)$/i.test(w)) && /^(minä|sinä|me|te|en|et|emme|ette|olen|olet|olemme|olette)$/i.test(words[0]!) ? { kind: "am" } : null;
  return null;
}
