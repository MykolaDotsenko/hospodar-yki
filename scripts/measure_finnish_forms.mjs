/**
 * How many hand-checked Finnish forms does packages/domain/src/finnishForms.ts generate? (LEARN-11)
 * Usage: node --experimental-strip-types scripts/measure_finnish_forms.mjs <word list xml|txt> <file.conllu> … [--show N]
 * The treebanks (UD_Finnish-FTB, UD_Finnish-TDT) are not kept in this repository; only counts are printed.
 */
import { readFileSync } from "node:fs";
import { nominalForms, verbForms, verbNominals } from "../packages/domain/src/finnishForms.ts";

const args = process.argv.slice(2), at = args.indexOf("--show"), show = at < 0 ? 0 : Number(args.splice(at, 2)[1]);
const [list, ...files] = args;
const types = new Map();                                         // lemma -> [[type, grade], …]
for (const m of readFileSync(list, "utf8").matchAll(/<st><s>(.*?)<\/s>(?:<hn>\d<\/hn>)?(.*?)<\/st>/g))
  for (const t of m[2].matchAll(/<tn>(\d+)<\/tn>(?:<av(?:[^>]*)>(\w)<\/av>)?/g)) {
    const k = m[1].toLowerCase(); if (!types.has(k)) types.set(k, []);
    types.get(k).push([Number(t[1]), t[2] ?? ""]);
  }
const CASE = { Nom: "nom", Gen: "gen", Par: "par", Ine: "ine", Ela: "ela", Ill: "ill", Ade: "ade", Abl: "abl", All: "all", Ess: "ess", Tra: "tra", Abe: "abe", Ins: "ins", Com: "com" };
const seen = new Set(), stat = {}, miss = {};
const add = (k, ok, what) => { stat[k] ??= [0, 0]; stat[k][ok ? 0 : 1]++; if (!ok) { miss[k] ??= new Map(); miss[k].set(what, (miss[k].get(what) ?? 0) + 1); } };
for (const f of files) for (const line of readFileSync(f, "utf8").split("\n")) {
  const c = line.split("\t");
  if (c.length !== 10 || !/^\d+$/.test(c[0])) continue;
  const x = Object.fromEntries(c[5].split("|").filter(p => p.includes("=")).map(p => p.split("=")));
  if (x["Person[psor]"] || x.Clitic || x.Typo || x.Style || x.Abbr || x.Foreign || x.Degree === "Cmp" || x.Degree === "Sup" || x.Derivation) continue;
  const form = c[1].toLowerCase(), lemma = c[2].replace(/#/g, "").toLowerCase();
  if (!types.has(lemma) && lemma !== "olla") continue;
  const ts = types.get(lemma) ?? [[67, ""]];
  if ((c[3] === "NOUN" || c[3] === "ADJ") && x.Case && !x.VerbForm) {
    const nom = ts.filter(t => t[0] < 50); if (!nom.length || !CASE[x.Case]) continue;
    const tag = `${x.Number === "Plur" ? "pl" : "sg"}.${CASE[x.Case]}`;
    add(`noun ${nom[0][0]}`, nom.some(([t, g]) => nominalForms(lemma, t, g).some(([k, v]) => k === tag && v === form)), `${lemma} ${tag} ${form}`);
  } else if ((c[3] === "VERB" || c[3] === "AUX") && x.VerbForm) {
    const vs = ts.filter(t => t[0] > 51 && t[0] < 79); if (!vs.length) continue;
    const all = x.VerbForm === "Part"
      ? vs.flatMap(([t, g]) => verbNominals(lemma, t, g).flatMap(n => nominalForms(n.lemma, n.type, n.grade).map(p => p[1])))
      : vs.flatMap(([t, g]) => verbForms(lemma, t, g).map(p => p[1]));
    add(`${x.VerbForm === "Part" ? "part" : "verb"} ${vs[0][0]}`, all.includes(form), `${lemma} ${form} ${c[5]}`);
  }
}
let good = 0, bad = 0;
for (const k of Object.keys(stat).sort((p, q) => stat[q][1] - stat[p][1])) {
  good += stat[k][0]; bad += stat[k][1];
  if (stat[k][1]) console.log(`${k}: ${stat[k][0]} of ${stat[k][0] + stat[k][1]}`, show ? [...miss[k]].sort((p, q) => q[1] - p[1]).slice(0, show).map(p => `${p[0]}×${p[1]}`).join("; ") : "");
}
console.log(`generated ${good} of ${good + bad} forms (${(100 * good / (good + bad)).toFixed(2)} %)`);
