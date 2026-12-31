/**
 * «Розбір тексту»: mistakes in the learner's own saved text, each with a correct form and a reason (LEARN-11, LE-06,
 * feedback-uptake-not-rewriting, prompted-self-repair). On the device, by rules over the readings of finnishLexicon.ts.
 *
 *  - a rule speaks only when EVERY reading of the words shows the mistake, so correct Finnish is rarely marked; how rarely is
 *    measured by scripts/measure_finnish_check.mjs on hand-checked treebanks, and how much of learners' errors is found on a
 *    set of sentences written without knowledge of these rules (packages/domain/test/fixtures/learner-errors-v1.json);
 *  - it does not see meaning, style or most word-choice errors: silence is never «correct», and nothing here is a level;
 *  - spoken forms (mä oon, mennään) are named as spoken, not as mistakes.
 *
 * Never used in EXAM before the attempt is handed in.
 */
import { isBack } from "./finnishForms.ts";
import { otherReading } from "./formImpact.ts";
import { FinnishLexicon, SPOKEN, spellingDistance, writtenForm, type Reading } from "./finnishLexicon.ts";
import { cased, ends, every, finite, lemmaIs, like, near, nominal, set, some, tokens, ADAPTED, ADVERB, ASKING, BEING, BUYING, CLAUSE_WORD, CONJ, COPULA, FREE, GOING, GOVERNS, HAS_OBJECT, INF1, INF3, INNER, INSTRUMENT, LANGUAGE, MASS, MEASURE, MONTH, ONLY_ONTO, ONTO, ORDINAL, OUTER_TOWNS, PARTITIVE_AFTER, PARTITIVE_BEFORE, PERSON, POST, PRONOUN, RELATIVE, STATE, STOP_BEFORE_CLAUSE, SPAN, TIME, TO_PERSON, WEEKDAY, WITH_GENITIVE, type Kit, type Phrase, type Tok } from "./finnishCheckBase.ts";
import { ADJECTIVE_ASKS, HOLDS, looksLocal, patterns } from "./finnishCheckPatterns.ts";
import { clauses } from "./finnishCheckClauses.ts";
import { context } from "./finnishCheckContext.ts";
import { everyday } from "./finnishCheckEveryday.ts";
import { general } from "./finnishCheckGeneral.ts";
import { objects, wholeOrPart, PARTLY } from "./finnishCheckObjects.ts";
import { ASKS_WIDE, wide } from "./finnishCheckWide.ts";
import { details } from "./finnishCheckDetails.ts";
import { early, govern } from "./finnishCheckGovern.ts";

import type { CheckFinding, CheckLayer, CheckRule } from "./textCheckNotes.ts";

/** The case each word asks for, wherever a rule of kind «government» may point: verbs, adjectives, kiitos and ikävä. */
const ASKS: Readonly<Record<string, string>> = { ...Object.fromEntries([...PARTLY].map(v => [v, "par"])), ...ASKS_WIDE, ...Object.fromEntries(Object.entries(GOVERNS).map(([v, g]) => [v, g[1]])), ...Object.fromEntries(Object.entries(ADJECTIVE_ASKS).map(([v, g]) => [v, g[1]])),
  pitää: "ela", valittaa: "ela", leikkiä: "ade", soittaa: "all", kiitos: "ela", ikävä: "par", kotoisin: "ela", muistuttaa: "par", myöhästyä: "ela", pelata: "par", riippumatta: "ela", huolimatta: "ela", käyttää: "par", vaikuttaa: "abl", tuntua: "abl", kuulostaa: "abl", maistua: "abl", tuoksua: "abl", haista: "abl", näyttää: "abl", pyytää: "par", neuvoa: "par", kehottaa: "par", sopia: "all", uskoa: "ill", ihmetellä: "par", suositella: "par" };

/** Forms people build by the general rule from a word that has its own: nothing to guess here. */
const WRITTEN: Readonly<Record<string, string>> = { satui: "satoi", satuivat: "satoivat", kylmämpi: "kylmempi", hyvämpi: "parempi", hyvempi: "parempi", teken: "teen", näken: "näen", mennin: "menin", tehnin: "tein", nähnin: "näin", ihmisejä: "ihmisiä", ihmiseja: "ihmisiä", lapsejä: "lapsia", lapseja: "lapsia" };

/* ---------- the check ---------- */
export function checkFinnish(text: string, lex: FinnishLexicon, opts: { spoken?: boolean } = {}): CheckFinding[] {
  const t = tokens(text, lex), out: CheckFinding[] = [], taken: [number, number][] = [];
  const put = (rule: CheckRule, layer: CheckLayer, a: Tok, b: Tok, fix: string | null | undefined, lemma?: string, sure = true) => {
    if (fix === undefined || taken.some(([s, e]) => a.start < e && b.end > s)) return;
    if (rule === "government" && a === b && some(a, r => r.tag === "inf1")) return;                                                // miten minun pitäisi toimia
    if (layer === "form" && /^\s?[-–\/]\s?\p{L}/u.test(text.slice(b.end)) && !/^\s[-–]\s/.test(text.slice(b.end))) return;      // meikki- ja tuoksuosasto, taivas/helvetti
    const fragment = text.slice(a.start, b.end);
    if (fix !== null && (fix === fragment || !fix)) return;
    if (/^\s?_{2}/.test(text.slice(b.end))) return;                                                                          // a gap to fill follows
    taken.push([a.start, b.end]);
    out.push({ rule, layer, start: a.start, end: b.end, fragment, sure: sure && fix !== null, fix, ...(lemma ? { lemma } : {}) });
  };
  /** One word in another case, its possessive ending kept. */
  const recast = (k: Tok, tag: string, p: (r: Reading) => boolean = nominal): string | undefined => {
    for (const r of k.r) if (p(r)) {
      const f = r.poss ? lex.possessed1(r.lemma, tag, r.poss === "Vn" ? (/[aou]/.test(r.lemma) ? "nsa" : "nsä") : r.poss) : lex.reinflect(r, tag)[0];
      if (f) return like(k.text, f);
    }
    return undefined;
  };
  const verbish = (r: Reading) => r.cls === "verb" || r.cls === "neg";
  const adjective = (r: Reading) => nominal(r) && r.cls === "adj" && !r.poss;
  const noun = (r: Reading) => nominal(r) && r.cls === "noun";
  const seg = (i: number): [number, number] => { let a = i, b = i; while (a > 0 && !t[a]!.first && !/[,;:()]/.test(t[a]!.gap)) a--; while (t[b + 1] && !t[b + 1]!.first && !/[,;:()]/.test(t[b + 1]!.gap)) b++; return [a, b]; };
  const around = (i: number): Tok[] => { const [a, b] = seg(i); return t.slice(a, b + 1).filter(x => x !== t[i]); };
  const certain = (x: Tok) => every(x, verbish) && some(x, finite);
  /** A finite verb in the clause of word i, other than word i itself. */
  const verbAround = (i: number, ok: (r: Reading) => boolean = () => true) => around(i).some(x => some(x, r => finite(r) && ok(r)) && !/^(ensi|viime|joka|kuusi|ennen)$/.test(x.low));
  /** Is word i the finite verb here, and not a noun that looks like one (opin, osaan)? */
  const acts = (i: number): boolean => { const k = t[i]; if (k && near(k, t[i + 1]) && some(k, r => finite(r) && r.tag !== "pres.sg3") && every(t[i + 1], verbish) && some(t[i + 1], r => r.tag === "inf1")) return true; return !!k && some(k, finite) && (every(k, r => verbish(r) || r.cls === "part") || !some(k, r => nominal(r) && r.tag.endsWith("nom")) && !around(i).some(certain)); };
  /** Adjectives and a noun that go together, starting at word i. */
  const phrase = (i: number): Phrase | null => {
    let j = i, tags: string[] | null = null;
    for (; t[j] && j < i + 4; j++) {
      const k = t[j]!, own = k.r.filter(r => nominal(r) && !(r.cls === "part" && r.part !== "nut" && r.part !== "ttu")).map(r => r.tag);
      if (!own.length || !every(k, r => nominal(r) || j > i && k.low === "aika" || verbish(r) && !(finite(r) && every(k, verbish))) || (k.cap && !k.first && lex.isPerson(k.text) && !some(k, noun))) return null;
      const both: string[] = tags ? tags.filter(x => own.includes(x)) : [...new Set(own)];
      if (!both.length) return null;
      tags = both;
      if (some(k, r => noun(r) || r.cls === "pron" && (PRONOUN[r.lemma] !== undefined))) { const head = k.r.filter(r => nominal(r) && both.includes(r.tag)); return { a: i, b: j, tags, head }; }
      if (!near(k, t[j + 1])) return null;
    }
    return null;
  };
  const turn = (p: Phrase, case_: string, number?: string): string | undefined => {
    let s = "";
    if (p.a === p.b && /^(ill|ine|ela)$/.test(case_) && t[p.a]!.low === "työ" && !(near(t[p.a - 1], t[p.a]) && some(t[p.a - 1], r => r.tag === "sg.gen"))) return { ill: "töihin", ine: "töissä", ela: "töistä" }[case_];     // the place of work is said in the plural
    for (let j = p.a; j <= p.b; j++) {
      const k = t[j]!, r = k.r.find(x => nominal(x) && p.tags.includes(x.tag)), f = r && recast(k, `${number ?? r.tag.slice(0, 2)}.${case_}`, x => x === r);
      if (!f) return undefined;
      s += f + (j < p.b ? text.slice(k.end, t[j + 1]!.start) : "");
    }
    return s;
  };
  const inCase = (p: Phrase, cases: string) => p.tags.every(x => cases.split(" ").includes(x.slice(3)));
  /** The phrase stands by itself: not the first half of «kirjaston piha», «kadun varrella», «auto kauppa». */
  const alone = (p: Phrase) => { const x = t[p.b + 1], gen = p.tags.some(y => /gen$/.test(y)); return !near(t[p.b], x) || adverb(x) || !(gen && !x!.r.length) && !(some(x, r => noun(r) && (gen || /(nom|gen|par)$/.test(r.tag)) || r.part === "minen") || gen && (POST.has(x!.low) || /^(ja|tai|sekä)$/.test(x!.low) || some(x, r => r.cls === "adj" || !!r.part || r.tag.startsWith("inf2")))); };
  const adverb = (k: Tok | undefined) => !!k && !POST.has(k.low) && !PARTITIVE_BEFORE.has(k.low) && (every(k, r => r.cls === "word") || ADVERB.has(k.low)) && !CONJ.test(k.low);
  const headIs = (p: Phrase, l: ReadonlySet<string>) => p.head.some(r => l.has(r.lemma));
  /** The next word after i that is not an adverb or a time (viime viikolla, jo kaksi vuotta); with `places`, not a place either. */
  const next = (i: number, places = false): number => {
    let j = i + 1;
    while (t[j] && t[j + 1] && near(t[j - 1], t[j]) && near(t[j], t[j + 1])) {
      const k = t[j]!;
      if (/^(viime|ensi|joka)$/.test(k.low) && some(t[j + 1], r => TIME.has(r.lemma) || MONTH.has(r.lemma)) && near(t[j + 1], t[j + 2])) { j += 2; continue; }
      if (adverb(k) && !WITH_GENITIVE.has(k.low) && !PARTITIVE_BEFORE.has(k.low) && !ASKING.has(k.low) && k.low !== "paljon") { j++; continue; }
      if (every(k, r => (TIME.has(r.lemma) || MONTH.has(r.lemma)) && /\.(ess|ade|ine|ela)$/.test(r.tag))) { j++; continue; }
      if (places && every(k, r => noun(r) && /\.(ine|ade)$/.test(r.tag))) { j++; continue; }
      break;
    }
    return j;
  };
  const skip = (i: number): number => { let j = i, n = 2; while (n-- > 0 && adverb(t[j]) && near(t[j], t[j + 1])) j++; return j; };
  const place = (r: Reading) => ONTO.has(r.lemma) || INNER.has(r.lemma) || lex.names.has(r.lemma) || [...INNER].some(x => x.length > 4 && r.lemma.endsWith(x)) || [...ONTO].some(x => x.length > 4 && r.lemma.endsWith(x));
  const onto = (l: string) => ONTO.has(l) || [...ONTO].some(x => x.length > 4 && l.endsWith(x));
  const conj = (l: string, tag: string) => lex.inflect(l, tag, "verb")[0];
  const nut = (r: Reading, tag: string) => lex.reinflect({ ...r, cls: "part", type: 47, part: "nut", tag }, tag)[0];

  const later0 = (i: number) => t.slice(i + 1, seg(i)[1] + 1);
  const says = (x: Tok | undefined) => some(x, r => finite(r) && /^(sanoa|kysyä|huutaa|huudahtaa|vastata|selittää|kuiskata|todeta|ihmetellä)$/.test(r.lemma));

  const kit: Kit = { t, lex, text, put, recast, phrase, turn, inCase, alone, next, seg, adverb, headIs, conj, onto, place, acts };
  t.forEach((_, i) => early(kit, i));

  /* 1. words that no list has */
  t.forEach((k, i) => {
    const name = k.cap && !k.first;
    if (/mis$/.test(k.low) && !k.r.length && near(k, t[i + 1]) && lex.read(k.low + t[i + 1]!.low).some(r => lex.hasWord(r.lemma)) || k.low === "aikassa" && some(t[i - 1], cased("gen"))) return;      // «irtisanomis aika»: finnishCheckContext.ts
    if (!k.r.length && /oij[aoi]\p{L}*$/u.test(k.low) && lex.hasWord(k.low.replace(/oij[aoi]\p{L}*$/u, "oida"))) return;     // rekrytoija: who does what «rekrytoida» says
    if (/^([ms]ä|tuut)$/.test(k.low)) { put("spoken", "tone", k, k, like(k.text, SPOKEN[k.low]!)); return; }
    if (/\d/.test(k.text) || k.low.length < 3 || /[:']/.test(k.text) || /^-/.test(text.slice(k.end)) || /-$/.test(k.gap) || /[A-ZÅÄÖ].*[A-ZÅÄÖ]/.test(k.text) || k.cap && lex.isPerson(k.text) && !(k.r.length === 0 && ((g = lex.guess(k.low)[0]) => !!g && lex.names.has(g.lemma) && g.cost < 0.6)())) return;
    const plain = (s: string) => s.replace(/ä/g, "a").replace(/ö/g, "o").replace(/y/g, "u"), single = (s: string) => s.replace(/(.)\1/g, "$1");
    if (k.low === "toi" && !(near(k, t[i + 1]) && some(t[i + 1], r => nominal(r) && r.tag === "sg.nom" || finite(r)) && !(t[i - 1] && near(t[i - 1], k) && some(t[i - 1], r => nominal(r) && r.tag.endsWith("nom"))))) return;     // toi = brought
    const asked = /ks$/.test(k.low) && !k.r.length ? `${k.low.slice(0, -1)}${/[aou]/.test(k.low) ? "o" : "ö"}` : "", formal = SPOKEN[k.low] ?? (asked && lex.read(asked).some(finite) ? asked : undefined);     // pitääks, onks
    if (formal && formal !== k.low && !name && !(k.low === "musta" && !(near(k, t[i + 1]) && (some(t[i + 1], finite) || /^(se|tää|tämä|toi|tuo|ne|nää|sä|sun|tuntuu)$/.test(t[i + 1]!.low))))) { put("spoken", "tone", k, k, like(k.text, formal)); return; }
    if (/^\./.test(k.after) && k.low.length <= 4 && !k.r.length && /\(\s*$/.test(k.gap)) return;                              // (lat. …, (ven. …
    const lone = lex.isInstructive(k.low) && ![t[i - 1], t[i + 1], t[i + 2]].some(x => x?.low.endsWith("in")), odd = k.r.length > 0 && k.r.every(r => r.tag.startsWith("pot")) && !k.low.startsWith("lie");
    if (k.r.length && !lone && !odd) {
      if (name || !lex.rare(k.r) && !k.r.every(r => r.guess)) return;
      const g = lex.guess(k.low)[0];                                     // «tanaan» is in the list, but «tänään» was meant
      if (g && g.form !== k.low && plain(g.form) === plain(k.low) && (lex.rank.get(g.lemma) ?? 9999) < 4000) put("word-dots", "spelling", k, k, like(k.text, g.form), g.lemma);
      return;
    }
    if (!k.cap && lex.given.has(k.low)) { put("capital", "spelling", k, k, k.text[0]!.toUpperCase() + k.text.slice(1)); return; }
    const written = writtenForm(k.low, w => lex.read(w).some(r => !r.guess));
    if (written && !(some(t[i - 1], r => INF1.has(r.lemma)) && lex.guess(k.low).some(x => x.tag === "inf1" && x.cost < 0.6))) { put("spoken", "tone", k, k, like(k.text, written)); return; }
    for (let c = 4; c <= k.low.length - 4; c++) {                        // samassatalossa
      const a = lex.read(k.low.slice(0, c)), b = lex.read(k.low.slice(c));
      if (a.some(x => (x.cls === "adj" || x.cls === "pron" || x.lemma === "sama" || x.lemma === "tämä") && !x.guess && x.lemma !== "vanha" && /\.(ine|ela|ade|abl|all|ess)$/.test(x.tag) && b.some(y => y.cls === "noun" && !y.guess && y.tag === x.tag))) { put("split", "spelling", k, k, `${k.text.slice(0, c)} ${k.text.slice(c)}`); return; }
    }
    const short = /(aa|ää|ee|oo|uu|yy|öö|ii)n$/.test(k.low) ? `${k.low.slice(0, -2)}m${isBack(k.low) ? "aa" : "ää"}n` : "";
    if (short && some(t[i - 1], r => INF3.has(r.lemma) || GOING.has(r.lemma) || r.lemma === "tulla") && lex.read(short).some(r => r.tag === "inf3.ill" && !r.guess)) { put("spoken", "tone", k, k, like(k.text, short)); return; }
    const g = lex.guess(k.low), best = g[0], town = best && lex.names.has(best.lemma);
    if (k.cap && !(best && (town ? best.cost < 1.3 : k.first && (best.cost < 0.75 || plain(best.form) === plain(k.low))))) return;
    if (!best) { if (!k.cap) put("word-unknown", "spelling", k, k, null); return; }
    // where several forms are equally near, the sentence decides: the word beside it or the verb before asks for a case
    if ((lone || odd) && best.cost > 0.75) return;
    if (WRITTEN[k.low]) { put("word-form", "form", k, k, like(k.text, WRITTEN[k.low]!), lex.read(WRITTEN[k.low]!)[0]?.lemma); return; }
    let pick = best;
    const v = t[i - 1]?.r.find(r => GOVERNS[r.lemma]), beside = [t[i - 1], t[i + 1], t[i + 2]].flatMap((x, n) => x && (n === 0 ? near(x, k) && every(x, r => r.cls === "adj" || r.cls === "pron") : near(k, t[i + 1])) ? x.r.filter(r => (n === 0 || r.cls === "noun" || r.cls === "adj") && nominal(r)).map(r => r.tag) : []);
    pick = (some(t[i - 1], r => r.cls === "neg") ? g.find(x => x.cost < best.cost + 0.65 && x.tag.endsWith("neg")) : undefined) ?? (some(t[i - 1], r => INF1.has(r.lemma) && finite(r)) ? g.find(x => x.cost < best.cost + 0.65 && x.tag === "inf1") : undefined) ?? g.find(x => x.cost < best.cost + 0.65 && x.lemma === best.lemma && beside.includes(x.tag)) ?? (v && near(t[i - 1], k) ? g.find(x => x.cost < best.cost + 0.35 && x.tag.endsWith(GOVERNS[v.lemma]![1])) : undefined) ?? best;
    const rule: CheckRule = plain(pick.form) === plain(k.low) ? "word-dots" : pick.naive ? "word-form" : single(pick.form) === single(k.low) ? "word-length" : spellingDistance(pick.form, k.low, 0.6) <= 0.6 ? "word-form" : "word-spelling";
    if (k.cap && rule === "word-length" && lex.given.has(pick.lemma)) return;                                              // Marta and Martta are two names
    const rival = g.find(x => x.lemma !== best.lemma);
    put(rule, rule === "word-form" ? "form" : "spelling", k, k, like(k.text, pick.form), pick.lemma, k.cap && k.first && pick.cost > 0.3 && !pick.naive && !/^word-(length|dots)$/.test(rule) ? false : rule === "word-spelling" ? best.cost < 0.95 || (best.cost < 1.25 && k.low.length > 6 && !(rival && rival.cost < best.cost + 0.25)) : true);
  });

  t.forEach((_, i) => { context(kit, i); general(kit, i); everyday(kit, i); clauses(kit, i); patterns(kit, i); });
  t.forEach((k, i) => {
    const n = t[i + 1], p = t[i - 1], [from, to] = seg(i);
    const opens = i === from || CONJ.test(p?.low ?? "");
    /* 2. who does it: minä menee, minä ei, he menee */
    const who = k.r.find(r => r.cls === "pron" && r.tag.endsWith(".nom") && PRONOUN[r.lemma] && !r.clitic?.startsWith("kin"));
    if (who && every(k, r => r.cls === "pron") && !out.some(f => f.start === k.start) && near(k, n) && !(p && near(p, k) && /^(kuin|ja|tai)$/.test(p.low))) {
      const person = PRONOUN[who.lemma]!;
      if (n!.low === "ja" && t[i + 2] && near(t[i + 2], t[i + 3])) {
        // minä ja mieheni menivät → menimme
        const v = t[i + 3]!, want = person === "sg1" || person === "pl1" ? "pl1" : person === "sg2" || person === "pl2" ? "pl2" : "pl3";
        if (every(t[i + 2], r => r.tag.endsWith("nom") || !!r.poss && /gen$/.test(r.tag)) && certain(v) && !some(v, r => r.tag.endsWith(want))) { const r = v.r.find(finite)!; put("person", "form", v, v, r.cls === "neg" ? { pl1: "emme", pl2: "ette", pl3: "eivät" }[want] : conj(r.lemma, `${r.tag.split(".")[0]}.${want}`), r.lemma); }
      } else {
        const j = skip(i + 1), v = t[j]!;
        if (some(v, finite) && !(some(p, r => r.cls === "neg") && near(p, k)) && !(person === "pl1" && some(v, r => /^(pres|past)\.pass$/.test(r.tag))) && !(some(p, finite) && near(p, k) && some(v, r => r.tag === "inf1")) && !(some(v, r => r.cls === "neg") && some(t[j + 1], r => r.tag === "pass.neg")) && !some(v, r => finite(r) && r.tag.endsWith(person)) && !(j > i + 1 && some(v, nominal)) && !some(v, r => r.cls === "word")) {
          const inf = t.slice(j + 1, j + 4).some(x => some(x, r => r.tag === "inf1")), must = lemmaIs(v, set("pitää täytyä")) && some(v, r => /sg3$/.test(r.tag)), gen = lex.inflect(who.lemma, `${who.tag.slice(0, 2)}.gen`)[0] ?? "";
          if (must && inf) put("necessity", "form", k, k, like(k.text, gen), who.lemma);
          else if (lemmaIs(v, "olla") && person === "sg1" && v.low === "on") { if (t[j + 1]?.low === "pakko") put("necessity", "form", k, k, like(k.text, "minun"), "minä"); else if (ends(t[j + 1]) || some(t[j + 1], cased("nom"))) put("have", "form", k, v, `${like(k.text, "minulla")} on`); }
          else if (!(person === "sg3" && some(v, nominal))) { const r = v.r.find(finite)!; put("person", "form", v, v, r.cls === "neg" ? { sg1: "en", sg2: "et", sg3: "ei", pl1: "emme", pl2: "ette", pl3: "eivät" }[person] : conj(r.lemma, `${r.tag.split(".")[0]}.${person}`), r.lemma); }
        }
        const o = t[j + 1];
        if (lemmaIs(v, "olla") && some(v, finite) && near(v, o)) {
          const have = `${like(k.text, lex.inflect(who.lemma, `${who.tag.slice(0, 2)}.ade`)[0] ?? "")} ${conj("olla", `${v.r.find(finite)!.tag.split(".")[0]}.sg3`)}`;
          if (o!.low === "pakko") put("necessity", "form", k, v, `${like(k.text, lex.inflect(who.lemma, `${who.tag.slice(0, 2)}.gen`)[0] ?? "")} ${conj("olla", `${v.r.find(finite)!.tag.split(".")[0]}.sg3`)}`, who.lemma);
          else if (every(o, r => r.cls === "num" && r.tag === "sg.nom") && !/^(\d|vuot)/.test(t[j + 2]?.low ?? "") && t.slice(j + 2, j + 4).some(x => every(x, r => noun(r) && r.tag === "sg.par"))) put("have", "form", k, v, have);
          else if (every(o, r => STATE.has(r.lemma) && r.tag === "sg.nom") && person.startsWith("sg") && (ends(o) || CONJ.test(t[j + 2]?.low ?? ""))) put("have", "form", k, v, have);
        }
        if (person === "pl1" && some(v, r => r.tag === "pres.pass" || r.tag === "past.pass") && !some(v, r => finite(r) && r.tag.endsWith("pl1"))) { const r = v.r.find(x => x.tag.endsWith(".pass"))!; put("spoken", "tone", v, v, conj(r.lemma, `${r.tag.split(".")[0]}.pl1`), r.lemma); }
        if (p && /^on(ko)?$/.test(p.low) && p.low === "onko" && near(p, k) && every(n, r => noun(r) && /par$|nom$/.test(r.tag) && (MASS.has(r.lemma) || STATE.has(r.lemma) || r.lemma === "aika"))) put("have", "form", k, k, lex.inflect(who.lemma, `${who.tag.slice(0, 2)}.ade`)[0], who.lemma);
      }
    }
    /* a plural subject with a singular verb: lapset leikkii, vanhempani ei puhu */
    const parents = /^vanhempa(ni|si|mme|nne|nsa)$/.test(k.low), starts = t.slice(from, i).every(x => some(x, r => /gen$/.test(r.tag) || r.tag === "pl.nom" || r.cls === "word"));
    if ((parents || every(k, r => noun(r) && r.tag === "pl.nom")) && starts && near(k, n) && every(n, verbish) && some(n, r => finite(r) && /sg3$/.test(r.tag)) && !lemmaIs(n, set("pitää täytyä saada")) && !(t[from]!.low === "jos" && some(n, r => r.tag === "cond.sg3" && (HAS_OBJECT.has(r.lemma) || r.lemma === "maalata")) && !some(k, r => PERSON.has(r.lemma))) && !(some(n, r => r.tag === "inf1") && some(p, finite)) && !around(i).some(x => x !== n && certain(x) && x.start > n!.start && !t.slice(i, t.indexOf(x)).some(y => CONJ.test(y.low)))
      && !t.slice(i + 2, i + 5).some(x => some(x, r => r.part === "ttu" || r.part === "tava" || r.tag === "inf1")) && !some(t[i + 2], r => noun(r) && r.tag.endsWith("nom")) && !(t[i + 2]?.cap && !looksLocal(t[i + 2]!.low))) {
      const r = n!.r.find(x => finite(x) && /sg3$/.test(x.tag))!; put("person", "form", n!, n!, r.cls === "neg" ? "eivät" : conj(r.lemma, r.tag.replace("sg3", "pl3")), r.lemma);
    }
    /* Olena ja Mikko järjesti */
    if (k.low === "ja" && p && n && near(p, k) && near(k, n) && near(n, t[i + 2]) && certain(t[i + 2]!) && !some(t[i + 2], r => r.tag.includes("pl") || r.cls === "neg" || /^(olla|pitää|täytyä)$/.test(r.lemma))) {
      const sole = (x: Tok) => x.r.length ? every(x, r => r.tag === "sg.nom" && r.cls !== "adj") : x.cap && lex.isPerson(x.text);
      if (sole(p) && sole(n) && t.slice(from, i - 1).every(x => some(x, r => /nom$|gen$/.test(r.tag)))) { const v = t[i + 2]!, r = v.r.find(x => finite(x) && /sg3$/.test(x.tag)); if (r) put("person", "form", v, v, conj(r.lemma, r.tag.replace("sg3", "pl3")), r.lemma); }
    }
    /* minulla pitää mennä, sinun täydyt ottaa */
    if (/^(minulla|sinulla|hänellä|meillä|teillä|heillä|minulle|sinulle)$/.test(k.low) && near(k, n) && lemmaIs(n, set("pitää täytyä")) && some(n, r => /sg3$/.test(r.tag)) && some(t[i + 2], r => r.tag === "inf1" && !/^(olla|tulla|sattua|käydä|jäädä)$/.test(r.lemma)))
      put("necessity", "form", k, k, like(k.text, lex.inflect(k.r[0]!.lemma, `${k.r[0]!.tag.slice(0, 2)}.gen`)[0] ?? ""), "pitää");
    if (/^(minun|sinun|meidän|teidän|heidän|hänen)$/.test(k.low) && near(k, n) && every(n, r => /^(täytyä|pitää)$/.test(r.lemma) && finite(r) && !/sg3$/.test(r.tag)) && t.slice(i + 2, i + 5).some(x => some(x, r => r.tag === "inf1"))) put("necessity", "form", n!, n!, conj(n!.r[0]!.lemma, `${n!.r[0]!.tag.split(".")[0]}.sg3`), n!.r[0]!.lemma);
    /* 3. after the negation */
    if (some(k, r => r.cls === "neg") && near(k, n) && !(k.low === "et" && (/,/.test(k.gap) || p && near(p, k) && some(p, r => finite(r)) || some(n, r => r.cls === "pron" && r.lemma !== "sinä")))) {
      const j = skip(i + 1), v = t[j]!, neg = k.r.find(r => r.cls === "neg")!, plural = /pl/.test(neg.tag);
      const right = (r: Reading) => /neg$/.test(r.tag) || (r.part === "nut" || r.part === "ttu") && /nom$/.test(r.tag) ;
      if (v.r.length && !some(v, right) && (every(v, r => verbish(r) || r.part === "va" || r.cls === "adj" && /v[aä]t?$/.test(v.low)) || some(v, r => r.tag === "inf1") && every(v, r => verbish(r) || r.tag === "pl.par") && every(p, r => r.cls === "noun" && r.tag === "sg.nom")) && some(v, verbish)) {
        const r = v.r.find(finite) ?? v.r.find(x => x.tag === "inf1");
        if (r) put("negation", "form", v, v, /^past/.test(r.tag) ? nut(r, plural ? "pl.nom" : "sg.nom") : conj(r.lemma, /^cond/.test(r.tag) ? "cond.neg" : "pres.neg"), r.lemma);
      }
      if (plural && some(v, r => r.part === "nut" && r.tag === "sg.nom") && neg.tag !== "pres.pl2") put("negation", "form", v, v, nut(v.r.find(r => r.part === "nut")!, "pl.nom"), v.r.find(r => r.part === "nut")!.lemma);
      /* 4. nothing of it: minulla ei ole auto, en osta auton, emme tilanneet ruoan */
      const has = lemmaIs(v, "olla") && neg.tag === "pres.sg3" && some(p, r => /\.ade$/.test(r.tag)), act = some(v, r => (r.tag === "pres.neg" || r.tag === "cond.neg" || r.part === "nut") && HAS_OBJECT.has(r.lemma)), q = near(v, t[j + 1]) ? phrase(next(j)) : null;
      if (q && (has || act) && !(has && (/^(nälkä|jano|kiire|ikävä|olo|kylmä|kuuma)$/.test(q.head[0]!.lemma) || q.tags.every(x => x === "pl.nom"))) && inCase(q, act ? "gen" : "nom gen") && (!headIs(q, TIME) || has && headIs(q, set("aika"))) && q.head.every(r => r.cls === "noun") && alone(q)) put("none", "form", t[q.a]!, t[q.b]!, turn(q, "par"), q.head[0]!.lemma);
    }
    if (/^älkää(kä)?$/.test(k.low) && near(k, n) && every(n, verbish) && !some(n, r => r.tag === "imp.neg")) put("negation", "form", n!, n!, conj(n!.r[0]!.lemma, "imp.neg"), n!.r[0]!.lemma);
    if (/^älä(kä)?$/.test(k.low) && near(k, n) && every(n, verbish) && !some(n, r => r.tag === "pres.neg")) put("negation", "form", n!, n!, conj(n!.r[0]!.lemma, "pres.neg"), n!.r[0]!.lemma);
    /* minulla on auton; minulla on 30 vuotta */
    if (some(k, r => r.tag.endsWith(".ade") && (r.cls === "pron" || r.cls === "noun")) && near(k, n) && /^(on|oli|olisi)$/.test(n!.low)) {
      const q = phrase(i + 2), o = t[i + 2];
      if (q && near(n, o) && inCase(q, "gen") && q.head.every(r => r.cls === "noun" && !r.poss) && ends(t[q.b])) put("have", "form", t[q.a]!, t[q.b]!, turn(q, "nom"), q.head[0]!.lemma);
      const r = k.r.find(x => x.cls === "pron"), person = r && PRONOUN[r.lemma];
      if (r && person && o && /^\d{1,2}$/.test(o.text) && t[i + 3]?.low === "vuotta" && ends(t[i + 3])) put("age", "form", k, t[i + 3]!, `${like(k.text, lex.inflect(r.lemma, `${r.tag.slice(0, 2)}.nom`)[0] ?? "")} ${conj("olla", `pres.${person}`)} ${o.text} vuotta vanha`);
    }
    /* 5. a verb after a verb; what a verb asks for */
    const after = i > from && t.slice(from, i).some(x => every(x, verbish) && some(x, r => finite(r) || r.cls === "neg"));     // unohdin kertoa, täytyy maksaa
    const first = (after ? k.r.find(r => r.tag === "inf1") : undefined) ?? [...k.r].sort((a, b) => (lex.rank.get(a.lemma) ?? 1e5) - (lex.rank.get(b.lemma) ?? 1e5)).find(r => r.cls === "verb" && (finite(r) || r.tag.endsWith("neg") || r.tag === "inf1")) ?? k.r.find(r => r.part === "nut" && r.tag.endsWith("nom"));
    const isVerb = !!first && (every(k, r => verbish(r) || r.part === "nut") || acts(i) || first.tag === "inf1" && after);
    if (first && isVerb && near(k, n)) {
      const j = skip(i + 1), v = t[j]!, sees = (r: Reading) => verbish(r) || r.part === "ma" || r.part === "va" || noun(r) && /nom$/.test(r.tag);
      if (INF1.has(first.lemma) && !some(v, r => /^inf1$|neg$/.test(r.tag) && r.tag !== "pres.neg" || r.tag === "pres.neg" && /neg$/.test(first.tag)) && every(v, sees) && some(v, r => finite(r) || r.tag === "inf3.ill" || r.tag === "imp.sg2")) { const r = v.r.find(x => x.cls === "verb" || x.part === "ma"); if (r) put("infinitive", "form", v, v, conj(r.lemma, "inf1"), first.lemma); }
      const into = INF3.has(first.lemma) || first.lemma === "tulla" && !/sg3$/.test(first.tag), visit = first.lemma === "käydä";
      if (into || visit) for (let m = i + 1; m <= Math.min(to, i + 5) && near(t[m - 1], t[m]); m++) {
        const x = t[m]!;
        if (some(x, r => r.tag === "inf1") && every(x, r => r.cls === "verb")) { const r = x.r.find(y => y.tag === "inf1")!; if (m === i + 1 || !visit) put("purpose", "form", x, x, conj(r.lemma, visit ? "inf3.ine" : "inf3.ill"), first.lemma); break; }
        if (every(x, verbish) || CONJ.test(x.low)) break;
      }
      if (/^(pyytää|neuvoa|kehottaa|auttaa|opettaa)$/.test(first.lemma)) { const q = phrase(i + 1), x = q && t[q.b + 1]; if (q && inCase(q, "par") && headIs(q, PERSON) && near(t[q.b], x!) && some(x!, r => r.tag === "inf1") && every(x!, r => r.cls === "verb")) put("ask", "form", x!, x!, conj(x!.r.find(r => r.tag === "inf1")!.lemma, "inf3.ill"), first.lemma); }
      if (/^(pitää|täytyy|pitäisi|täytyisi|piti|pitäisikö|pitääkö)$/.test(k.low) && some(p, cased("gen")) && every(v, r => r.cls === "verb" && !/^inf1$|neg$/.test(r.tag)) && some(v, finite)) put("infinitive", "form", v, v, conj(v.r[0]!.lemma, "inf1"), first.lemma);
      const personal = /(sg1|sg2|pl1|pl2)$/.test(first.tag) || first.part === "nut" && t.slice(from, i).some(x => some(x, r => finite(r) && /(sg1|sg2|pl1|pl2)$/.test(r.tag))), subject = t.slice(from, i).some(x => every(x, r => r.tag.endsWith("nom") || !!r.poss) && some(x, r => nominal(r))), quoted = /["«»“”]/.test(text.slice(k.end, t[Math.min(to, i + 4)]!.end));
      const c = next(i, true), here = near(k, n) && !quoted ? phrase(next(i)) : null, q = near(k, n) && !quoted ? phrase(c) : null, main = !CONJ.test(t[c]?.low ?? "");
      /* 6. the case a verb asks for */
      const g = GOVERNS[first.lemma];
      if (g && q && main && t[q.b]!.low !== "loput" && t[q.b]!.low !== "paikalle" && !(headIs(q, MONTH) && inCase(q, "ine")) && !(t[q.a]!.low === "joku" && !personal) && !(headIs(q, SPAN) && (g[1] === "par" || /^(ennen|sitten|myöhemmin|aikaisemmin|aiemmin)$/.test(t[q.b + 1]?.low ?? ""))) && !WITH_GENITIVE.has(t[q.b + 1]?.low ?? "") && !(t[q.b + 1]?.cap && near(t[q.b], t[q.b + 1]) && !every(t[q.b + 1], r => /\.(ine|ela|ill|ade|abl|all)$/.test(r.tag))) && !/-$/.test(text.slice(0, t[q.b]!.end + 1)) && !some(t[q.b], r => r.tag === "inf1") && inCase(q, g[0]) && alone(q) && !(g[1] === "par" && headIs(q, TIME)) && !/^(kello|klo)$/.test(q.head[0]!.lemma) && !(first.clitic?.startsWith("k") && q.tags.some(x => x.endsWith("nom"))) && !(first.lemma === "nauttia" && inCase(q, "par") && /(juoma|alkoholi|ateria|lounas|kahvi|tee|vesi|viini|olut|ruoka)$/.test(q.head[0]!.lemma)) && !(first.lemma === "soittaa" && !headIs(q, PERSON)) && !(/^(vilkuttaa|hymyillä)$/.test(first.lemma) && !headIs(q, PERSON)) && !(first.lemma === "vastata" && inCase(q, "par") && !/^(kysymys|viesti|kirje|sähköposti|puhelin|tarjous|puhelu|kutsu)$/.test(q.head[0]!.lemma)) && !(q.tags.some(x => x.endsWith("nom")) && !personal && (some(k, r => r.part === "va") || t[q.b + 1] && near(t[q.b], t[q.b + 1]))) && !t.slice(from, i).some(x => some(x, r => r.tag.endsWith(`.${g[1]}`)) && !every(x, r => TIME.has(r.lemma))) && q.head.every(r => r.cls === "noun" || r.cls === "pron")
        && !(q.tags.some(x => x.endsWith("nom")) && (t[q.a]!.cap || !personal && !subject && first.tag !== "inf1")) && !t.slice(from, to + 1).some((x, m) => m + from !== q.b && some(x, r => nominal(r) && r.tag.endsWith(g[1]) && r.cls !== "adj") && g[1] !== "par"))
        put("government", "form", t[q.a]!, t[q.b]!, turn(q, first.lemma === "vastata" && headIs(q, PERSON) ? "all" : g[1]), first.lemma);
      /* olen kiinnostunut suomen kieli: the owner stands right, the thing itself is left as in the dictionary */
      let own = q; while (own && own.a === own.b && every(t[own.b], r => r.tag.endsWith("gen")) && near(t[own.b], t[own.b + 1])) own = phrase(own.b + 1);
      const asked = g?.[1] ?? (first.lemma === "pitää" ? "ela" : undefined);
      if (own && own !== q && main && personal && asked && asked !== "par" && inCase(own, "nom") && own.head.every(r => r.cls === "noun" && !r.poss) && !headIs(own, TIME) && !headIs(own, HOLDS) && ends(t[own.b])) put("government", "form", t[own.a]!, t[own.b]!, turn(own, asked), first.lemma);
      const tell = TO_PERSON[first.lemma];
      if (tell && q && inCase(q, tell[0]) && q.head.every(r => PERSON.has(r.lemma)) && alone(q)) put("tell", "form", t[q.a]!, t[q.b]!, turn(q, tell[1]), first.lemma);
      /* 7. where to, where, from where */
      if (GOING.has(first.lemma) && here && ((q: Phrase) => inCase(q, first.lemma === "muuttaa" ? "nom gen" : "nom gen ine ade") && q.head.every(r => !r.poss && place(r)) && alone(q) && q.a === q.b && !(q.tags.some(x => x.endsWith("nom")) && !personal && !subject))(here)) put("where-to", "form", t[here.a]!, t[here.b]!, turn(here, onto(here.head[0]!.lemma) ? "all" : "ill"), here.head[0]!.lemma);
      if (GOING.has(first.lemma) || first.lemma === "tulla") for (let m = i + 1; m <= to && near(t[m - 1], t[m]) && !CONJ.test(t[m]!.low); m++) {
        const x = t[m]!; if (every(x, r => (ONLY_ONTO.has(r.lemma) || r.lemma === "loma") && /sg\.(ill|ela)$/.test(r.tag))) put(/ill$/.test(x.r[0]!.tag) ? "where-to" : "where", "form", x, x, recast(x, /ill$/.test(x.r[0]!.tag) ? "sg.all" : "sg.abl"), x.r[0]!.lemma);
      }
      if (BEING.has(first.lemma) && q && inCase(q, "nom gen ill all") && q.a === q.b && q.head.every(r => !r.poss && place(r) && !(first.lemma === "opiskella" && LANGUAGE.has(r.lemma))) && alone(q) && !(q.tags.some(x => x.endsWith("nom")) && !personal && !subject)) put("where", "form", t[q.a]!, t[q.b]!, turn(q, onto(q.head[0]!.lemma) ? "ade" : "ine"), q.head[0]!.lemma);
      if (BUYING.has(first.lemma)) for (let m = i + 1; m <= to && near(t[m - 1], t[m]) && !CONJ.test(t[m]!.low); m++) {
        const x = t[m]!; if (every(x, r => place(r) && !r.poss && (/sg\.ine$/.test(r.tag) || /sg\.ela$/.test(r.tag) && ONLY_ONTO.has(r.lemma)) && !lex.names.has(r.lemma) && !/^(työ|talo|maa|kaupunki|loma|matka|asunto|kokous|juhla)$/.test(r.lemma))) put("buy-where", "form", x, x, recast(x, onto(x.r[0]!.lemma) ? "sg.abl" : "sg.ela"), x.r[0]!.lemma);
      }
      /* asunut viidessä vuodessa → viisi vuotta */
      if (/^(asua|olla|työskennellä|opiskella|odottaa|tuntea)$/.test(first.lemma)) for (let m = i + 1; m < to; m++) {
        const x = t[m]!, y = t[m + 1]!; if (every(x, r => r.cls === "num" && r.tag === "sg.ine") && every(y, r => /^(vuosi|kuukausi|viikko|päivä|tunti)$/.test(r.lemma) && r.tag === "sg.ine") && !t.slice(i + 1, m).some(z => some(z, r => r.part === "nut")) && !later0(i).some(z => some(z, r => r.part === "nut"))) put("duration", "form", x, y, `${lex.reinflect(x.r[0]!, "sg.nom")[0] ?? x.r[0]!.lemma} ${recast(y, "sg.par")}`);
      }
      /* 8. the whole thing: ostin uusi auto → uuden auton */
      const clause = t.slice(from, to + 1), must = clause.some(x => /^(pitää|täytyy|pitäisi|täytyisi|piti|täytyi|pakko|kannattaa|kannattaisi)$/.test(x.low)), denied = clause.some(x => some(x, r => r.cls === "neg"));
      if (HAS_OBJECT.has(first.lemma) && q && main && !denied && alone(q) && q.head.every(r => r.cls === "noun" && !r.poss) && (!headIs(q, TIME) || headIs(q, set("aika")) && /^(haluta|varata|saada|tarvita|tilata|perua)$/.test(first.lemma)) && !t[q.a]!.cap && !(t[q.b + 1]?.cap && near(t[q.b], t[q.b + 1]) && !every(t[q.b + 1], r => /\.(ine|ela|ill|ade|abl|all)$/.test(r.tag))) && !some(t[q.b], finite) && !/^(puoli|kello|kaikki|nolla)$/.test(q.head[0]!.lemma)) {
        const mine = first.tag === "inf1" ? !must && some([...t.slice(from, i)].reverse().find(x => some(x, finite)), r => finite(r) && /(sg1|sg2|pl1|pl2)$/.test(r.tag)) : personal || subject && t.slice(from, i).some(x => some(x, r => r.cls === "pron" && /^(hän|he|joku|kuka)$/.test(r.lemma)));
        if (mine && !(first.tag === "inf1" && !t.slice(from, i).some(x => some(x, r => finite(r) && /(sg1|sg2|pl1|pl2)$/.test(r.tag)))) && q.tags.every(x => x === "sg.nom")) put("object", "form", t[q.a]!, t[q.b]!, turn(q, wholeOrPart(first.lemma, q.head[0]!.lemma, q.a < q.b)), q.head[0]!.lemma);
        if (first.tag === "inf1" && must && q.tags.every(x => x === "sg.gen")) put("object-must", "form", t[q.a]!, t[q.b]!, turn(q, headIs(q, MASS) ? "par" : "nom"), q.head[0]!.lemma);
      }
      /* 9. perfect: olen asui, olemme tehnyt, viime vuonna olen käynyt */
      if (first.lemma === "olla" && finite(first)) {
        const a = skip(i + 1), x = t[a]!, plural = /pl/.test(first.tag);
        if (/^pres|^past/.test(first.tag) && every(x, r => finite(r) && r.cls === "verb" && r.lemma !== "olla") && !/sg3$/.test(first.tag)) put("perfect", "form", x, x, nut(x.r[0]!, plural ? "pl.nom" : "sg.nom"), x.r[0]!.lemma);
        if (/pl[13]$/.test(first.tag)) for (let m = i + 1; m <= Math.min(to, i + 4) && near(t[m - 1], t[m]); m++) { const y = t[m]!; if (some(y, r => r.part === "nut" && r.tag === "sg.nom") && every(y, r => r.tag === "sg.nom")) { put("plural-predicate", "form", y, y, ADAPTED.has(y.low) ? lex.inflect(y.low, "pl.par")[0] ?? recast(y, "pl.par") : nut(y.r.find(r => r.part === "nut")!, "pl.nom"), y.low); break; } if (!adverb(y) && some(y, r => nominal(r) && !/^(kaikki|me|te|he|itse)$/.test(r.lemma)) || CONJ.test(y.low)) break; }
        if (/sg1|sg2|pl1/.test(first.tag) && every(x, r => r.part === "ttu" && r.tag === "sg.nom") && near(x, t[a + 1]) && (() => { const z = phrase(a + 1); return !!z && inCase(z, "par gen"); })()) put("perfect", "form", x, x, nut(x.r[0]!, plural ? "pl.nom" : "sg.nom"), x.r[0]!.lemma);
        const twin = x.low.replace(/([lnrs])([uy]t)$/, "$1$1$2"); if (!some(x, r => r.part === "nut") && twin !== x.low && lex.read(twin).some(r => r.part === "nut")) put("word-length", "spelling", x, x, twin, lex.read(twin)[0]!.lemma);
      }
      /* 10. becoming and playing */
      if (first.lemma === "tulla" && personal) { const x = t[next(i)]!; if (every(x, r => (r.cls === "adj" || r.part === "nut") && r.tag === "sg.nom") && ends(x)) put("become", "form", x, x, recast(x, "sg.tra"), x.r[0]!.lemma); }
      if (first.lemma === "pelata" && finite(first) && q && headIs(q, INSTRUMENT)) put("word-choice", "form", k, k, like(k.text, conj("soittaa", first.tag) ?? ""), "soittaa");
      if (/^(puhua|osata|ymmärtää|kirjoittaa|nukkua|laulaa|toimia|sujua|mennä|voida)$/.test(first.lemma)) for (let m = i + 1; m <= to && near(t[m - 1], t[m]) && !some(t[m], verbish); m++) if (t[m]!.low === "hyvä" && ends(t[m])) put("well", "form", t[m]!, t[m]!, "hyvin", "hyvin");
    }
    /* Osta maidon! */
    if (opens && first && near(k, n) && every(k, verbish) && some(k, r => /^imp\.(sg2|pl2)$/.test(r.tag)) && (!some(k, finite) || k.first && /^[^.?]*!/.test(text.slice(k.end))) && k.r.some(r => HAS_OBJECT.has(r.lemma))) { const q = phrase(next(i)); if (q && q.tags.every(x => x === "sg.gen") && q.head.every(r => r.cls === "noun" && !r.poss) && !headIs(q, TIME) && ends(t[q.b])) put("imperative", "form", t[q.a]!, t[q.b]!, turn(q, headIs(q, MASS) ? "par" : "nom"), q.head[0]!.lemma); }
    /* 11. numbers and amounts */
    if (near(k, n) && lemmaIs(n, "vuotias") && (/^\d{1,3}$/.test(k.text) || every(k, r => r.cls === "num" && r.tag === "sg.nom"))) put("compound", "spelling", k, n!, /^\d/.test(k.text) ? `${k.text}-${n!.text}` : `${k.text}${n!.low}`, "vuotias");
    const digits = /^\d+$/.test(k.text), count = digits ? Number(k.text) > 1 && Number(k.text) < 1900 && !k.after.startsWith(".") : some(k, r => r.cls === "num" && r.tag === "sg.nom" && r.lemma !== "yksi") && !some(k, r => r.cls !== "num" && r.cls !== "word");
    if (count && near(k, n) && !n!.cap && n!.low !== "kaikki" && every(n, r => noun(r) && /nom$|pl\.par$|sg\.gen$/.test(r.tag) && !r.poss) && !some(n, r => r.tag === "sg.gen" && (digits || near(n, t[i + 2]) && some(t[i + 2], nominal))) && !(p && /^(klo|numero|kello|linja|bussi|luokka|sivu|vuosi|huone|talo|raitiovaunu|juna)/.test(p.low)) && !/^(artikla|kohta|luku|momentti|pykälä|kerros|kappale|luokka|kello|nolla)$/.test(n!.r[0]!.lemma)) put("quantity", "form", n!, n!, recast(n!, "sg.par"), k.low);
    if (every(k, r => MEASURE.has(r.lemma)) && near(k, n) && !(p && !near(p, k))) { const q = phrase(i + 1); if (q && inCase(q, "nom") && q.head.every(r => r.cls === "noun" && !r.poss && !MEASURE.has(r.lemma)) && !(some(k, r => r.tag === "sg.nom") && !(p && some(p, r => r.cls === "num")))) put("quantity", "form", t[q.a]!, t[q.b]!, turn(q, "par"), k.r[0]!.lemma); }
    if ((/^(paljon|vähän|enemmän|vähemmän|liikaa|tarpeeksi|monta|pari)$/.test(k.low) && near(k, n) && every(n, r => noun(r) && /nom$/.test(r.tag) && !r.poss && !r.lemma.endsWith("inen") && !lex.names.has(r.lemma)) && !some(n, r => r.type === 16) && !(some(n, r => r.cls === "adj") && !some(n, r => r.cls === "noun")) && !(p && /^(kuinka|miten)$/.test(p.low))) || k.low === "monta" && near(k, n) && every(n, r => noun(r) && r.tag === "pl.par")) { const r = n!.r[0]!; put(/^(monta|pari)$/.test(k.low) ? "quantity" : "much", "form", n!, n!, recast(n!, /^(monta|pari)$/.test(k.low) || MASS.has(r.lemma) || /(us|ys|nta|ntä|minen)$/.test(r.lemma) && r.tag.startsWith("sg") ? "sg.par" : "pl.par"), k.low); }
    if (every(k, r => r.tag === "sg.par" && noun(r)) && p && (/^\d+$/.test(p.text) && Number(p.text) < 1900 || every(p, r => r.cls === "num" && r.tag === "sg.nom")) && near(p, k) && near(k, n) && every(n, r => finite(r) && /pl3$/.test(r.tag)) && !(near(t[i - 2], p) && (some(t[i - 2], nominal) || /^(ja|sekä|tai)$/.test(t[i - 2]!.low)))) put("number-verb", "form", n!, n!, conj(n!.r[0]!.lemma, n!.r[0]!.tag.replace("pl3", "sg3")), n!.r[0]!.lemma);
    /* monet nuori, tämä kengät */
    if (near(k, n) && every(n, r => noun(r) || adjective(r)) && (some(n, noun) || near(n, t[i + 2]) && some(t[i + 2], finite)) && !n!.cap) {
      const nn = n!.r[0]!;
      if (/^(monet|kaikki|useat|jotkut|nämä|nuo)$/.test(k.low) && every(n, r => r.tag === "sg.nom") && !(near(n, t[i + 2]) && some(t[i + 2], r => noun(r) && !finite(r))) && k.low !== "kaikki") put("these", "form", n!, n!, recast(n!, "pl.nom"), k.low);
      const dem = k.r.find(r => r.cls === "pron" && /^(tämä|tuo|nämä|nuo)$/.test(r.lemma));
      if (dem && dem.tag.endsWith("nom") && every(k, r => r.cls === "pron") && !k.r.some(a => n!.r.some(b => a.tag === b.tag || b.poss)) && nn.tag.slice(3) !== "gen" && nn.tag.slice(3) !== "par") { const pl = nn.tag.startsWith("pl"), l = /tämä|nämä/.test(dem.lemma) ? (pl ? "nämä" : "tämä") : pl ? "nuo" : "tuo", f = lex.inflect(l, nn.tag)[0]; if (f) put("these", "form", k, k, like(k.text, f), nn.lemma); }
    }
    /* 12. before and after the small words of place, time and company */
    if (WITH_GENITIVE.has(k.low) && p && near(p, k) && !(/^(päälle|läpi)$/.test(k.low) && t.slice(from, i).some(x => some(x, r => (k.low === "läpi" ? /^(käydä|lukea|katsoa|päästä)$/ : /^(pukea|laittaa|panna|vetää|kytkeä|ottaa)$/).test(r.lemma))))) {
      const local = /^(ine|ela|ill|ade|abl|all)$/, wrong = (r: Reading) => cased("nom", "par")(r) || local.test(r.tag.slice(3)) && nominal(r);
      if (every(p, r => wrong(r) && !r.poss && !/^(num|part|adj)$/.test(r.cls) && !/^(joka|mikä|se|kaikki|moni|muu|itse|kello)$/.test(r.lemma)) && !(FREE.has(k.low) && (ends(k) || !some(p, r => r.tag === "sg.nom"))) && !(p.r.every(r => local.test(r.tag.slice(3))) && !/^(kanssa|jälkeen|luona|takia|vuoksi|aikana|taakse|eteen|viereen|vieressä)$/.test(k.low)) && !(k.low === "kautta" || k.low === "luo")) {
        let a = i - 1; const tag = p.r[0]!.tag; while (a > from && near(t[a - 1], t[a]) && every(t[a - 1], r => adjective(r)) && some(t[a - 1], r => r.tag === tag)) a--;
        const q: Phrase = { a, b: i - 1, tags: [tag], head: p.r }; put("adposition", "form", t[a]!, p, turn(q, "gen"), k.low);
      } else if (k.low === "kanssa" && n && near(k, n) && !some(p, r => !!r.poss || /gen$/.test(r.tag)) && !some(p, nominal)) { const q = phrase(i + 1); if (q && inCase(q, "nom gen") && alone(q)) put("adposition-order", "form", k, t[q.b]!, `${turn(q, "gen") ?? ""} kanssa`, "kanssa"); }
    }
    if (PARTITIVE_AFTER.has(k.low) && p && near(p, k) && every(p, r => cased("nom", "gen", "all")(r) && r.cls !== "adj" && !r.poss) && !(k.low === "pitkin" && ends(k) === false && some(n, cased("par")))) put("adposition", "form", p, p, recast(p, `${p.r[0]!.tag.slice(0, 2)}.par`), k.low);
    if (PARTITIVE_BEFORE.has(k.low) && near(k, n) && !(k.low === "ennen" && /^(sitä|tätä)$/.test(p?.low ?? ""))) {      // sitä ennen = before that
      const q = phrase(i + 1), x = q && t[q.b + 1], gen = q && inCase(q, "gen");
      if (q && inCase(q, "nom gen ela") && q.head.every(r => !r.poss && r.lemma !== "se" && r.lemma !== "kello") && !(near(t[q.b], x!) && (gen ? some(x!, r => nominal(r) && r.cls !== "pron") : some(x!, r => finite(r) || /pass/.test(r.tag) || noun(r)) || some(x!, noun) || k.first)) && !(k.first && some(t[q.b], verbish))) put("before", "form", t[q.a]!, t[q.b]!, turn(q, "par"), k.low);
    }
    /* 13. when */
    if (every(k, r => WEEKDAY.has(r.lemma) && r.tag === "sg.nom") && !k.after.startsWith("-") && !(near(k, n) && (some(n, finite) || some(n, r => noun(r) && !/^(klo|kello)$/.test(n!.low)))) && !(p && near(p, k) && (some(p, r => nominal(r) && r.cls !== "noun" || /^(olla|sopia|käydä)$/.test(r.lemma)) || /^(ja|tai|eli|on|ensi|viime|joka)$/.test(p.low))) && verbAround(i, r => !/^(olla|sopia|käydä|valita|ehdottaa|tarkoittaa)$/.test(r.lemma))) put("when", "form", k, k, recast(k, "sg.ess"), k.low);
    if (every(k, r => /^(arkipäivä|viikonloppu)$/.test(r.lemma) && r.tag === "pl.ine") || every(k, r => WEEKDAY.has(r.lemma) && /ine$/.test(r.tag))) { const l = k.r[0]!.lemma, pl = k.r[0]!.tag.startsWith("pl"); put("when", "form", k, k, pl ? like(k.text, `${lex.inflect(l, "pl.ine")[0]!.slice(0, -3)}sin`) : recast(k, "sg.ess"), l); }
    if (every(k, r => /^(ilta|aamu|yö)$/.test(r.lemma) && r.tag === "sg.ine") && !(p && near(p, k) && (/^(kertaa|joka|viime|ensi|\d+)$/.test(p.low) || some(p, r => /gen$|ine$/.test(r.tag) || r.cls === "num")))) put("when", "form", k, k, recast(k, "sg.ade"), k.r[0]!.lemma);
    if (every(k, r => MONTH.has(r.lemma) && r.tag === "sg.nom") && !(near(k, n) && some(n, finite)) && !(/^(jo|taas|vielä)$/.test(p?.low ?? "") && /^(on|oli)$/.test(t[i - 2]?.low ?? "")) && p?.low !== "kuin" && !/[-/]$/.test(k.gap) && !(p && near(p, k) && (some(p, r => nominal(r) || r.lemma === "olla") || /^(ja|tai|eli|on|ensi|viime|joka)$/.test(p.low)))) put("month", "form", k, k, recast(k, p && /^\d+$/.test(p.text) ? "sg.par" : "sg.ine"), k.low);
    if (/^(viime|ensi)$/.test(k.low) && p?.low !== "koko" && near(k, n) && every(n, r => noun(r) && /^sg\.(nom|ine|gen|ade|ess)$/.test(r.tag)) && verbAround(i) && !(some(n, r => /nom$|gen$/.test(r.tag)) && near(n, t[i + 2]) && some(t[i + 2], r => finite(r) || noun(r))) && !verbAround(i, r => /^(sopia|käydä)$/.test(r.lemma))) {
      const l = n!.r[0]!.lemma, tag = /^(viikko|kerta)$/.test(l) ? "sg.ade" : /^(vuosi|kesä|talvi|syksy|kevät|yö|ilta|viikonloppu|joulu)$/.test(l) || WEEKDAY.has(l) ? "sg.ess" : l === "kuukausi" || l === "kuu" || MONTH.has(l) ? "sg.ine" : null;
      if (tag && !n!.r.some(r => r.tag === tag) && !(/^(kesä|talvi|syksy|kevät|ilta)$/.test(l) && some(n, r => r.tag === "sg.ade"))) put("last-week", "form", n!, n!, l === "vuosi" ? "vuonna" : l === "kuukausi" ? "kuussa" : recast(n!, tag), l);
    }
    if (some(k, r => r.cls === "num" && r.tag === "sg.nom") && near(k, n) && n!.low === "kello" && !(p && /^(kello|klo)$/.test(p.low))) put("clock", "form", k, n!, `${like(k.text, "kello")} ${k.low}`);
    if (/^(eilen|toissapäivänä)$/.test(k.low) || k.low === "viime" && n && /^(viikolla|vuonna|kesänä|kesällä|kuussa|viikonloppuna|yönä|talvena|syksynä|keväänä)$/.test(n.low) || k.low === "sitten" && p && near(p, k) && lemmaIs(p, TIME) && some(p, r => r.tag === "sg.par" || r.tag === "sg.nom") && !(/^(se|tämä|tuo)$/.test(t[i - 2]?.low ?? "") && near(t[i - 2], p))) {     // not «nyt se hetki sitten tulee»
      const verbs = t.slice(from, to + 1).filter(x => certain(x) || some(x, r => r.cls === "neg")), v = verbs[0], a = v ? t.indexOf(v) : -1;
      if (v && !t.slice(from, to + 1).some(y => /^(kuin|yhä)$/.test(y.low) || some(y, r => /^(nut|ttu)$/.test(r.part ?? "") && r.tag === "sg.gen")) && !some(v, r => r.cls === "neg") && every(v, r => finite(r) && /^pres/.test(r.tag)) && !lemmaIs(v, "olla") && verbs.slice(1).every(x => some(x, r => /^past/.test(r.tag)))) put("tense", "form", v, v, conj(v.r[0]!.lemma, v.r[0]!.tag.replace("pres", "past")), k.low);
      const x = t[a + 1]; if (k.low !== "viime" && !ASKING.has(t[from]!.low) && v && verbs.length === 1 && every(v, r => r.lemma === "olla" && /^pres/.test(r.tag)) && near(v, x) && every(x, r => r.part === "nut") && x) put("tense", "form", v, x, conj(x.r[0]!.lemma, v.r[0]!.tag.replace("pres", "past")), k.low);
    }
    /* 14. the adjective goes with its noun */
    const objective = p && near(p, k) && some(p, verbish) && some(k, r => r.tag === "pl.nom") && some(n, r => /sg\.(ine|ela|ill|ade|abl|all)$/.test(r.tag));   // hakea oikeat varastosta
    const isAdj = !objective && !(/isin$/.test(k.low) && k.r.length > 0 && (/^(aamu|ilta|yö|arki|kesä|talvi|viikonlop)/.test(k.low) || [...WEEKDAY].some(d => k.low.startsWith(d.slice(0, 5))))) && !(n?.cap && !n.first) && !(t[i + 2]?.cap && near(n, t[i + 2])) && !(some(k, r => /l[aä]inen$/.test(r.lemma) && !r.tag.endsWith("nom")) && some(n, r => r.tag === "sg.nom")) && !(some(k, r => r.tag === "sg.par") && some(n, r => !!r.poss)) && !/^(syvään|syvälle|pitkään|korkealla|korkeammalla)$/.test(k.low) && !(some(k, r => r.tag.endsWith("par")) && some(t[i + 2], r => r.cls === "neg")) && every(k, r => adjective(r) || verbish(r) && verbAround(i)) && some(k, adjective) && !(some(k, r => r.tag === "inf1") && verbAround(i, r => INF1.has(r.lemma) || /^(pitää|täytyä|olla)$/.test(r.lemma))), nr = n ? n.r.filter(noun) : [], kr = k.r.filter(adjective);
    if (near(k, n) && isAdj && !kr.some(r => ORDINAL.test(r.lemma) || r.type === 45 || /^(vasen|oikea)$/.test(r.lemma) && r.tag.endsWith("ade")) && !(k.low === "pitkästä" && n!.low === "aikaa") && !/-/.test(n!.after) && !(p && near(p, k) && /^(mitä|mitään|jotain|jotakin|paljon|vähän|enemmän|monta)$/.test(p.low)) && !(k.cap && !k.first) && nr.length > 0 && every(n, r => noun(r) || verbish(r) && (/(ine|ela|ill|ade|abl|all|ess|gen)$/.test(nr[0]!.tag) && verbAround(i + 1))) && !kr.some(a => nr.some(b => a.tag === b.tag || !!b.poss && a.tag.slice(3) === b.tag.slice(3)))) {
      const a = kr[0]!, b = nr[0]!, same0 = kr.every(x => x.tag.slice(3) === "nom"), ca = a.tag.slice(3), cb = b.tag.slice(3), copula = t.slice(from, i).some(x => lemmaIs(x, COPULA) || /^(oon|oot|oo|ootte)$/.test(x.low)), post = t[i + 2] && near(n, t[i + 2]) && (WITH_GENITIVE.has(t[i + 2]!.low) || t[i + 2]!.low === "mukaan");
      const apart = same0 && (cb === "ela" && b.tag !== a.tag.replace("nom", "ela") || a.type === 16 || /\.par$/.test(b.tag) && /mpi$/.test(k.low)) || a.type === 16 && ca === "gen" || some(t[i + 2], x => !!x.part) && near(n, t[i + 2]) || some(t[i + 3], x => /^(va|ttu|nut|tava)$/.test(x.part ?? "")) && near(t[i + 2], t[i + 3]) && !ends(n) || same0 && /(ns[aä]|[aeiouyäö]{2}n)$/.test(n!.low) && !!b.poss || /^\d/.test(t[i + 2]?.text ?? "");
      const personLike = /(lainen|läinen|vanha|nuori|sairas|vanhempi|pieni)$/.test(a.lemma) && ca === "gen";
      if (!apart && !(copula && /^(nom|par|ess|tra)$/.test(ca) && !post) && !personLike && !((ca === "gen" && cb !== "nom" || cb === "gen") && !post && some(t[i + 2], nominal) && near(n, t[i + 2]))) {
        const same = kr.every(x => x.tag.slice(3) === "nom"), local = /^(ine|ela|ill|ade|abl|all|par)$/;
        if (local.test(ca) && cb === "nom" && !same) put("agree", "form", n!, n!, recast(n!, a.tag, noun), b.lemma);
        else if ((same && (local.test(cb) || cb === "gen" || b.tag === "pl.nom") || local.test(ca) && ca !== "par" && local.test(cb)) && !(cb === "gen" && /^(pitää|täytyy|pitäisi|on|kannattaa)$/.test(t[i + 2]?.low ?? "")) && !(cb === "par" && p && some(p, r => r.cls === "num"))) put("agree", "form", k, k, recast(k, b.tag, adjective), a.lemma);
      }
    }
    if (/^(ovat|olivat)$/.test(k.low) && near(k, n)) { const j = skip(i + 1), x = t[j]; if (every(x, r => adjective(r) && r.tag === "sg.nom") && ends(x) && some(p, r => r.tag === "pl.nom")) put("plural-predicate", "form", x!, x!, recast(x!, "pl.par", adjective), x!.r[0]!.lemma); }
    /* paljon kaunis, enemmän halpa */
    if (/^(paljon|enemmän)$/.test(k.low) && near(k, n) && every(n, r => adjective(r) && r.tag === "sg.nom" && r.type !== 16 && r.type !== 36) && (ends(n) || CONJ.test(t[i + 2]?.low ?? ""))) { if (k.low === "paljon") put("very", "form", k, k, like(k.text, "hyvin")); else { const l = n!.r[0]!, c = lex.comparative(l.lemma); if (c) put("more", "form", k, n!, like(k.text, c), l.lemma); } }
    /* 15. minun auto → autoni */
    const owner = { minun: "ni", sinun: "si", hänen: "3", meidän: "mme", teidän: "nne", heidän: "3" }[k.low];
    if (owner && near(k, n)) {
      let j = i + 1; while (t[j] && near(t[j], t[j + 1]) && every(t[j], r => r.cls === "adj" || r.cls === "num")) j++;
      const o = t[j]!, r = o.r.find(noun), two = t[j + 1];
      if (r && every(o, x => noun(x) && !x.poss && x.part !== "minen" || /^(imp|pres\.neg)/.test(x.tag)) && !(near(o, two) && r.tag === "sg.nom" && some(two, x => noun(x) && lex.hasWord(o.low + x.lemma))) && !(owner === "mme" && /^(perhe|talo|yritys|luokka|ryhmä|koulu|kaupunki|taloyhtiö|työpaikka)$/.test(r.lemma))) put("possessive", "tone", o, o, lex.possessed1(r.lemma, r.tag, owner === "3" ? (/[aou]/.test(r.lemma) ? "nsa" : "nsä") : owner) ?? undefined, r.lemma);
    }
    /* 16. one word written as two */
    if (near(k, n) && every(k, r => noun(r) && r.tag === "sg.nom" && !r.poss) && some(n, noun) && !k.low.includes("-") && (!k.cap || k.first) && !/^(puoli|kaikki)$/.test(k.low) && !lemmaIs(n, "kello") && !/^(lisää|suunnilleen)$/.test(n!.low) && !(some(n, finite) && !t.slice(from, to + 1).some(x => x !== n && x !== k && some(x, finite))) && !(p && near(p, k) && (p.low === "joka" || some(p, r => nominal(r) && r.tag.endsWith("nom") && r.cls !== "noun") && !some(n, r => r.tag.endsWith("nom")))) && !(some(n, r => /gen$/.test(r.tag) && !r.poss) && near(n, t[i + 2]) && some(t[i + 2], nominal)) && !(p && near(p, k) && some(p, r => r.lemma === "olla"))) {
      const r = n!.r.find(x => noun(x) && lex.hasWord(k.low + x.lemma)); if (r) put("compound", "spelling", k, n!, k.text + n!.low, k.low + r.lemma);
    }
    if (near(k, n) && /^(sairaan|lasten|talon|kerros|kotona)$/.test(k.low)) { const r = n!.r.find(x => noun(x) && /^(sairaanhoitaja|lastenhoitaja|lastenvaunut|lastentarha|talonmies)$/.test(k.low + x.lemma)); if (r) put("compound", "spelling", k, n!, k.text + n!.low, k.low + r.lemma); }
    /* 17. capital and small letters */
    if (k.cap && !k.first && !/[A-ZÅÄÖ]{2}/.test(k.text) && !/["»”(«]$|: ?$/.test(k.gap)) {
      const day = every(k, r => WEEKDAY.has(r.lemma) || MONTH.has(r.lemma)), nation = every(k, r => /l[aä]inen$/.test(r.lemma) && lex.isAdjective(r.lemma)), lang = every(k, r => LANGUAGE.has(r.lemma) && r.tag === "sg.par") && some(p, r => ["puhua", "opiskella", "osata", "ymmärtää", "oppia", "opettaa"].includes(r.lemma));
      if (day || nation && !n?.cap || lang) put("small-letter", "spelling", k, k, k.low);
    }
    if (!k.cap && k.r.length && (every(k, r => lex.names.has(r.lemma) && !(LANGUAGE.has(r.lemma) && (!/\.(ine|ill)$/.test(r.tag) && !(r.tag === "sg.ela" && around(i).some(x => x.low === "kotoisin" || lemmaIs(x, set("tulla muuttaa lähteä palata")))) || around(i).some(x => lemmaIs(x, set("kääntää vaihtaa siirtyä vaihtua kieli"))))) && !/^(lahti|salo|kemi|pori|kotka|kallio|joulu|vappu|juhannus|pääsiäinen|prisma|lappi|imatra|kela|migri|savo)$/.test(r.lemma)) || lex.rare(k.r) && lex.given.has(k.low))) put("capital", "spelling", k, k, k.text[0]!.toUpperCase() + k.text.slice(1));
    if (k.first && !k.cap && !says(k) && !says(n) && /[a-zåäö]/.test(k.text[0]!) && p && /(^|[^.])[.!?]\s+$/.test(k.gap)) put("sentence-start", "spelling", k, k, k.text[0]!.toUpperCase() + k.text.slice(1));
    /* 18. the word that joins two clauses */
    if (k.low === "joka" && near(k, n) && every(n, r => finite(r) && /(sg1|sg2|pl1|pl2)$/.test(r.tag)) && p && /,/.test(k.gap)) { const g = GOVERNS[n!.r[0]!.lemma], act = t.slice(i + 2, i + 5).find(x => some(x, r => r.part === "nut" && !!GOVERNS[r.lemma])), asked = act && GOVERNS[act.r.find(r => r.part === "nut")!.lemma]![1]; if (!some(p, r => PRONOUN[r.lemma] !== undefined)) put("relative", "form", k, k, lex.inflect("joka", `sg.${asked ?? (g ? g[1] : BEING.has(n!.r[0]!.lemma) ? "ine" : "gen")}`)[0], n!.r[0]!.lemma); }
    const told = n ? { kertoa: "ela", puhua: "ela", ...Object.fromEntries(Object.entries(GOVERNS).map(([v, g]) => [v, g[1]])) }[(n.r.find(finite) ?? n.r[0])?.lemma ?? ""] : undefined;
    if (/^(jota|jonka)$/.test(k.low) && p && /,/.test(k.gap) && near(k, n) && some(n, r => finite(r) && r.cls === "verb") && told && told !== (k.low === "jota" ? "par" : "gen") && !/^(gen|par)$/.test(told)) put("relative", "form", k, k, lex.inflect("joka", `sg.${told}`)[0], n!.r[0]!.lemma);
    if (k.low === "kuka" && p && /,/.test(k.gap) && some(p, r => noun(r)) && near(k, n) && some(n, finite) && !some(n, r => r.lemma === "tietää") && !t.slice(seg(i - 1)[0], i).some(x => some(x, finite)) && !t.slice(Math.max(0, i - 8), i).some(x => some(x, r => /^(tietää|kysyä|muistaa|kertoa|nähdä|sanoa|miettiä|selvittää|arvata)$/.test(r.lemma)))) put("relative", "form", k, k, "joka", "kuka");
    const clause = CLAUSE_WORD.has(k.low) || RELATIVE.has(k.low) || k.low === "joka" && !some(n, r => noun(r) || r.cls === "adj" || r.cls === "num" || r.lemma === "toinen" || r.lemma === "ainoa"), before = p ? t.slice(seg(i - 1)[0], i) : [], rest = t.slice(i + 1, to + 1);
    if (clause && !/^(ja|tai|sekä|vai)$/.test(p?.low ?? "") && !(k.low === "että" && before.some(x => x.low === "sekä" || x.low === "niin")) && p && near(p, k) && !STOP_BEFORE_CLAUSE.has(p.low) && before.some(x => some(x, finite)) && rest.some(x => some(x, finite)) && !(RELATIVE.has(k.low) && some(p, r => /^(verb|word)$/.test(r.cls)) && !some(p, nominal))) put("comma", "spelling", p, k, `${p.text}, ${k.text}`, k.low);
    if (ASKING.has(k.low) && p && near(p, k) && every(p, r => /^(tietää|kertoa|kysyä|ymmärtää|muistaa|miettiä|sanoa|selvittää)$/.test(r.lemma)) && !/^(mitä|kuka|mikä)$/.test(k.low) && some(n, finite)) put("comma", "spelling", p, k, `${p.text}, ${k.text}`, k.low);
    if (k.low === "kun" && p && near(p, k) && every(p, r => r.type === 16 && r.tag.startsWith("sg")) && (ends(n) || !rest.some(x => some(x, finite)))) put("kuin", "spelling", k, k, "kuin");
    if (k.low === "kuin" && k.first && some(n, r => nominal(r) || finite(r)) && rest.some(x => some(x, finite))) put("kun", "spelling", k, k, like(k.text, "kun"));
    if (near(k, n) && k.low === n!.low && !some(k, r => r.cls === "num") && !/^(hip|hei|ha|hyvin|niin|se|ne|ollut|hei|moi|kyllä|joo|ei|todella|tosi|oli|on|kiitos|\d+)$/.test(k.low)) put("repeat", "spelling", k, n!, k.text, k.low);
    /* 19. a place with the other family of endings */
    if (every(k, r => /^sg\.ine$/.test(r.tag) && ONLY_ONTO.has(r.lemma)) || every(k, r => OUTER_TOWNS.has(r.lemma) && /^sg\.(ine|ill)$/.test(r.tag))) { const to_ = /ill$/.test(k.r[0]!.tag) || t.slice(from, i).some(x => some(x, r => /^(viedä|tuoda|mennä|lähteä|saapua|ajaa)$/.test(r.lemma) && r.cls === "verb") && every(x, verbish)); put(to_ ? "where-to" : "where", "form", k, k, recast(k, to_ ? "sg.all" : "sg.ade"), k.r[0]!.lemma); }
  });
  t.forEach((_, i) => { objects(kit, i); wide(kit, i); govern(kit, i); details(kit, i); });
  /* where one speaks (mä oon, sun), «lapset menee» is speech too, not a mistake */
  if (out.some(f => f.rule === "spoken")) for (const f of out) if (f.rule === "person" && f.fix && lex.readCommon(f.fragment).some(r => /sg3$/.test(r.tag)) && lex.readCommon(f.fix).some(r => /pl3$/.test(r.tag)) || f.rule === "infinitive" && f.fix && /[eiouy][aä]$/.test(f.fix) && f.fragment === f.fix.slice(0, -1) + f.fix.at(-2)) { f.rule = "spoken"; f.layer = "tone"; }      // voin hakee, voitko puhuu
  const shown = opts.spoken ? out.filter(f => !["spoken", "possessive", "comma", "capital", "small-letter", "sentence-start", "compound", "split"].includes(f.rule)) : out;
  for (const f of shown) {
    const want = f.rule === "government" ? ASKS[f.lemma ?? ""] : undefined, last = /[A-Za-zÀ-ž]+$/.exec(f.fix ?? "")?.[0];
    const rs = last ? lex.readCommon(last).filter(r => r.tag && r.tag !== "adv") : [], cases = [...new Set(rs.filter(nominal).map(r => r.tag.slice(3)))];
    if (f.rule === "government") { const asks = want && cases.includes(want) ? want : cases.length === 1 ? cases[0] : f.lemma === "naimisissa" ? "gen" : undefined; if (asks) f.asks = asks; }
    const r = rs.find(x => x.lemma === f.lemma) ?? (f.asks ? rs.find(x => x.tag.endsWith(f.asks!)) : undefined) ?? (rs.length === 1 ? rs[0] : undefined);
    if (r) f.form = { lemma: r.lemma, tag: r.tag };
  }
  for (const f of shown) { const other = otherReading(f, lex, text); if (other) f.other = other; }
  return shown.sort((a, b) => a.start - b.start);
}
/** The text with every correction the program is sure of put in. */
export function correctedText(text: string, findings: readonly CheckFinding[]): string {
  let out = "", at = 0;
  for (const f of findings) if (f.fix !== null && f.sure) { out += text.slice(at, f.start) + f.fix; at = f.end; }
  return out + text.slice(at);
}
