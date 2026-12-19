/**
 * The later own recall of a finished mission (spaced retrieval of own production; MEM-01, research #27 §8).
 *
 * When a mission's later task names its delay in Finnish («huomenna», «kolmen päivän päästä», «viikon kuluttua»…), the
 * mission comes back on that day — without its source, photo, recording, model or the learner's earlier answer — and
 * is answered once, ungraded; only then is the earlier answer shown beside the new one. A task that names no
 * unambiguous day stays a suggestion: the app does not guess a day. Nothing is reminded outside the app.
 *
 * One fixed delay per task, read from the task's own text — not an expanding schedule (research #27 §8: in one EFL
 * study distributed practice helped fluency at 1- and 7-day intervals alike; intervals in task-repetition research are
 * rarely justified), so the saved record names the actual number of days. Whether it improves delayed Finnish
 * production is not measured.
 *
 * Shared by external-source missions (externalMission.ts) and live-voice picture missions (pictureMission.ts). Both keep
 * the same records: `<id>-transfer` when the mission was finished, `<id>-later` once the recall is answered.
 */
import { localDate, type LearnerState, type LocalDate, type Skill } from "./learner.ts";

/** What a recall needs to know about its mission. `laterDays` null = only a suggestion. */
export interface RecallSubject { id: string; later_fi: string | null; laterDays: number | null }

export type MissionRecall =
  | { state: "none" }
  | { state: "upcoming"; opens: LocalDate; finished: LocalDate }
  | { state: "due"; opens: LocalDate; finished: LocalDate }
  | { state: "answered" };

/**
 * The delay a later-recall task names, in days. Only unambiguous phrases count; a text without one (or with two that
 * disagree, or «toisena päivänä» — "on another day", or «myöhemmin» — "later") is not scheduled.
 */
const word = (body: string) => new RegExp(`(?<!\\p{L})(?:${body})(?!\\p{L})`, "iu");     // \b is ASCII-only: «päästä» ends in ä
const LATER: [RegExp, number][] = [
  [word("huomenna|seuraavana päivänä"), 1],
  [word("kahden päivän (?:päästä|kuluttua)"), 2],
  [word("kolmen päivän (?:päästä|kuluttua)"), 3],
  [word("viikon (?:päästä|kuluttua)|seuraavalla viikolla|ensi viikolla"), 7],
];
export function laterRecallDays(prompt: string | null | undefined): number | null {
  const found = new Set(LATER.filter(([re]) => re.test(String(prompt ?? ""))).map(([, d]) => d));
  return found.size === 1 ? [...found][0]! : null;
}

/** «Kirjoita …» is written; every other later task (kerro, kysy, keksi, muodosta, tee dialogi…) is said and typed. */
export const laterRecallSkill = (m: { later_fi: string | null }): Extract<Skill, "writing" | "speaking"> =>
  word("kirjoita").test(m.later_fi ?? "") ? "writing" : "speaking";

const dayOrdinal = (v: LocalDate) => { const [y, mo, d] = v.split("-").map(Number) as [number, number, number]; return Math.floor(Date.UTC(y, mo - 1, d) / 86400000); };
const fromDayOrdinal = (n: number): LocalDate => new Date(n * 86400000).toISOString().slice(0, 10);
/** Whole days from the day the mission was finished to `today`. */
export const recallDaysSince = (finished: LocalDate, today: LocalDate) => dayOrdinal(today) - dayOrdinal(finished);
export const laterRecallId = (m: Pick<RecallSubject, "id">) => `${m.id}-later`;

/**
 * It opens `laterDays` after the day the mission was saved (its `-transfer` evidence) and stays open until answered
 * once. Unknown when that evidence has left the bounded history: then nothing is scheduled — no reminder rather than a
 * wrong one. Answered = a `-later` record exists (or was archived).
 */
export function missionRecall(m: RecallSubject, state: Pick<LearnerState, "diagnostics" | "archivedDiagnosticIds">, today: LocalDate = localDate()): MissionRecall {
  if (!m.later_fi || !m.laterDays) return { state: "none" };
  const has = (id: string) => (state.diagnostics ?? []).some(d => d.taskId === id) || (state.archivedDiagnosticIds ?? []).includes(id);
  if (has(laterRecallId(m))) return { state: "answered" };
  const done = (state.diagnostics ?? []).filter(d => d.taskId === `${m.id}-transfer`).map(d => new Date(d.completedAt))
    .filter(d => !Number.isNaN(d.getTime())).sort((a, b) => a.getTime() - b.getTime())[0];
  if (!done) return { state: "none" };
  const finished = localDate(done);
  const opens = fromDayOrdinal(dayOrdinal(finished) + m.laterDays);
  return { state: today >= opens ? "due" : "upcoming", opens, finished };
}

/** Items whose later recall is open today, oldest first (then by id). */
export function recallsOpenToday<T>(items: readonly T[], subject: (x: T) => RecallSubject, state: Pick<LearnerState, "diagnostics" | "archivedDiagnosticIds">,
  today: LocalDate = localDate()): { item: T; id: string; opens: LocalDate; finished: LocalDate }[] {
  return items.flatMap(x => { const s = subject(x), r = missionRecall(s, state, today); return r.state === "due" ? [{ item: x, id: s.id, opens: r.opens, finished: r.finished }] : []; })
    .sort((a, b) => a.opens.localeCompare(b.opens) || a.id.localeCompare(b.id));
}

/** The nearest day a not-yet-open recall opens, and how many open that day (for «Наступне повторення»); null when none. */
export function nextRecallDay<T>(items: readonly T[], subject: (x: T) => RecallSubject, state: Pick<LearnerState, "diagnostics" | "archivedDiagnosticIds">,
  today: LocalDate = localDate()): { day: LocalDate; count: number } | null {
  const days = items.flatMap(x => { const r = missionRecall(subject(x), state, today); return r.state === "upcoming" ? [r.opens] : []; }).sort();
  return days.length ? { day: days[0]!, count: days.filter(d => d === days[0]).length } : null;
}
