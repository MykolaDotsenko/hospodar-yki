import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as d from "../src/index.ts";

const root = new URL("../../../", import.meta.url);
const items: d.PhotoSituation[] = JSON.parse(readFileSync(new URL("learning/exercises/a1/image-led/photo-situations-v1.json", root), "utf8")).items;
const pictures: { id: string }[] = JSON.parse(readFileSync(new URL("assets/images/pictures/available.json", root), "utf8")).assets;
const S = items[0]!;
const TEXT = "Hei! Haluaisin kysyä yhden asian tästä paikasta.";
const run = (item: d.PhotoSituation, choice = item.notice.correct_index) => {
  let s = d.startSituation(item);
  s = d.advanceSituation(s, item, { type: "CHOOSE", index: choice });
  s = d.advanceSituation(s, item, { type: "CONTINUE" });
  s = d.advanceSituation(s, item, { type: "SUBMIT_TASK", text: TEXT });
  s = d.advanceSituation(s, item, { type: "CHECK", covered: [2, 0, 0, 9] });
  s = d.advanceSituation(s, item, { type: "CONTINUE" });
  return d.advanceSituation(s, item, { type: "SUBMIT_REPLY", text: "Kiitos, tulen huomenna." });
};

describe("photo as a YKI situation (information-gap-decisions, task-based, yki-constructive-alignment)", () => {
  it("every situation is valid, belongs to an admitted photo, one per photo, and is never an exam item", () => {
    expect(items.length).toBeGreaterThanOrEqual(7);
    const ids = new Set(pictures.map(p => p.id));
    for (const i of items) {
      expect(d.validatePhotoSituation(i), i.id).toBe(true);
      expect(ids.has(i.image_id), i.id).toBe(true);
      expect(i.is_official_exam).toBe(false);
    }
    expect(new Set(items.map(i => i.image_id)).size).toBe(items.length);
  });
  it("the task text never gives away the fact the photo holds: the key is not in the question or the task", () => {
    for (const i of items) {
      const key = i.notice.options_fi[i.notice.correct_index]!;
      expect(i.notice.question_fi, i.id).not.toContain(key);
      expect(i.task.prompt_fi, i.id).not.toContain(key);
    }
  });
  it("every photo question can be answered from the photo's text alone (screen readers): no blind guess is frozen", () => {
    for (const i of items) expect(d.photoTextAnswers(i), i.id).toBe(true);
    const tram = items.find(i => i.id === "ps-tampere-kaupin-kampus-pysakki")!;
    expect(d.validatePhotoSituation({ ...tram, photo_text_fi: "Pysäkillä on kaksi kylttiä." })).toBe(false);
    const neg = items.find(i => /\bEI\b/.test(i.notice.question_fi))!;
    const key = neg.notice.options_fi[neg.notice.correct_index]!;
    expect(d.photoTextAnswers({ ...neg, photo_text_fi: `${neg.photo_text_fi} Seinässä lukee myös «${key}».` })).toBe(false);
    expect(d.validatePhotoSituation({ ...tram, photo_text_fi: "Тут кирилиця." })).toBe(false);
  });
  it("refuses two equal options, a key out of range, Cyrillic in Finnish, a missing point, a short model, an exam flag", () => {
    const n = S.notice;
    expect(d.validatePhotoSituation({ ...S, notice: { ...n, options_fi: [n.options_fi[0]!, n.options_fi[0]!, n.options_fi[2]!] } })).toBe(false);
    expect(d.validatePhotoSituation({ ...S, notice: { ...n, correct_index: 3 } })).toBe(false);
    expect(d.validatePhotoSituation({ ...S, notice: { ...n, question_fi: "Де це?" } })).toBe(false);
    expect(d.validatePhotoSituation({ ...S, task: { ...S.task, points_uk: S.task.points_uk.slice(0, 2) } })).toBe(false);
    expect(d.validatePhotoSituation({ ...S, task: { ...S.task, model_fi: "Hei." } })).toBe(false);
    expect(d.validatePhotoSituation({ ...S, is_official_exam: true })).toBe(false);
    expect(d.validatePhotoSituation({ ...S, id: "ps-other" })).toBe(false);
  });
  it("the first answer to the photo is frozen; the evidence appears only after it; the model only after own text and check", () => {
    let s = d.startSituation(S);
    let v = d.situationView(s, S);
    expect(v.showPhoto).toBe(true);
    expect(v.evidence).toBeNull();
    expect(v.model).toBeNull();
    expect(v.task).toBeNull();
    s = d.advanceSituation(s, S, { type: "CHOOSE", index: (S.notice.correct_index + 1) % 3 });
    expect(() => d.advanceSituation(s, S, { type: "CHOOSE", index: S.notice.correct_index })).toThrow(d.SituationError);
    v = d.situationView(s, S);
    expect(v.evidence).toEqual({ fi: S.notice.evidence_fi, uk: S.notice.evidence_uk, correct: false });
    s = d.advanceSituation(s, S, { type: "CONTINUE" });
    v = d.situationView(s, S);
    expect(v.task).toBe(S.task.prompt_fi);
    expect(v.model).toBeNull();
    expect(v.showPhoto).toBe(true);
    expect(() => d.advanceSituation(s, S, { type: "SUBMIT_TASK", text: "Hei" })).toThrow(/At least/);
    s = d.advanceSituation(s, S, { type: "SUBMIT_TASK", text: `  ${TEXT}  ` });
    expect(s.text).toBe(TEXT);
    expect(d.situationView(s, S).model).toBeNull();
    s = d.advanceSituation(s, S, { type: "CHECK", covered: [1, 1, 7, -1] });
    expect(s.covered).toEqual([1]);
    v = d.situationView(s, S);
    expect(v.model).toBe(S.task.model_fi);
    expect(v.points).toEqual(S.task.points_uk);
  });
  it("the changed situation is answered without the photo or the model", () => {
    let s = run(S);
    expect(s.phase).toBe("done");
    s = { ...s, phase: "consequence" };
    const v = d.situationView(s, S);
    expect(v.showPhoto).toBe(false);
    expect(v.model).toBeNull();
    expect(v.change).toEqual(S.consequence);
  });
  it("evidence: the photo answer scored once, the message and the reply ungraded, with the self-check as a note", () => {
    const s = run(S, (S.notice.correct_index + 2) % 3);
    const ev = d.situationEvidence(s, S);
    expect(ev).toHaveLength(3);
    expect(ev[0]).toMatchObject({ skill: "reading", taskId: `${S.id}-notice`, status: "scored", correct: false });
    expect(ev[1]).toMatchObject({ skill: "writing", taskId: `${S.id}-task`, status: "ungraded" });
    expect(ev[1]!.response).toContain("2/3");
    expect(ev[1]!.response).toContain(TEXT);
    expect(ev[2]).toMatchObject({ skill: "writing", taskId: `${S.id}-transfer`, status: "ungraded" });
    for (const e of ev.slice(1)) expect(e).not.toHaveProperty("correct");
    const state = d.addDiagnostic(d.blankState(), { ...ev[0]!, response: ev[0]!.response! }, new Date("2026-12-01T10:05:00"));
    const again = d.situationEvidenceToSave(state, s, S);
    expect(again[0]!.status).toBe("ungraded");
    expect(() => d.situationEvidence(d.startSituation(S), S)).toThrow(d.SituationError);
    const saved = d.completeSituation(d.blankState(), s, S, new Date("2026-12-01T10:05:00"));
    expect(saved.diagnostics.map(x => [x.taskId, x.status])).toEqual([[`${S.id}-notice`, "scored"], [`${S.id}-task`, "ungraded"], [`${S.id}-transfer`, "ungraded"]]);
    const twice = d.completeSituation(saved, run(S), S, new Date("2026-12-02T10:05:00"));
    expect(twice.diagnostics.filter(x => x.status === "scored")).toHaveLength(1);
  });
  it("a kept draft replays to the same step; a draft older than a finished run, or a malformed one, is refused", () => {
    const events: d.SituationEvent[] = [{ type: "CHOOSE", index: 1 }, { type: "CONTINUE" }];
    const at = new Date("2026-12-01T10:00:00");
    const draft = d.situationDraft(S, events, "Hei", at)!;
    expect(draft).not.toBeNull();
    const state = d.blankState();
    const back = d.restoreSituationDraft(JSON.parse(JSON.stringify(draft)), S, state)!;
    expect(back.session.phase).toBe("task");
    expect(back.session.choice).toBe(1);
    expect(back.draft.value).toBe("Hei");
    expect(d.restoreSituationDraft({ ...draft, events: [{ type: "SUBMIT_REPLY", text: "x" }] }, S, state)).toBeNull();
    expect(d.restoreSituationDraft({ ...draft, events: [{ type: "CHOOSE", index: 5 }] }, S, state)).toBeNull();
    expect(d.restoreSituationDraft({ ...draft, id: "ps-other" }, S, state)).toBeNull();
    expect(d.situationDraft(S, [], "  ", at)).toBeNull();
    const finished = d.addDiagnostic(state, { skill: "writing", taskId: `${S.id}-transfer`, status: "ungraded", response: "x" }, new Date("2026-12-01T10:10:00"));
    expect(d.restoreSituationDraft(draft, S, finished)).toBeNull();
    expect(d.situationDone(S, d.knownTaskIds(finished))).toBe(true);
  });
});
