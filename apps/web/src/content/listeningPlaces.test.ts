import { describe, expect, it } from "vitest";
import { answerPlaces, sentenceStartBefore } from "@hospodar/domain";
import starts from "../../../../assets/audio/tts/harri/sentence-starts.json";
import training from "../../../../learning/exercises/b1/audio-training/index.json";
import { alternatesFor, anchorsFor, cuesFor, listeningLessons, mediaFor, novellaLessons, talkLessons, trainingLessons } from "./listening.ts";

type Row = { audio_path: string; audio_sha256: string; transcript_chars: number; duration_seconds: number; starts: [number, number, string][] };
const table = (starts as unknown as { checked_by_ear: boolean; lessons: Record<string, Row> }).lessons;
const sources = (training as unknown as { lessons: { id: string; transcript_fi: string; audio_versions: { variant: string; path: string; sha256: string; duration_seconds: number }[] }[] }).lessons;
const placesOf = (l: (typeof listeningLessons)[number]) => answerPlaces(mediaFor(l).transcript ?? "", l.questions, l.duration_seconds, anchorsFor(l));

describe("where it is said (evidence-guided-listening): every LEARN recording with a transcript of its own words", () => {
  it("where it is said: every question of every synthetic theme recording and of every long lesson has its place in the transcript — one quote, said once, no two quotes of a lesson overlapping", () => {
    const withPlaces = listeningLessons.filter(l => l.narrators_type !== "human_single_narrator_public_domain_reading");
    expect(trainingLessons.length).toBeGreaterThanOrEqual(18 + 2);                          // nine dialogues, nine notices, the LEARN inference texts
    expect(withPlaces.length).toBe(trainingLessons.length + 4 + 3 + 13 + 6 + 3 + novellaLessons.length + talkLessons.length);   // + the four LEARN long lessons, the three and the thirteen and the six spare ones of the course, the three videos, the stories read aloud and the conversation
    for (const l of withPlaces) {
      const places = placesOf(l);
      expect(places.map(p => p.questionId), l.id).toEqual(l.questions.map(q => q.id));
      const sorted = [...places].sort((a, b) => a.start - b.start);
      for (let i = 1; i < sorted.length; i++) expect(sorted[i]!.start, `${l.id}: quotes overlap`).toBeGreaterThanOrEqual(sorted[i - 1]!.end);
      for (const q of l.questions) expect(q.evidence_fi, q.id).not.toMatch(/\n/);
    }
    // The LibriVox story has no such claim: its transcript is the printed book, not what the reader says second by second.
    const story = listeningLessons.filter(l => l.narrators_type === "human_single_narrator_public_domain_reading");
    expect(story.length).toBeGreaterThan(0);
    for (const l of story) expect(placesOf(l)).toEqual([]);
  });

  // The SHA-256 of each transcript and recording is compared by `scripts/measure_tts_sentence_starts.py --check` (CI).
  it("where it is said: the measured sentence starts belong to today's recordings and transcripts, follow the app's own sentence rule, rise, and nobody claims they were checked by ear", () => {
    expect((starts as unknown as { checked_by_ear: boolean }).checked_by_ear).toBe(false);
    expect(Object.keys(table).sort()).toEqual(sources.map(s => s.id).sort());
    for (const src of sources) {
      const row = table[src.id]!, text = src.transcript_fi;
      const normal = src.audio_versions.find(v => v.variant === "normal")!;
      expect(row.audio_path, src.id).toBe(normal.path);
      expect(row.audio_sha256, src.id).toBe(normal.sha256);
      expect(row.transcript_chars, src.id).toBe(text.length);
      // Each stored offset is where the app itself says a sentence starts — so a quote's sentence always has its own start.
      for (const [at] of row.starts) expect(sentenceStartBefore(text, at), `${src.id}@${at}`).toBe(at);
      for (let at = 0; at < text.length; at++) if (/\S/.test(text[at]!))
        expect(row.starts.some(s => s[0] === sentenceStartBefore(text, at)), `${src.id}: a sentence without a start`).toBe(true);
      expect(row.starts[0]!.slice(0, 2)).toEqual([0, 0]);
      row.starts.forEach((s, i) => { if (i) expect(s[1], src.id).toBeGreaterThan(row.starts[i - 1]![1]); });
      expect(row.starts.at(-1)![1]).toBeLessThan(row.duration_seconds);
    }
  });

  it("where it is said: the replay of a synthetic recording starts one second before the measured start of the quote's sentence — not at its share of the whole text", () => {
    for (const l of trainingLessons) {
      const text = mediaFor(l).transcript!, row = table[l.id]!;
      expect(anchorsFor(l), l.id).toEqual(row.starts.map(([at, seconds]) => ({ at, seconds })));
      for (const p of placesOf(l)) {
        const measured = row.starts.find(s => s[0] === sentenceStartBefore(text, p.start))![1];
        expect(p.seekSeconds, p.questionId).toBe(Math.max(0, Math.floor(measured) - 1));
      }
    }
  });

  it("where it is said: a slower or faster version is the same recording stretched evenly, so dividing by its tempo gives its own seconds", () => {
    const withOther = trainingLessons.filter(l => alternatesFor(l).length > 0);
    expect(withOther.length).toBeGreaterThanOrEqual(9 + 2);                                 // nine slower notices, the faster LEARN inference texts
    for (const l of withOther) for (const a of alternatesFor(l)) {
      const real = sources.find(x => x.id === l.id)!.audio_versions.find(v => v.variant === a.variant)!.duration_seconds;
      expect(Math.abs(l.duration_seconds / a.tempo - real), `${l.id} ${a.variant}`).toBeLessThan(0.15);
    }
  });

  it("where it is said: in a long lesson the replay starts inside the subtitle cue that holds the quote, never after the quote's own cue began to end", () => {
    const long = listeningLessons.filter(l => cuesFor(l).length > 0);
    expect(long.length).toBe(4 + 3 + 13 + 6 + 3 + novellaLessons.length + talkLessons.length);        // the videos, the stories and the conversation: their cues are single caption lines
    for (const l of long) {
      const text = mediaFor(l).transcript!, cues = cuesFor(l), anchors = anchorsFor(l);
      expect(anchors.map(a => a.seconds), l.id).toEqual(cues.map(c => c.start));
      for (const p of placesOf(l)) {
        const k = anchors.filter(a => a.at <= p.start).length - 1, cue = cues[k]!;
        expect(text.slice(anchors[k]!.at).startsWith(cue.text), p.questionId).toBe(true);
        expect(p.seekSeconds, p.questionId).toBeGreaterThanOrEqual(Math.max(0, Math.floor(cue.start) - 1));
        expect(p.seekSeconds, p.questionId).toBeLessThan(cue.end);
      }
    }
  });
});
