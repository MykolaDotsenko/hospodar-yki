/** EXAM-only practice bank (practice-forms-v2.json): never in LEARN, every recording real and named synthetic, all 13 families offered. */
// @ts-expect-error vitest runs in Node; the browser tsconfig deliberately has no Node types
import { readdirSync, readFileSync, statSync } from "node:fs";
// @ts-expect-error vitest runs in Node; the browser tsconfig deliberately has no Node types
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { audioSecondsFor, audioUrlFor, bankForms, examBank, examBlueprints, exampleAnswerFor, itemsFor, setSizeOf } from "./exam.ts";
import { coverageOf, coverageOfAllSets, coverageTaxonomy } from "./examCoverage.ts";

const ROOT = new URL("../../../../", import.meta.url);
const BANK_FILE = "learning/exercises/b1/exam-patterns/practice-forms-v2.json";
const REVIEW_FILE = "learning/exercises/b1/exam-patterns/answer-review-v1.json";                              // the notes shown after a finish
const LARGE = ["yki-large-all-families", "yki-large-2", "yki-large-3"];
const walk = (dir: string, out: string[] = []): string[] => {
  for (const name of readdirSync(new URL(dir, ROOT))) {
    const rel = `${dir}/${name}`;
    if (statSync(new URL(rel, ROOT)).isDirectory()) walk(rel, out); else out.push(rel);
  }
  return out;
};

describe("EXAM-only practice bank in apps/web (EXAM items never in LEARN)", () => {
  it("exam-only bank: only content/exam.ts imports practice-forms-v2.json, and no other content file contains one of its ids", () => {
    const importers = walk("apps/web/src").filter(f => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
      .filter(f => /import[^;]*practice-forms-v2\.json/.test(readFileSync(new URL(f, ROOT), "utf8")));
    expect(importers).toEqual(["apps/web/src/content/exam.ts"]);
    const reviewers = walk("apps/web/src").filter(f => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
      .filter(f => /answer-review-v1\.json"|content\/examReview\.ts"/.test(readFileSync(new URL(f, ROOT), "utf8")) && !f.endsWith("content/reviewBanks.ts"));
    expect(reviewers).toEqual(["apps/web/src/content/examReview.ts", "apps/web/src/screens/ExamScreen.tsx"]);     // only the rehearsal's own results
    const bankIds = (["reading", "listening", "writing", "speaking"] as const).flatMap(k => (examBank[k] as readonly { id: string }[]).map(u => u.id));
    expect(bankIds).toHaveLength(51);
    expect(bankIds.every(id => /^ex\d-/.test(id))).toBe(true);
    const elsewhere = [...walk("learning"), ...walk("knowledge"), ...walk("sources")].filter(f => f.endsWith(".json") && f !== BANK_FILE && f !== REVIEW_FILE && f !== "learning/editor-checks.json")
      .filter(f => /"ex\d-[rlws]-/.test(readFileSync(new URL(f, ROOT), "utf8")));
    expect(elsewhere).toEqual([]);
  });

  it("exam sets offered: five mini sets and three large ones, no two large sets share a task; every form builds, and a bank form is never empty for a single skill", () => {
    expect(examBlueprints.map(b => b.id)).toEqual(["yki-mini-a-housing", "yki-mini-b-work", "yki-mini-c-health-environment", "yki-mini-d-travel-culture", "yki-mini-e-society-services", "yki-large-all-families", "yki-large-2", "yki-large-3"]);
    const large = examBlueprints.map(b => b.id).filter(id => setSizeOf(id) === "large");
    expect(large).toEqual(LARGE);
    const tasks = large.flatMap(id => itemsFor(id).map(i => i.id));
    expect(new Set(tasks).size).toBe(tasks.length);
    for (const id of large) expect(Math.abs(itemsFor(id).length - 37), id).toBeLessThanOrEqual(1);            // the same amount of work, not a claim of equal difficulty
    for (const f of bankForms) for (const skill of ["reading", "listening", "writing", "speaking"] as const)
      expect(itemsFor(f.id, [skill]).length, `${f.id} ${skill}`).toBeGreaterThan(0);
    expect(itemsFor("yki-large-all-families")).toHaveLength(37);
    expect(itemsFor("yki-mini-d-travel-culture").filter(i => i.skill === "speaking")).toHaveLength(4);     // a dialogue: one item per turn
  });

  it("exam recordings: every listening unit of the bank has its OGG in the build with the stored bytes, hash and length, made from the stored script; the voice is named synthetic", () => {
    expect(examBank.listening).toHaveLength(12);
    for (const l of examBank.listening as (typeof examBank.listening[number] & { bytes: number; sha256: string; script_sha256: string })[]) {
      // the recording was made from exactly this script: an edited script needs a new recording (scripts/render_exam_audio.py)
      expect(createHash("sha256").update(l.segments_fi.join("\n")).digest("hex"), `${l.id}: script changed after recording`).toBe(l.script_sha256);
      const bytes = readFileSync(new URL(l.path, ROOT));
      expect(bytes.subarray(0, 4).toString("latin1"), l.id).toBe("OggS");
      expect(bytes.length, l.id).toBe(l.bytes);
      expect(createHash("sha256").update(bytes).digest("hex"), l.id).toBe(l.sha256);
      expect(audioUrlFor(l.path), l.id).toBeTruthy();
      expect(audioSecondsFor(l.id), l.id).toBeGreaterThan(45);
      expect(l.synthetic_audio).toBe(true);
    }
    for (const i of LARGE.flatMap(id => itemsFor(id)).filter(x => x.skill === "listening")) expect(i.audioOrigin).toBe("synthetic");
  });

  it("exam coverage offered to the learner: all sets together reach 13 of 13 task families and 9 of 9 topics; only the large sets are complete; an example answer exists for open questions only", () => {
    const all = coverageOfAllSets();
    expect(all.families).toHaveLength(coverageTaxonomy.families.length);
    expect(all.topics).toHaveLength(coverageTaxonomy.topics.length);
    expect(examBlueprints.filter(b => coverageOf(b.id)!.complete).map(b => b.id)).toEqual(LARGE);
    expect(coverageOf("yki-mini-a-housing")!.families.present).toHaveLength(6);                              // the old sets are unchanged
    const items = itemsFor("yki-mini-c-health-environment");
    const open = items.filter(i => i.kind === "text" && (i.skill === "reading" || i.skill === "listening"));
    expect(open).toHaveLength(2);
    for (const i of open) expect(exampleAnswerFor(i.id), i.id).toBeTruthy();
    for (const i of items.filter(x => x.kind !== "text" || x.skill === "writing" || x.skill === "speaking")) expect(exampleAnswerFor(i.id), i.id).toBeNull();
  });
});
