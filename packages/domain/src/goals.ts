/**
 * The learner's own goals and the first run (docs/29 stage 3, code queue 8; MOT-02 the learner chooses a real Finnish goal;
 * MOT-11 a plan is stored only on the learner's explicit action and can be edited or erased; R08-MOT §3 onboarding asks
 * what the learner genuinely needs to do in Finnish).
 *
 * A goal is a life place of «Моє господарство» (housing, work, health…) or passing the YKI exam. Goals are optional and
 * only steer which new task comes first among tasks the R06 ranker scores alike: a +2 topic preference, smaller than
 * the balance for one saved answer, so the four skills keep equal opportunity. Never a filter, never a level. Nothing
 * here asks for or stores a level, an age, a country of origin or any other personal attribute.
 *
 * The record also says that the learner has seen the first-run screen, so it is shown once: a learner with no saved
 * evidence and no record sees it; anyone who has saved anything never does.
 */
import { COURSE_STAGES, type CourseStageId } from "./course.ts";
import { examPlanOf, type ExamPlan } from "./examPlan.ts";
import type { LearnerState } from "./learner.ts";
import { PLACE_IDS, YKI_SKILLS, type PlaceId, type YkiSkill } from "./places.ts";

export const LEARNER_GOAL_IDS = Object.freeze([...PLACE_IDS, "yki"] as const);
export type LearnerGoal = typeof LEARNER_GOAL_IDS[number];
export interface GoalRecord {
  version: 1;
  /** In the fixed order of LEARNER_GOAL_IDS, without duplicates; may be empty (seen, nothing chosen). */
  goals: LearnerGoal[];
  /** Local date the learner closed the first-run screen. */
  seen: string;
  /**
   * «Фокус навчання» (MODE-05, LEARN-03): the one skill whose new tasks come first on Home and in a new session plan,
   * chosen and changed only by the learner. Absent = all four skills in turn (recommended, MODE-02). Reviews and the
   * delayed checks of every skill come as before; no answer is ever hidden or lost by a change (LEARN-14, AC-09).
   */
  focus?: YkiSkill;
  /** The same choice for two or three skills (MODE-02): new tasks come from these, in turn. Never together with `focus`. */
  mix?: YkiSkill[];
  /**
   * «Курс за темами» (LEARN-02, course.ts): `on` — new tasks on Home and in a session plan come from the course (then there
   * is no skill focus); `at` — the unit the learner chose to go from, or null before they chose one. The place in the course
   * is kept when another focus is chosen, so coming back to the course continues where it was.
   */
  course?: { on: boolean; at: string | null };
  /** «Путівник» (guide.ts): `on` — the route leads the new tasks (then neither the course nor a skill focus does); `from` — the stage the learner starts at, kept when something else is chosen. */
  guide?: GuideChoice;
  /** «Підготовка до YKI» (examPlan.ts): the exam day and the parts the learner takes; no key when nothing was chosen. */
  exam?: ExamPlan;
}
/** «Фокус навчання» as the learner sets it: one skill, the course, or (both empty) all four skills in turn. */
export interface CourseChoice { on: boolean; at: string | null }
export interface GuideChoice { on: boolean; from: CourseStageId }

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ordered = (goals: readonly unknown[]): LearnerGoal[] =>
  LEARNER_GOAL_IDS.filter(g => goals.includes(g));

/** Tolerant reader: unknown goals are dropped, a damaged record reads as "no record" (the welcome shows again). */
export function parseGoalRecord(raw: unknown): GoalRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as { version?: unknown; goals?: unknown; seen?: unknown };
  if (r.version !== 1 || !Array.isArray(r.goals) || typeof r.seen !== "string" || !DATE.test(r.seen)) return null;
  return { version: 1, goals: ordered(r.goals), seen: r.seen, ...routeOf((r as { focus?: unknown }).focus ?? (r as { mix?: unknown }).mix, (r as { course?: unknown }).course, (r as { guide?: unknown }).guide), ...examOf((r as { exam?: unknown }).exam) };
}

/** A focus is one of the four YKI skills or a list of two or three of them; anything else — all four and none included — reads as «all four» (tolerant, never throws). */
const focusOf = (focus: unknown): { focus?: YkiSkill; mix?: YkiSkill[] } => {
  const chosen = YKI_SKILLS.filter(s => Array.isArray(focus) ? focus.includes(s) : s === focus);
  return chosen.length === 1 ? { focus: chosen[0]! } : chosen.length === 2 || chosen.length === 3 ? { mix: chosen } : {};
};

const UNIT = /^course-[a-z0-9]{1,12}-[a-z]{1,20}$/;
/** The course part of a stored record; anything unreadable reads as «no course». A unit this build does not know is handled by the course itself. */
const courseOf = (raw: unknown): { course?: CourseChoice } => {
  if (!raw || typeof raw !== "object") return {};
  const c = raw as { on?: unknown; at?: unknown };
  const at = typeof c.at === "string" && UNIT.test(c.at) ? c.at : null;
  return c.on === true || at ? { course: { on: c.on === true, at } } : {};
};
const guideOf = (raw: unknown): { guide?: GuideChoice } => {
  if (!raw || typeof raw !== "object") return {};
  const g = raw as { on?: unknown; from?: unknown }, from = COURSE_STAGES.find(s => s === g.from);
  return from ? { guide: { on: g.on === true, from } } : {};
};
/** One thing leads the new tasks: the guide, else the course, else a skill focus. The place in the course is kept beside the guide. */
const routeOf = (focus: unknown, course: unknown, guide: unknown): Pick<GoalRecord, "focus" | "mix" | "course" | "guide"> => {
  const c = courseOf(course), g = guideOf(guide);
  if (g.guide?.on) return { ...(c.course?.at ? { course: { on: false, at: c.course.at } } : {}), ...g };
  return c.course?.on ? { ...c, ...g } : { ...focusOf(focus), ...c, ...g };
};

const examOf = (raw: unknown): { exam?: ExamPlan } => { const exam = examPlanOf(raw); return exam ? { exam } : {}; };

export function goalRecord(goals: readonly unknown[], today: string, focus: unknown = null, course: unknown = null, exam: unknown = null, guide: unknown = null): GoalRecord {
  if (!DATE.test(today)) throw new TypeError("Invalid local date");
  return { version: 1, goals: ordered(goals), seen: today, ...routeOf(focus, course, guide), ...examOf(exam) };
}

/** The course the learner follows (its chosen unit, null before one is chosen), or null when the course does not lead. */
export const followedCourse = (record: GoalRecord | null): { at: string | null } | null => record?.course?.on ? { at: record.course.at } : null;

/** The stage the guide starts at while it leads the new tasks, or null. */
export const followedGuide = (record: GoalRecord | null): CourseStageId | null => record?.guide?.on ? record.guide.from : null;

/** The learner's chosen skill focus, or null for all four skills in turn. */
export const focusSkill = (record: GoalRecord | null): YkiSkill | null => record?.focus ?? null;

/** The two or three skills the learner chose to mix, or null: one skill, the course or all four lead then. */
export const focusMix = (record: GoalRecord | null): readonly YkiSkill[] | null => record?.mix ?? null;
/** The stored choice of skills as goalRecord takes it, so a change of something else in the record keeps it. */
export const focusChoice = (record: GoalRecord | null): YkiSkill | readonly YkiSkill[] | null => record?.focus ?? record?.mix ?? null;

/** The life places among the goals (YKI is a goal, not a place). */
export const goalPlaces = (record: GoalRecord | null): PlaceId[] =>
  (record?.goals ?? []).filter((g): g is PlaceId => g !== "yki");

/** The first run is for a learner who has saved nothing yet and has not closed it before. Answers that left the recent
 *  history (the archive) count: a learner whose old progress was restored is not new, and needs the way to «Мій прогрес». */
export function shouldWelcome(state: Pick<LearnerState, "attempts" | "diagnostics" | "retention" | "archivedDiagnosticIds"> | null, record: GoalRecord | null): boolean {
  if (!state || record) return false;
  return (state.attempts?.length ?? 0) === 0 && (state.diagnostics?.length ?? 0) === 0 && (state.retention?.length ?? 0) === 0
    && (state.archivedDiagnosticIds?.length ?? 0) === 0;
}
