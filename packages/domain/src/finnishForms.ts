/**
 * Finnish inflection on the device (LEARN-11, LE-06, feedback-uptake-not-rewriting): every form of a word from its dictionary
 * form, its Kotus inflection type (1–78) and its consonant-gradation letter (A–M). Deterministic rules, no model, no network.
 *
 * The types and the letters are those of the Finnish word list of the Institute for the Languages of Finland (Kotus), which
 * is kept as data in knowledge/dictionaries/fi. The rules here are written for this project; their accuracy is measured
 * against the model words of that list and against the hand-checked UD Finnish treebanks (scripts/measure_finnish_forms.mjs).
 */
export type FinnishCase = "nom" | "gen" | "par" | "ine" | "ela" | "ill" | "ade" | "abl" | "all" | "ess" | "tra" | "abe" | "ins" | "com";
export type FinnishNumber = "sg" | "pl";
/** «sg.ine», «pl.par»; «poss» is the stem a possessive suffix is added to (kauppa-ni: my shop / of my shop / my shops). */
export type NominalTag = `${FinnishNumber}.${FinnishCase}` | "poss";
export type VerbPerson = "sg1" | "sg2" | "sg3" | "pl1" | "pl2" | "pl3" | "pass";
export type VerbTag =
  | `pres.${VerbPerson}` | `past.${VerbPerson}` | `cond.${VerbPerson}` | "pres.neg" | "cond.neg" | "pass.neg"
  | "imp.sg2" | "imp.pl2" | "imp.pl1" | "imp.sg3" | "imp.pl3" | "imp.neg" | "imp.pass" | `pot.${VerbPerson}` | "pot.neg"
  | "inf1" | "inf1.tra" | "inf2.ine" | "inf2.pass" | "inf2.ins" | "inf3.ine" | "inf3.ela" | "inf3.ill" | "inf3.ade" | "inf3.abe";
export type PartKind = "nut" | "ttu" | "va" | "tava" | "ma" | "minen" | "maton";
/** A participle or a verbal noun: it is inflected like a noun, so it carries its own dictionary form, type and letter. */
export interface VerbNominal { kind: PartKind; lemma: string; type: number; grade: string }
export type FormList<T extends string> = [T, string][];

const VOWELS = "aeiouyäö";
const isVowel = (c: string | undefined): boolean => c !== undefined && c !== "" && VOWELS.includes(c);

/** Back vowels (a, o, u) or front vowels (ä, ö, y) in the endings: the last vowel of the word that is not e or i decides. */
/** Compounds go by their last part: suomen|kielinen → suomenkielisessä. These last parts have only e and i. */
const FRONT_LAST_PART = /(kieli|mieli|henki|liikkei|piirtei|siipi|merkki|perhei|lehti|veti|tietei|tieteelli|helmi|rivi|metri|pilkki|retki|hetki|viini|leipi|keitti|tili|liitti|niemi|teeri)(nen|sesti|syys)?$/;
export function isBack(word: string): boolean {
  if (FRONT_LAST_PART.test(word)) return false;
  if (/(band|rugb)y$/.test(word)) return true;                                   // salibandya: said with an i
  for (let i = word.length - 1; i >= 0; i--) {
    const c = word[i]!;
    if (c === "a" || c === "o" || c === "u") return true;
    if (c === "ä" || c === "ö" || c === "y") return false;
  }
  return false;
}
const front = (s: string): string => s.replace(/a/g, "ä").replace(/o/g, "ö").replace(/u/g, "y");

const GRADES: Readonly<Record<string, readonly [string, string]>> = {
  A: ["kk", "k"], B: ["pp", "p"], C: ["tt", "t"], D: ["k", ""], E: ["p", "v"], F: ["t", "d"], G: ["nk", "ng"],
  H: ["mp", "mm"], I: ["lt", "ll"], J: ["nt", "nn"], K: ["rt", "rr"], L: ["k", "j"], M: ["k", "v"],
};
/** The weak grade of a stem in the strong grade: kauppa → kaupa, katu → kadu, aika → aja, vaaka → vaa'a. */
export function toWeak(stem: string, grade: string): string {
  const g = GRADES[grade];
  if (!g) return stem;
  const i = stem.lastIndexOf(g[0]);
  if (i < 0) return stem;
  const before = stem.slice(0, i), after = stem.slice(i + g[0].length);
  if (grade === "D") {
    if (/((^|[^t])a|po)i$/.test(before) && after === "a") return `${before.slice(0, -1)}ja`;                   // aika → ajan, poika → pojan (but taika → taian)
    if (before.length > 1 && isVowel(before.at(-2)) && before.at(-1) === after[0]) return `${before}'${after}`;  // vaaka → vaa'an
  }
  return before + g[1] + after;
}
/** The strong grade of a stem in the weak grade: rengas → renkas, hake → hakke, aie → aike. */
export function toStrong(stem: string, grade: string): string {
  const g = GRADES[grade];
  if (!g) return stem;
  if (grade === "D") {
    const m = /^(.*?)([aeiouyäö][^aeiouyäö]?)$/.exec(stem);
    return m ? `${m[1]}k${m[2]}` : stem;
  }
  const i = stem.lastIndexOf(g[1]);
  return i < 0 ? stem : stem.slice(0, i) + g[0] + stem.slice(i + g[1].length);
}

interface Stems {
  w: string; s: string;                       // singular stems: weak (talo-ssa) and strong (talo-na)
  par: string[]; ill: string[];
  pw: string[]; ps: string[];                 // plural stems with their -i-: weak (taloi-ssa) and strong (taloi-na)
  pgen: string[]; ppar: string[]; pill: string[];
}

function nominalStems(lemma: string, type: number, grade: string): Stems | null {
  const back = isBack(lemma), a = back ? "a" : "ä", o = back ? "o" : "ö";
  const last = lemma.at(-1)!;
  const weak = (x: string) => toWeak(x, grade), strong = (x: string) => toStrong(x, grade);
  const cut = (x: string, n = 1) => x.slice(0, x.length - n);
  switch (type) {
    case 1: case 2: case 3: case 4: case 8: {
      const s = lemma, w = weak(s), v = last;
      const jen = [`${s}jen`], iden = [`${w}iden`, `${w}itten`], ja = [`${s}j${a}`], ita = [`${w}it${a}`];
      return { w, s, par: type === 3 ? [`${s}t${a}`] : [s + a], ill: [`${s}${v}n`], pw: [`${w}i`], ps: [`${s}i`],
        pgen: type === 3 ? iden : type === 1 || type === 8 ? jen : [...jen, ...iden],
        ppar: type === 3 ? ita : type === 1 || type === 8 ? ja : [...ja, ...ita],
        pill: type === 4 ? [`${s}ihin`, `${w}ihin`] : [`${s}ihin`] };
    }
    case 5: case 6: {
      const s = isVowel(last) ? lemma : `${lemma}i`, w = weak(s), sb = cut(s), wb = cut(w);
      return { w, s, par: [s + a], ill: [`${s}in`], pw: [`${wb}ei`], ps: [`${sb}ei`],
        pgen: type === 5 ? [`${s}en`] : [`${s}en`, `${sb}eiden`, `${sb}eitten`],
        ppar: type === 5 ? [`${sb}ej${a}`] : [`${sb}ej${a}`, `${sb}eit${a}`], pill: [`${sb}eihin`] };
    }
    case 7: {
      const b = cut(lemma), s = `${b}e`, w = weak(s);
      return { w, s, par: [s + a], ill: [`${s}en`], pw: [`${cut(w)}i`], ps: [`${b}i`], pgen: [`${b}ien`], ppar: [`${b}i${a}`], pill: [`${b}iin`] };
    }
    case 9: {
      const s = lemma, w = weak(s), so = cut(s) + o, wo = cut(w) + o;
      return { w, s, par: [s + a], ill: [`${s}${last}n`], pw: [`${wo}i`], ps: [`${so}i`], pgen: [`${so}jen`, `${s}in`], ppar: [`${so}j${a}`], pill: [`${so}ihin`] };
    }
    case 10: {
      const s = lemma, w = weak(s), b = cut(s);
      return { w, s, par: [s + a], ill: [`${s}${last}n`], pw: [`${cut(w)}i`], ps: [`${b}i`], pgen: [`${b}ien`, `${s}in`], ppar: [`${b}i${a}`], pill: [`${b}iin`] };
    }
    case 11: case 12: case 13: case 14: {
      const s = lemma, w = weak(s), b = cut(s), so = b + o, wo = cut(w) + o;
      const e: Stems = { w, s, par: [s + a], ill: [`${s}${last}n`], pw: [`${wo}i`], ps: [`${so}i`], pgen: [`${wo}iden`, `${wo}itten`], ppar: [`${wo}it${a}`], pill: [`${so}ihin`] };
      if (type === 11) { e.pw.push(`${b}i`); e.ps.push(`${b}i`); e.pgen.push(`${b}ien`, `${so}jen`); e.ppar.push(`${b}i${a}`, `${so}j${a}`); e.pill.push(`${b}iin`); }
      if (type === 13 || type === 14) { e.pgen.push(`${so}jen`); e.ppar.push(`${so}j${a}`); }
      if (type === 14) e.pill.push(`${wo}ihin`);
      return e;
    }
    case 15: {
      const s = lemma, b = cut(s);
      return { w: s, s, par: [s + a, `${s}t${a}`], ill: [`${s}${last}n`], pw: [`${b}i`], ps: [`${b}i`], pgen: [`${b}iden`, `${b}itten`], ppar: [`${b}it${a}`], pill: [`${b}isiin`, `${b}ihin`] };
    }
    case 16: {
      const b = cut(lemma), s = b + a, w = weak(s);
      return { w, s, par: [s + a], ill: [`${s}${a}n`], pw: [`${cut(w)}i`], ps: [`${b}i`], pgen: [`${b}ien`], ppar: [`${b}i${a}`], pill: [`${b}iin`] };
    }
    case 17: {
      const s = lemma, b = cut(s);
      return { w: s, s, par: [`${s}t${a}`], ill: [`${s}seen`], pw: [`${b}i`], ps: [`${b}i`], pgen: [`${b}iden`, `${b}itten`], ppar: [`${b}it${a}`], pill: [`${b}isiin`, `${b}ihin`] };
    }
    case 18: case 19: {
      const s = lemma, b = type === 18 ? cut(s) : s.slice(0, -2) + last;
      return { w: s, s, par: [`${s}t${a}`], ill: [`${s}h${last}n`], pw: [`${b}i`], ps: [`${b}i`], pgen: [`${b}iden`, `${b}itten`], ppar: [`${b}it${a}`], pill: [`${b}ihin`] };
    }
    case 20: {
      const s = lemma, b = cut(s);
      return { w: s, s, par: [`${s}t${a}`], ill: [`${s}h${last}n`, `${s}seen`], pw: [`${b}i`], ps: [`${b}i`], pgen: [`${b}iden`, `${b}itten`], ppar: [`${b}it${a}`], pill: [`${b}ihin`, `${b}isiin`] };
    }
    case 21: case 22: {
      const s = type === 21 ? lemma : `${lemma}'`, v = last === "é" ? "e" : type === 22 ? "e" : isVowel(last) && last !== "y" ? last : "i";
      return { w: s, s, par: [`${s}t${a}`], ill: [`${s}h${v}n`], pw: [`${s}i`], ps: [`${s}i`], pgen: [`${s}iden`], ppar: [`${s}it${a}`], pill: [`${s}ihin`] };
    }
    case 23: case 24: case 25: case 26: {
      const b = cut(lemma), s = `${b}e`, pa = b === "mer" || b === "ver" || b.endsWith("meripihk") ? "a" : a;
      const cons = type === 25 ? `${cut(b)}n` : b;
      return { w: s, s, par: type === 25 ? [`${cons}t${a}`, s + a] : [`${b}t${pa}`], ill: [`${s}en`], pw: [`${b}i`], ps: [`${b}i`],
        pgen: type === 23 ? [`${b}ien`] : [`${b}ien`, `${cons}ten`], ppar: [`${b}i${a}`], pill: [`${b}iin`] };
    }
    case 27: case 28: {
      const b = cut(lemma, 2), c = b.at(-1)!, s = `${b}te`, w = type === 27 ? `${b}de` : `${b}${c}e`;
      return { w, s, par: [`${b}tt${a}`], ill: [`${s}en`], pw: [`${b}si`], ps: [`${b}si`], pgen: [`${b}sien`, `${b}tten`], ppar: [`${b}si${a}`], pill: [`${b}siin`] };
    }
    case 29: case 30: {
      const b = cut(lemma), s = `${b}e`, c = `${b.slice(0, -2)}s`;                     // lapsi → las-ta, veitsi → veis-tä
      return { w: s, s, par: [`${c}t${a}`], ill: [`${s}en`], pw: [`${b}i`], ps: [`${b}i`], pgen: [`${b}ien`, `${c}ten`], ppar: [`${b}i${a}`], pill: [`${b}iin`] };
    }
    case 31: {
      const b = cut(lemma, 3), s = `${b}hte`, w = `${b}hde`;
      return { w, s, par: [`${b}ht${a}`], ill: [`${s}en`], pw: [`${b}ksi`], ps: [`${b}ksi`], pgen: [`${b}ksien`], ppar: [`${b}ksi${a}`], pill: [`${b}ksiin`] };
    }
    case 32: case 33: case 34: case 35: {
      const st = strong(lemma), b = type === 32 ? st : `${cut(st)}m`, s = b + (type === 34 || type === 35 ? a : "e");
      return { w: s, s, par: [`${lemma}t${a}`], ill: [`${s}${s.at(-1)}n`], pw: [`${b}i`], ps: [`${b}i`], pgen: [`${b}ien`, ...(type === 35 ? [] : [`${lemma}ten`])], ppar: [`${b}i${a}`], pill: [`${b}iin`] };
    }
    case 36: case 37: {
      const b = cut(lemma), s = `${b}mp${a}`, w = `${b}mm${a}`;
      return { w, s, par: [`${lemma}t${a}`, ...(type === 37 ? [s + a] : [])], ill: [`${s}${a}n`], pw: [`${b}mmi`], ps: [`${b}mpi`], pgen: [`${b}mpien`, `${lemma}ten`], ppar: [`${b}mpi${a}`], pill: [`${b}mpiin`] };
    }
    case 38: {
      const b = `${cut(lemma, 3)}s`, s = `${b}e`;
      return { w: s, s, par: [`${b}t${a}`], ill: [`${s}en`], pw: [`${b}i`], ps: [`${b}i`], pgen: [`${b}ten`, `${b}ien`], ppar: [`${b}i${a}`], pill: [`${b}iin`] };
    }
    case 39: {
      const b = `${cut(lemma)}ks`, s = `${b}e`;
      return { w: s, s, par: [`${lemma}t${a}`], ill: [`${s}en`], pw: [`${b}i`], ps: [`${b}i`], pgen: [`${lemma}ten`, `${b}ien`], ppar: [`${b}i${a}`], pill: [`${b}iin`] };
    }
    case 40: {
      const c = cut(lemma), b = `${c}ks`, s = `${c}te`;
      return { w: `${c}de`, s, par: [`${c}tt${a}`], ill: [`${s}en`], pw: [`${b}i`], ps: [`${b}i`], pgen: [`${b}ien`], ppar: [`${b}i${a}`], pill: [`${b}iin`] };
    }
    case 41: case 44: {
      const b = lemma === "paras" ? "parha" : cut(strong(lemma)), s = b + b.at(-1);
      return { w: s, s, par: [`${lemma}t${a}`], ill: [`${s}seen`], pw: [`${b}i`], ps: [`${b}i`], pgen: [`${b}iden`, `${b}itten`], ppar: [`${b}it${a}`], pill: [`${b}isiin`, `${b}ihin`] };
    }
    case 42: {
      const b = `${cut(lemma)}h`, s = `${b}e`;
      return { w: s, s, par: [`${lemma}t${a}`], ill: [`${s}en`], pw: [`${b}i`], ps: [`${b}i`], pgen: [`${lemma}ten`, `${b}ien`], ppar: [`${b}i${a}`], pill: [`${b}iin`] };
    }
    case 43: {
      const b = cut(lemma), s = `${b}e`;
      return { w: s, s, par: [`${lemma}t${a}`], ill: [`${s}en`], pw: [`${b}i`], ps: [`${b}i`], pgen: [`${b}iden`, `${b}itten`], ppar: [`${b}it${a}`], pill: [`${b}isiin`, `${b}ihin`] };
    }
    case 45: case 46: {
      const b = cut(lemma), s = `${b}nte`, w = `${b}nne`;
      return { w, s, par: [`${b}tt${a}`], ill: [`${s}en`], pw: [`${b}nsi`], ps: [`${b}nsi`], pgen: [`${b}nsien`, ...(type === 46 ? [`${b}nten`] : [])], ppar: [`${b}nsi${a}`], pill: [`${b}nsiin`] };
    }
    case 47: {
      const b = `${cut(lemma, 2)}e`, s = `${b}e`;
      return { w: s, s, par: [`${lemma}t${a}`], ill: [`${s}seen`], pw: [`${b}i`], ps: [`${b}i`], pgen: [`${b}iden`, `${b}itten`], ppar: [`${b}it${a}`], pill: [`${b}isiin`, `${b}ihin`] };
    }
    case 48: {
      const b = strong(lemma), s = `${b}e`;
      return { w: s, s, par: [`${lemma}tt${a}`], ill: [`${s}seen`], pw: [`${b}i`], ps: [`${b}i`], pgen: [`${b}iden`, `${b}itten`], ppar: [`${b}it${a}`], pill: [`${b}isiin`, `${b}ihin`] };
    }
    case 49: {
      if (last === "e") return nominalStems(lemma, 48, grade);
      const b = strong(lemma), s = `${b}e`;
      return { w: s, s, par: [`${lemma}t${a}`], ill: [`${s}en`, `${s}eseen`], pw: [`${b}i`, `${s}i`], ps: [`${b}i`, `${s}i`], pgen: [`${b}ien`, `${lemma}ten`, `${s}iden`, `${s}itten`], ppar: [`${b}i${a}`, `${s}it${a}`], pill: [`${b}iin`, `${s}isiin`, `${s}ihin`] };
    }
    default: return null;
  }
}

/** The dictionary form in the singular of a word the list gives only in the plural: markkinat → markkina, farkut → farkku, sakset → saksi. */
export function singularOf(plural: string, type: number, grade = ""): string | null {
  const b = plural.slice(0, -1);
  if (!plural.endsWith("t")) return null;
  if (type === 7 || (type >= 23 && type <= 26)) return b.endsWith("e") ? `${toStrong(b, grade).slice(0, -1)}i` : null;
  if (type === 16) return /mm[aä]$/.test(b) ? `${b.slice(0, -3)}mpi` : null;
  if (type === 33) return b.endsWith("ime") ? `${toWeak(b.slice(0, -2), grade)}n` : null;
  if (type === 38) return b.endsWith("se") ? `${b.slice(0, -2)}nen` : null;
  if (type === 39) return b.endsWith("kse") ? `${b.slice(0, -3)}s` : null;
  if (type === 41) return `${toWeak(b.slice(0, -1), grade)}s`;
  if (type === 48) return b.endsWith("ee") ? toWeak(b.slice(0, -1), grade) : null;
  return type <= 20 ? toStrong(b, grade) : null;
}
/** Forms outside every type. */
const EXTRA: Readonly<Record<string, FormList<NominalTag>>> = {
  vuosi: [["sg.ess", "vuonna"]],
};
/** A second form beside the regular one, never offered first: ruoan or ruuan. */
const ALSO: Readonly<Record<string, FormList<NominalTag>>> = {
  ruoka: [["sg.gen", "ruuan"], ["sg.ine", "ruuassa"], ["sg.ela", "ruuasta"], ["sg.ade", "ruualla"], ["sg.all", "ruualle"], ["sg.tra", "ruuaksi"], ["pl.nom", "ruuat"], ["pl.ine", "ruuissa"], ["pl.ela", "ruuista"], ["pl.ade", "ruuilla"]],
};

/** Every form of a noun, an adjective or a numeral. An unknown type gives the dictionary form alone. */
export function nominalForms(lemma: string, type: number, grade = ""): FormList<NominalTag> {
  if (lemma === "veli") return nominalForms("velji", 7).map(([t, f]) => t === "sg.nom" ? [t, "veli"] : [t, f.replace(/^velji/, "velji")]);
  if (lemma.endsWith("t") && ![22, 43, 44, 46, 47].includes(type) && type < 51 && (type !== 5 && type !== 6 || lemma.endsWith("it"))) {
    const one = singularOf(lemma, type, grade);
    if (one) return nominalForms(one, type, grade).filter(([t]) => t.startsWith("pl.") || t === "poss");
  }
  const out: FormList<NominalTag> = [["sg.nom", lemma], ...EXTRA[lemma] ?? []];
  const st = nominalStems(lemma, type, grade);
  if (!st) return out;
  const h = (x: string) => isBack(lemma) ? x : front(x);
  const put = (tag: NominalTag, ...forms: string[]) => { for (const f of forms) out.push([tag, f]); };
  put("sg.gen", `${st.w}n`); put("sg.par", ...st.par); put("sg.ill", ...st.ill);
  put("sg.ine", st.w + h("ssa")); put("sg.ela", st.w + h("sta")); put("sg.ade", st.w + h("lla")); put("sg.abl", st.w + h("lta"));
  put("sg.all", `${st.w}lle`); put("sg.ess", st.s + h("na")); put("sg.tra", `${st.w}ksi`); put("sg.abe", st.w + h("tta"));
  put("pl.nom", `${st.w}t`); put("pl.gen", ...st.pgen); put("pl.par", ...st.ppar); put("pl.ill", ...st.pill);
  for (const w of st.pw) {
    put("pl.ine", w + h("ssa")); put("pl.ela", w + h("sta")); put("pl.ade", w + h("lla")); put("pl.abl", w + h("lta"));
    put("pl.all", `${w}lle`); put("pl.tra", `${w}ksi`); put("pl.abe", w + h("tta")); put("pl.ins", `${w}n`);
  }
  for (const s of st.ps) { put("pl.ess", s + h("na")); put("pl.com", `${s}ne`); }
  put("poss", st.s);
  out.push(...ALSO[lemma] ?? []);
  if (type === 49 && !lemma.endsWith("e")) {                     // askel: the forms of «askele» are as good
    const e = `${toStrong(lemma, grade)}e`, x = nominalStems(e, 48, "");
    if (x) { put("sg.gen", `${x.w}n`); put("sg.ine", x.w + h("ssa")); put("sg.ela", x.w + h("sta")); put("sg.ade", x.w + h("lla")); put("sg.abl", x.w + h("lta")); put("sg.all", `${x.w}lle`); put("sg.ill", ...x.ill); put("pl.nom", `${x.w}t`); put("poss", x.s); }
  }
  return out;
}

/** The comparative and the superlative of an adjective as new dictionary forms, and its adverb: iso → isompi, isoin, isosti. */
const OWN_SUPERLATIVE: Readonly<Record<string, string>> = { pitkä: "pisin", lyhyt: "lyhin" };
export function adjectiveDerived(lemma: string, type: number, grade = ""): { comparative: string; superlative: string; adverb: string } | null {
  const st = nominalStems(lemma, type, grade);
  if (!st) return null;
  const syllablesTwo = (lemma.match(/[aeiouyäö]+/g)?.length ?? 0) === 2;
  const short = (type === 9 || type === 10) && syllablesTwo && /[^aeiouyäö][aä]$/.test(st.w);
  const w = short ? `${st.w.slice(0, -1)}e` : st.w;
  const sup = OWN_SUPERLATIVE[lemma] ?? (type === 9 || type === 10 || type === 12 || type === 11 ? `${st.w.slice(0, -1)}in` : `${st.pw[0]!.replace(/ii$/, "ei")}n`);      // kallis : kallein
  return { comparative: `${w}mpi`, superlative: sup, adverb: `${st.w}sti` };
}

interface VerbStems {
  w: string; s: string;                 // present: weak (nuku-n) and strong (nukku-vat)
  sg3: string[];
  pastW: string[]; pastS: string[];     // past with its -i-: weak (nukui-n) and strong (nukkui)
  cond: string[];                       // nukkuisi
  nut: string[];                        // past participle
  imp: string;                          // the stem of -kaa / -koon
  pot: string[];                        // potential, third person
  passive: string; pastPassive: string; // «nukuta» (with -an) and «nukutt» (with -iin, -u, -ava)
  inf2: string;                         // nukkue-ssa
}

function verbStems(lemma: string, type: number, grade: string): VerbStems | null {
  const back = isBack(lemma), a = back ? "a" : "ä", u = back ? "u" : "y", o = back ? "o" : "ö";
  const weak = (x: string) => toWeak(x, grade), strong = (x: string) => toStrong(x, grade);
  const cut = (x: string, n = 1) => x.slice(0, x.length - n);
  const root = cut(lemma);
  switch (type) {
    case 52: case 58: case 60: case 61: case 59: {
      const s = root, w = weak(s), v = s.at(-1)!, sb = v === "e" || v === "i" ? cut(s) : s, wb = v === "e" || v === "i" ? cut(w) : w;
      const e: VerbStems = { w, s, sg3: [s + v], pastW: [`${wb}i`], pastS: [`${sb}i`], cond: [`${sb}isi`], nut: [`${s}n${u}t`], imp: s, pot: [`${s}nee`],
        passive: `${w}t${a}`, pastPassive: `${w}tt`, inf2: v === "e" ? `${sb}ie` : `${s}e` };
      if (type === 59) { e.pastW = [`${cut(s, 2)}si`]; e.pastS = [`${cut(s, 2)}si`]; }
      if (type === 60) { e.pastS.push(`${cut(s, 3)}ksi`); }
      return e;
    }
    case 53: case 54: case 55: case 56: case 57: case 76: case 77: case 78: {
      const s = root, w = weak(s), sb = cut(s), wb = cut(w), si = `${cut(s, 2)}si`;
      const plain: [string, string] = [`${wb}i`, `${sb}i`], oi: [string, string] = [`${wb}${o}i`, `${sb}${o}i`], es: [string, string] = [si, si];
      const past = type === 53 || type >= 77 ? [plain] : type === 54 || type === 76 ? [es] : type === 55 ? [plain, es] : type === 56 ? [oi] : [es, oi];
      return { w, s, sg3: [s + s.at(-1)], pastW: past.map(p => p[0]), pastS: past.map(p => p[1]), cond: [`${s}isi`],
        nut: [`${s}n${u}t`, ...(type === 76 ? [`${cut(s, 2)}nn${u}t`] : [])], imp: s, pot: [`${s}nee`, ...(type === 76 ? [`${cut(s, 2)}nnee`] : [])],
        passive: `${wb}et${a}`, pastPassive: `${wb}ett`, inf2: `${s}e` };
    }
    case 62: case 63: case 64: case 65: case 68: {
      const s = cut(lemma, 2), b = type === 64 ? s.slice(0, -2) + s.at(-1) : cut(s);
      const i = type === 65 ? `${b}vi` : `${b}i`;
      const e: VerbStems = { w: s, s, sg3: [s], pastW: [i], pastS: [i], cond: [`${i}si`], nut: [`${s}n${u}t`], imp: s, pot: [`${s}nee`],
        passive: `${s}d${a}`, pastPassive: `${s}t`, inf2: `${s}de` };
      return e;
    }
    case 66: case 70: {
      const c = cut(lemma, 2), b = type === 70 ? `${cut(c)}ks` : c === "rangais" ? "rankais" : c === "vavis" ? "vapis" : c, s = `${b}e`;
      return { w: s, s, sg3: [`${s}e`], pastW: [`${b}i`], pastS: [`${b}i`], cond: [`${b}isi`], nut: [`${c}s${u}t`], imp: c, pot: [`${c}see`],
        passive: `${c}t${a}`, pastPassive: `${c}t`, inf2: `${c}te` };
    }
    case 67: {
      const c = cut(lemma, 2), k = c.at(-1)!, b = strong(c), s = `${b}e`;
      return { w: s, s, sg3: [`${s}e`], pastW: [`${b}i`], pastS: [`${b}i`], cond: [`${b}isi`], nut: [`${c}${k}${u}t`], imp: c, pot: [`${c}${k}ee`],
        passive: `${c}${k}${a}`, pastPassive: `${c}t`, inf2: `${c}${k}e` };
    }
    case 69: {
      const c = cut(lemma, 2), b = `${c}ts`, s = `${b}e`;
      return { w: s, s, sg3: [`${s}e`], pastW: [`${b}i`], pastS: [`${b}i`], cond: [`${b}isi`], nut: [`${c}nn${u}t`], imp: `${c}t`, pot: [`${c}nnee`],
        passive: `${c}t${a}`, pastPassive: `${c}tt`, inf2: `${c}te` };
    }
    case 71: {
      const c = cut(lemma, 3), s = `${c}ke`, w = `${c}e`;
      return { w, s, sg3: [`${s}e`], pastW: [`${c}i`], pastS: [`${c}ki`], cond: [`${c}kisi`], nut: [`${c}hn${u}t`], imp: `${c}h`, pot: [`${c}hnee`],
        passive: `${c}hd${a}`, pastPassive: `${c}ht`, inf2: `${c}hde` };
    }
    case 72: {
      const c = cut(lemma, 2), b = `${strong(c)}n`, s = `${b}e`;
      return { w: s, s, sg3: [`${s}e`], pastW: [`${b}i`], pastS: [`${b}i`], cond: [`${b}isi`], nut: [`${c}nn${u}t`], imp: `${c}t`, pot: [`${c}nnee`],
        passive: `${c}t${a}`, pastPassive: `${c}tt`, inf2: `${c}te` };
    }
    case 73: case 74: case 75: {
      const c = cut(lemma, 2), b = strong(c), s = b + a;
      return { w: s, s, sg3: type === 73 ? [s] : [s + a], pastW: [`${b}si`], pastS: [`${b}si`], cond: type === 73 ? [`${b}isi`] : [`${s}isi`, `${b.endsWith("i") ? cut(b) : b}isi`],
        nut: [`${c}nn${u}t`], imp: `${c}t`, pot: [`${c}nnee`], passive: `${c}t${a}`, pastPassive: `${c}tt`, inf2: `${c}te` };
    }
    default: return null;
  }
}

/** «olla» and the negation verb do not follow a type. */
const OLLA: FormList<VerbTag> = [
  ["inf1", "olla"], ["pres.sg1", "olen"], ["pres.sg2", "olet"], ["pres.sg3", "on"], ["pres.pl1", "olemme"], ["pres.pl2", "olette"], ["pres.pl3", "ovat"], ["pres.pass", "ollaan"],
  ["pres.neg", "ole"], ["imp.sg2", "ole"], ["pass.neg", "olla"], ["past.sg1", "olin"], ["past.sg2", "olit"], ["past.sg3", "oli"], ["past.pl1", "olimme"], ["past.pl2", "olitte"], ["past.pl3", "olivat"], ["past.pass", "oltiin"],
  ["cond.sg1", "olisin"], ["cond.sg2", "olisit"], ["cond.sg3", "olisi"], ["cond.pl1", "olisimme"], ["cond.pl2", "olisitte"], ["cond.pl3", "olisivat"], ["cond.neg", "olisi"], ["cond.pass", "oltaisiin"],
  ["imp.pl2", "olkaa"], ["imp.sg3", "olkoon"], ["imp.pl3", "olkoot"], ["imp.pl1", "olkaamme"], ["imp.neg", "olko"], ["pot.sg3", "lienee"], ["pot.neg", "liene"], ["pot.pl3", "lienevät"], ["pot.sg1", "lienen"], ["cond.neg", "oltaisi"], ["inf2.pass", "oltaessa"], ["inf1.tra", "ollakse"], ["inf2.ine", "ollessa"], ["inf2.ins", "ollen"],
  ["inf3.ine", "olemassa"], ["inf3.ela", "olemasta"], ["inf3.ill", "olemaan"], ["inf3.ade", "olemalla"], ["inf3.abe", "olematta"],
];
export const NEGATION: readonly (readonly [VerbPerson, string])[] = [["sg1", "en"], ["sg2", "et"], ["sg3", "ei"], ["pl1", "emme"], ["pl2", "ette"], ["pl3", "eivät"]];

/** Every finite form and infinitive of a verb. An unknown type gives the dictionary form alone. */
export function verbForms(lemma: string, type: number, grade = ""): FormList<VerbTag> {
  if (lemma === "olla") return OLLA;
  const out: FormList<VerbTag> = [["inf1", lemma]];
  const st = verbStems(lemma, type, grade);
  if (!st) return out;
  const h = (x: string) => isBack(lemma) ? x : front(x);
  const put = (tag: VerbTag, ...forms: string[]) => { for (const f of forms) out.push([tag, f]); };
  const persons = (tense: "pres" | "past" | "cond", w: string, s: string, sg3: string[]) => {
    put(`${tense}.sg1`, `${w}n`); put(`${tense}.sg2`, `${w}t`); put(`${tense}.sg3`, ...sg3); put(`${tense}.pl1`, `${w}mme`); put(`${tense}.pl2`, `${w}tte`); put(`${tense}.pl3`, s + h("vat"));
  };
  persons("pres", st.w, st.s, st.sg3);
  st.pastW.forEach((w, i) => persons("past", w, st.pastS[i]!, [st.pastS[i]!]));
  for (const c of st.cond) { persons("cond", c, c, [c]); put("cond.neg", c); }
  if (type === 60) persons("past", `${st.pastS[1]}`, `${st.pastS[1]}`, [`${st.pastS[1]}`]);
  put("pres.neg", st.w); put("imp.sg2", st.w);
  put("imp.pl2", st.imp + h("kaa")); put("imp.pl1", st.imp + h("kaamme")); put("imp.sg3", st.imp + h("koon")); put("imp.pl3", st.imp + h("koot"));
  put("imp.neg", st.imp + h("ko"));
  for (const x of st.pot) { put("pot.sg3", x); put("pot.neg", x.slice(0, -1)); put("pot.sg1", `${x.slice(0, -1)}n`); put("pot.sg2", `${x.slice(0, -1)}t`); put("pot.pl1", `${x.slice(0, -1)}mme`); put("pot.pl2", `${x.slice(0, -1)}tte`); put("pot.pl3", x.slice(0, -1) + h("vat")); }
  put("pres.pass", st.passive + h("an")); put("pass.neg", st.passive); put("past.pass", `${st.pastPassive}iin`); put("cond.pass", st.pastPassive + h("aisiin")); put("cond.neg", st.pastPassive + h("aisi"));
  put("inf2.pass", st.pastPassive + h("aessa")); put("imp.pass", st.pastPassive + h("akoon")); put("pot.pass", st.pastPassive + h("aneen"));
  put("inf1.tra", `${lemma}kse`); put("inf2.ine", st.inf2 + h("ssa")); put("inf2.ins", `${st.inf2}n`);
  const ma = st.s + h("ma");
  put("inf3.ine", ma + h("ssa")); put("inf3.ela", ma + h("sta")); put("inf3.ill", ma + h("an")); put("inf3.ade", ma + h("lla")); put("inf3.abe", ma + h("tta"));
  if (type === 68) {                                              // tupakoida: tupakoitsen beside tupakoin
    const b = `${lemma.slice(0, -2)}ts`; persons("pres", `${b}e`, `${b}e`, [`${b}ee`]); persons("past", `${b}i`, `${b}i`, [`${b}i`]); persons("cond", `${b}isi`, `${b}isi`, [`${b}isi`]);
  }
  return out;
}

/** The participles and the verbal noun, each with its own type, so that nominalForms() inflects them. */
export function verbNominals(lemma: string, type: number, grade = ""): VerbNominal[] {
  const st: VerbStems | null = lemma === "olla"
    ? { w: "ole", s: "ole", sg3: ["on"], pastW: [], pastS: [], cond: [], nut: ["ollut"], imp: "ol", pot: [], passive: "olla", pastPassive: "olt", inf2: "olle" }
    : verbStems(lemma, type, grade);
  if (!st) return [];
  const h = (x: string) => isBack(lemma) ? x : front(x);
  const p = st.pastPassive, tu = p.endsWith("tt") ? "C" : p.endsWith("lt") ? "I" : p.endsWith("nt") ? "J" : p.endsWith("rt") ? "K" : p.endsWith("st") ? "" : "F";
  return [
    ...st.nut.map((n): VerbNominal => ({ kind: "nut", lemma: n, type: 47, grade: "" })),
    { kind: "ttu", lemma: p + h("u"), type: 1, grade: tu },
    { kind: "va", lemma: st.s + h("va"), type: 10, grade: "" },
    { kind: "tava", lemma: p + h("ava"), type: 10, grade: "" },
    { kind: "ma", lemma: st.s + h("ma"), type: 10, grade: "" },
    { kind: "minen", lemma: `${st.s}minen`, type: 38, grade: "" },
    { kind: "maton", lemma: st.s + h("maton"), type: 34, grade: "C" },
  ];
}
