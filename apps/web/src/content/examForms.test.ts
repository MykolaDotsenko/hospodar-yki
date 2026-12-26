/** EXAM-only banks (practice-forms-v2.json and the ten full sets): never in LEARN, every recording real and named synthetic, all 13 families offered. */
// @ts-expect-error vitest runs in Node; the browser tsconfig deliberately has no Node types
import { readdirSync, readFileSync, statSync } from "node:fs";
// @ts-expect-error vitest runs in Node; the browser tsconfig deliberately has no Node types
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { audioSecondsFor, audioUrlFor, bankForms, examBank, examBlueprints, exampleAnswerFor, itemsFor, setSizeOf } from "./exam.ts";
import { coverageOf, coverageOfAllSets, coverageTaxonomy } from "./examCoverage.ts";

const ROOT = new URL("../../../../", import.meta.url);
const PATTERNS = "learning/exercises/b1/exam-patterns/";
const REVIEW_FILE = "learning/exercises/b1/exam-patterns/answer-review-v1.json";                              // the notes shown after a finish
const LARGE = ["yki-large-all-families", "yki-large-2", "yki-large-3"];
const FULL = Array.from({ length: 10 }, (_, i) => `yki-full-${String(i + 1).padStart(2, "0")}`);
const walk = (dir: string, out: string[] = []): string[] => {
  for (const name of readdirSync(new URL(dir, ROOT))) {
    const rel = `${dir}/${name}`;
    if (statSync(new URL(rel, ROOT)).isDirectory()) walk(rel, out); else out.push(rel);
  }
  return out;
};

/** The words that carry a task's topic, cut to five letters so that most case endings do not matter. */
const COMMON = new Set(("kerro mitä sano sanot sinä sinun sinua sinulla sinulle että joka jossa jotka missä mistä miten kuka olet olette oletko olit kuin ovat sekä mutta voisi kun milloin hänen häntä " +
  "hänelle mikä miksi yksi kaksi toinen asia tilanne uusi eri tarina kirjoita viesti mielipide mielipiteesi siitä kysy ehdota esimerkki esimerkiksi perustele perustelua pitäisikö kannattaako haluat").split(" "));
const topicWords = (text: string) => new Set((text.toLowerCase().match(/[a-zåäö]{4,}/g) ?? []).filter(w => !COMMON.has(w)).map(w => w.slice(0, 5)));
/** Same topic: at least three shared topic words that make up most of the shorter prompt, or four that make up half of it. */
const sameTopic = (learn: string, exam: string) => {
  const own = topicWords(learn), other = topicWords(exam), shared = [...own].filter(w => other.has(w)).length;
  return (shared >= 3 && shared / own.size >= 0.6) || (shared >= 4 && shared / own.size >= 0.5);
};

/** As scripts/render_exam_audio.py: the words, and which of the two voices says them when there are two. */
const scriptSha = (segments: readonly string[], speakers?: readonly string[]) =>
  createHash("sha256").update((speakers ? segments.map((t, i) => `${speakers[i]}: ${t}`) : segments).join("\n")).digest("hex");
/** The only screens that load the tasks themselves; everything else works from the light list (content/examSets.ts). */
const EXAM_LOADERS = ["apps/web/src/screens/ExamRun.tsx", "apps/web/src/screens/ExamScreen.tsx", "apps/web/src/screens/ExamTalk.tsx"];

describe("EXAM-only practice bank in apps/web (EXAM items never in LEARN)", () => {
  it("a rehearsal stays new: no speaking or writing task of LEARN asks for the topic of an exam-only task (EXAM-02, holdout-item-bank-and-calibration)", () => {
    const both = (u: { id: string; prompt_fi: string; alternative?: { prompt_fi: string } }) => [{ id: u.id, text: u.prompt_fi }, ...(u.alternative ? [{ id: `${u.id} (B)`, text: u.alternative.prompt_fi }] : [])];
    const exam = [...examBank.writing.flatMap(both), ...examBank.speaking.flatMap(u => u.kind === "situations" ? u.turns!.map(t => ({ id: t.id, text: t.prompt_fi })) : both(u))];
    expect(exam).toHaveLength(35 + 10 * 14);                                                                  // a full set: 3 texts to write, a story, two conversations, five situations, an opinion, and the second topic of both opinions
    const learn: { id: string; text: string }[] = [];
    const collect = (node: unknown, id: string): void => {
      if (Array.isArray(node)) { for (const x of node) collect(x, id); return; }
      if (!node || typeof node !== "object") return;
      const o = node as Record<string, unknown>, own = String(o.id ?? o.lesson_id ?? id);
      const asksAboutText = "options_fi" in o || "evidence_fi" in o;                                          // a question about a given text or recording
      for (const [key, value] of Object.entries(o)) {
        if (typeof value !== "string") collect(value, own);
        else if (!asksAboutText && !value.includes("___") && /(prompt|task|transfer|stimulus|own|speak|writing|situation|roleplay)\w*_fi$/.test(key) && !key.startsWith("model")) learn.push({ id: own, text: value });
      }
    };
    for (const f of walk("learning/exercises")) if (f.endsWith(".json") && !/exam-patterns|diagnostics/.test(f)) collect(JSON.parse(readFileSync(new URL(f, ROOT), "utf8")), f);
    expect(learn.length).toBeGreaterThan(850);
    // Looked at by hand and kept: the same number is called, but about water on the floor, not about a key left at home.
    const kept = new Set(["lib-b12-vesivahinko"]);
    // Looked at by hand and kept, this pair only: a beginner describes the classroom in a photo; the exam card plans a revision before a test. Both name a Finnish course.
    const keptPairs = new Set(["a1-picture-classroom = full08-s-kertaus-ennen-koetta"]);
    const repeated = learn.filter(l => !kept.has(l.id)).flatMap(l => exam.filter(e => sameTopic(l.text, e.text) && !keptPairs.has(`${l.id} = ${e.id}`)).map(e => `${l.id} = ${e.id}: ${l.text}`));
    expect(repeated).toEqual([]);
    expect(sameTopic("Työkaverisi jää eläkkeelle, ja tänään on hänen viimeinen työpäivänsä.", exam.find(e => e.id === "ex3-s-apteekki-ja-tyo-t3")!.text)).toBe(true);    // what this rule caught on 23.12.2026
  });

  it("exam-only bank: only content/exam.ts loads practice-forms-v2.json and the full sets, only the list of sets is loaded early, and no other content file contains one of its ids", () => {
    const loading = (what: RegExp) => walk("apps/web/src").filter(f => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f)).filter(f => what.test(readFileSync(new URL(f, ROOT), "utf8")));
    expect(loading(/(?:import|glob)[^;]*practice-forms-v2\.json/)).toEqual(["apps/web/src/content/exam.ts"]);
    expect(loading(/(?:import|glob)[^;]*exam-patterns\/full-sets/)).toEqual(["apps/web/src/content/exam.ts"]);
    expect(loading(/import[^;]*exam-sets-v1\.json/)).toEqual(["apps/web/src/content/examSets.ts"]);
    // The list names the sets and their units only: no text, question or script reaches the first screen with it.
    expect(readFileSync(new URL(`${PATTERNS}exam-sets-v1.json`, ROOT), "utf8")).not.toMatch(/_fi"/);
    expect(loading(/from "\.\.?\/(?:content\/)?exam\.ts"/).filter(f => f.includes("/screens/") || f.endsWith("App.tsx")).sort()).toEqual(EXAM_LOADERS);
    const reviewers = walk("apps/web/src").filter(f => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
      .filter(f => /answer-review-v1\.json"|content\/examReview\.ts"/.test(readFileSync(new URL(f, ROOT), "utf8")) && !f.endsWith("content/reviewBanks.ts"));
    expect(reviewers).toEqual(["apps/web/src/content/examReview.ts", "apps/web/src/screens/ExamScreen.tsx"]);     // only the rehearsal's own results
    const bankIds = (["reading", "listening", "writing", "speaking"] as const).flatMap(k => (examBank[k] as readonly { id: string }[]).map(u => u.id));
    expect(bankIds).toHaveLength(51 + 10 * 24);                                                               // a full set: 8 texts, 8 recordings, 3 + 5 tasks
    expect(bankIds.every(id => /^(ex\d|full\d\d)-/.test(id))).toBe(true);
    const elsewhere = [...walk("learning"), ...walk("knowledge"), ...walk("sources")].filter(f => f.endsWith(".json") && !f.startsWith(PATTERNS) && f !== "learning/editor-checks.json")
      .filter(f => /"(ex\d|full\d\d)-[rlws]-/.test(readFileSync(new URL(f, ROOT), "utf8")));
    expect(elsewhere).toEqual([]);
  });

  it("exam sets offered: five short sets, three middle ones and ten full ones, no two of the larger sets share a task; every form builds, and a bank form is never empty for a single skill", () => {
    expect(examBlueprints.map(b => b.id)).toEqual(["yki-mini-a-housing", "yki-mini-b-work", "yki-mini-c-health-environment", "yki-mini-d-travel-culture", "yki-mini-e-society-services", ...LARGE, ...FULL]);
    const large = examBlueprints.map(b => b.id).filter(id => setSizeOf(id) === "large");
    expect(large).toEqual(LARGE);
    expect(examBlueprints.map(b => b.id).filter(id => setSizeOf(id) === "full")).toEqual(FULL);
    const tasks = [...large, ...FULL].flatMap(id => itemsFor(id).map(i => i.id));
    expect(new Set(tasks).size).toBe(tasks.length);
    for (const id of large) expect(Math.abs(itemsFor(id).length - 37), id).toBeLessThanOrEqual(1);            // the same amount of work, not a claim of equal difficulty
    for (const id of FULL) for (const [skill, n] of [["reading", 33], ["listening", 35], ["writing", 3], ["speaking", 19]] as const)
      expect(itemsFor(id, [skill]).length, `${id} ${skill}`).toBe(n);                                          // 68 questions on texts and recordings
    for (const f of bankForms) for (const skill of ["reading", "listening", "writing", "speaking"] as const)
      expect(itemsFor(f.id, [skill]).length, `${f.id} ${skill}`).toBeGreaterThan(0);
    expect(itemsFor("yki-large-all-families")).toHaveLength(37);
    expect(itemsFor("yki-mini-d-travel-culture").filter(i => i.skill === "speaking")).toHaveLength(4);     // a dialogue: one item per turn
  });

  it("exam recordings: every listening unit of the bank has its OGG in the build with the stored bytes, hash and length, made from the stored script; the voice is named synthetic", () => {
    expect(examBank.listening).toHaveLength(12 + 10 * 8);
    for (const l of examBank.listening as (typeof examBank.listening[number] & { bytes: number; sha256: string; script_sha256: string })[]) {
      // the recording was made from exactly this script and these voices: an edited script needs a new recording (scripts/render_exam_audio.py)
      expect(scriptSha(l.segments_fi, l.speakers), `${l.id}: script changed after recording`).toBe(l.script_sha256);
      const bytes = readFileSync(new URL(l.path, ROOT));
      expect(bytes.subarray(0, 4).toString("latin1"), l.id).toBe("OggS");
      expect(bytes.length, l.id).toBe(l.bytes);
      expect(createHash("sha256").update(bytes).digest("hex"), l.id).toBe(l.sha256);
      expect(audioUrlFor(l.path), l.id).toBeTruthy();
      expect(audioSecondsFor(l.id), l.id).toBeGreaterThan(45);
      expect(l.synthetic_audio).toBe(true);
    }
    for (const i of [...LARGE, ...FULL].flatMap(id => itemsFor(id)).filter(x => x.skill === "listening")) expect(i.audioOrigin).toBe("synthetic");
  });

  it("the partner's lines: both conversations of a full set are heard and its five situations are read aloud, each recording from exactly the stored words, a line short enough to be remembered, and its task is one the learner can start speaking on at once", () => {
    const talks = FULL.map(id => itemsFor(id, ["speaking"]).filter(i => i.line));
    expect(talks.map(t => t.length)).toEqual(FULL.map(() => 12));                                              // two conversations of six turns, as in the practice test
    type Turn = { id: string; line_fi: string; path: string; bytes: number; sha256: string; script_sha256: string; duration_seconds: number };
    type Heard = { kind: string; partner_voice?: string; turns?: (Omit<Turn, "line_fi"> & { line_fi?: string; prompt_fi: string })[] };
    const heard = (examBank.speaking as unknown as Heard[]).flatMap(u => (u.turns ?? []).filter(t => t.path).map(t => ({ ...t, kind: u.kind, voice: u.partner_voice ?? "A", words: t.line_fi ?? t.prompt_fi })));
    const turns = heard.filter(t => t.kind === "dialogue"), situations = heard.filter(t => t.kind === "situations");
    expect([turns.length, situations.length]).toEqual([120, 50]);                                              // and every situation of a full set is read aloud as well as shown
    expect(FULL.map(id => new Set(itemsFor(id, ["speaking"]).filter(i => i.line).map(i => i.sourceId)).size)).toEqual(FULL.map(() => 2));
    for (const t of situations) expect(t.line_fi, t.id).toBeUndefined();                                       // a situation is heard in its own words, there is no hidden line
    for (const t of heard) {
      expect(scriptSha([t.words], [t.voice]), `${t.id}: words changed after recording`).toBe(t.script_sha256);
      const bytes = readFileSync(new URL(t.path, ROOT));
      expect(bytes.subarray(0, 4).toString("latin1"), t.id).toBe("OggS");
      expect([bytes.length, createHash("sha256").update(bytes).digest("hex")], t.id).toEqual([t.bytes, t.sha256]);
      expect(t.duration_seconds, t.id).toBeGreaterThan(1.5);
      expect(t.duration_seconds, t.id).toBeLessThan(t.kind === "dialogue" ? 20 : 30);                         // a line is short enough to be remembered; a situation also stands on the screen
      expect(audioUrlFor(t.path), t.id).toBeTruthy();
    }
  });

  it("exam coverage offered to the learner: all sets together reach 13 of 13 task families and 9 of 9 topics; only the large sets are complete; an example answer exists for open questions only", () => {
    const all = coverageOfAllSets();
    expect(all.families).toHaveLength(coverageTaxonomy.families.length);
    expect(all.topics).toHaveLength(coverageTaxonomy.topics.length);
    expect(examBlueprints.filter(b => coverageOf(b.id)!.complete).map(b => b.id).filter(id => LARGE.includes(id))).toEqual(LARGE);
    for (const id of FULL) expect(coverageOf(id)!.families.present.length, id).toBeGreaterThanOrEqual(11);
    expect(coverageOf("yki-mini-a-housing")!.families.present).toHaveLength(6);                              // the old sets are unchanged
    const items = itemsFor("yki-mini-c-health-environment");
    const open = items.filter(i => i.kind === "text" && (i.skill === "reading" || i.skill === "listening"));
    expect(open).toHaveLength(2);
    for (const i of open) expect(exampleAnswerFor(i.id), i.id).toBeTruthy();
    for (const i of items.filter(x => x.kind !== "text" || x.skill === "writing" || x.skill === "speaking")) expect(exampleAnswerFor(i.id), i.id).toBeNull();
  });
});
