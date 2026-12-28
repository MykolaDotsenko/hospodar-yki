/**
 * What a finished rehearsal tells the learner (EXAM-09, EXAM-PILLAR-06, TZ-EXAM-16, TZ-EXAM-19, AC-20): points per part,
 * where the points were lost, and at most three things to do next. Pure and deterministic; the same attempt and the same
 * own marks always give the same report.
 *
 *  - points are counted only where there is a key (reading, listening). A missing answer is a lost point, as nothing was
 *    answered; an answer to a recording that never sounded on the device is left out, never counted against the learner;
 *  - writing, speaking and open questions get no automatic mark. The learner compares the own answer with what the task
 *    asked, point by point; these marks are the learner's own view and are always named so;
 *  - a weak spot is a kind of question answered wrongly. An empty answer says nothing about the kind of question (often
 *    only that the time ran out), so it is counted beside the points and has its own advice. A rehearsal has only a few
 *    questions of a kind, so the screen calls it a hint where to look, never a finding about the learner;
 *  - no level, no percentage, no pass prediction: the real test gives a level per part, and no table from points to levels
 *    is published (research/yki/26 §2). Nothing here may invent one.
 */
import { type ExamItem, type ExamSession, type ExamSkill, PART_MINUTES_OPTIONS, partRemainingSeconds, type PracticeChoices } from "./exam.ts";
import type { AttemptDetail } from "./examAudio.ts";
import { EXAM_SKILLS } from "./examPrep.ts";
import { RUN_MINUTES } from "./examRun.ts";
import { spokenSeconds } from "./examSpeaking.ts";

/* ---------- the two ready formats of the simulation ---------- */

export interface PartVolume { tasks: number; words: number; audioSeconds: number; speakSeconds: number }
/**
 * Own practice time of a part, from how much there is to do: reading 60 words a minute and a minute and a half per
 * question; every recording twice and 36 seconds per question; a quarter of an hour per text; the practice windows of
 * the speaking tasks and half as much again to read them and to start. Rounded up to a time the simulator offers (an
 * hour at most).
 * The times of the real test are not published, so this is always shown as practice time.
 */
export function simulationMinutes(skill: ExamSkill, v: PartVolume): number {
  const need = skill === "reading" ? v.words / 60 + v.tasks * 1.5
    : skill === "listening" ? 2 * v.audioSeconds / 60 + v.tasks * 0.6
    : skill === "writing" ? v.tasks * 15 : v.speakSeconds / 60 * 1.5;
  return PART_MINUTES_OPTIONS.find(m => m >= need) ?? PART_MINUTES_OPTIONS[PART_MINUTES_OPTIONS.length - 1]!;
}
/** The size of a part as the attempt will show it: each text and each recording once, however many questions it has. */
export function partVolume(items: readonly ExamItem[], skill: ExamSkill, audioSecondsOf: (sourceId: string) => number | null): PartVolume {
  const own = items.filter(i => i.skill === skill), first = own.filter((x, i) => own.findIndex(y => y.sourceId === x.sourceId) === i);
  return { tasks: own.length, words: first.reduce((n, i) => n + (i.passage ? i.passage.trim().split(/\s+/).length : 0), 0),
    audioSeconds: skill === "listening" ? first.reduce((n, i) => n + (audioSecondsOf(i.sourceId) ?? 0), 0) : 0,
    speakSeconds: skill === "speaking" ? own.reduce((n, i) => n + spokenSeconds(i), 0) : 0 };
}
/**
 * The conditions of the short format, taken at one's own pace. Two of them are what the YKI site of the University of Jyväskylä says about the test: each recording is heard twice,
 * and in speaking there is no way back. The closed parts and the times are this simulator's own practice rules.
 */
export const simulationChoices = (partMinutes: Partial<Record<ExamSkill, number>> | null): PracticeChoices =>
  ({ plays: 2, backAllowed: true, reviewScreen: false, sectionLock: true, speakingForward: true, ...(partMinutes ? { partMinutes } : {}) });
/**
 * The conditions of a run like the test day (examRun.ts): reading, listening and writing have a clock, speaking runs by
 * itself.
 */
export function runChoices(minutes: { reading?: number; writing?: number; listening?: number }): PracticeChoices {
  const own = Object.fromEntries(Object.entries(minutes).filter(([, m]) => typeof m === "number")) as Partial<Record<ExamSkill, number>>;
  return { ...simulationChoices(Object.keys(own).length ? own : null), reviewScreen: true, likeExam: true };
}
/**
 * The clock of the listening part: the 45 minutes stated for the real test when all recordings with both hearings fit
 * into them with a tenth to spare (the full sets do); otherwise, and for a shorter set, the shortest practice time that
 * leaves a quarter more than the recordings take, as the official practice test does.
 */
export function listeningMinutes(hearingSeconds: number, full: boolean): number {
  if (full && hearingSeconds * 1.1 <= RUN_MINUTES.listening * 60) return RUN_MINUTES.listening;
  return PART_MINUTES_OPTIONS.find(m => m * 60 >= hearingSeconds * 1.25) ?? PART_MINUTES_OPTIONS[PART_MINUTES_OPTIONS.length - 1]!;
}

/* ---------- the learner's own check ---------- */

/** What the learner looks for in the own writing or speaking of the whole part (public criteria for level 3, in own words). */
export const PART_LOOKS = { writing: ["linked", "reasons", "forms"], speaking: ["topic", "example", "clear"] } as const;
export type PartLook = typeof PART_LOOKS["writing"][number] | typeof PART_LOOKS["speaking"][number];
/** Own marks: per task (or per part, under "writing" / "speaking") one yes, no or not yet looked at for every point. */
export type OwnMarks = Readonly<Record<string, readonly (boolean | null)[]>>;

/** How many points the learner checks in one task: what it asked for, or one («the same meaning», «said what was asked»). */
export const ownPoints = (item: Pick<ExamItem, "options" | "requiredPoints">): number => item.options ? 0 : Math.max(1, item.requiredPoints?.length ?? 0);
const MARK_KEY = /^[a-z0-9_-]{1,110}$/i;
/** Stored marks as they may be used: damaged ones are dropped, never guessed. */
export function ownMarksOf(raw: unknown): OwnMarks {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw).filter(([k, v]) => MARK_KEY.test(k) && Array.isArray(v) && v.length > 0 && v.length <= 12 &&
    v.every(x => x === null || typeof x === "boolean"))) as OwnMarks;
}
export function withOwnMark(marks: OwnMarks, key: string, total: number, index: number, value: boolean): OwnMarks {
  if (!MARK_KEY.test(key) || !Number.isInteger(index) || index < 0 || index >= total || total > 12) throw new Error("Invalid own mark");
  const before = marks[key];
  return { ...marks, [key]: Array.from({ length: total }, (_, i) => i === index ? value : before?.length === total ? before[i]! : null) };
}

/* ---------- the report ---------- */

/** What a question asks the learner to find, read from its question word. */
export type QuestionFocus = "statement" | "reason" | "detail" | "opinion" | "content";
const DETAIL = new Set(["milloin", "missä", "mistä", "mihin", "minne", "kuka", "ketkä", "kuinka", "paljonko", "montako", "minkä"]);
const OPINION = new Set(["mieltä", "mielestä", "ehdottaa", "osoittaa", "suhtautuu"]);
export function questionFocus(item: Pick<ExamItem, "kind" | "prompt">): QuestionFocus {
  if (item.kind === "boolean") return "statement";
  const words = item.prompt.toLowerCase().split(/[^a-zåäö]+/).filter(Boolean);
  if (words.some(w => OPINION.has(w))) return "opinion";
  if (words[0] === "miksi") return "reason";
  return DETAIL.has(words[0] ?? "") ? "detail" : "content";
}

export interface PartScore {
  skill: ExamSkill; tasks: number;
  /** Right answers and questions with a key; 0 of 0 in writing and speaking. */
  points: number; of: number;
  empty: number; unheard: number;
  /** Choices given to questions that were reworded after the attempt (examPin.ts): not counted. */
  changed: number;
  /** The learner's own check: points found, points in all, points not looked at yet. */
  own: { yes: number; of: number; left: number };
  /** Own practice time of the part and how much of it was used; null when the part had none. */
  minutes: number | null; usedMinutes: number | null;
}
export type WeakFocus = QuestionFocus | "points" | PartLook;
export interface WeakSpot { skill: ExamSkill; focus: WeakFocus; missed: number; of: number }
export type NextMove = { kind: "empty"; skill: ExamSkill; count: number; outOfTime: boolean } | ({ kind: "focus" } & WeakSpot);
/** `counts`: every kind that was asked, also those without a miss; kept with the attempt for the preparation (weakPlaces.ts). */
export interface ExamReport { parts: PartScore[]; weak: WeakSpot[]; moves: NextMove[]; counts: WeakSpot[] }

/** Minutes of a part's own time that were used, rounded up; its clock runs until the next part starts or the attempt ends. */
function usedOf(session: ExamSession, skill: ExamSkill, minutes: number | null): number | null {
  const clock = session.partClock?.[skill];
  if (!minutes || !clock || !session.finishedAt) return null;
  const later = Object.values(session.partClock ?? {}).map(c => c.startedAt).filter(t => Date.parse(t) > Date.parse(clock.startedAt));
  const end = [...later, session.finishedAt].sort()[0]!;
  // The high-water mark of the last part may stand past `end`; for a finished part it never does.
  const left = partRemainingSeconds({ ...session, partClock: { [skill]: { ...clock, highWaterMs: 0 } } }, skill, minutes, new Date(end)) ?? 0;
  return Math.max(1, Math.ceil(minutes - left / 60));
}

export function examReport(items: readonly ExamItem[], session: ExamSession, details: readonly AttemptDetail[], own: OwnMarks,
  partMinutes: Partial<Record<ExamSkill, number>> = {}): ExamReport {
  if (!session.finishedAt) throw new Error("Cannot reveal assessment before finishing");
  const statusOf = new Map(details.map(d => [d.id, d.status]));
  const skills = EXAM_SKILLS.filter(k => items.some(i => i.skill === k));
  const marksOf = (key: string, total: number): (boolean | null)[] => own[key]?.length === total ? [...own[key]!] : Array(total).fill(null);
  const spots = new Map<string, WeakSpot>();
  const count = (skill: ExamSkill, focus: WeakFocus, missed: boolean) => {
    const s = spots.get(`${skill}:${focus}`) ?? { skill, focus, missed: 0, of: 0 };
    spots.set(`${skill}:${focus}`, { ...s, of: s.of + 1, missed: s.missed + (missed ? 1 : 0) });
  };
  const parts = skills.map((skill): PartScore => {
    const mine = items.filter(i => i.skill === skill), productive = skill === "writing" || skill === "speaking";
    const p: PartScore = { skill, tasks: mine.length, points: 0, of: 0, empty: 0, unheard: 0, changed: 0, own: { yes: 0, of: 0, left: 0 },
      minutes: partMinutes[skill] ?? null, usedMinutes: usedOf(session, skill, partMinutes[skill] ?? null) };
    for (const item of mine) {
      const status = statusOf.get(item.id) ?? "unanswered", empty = status === "unanswered";
      if (status === "unheard") { p.unheard++; continue; }
      if (status === "changed") { p.changed++; continue; }
      if (empty) p.empty++;
      if (item.options) {
        p.of++; if (status === "correct") p.points++;
        if (!empty) count(skill, questionFocus(item), status !== "correct");
        continue;
      }
      const marks = empty ? Array<boolean>(ownPoints(item)).fill(false) : marksOf(item.id, ownPoints(item));
      for (const m of marks) {
        p.own.of++; if (m === null) p.own.left++; else { if (m) p.own.yes++; if (!empty) count(skill, productive ? "points" : questionFocus(item), !m); }
      }
    }
    if (productive && p.empty < mine.length) marksOf(skill, PART_LOOKS[skill].length).forEach((m, i) => { if (m !== null) count(skill, PART_LOOKS[skill][i]!, !m); });
    return p;
  });
  const weak = [...spots.values()].filter(s => s.missed > 0)
    .sort((a, b) => b.missed - a.missed || b.missed / b.of - a.missed / a.of || EXAM_SKILLS.indexOf(a.skill) - EXAM_SKILLS.indexOf(b.skill));
  return { parts, weak, moves: nextMoves(parts, weak), counts: [...spots.values()] };
}

export const MOVES = 3;
/** First what cost points without a try (one line, the part with most of it), then the largest weak spot of each part, then the rest. */
function nextMoves(parts: readonly PartScore[], weak: readonly WeakSpot[]): NextMove[] {
  const moves: NextMove[] = [];
  const left = [...parts].filter(p => p.empty > 0).sort((a, b) => b.empty - a.empty), empty = left[0];
  const blank = (p: PartScore): NextMove => ({ kind: "empty", skill: p.skill, count: p.empty, outOfTime: p.minutes !== null && p.usedMinutes !== null && p.usedMinutes >= p.minutes });
  if (empty) moves.push(blank(empty));
  const firsts = weak.filter((w, i) => weak.findIndex(x => x.skill === w.skill) === i);
  // The part named by the line above waits its turn, so three lines speak of as many parts as they can.
  const later = (w: WeakSpot) => !firsts.includes(w) ? 2 : w.skill === empty?.skill ? 1 : 0;
  for (const w of [...weak].sort((a, b) => later(a) - later(b))) if (moves.length < MOVES) moves.push({ kind: "focus", ...w });
  for (const p of left.slice(1)) if (moves.length < MOVES) moves.push(blank(p));      // nothing answered wrongly: the other parts with tasks left empty
  return moves;
}
