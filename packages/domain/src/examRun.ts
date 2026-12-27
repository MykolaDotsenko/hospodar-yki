/**
 * «Як на іспиті» (EXAM-PILLAR-01/03/04, YKI-FID-02, TZ-EXAM-07/08/11; docs/14, research/yki/28 and 29): how an attempt runs
 * when it should feel like the test day and not like a list of exercises. Pure data and pure functions; the screen only
 * follows them.
 *
 * Where each rule comes from (research/yki/29, the four practice tests of the Finnish National Agency for Education, seen
 * on 25.12.2026 — practice tests, not the live test):
 *  - stated there about the real test: reading 60 minutes, listening 45, writing 60; answers are saved when the time ends;
 *    every listening task is heard twice, cannot be heard again, can be paused; in speaking there is no way back;
 *  - seen there: a text stands with all its questions; the candidate starts each recording, which holds both hearings and
 *    the pauses for answering — mostly first whole, then in parts with the answer time printed beside each part (10 seconds
 *    per choice, some 20 per open answer); writing shows a word counter and a least number of words (40, 40, 70); speaking
 *    is led by one recording from the first task to the last;
 *  - in listening and speaking a voice says what to do now (examVoice.ts);
 *  - reading and writing are usually done in a classroom, listening and speaking in a language studio (OPH) → the two pairs
 *    stand together, with a break before each part. The real order of the parts is not published: this one is ours.
 *
 * The seconds for reading the questions before a recording or a part are this simulator's own.
 */
import type { ExamItem, ExamSession, ExamSkill } from "./exam.ts";
import { NAME_SECONDS, PAGE_SECONDS, spokenSeconds, TALK_READ_SECONDS, TASK_READ_SECONDS } from "./examSpeaking.ts";
import { CUE_SECONDS, talkCues, type RunCue } from "./examVoice.ts";

export const RUN_ORDER = Object.freeze(["reading", "writing", "listening", "speaking"] as const);
/** The part that runs by itself once started: no way back, no early exit from a task. */
export const runsByItself = (skill: string): boolean => skill === "speaking";
/** Minutes of the three parts with a clock: what the official practice tests say of the real test (research/yki/29). */
export const RUN_MINUTES = Object.freeze({ reading: 60, writing: 60, listening: 45 } as const);
/** The least number of words the writing tasks of the official practice test ask for, by kind of task. */
export const RUN_LEAST_WORDS = Object.freeze({ message: 40, formal: 40, opinion: 70 } as const);

/** The same tasks in the order of the run; inside a part nothing moves. */
export const inRunOrder = (items: readonly ExamItem[]): ExamItem[] => RUN_ORDER.flatMap(k => items.filter(i => i.skill === k));

export interface RunPage { skill: ExamSkill; sourceId: string; /** Index of its first task in the attempt. */ first: number; items: ExamItem[]; /** Place among the pages of its part, from 1. */ n: number; of: number }
/** One page per text, recording or writing task; in speaking one page per task or turn. */
export function runPages(items: readonly ExamItem[]): RunPage[] {
  const pages: RunPage[] = [];
  items.forEach((item, i) => {
    const last = pages[pages.length - 1];
    if (last && item.skill !== "speaking" && last.skill === item.skill && last.sourceId === item.sourceId) last.items.push(item);
    else pages.push({ skill: item.skill, sourceId: item.sourceId, first: i, items: [item], n: 0, of: 0 });
  });
  for (const p of pages) { const own = pages.filter(x => x.skill === p.skill); p.n = own.indexOf(p) + 1; p.of = own.length; }
  return pages;
}
export const pageAt = (pages: readonly RunPage[], index: number): RunPage => [...pages].reverse().find(p => p.first <= index)!;

/** In a run a part begins only when the learner starts it; the start is kept with the attempt. */
export const partStarted = (session: Pick<ExamSession, "partClock">, skill: ExamSkill): boolean => Boolean(session.partClock?.[skill]);

/* ---------- listening: one press starts a recording, which then runs through both hearings ---------- */
const words = (s: string | undefined) => (s ?? "").trim().split(/\s+/).filter(Boolean).length;
const step5 = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.ceil(n / 5) * 5));
type Asked = Pick<ExamItem, "id" | "kind" | "prompt" | "options">;
const toRead = (items: readonly Asked[]) => items.reduce((n, i) => n + words(i.prompt) + (i.kind === "choice" ? (i.options ?? []).reduce((m, o) => m + words(o), 0) : 0), 0);
/** As printed beside the parts of the official practice test: ten seconds per choice, twenty per written answer. */
export const answerSeconds = (items: readonly Pick<ExamItem, "kind">[]): number => items.reduce((n, i) => n + (i.kind === "text" ? 20 : 10), 0);

/** A stretch of the recording heard on its own at the second hearing, with the questions answered after it. */
export interface HearingPart { from: number; /** null = to the end of the recording. */ to: number | null; items: string[] }
/**
 * The parts of the second hearing, or null when the recording cannot be cut honestly and is heard twice whole. Every
 * question needs its evidence in exactly one segment of the script and the questions must follow the recording. Two parts
 * for up to three questions, otherwise up to three; a cut is only made between two segments, one segment after the answer
 * where that does not run into the next answer, so the answer is not always the last thing heard.
 */
export function hearingParts(questions: readonly { id: string; evidence: string | null | undefined }[], segments: readonly { start: number; text: string }[]): HearingPart[] | null {
  if (questions.length < 2 || segments.length < 2) return null;
  const at: number[] = [];
  for (const q of questions) {
    const ev = q.evidence?.trim();
    if (!ev) return null;
    const found = segments.flatMap((s, i) => s.text.includes(ev) ? [i] : []);
    if (found.length !== 1 || (at.length && found[0]! < at[at.length - 1]!)) return null;
    at.push(found[0]!);
  }
  const gaps = at.flatMap((s, i) => i < at.length - 1 && s < at[i + 1]! ? [i] : []);   // after which question a cut may fall
  if (gaps.length === 0) return null;
  const most = questions.length >= 4 ? 2 : 1;
  let best: { size: number; cuts: number[] } | null = null;
  const consider = (cuts: number[]) => {
    const ends = [...cuts, questions.length - 1], size = Math.max(...ends.map((e, i) => e - (i ? ends[i - 1]! : -1)));
    if (!best || size < best.size || (size === best.size && cuts.length > best.cuts.length)) best = { size, cuts };
  };
  for (const a of gaps) { consider([a]); if (most === 2) for (const b of gaps) if (b > a) consider([a, b]); }
  const cuts = best!.cuts;
  let from = 0, first = 0;
  return [...cuts, questions.length - 1].map((last, i) => {
    const next = i < cuts.length ? at[last + 1]! : null;
    const endSegment = next === null ? null : at[last]! + 1 < next ? at[last]! + 1 : at[last]!;
    const to = endSegment === null ? null : segments[endSegment + 1]!.start;
    const part = { from, to, items: questions.slice(first, last + 1).map(q => q.id) };
    from = to ?? from; first = last + 1;
    return part;
  });
}

export interface HearingStep {
  kind: "read" | "play" | "answer"; /** Countdown steps. */ seconds?: number;
  /** Play steps: where in the recording, and which hearing. */ from?: number; to?: number | null; hearing?: 1 | 2;
  /** From 1; absent when the whole recording is meant. */ part?: number;
  /** What the voice says before the step; the step's own time starts after it. */ cue?: RunCue[];
}
/**
 * What one press on «Toista» sets going. In parts: read the questions, the whole recording, then for each part a moment
 * to read, the part, and the printed answer time. Twice whole: read, the recording, a short pause, the recording, the
 * answer time.
 */
export function hearingSteps(items: readonly Asked[], parts: readonly HearingPart[] | null): HearingStep[] {
  const read = step5(toRead(items) / 2, 15, 90);
  const toLook = (own: readonly Asked[]): RunCue => own.length === 1 ? "read-one" : "read-many", toAnswer = (own: readonly Asked[]): RunCue => own.length === 1 ? "answer-one" : "answer-many";
  if (!parts) return [{ kind: "read", seconds: read, cue: ["twice-whole", toLook(items)] }, { kind: "play", from: 0, to: null, hearing: 1, cue: ["listen"] }, { kind: "read", seconds: 10, cue: ["again"] },
    { kind: "play", from: 0, to: null, hearing: 2, cue: ["listen"] }, { kind: "answer", seconds: answerSeconds(items), cue: [toAnswer(items)] }];
  return [{ kind: "read", seconds: read, cue: ["whole-then-parts", toLook(items)] }, { kind: "play", from: 0, to: null, hearing: 1, cue: ["listen"] }, ...parts.flatMap((p, i): HearingStep[] => {
    const own = items.filter(x => p.items.includes(x.id));
    return [{ kind: "read", seconds: step5(toRead(own) / 2, 10, 15), part: i + 1, cue: [...(i === 0 ? ["in-parts" as const] : []), `part-${i + 1}` as RunCue, toLook(own)] },
      { kind: "play", from: p.from, to: p.to, hearing: 2, part: i + 1, cue: ["listen"] }, { kind: "answer", seconds: answerSeconds(own), part: i + 1, cue: [toAnswer(own)] }];
  })];
}
/** Where a recording goes on after a break in the attempt: a hearing that was started is used, as in the test room. */
export const hearingStepAt = (steps: readonly HearingStep[], playsUsed: number): number =>
  playsUsed <= 0 ? 0 : playsUsed === 1 ? steps.findIndex(s => s.kind === "play") + 1 : steps.length;
/** Seconds one recording takes from the press to the last answer pause. */
export const hearingSeconds = (steps: readonly HearingStep[], audioSeconds: number): number =>
  steps.reduce((n, s) => n + (s.cue?.length ?? 0) * CUE_SECONDS + (s.kind === "play" ? (s.to ?? audioSeconds) - (s.from ?? 0) : s.seconds ?? 0), 0);
export function listeningSeconds(items: readonly ExamItem[], audioSecondsOf: (sourceId: string) => number | null,
  partsOf: (sourceId: string, itemIds: readonly string[]) => HearingPart[] | null = () => null): number {
  return runPages(items.filter(i => i.skill === "listening"))
    .reduce((n, p) => n + hearingSeconds(hearingSteps(p.items, partsOf(p.sourceId, p.items.map(i => i.id))), audioSecondsOf(p.sourceId) ?? 0), 0);
}

/* ---------- speaking: runs by itself, but the learner opens each page at the signal ---------- */
/** A page of the speaking part is a task: a telling, one whole conversation, the five situations, the opinion. */
export const opensPage = (items: readonly Pick<ExamItem, "id" | "sourceId">[], item: Pick<ExamItem, "id" | "sourceId">): boolean =>
  items.find(i => i.sourceId === item.sourceId)?.id === item.id;
/** Seconds of the whole speaking part from the first name to the last, when no page is opened early. */
export function speakingSeconds(items: readonly ExamItem[]): number {
  const own = items.filter(i => i.skill === "speaking"), turned = CUE_SECONDS + PAGE_SECONDS, name = CUE_SECONDS + NAME_SECONDS;
  if (own.length === 0) return 0;
  const cues = (item: ExamItem) => {
    const waits = !item.line || opensPage(own, item), alone = !item.line && !item.said;
    return [...(waits ? talkCues(own, item, "read") : []), ...(alone ? talkCues(own, item, "prepare") : []), ...talkCues(own, item, "sound"), ...talkCues(own, item, "answer")].length * CUE_SECONDS;
  };
  return 2 * name + turned + own.reduce((n, i) => n + spokenSeconds(i) + cues(i)
    + (opensPage(own, i) ? turned + (i.line ? TALK_READ_SECONDS : 0) : 0) + (!i.line && !i.said ? TASK_READ_SECONDS : 0), 0);
}
