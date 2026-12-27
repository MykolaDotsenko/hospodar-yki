#!/usr/bin/env node
/**
 * Writes learning/exercises/b1/exam-patterns/exam-voice-v1.json: every sentence the simulation's voice must know, as the app
 * itself makes them (apps/web/src/content/examVoiceList.ts). A sentence that stays keeps its entry; a new one is not
 * proofread and has no recording yet: proofread it, then run scripts/render_brief_audio.py.
 *
 *     node scripts/list_exam_voice.mjs [--check]
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const web = fileURLToPath(new URL("../apps/web/", import.meta.url)), bank = new URL("../learning/exercises/b1/exam-patterns/exam-voice-v1.json", import.meta.url);
const { createServer } = await import(pathToFileURL(createRequire(web + "package.json").resolve("vite")).href);
const server = await createServer({ root: web, server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error" });
try {
  const { everySentence } = await server.ssrLoadModule("/src/content/examVoiceList.ts"), { spokenFi } = await server.ssrLoadModule("@hospodar/domain");
  const doc = JSON.parse(readFileSync(bank, "utf8")), old = new Map(doc.items.map(l => [l.shown_fi, l]));
  doc.items = [...everySentence()].sort((a, b) => a.localeCompare(b, "fi"))
    .map(s => old.get(s) ?? { id: `voice-${createHash("sha256").update(s).digest("hex").slice(0, 8)}`, level: "B1", place: "exam", shown_fi: s, text_fi: spokenFi(s) });
  const text = JSON.stringify(doc, null, 2) + "\n", same = text === readFileSync(bank, "utf8");
  if (process.argv.includes("--check")) { if (!same) { console.error("FAIL: exam-voice-v1.json is not what the app shows — run node scripts/list_exam_voice.mjs"); process.exitCode = 1; } else console.log(`PASS: ${doc.items.length} sentences`); }
  else { writeFileSync(bank, text); console.log(`${doc.items.length} sentences, ${doc.items.filter(l => !old.has(l.shown_fi)).length} new`); }
} finally { await server.close(); }
