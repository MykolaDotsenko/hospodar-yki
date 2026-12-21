import { describe, expect, it } from "vitest";
import { pictureReducer, pictureView, startPicture } from "@hospodar/domain";
import { pictureMissions } from "../content/pictureMissions.ts";
import { pictureFingerprint, picturePayload, validPictureDraft } from "./pictureDraft.ts";

const m = pictureMissions[0]!;
const first = "Tässä on tori, ihmisiä ja monta kauppaa.";
const transfer = "Anteeksi, paljonko omenat maksavat?";
const start = () => startPicture(m.lesson);
const supported = () => pictureReducer(start(), m.lesson, { type: "SUBMIT_FIRST", text: first });
const transferred = () => pictureReducer(supported(), m.lesson, { type: "CONTINUE" });

describe("Picture Mission reducer-replayed checkpoint, IV-REQ-06", () => {
  it("accepts fresh, partial first answer, frozen first answer and independent transfer input", () => {
    expect(validPictureDraft(picturePayload(start(), "", m), m)).toBe(true);
    expect(validPictureDraft(picturePayload(start(), "Ensimmäinen yritys.", m), m)).toBe(true);
    expect(validPictureDraft(picturePayload(supported(), "", m), m)).toBe(true);
    expect(validPictureDraft(picturePayload(transferred(), transfer, m), m)).toBe(true);
    expect(validPictureDraft(picturePayload(transferred(), "", m), m)).toBe(true);
    expect(validPictureDraft(picturePayload(pictureReducer(transferred(), m.lesson,
      { type: "SUBMIT_TRANSFER", text: transfer }), "", m), m)).toBe(false);
  });

  it("rejects fake hints, unsubmitted first, forged transfer, extraneous fields and stale content", () => {
    const raw = picturePayload(start(), "", m);
    const fake = [
      { ...raw, session: { ...start(), phase: "support" } },
      { ...raw, session: { ...start(), phase: "transfer" } },
      { ...raw, session: { ...start(), first } },
      { ...raw, session: { ...start(), transfer } },
      { ...raw, session: { ...start(), unknown: true } },
      { ...raw, contentFingerprint: "old-content" },
      { ...raw, input: "x".repeat(801) },
      { ...raw, extra: true },
      { ...picturePayload(supported(), "", m), input: "text in support" },
      { ...picturePayload(supported(), "", m), session: { ...supported(), first: " " + first } },
    ];
    for (const f of fake) expect(validPictureDraft(f, m)).toBe(false);
    expect(pictureFingerprint({ ...m, lesson: { ...m.lesson, initial_prompt_fi: "New editorial text" } })).not.toBe(pictureFingerprint(m));
    expect(pictureFingerprint({ ...m, picture: { ...m.picture, alt_uk: m.picture.alt_uk + " зміна" } })).not.toBe(pictureFingerprint(m));
  });

  it("keeps the picture and model hidden as appropriate, never marks open production graded", () => {
    expect(pictureView(start(), m.lesson).models_fi).toBeNull();
    expect(pictureView(start(), m.lesson).showGloss).toBe(false);
    expect(pictureView(supported(), m.lesson).models_fi).toEqual(m.lesson.scaffold_after_attempt_fi);
    expect(pictureView(transferred(), m.lesson).showPicture).toBe(false);
    expect(pictureView(transferred(), m.lesson).models_fi).toBeNull();
  });
});

describe("a voice mission's checkpoint (audio-visual lessons): the slower help stays on record; a photo mission's drafts are untouched", () => {
  const voice = pictureMissions.find(x => x.audio)!;
  const vStart = () => startPicture(voice.lesson);
  const slow = () => pictureReducer(vStart(), voice.lesson, { type: "SLOWER" });

  it("all eighteen audio-visual lessons are offered in a beta build, each with an admitted human recording and photo", () => {
    const voiced = pictureMissions.filter(x => x.audio);
    expect(voiced.map(x => x.lesson.lesson_id).sort()).toEqual(
      ["av-a13-checkout-price", "av-a13-library-directions", "av-a13-market-numbers", "av-a13-neighbour-smalltalk", "av-a13-shop-repair", "av-a21-bus-metro-transfer", "av-a21-cafe-food", "av-a21-julkiset-2", "av-a21-julkiset-3", "av-a21-julkiset-4", "av-a21-julkiset-5", "av-a21-koirasuomea-1", "av-a21-library-clarify", "av-a22-julkiset-1", "av-a22-julkiset-6", "av-a22-koirasuomea-2", "av-a22-train-new-plan", "av-b11-koirasuomea-3"]);
    for (const x of voiced) {
      expect(x.audio!.id).toBe(x.lesson.audio_id);
      expect(x.audio!.credit.credit, x.lesson.lesson_id).toBeTruthy();
      expect(x.picture.id).toBe(x.lesson.image_id);
      expect(x.lesson.audio_relation_uk, x.lesson.lesson_id).toMatch(/[а-яіїєґ]/i);        // said in Ukrainian, not the English note
    }
  });

  it("a slower voice survives a reload with the first answer and after it; forged or misplaced it is refused", () => {
    expect(validPictureDraft(picturePayload(slow(), "En ymmärrä.", voice), voice)).toBe(true);
    const slowSupport = pictureReducer(slow(), voice.lesson, { type: "SUBMIT_FIRST", text: "En ymmärrä." });
    expect(validPictureDraft(picturePayload(slowSupport, "", voice), voice)).toBe(true);
    expect(validPictureDraft(picturePayload(pictureReducer(slowSupport, voice.lesson, { type: "CONTINUE" }), "", voice), voice)).toBe(true);
    const raw = picturePayload(vStart(), "", voice);
    for (const f of [
      { ...raw, session: { ...vStart(), slower: false } },                                        // only `true` is a record
      { ...raw, session: { ...vStart(), slower: "yes" } },
      { ...picturePayload(start(), "", m), session: { ...start(), slower: true } },               // a photo mission has no voice to slow
    ]) expect(validPictureDraft(f, f.session.lessonId === m.lesson.lesson_id ? m : voice)).toBe(false);
  });

  it("a changed recording makes an old voice draft stale; a photo mission hashes exactly what it did before the voice missions", () => {
    expect(pictureFingerprint({ ...voice, audio: { ...voice.audio!, url: voice.audio!.url + "?v2" } })).not.toBe(pictureFingerprint(voice));
    expect(pictureFingerprint(m)).toBe(pictureFingerprint({ lesson: m.lesson, picture: m.picture }));
  });

  it("marked words of the photo survive a reload after the own answer; a word the photo lacks, a mark before the answer or a duplicate is refused", () => {
    const terms = m.words!.words.map(w => w.term_fi);
    const marked = pictureReducer(pictureReducer(supported(), m.lesson, { type: "MARK_WORD", term: terms[1]! }), m.lesson, { type: "MARK_WORD", term: terms[3]! });
    expect(validPictureDraft(picturePayload(marked, "", m), m)).toBe(true);
    const moved = pictureReducer(marked, m.lesson, { type: "CONTINUE" });
    expect(validPictureDraft(picturePayload(moved, transfer, m), m)).toBe(true);
    for (const session of [
      { ...supported(), review: ["eiole"] },                              // not a word of this photo
      { ...start(), review: [terms[0]!] },                                 // before the own answer
      { ...supported(), review: [terms[0]!, terms[0]!] },                  // twice
      { ...supported(), review: [] },                                      // an empty list is no list
    ]) expect(validPictureDraft(picturePayload(session, "", m), m), JSON.stringify(session.review)).toBe(false);
    expect(validPictureDraft(picturePayload(marked, "", m), { ...m, words: null })).toBe(false);   // the words are gone from this build
  });
});
