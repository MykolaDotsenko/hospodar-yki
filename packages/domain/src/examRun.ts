/**
 * «Як на іспиті» (EXAM-PILLAR-01/03/04, YKI-FID-02, TZ-EXAM-07/08/11; docs/14, research/yki/28): how an attempt runs when it
 * should feel like the test day and not like a list of exercises. Pure data and pure functions; the screen only follows them.
 *
 * What public sources say, and what follows here:
 *  - reading and writing are usually done in a classroom, listening and speaking in a language studio (OPH) → the two pairs
 *    stand together, with a break before each part. The real order of the parts is not published: this one is ours;
 *  - a text or a recording stands with all its questions, the open answer is written in the box under the task (University
 *    of Jyväskylä) → one page per source, not one question per page;
 *  - every recording of this level is heard twice and there is always time to prepare; the time stands in the task → the part
 *    runs by itself: read the questions, hear, a pause, hear again, finish the answers, next recording;
 *  - in speaking every task has its preparation and answer time, the page is changed at the signal and there is no way
 *    back → the part runs by itself from the first task to the last;
 *  - the writing part of the test before 2027 took 55 minutes (OPH, «Yleiset kielitutkinnot 30 vuotta», p. 103).
 *
 * How many seconds each step takes in the 2027 test is not published. The numbers below are this simulator's own.
 */
import type { ExamItem, ExamSession, ExamSkill } from "./exam.ts";

export const RUN_ORDER = Object.freeze(["reading", "writing", "listening", "speaking"] as const);
/** The parts that run by themselves once started: no way back, no early exit from a task. */
export const runsByItself = (skill: string): boolean => skill === "listening" || skill === "speaking";
/** Minutes of the two parts with a clock of their own. Writing: as on paper; reading: this simulator's own figure. */
export const RUN_MINUTES = Object.freeze({ reading: 60, writing: 55 } as const);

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

/* ---------- listening: the part that plays by itself ---------- */
export interface ListeningPace { /** To read the questions before the recording. */ read: number; /** Between the two plays. */ between: number; /** To finish the answers. */ answer: number }
const words = (s: string | undefined) => (s ?? "").trim().split(/\s+/).filter(Boolean).length;
const step5 = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.ceil(n / 5) * 5));
/** Two words a second to read the questions and their options; five seconds per choice and twenty-five per written answer to finish. */
export function listeningPace(items: readonly Pick<ExamItem, "kind" | "prompt" | "options">[]): ListeningPace {
  const toRead = items.reduce((n, i) => n + words(i.prompt) + (i.kind === "choice" ? (i.options ?? []).reduce((m, o) => m + words(o), 0) : 0), 0);
  const open = items.filter(i => i.kind === "text").length;
  return { read: step5(toRead / 2, 15, 90), between: 10, answer: step5(10 + (items.length - open) * 5 + open * 25, 15, 120) };
}
export type ListeningStep = "read" | "play" | "between" | "answer";
/** Where a recording goes on after a break in the attempt: a play that was started is used, as in the test room. */
export const listeningStepAt = (playsUsed: number): ListeningStep => playsUsed === 0 ? "read" : playsUsed === 1 ? "between" : "answer";
export function listeningSeconds(items: readonly ExamItem[], audioSecondsOf: (sourceId: string) => number | null): number {
  return runPages(items.filter(i => i.skill === "listening")).reduce((n, p) => {
    const pace = listeningPace(p.items);
    return n + pace.read + pace.between + pace.answer + 2 * (audioSecondsOf(p.sourceId) ?? 0);
  }, 0);
}
