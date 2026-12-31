/**
 * Whole Finnish sentences for training: those of the learning tasks and of the training parts of two treebanks.
 *   node scripts/form_model/app-sentences.mjs <out.txt> <kept-aside.txt> <file.conllu …>
 * Every fifth sentence of the tasks is kept aside for measuring. Fields that hold a deliberate mistake are left out.
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const [out, aside, ...banks] = process.argv.slice(2), own = new Set();
const treebank = (f) => readFileSync(f, "utf8").split("\n").filter((l) => l.startsWith("# text = ")).map((l) => l.slice(9));
function take(v, key) {
  if (Array.isArray(v)) v.forEach((x) => take(x, key));
  else if (v && typeof v === "object") { for (const [k, x] of Object.entries(v)) if (!/wrong|error|bad|learner|weak/i.test(k)) take(x, k); }
  else if (typeof v === "string" && /(^|_)fi$/.test(key) && !/[а-яіїєґ]/i.test(v)) for (const s of v.split(/\n|(?<=[.!?])\s+(?=[A-ZÅÄÖ])/).map((x) => x.trim())) if (/^[A-ZÅÄÖ].*\s.*[.!?]$/.test(s) && !s.includes("__")) own.add(s);
}
const tasks = fileURLToPath(new URL("../../learning/exercises", import.meta.url));
for (const f of readdirSync(tasks, { recursive: true })) if (String(f).endsWith(".json")) take(JSON.parse(readFileSync(`${tasks}/${f}`, "utf8")), "");
const all = [...own], rows = [...all.filter((_, i) => i % 5), ...banks.flatMap(treebank)];
writeFileSync(aside, all.filter((_, i) => i % 5 === 0).join("\n") + "\n"); writeFileSync(out, rows.join("\n") + "\n");
console.log(`${rows.length} sentences to learn from, ${all.length - Math.ceil(all.length * 0.8)} kept aside`);
