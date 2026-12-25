import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as d from "../src/index.ts";

const texts: d.LibraryText[] = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/reading-library/graded-reading-v1.json", import.meta.url), "utf8")).items;
const DAY0 = new Date("2026-12-01T10:00:00");
const plus = (days: number) => new Date(DAY0.getTime() + days * 86_400_000);
const at = (level: d.LibraryLevel) => texts.filter(t => t.level === level);

/** Save one finished library reading the way the reading run does: main + why (scored or supported), gist and transfer ungraded. */
function read(state: d.LearnerState, t: d.LibraryText, how: "both" | "one" | "none" | "gloss", when = DAY0): d.LearnerState {
  const [, main, why] = t.questions;
  const pick = (q: d.ReadingQuestion, right: boolean) => String(right ? q.correct_index : (q.correct_index! + 1) % 3);
  const run = (q: d.ReadingQuestion, right: boolean) => how === "gloss"
    ? { skill: "reading" as const, taskId: q.id, status: "ungraded" as const, response: `supported:gloss; ${pick(q, right)}` }
    : { skill: "reading" as const, taskId: q.id, status: "scored" as const, correct: right, response: pick(q, right) };
  let s = d.addDiagnostic(state, { skill: "reading", taskId: `${t.id}-gist`, status: "ungraded", response: "[open; self-judged same] Se kertoo asiasta." }, when);
  s = d.addDiagnostic(s, run(main!, how === "both" || how === "one" || how === "gloss"), when);
  s = d.addDiagnostic(s, run(why!, how === "both" || how === "gloss"), when);
  return d.addDiagnostic(s, { skill: "writing", taskId: `${t.id}-transfer`, status: "ungraded", response: "[new task, no text shown] Kirjoitan viestin." }, when);
}

describe("graded reading library (extensive-reading, comprehensible-input)", () => {
  it("reading library: at least ten original texts on each of five levels (A2.1 to B2.1), each a valid reading item with own gist, main idea and one why question whose single key the exact text span supports; every level has every kind of text", () => {
    expect(texts.length).toBeGreaterThanOrEqual(50);
    expect(new Set(texts.map(t => t.id)).size).toBe(texts.length);
    for (const t of texts) {
      expect(d.validateLibraryText(t), t.id).toBe(true);
      expect(t.is_official_exam).toBe(false);
      for (const q of t.questions.slice(1)) {
        expect(new Set(q.options_fi).size).toBe(3);                             // three different options, one key
        expect(t.text_fi.split(q.evidence_fi)).toHaveLength(2);                  // the key's place occurs exactly once
      }
    }
    for (const level of d.LIBRARY_LEVELS) {
      expect(at(level).length).toBeGreaterThanOrEqual(10);
      for (const kind of d.LIBRARY_TEXT_TYPES) expect(at(level).some(t => t.text_type === kind), `${level} ${kind}`).toBe(true);
    }
    // No test-wise cue: the key is never clearly the longest option, and it is the longest at all in at most half the
    // questions (a learner who always picks the longest option must not do better than one who reads).
    const choices = texts.flatMap(t => t.questions.slice(1));
    for (const q of choices) {
      const key = q.options_fi![q.correct_index!]!.length;
      const longestOther = Math.max(...q.options_fi!.filter((_, i) => i !== q.correct_index).map(o => o.length));
      expect(key / longestOther, q.id).toBeLessThanOrEqual(1.15);
    }
    const keyLongest = choices.filter(q => q.options_fi![q.correct_index!]!.length > Math.max(...q.options_fi!.filter((_, i) => i !== q.correct_index).map(o => o.length)));
    expect(keyLongest.length).toBeLessThanOrEqual(choices.length / 2);
    // A step up in length from level to level (the authors' grading; not calibrated on learners).
    const mean = (l: d.LibraryLevel) => at(l).reduce((n, t) => n + t.word_count, 0) / at(l).length;
    expect(mean("A2.1")).toBeLessThan(mean("A2.2"));
    expect(mean("A2.2")).toBeLessThan(mean("B1.1"));
    expect(mean("B1.1")).toBeLessThan(mean("B1.2"));
    expect(mean("B1.2")).toBeLessThan(mean("B2.1"));
    // B2.1 texts keep the paragraphs of their genre (a news item, a letter with greeting and signature); a key's place
    // in the text never runs across a paragraph break.
    for (const t of at("B2.1")) {
      expect(t.text_fi.split("\n\n").length, t.id).toBeGreaterThanOrEqual(3);
      for (const q of t.questions) expect(q.evidence_fi.includes("\n"), q.id).toBe(false);
    }
    // A broken item is refused: a fourth question, a wrong word count, a gist that is not the learner's own sentence.
    const t = texts[0]!;
    expect(d.validateLibraryText({ ...t, word_count: t.word_count + 1 })).toBe(false);
    expect(d.validateLibraryText({ ...t, questions: [...t.questions, t.questions[1]!] })).toBe(false);
    expect(d.validateLibraryText({ ...t, questions: [t.questions[1]!, t.questions[0]!, t.questions[2]!] })).toBe(false);
  });

  it("reading library: the level climbs only after three texts read with both answers right at the first try, a text read with a word gloss does not count, two hard texts suggest the level below, and the learner's own start level is kept", () => {
    let s = d.blankState();
    expect(d.suggestLevel(texts, s)).toEqual({ code: "start", level: "A2.2" });
    const [a1, a2, a3, a4] = at("A2.2");
    s = read(s, a1!, "both"); s = read(s, a2!, "gloss"); s = read(s, a3!, "both");
    expect(d.libraryOutcome(a2!, s)).toBe("supported");
    expect(d.suggestLevel(texts, s)).toEqual({ code: "stay", level: "A2.2", clean: 1 });
    s = read(s, a4!, "both");
    expect(d.suggestLevel(texts, s)).toEqual({ code: "stay", level: "A2.2", clean: 2 });
    s = read(s, at("A2.2")[4]!, "both");
    expect(d.suggestLevel(texts, s)).toEqual({ code: "up", level: "B1.1", from: "A2.2" });
    const [b1, b2] = at("B1.1");
    s = read(s, b1!, "none");
    expect(d.suggestLevel(texts, s)).toEqual({ code: "stay", level: "B1.1", clean: 0 });
    s = read(s, b2!, "none");
    expect(d.suggestLevel(texts, s)).toEqual({ code: "down", level: "A2.2", from: "B1.1" });
    // Two A2.2 texts that were too hard: the shortest texts are the level below, and nothing goes below those.
    let easy = read(read(d.blankState(), at("A2.2")[0]!, "none"), at("A2.2")[1]!, "none");
    expect(d.suggestLevel(texts, easy)).toEqual({ code: "down", level: "A2.1", from: "A2.2" });
    easy = read(read(easy, at("A2.1")[0]!, "none"), at("A2.1")[1]!, "none");
    expect(d.suggestLevel(texts, easy)).toMatchObject({ code: "stay", level: "A2.1" });
    // A learner who chose B1.1 first is not sent back to A2.2 by an empty A2.2.
    let own = read(d.blankState(), at("B1.1")[0]!, "one");
    expect(d.suggestLevel(texts, own)).toEqual({ code: "stay", level: "B1.1", clean: 0 });
    // Every text of a level read: the next level, whatever the answers.
    for (const t of at("B1.1").slice(1)) own = read(own, t, "one");
    expect(d.suggestLevel(texts, own)).toEqual({ code: "finished", level: "B1.2", from: "B1.1" });
  });

  it("reading library: today's choice offers three unread texts of different kinds, and a week after a kind was read a new text of that same kind comes first", () => {
    let s = d.blankState();
    const first = d.todaysChoice(texts, s, "A2.2", d.localDate(DAY0));
    expect(first).toHaveLength(d.CHOICE_SIZE);
    expect(new Set(first.map(c => c.text.text_type)).size).toBe(3);
    expect(new Set(first.map(c => c.text.theme_uk)).size).toBe(3);
    expect(first.every(c => c.text.level === "A2.2" && c.why === "new_kind")).toBe(true);
    const notice = at("A2.2").find(t => t.text_type === "ilmoitus")!;
    s = read(s, notice, "both", DAY0);
    const sixDays = d.todaysChoice(texts, s, "A2.2", d.localDate(plus(6)));
    expect(sixDays.some(c => c.text.id === notice.id)).toBe(false);              // a read text is never offered again here
    expect(sixDays.some(c => c.why === "same_kind")).toBe(false);
    expect(d.sameKindDue(texts, s, d.localDate(plus(6)))).toEqual([]);
    const week = d.todaysChoice(texts, s, "A2.2", d.localDate(plus(7)));
    expect(d.sameKindDue(texts, s, d.localDate(plus(7)))).toEqual(["ilmoitus"]);
    expect(week[0]!.why).toBe("same_kind");
    expect(week[0]!.text.text_type).toBe("ilmoitus");
    expect(week[0]!.text.id).not.toBe(notice.id);
    // Reading that new notice closes the weekly return until another week has passed.
    s = read(s, week[0]!.text, "both", plus(7));
    expect(d.sameKindDue(texts, s, d.localDate(plus(8)))).toEqual([]);
    // The volume count is texts and Finnish words read, nothing else.
    expect(d.libraryVolume(texts, s)).toEqual({ texts: 2, words: notice.word_count + week[0]!.text.word_count });
  });
});
