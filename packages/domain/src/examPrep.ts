/**
 * The preparation cycle around the YKI practice rehearsal (TZ-EXAM-14 exposure part, TZ-EXAM-19, EXAM-09/11, EXV-03,
 * AC-20, AC-21). Pure, deterministic, derived only from the finished-attempt history (no schema change).
 *
 *  - exposure is tracked per set AND skill: a speaking-only subtest of set A exposes only A's speaking tasks;
 *  - the default set is one whose tasks for the chosen skills the learner has never seen; a repeat is allowed but is
 *    always labelled as a repeat of familiar material — never as a new, unseen check (EXV-03);
 *  - 14 calendar days after the latest rehearsal, a set that is still unseen for those skills is offered as a delayed
 *    re-check; when none is left the app says so instead of recycling tasks (TZ-EXAM-14, TZ-EXAM-19);
 *  - the set offered next is, when one is left, of the same size as the latest rehearsal (a large one after a large one):
 *    a re-check of 15 tasks after a rehearsal of 37 would compare two different things. Same size is not same
 *    difficulty: the sets are not equated and their results are never put on one scale;
 *  - after a rehearsal the learner gets a LEARN focus per skill (wrong or unanswered keyed tasks, ungraded productions)
 *    — review happens in LEARN on other material; exam tasks are never shown there (AC-20). Never a level or a grade.
 */
export const EXAM_SKILLS = ["reading", "listening", "writing", "speaking"] as const;
export type PrepSkill = typeof EXAM_SKILLS[number];
export const EXAM_RETEST_AFTER_DAYS = 14;

export interface PrepAttempt {
  sessionId: string; blueprintId: string; skills: PrepSkill[] | null; finishedAt: string;
  bySkill: Record<PrepSkill, { correct: number; objective: number; ungraded: number; unanswered: number; unheard?: number }>;
}
export interface SetStatus { blueprintId: string; seen: PrepSkill[]; unseenForChoice: boolean }
export interface RetestPlan { lastOn: string | null; retestOn: string | null; due: boolean; unseenBlueprint: string | null; noneLeft: boolean }
/** `unheard`: listening answers not counted because the recording never sounded on the device (R11-13, examAudio.ts). */
export interface LearnFocus { skill: PrepSkill; wrong: number; unanswered: number; ungraded: number; unheard: number }

const skillsOf = (a: { skills: PrepSkill[] | null }): PrepSkill[] => a.skills ?? [...EXAM_SKILLS];
const localDay = (iso: string) => {
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return null;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`;
};
const dayNumber = (d: string) => { const [y, m, dd] = d.split("-").map(Number); return Math.round(Date.UTC(y!, m! - 1, dd!) / 86_400_000); };
const addDays = (d: string, n: number) => { const [y, m, dd] = d.split("-").map(Number); return new Date(Date.UTC(y!, m! - 1, dd! + n)).toISOString().slice(0, 10); };
const chronological = (h: readonly PrepAttempt[]) => [...h].sort((a, b) => a.finishedAt.localeCompare(b.finishedAt));

/** Skills of each set the learner has already seen in a finished attempt. */
export function exposure(history: readonly PrepAttempt[]): Map<string, Set<PrepSkill>> {
  const seen = new Map<string, Set<PrepSkill>>();
  for (const a of history) for (const s of skillsOf(a)) (seen.get(a.blueprintId) ?? seen.set(a.blueprintId, new Set()).get(a.blueprintId)!).add(s);
  return seen;
}

export function setStatuses(history: readonly PrepAttempt[], blueprintIds: readonly string[], chosen: readonly PrepSkill[]): SetStatus[] {
  const seen = exposure(history);
  return blueprintIds.map(id => {
    const s = seen.get(id) ?? new Set<PrepSkill>();
    return { blueprintId: id, seen: EXAM_SKILLS.filter(k => s.has(k)), unseenForChoice: chosen.every(k => !s.has(k)) };
  });
}

/** What makes two sets comparable in size (the app: "mini" or "large"). */
export type SetSizeOf = (blueprintId: string) => string;

/** The first set whose tasks for the chosen skills were never seen — of the size of the latest rehearsal when one is
 *  left, else of any size; null when none is left. */
export function preferredBlueprint(history: readonly PrepAttempt[], blueprintIds: readonly string[], chosen: readonly PrepSkill[], sizeOf?: SetSizeOf): string | null {
  const unseen = setStatuses(history, blueprintIds, chosen).filter(s => s.unseenForChoice).map(s => s.blueprintId);
  const last = chronological(history).at(-1);
  const sameSize = sizeOf && last && blueprintIds.includes(last.blueprintId) ? unseen.find(id => sizeOf(id) === sizeOf(last.blueprintId)) : undefined;
  return sameSize ?? unseen[0] ?? null;
}

/** For each attempt: the skills it repeated from an earlier attempt on the same set (familiar material, not unseen). */
export function repeatedSkills(history: readonly PrepAttempt[]): Map<string, PrepSkill[]> {
  const out = new Map<string, PrepSkill[]>();
  const sofar = new Map<string, Set<PrepSkill>>();
  for (const a of chronological(history)) {
    const before = sofar.get(a.blueprintId) ?? new Set<PrepSkill>();
    out.set(a.sessionId, skillsOf(a).filter(s => before.has(s)));
    for (const s of skillsOf(a)) before.add(s);
    sofar.set(a.blueprintId, before);
  }
  return out;
}

/** TZ-EXAM-19: 14 days after the latest rehearsal, an unseen set for the same skills is the delayed re-check. */
export function retestPlan(history: readonly PrepAttempt[], blueprintIds: readonly string[], today: string, sizeOf?: SetSizeOf): RetestPlan {
  const last = chronological(history).at(-1);
  const lastOn = last ? localDay(last.finishedAt) : null;
  if (!last || !lastOn) return { lastOn: null, retestOn: null, due: false, unseenBlueprint: null, noneLeft: false };
  const unseen = preferredBlueprint(history, blueprintIds, skillsOf(last), sizeOf);
  const retestOn = addDays(lastOn, EXAM_RETEST_AFTER_DAYS);
  return { lastOn, retestOn, due: Boolean(unseen) && dayNumber(today) >= dayNumber(retestOn), unseenBlueprint: unseen, noneLeft: !unseen };
}

/**
 * TZ-EXAM-19: the delayed re-check runs on tasks the learner has not seen. Starting `blueprintId` now — while a
 * re-check is planned but not yet due — uses up that check when no OTHER set stays unseen for the same skills.
 * The learner is told before choosing; nothing is blocked (a learner may want the new set today). A repeat of a
 * familiar set uses nothing up, and a due re-check is exactly what the unseen set is for.
 */
export function usesUpRetest(history: readonly PrepAttempt[], blueprintIds: readonly string[], blueprintId: string, skills: readonly PrepSkill[], today: string): boolean {
  if (!skills.length) return false;
  const plan = retestPlan(history, blueprintIds, today);
  if (!plan.retestOn || plan.due) return false;
  const statuses = setStatuses(history, blueprintIds, skills);
  if (!statuses.find(s => s.blueprintId === blueprintId)?.unseenForChoice) return false;
  return !statuses.some(s => s.blueprintId !== blueprintId && s.unseenForChoice);
}

/** What to review in LEARN after a rehearsal, per skill — counts, never a level or a grade. */
export function learnFocus(bySkill: PrepAttempt["bySkill"]): LearnFocus[] {
  return EXAM_SKILLS.map(skill => {
    const b = bySkill[skill];
    return { skill, wrong: Math.max(0, b.objective - b.correct), unanswered: b.unanswered, ungraded: b.ungraded, unheard: b.unheard ?? 0 };   // unanswered is not part of objective
  }).filter(f => f.wrong + f.unanswered + f.ungraded + f.unheard > 0);
}

/**
 * Home, row «02 · Симуляція YKI» (MOT-02 the learner's own goal steers what comes first; TZ-EXAM-19 the delayed
 * re-check): what the rehearsals so far mean today, so the re-check 14 days after a rehearsal is not found only by
 * opening the exam screen on the right day.
 *  - an unfinished rehearsal is named first: the exam screen continues it, so the entry must not say «start»;
 *  - after a rehearsal: the date of the last one and of the re-check on an unseen set, or that the re-check is today,
 *    or — when no unseen set is left — that a repeat shows familiar tasks (never a recycled «new» check);
 *  - with no rehearsal yet, only a learner who chose the YKI goal is told where to start (everyone else sees no line).
 * Read only from the exam's own store; never a grade, a level or a readiness estimate; nothing here is stored.
 */
export type HomeExamStatus =
  | { kind: "unfinished" }
  | { kind: "start" }
  | { kind: "planned"; lastOn: string; retestOn: string }
  | { kind: "due"; lastOn: string }
  | { kind: "none_left"; lastOn: string };

export function homeExamStatus(input: { history: readonly PrepAttempt[]; blueprintIds: readonly string[]; today: string; ykiGoal: boolean; unfinished: boolean }): HomeExamStatus | null {
  if (input.unfinished) return { kind: "unfinished" };
  const plan = retestPlan(input.history, input.blueprintIds, input.today);
  if (!plan.lastOn) return input.ykiGoal ? { kind: "start" } : null;
  if (plan.noneLeft) return { kind: "none_left", lastOn: plan.lastOn };
  if (plan.due) return { kind: "due", lastOn: plan.lastOn };
  return { kind: "planned", lastOn: plan.lastOn, retestOn: plan.retestOn! };
}
