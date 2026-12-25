/**
 * Whose turn it is among reading, listening, writing and speaking (LEARN-01, AC-02, UX-06): one order for «Сьогодні» and for the
 * new part of a session plan, from what the learner really did, with its reason and its numbers.
 *
 *  1. a skill never practised;
 *  2. a weaker one: of its last twelve checked first answers (eight at least) fewer than six in ten were right. Only reading and
 *     listening are checked, so only they can be weaker; it leads unless the skill practised last was itself a weaker one –
 *     so a weak spot never pushes writing and speaking out;
 *  3. the one practised on the fewest days of the last four weeks, then the one left longest ago, then the exam's order.
 *
 * Days, not answers: one recording saves six answers and one letter saves one, so counting answers always made writing the
 * «least practised». Writing and speaking stay ungraded; nothing here is a level. The thresholds are editorial, not measured.
 */
import { localDate, type LearnerState, type LocalDate } from "./learner.ts";
import { YKI_SKILLS, type YkiSkill } from "./places.ts";

export const TURN_DAYS = 28, WEAKER_OF = 12, WEAKER_LEAST = 8, WEAKER_BELOW = 0.6;
export type TurnReason = "never_practised" | "weaker" | "least_practised";
/** `days`: days of practice in the last four weeks; `right` of `of`: its latest checked first answers. */
export interface SkillTurn { skill: YkiSkill; reason: TurnReason; days: number; right: number; of: number }
type Known = Pick<LearnerState, "diagnostics" | "archivedSkillStartDates" | "archivedFirstDiagnostics">;

export function skillTurns(state: Known, today: LocalDate, among: readonly YkiSkill[] = YKI_SKILLS): SkillTurn[] {
  const from = localDate(new Date(new Date(`${today}T12:00:00`).getTime() - (TURN_DAYS - 1) * 86_400_000));
  const of = YKI_SKILLS.map(skill => {
    const own = (state.diagnostics ?? []).filter(d => d.skill === skill && !Number.isNaN(Date.parse(d.completedAt)));
    const last = own.reduce((t, d) => Math.max(t, Date.parse(d.completedAt)), 0);
    const days = new Set(own.map(d => localDate(new Date(d.completedAt))).filter(d => d >= from && d <= today)).size;
    const checked = own.filter(d => d.status === "scored").slice(-WEAKER_OF), right = checked.filter(d => d.correct === true).length;
    const met = own.length > 0 || !!state.archivedSkillStartDates?.[skill] || (state.archivedFirstDiagnostics ?? []).some(e => e.skill === skill);
    return { skill, days, right, of: checked.length, last, met, weak: checked.length >= WEAKER_LEAST && right / checked.length < WEAKER_BELOW };
  });
  const latest = of.reduce((a, b) => (b.last > a.last ? b : a)), leads = !latest.weak;
  const rank = (s: typeof of[number]) => (!s.met ? 0 : s.weak && leads ? 1 : 2);
  return of.filter(s => among.includes(s.skill))
    .sort((a, b) => rank(a) - rank(b) || (rank(a) === 1 ? a.right / a.of - b.right / b.of : 0) || a.days - b.days || a.last - b.last || YKI_SKILLS.indexOf(a.skill) - YKI_SKILLS.indexOf(b.skill))
    .map(s => ({ skill: s.skill, reason: (["never_practised", "weaker", "least_practised"] as const)[rank(s)]!, days: s.days, right: s.right, of: s.of }));
}
