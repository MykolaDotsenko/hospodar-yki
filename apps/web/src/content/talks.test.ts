/** Passages of real conversations as listening lessons (CURATED-09, kirja-puhe, evidence-guided-listening). */
import { describe, expect, it } from "vitest";
import { cueParagraphs, listeningReducer, listeningView, startListening, type ListeningEvent } from "@hospodar/domain";
import exam from "../../../../learning/exercises/b1/exam-patterns/mini-rehearsals-v1.json";
import digital from "../../../../assets/audio/human/sotepeda-digitaidot/manifest.json";
import mattila from "../../../../assets/audio/human/miestamo-mattila/manifest.json";
import lecturers from "../../../../assets/audio/human/tamk-keskustelu/manifest.json";
import maths from "../../../../assets/audio/human/matikkakummit/manifest.json";
import business from "../../../../assets/audio/human/yrittajan-matematiikka/manifest.json";
import fears from "../../../../assets/audio/human/oppimisen-pelot/manifest.json";
import speech from "../../../../assets/audio/human/puheterapeutin-tyo/manifest.json";
import skills from "../../../../assets/audio/human/furman-taidot/manifest.json";
import hobby from "../../../../assets/audio/human/lammassaari-harrastus/manifest.json";
import children from "../../../../assets/audio/human/sinkkonen-lapset/manifest.json";
import travel from "../../../../assets/audio/human/pesonen-matkailu/manifest.json";
import selling from "../../../../assets/audio/human/peuhkuri-myynti/manifest.json";
import nature from "../../../../assets/audio/human/pajari-ymparisto/manifest.json";
import plain from "../../../../assets/audio/human/airaksinen-selkokieli/manifest.json";
import helping from "../../../../assets/audio/human/jatkotoimenpiteet/manifest.json";
import mosque from "../../../../assets/audio/human/moskeija-vierailu/manifest.json";
import church from "../../../../assets/audio/human/kirkko-vierailu/manifest.json";
import bakery from "../../../../assets/audio/human/leipomo-maatilalla/manifest.json";
import farmer from "../../../../assets/audio/human/muhonen-viljelija/manifest.json";
import berries from "../../../../assets/audio/human/hartikainen-mansikkatila/manifest.json";
import access from "../../../../assets/audio/human/saavutettava-opetus/manifest.json";
import student from "../../../../assets/audio/human/opiskelijan-nakokulma/manifest.json";
import teaching from "../../../../assets/audio/human/kieli-opetuksessa/manifest.json";
import studies from "../../../../assets/audio/human/opiskelu-ennen-ja-nyt/manifest.json";
import cleaning from "../../../../assets/audio/human/siivousfirma/manifest.json";
import trade from "../../../../assets/audio/human/suomea-ammattiin/manifest.json";
import synagogue from "../../../../assets/audio/human/synagoga-vierailu/manifest.json";
import calls from "../../../../assets/audio/human/puheluita-toista/manifest.json";
import service from "../../../../assets/audio/human/palvelutilanteita/manifest.json";
import working from "../../../../assets/audio/human/tyoelaman-puhetilanteet/manifest.json";
import owner from "../../../../assets/audio/human/yrittajan-tarina/manifest.json";
import greenTravel from "../../../../assets/audio/human/kestava-matkailu/manifest.json";
import visitors from "../../../../assets/audio/human/matkailuinnovaatiot/manifest.json";
import effects from "../../../../assets/audio/human/matkailun-vaikutukset/manifest.json";
import researcher from "../../../../assets/audio/human/tutkijan-tyo/manifest.json";
import reader from "../../../../assets/audio/human/oppimisvaikeus-aikuisena/manifest.json";
import { courseUnits } from "./course.ts";
import { creditFor, cuesFor, glossesFor, lineCaptions, listeningLessons, liveVoiceOf, mediaFor, sceneOf, talkLessons } from "./listening.ts";
import { skillRetentionBank } from "./skillRetention.ts";

const sources = [lecturers, digital, mattila, maths, business, fears, speech, skills, hobby, children, travel, selling, nature, plain, helping, mosque, church, bakery, farmer, berries, access,
  student, teaching, studies, cleaning, trade, synagogue,
  calls, service, working, owner, greenTravel, visitors, effects, researcher, reader];
const sourceOf = (path: string) => sources.find(m => m.items.some(i => i.path === path))!;
/** «tota asiaa» is the pronoun (tuota asiaa) and «niinku pappi» means "like a priest"; alone both are fillers. */
const FILLER = /(?<!\p{L})(niinkun?(?! pappi)|tota(?! (asiaa|tekstin|puolta|seinää)))(?!\p{L})/iu;
const said = (term: string, text: string) => new RegExp(`(?<!\\p{L})${term}(?!\\p{L})`, "iu").test(text);

describe("real conversations: real people, an ordinary speaking rate, an open licence", () => {
  it("every saved passage of the thirty-six recordings is a listening lesson with captions, the credit, licence and page of its own recording; the screen says that nobody checked the text by ear; none is exam or delayed-check material", () => {
    expect(sources.map(m => m.items.length)).toEqual([15, 6, 10, 6, 5, 3, 8, 6, 4, 2, 3, 9, 3, 4, 5, 5, 2, 5, 3, 6, 8, 11, 9, 9, 4, 1, 4, 2, 7, 7, 2, 7, 1, 1, 2, 1]);
    expect(talkLessons.map(l => l.path).sort()).toEqual(sources.flatMap(m => m.items.map(i => i.path)).sort());
    const held = JSON.stringify([exam, skillRetentionBank.listening]);                   // fast talk would make a later check harder than the earlier one
    for (const l of talkLessons) {
      const credit = creditFor(l)!, m = mediaFor(l), from = sourceOf(l.path);
      expect(listeningLessons).toContain(l);
      expect(m.audio && m.subtitles && m.transcript, l.id).toBeTruthy();
      expect(credit).toMatchObject({ licence: from.license, source: from.source_page, line_uk: from.credit_uk });
      if (from.speakers.startsWith("One narrator (not named)")) expect(credit.line_uk).toMatch(/Оповідача у відео не названо/);
      else expect(credit.line_uk).toContain(from.speakers.split(",")[0]!.replace(/ and .*/, ""));
      expect(liveVoiceOf(l)!.voice_uk).toBe((from.items as { path: string; voice_uk?: string }[]).find(x => x.path === l.path)?.voice_uk ?? from.voice_uk);
      expect(liveVoiceOf(l)!.captions_note_uk).toMatch(/на слух текст ніхто не звіряв/);
      expect(held).not.toContain(l.id);
      expect(glossesFor(l)!.glosses.length, l.id).toBeGreaterThanOrEqual(6);
    }
    expect(new Set(sources.map(m => `${m.license} ${m.source_page} ${m.credit_uk}`)).size).toBe(sources.length);
    expect(sources.every(m => m.checked_by_ear === false)).toBe(true);
    for (const m of sources) expect(m.about_uk, "a label on its own in the list: a nominative, not «про роботу»").not.toMatch(/^\p{L}+[ую] /u);
  });

  it("a passage is short enough to be heard again and again, and its captions are the words said without the fillers", () => {
    for (const l of talkLessons) {
      const cues = cuesFor(l);
      expect(l.duration_seconds, l.id).toBeLessThanOrEqual(75);
      expect(lineCaptions(l)).toEqual(cues);                                              // never a dictogloss passage
      for (const c of cues) expect(c.text.length, `${l.id} ${c.id}`).toBeLessThanOrEqual(90);
      expect(mediaFor(l).transcript).toBe(cueParagraphs(cues).map(p => p.text).join("\n\n"));
      expect(mediaFor(l).transcript).not.toMatch(FILLER);
    }
  });

  /** Speakers who talk almost as one writes: their passage has one or two spoken words; a prepared talk may have none (near_written). */
  const nearWritten = new Set(["talk-sama-juttu", "talk-lahipiiri-mukaan", "talk-yllattava-tyopaikka", "talk-mika-innostaa"]);
  it("kirja-puhe: each spoken form stands in the passage and has another written form; the questions and the own turn are standard Finnish", () => {
    for (const l of talkLessons) {
      const forms = liveVoiceOf(l)!.spoken_forms!, text = mediaFor(l).transcript!;
      expect(forms.length, l.id).toBeGreaterThanOrEqual(l.near_written ? 0 : nearWritten.has(l.id) ? 1 : 3);
      if (l.near_written) expect(forms.length, l.id).toBeLessThan(3);
      for (const f of forms) {
        expect(said(f.said_fi, text), `${l.id}: ${f.said_fi}`).toBe(true);
        expect(f.written_fi).not.toBe(f.said_fi);
      }
      const own = [l.title_fi, l.speak_fi, ...l.questions.flatMap(q => [q.prompt_fi, ...q.options_fi])].join(" ");
      for (const f of forms.filter(x => x.said_fi.length > 3)) expect(said(f.said_fi, own), `${l.id}: ${f.said_fi} in a question`).toBe(false);
    }
  });

  it("who speaks and about what is said before listening, in Ukrainian, for every passage whose recording the first lines do not explain; it quotes no key", () => {
    for (const l of talkLessons) {
      const scene = sceneOf(l);
      if (sourceOf(l.path) === lecturers) { expect(scene, l.id).toBeNull(); continue; }                        // three teachers of Finnish: the list says it
      expect(scene, l.id).toMatch(/\p{Script=Cyrillic}/u);
      expect(scene!.length, l.id).toBeLessThanOrEqual(140);
      for (const q of l.questions) expect(scene!.toLowerCase(), q.id).not.toContain(q.options_fi[q.correct_index]!.toLowerCase());
    }
    expect(sceneOf({ id: "b1long-05-taloyhtion-pihatalkoot" })).toBeNull();
  });

  it("a title shown before the answers does not answer: it shares no word stem with a key", () => {
    const stems = (s: string) => (s.toLowerCase().match(/\p{L}{4,}/gu) ?? []).map(w => w.slice(0, 5));
    for (const l of talkLessons) {
      const title = new Set(stems(l.title_fi));
      for (const q of l.questions) expect(stems(q.options_fi[q.correct_index]!).filter(w => title.has(w)), `${l.title_fi}: ${q.id}`).toEqual([]);
    }
  });

  it("the text stays closed until it is asked for: asking is recorded help and makes the answers ungraded", () => {
    const l = talkLessons[0]!;
    const run = (events: ListeningEvent[]) => events.reduce((s, e) => listeningReducer(s, l, e), startListening(l));
    const heard: ListeningEvent[] = [{ type: "SKIP_PREDICTION" }, { type: "AUDIO_STARTED" }];
    expect(listeningView(run(heard), l)).toMatchObject({ showTranscript: false, independent: true, synthetic: false });
    expect(listeningView(run([...heard, { type: "REQUEST_SUPPORT", kind: "transcript" }]), l)).toMatchObject({ showTranscript: true, independent: false });
  });

  it("the course by themes gives a passage at its own level: twenty units listen to one, each passage once", () => {
    const stage: Record<string, string> = { B1: "b1", "B1+": "b1plus", "B2.1": "b21" };
    const used = courseUnits.flatMap(u => u.steps.flatMap(s => s.tasks.map(t => ({ u, l: talkLessons.find(l => l.id === t.id) }))).filter(x => x.l));
    expect(used).toHaveLength(20);
    expect(new Set(used.map(x => x.l!.id)).size).toBe(20);
    for (const { u, l } of used) expect(u.stage, `${u.id}: ${l!.id}`).toBe(stage[l!.level_target]);
  });
});
