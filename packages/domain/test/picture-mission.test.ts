import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { addDiagnostic, blankState, pictureEvidence, pictureReducer, pictureView, startPicture, validatePictureLesson,
  PictureError, type PictureLesson } from "../src/index.ts";

const root = new URL("../../../", import.meta.url);
const lessons: PictureLesson[] = JSON.parse(readFileSync(new URL("learning/exercises/a1/image-led/lessons.json", root), "utf8")).items;
const pictures: { id: string }[] = JSON.parse(readFileSync(new URL("assets/images/pictures/available.json", root), "utf8")).assets;
const L = lessons[0]!;

describe("picture mission: photo + gloss only while learning, then production without them (IV-REQ-06)", () => {
  it("all 8 real lessons are valid and each points at a verified local photo", () => {
    expect(lessons).toHaveLength(8);
    for (const l of lessons) {
      expect(validatePictureLesson(l)).toBe(true);
      expect(pictures.some(p => p.id === l.image_id), l.image_id).toBe(true);
    }
    expect(validatePictureLesson({ ...L, response_status: "scored" })).toBe(false);
  });
  it("first attempt is unassisted: no models or Ukrainian gloss before it; empty refused", () => {
    const s = startPicture(L);
    expect(pictureView(s, L)).toMatchObject({ showPicture: true, models_fi: null, showGloss: false, first: null });
    expect(() => pictureReducer(s, L, { type: "SUBMIT_FIRST", text: " " })).toThrow(PictureError);
    expect(() => pictureReducer(s, L, { type: "CONTINUE" })).toThrow(PictureError);
  });
  it("support shows models + gloss; transfer hides photo, models and gloss; evidence is ungraded", () => {
    const sup = pictureReducer(startPicture(L), L, { type: "SUBMIT_FIRST", text: "Tässä on tori." });
    expect(pictureView(sup, L)).toMatchObject({ showPicture: true, models_fi: L.scaffold_after_attempt_fi, showGloss: true, first: "Tässä on tori." });
    const tr = pictureReducer(sup, L, { type: "CONTINUE" });
    expect(pictureView(tr, L)).toMatchObject({ showPicture: false, models_fi: null, showGloss: false, prompt_fi: L.transfer_prompt_fi });
    const done = pictureReducer(tr, L, { type: "SUBMIT_TRANSFER", text: "Paljonko omena maksaa?" });
    const ev = pictureEvidence(done, L);
    expect(ev.map(e => [e.taskId, e.status])).toEqual([[L.lesson_id, "ungraded"], [`${L.lesson_id}-transfer`, "ungraded"]]);
    let st = blankState();
    for (const e of ev) st = addDiagnostic(st, e);
    expect(st.diagnostics.some(d => "correct" in d)).toBe(false);
  });
});

/** The audio-visual lessons (learning/exercises/a1/audio-visual), in the picture-mission shape the web app gives them. */
const voiced: Record<string, unknown>[] = JSON.parse(readFileSync(new URL("learning/exercises/a1/audio-visual/lessons.json", root), "utf8")).items;
const asPicture = (v: Record<string, unknown>) => ({
  lesson_id: v.lesson_id, image_id: v.image_id, level: v.level, topic: "live-voice", skills: ["listening", "writing"],
  initial_prompt_fi: v.first_task_fi, scaffold_after_attempt_fi: v.model_after_attempt_fi, transfer_prompt_fi: v.transfer_task_fi,
  response_status: v.response_status, audio_id: v.audio_id, listen_fi: v.listen_fi, audio_relation_uk: v.audio_relation_uk,
  task_uk: v.first_task_uk, transfer_uk: v.transfer_task_uk, repair_fi: v.repair_task_fi, later_fi: v.delayed_prompt_fi,
  scaffold_illustration_id: v.scaffold_illustration_id, title_uk: v.title_uk,
}) as PictureLesson;
const V = asPicture(voiced.find(v => v.scaffold_illustration_id)!);

describe("live voice + photo (A1.3–A2.2 audio-visual lessons): the voice is input before the own answer, never in the new situation", () => {
  it("all five lessons are valid with a Ukrainian line on how the recording relates to the photo; a half-described voice is refused", () => {
    expect(voiced).toHaveLength(5);
    for (const v of voiced) expect(validatePictureLesson(asPicture(v)), String(v.lesson_id)).toBe(true);
    expect(validatePictureLesson({ ...V, listen_fi: undefined })).toBe(false);                 // a recording needs its listening question
    expect(validatePictureLesson({ ...V, audio_id: undefined, listen_fi: undefined })).toBe(false); // a relation note without a recording
    expect(validatePictureLesson({ ...V, repair_fi: "  " })).toBe(false);
    expect(validatePictureLesson({ ...L, later_fi: "Kokeile huomenna." })).toBe(true);         // a photo mission may carry the extras too
  });
  it("first answer: photo + voice + listening question + a Ukrainian instruction, no model, no self-check, no solution illustration", () => {
    const s = startPicture(V);
    expect(pictureView(s, V)).toMatchObject({ showPicture: true, audio_id: V.audio_id, listen_fi: V.listen_fi, task_uk: V.task_uk,
      models_fi: null, repair_fi: null, illustration_id: null, showGloss: false, later_fi: null, first: null });
  });
  it("models: the self-check question and the illustration that shows a solution appear only now; the voice may be replayed", () => {
    const sup = pictureReducer(startPicture(V), V, { type: "SUBMIT_FIRST", text: "Anteeksi, en ymmärrä." });
    expect(pictureView(sup, V)).toMatchObject({ audio_id: V.audio_id, models_fi: V.scaffold_after_attempt_fi, repair_fi: V.repair_fi,
      illustration_id: V.scaffold_illustration_id, task_uk: null, later_fi: null });
  });
  it("new situation: no photo, no voice, no listening question, no model; its own Ukrainian instruction; the idea for another day only when done", () => {
    const tr = pictureReducer(pictureReducer(startPicture(V), V, { type: "SUBMIT_FIRST", text: "En ymmärrä." }), V, { type: "CONTINUE" });
    expect(pictureView(tr, V)).toMatchObject({ showPicture: false, audio_id: null, listen_fi: null, models_fi: null, repair_fi: null,
      illustration_id: null, task_uk: V.transfer_uk, prompt_fi: V.transfer_prompt_fi, later_fi: null });
    const done = pictureReducer(tr, V, { type: "SUBMIT_TRANSFER", text: "Voitko sanoa pysäkin nimen uudelleen?" });
    expect(pictureView(done, V).later_fi).toBe(V.later_fi);
  });
  it("a slower voice before the first answer is help on record and named in the evidence; never on a photo mission or after the answer", () => {
    const slow = pictureReducer(startPicture(V), V, { type: "SLOWER" });
    expect(slow.slower).toBe(true);
    expect(pictureReducer(slow, V, { type: "SLOWER" })).toBe(slow);                           // idempotent
    expect(() => pictureReducer(startPicture(L), L, { type: "SLOWER" })).toThrow(PictureError);
    const sup = pictureReducer(slow, V, { type: "SUBMIT_FIRST", text: "En ymmärrä." });
    expect(() => pictureReducer(sup, V, { type: "SLOWER" })).toThrow(PictureError);          // after the answer slower is free, not an event
    const done = pictureReducer(pictureReducer(sup, V, { type: "CONTINUE" }), V, { type: "SUBMIT_TRANSFER", text: "Anteeksi?" });
    const [first, transfer] = pictureEvidence(done, V);
    expect(first!.response).toMatch(/^\[voice at a slower speed \(help\) \+ picture, first attempt before any model\] En ymmärrä\.$/);
    expect(transfer!.response).toMatch(/^\[new situation, no picture, recording or translation\]/);
    expect([first!.status, transfer!.status]).toEqual(["ungraded", "ungraded"]);
    const plain = pictureReducer(pictureReducer(pictureReducer(startPicture(V), V, { type: "SUBMIT_FIRST", text: "Hei." }), V, { type: "CONTINUE" }),
      V, { type: "SUBMIT_TRANSFER", text: "Hei hei." });
    expect(pictureEvidence(plain, V)[0]!.response).toMatch(/^\[voice \+ picture, first attempt before any model\]/);
    expect(pictureEvidence(pictureReducer(pictureReducer(pictureReducer(startPicture(L), L, { type: "SUBMIT_FIRST", text: "Tori." }), L,
      { type: "CONTINUE" }), L, { type: "SUBMIT_TRANSFER", text: "Omena?" }), L)[0]!.response).toBe("[picture, unassisted first attempt] Tori.");
  });
});
