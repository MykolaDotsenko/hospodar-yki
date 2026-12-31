/**
 * How often «Розбір тексту» marks correct Finnish, and how many of learners' mistakes it finds.
 *   node --experimental-strip-types scripts/measure_finnish_check.mjs clean <file.conllu …> [--show rule] [--max N]
 *   node --experimental-strip-types scripts/measure_finnish_check.mjs own [--show rule]            every Finnish sentence of our content
 *   node --experimental-strip-types scripts/measure_finnish_check.mjs errors <set.json> [--half dev|test] [--show]
 *   node --experimental-strip-types scripts/measure_finnish_check.mjs texts <set.json> [--half dev|test] [--show]      whole learner texts
 * `--usual` with any of them also counts the questions of «Що ще варто перевірити» (finnishFormGuess.ts), never mixed with the marks of the rules.
 * The treebanks (UD_Finnish-FTB, UD_Finnish-TDT) are not in the repository; see knowledge/dictionaries/fi/README.md.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { checkFinnish, correctedText } from "../packages/domain/src/finnishCheck.ts";
import { FormModel, usualForms, wordCoder } from "../packages/domain/src/finnishFormGuess.ts";
import { FinnishLexicon } from "../packages/domain/src/finnishLexicon.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const json = (p) => JSON.parse(readFileSync(p, "utf8"));
const types = json(`${ROOT}knowledge/dictionaries/fi/inflection-types-v1.json`), classes = json(`${ROOT}knowledge/dictionaries/fi/word-classes-v1.json`);
const lex = new FinnishLexicon({ ...classes, words: types.words });
const [mode, ...rest] = process.argv.slice(2);
const flag = (n) => { const i = rest.indexOf(`--${n}`); return i < 0 ? null : (rest[i + 1] ?? ""); };
const files = rest.filter((x, i) => !x.startsWith("--") && (!rest[i - 1]?.startsWith("--") || rest[i - 1] === "--usual"));
const usual = rest.includes("--usual") ? (() => {
  const b = readFileSync(`${ROOT}knowledge/dictionaries/fi/form-weights-v1.bin`), model = new FormModel(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), code = wordCoder(json(`${ROOT}knowledge/dictionaries/fi/form-words-v1.json`), lex);
  return (text, taken) => usualForms(text, lex, model, code, taken);
})() : null;
const show = flag("show"), max = Number(flag("max") ?? 60), every = Number(flag("every") ?? 1);          // --every 4: a quick sample


function report(all) {
  const sentences = all.filter((_, i) => i % every === 0);
  const by = new Map(); let marked = 0, words = 0, shown = 0, asked = 0;
  for (const s of sentences) {
    words += s.split(/\s+/).length;
    const all = checkFinnish(s, lex), f = all.filter((x) => x.sure && x.layer !== "tone");
    if (usual) for (const x of usual(s, all)) { asked++; if (show !== null) console.log(`ASKED ${x.fragment} → ${x.fix} | ${s.slice(Math.max(0, x.start - 60), x.end + 45)}`); }
    if (f.length) marked++;
    for (const x of f) {
      by.set(x.rule, (by.get(x.rule) ?? 0) + 1);
      if (show !== null && (show === "" || show === x.rule) && shown < max) { shown++; console.log(`${x.rule}: «${x.fragment}» → ${x.fix} | ${s.slice(Math.max(0, x.start - 60), x.end + 45)}`); }
    }
  }
  const n = [...by.values()].reduce((a, b) => a + b, 0);
  console.log(`${sentences.length} sentences, ${words} words; marked ${marked} (${(100 * marked / sentences.length).toFixed(2)} %), ${n} marks = ${(1000 * n / words).toFixed(2)} per 1000 words`);
  console.log([...by].sort((a, b) => b[1] - a[1]).map((x) => x.join(" ")).join(", "));
  if (usual) console.log(`questions: ${asked} = ${(1000 * asked / words).toFixed(2)} per 1000 words`);
}
if (mode === "clean") report(files.flatMap((f) => readFileSync(f, "utf8").split("\n").filter((l) => l.startsWith("# text = ")).map((l) => l.slice(9))));
if (mode === "own") {
  const out = new Set();
  const walk = (d) => { for (const f of readdirSync(d)) { const p = `${d}/${f}`; if (statSync(p).isDirectory()) walk(p); else if (p.endsWith(".json")) go(json(p), ""); } };
  const go = (v, k) => { if (typeof v === "string") { if (/_fi$|^fi$/.test(k) && !/[а-яіїєґ]/i.test(v) && /\s/.test(v)) for (const s of v.split(/\n/)) if (/^[A-ZÅÄÖ].*[.!?]$/.test(s.trim())) out.add(s.trim()); } else if (Array.isArray(v)) v.forEach((x) => go(x, k)); else if (v && typeof v === "object") for (const [kk, x] of Object.entries(v)) go(x, kk); };
  walk(`${ROOT}learning/exercises`); report([...out]);
}
if (mode === "errors") {
  const d = json(files[0]), half = flag("half"), pick = (l) => l.filter((_, i) => !half || (i % 2 === 0) === (half === "dev"));
  const wrong = pick(d.wrong), ok = pick(d.ok); let found = 0, fixed = 0, extra = 0; const kinds = new Map();
  for (const w of wrong) {
    const f = checkFinnish(w.text, lex).filter((x) => x.sure);
    // found = a mark overlaps the changed stretch; fixed = the corrected text is the right one
    let a = 0; while (a < w.text.length && w.text[a] === w.right[a]) a++;
    let b = 0; while (b < w.text.length - a && b < w.right.length - a && w.text.at(-1 - b) === w.right.at(-1 - b)) b++;
    const s = a, e = Math.max(a + 1, w.text.length - b), hit = f.some((x) => x.start <= e && x.end >= s), good = correctedText(w.text, f) === w.right;
    const k = kinds.get(w.error) ?? [0, 0, 0]; k[0]++; if (hit) { found++; k[1]++; } if (good) { fixed++; k[2]++; } kinds.set(w.error, k);
    extra += f.filter((x) => !(x.start <= e && x.end >= s)).length;
    if (show !== null && (!hit || !good)) console.log(`${hit ? "OTHER" : "MISS "} [${w.error}] ${w.text}\n        right: ${w.right}${hit ? `\n        ours:  ${correctedText(w.text, f)}` : ""}`);
  }
  console.log(`wrong ${wrong.length}: found ${found} (${(100 * found / wrong.length).toFixed(0)} %), corrected exactly ${fixed} (${(100 * fixed / wrong.length).toFixed(0)} %), marks elsewhere ${extra}`);
  console.log([...kinds].sort((a, b) => a[1][1] / a[1][0] - b[1][1] / b[1][0]).map(([k, v]) => `${k} ${v[1]}/${v[0]} (${v[2]})`).join("; "));
  if (show !== null) console.log("--- correct sentences that were marked:");
  report(ok.map((o) => o.text));
}
if (mode === "texts") {
  const all = json(files[0]).texts ?? json(files[0]), half = flag("half"), pick = (l) => l.filter((_, i) => !half || (i % 2 === 0) === (half === "dev")), kinds = new Map();
  let n = 0, found = 0, fixed = 0, tone = 0, marks = 0, elsewhere = 0, asked = 0, askedRight = 0, askedExact = 0;
  const same = (s) => s.toLowerCase().replace(/\s+/g, " ").replace(/[.!?]+$/, "");
  for (const x of pick(all.wrong)) {
    const all = checkFinnish(x.text, lex), f = all.filter((y) => y.sure), used = new Set(), found2 = usual ? usual(x.text, all) : []; marks += f.length; asked += found2.length;
    for (const e of x.edits) {
      const a = x.text.indexOf(e.wrong), b = a + e.wrong.length, hit = f.filter((y) => y.start < b && y.end > a), k = kinds.get(e.kind) ?? [0, 0]; k[0]++; n++;
      hit.forEach((y) => used.add(y));
      const q = hit.length ? [] : found2.filter((y) => y.start < b && y.end > a), word = (w) => ` ${e.right.toLowerCase().replace(/[.,!?]/g, " ")} `.includes(` ${w.toLowerCase()} `);
      if (q.length) { askedRight++; if (q.some((y) => word(y.fix) || y.or && word(y.or))) askedExact++; }
      const good = hit.length > 0 && same(correctedText(x.text, hit)) === same(x.text.slice(0, a) + e.right + x.text.slice(b));
      if (hit.length) { found++; k[1]++; if (hit.every((y) => y.layer === "tone")) tone++; }
      if (good) fixed++; else if (show !== null) console.log(`${hit.length ? "OTHER" : "MISS "} ${x.id} [${e.kind}] ${e.wrong} → ${e.right}${hit.length ? ` | ours: ${hit.map((y) => y.fix).join("; ")}` : ""}`);
      kinds.set(e.kind, k);
    }
    for (const y of f) if (!used.has(y) && y.layer !== "tone") { elsewhere++; if (show !== null) console.log(`ELSEWHERE ${x.id} ${y.rule}: ${y.fragment} → ${y.fix}`); }
  }
  console.log(`places ${n}: found ${found} (${(100 * found / n).toFixed(0)} %, ${tone} of them only as a relaxed form), corrected exactly ${fixed} (${(100 * fixed / n).toFixed(0)} %); marks elsewhere ${elsewhere} of ${marks}`);
  if (usual) console.log(`questions ${asked}: ${askedRight} more places (${(100 * askedRight / n).toFixed(1)} %), ${askedExact} with the right form; with the rules ${found + askedRight} (${(100 * (found + askedRight) / n).toFixed(0)} %)`);
  console.log([...kinds].sort((a, b) => b[1][0] - a[1][0]).map(([k, v]) => `${k} ${v[1]}/${v[0]}`).join("; "));
  console.log("right texts:"); report(pick(all.ok).map((o) => o.text));
}
