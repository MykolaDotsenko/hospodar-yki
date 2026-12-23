/** Real speakers on video as listening lessons (CURATED-10, A11Y-03, UIO-02): the learner's own answers first, captions as help. */
import { describe, expect, it } from "vitest";
import { cueParagraphs, listeningReducer, listeningView, startListening, type ListeningEvent } from "@hospodar/domain";
import exam from "../../../../learning/exercises/b1/exam-patterns/mini-rehearsals-v1.json";
import available from "../../../../assets/video/open/available.json";
import { creditFor, cuesFor, glossesFor, listeningLessons, mediaFor, videoLessons } from "./listening.ts";
import { videos, videosWithoutCaptions } from "./media.ts";
import { skillRetentionBank } from "./skillRetention.ts";

describe("video lessons: real speakers under an open licence", () => {
  it("every saved open video is a listening lesson with captions of its own, a still picture, a named licence and no exam or delayed-check use", () => {
    expect(videoLessons.map(l => l.id)).toEqual(["video-jenni", "video-claes", "video-kinola"]);
    expect(videoLessons.map(l => l.path).sort()).toEqual(available.assets.map(a => a.path).sort());
    expect([videos.length, videosWithoutCaptions.length]).toEqual([3, 0]);
    const held = JSON.stringify([exam, skillRetentionBank.listening]);
    for (const l of videoLessons) {
      expect(listeningLessons).toContain(l);
      const m = mediaFor(l);
      expect(m.audio && m.subtitles && m.poster && m.transcript, l.id).toBeTruthy();
      expect(creditFor(l)).toMatchObject({ licence: expect.stringMatching(/^CC BY/), source: expect.stringMatching(/^https:\/\/commons\.wikimedia\.org\//) });
      expect(l.narrators_type).not.toMatch(/tts/);
      expect(l.captions_note_uk).toMatch(/на слух .*ніхто не звіряв/);                // honest about what was not checked
      expect(held).not.toContain(l.id);
      expect(glossesFor(l)?.glosses.length, l.id).toBe(8);
    }
  });

  it("captions: short lines in order, inside the video, readable, and together they are the transcript", () => {
    for (const l of videoLessons) {
      const cues = cuesFor(l);
      expect(cues.length, l.id).toBeGreaterThan(10);
      cues.forEach((c, i) => {
        expect(c.id, `${l.id}: ${c.text}`).toMatch(/^\d+\.\d+$/);
        expect(c.text.length, `${l.id} ${c.id}`).toBeLessThanOrEqual(90);              // two lines of a phone-size video
        expect(c.end).toBeLessThanOrEqual(l.duration_seconds + 0.01);
        if (i) expect(c.start, `${l.id} ${c.id}`).toBeGreaterThanOrEqual(cues[i - 1]!.end - 0.001);
      });
      expect(mediaFor(l).transcript).toBe(cueParagraphs(cues).map(p => p.text).join("\n\n"));
    }
  });

  it("parts: every video can be watched part by part; each question is answered inside the part just seen, and a part ends where a paragraph ends", () => {
    for (const l of videoLessons) {
      const ends = cueParagraphs(cuesFor(l)).map(p => p.end);
      expect(l.parts!.length, l.id).toBeGreaterThanOrEqual(2);
      expect(l.parts!.flatMap(p => p.questionIds)).toEqual(l.questions.map(q => q.id));
      for (const p of l.parts!.slice(0, -1)) expect(ends.some(e => Math.abs(e - p.endSeconds) < 1.5), `${l.id} ${p.endSeconds}`).toBe(true);
    }
  });

  it("captions stay off until they are asked for: asking is recorded help and makes the answers ungraded; after the answers they are free", () => {
    const l = videoLessons[0]!;
    const run = (events: ListeningEvent[]) => events.reduce((s, e) => listeningReducer(s, l, e), startListening(l));
    const heard: ListeningEvent[] = [{ type: "SKIP_PREDICTION" }, { type: "AUDIO_STARTED" }];
    expect(listeningView(run(heard), l)).toMatchObject({ showTranscript: false, independent: true });
    expect(listeningView(run([...heard, { type: "REQUEST_SUPPORT", kind: "transcript" }]), l)).toMatchObject({ showTranscript: true, independent: false });
    const answers = l.questions.map((q): ListeningEvent => ({ type: "ANSWER", questionId: q.id, optionIndex: q.correct_index }));
    const done = run([...heard, { type: "BEGIN_QUESTIONS" }, ...answers, { type: "OPEN_REVIEW" }]);
    expect(listeningView(done, l)).toMatchObject({ showTranscript: true, independent: true });
  });

  it("the key does not sit in one place and is not always the longest option", () => {
    const qs = videoLessons.flatMap(l => l.questions);
    for (const i of [0, 1, 2]) expect(qs.filter(q => q.correct_index === i).length).toBeGreaterThanOrEqual(3);
    const longest = qs.filter(q => q.options_fi.every((o, i) => i === q.correct_index || o.length < q.options_fi[q.correct_index]!.length));
    expect(longest.length / qs.length).toBeLessThanOrEqual(0.5);
  });
});
