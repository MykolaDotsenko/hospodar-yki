import { describe, expect, it } from "vitest";
import { advanceBriefs, blankState, briefSentences, briefsOf, checkDetail, completeBriefs, createBriefs, plusLocalDays, sentenceOf, type BriefEvent, type BriefSet } from "@hospodar/domain";
import { HOW } from "../screens/BriefRun.tsx";
import { briefAll, briefAudio, briefSets, briefsNext, GENRE_UK } from "./briefs.ts";
import { courseUnits } from "./course.ts";
import { examBank, examBlueprints } from "./exam.ts";
import { places } from "./places.ts";
import { showsDraft } from "./release.ts";

const all = briefSets.flatMap(s => [...s.briefs, ...s.delayed_check.briefs]);
const run = (s: BriefSet) => [...s.briefs.flatMap((b): BriefEvent[] => [{ type: "ANSWER", gist: b.gist.correct_index, details: b.details.map(d => d.answer_fi) }, { type: "CONTINUE" }]),
  { type: "SUBMIT_REPLY", answer: "Hei, soitan takaisin." } as BriefEvent].reduce((x, e) => advanceBriefs(x, s, e), createBriefs(s, "discover"));

describe("«Коротко на слух» in the app (yki-constructive-alignment, evidence-guided-listening)", () => {
  it("one proofread set for each life theme, every genre in the first runs, and no text of an exam form", () => {
    expect(briefSets.length).toBe(briefAll.length);
    expect(briefSets.filter(s => s.id !== "br-examday").map(s => s.place).sort()).toEqual(places.map(p => p.id).sort());      // beside them: the day of the test
    const exam = JSON.stringify([examBlueprints, examBank]);
    for (const s of briefSets) expect(showsDraft(s.id), s.id).toBe(false);
    for (const b of all) expect(exam, b.id).not.toContain(b.text_fi);
    expect(new Set(briefSets.flatMap(s => s.briefs.map(b => b.genre)))).toEqual(new Set(Object.keys(GENRE_UK)));
  });

  it("every recording is short, and the sentence that answers a question can be heard again: its place lies inside the recording", () => {
    for (const b of all) {
      const { src, seconds, sentences } = briefAudio(b);
      expect(src, b.id).toBeTruthy();
      expect(seconds, b.id).toBeGreaterThan(10);
      expect(seconds, b.id).toBeLessThan(35);
      expect(sentences.length, b.id).toBe(briefSentences(b.text_fi).length);
      for (const e of [b.gist, ...b.details].map(x => x.evidence_fi)) {
        const [from, to] = sentences[sentenceOf(b, e)]!;
        expect(from >= 0 && to > from && to <= seconds + 0.1, `${b.id}: ${e}`).toBe(true);
      }
    }
  });

  it("nothing on the page tells the answer before the recording does: neither the situation, nor the other questions, nor the example under a field", () => {
    for (const b of all) {
      const page = [b.situation_uk, b.gist.prompt_fi, ...b.gist.options_fi, ...b.details.map(d => d.prompt_fi)].join(" | ");
      expect(page, `${b.id}: the page holds figures`).not.toMatch(/\d/);
      for (const d of b.details) {
        if (d.kind === "word") expect(page.toLowerCase(), `${b.id}: ${d.answer_fi}`).not.toContain(d.answer_fi.toLowerCase());
        const example = /наприклад (.+)$/.exec(HOW[d.kind].uk)?.[1] ?? "";
        for (const x of example.split(" або ")) if (x) expect(checkDetail(d, x), `${b.id}: the example ${x} is the key`).toBe(false);
      }
    }
  });

  it("numbers are spoken words in the text, so what the learner reads after the answer is what sounded", () => {
    for (const b of all) expect(b.text_fi, b.id).not.toMatch(/[\d€%&]/);
  });

  it("beside other listening stands one set: a check due today first, else the next new one, else nothing; the course holds the A2.2 sets in their themes", () => {
    const day = new Date("2026-12-07T09:00:00");
    let state = blankState();
    expect(briefsNext(state, "2026-12-07")).toEqual({ set: briefSets[0], due: false });
    state = completeBriefs(state, run(briefSets[0]!), briefSets[0]!, day);
    expect(briefsNext(state, "2026-12-08")).toEqual({ set: briefSets[1], due: false });
    expect(briefsNext(state, plusLocalDays(day, 7))).toEqual({ set: briefSets[0], due: true });
    for (const s of briefSets.slice(1)) state = completeBriefs(state, run(s), s, day);
    expect(briefsNext(state, "2026-12-08")).toBeNull();
    for (const s of briefSets.filter(x => x.level === "A2.2")) {
      const unit = courseUnits.find(u => u.steps.some(st => st.tasks.some(t => t.id === s.id)));
      expect([unit?.place, unit?.stage], s.id).toEqual([s.place, "a22"]);
    }
  });

  it("in its place of «Моє господарство» a set stands under listening and is never a step of the big task", () => {
    for (const s of briefSets) {
      const p = places.find(x => x.id === s.place)!, q = p.quests.find(x => x.itemId === s.id);
      expect([q?.view, q?.part], s.id).toEqual(["briefs", "listening"]);
      expect(JSON.stringify(p.scenario ?? null), s.id).not.toContain(`"${s.id}"`);
    }
    expect(briefsOf(briefSets[0]!, "check")).toHaveLength(2);
  });

  it("the announcements of the exam day (EXAM-05) are said to be invented, and teach nothing the official page forbids", () => {
    const day = briefSets.find(s => s.id === "br-examday")!, said = [...day.briefs, ...day.delayed_check.briefs];
    for (const b of said.filter(x => x.genre === "voicemail")) expect(b.situation_uk, b.id).toContain("вигадан");
    const text = said.map(b => b.text_fi).join(" ");
    expect(text).toContain("ajokortti ei kelpaa");                              // a licence is no document there
    expect(text).toContain("ette siis tauolla");                                // devices stay away in the breaks too
    expect(text).not.toMatch(/tietokone|ohjelma|pistettä|YKI/);                 // nothing about the digital test or its scoring that nobody has confirmed
  });
});
