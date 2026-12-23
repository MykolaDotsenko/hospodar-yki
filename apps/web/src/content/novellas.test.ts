/** Easy-Finnish short stories read aloud by a person as listening lessons (CURATED-09, comprehensible-input, extensive-reading). */
import { describe, expect, it } from "vitest";
import { cueParagraphs, listeningReducer, listeningView, startListening, type ListeningEvent } from "@hospodar/domain";
import exam from "../../../../learning/exercises/b1/exam-patterns/mini-rehearsals-v1.json";
import manifest from "../../../../assets/audio/human/selkonovellit/manifest.json";
import { courseUnits } from "./course.ts";
import { creditFor, cuesFor, glossesFor, lineCaptions, listeningLessons, liveVoiceOf, mediaFor, novellaLessons } from "./listening.ts";
import { skillRetentionBank } from "./skillRetention.ts";

describe("stories read aloud: a real voice, easy Finnish, an open licence", () => {
  it("every saved story is a listening lesson with its own captions, writer, licence and source; a reader is named only where the publisher names one; none is exam or delayed-check material", () => {
    expect(novellaLessons).toHaveLength(20);
    expect(novellaLessons.map(l => l.path).sort()).toEqual(manifest.items.map(i => i.path).sort());
    const held = JSON.stringify([exam, skillRetentionBank.listening]);
    for (const l of novellaLessons) {
      const source = manifest.items.find(i => i.path === l.path)!, credit = creditFor(l)!, m = mediaFor(l);
      expect(listeningLessons).toContain(l);
      expect(m.audio && m.subtitles && m.transcript, l.id).toBeTruthy();
      expect(credit).toMatchObject({ licence: "CC BY-SA 4.0", source: "https://aoe.fi/#/materiaali/5200" });
      expect(credit.line_uk).toContain(source.text_author);
      expect(credit.line_uk, l.id).toContain(source.reader ? `Читає ${source.reader}` : "Хто читає, видавець не вказав");
      expect(liveVoiceOf(l)!.captions_note_uk).toMatch(/на слух .*ніхто не звіряв/);
      expect(held).not.toContain(l.id);
      expect(glossesFor(l)?.glosses.length, l.id).toBe(8);
    }
    expect(manifest.checked_by_ear).toBe(false);
  });

  it("captions: single lines in order inside the recording, short enough for a phone, and together they are the text", () => {
    for (const l of novellaLessons) {
      const cues = cuesFor(l);
      expect(lineCaptions(l)).toEqual(cues);                                              // never a dictogloss passage
      cues.forEach((c, i) => {
        expect(c.text.length, `${l.id} ${c.id}`).toBeLessThanOrEqual(90);
        expect(c.end).toBeLessThanOrEqual(l.duration_seconds + 0.01);
        if (i) expect(c.start, `${l.id} ${c.id}`).toBeGreaterThanOrEqual(cues[i - 1]!.end - 0.001);
      });
      expect(mediaFor(l).transcript).toBe(cueParagraphs(cues).map(p => p.text).join("\n\n"));
    }
  });

  it("a long story can be heard in parts: each question is about the part just heard, and a part ends where a paragraph ends", () => {
    for (const l of novellaLessons) {
      const ends = cueParagraphs(cuesFor(l)).map(p => p.end);
      expect(l.parts!.length, l.id).toBeGreaterThanOrEqual(4);
      expect(l.parts!.flatMap(p => p.questionIds)).toEqual(l.questions.map(q => q.id));
      for (const p of l.parts!) expect(p.endSeconds - p.startSeconds, `${l.id}: a part of ${Math.round(p.endSeconds - p.startSeconds)} s`).toBeLessThanOrEqual(190);
      for (const p of l.parts!.slice(0, -1)) expect(ends.some(e => Math.abs(e - p.endSeconds) < 1.5), `${l.id} ${p.endSeconds}`).toBe(true);
    }
  });

  it("the text stays closed until it is asked for: asking is recorded help and makes the answers ungraded; after the answers it is free", () => {
    const l = novellaLessons[0]!;
    const run = (events: ListeningEvent[]) => events.reduce((s, e) => listeningReducer(s, l, e), startListening(l));
    const heard: ListeningEvent[] = [{ type: "SKIP_PREDICTION" }, { type: "AUDIO_STARTED" }];
    expect(listeningView(run(heard), l)).toMatchObject({ showTranscript: false, independent: true, synthetic: false });
    expect(listeningView(run([...heard, { type: "REQUEST_SUPPORT", kind: "transcript" }]), l)).toMatchObject({ showTranscript: true, independent: false });
  });

  it("the key does not sit in one place and is not mostly the longest option", () => {
    const qs = novellaLessons.flatMap(l => l.questions);
    for (const i of [0, 1, 2]) expect(qs.filter(q => q.correct_index === i).length / qs.length).toBeGreaterThanOrEqual(0.2);
    const longest = qs.filter(q => q.options_fi.every((o, i) => i === q.correct_index || o.length < q.options_fi[q.correct_index]!.length));
    expect(longest.length / qs.length).toBeLessThanOrEqual(0.4);
  });

  it("the course by themes gives a story at its own level: fourteen units listen to one, each story once", () => {
    const stage: Record<string, string> = { "A2.2": "a22", B1: "b1", "B1+": "b1plus" };
    const used = courseUnits.flatMap(u => u.steps.flatMap(s => s.tasks.map(t => ({ u, l: novellaLessons.find(l => l.id === t.id) }))).filter(x => x.l));
    expect(used).toHaveLength(14);
    expect(new Set(used.map(x => x.l!.id)).size).toBe(14);
    for (const { u, l } of used) expect(u.stage, `${u.id}: ${l!.id}`).toBe(stage[l!.level_target]);
  });
});
