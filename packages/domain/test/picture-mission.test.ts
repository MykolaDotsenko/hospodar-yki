import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { addDiagnostic, blankState, nextPictureRecallDay, pictureEarlierTransfer, pictureEvidence, pictureRecall, pictureRecallEvidence,
  pictureRecallSkill, pictureRecallsDue, pictureReducer, pictureView, startPicture, validatePictureLesson,
  PictureError, type LearnerState, type PictureLesson } from "../src/index.ts";

const root = new URL("../../../", import.meta.url);
const lessons: PictureLesson[] = JSON.parse(readFileSync(new URL("learning/exercises/a1/image-led/lessons.json", root), "utf8")).items;
const pictures: { id: string }[] = JSON.parse(readFileSync(new URL("assets/images/pictures/available.json", root), "utf8")).assets;
const L = lessons[0]!;

describe("picture mission: photo + gloss only while learning, then production without them (IV-REQ-06)", () => {
  it("every real lesson are valid and each points at a verified local photo", () => {
    expect(lessons).toHaveLength(71);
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
  it("all eighteen lessons are valid with a Ukrainian line on how the recording relates to the photo; a half-described voice is refused", () => {
    expect(voiced).toHaveLength(18);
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

/** Finish a picture mission at local noon of `day`, as the screen does: both ungraded records. */
function finishPicture(state: LearnerState, l: PictureLesson, day: string, transfer = "Anteeksi, voitko sanoa sen uudelleen?"): LearnerState {
  let s = pictureReducer(startPicture(l), l, { type: "SUBMIT_FIRST", text: "Anteeksi, en ymmärrä." });
  s = pictureReducer(pictureReducer(s, l, { type: "CONTINUE" }), l, { type: "SUBMIT_TRANSFER", text: transfer });
  for (const e of pictureEvidence(s, l)) state = addDiagnostic(state, e, new Date(`${day}T12:00:00`));
  return state;
}
const byId = (id: string) => asPicture(voiced.find(v => v.lesson_id === id)!);

describe("later own recall of a live-voice mission (spaced retrieval, MEM-01): back on the day its Finnish later task names, without photo, recording or model", () => {
  it("picture recall: the day comes only from each lesson's own Finnish later task; «myöhemmin» or no day stays a suggestion; photo missions without a named day have none", () => {
    const days = Object.fromEntries(voiced.map(v => { const l = asPicture(v); return [l.lesson_id, finishPicture(blankState(), l, "2026-12-01")] as const; })
      .map(([id, st]) => [id, pictureRecall(byId(id), st, "2026-12-31")]));
    expect(Object.fromEntries(Object.entries(days).map(([id, r]) => [id, r.state === "due" ? r.opens : r.state]))).toEqual({
      "av-a13-checkout-price": "2026-12-02",
      "av-a13-library-directions": "2026-12-02",
      "av-a13-neighbour-smalltalk": "2026-12-02",
      "av-a21-cafe-food": "2026-12-02",
      "av-a13-market-numbers": "2026-12-02",          // «Keksi huomenna …»
      "av-a13-shop-repair": "2026-12-08",             // «Kerro viikon päästä …»
      "av-a21-bus-metro-transfer": "none",            // «Kerro myöhemmin …»: no day named, no guess
      "av-a21-library-clarify": "none",               // no day at all
      "av-a22-julkiset-1": "2026-12-02",
      "av-a21-julkiset-2": "2026-12-02",
      "av-a21-julkiset-3": "2026-12-02",
      "av-a21-julkiset-4": "2026-12-02",
      "av-a21-julkiset-5": "2026-12-02",
      "av-a22-julkiset-6": "2026-12-08",
      "av-a21-koirasuomea-1": "2026-12-02",
      "av-a22-koirasuomea-2": "2026-12-02",
      "av-b11-koirasuomea-3": "2026-12-08",
      "av-a22-train-new-plan": "2026-12-08",          // «Kirjoita … viikon kuluttua …»
    });
    const expectedPhotoDays: Record<string, string> = {
      "b2-picture-shared-outdoor-spaces": "2026-12-08", "a2-picture-library-machine": "2026-12-02",
      "a1-picture-checkout": "2026-12-02", "b1-picture-laundry-reservation": "2026-12-08",
      "b2-picture-heritage-reuse": "2026-12-08",
      // search round 22.12.2026: every new photo mission names its own day
      "a2-picture-water-pump": "2026-12-02", "a2-picture-closed-bench": "2026-12-02",
      "b1-picture-sauna-sign": "2026-12-08", "a2-picture-hospital-signpost": "2026-12-02",
      "a2-picture-parcel-locker": "2026-12-02", "b1-picture-yard-path": "2026-12-08",
      "b1-picture-street-works": "2026-12-08", "a1-picture-classroom": "2026-12-02",
      "a2-picture-mail-carrier": "2026-12-02", "a2-picture-health-centre-doors": "2026-12-02",
      "a2-picture-reading-hall": "2026-12-02", "a2-picture-park-flea-market": "2026-12-02",
      "b1-picture-neighbourhood-event": "2026-12-08", "a2-picture-construction-site": "2026-12-02",
      "a2-picture-library-reservations": "2026-12-02", "b1-picture-woodturning": "2026-12-08",
      "b1-picture-old-drying-rack": "2026-12-08", "a1-picture-market-food": "2026-12-02",
      "a2-picture-no-winter-care": "2026-12-02", "b1-picture-closed-underpass": "2026-12-08",
      "b1-picture-move-your-car": "2026-12-08",
      // search round 26.12.2026
      "b1-picture-thin-ice": "2026-12-08", "b1-picture-internet-bus": "2026-12-08",
      "b1-picture-private-parking": "2026-12-08", "b1-picture-snow-work": "2026-12-08",
      "b1-picture-dog-notice": "2026-12-08", "b1-picture-closed-ski-tracks": "2026-12-08",
      "a2-picture-vocational-school": "2026-12-02", "a2-picture-playground-sign": "2026-12-02",
      "a2-picture-train-pictograms": "2026-12-02", "a2-picture-cinema": "2026-12-02",
      "a2-picture-health-door-button": "2026-12-02", "b1-picture-delivery-robot": "2026-12-08",
      "a2-picture-station-platform": "2026-12-02", "a2-picture-tramline-works": "2026-12-02",
      "a2-picture-book-cart": "2026-12-02", "b1-picture-recycling-truck": "2026-12-08",
      "b2-picture-rule-to-the-letter": "2026-12-08", "a1-picture-flea-market-shop": "2026-12-02",
      "a2-picture-bus-signs": "2026-12-02", "a1-picture-magazine-room": "2026-12-02",
    };
    for (const l of lessons) expect(pictureRecall(l, finishPicture(blankState(), l, "2026-12-01"), "2026-12-31")).toEqual(
      expectedPhotoDays[l.lesson_id] ? { state: "due", opens: expectedPhotoDays[l.lesson_id], finished: "2026-12-01" } : { state: "none" });
  });

  it("picture recall: closed before the named day, open from it until answered once; the record names the days and that photo, recording and model were away", () => {
    const l = byId("av-a13-shop-repair");
    expect(pictureRecall(l, blankState(), "2026-12-20")).toEqual({ state: "none" });           // not finished: nothing to recall
    const s = finishPicture(blankState(), l, "2026-12-01");
    expect(pictureRecall(l, s, "2026-12-07")).toEqual({ state: "upcoming", opens: "2026-12-08", finished: "2026-12-01" });
    expect(pictureRecall(l, s, "2026-12-08")).toEqual({ state: "due", opens: "2026-12-08", finished: "2026-12-01" });
    expect(() => pictureRecallEvidence(l, s, "Voitko puhua hitaammin?", "2026-12-07")).toThrow(/upcoming/);
    expect(() => pictureRecallEvidence(l, s, "   ", "2026-12-09")).toThrow(PictureError);
    const ev = pictureRecallEvidence(l, s, "  Voitko puhua hitaammin, kiitos?  ", "2026-12-09");
    expect(ev).toEqual({ skill: "speaking", taskId: "av-a13-shop-repair-later", status: "ungraded",
      response: "[own recall 8 days after the mission, no photo, recording or model] Voitko puhua hitaammin, kiitos?" });
    const after = addDiagnostic(s, ev, new Date("2026-12-09T12:00:00"));
    expect(pictureRecall(l, after, "2026-12-10")).toEqual({ state: "answered" });              // once only
    expect(() => pictureRecallEvidence(l, after, "uudestaan", "2026-12-10")).toThrow(/answered/);
    expect(JSON.stringify(after.diagnostics)).not.toMatch(/"correct"|score|level/i);
  });

  it("picture recall: due recalls oldest first; the next day with how many open then; «Kirjoita» is writing, «Kerro»/«Keksi» speaking; the earlier text only without the app's tag", () => {
    const all = voiced.map(asPicture);
    const market = byId("av-a13-market-numbers"), shop = byId("av-a13-shop-repair"), train = byId("av-a22-train-new-plan");
    let s = finishPicture(blankState(), shop, "2026-12-01");
    s = finishPicture(s, train, "2026-12-01", "Juna on myöhässä, tulen kotiin kello kuusi.");
    s = finishPicture(s, market, "2026-12-06");
    expect(nextPictureRecallDay(all, s, "2026-12-06")).toEqual({ day: "2026-12-07", count: 1 });
    expect(pictureRecallsDue(all, s, "2026-12-07").map(x => x.lesson.lesson_id)).toEqual(["av-a13-market-numbers"]);
    expect(nextPictureRecallDay(all, s, "2026-12-07")).toEqual({ day: "2026-12-08", count: 2 });
    expect(pictureRecallsDue(all, s, "2026-12-08").map(x => [x.lesson.lesson_id, x.opens])).toEqual([
      ["av-a13-market-numbers", "2026-12-07"], ["av-a13-shop-repair", "2026-12-08"], ["av-a22-train-new-plan", "2026-12-08"]]);
    expect(nextPictureRecallDay(all, s, "2026-12-08")).toBeNull();
    expect([pictureRecallSkill(train), pictureRecallSkill(shop), pictureRecallSkill(market)]).toEqual(["writing", "speaking", "speaking"]);
    expect(pictureEarlierTransfer(train, s.diagnostics)).toBe("Juna on myöhässä, tulen kotiin kello kuusi.");
    expect(pictureEarlierTransfer(train, [])).toBeNull();
  });

  it("picture recall: a mission whose record left the bounded history is not scheduled (no reminder rather than a wrong day); an archived recall counts as answered", () => {
    const l = byId("av-a22-train-new-plan");
    const s = finishPicture(blankState(), l, "2026-12-01");
    expect(pictureRecall(l, { ...s, diagnostics: [], archivedDiagnosticIds: [l.lesson_id, `${l.lesson_id}-transfer`] }, "2026-12-20")).toEqual({ state: "none" });
    expect(pictureRecall(l, { ...s, archivedDiagnosticIds: [`${l.lesson_id}-later`] }, "2026-12-20")).toEqual({ state: "answered" });
  });
});
