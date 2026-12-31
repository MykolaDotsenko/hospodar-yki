/**
 * Right Finnish sentences → training data for «Перевір ще ці місця» (packages/domain/src/finnishFormGuess.ts).
 * Into a copy of each sentence mistakes like a learner's are put: another case, person, number, a small word of the same group,
 * a slip in spelling. The right form of every word is known, so nobody has to mark anything by hand.
 *
 *   node --experimental-strip-types scripts/form_model/sentences.mjs words <out.json> <file.txt[:weight[:every]] …>
 *   node --experimental-strip-types scripts/form_model/sentences.mjs data  <out.bin> <words.json> <seed> <copies> <file.txt …>
 *
 * One sentence a line. A file whose name starts with «w» is encyclopaedia text: only its whole, readable sentences are used.
 * See README.md for the files and their licences; none of them is in the repository.
 */
import { closeSync, createReadStream, openSync, readFileSync, writeFileSync, writeSync } from "node:fs";
import { basename } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { tokens } from "../../packages/domain/src/finnishCheckBase.ts";
import { FORM_LABELS, formLabel, formWith, NEAR_GROUPS, SMALL_WORDS, wordCoder } from "../../packages/domain/src/finnishFormGuess.ts";
import { FinnishLexicon } from "../../packages/domain/src/finnishLexicon.ts";

const FI = fileURLToPath(new URL("../../knowledge/dictionaries/fi/", import.meta.url)), json = (p) => JSON.parse(readFileSync(p, "utf8"));
const lex = new FinnishLexicon({ ...json(`${FI}word-classes-v1.json`), words: json(`${FI}inflection-types-v1.json`).words });
const LABEL = new Map(FORM_LABELS.map((l, i) => [l, i])), SMALL = new Map(SMALL_WORDS.map((w, i) => [w, i]));
const near = new Map(); for (const g of NEAR_GROUPS) for (const w of g) near.set(w, [...(near.get(w) ?? []), ...g.filter((x) => x !== w)]);
const lines = (f) => createInterface({ input: createReadStream(f) });
const encyclopaedia = (f) => basename(f).startsWith("w");
const formsOf = (rs) => [...new Set(rs.map(formLabel))].sort().join("/");

/** A sentence to learn from: neither a scrap nor a long list, and in an encyclopaedia one with a finite verb and few names. */
function usable(t, wiki) {
  if (t.length < 2 || t.length > 34) return false;
  if (!wiki) return true;
  const strange = t.filter((k) => (!k.r.length && !/^\d/.test(k.text)) || (k.cap && !k.first)).length;
  return strange <= t.length * 0.2 && t.some((k) => k.r.some((r) => r.cls === "verb" && /^(pres|past|cond)/.test(r.tag)));
}

/* ---------- which form is written instead of which, and how often (weights by hand, from what learners' texts show) ---------- */
const CASE = {
  nom: { par: 4, gen: 3, ine: 0.3, ess: 0.3, ill: 0.2, all: 0.3 }, gen: { nom: 6, par: 2.5, ade: 0.3, all: 0.5, ela: 0.4 }, par: { nom: 5, gen: 3, ill: 0.4, ela: 0.5, all: 0.2 },
  ine: { ill: 2.5, ade: 3, nom: 1.2, ela: 0.7, par: 0.3, all: 0.3 }, ela: { nom: 1, par: 2.5, gen: 1.5, ine: 0.7, abl: 1.2, ill: 0.6, all: 0.4, ade: 0.4 }, ill: { ine: 3.5, all: 2.5, nom: 1.2, par: 0.8, gen: 0.6, ela: 0.5, ade: 0.4, tra: 0.2 },
  ade: { ine: 3, all: 1.5, nom: 1.5, ess: 0.5, abl: 0.5, gen: 0.3, ill: 0.4 }, abl: { ela: 4, ade: 1, all: 1, gen: 0.6, nom: 0.6, ine: 0.3 }, all: { ill: 3, gen: 1.2, nom: 1.5, ade: 1.5, par: 0.6, abl: 0.5, ine: 0.3 },
  ess: { nom: 4, ade: 1, ine: 1, tra: 0.7, par: 0.5 }, tra: { nom: 4, ess: 1, ill: 0.8, par: 0.6, all: 0.6, gen: 0.4 }, abe: { ela: 1, par: 1, nom: 1 }, ins: { ade: 1, nom: 1 }, com: { gen: 1, ade: 1 }, acc: { nom: 2, par: 3, gen: 1 },
};
const VERB = {
  "pres.sg1": { "pres.sg3": 4, inf1: 2, "pres.neg": 1, "pres.pl1": 0.3, "past.sg1": 0.3 }, "pres.sg2": { "pres.sg3": 3, "pres.pl2": 1 }, "pres.sg3": { "pres.pl3": 3, inf1: 1.5, "pres.neg": 1.5, "pres.sg1": 0.5, "past.sg3": 0.3 },
  "pres.pl1": { "pres.pass": 2, "pres.sg3": 2, "pres.pl3": 0.5 }, "pres.pl2": { "pres.sg2": 1, "pres.sg3": 1 }, "pres.pl3": { "pres.sg3": 6, "past.pl3": 0.3 }, "pres.pass": { "pres.pl3": 3, "pres.sg3": 2, "TTU.sg": 1, "past.pass": 0.4 },
  "pres.neg": { "pres.sg3": 4, "pres.sg1": 1.5, inf1: 1.5, "pres.pl3": 1 }, "past.sg1": { "past.sg3": 4, "NUT.sg": 1, "pres.sg1": 0.5 }, "past.sg3": { "past.pl3": 2, "pres.sg3": 0.4, "NUT.sg": 1 }, "past.pl1": { "past.sg3": 2, "past.pass": 1 },
  "past.pl3": { "past.sg3": 5, "NUT.pl": 0.5, "pres.pl3": 0.3 }, "past.pass": { "past.pl3": 3, "past.sg3": 1.5, "TTU.sg": 1.5 }, "cond.sg1": { "cond.sg3": 4, "pres.sg1": 2 }, "cond.sg3": { "pres.sg3": 2, "cond.pl3": 1.5 }, "cond.pl3": { "cond.sg3": 4, "pres.pl3": 1 },
  "cond.pass": { "cond.pl3": 2, "cond.sg3": 1 }, "cond.neg": { "cond.sg1": 2, "pres.neg": 1 }, "imp.sg2": { inf1: 1, "pres.sg2": 1 }, "imp.pl2": { "imp.sg2": 1, "pres.pl2": 1 },
  inf1: { "inf3.ill": 3, "pres.sg3": 2, "pres.sg1": 1, "pres.neg": 1, "inf3.ine": 0.4 }, "inf3.ill": { inf1: 6, "inf3.ine": 1.5, "pres.sg3": 0.3 }, "inf3.ine": { inf1: 3, "inf3.ill": 3, "sg.ade": 0.3 }, "inf3.ela": { inf1: 4, "inf3.ill": 1, "inf3.ine": 1 }, "inf3.abe": { inf1: 2, "NUT.sg": 1 },
  "NUT.sg": { "past.sg3": 4, "past.sg1": 1.5, "NUT.pl": 2, inf1: 0.7, "TTU.sg": 1.5, "pres.neg": 1 }, "NUT.pl": { "NUT.sg": 6, "past.pl3": 2 }, "TTU.sg": { "NUT.sg": 3, "past.pass": 1, "pres.pass": 1 },
};
/** The way people write to friends: right as it is, so the program must not stop at it. */
const RELAXED = Object.fromEntries("minä mä, sinä sä, minun mun, sinun sun, minut mut, sinut sut, minua mua, sinua sua, minulle mulle, sinulle sulle, minulla mulla, sinulla sulla, minulta multa, sinulta sulta, olen oon, olet oot, ole oo, he ne, hän se, tämä tää, tämän tän, nämä nää, tuo toi, nuo noi, ovat on, menen meen, tulen tuun, ensi ens, viisi viis, kaksi kaks, yksi yks, että et, sitten sit, todella tosi, olisi ois, kyllä kyl, vielä viel, meidän meiän, teidän teiän, heidän niiden".split(", ").map((p) => p.split(" ")));

const [mode, out, ...rest] = process.argv.slice(2);
if (mode === "words") {
  const W = new Map(), L = new Map(), T = new Map(), add = (m, k, n) => m.set(k, (m.get(k) ?? 0) + n);
  for (const spec of rest) {
    const [f, weight, every] = spec.split(":"); let i = 0;
    for await (const l of lines(f)) {
      if (i++ % (Number(every) || 1)) continue;
      const t = tokens(l, lex);
      if (usable(t, encyclopaedia(f))) for (const k of t) { add(W, k.low, +weight || 1); if (k.r.length) { add(L, k.r[0].lemma, +weight || 1); add(T, formsOf(k.r), +weight || 1); } }
    }
  }
  const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map((x) => x[0]);
  writeFileSync(out, `${JSON.stringify({ words: top(W, 24000), lemmas: top(L, 18000), forms: top(T, 900) })}\n`);
  console.log(`${W.size} words, ${L.size} lemmas, ${T.size} sets of forms seen`);
} else if (mode === "data") {
  const [vocabulary, seed, copies, ...files] = rest, code = wordCoder(json(vocabulary), lex);
  let x = (Number(seed) * 2654435761) >>> 0 || 1;
  const rnd = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
  const pick = (o) => { let r = rnd() * Object.values(o).reduce((a, b) => a + b, 0); for (const k in o) { r -= o[k]; if (r < 0) return k; } return null; };
  const misspelt = (w) => {
    const i = 1 + Math.floor(rnd() * (w.length - 1)), c = w[i], q = rnd();
    if (/[äö]/.test(w) && q < 0.35) return w.replace(rnd() < 0.5 ? /ä/ : /ö/, (m) => (m === "ä" ? "a" : "o"));
    if (c === w[i - 1]) return w.slice(0, i) + w.slice(i + 1);
    if (/[aeiouyäöktpslnmr]/.test(c) && q < 0.85) return w.slice(0, i) + c + w.slice(i);
    return w.replace(/[kpt](?=[aeiouyäö])/, (m) => ({ k: "g", p: "b", t: "d" })[m]);
  };
  const fd = openSync(out, "w"), buf = Buffer.alloc(1 << 22); let at = 0, sentences = 0, words = 0, mistakes = 0;

  /** One copy of a sentence: the words as a learner might write them, and what is right in each place. */
  const copy = (t0, wiki) => {
    const n = t0.length, w = t0.map((k) => k.low), gold = t0.map((k) => [...new Set(k.r.map((r) => LABEL.get(formLabel(r))))]), wrong = new Uint8Array(n);
    const put = (j, f) => { if (f && f !== t0[j].low) { w[j] = f; wrong[j] = 1; return true; } return false; };
    if (!wiki && rnd() < 0.15) t0.forEach((k, j) => {
      const r = k.r.find((y) => y.cls === "verb" && /^(pres|past|cond)\.pl3$/.test(y.tag));
      if (RELAXED[k.low] && rnd() < 0.75) w[j] = RELAXED[k.low];
      else if (r && rnd() < 0.7) { const tag = r.tag.replace("pl3", "sg3"), f = lex.inflect(r.lemma, tag, "verb")[0]; if (f) { w[j] = f; gold[j] = [...gold[j], LABEL.get(tag)]; } }
      else if (/isi$/.test(w[j]) && rnd() < 0.6) w[j] = w[j].slice(0, -1);
    });
    const rate = rnd() < 0.3 ? 0 : 0.06 + rnd() * 0.2;                       // nearly a third of the sentences stays right
    for (let j = n - 1; rate && j >= 0; j--) {
      const k = t0[j];
      if (wrong[j] || w[j] !== k.low || rnd() > rate || !k.r.length || (k.cap && !k.first)) continue;
      if (near.has(k.low) && rnd() < 0.5) { const g = near.get(k.low); put(j, g[Math.floor(rnd() * g.length)]); continue; }
      if (rnd() < 0.12 && k.low.length > 3) { put(j, misspelt(k.low)); continue; }
      const r = k.r[Math.floor(rnd() * Math.min(2, k.r.length))], g = formLabel(r);
      if (r.clitic || r.guess) continue;
      if (/^(sg|pl)\./.test(g)) {
        const num = g.slice(0, 2), other = num === "sg" ? "pl" : "sg", cs = g.slice(3);
        let to = CASE[cs] ? pick(CASE[cs]) : null, nn = num;
        if (!to) continue;
        if (rnd() < 0.14) nn = other;
        if (rnd() < 0.08) { to = cs; nn = other; }
        const label = `${nn}.${to}`;
        if (!LABEL.has(label)) continue;
        if (r.poss) { put(j, rnd() < 0.5 ? formWith(lex, r, label) : lex.reinflect({ ...r, poss: undefined }, label)[0]); continue; }
        const f = formWith(lex, r, label);
        if (!f || f === k.low) continue;
        const before = [];                                                     // the words that agree with it: «tässä uudessa talossa»
        for (let q = j - 1; q >= 0 && !t0[q + 1].first && !/[,;:()]/.test(t0[q + 1].gap); q--) {
          const rr = t0[q].r.find((y) => formLabel(y) === g && (y.cls === "adj" || y.cls === "pron" || y.cls === "num" || y.part) && !(g === "sg.gen" && y.cls === "pron" && /^(minä|sinä|hän|me|te|he)$/.test(y.lemma)));
          if (!rr) break;
          before.push([q, rr]);
        }
        const z = rnd();
        if (before.length && z > 0.85) { const [q, rr] = before[Math.floor(rnd() * before.length)]; put(q, formWith(lex, rr, label)); continue; }
        put(j, f);
        if (z < 0.65) for (const [q, rr] of before) if (!wrong[q]) put(q, formWith(lex, rr, label));
      } else if (g === "adv" && r.lemma !== k.low) put(j, lex.reinflect({ ...r, cls: "adj" }, rnd() < 0.5 ? "sg.nom" : "sg.par")[0]);
      else if (VERB[g]) { const label = pick(VERB[g]); put(j, formWith(lex, r.part && !/^(NUT|TTU)/.test(label) ? { ...r, cls: "verb", part: undefined } : r, label)); }
    }
    return { w, gold, wrong };
  };
  for (const f of files) for await (const l of lines(f)) {
    const t = tokens(l, lex), wiki = encyclopaedia(f), n = t.length;
    if (!usable(t, wiki)) continue;
    for (let c = 0; c < Number(copies); c++) {
      const { w, gold, wrong } = copy(t, wiki), comma = t.map((k, j) => (j && /^,/.test(k.gap) ? 1 : 0)), drop = rnd() < 0.5;
      const written = comma.map((v, j) => (v && drop && rnd() < 0.6 ? 0 : !v && j && rnd() < 0.012 ? 1 : v));
      if (at + n * 20 + 2 > buf.length) { writeSync(fd, buf, 0, at); at = 0; }
      at = buf.writeUInt16LE(n, at);
      for (let j = 0; j < n; j++) {
        for (const q of code(w[j], { first: j === 0 || t[j].first, cap: t[j].cap, after: t[j].after }, written[j] === 1)) at = buf.writeUInt16LE(q, at);
        let lo = 0, hi = 0; for (const b of gold[j]) if (b < 32) lo |= 1 << b; else hi |= 1 << (b - 32);
        at = buf.writeUInt32LE(lo >>> 0, at); at = buf.writeUInt32LE(hi >>> 0, at); at = buf.writeUInt8(SMALL.get(t[j].low) ?? 0, at); at = buf.writeUInt8(wrong[j] | (comma[j] << 1), at); mistakes += wrong[j];
      }
      sentences++; words += n;
    }
  }
  writeSync(fd, buf, 0, at); closeSync(fd);
  console.log(`${sentences} sentences, ${words} words, ${(100 * mistakes / words).toFixed(1)} % changed`);
} else { console.error("words | data"); process.exit(1); }
