/**
 * «Завдання → текст» and «Завдання → відповідь» (LEARN-10, LEARN-11; methods yki-constructive-alignment, pre-task-planning,
 * writing-revision, prompted-self-repair, spaced-retrieval; research/yki №26): do everything the task asks for.
 *
 * Why: in the digital writing pilot an instruction left undone kept even good texts low, and in the speaking situations people
 * did one of several asked things and forgot the rest. So one run is:
 *
 *  1. read   — the Finnish task alone. The learner marks every place that says what has to be in the answer, and for whom it is.
 *  2. key    — first run only: what each place asks for, in Ukrainian, and the words of the task. (In the check: after the answer.)
 *  3. answer — the own text, or the own answer aloud. The list of points is not shown while it is written, as in the exam.
 *  4. cover  — for each point the learner shows the own sentence that does it, or says that it is missing (aloud: yes or no).
 *  5. add    — something is missing: the learner adds it, or goes on without it.
 *  6. weak   — first run only: a weaker answer to the same task, written for the app. What matters most of what is wrong with it?
 *  7. strong — the reasons, then a stronger answer, and one thing to take from it.
 *  8. again  — first run only: the own answer once more; a B2.1 set gives three questions to put to it (`checks_uk`); aloud they are asked of the own
 *              first take, which is heard once more before the answer is said again.
 *
 * Seven days later another task of the same kind: read, answer, show, and one possible answer. No help before the own answer.
 *
 * What the task asks for is checked with a key; what stands in the own answer is the learner's own mark. No score, no level;
 * the two sample answers are never called levels.
 *
 * In the B2.1 sets (`complete`) the weaker text or answer does every asked thing: what it lacks is what the published criteria of
 * level 4 name — a tone for this reader or listener, reasons that can be checked, the other side, thoughts that hold together.
 */
import { mixedOrder } from "./media.ts";
import { DISCOVERY_CHECK_DAYS, discoveryModeNow, discoveryStatus } from "./corpusDiscovery.ts";
import { addDiagnostic, completeMission, localDate, plusLocalDays, type LearnerState, type LocalDate, type MissionResult } from "./learner.ts";

export const EXAM_TASK_POINTS = { min: 3, max: 4 } as const;
export const EXAM_TASK_WRONG = 2;                       // how many of the four reasons matter
const MAX_TEXT = 4000, MAX_RUN_EVENTS = 14;

export type ExamTaskSkill = "writing" | "speaking";
/** One piece of the instruction (or of the letter it comes with), in reading order. */
export interface TaskPart {
  fi: string;
  /** What this place asks for. Absent: it only tells the situation. */ point_uk?: string;
  /** «Vastaa hänelle»: neither right nor wrong to mark. */ neutral?: true;
  /** Stands in the received letter, not in the instruction. */ letter?: true;
}
export interface ExamTask {
  id: string; title_uk: string; parts: TaskPart[];
  to: { options_uk: string[]; answer: number; why_uk: string };
  words: { fi: string; uk: string }[];
  model_fi: string;
}
export interface TaskReason { uk: string; right: boolean; why_uk: string }
export interface ExamTaskSet {
  id: string; skill: ExamTaskSkill; kind: string; level: string; place: string; title_uk: string; task: ExamTask;
  compare: {
    /** The weaker answer does every asked thing: what is wrong with it is its tone, its reasons or its one-sidedness. */ complete?: true;
    weaker_fi: string; reasons: TaskReason[]; /** Quotes of the stronger answer and what each does. */ take: { fi: string; uk: string }[];
    /** Questions the learner puts to the own text before changing it; nobody answers them but the learner. */ checks_uk?: string[];
  };
  delayed_check: { task: ExamTask };
}
export type ExamTaskMode = "discover" | "check";
export type ExamTaskPhase = "read" | "key" | "answer" | "cover" | "add" | "weak" | "strong" | "again" | "model" | "done";
export type ExamTaskEvent =
  | { type: "READ"; marked: number[]; to: number }
  | { type: "CONTINUE" }
  | { type: "ANSWER"; text?: string; aloud?: boolean; words?: boolean }
  | { type: "COVER"; at: number[] }
  | { type: "ADD"; text?: string; aloud?: boolean }
  | { type: "SKIP" }
  | { type: "WEAK"; reasons: number[] }
  | { type: "TAKE"; which: number }
  | { type: "AGAIN"; text?: string; aloud?: boolean };
/** `words`: Finnish words of the learner's own dictionary were open while this was written. */
export interface OwnAnswer { text: string; aloud: boolean; words?: true }
export interface ExamTaskSession {
  setId: string; mode: ExamTaskMode; phase: ExamTaskPhase; preview: boolean;
  read: { marked: number[]; to: number } | null;
  own: OwnAnswer | null;
  /** For each point: the own sentence that does it, 0 for «said», or -1 for «not there». The first look never changes. */ cover: number[] | null;
  added: OwnAnswer | null; /** The second look, after something was added: null where the first look had found it. */ coverAgain: (number | null)[] | null;
  weak: number[] | null; take: number | null; again: OwnAnswer | null;
}

/* ---------- the bank ---------- */
const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
const cyrillic = /[а-яіїєґ]/i;
export const taskPoints = (t: Pick<ExamTask, "parts">): { part: number; uk: string; fi: string }[] =>
  t.parts.flatMap((p, i) => p.point_uk ? [{ part: i, uk: p.point_uk, fi: p.fi }] : []);
export function validateExamTask(t: ExamTask): boolean {
  if (!t || !filled(t.id) || !filled(t.title_uk) || !Array.isArray(t.parts) || !t.parts.every(p => filled(p.fi) && !cyrillic.test(p.fi) && !(p.point_uk && p.neutral) && (p.point_uk === undefined || filled(p.point_uk)))) return false;
  const n = taskPoints(t).length;
  return n >= EXAM_TASK_POINTS.min && n <= EXAM_TASK_POINTS.max && t.parts.some(p => !p.point_uk && !p.neutral) &&   // there is always a place that asks for nothing
    t.to?.options_uk?.length === 3 && new Set(t.to.options_uk).size === 3 && t.to.options_uk.every(filled) && Number.isInteger(t.to.answer) && t.to.answer >= 0 && t.to.answer < 3 && filled(t.to.why_uk) &&
    Array.isArray(t.words) && t.words.length > 0 && t.words.every(w => filled(w.fi) && filled(w.uk)) && filled(t.model_fi) && !cyrillic.test(t.model_fi);
}
export function validateExamTaskSet(s: ExamTaskSet): boolean {
  if (!s || (s.skill !== "writing" && s.skill !== "speaking") || !(s.skill === "writing" ? /^yt-w-[a-z-]+$/ : /^yt-s-[a-z-]+$/).test(s.id ?? "") || ![s.kind, s.level, s.place, s.title_uk].every(filled)) return false;
  if (!validateExamTask(s.task) || !validateExamTask(s.delayed_check?.task) || s.task.id !== `${s.id}-1` || s.delayed_check.task.id !== `${s.id}-2`) return false;
  const c = s.compare;
  return filled(c?.weaker_fi) && !cyrillic.test(c.weaker_fi) && c.reasons?.length === 4 && c.reasons.every(r => filled(r.uk) && filled(r.why_uk) && typeof r.right === "boolean") &&
    c.reasons.filter(r => r.right).length === EXAM_TASK_WRONG && new Set(c.reasons.map(r => r.uk)).size === 4 && c.take?.length === 3 && c.take.every(k => filled(k.uk) && filled(k.fi) && s.task.model_fi.includes(k.fi)) &&
    (c.complete === undefined || c.complete === true) && (c.checks_uk === undefined || (c.checks_uk.length === 3 && c.checks_uk.every(filled) && new Set(c.checks_uk).size === 3));
}
/** The four reasons in the order the learner sees them, as places in the file: in the writing bank the two right ones often stand first. */
export const reasonOrder = (set: Pick<ExamTaskSet, "id" | "compare">): number[] => mixedOrder(`reasons:${set.id}`, set.compare.reasons.length);
export const examTaskOf = (set: ExamTaskSet, mode: ExamTaskMode): ExamTask => mode === "check" ? set.delayed_check.task : set.task;

/** The learner's text in sentences, to point at: a full stop after «esim.», an initial or a date («14. maaliskuuta») does not end one. */
const SHORT = /(?:^|\s)(?:esim|klo|noin|ym|yms|jne|mm|ks|puh|os|nro|\p{L})\.$/iu;
export function ownSentences(text: string): string[] {
  const out: string[] = [];
  for (const line of String(text ?? "").split(/\n+/)) {
    const pieces = line.trim().split(/(?<=[.!?…])\s+/).filter(Boolean);
    let now = "";
    pieces.forEach((piece, i) => {
      now = now ? `${now} ${piece}` : piece;
      const next = pieces[i + 1];
      if (next && (SHORT.test(now) || (/(?:^|\s)\d{1,2}\.$/.test(now) && /^\p{Ll}/u.test(next)))) return;
      out.push(now); now = "";
    });
  }
  return out;
}

/* ---------- one run ---------- */
export function createExamTask(set: ExamTaskSet, mode: ExamTaskMode, opts: { reviewerPreview?: boolean } = {}): ExamTaskSession {
  if (!validateExamTaskSet(set)) throw new TypeError("Invalid exam task set");
  return { setId: set.id, mode, phase: "read", preview: !!opts.reviewerPreview, read: null, own: null, cover: null, added: null, coverAgain: null, weak: null, take: null, again: null };
}
const answerOf = (set: ExamTaskSet, ev: { text?: string; aloud?: boolean; words?: boolean }): OwnAnswer => {
  const text = String(ev.text ?? "").slice(0, MAX_TEXT).trim(), aloud = set.skill === "speaking" && ev.aloud === true;
  if (!text && !aloud) throw new Error("Empty answer");
  return { text, aloud, ...(ev.words === true ? { words: true as const } : {}) };
};
/** How many own sentences there are to point at; an answer said aloud only has «said». */
const places = (a: OwnAnswer): number => a.text ? ownSentences(a.text).length : 1;
const goodPlace = (x: unknown, a: OwnAnswer): x is number => Number.isInteger(x) && (x as number) >= -1 && (x as number) < places(a);
/** The answer the second look is about: with what was added. */
export const latestAnswer = (s: Pick<ExamTaskSession, "own" | "added">): OwnAnswer => s.added ?? s.own!;
/** One step. Throws when something is missing, or when an event does not belong to the phase (first answers never change). */
export function advanceExamTask(s: ExamTaskSession, set: ExamTaskSet, ev: ExamTaskEvent): ExamTaskSession {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  const task = examTaskOf(set, s.mode), points = taskPoints(task), after: ExamTaskPhase = s.mode === "check" ? "model" : "weak";
  switch (`${s.phase}:${ev.type}`) {
    case "read:READ": {
      const { marked, to } = ev as Extract<ExamTaskEvent, { type: "READ" }>;
      if (!Array.isArray(marked) || marked.length === 0 || new Set(marked).size !== marked.length || !marked.every(i => Number.isInteger(i) && i >= 0 && i < task.parts.length)) throw new TypeError("Mark places of the task");
      if (!Number.isInteger(to) || to < 0 || to >= task.to.options_uk.length) throw new TypeError("Say whom it is for");
      return { ...s, read: { marked: [...marked].sort((a, b) => a - b), to }, phase: s.mode === "check" ? "answer" : "key" };
    }
    case "key:CONTINUE": return { ...s, phase: "answer" };
    case "answer:ANSWER": return { ...s, own: answerOf(set, ev as Extract<ExamTaskEvent, { type: "ANSWER" }>), phase: "cover" };
    case "cover:COVER": {
      const { at } = ev as Extract<ExamTaskEvent, { type: "COVER" }>, own = latestAnswer(s);
      if (!Array.isArray(at) || at.length !== points.length) throw new TypeError("One look for each point");
      if (s.added) {                                                       // the second look: only what was missing
        if (!at.every((x, i) => s.cover![i] !== -1 || goodPlace(x, own))) throw new TypeError("One look for each missing point");
        return { ...s, coverAgain: at.map((x, i) => s.cover![i] === -1 ? x : null), phase: after };
      }
      if (!at.every(x => goodPlace(x, own))) throw new TypeError("One look for each point");
      return { ...s, cover: [...at], phase: at.includes(-1) ? "add" : after };
    }
    case "add:ADD": return { ...s, added: answerOf(set, ev as Extract<ExamTaskEvent, { type: "ADD" }>), phase: "cover" };
    case "add:SKIP": return { ...s, phase: after };
    case "weak:WEAK": {
      const { reasons } = ev as Extract<ExamTaskEvent, { type: "WEAK" }>;
      if (!Array.isArray(reasons) || reasons.length !== EXAM_TASK_WRONG || new Set(reasons).size !== EXAM_TASK_WRONG || !reasons.every(i => Number.isInteger(i) && i >= 0 && i < set.compare.reasons.length)) throw new TypeError("Two reasons");
      return { ...s, weak: [...reasons].sort((a, b) => a - b), phase: "strong" };
    }
    case "strong:TAKE": {
      const { which } = ev as Extract<ExamTaskEvent, { type: "TAKE" }>;
      if (!Number.isInteger(which) || which < 0 || which >= set.compare.take.length) throw new TypeError("One thing to take");
      return { ...s, take: which, phase: "again" };
    }
    case "again:AGAIN": return { ...s, again: answerOf(set, ev as Extract<ExamTaskEvent, { type: "AGAIN" }>), phase: "done" };
    case "again:SKIP": return { ...s, phase: "done" };
    case "model:CONTINUE": return { ...s, phase: "done" };
    default: throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
  }
}

/** The task as it was read (with a key), and the points the learner found in the own answer (their own mark), apart. */
export interface ExamTaskResult { read: { found: number; of: number; extra: number; to: boolean }; covered: { first: number; last: number; of: number }; weak: number | null }
export function examTaskResult(s: Pick<ExamTaskSession, "mode" | "read" | "cover" | "coverAgain" | "weak">, set: ExamTaskSet): ExamTaskResult {
  const task = examTaskOf(set, s.mode), points = taskPoints(task), marked = s.read?.marked ?? [];
  const first = (s.cover ?? []).filter(x => x !== -1).length, more = (s.coverAgain ?? []).filter(x => x !== null && x !== -1).length;
  return { read: { found: points.filter(p => marked.includes(p.part)).length, of: points.length, extra: marked.filter(i => !task.parts[i]!.point_uk && !task.parts[i]!.neutral).length, to: s.read?.to === task.to.answer },
    covered: { first, last: first + more, of: points.length }, weak: s.weak ? s.weak.filter(i => set.compare.reasons[i]!.right).length : null };
}
export function examTaskMissionResult(s: ExamTaskSession, set: ExamTaskSet): MissionResult {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  if (s.preview) throw new TypeError("A reviewer preview is never learner evidence");
  if (s.phase !== "done" || !s.read || !s.own || !s.cover) throw new TypeError("The run is not finished");
  const r = examTaskResult(s, set), last = s.again ?? latestAnswer(s);
  return { taskId: set.id, grammarTag: `yt ${s.mode === "check" ? "d7" : "run"} r:${r.read.found}/${r.read.of}+${r.read.extra} a:${r.read.to ? 1 : 0} c:${r.covered.first}/${r.covered.last}/${r.covered.of}`,
    firstAnswer: s.read.marked.map(i => examTaskOf(set, s.mode).parts[i]!.fi).join(" · ").slice(0, 600), firstCorrect: r.read.found === r.read.of && r.read.extra === 0 && r.read.to,
    secondAnswer: "", repairCorrect: null, transferText: last.text || "[said aloud]" };
}
/** Saves a finished run: the mission record, and the own first answer as writing or speaking that nobody has judged. */
export function completeExamTask(state: LearnerState, s: ExamTaskSession, set: ExamTaskSet, now: Date = new Date()): LearnerState {
  const mission = examTaskMissionResult(s, set), own = s.own!;
  const next = completeMission(state, mission, now);
  if (s.mode === "discover") next.cards[set.id] = { ...next.cards[set.id]!, due: plusLocalDays(now, DISCOVERY_CHECK_DAYS) };
  return addDiagnostic(next, { skill: set.skill, taskId: examTaskOf(set, s.mode).id, status: "ungraded", response: own.text ? `${own.words ? "[own text, own dictionary words shown] " : ""}${own.text}` : "[said aloud, not recorded here]" }, now);
}
/** The two runs still in the recent history (null: not done, or the record has left it). */
export function examTaskOutcomes(setId: string, attempts: LearnerState["attempts"]): { run: ExamTaskResult | null; check: ExamTaskResult | null } {
  const find = (kind: "run" | "d7"): ExamTaskResult | null => {
    for (const a of attempts) {
      const m = a.taskId === setId ? /^yt (run|d7) r:(\d+)\/(\d+)\+(\d+) a:([01]) c:(\d+)\/(\d+)\/(\d+)$/.exec(a.grammarTag) : null;
      if (m && m[1] === kind) return { read: { found: Number(m[2]), of: Number(m[3]), extra: Number(m[4]), to: m[5] === "1" }, covered: { first: Number(m[6]), last: Number(m[7]), of: Number(m[8]) }, weak: null };
    }
    return null;
  };
  return { run: find("run"), check: find("d7") };
}

/* ---------- an unfinished run ---------- */
/** What stands in the open fields: marks of the task, the addressee, the text, the looks at the own answer, the reasons, the thing to take. */
export interface ExamTaskInput { marked: number[]; to: number | null; text: string; at: (number | null)[]; reasons: number[]; take: number | null }
export interface ExamTaskDraft { setId: string; mode: ExamTaskMode; reviews: number; events: ExamTaskEvent[]; input: ExamTaskInput; savedAt: string }
const EVENTS = ["READ", "CONTINUE", "ANSWER", "COVER", "ADD", "SKIP", "WEAK", "TAKE", "AGAIN"];
const small = (x: unknown, min = 0) => Number.isInteger(x) && (x as number) >= min && (x as number) < 200;
const goodInput = (x: ExamTaskInput | undefined): x is ExamTaskInput => !!x && typeof x === "object" && typeof x.text === "string" && x.text.length <= MAX_TEXT &&
  Array.isArray(x.marked) && x.marked.length <= 20 && x.marked.every(v => small(v)) && (x.to === null || small(x.to)) && Array.isArray(x.at) && x.at.length <= EXAM_TASK_POINTS.max && x.at.every(v => v === null || small(v, -1)) &&
  Array.isArray(x.reasons) && x.reasons.length <= 4 && x.reasons.every(v => small(v)) && (x.take === null || small(x.take));
export function replayExamTask(set: ExamTaskSet, mode: ExamTaskMode, events: unknown): ExamTaskSession | null {
  if (!Array.isArray(events) || events.length > MAX_RUN_EVENTS) return null;
  try {
    let s = createExamTask(set, mode);
    for (const e of events) {
      if (!e || typeof e !== "object" || !EVENTS.includes(String((e as ExamTaskEvent).type))) return null;
      s = advanceExamTask(s, set, e as ExamTaskEvent);
    }
    return s;
  } catch { return null; }
}
/** A run worth keeping: past the first step, or with a mark or a letter in it. */
export function examTaskDraft(set: ExamTaskSet, mode: ExamTaskMode, reviews: number, events: ExamTaskEvent[], input: ExamTaskInput, now: Date = new Date()): ExamTaskDraft | null {
  const s = replayExamTask(set, mode, events);
  if (!s || s.phase === "done" || (events.length === 0 && input.marked.length === 0 && input.to === null)) return null;
  return { setId: set.id, mode, reviews, events: events.map(e => ({ ...e })), savedAt: now.toISOString(),
    input: { marked: [...input.marked], to: input.to, text: input.text.slice(0, MAX_TEXT), at: [...input.at], reasons: [...input.reasons], take: input.take } };
}
export function restoreExamTaskDraft(raw: unknown, set: ExamTaskSet, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): { draft: ExamTaskDraft; session: ExamTaskSession } | null {
  const d = raw as ExamTaskDraft | null;
  if (!d || typeof d !== "object" || d.setId !== set.id || !goodInput(d.input) || typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  const mode = discoveryModeNow(discoveryStatus(set, state, today));
  // `reviews` belongs to the run the draft was started in: a draft left behind by a run already saved is refused.
  if (!mode || d.mode !== mode || d.reviews !== (state.cards[set.id]?.reviews ?? 0)) return null;
  const session = replayExamTask(set, mode, d.events);
  return session && session.phase !== "done" ? { draft: { ...d, events: d.events.map(e => ({ ...e })), input: { ...d.input, marked: [...d.input.marked], at: [...d.input.at], reasons: [...d.input.reasons] } }, session } : null;
}
