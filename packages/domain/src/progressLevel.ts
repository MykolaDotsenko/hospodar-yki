/**
 * «Мій прогрес»: which difficulty of texts the learner copes with now, how that changed, how much was done and when to
 * look again (owner decision DEC-09, 30.12.2026; UX-05, UIO-08, IV-REQ-09, QL-09, R6-10, unseen-diagnostics).
 *
 *  - Only FIRST answers with a key count, only in reading and listening. Writing and speaking never get a level here.
 *  - The level is the level of our TASKS, given by their editor and not calibrated on learners. It is no YKI result.
 *  - Little evidence is said to be little: no level before three texts and twelve answers of one difficulty. A decision on
 *    a handful of answers is wrong too often (research/ux/26).
 *  - Newer answers decide: the window holds the newest 24 answers of a difficulty, so an old weak start is outgrown.
 *  - How much was done is a separate count. It never moves the level, and the level never moves it.
 *
 * The learner's history keeps the last 120 answers in full and no days for older ones, so this small log keeps, per text,
 * the result of its first answers and their day. It is derived data: when it is lost, it is built again from what is left.
 * Pure and framework independent.
 */
import { localDate, plusLocalDays, type LearnerState, type LocalDate } from "./learner.ts";
import { firstRuns, LEVEL_BANDS, levelBand, type LabelledText, type LevelBand } from "./taskLabels.ts";

export type KeyedSkill = "reading" | "listening";
export const KEYED_SKILLS: readonly KeyedSkill[] = ["reading", "listening"];
export type ProgressStrand = KeyedSkill | "writing" | "speaking" | "grammar";
export const PROGRESS_STRANDS: readonly ProgressStrand[] = ["reading", "listening", "writing", "speaking", "grammar"];

/** Right first answers of a text, how many there were, and their day; "" — before the log knew days. */
export type TextMark = readonly [right: number, of: number, day: LocalDate | ""];
export type DoneCount = Readonly<Record<ProgressStrand, number>>;
export interface CheckMark { day: LocalDate; reading: readonly [number, number]; listening: readonly [number, number] }
export interface ProgressLog {
  version: 1;
  texts: Readonly<Record<string, TextMark>>;
  /** What was done before a week began, by its Monday. */ weeks: Readonly<Record<LocalDate, DoneCount>>;
  /** What was done at the latest look. */ last: DoneCount | null;
  checks: readonly CheckMark[];
  /** The check that was begun: its texts and recordings. */ open: { day: LocalDate; ids: readonly string[] } | null;
}
export const NO_PROGRESS_LOG: ProgressLog = { version: 1, texts: {}, weeks: {}, last: null, checks: [], open: null };

const DAY = /^\d{4}-\d{2}-\d{2}$/, ID = /^[\w.:-]{1,120}$/;
const isDay = (v: unknown): v is LocalDate => typeof v === "string" && DAY.test(v) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
const safeDay = (v: unknown): v is LocalDate => { try { return isDay(v); } catch { return false; } };
const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < 100_000;
const isPart = (v: unknown): v is readonly [number, number] => Array.isArray(v) && v.length === 2 && isCount(v[0]) && isCount(v[1]) && v[0] <= v[1];
const isDone = (v: unknown): v is DoneCount => !!v && typeof v === "object" && PROGRESS_STRANDS.every(s => isCount((v as Record<string, unknown>)[s]));
const done = (v: DoneCount): DoneCount => ({ reading: v.reading, listening: v.listening, writing: v.writing, speaking: v.speaking, grammar: v.grammar });
export const WEEKS_KEPT = 27, CHECKS_KEPT = 60;

/** A stored log; a damaged entry is dropped and the others stay. */
export function parseProgressLog(value: unknown): ProgressLog {
  const v = value as Partial<ProgressLog> | null;
  if (!v || typeof v !== "object" || v.version !== 1) return NO_PROGRESS_LOG;
  const entries = (x: unknown): [string, unknown][] => x && typeof x === "object" && !Array.isArray(x) ? Object.entries(x) : [];
  return {
    version: 1,
    texts: Object.fromEntries(entries(v.texts).filter(([id, m]) => ID.test(id) && Array.isArray(m) && m.length === 3 && isPart(m.slice(0, 2)) && m[1] > 0 && (m[2] === "" || safeDay(m[2])))) as Record<string, TextMark>,
    weeks: Object.fromEntries(entries(v.weeks).filter(([d, c]) => safeDay(d) && isDone(c)).map(([d, c]) => [d, done(c as DoneCount)])),
    last: isDone(v.last) ? done(v.last) : null,
    checks: (Array.isArray(v.checks) ? v.checks : []).filter(c => c && safeDay(c.day) && isPart(c.reading) && isPart(c.listening)).map(c => ({ day: c.day, reading: c.reading, listening: c.listening })).slice(-CHECKS_KEPT),
    open: v.open && safeDay(v.open.day) && Array.isArray(v.open.ids) && v.open.ids.length > 0 && v.open.ids.length <= CHECK_MOST * 2 && v.open.ids.every(i => typeof i === "string" && ID.test(i)) ? { day: v.open.day, ids: [...v.open.ids] } : null,
  };
}

/* ---------- keeping the log ---------- */
export function mondayOf(day: LocalDate): LocalDate {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
  return d.toISOString().slice(0, 10);
}
/** Is every answer this device knows from this week? Then the week began with nothing done. */
function begunThisWeek(state: LearnerState, monday: LocalDate): boolean {
  if (state.archivedDiagnosticIds?.length) return false;
  return [...state.diagnostics, ...state.attempts].every(x => localDate(new Date(x.completedAt)) >= monday);
}
/** Adds what the state shows and the log does not know yet. Returns the same object when nothing changed. */
export function noteProgress(log: ProgressLog, texts: readonly LabelledText[], state: LearnerState, count: DoneCount, today: LocalDate = localDate()): ProgressLog {
  const added: Record<string, TextMark> = {};
  for (const [id, r] of firstRuns(texts, state)) {
    const old = log.texts[id];
    if (!old || r.of > old[1]) added[id] = [r.right, r.of, old ? old[2] : r.day];        // a text answered in two sittings grows; its day stays
  }
  const monday = mondayOf(today), known = log.weeks[monday];
  const weeks = known ? log.weeks : Object.fromEntries(Object.entries({ ...log.weeks,
    [monday]: log.last ?? (begunThisWeek(state, monday) ? { reading: 0, listening: 0, writing: 0, speaking: 0, grammar: 0 } : done(count)) }).sort(([a], [b]) => a.localeCompare(b)).slice(-WEEKS_KEPT));
  const same = log.last && PROGRESS_STRANDS.every(s => log.last![s] === count[s]);
  return !Object.keys(added).length && known && same ? log : { ...log, texts: { ...log.texts, ...added }, weeks, last: done(count) };
}
export const sumDone = (c: DoneCount): number => PROGRESS_STRANDS.reduce((n, s) => n + c[s], 0);
/** Tasks finished in each of the last weeks, the oldest first; a week without a visit has none. */
export function weeksDone(log: ProgressLog, now: DoneCount, today: LocalDate = localDate(), n = 6): { monday: LocalDate; done: number }[] {
  const marks = Object.entries(log.weeks).sort(([a], [b]) => a.localeCompare(b)), monday = mondayOf(today);
  const out: { monday: LocalDate; done: number }[] = [];
  for (let m = monday; out.length < n && marks.length > 0 && m >= marks[0]![0]; m = plusLocalDays(new Date(`${m}T12:00:00`), -7)) {
    const at = marks.findIndex(([d]) => d === m), end = marks[at + 1]?.[1] ?? now;
    out.unshift({ monday: m, done: at < 0 ? 0 : Math.max(0, sumDone(end) - sumDone(marks[at]![1])) });
  }
  return out;
}

/* ---------- the level of the tasks a learner copes with ---------- */
export const LEVEL_TEXTS = 3, LEVEL_ANSWERS = 12, LEVEL_SHARE = 0.75;
/** From this many answers on the result is said without «попередньо»; the window never holds more texts than it needs for `LEVEL_WINDOW` answers. */
export const LEVEL_SURE = 20, LEVEL_WINDOW = 24;
export type BandState = "holds" | "not_yet" | "little";
export interface BandLook { band: LevelBand; right: number; of: number; texts: number; state: BandState; sure: boolean; /** Answers and texts still missing before anything can be said. */ needAnswers: number; needTexts: number }
export interface SkillLook {
  bands: BandLook[];
  /** The hardest difficulty that holds; null — none yet, or too few answers to say. */ level: LevelBand | null;
  sure: boolean;
  /** Where the next answers tell most. */ next: LevelBand;
  /** Something can already be said (a difficulty holds, or one clearly does not yet). */ known: boolean;
}

/** `asOf`: only what was answered by that day. */
export function skillLook(log: ProgressLog, texts: readonly LabelledText[], skill: KeyedSkill, asOf?: LocalDate): SkillLook {
  const order = new Map(Object.keys(log.texts).map((id, i) => [id, i]));
  const mine = texts.filter(t => t.label.skill === skill && log.texts[t.id] && (!asOf || log.texts[t.id]![2] <= asOf))
    .map(t => ({ band: levelBand(t.label.level), at: order.get(t.id)!, mark: log.texts[t.id]! }))
    .sort((a, b) => b.mark[2].localeCompare(a.mark[2]) || b.at - a.at);                     // the newest first
  const bands = LEVEL_BANDS.map((band): BandLook => {
    let right = 0, of = 0, n = 0;
    for (const t of mine) {
      if (t.band !== band) continue;
      if (of >= LEVEL_WINDOW && n >= LEVEL_TEXTS) break;
      right += t.mark[0]; of += t.mark[1]; n++;
    }
    const enough = n >= LEVEL_TEXTS && of >= LEVEL_ANSWERS;
    return { band, right, of, texts: n, state: !enough ? "little" : right / of >= LEVEL_SHARE ? "holds" : "not_yet", sure: of >= LEVEL_SURE, needAnswers: Math.max(0, LEVEL_ANSWERS - of), needTexts: Math.max(0, LEVEL_TEXTS - n) };
  });
  // From the easiest up: a difficulty with too few answers is passed over, the first one that does not hold ends the way.
  const stop = bands.findIndex(b => b.state === "not_yet"), reach = stop < 0 ? bands : bands.slice(0, stop);
  const top = reach.map(b => b.state).lastIndexOf("holds"), level = top < 0 ? null : bands[top]!;
  const between = bands.slice(top + 1, stop < 0 ? undefined : stop).filter(b => b.state === "little");
  // Nothing holds yet: below a miss the easier one; otherwise the one with most behind it, B1 when there is nothing at all.
  const next = level ? between[0]?.band ?? bands[Math.min(top + 1, bands.length - 1)]!.band
    : stop >= 0 ? between.at(-1)?.band ?? bands[stop]!.band
    : [...bands].sort((a, b) => b.of - a.of)[0]!.of > 0 ? [...bands].sort((a, b) => b.of - a.of)[0]!.band : "B1";
  return { bands, level: level?.band ?? null, sure: !!level?.sure, next, known: bands.some(b => b.state !== "little") };
}
export type LevelChange = "up" | "same" | "down" | "first" | null;
/** Against an earlier look: «first» — there was nothing to say then; null — there is nothing to say now. */
export function levelChange(now: SkillLook, before: SkillLook): LevelChange {
  if (!now.known) return null;
  if (!before.known) return "first";
  const at = (l: LevelBand | null) => l ? LEVEL_BANDS.indexOf(l) : -1, d = at(now.level) - at(before.level);
  return d > 0 ? "up" : d < 0 ? "down" : "same";
}
/** The level at the end of each of the last months, the newest («today») last; a month before the first dated answer is left out. */
export function levelMonths(log: ProgressLog, texts: readonly LabelledText[], skill: KeyedSkill, today: LocalDate = localDate(), n = 6): { until: LocalDate; look: SkillLook }[] {
  const mine = new Set(texts.filter(t => t.label.skill === skill).map(t => t.id));
  const first = Object.entries(log.texts).flatMap(([id, m]) => mine.has(id) && m[2] ? [m[2]] : []).sort()[0];
  if (!first) return [];
  const [y, m] = today.split("-").map(Number) as [number, number], out: LocalDate[] = [today];
  for (let k = 0; out.length < n; k++) out.unshift(new Date(Date.UTC(y, m - 1 - k, 0)).toISOString().slice(0, 10));
  return out.filter(d => d >= first).map(until => ({ until, look: skillLook(log, texts, skill, until) }));
}

/* ---------- the regular check ---------- */
export const CHECK_EVERY_DAYS = 14, CHECK_ANSWERS = 6, CHECK_TEXTS = 2;
/** Never more texts of one skill than this. */
export const CHECK_MOST = 5;
const sum = (ts: readonly CheckTask[]) => ts.reduce((n, t) => n + t.questions, 0);
export interface CheckTask { id: string; skill: KeyedSkill; band: LevelBand; questions: number; /** Taken first: a recording of a real person. */ first?: boolean }
export type CheckStatus = { state: "new"; skill: KeyedSkill; parts: 1 | 2 } | { state: "second"; skill: KeyedSkill; last: LocalDate; opens: LocalDate } | { state: "open" } | { state: "due" | "waiting"; last: LocalDate; opens: LocalDate };
/**
 * The first check comes in two parts, one skill each, because together they take half an hour (owner decision 30.12.2026):
 * reading, then listening, on the same day or later. `left`: the skills that still have a text or recording never met; a
 * part with nothing to take is no part. From then on one short check has both skills.
 */
export function checkStatus(log: ProgressLog, today: LocalDate = localDate(), left: readonly KeyedSkill[] = KEYED_SKILLS): CheckStatus {
  if (log.open) return { state: "open" };
  const last = log.checks.at(-1)?.day, parts = KEYED_SKILLS.filter(s => left.includes(s) && !log.checks.some(c => c[s][1] > 0)), part = parts[0];
  if (!last) return { state: "new", skill: part ?? KEYED_SKILLS[0]!, parts: parts.length > 1 ? 2 : 1 };
  const opens = plusLocalDays(new Date(`${last}T12:00:00`), CHECK_EVERY_DAYS);
  if (part && log.checks.length === 1) return { state: "second", skill: part, last, opens };
  return { state: opens <= today ? "due" : "waiting", last, opens };
}
/** Worth a word on Home: a check begun and left, or two weeks since the last one. */
export function checkWaits(log: ProgressLog, today: LocalDate = localDate()): boolean {
  const s = checkStatus(log, today);
  return s.state === "open" || s.state === "due" || s.state === "second" && s.opens <= today;
}
/**
 * The texts and recordings of the next check: never met before, at the difficulty where new answers tell most; when none is
 * left there, the nearest one. One skill after the other; a skill without a new task is left out. Where nothing can be said
 * yet, the check is longer: as many texts and answers as a level needs, so that the first check already tells something.
 */
export function planCheck(pool: readonly CheckTask[], look: Readonly<Record<KeyedSkill, SkillLook>>, met: ReadonlySet<string>, turn: number, skills: readonly KeyedSkill[] = KEYED_SKILLS): string[] {
  return skills.flatMap(skill => {
    const want = LEVEL_BANDS.indexOf(look[skill].next), far = (t: CheckTask) => Math.abs(LEVEL_BANDS.indexOf(t.band) - want);
    const left = pool.filter(t => t.skill === skill && !met.has(t.id)), near = Math.min(...left.map(far));
    const here = left.filter(t => far(t) === near), people = here.filter(t => t.first), need = look[skill].bands.find(b => b.band === look[skill].next)!;
    const texts = look[skill].known ? CHECK_TEXTS : Math.min(CHECK_MOST, Math.max(CHECK_TEXTS, need.needTexts)), answers = look[skill].known ? CHECK_ANSWERS : Math.max(CHECK_ANSWERS, need.needAnswers);
    const of = people.length >= texts ? people : [...people, ...here.filter(t => !t.first)];
    const out: CheckTask[] = [];
    for (let k = 0; k < of.length && out.length < CHECK_MOST && (!look[skill].known ? out.length < texts || sum(out) < answers : out.length < texts && sum(out) < answers); k++) out.push(of[(turn * CHECK_TEXTS + k) % of.length]!);
    return out.map(t => t.id);
  });
}
export const openCheck = (log: ProgressLog, ids: readonly string[], today: LocalDate = localDate()): ProgressLog => ids.length ? { ...log, open: { day: today, ids: [...ids] } } : log;
export function finishCheck(log: ProgressLog, right: Pick<CheckMark, "reading" | "listening">, today: LocalDate = localDate()): ProgressLog {
  if (!log.open) return log;
  return { ...log, open: null, checks: [...log.checks, { day: today, reading: right.reading, listening: right.listening }].slice(-CHECKS_KEPT) };
}
