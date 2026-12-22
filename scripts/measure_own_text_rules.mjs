#!/usr/bin/env node
/**
 * False alarms of the own-text cues (packages/domain/src/ownText.ts) on real Finnish: runs every rule over the sentences of
 * CoNLL-U files (UD Finnish TDT, FTB and OOD treebanks; not stored in this repository) and prints how often each rule fires
 * with the words it quotes. Reading the hits is a person's or an editor's job — a hit in native text is either a false
 * alarm or a real slip (a missing comma, colloquial agreement).
 *
 * Usage: node --experimental-strip-types scripts/measure_own_text_rules.mjs [--show N] <file.conllu> …
 */
import { readFileSync } from "node:fs";
import { findOwnTextCues, OWN_TEXT_RULE_IDS, ownTextWords } from "../packages/domain/src/ownText.ts";

const words = ownTextWords(JSON.parse(readFileSync(new URL("../knowledge/dictionaries/b1/word-forms-v1.json", import.meta.url), "utf8")));
const args = process.argv.slice(2);
const at = args.indexOf("--show");
const show = at >= 0 ? Number(args.splice(at, 2)[1]) : 3;
if (args.length === 0) { console.error("Usage: measure_own_text_rules.mjs [--show N] <file.conllu> …"); process.exit(2); }
const sentences = args.flatMap(f => readFileSync(f, "utf8").split("\n").filter(l => l.startsWith("# text = ")).map(l => l.slice(9)));
const hits = new Map(OWN_TEXT_RULE_IDS.map(r => [r, []]));
let marked = 0;
for (const s of sentences) {
  const cues = findOwnTextCues(s, { kind: null, words });          // the whole-letter rules need a letter, so they never run here
  if (cues.length) marked++;
  for (const c of cues) hits.get(c.rule).push(`«${c.spans.map(x => x.fragment).join("», «")}» ← ${s.slice(0, 120)}`);
}
console.log(`${sentences.length} sentences, ${marked} with a cue`);
for (const [rule, list] of hits) if (list.length) { console.log(`${rule}: ${list.length}`); for (const h of list.slice(0, show)) console.log(`   ${h}`); }
