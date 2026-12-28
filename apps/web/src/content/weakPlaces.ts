/**
 * «Слабкі місця» of the preparation (domain weakPlaces.ts): where they are read from, and which new task comes next for
 * each. The counts by kind of question stand with the finished simulation in the exam's own store; the answers themselves
 * are not read here, and nothing of a simulation is written into the learning data (ExamCheckpoint ≠ FirstAttemptEvent).
 */
import { courseTaskDone, focusCountsOf, keyedFirstAnswers, lastDays, localDate, questionFocus, weakPlaces, wentWell, type ExamPlan, type FocusAnswer, type LearnerState, type NewTask, type PartStep, type PartStepProgress,
  type QuestionFocus, type WeakFocus, type WeakPlace, type YkiSkill } from "@hospodar/domain";
import type { ExamHistoryRecord } from "../storage/examRepository.ts";
import { firstScore } from "./courseMore.ts";
import { listeningLessons } from "./listening.ts";
import { longTexts } from "./longTexts.ts";
import { readingItems } from "./reading.ts";
import { HELP } from "./weakHelp.ts";
import { partSteps, partTarget, ykiPart, type PartTarget } from "./ykiParts.ts";

type Question = { id: string; type?: string; kind?: string; prompt_fi?: string; statement_fi?: string };
const banks: readonly (readonly ["reading" | "listening", readonly { id: string; questions: readonly Question[] }[]])[] = [["reading", readingItems], ["reading", longTexts], ["listening", listeningLessons]];
/** What each keyed question of the exercises asks for, read from its question word in the same way as in a simulation. */
const asks = new Map<string, { skill: "reading" | "listening"; focus: QuestionFocus }>(), ofTask = new Map<string, readonly string[]>();
for (const [skill, items] of banks) for (const i of items) {
  ofTask.set(i.id, i.questions.map(q => q.id));
  for (const q of i.questions) asks.set(q.id, { skill, focus: questionFocus({ kind: q.type === "true_false" ? "boolean" : "choice", prompt: q.prompt_fi ?? q.statement_fi ?? "" }) });
}
const asking = (task: string, focus: WeakFocus): string[] => (ofTask.get(task) ?? []).filter(q => asks.get(q)!.focus === focus);
/** Fewer questions of a kind than this in one task: the whole task says more than they do. */
const OWN_QUESTIONS = 2;

export const focusOfQuestion = (id: string) => asks.get(id) ?? null;
const stepsFor = (skill: YkiSkill, focus: WeakFocus): readonly PartStep[] => (HELP[skill][focus]?.kinds ?? []).flatMap(k => partSteps(skill).find(s => s.id === k) ?? []);
type Task = PartStep["tasks"][number];
/** When a task was finished for the first time; null: not yet, or that record has left the recent history. */
function firstDone(t: Task, state: LearnerState): string | null {
  const matches = (id: string) => id === t.evidence || id.startsWith(`${t.evidence}-`);
  const runs = t.store === "cards" ? state.attempts.filter(a => a.taskId === t.evidence) : state.diagnostics.filter(d => matches(d.taskId));
  if (!runs.length || (t.store === "cards" ? runs.length < (state.cards[t.evidence]?.reviews ?? 0) : (state.archivedDiagnosticIds ?? []).some(matches))) return null;
  return runs.map(r => r.completedAt).sort()[0]!;
}

/** The places that are not over, with the next new task of each; empty while the learner has shown none. */
export interface WeakRow extends WeakPlace { step: string | null; task: string | null }
export function weakRows(state: LearnerState, history: readonly Pick<ExamHistoryRecord, "finishedAt" | "focus">[] | null, today: string, progress: (skill: YkiSkill) => readonly PartStepProgress[]): WeakRow[] {
  const answered = keyedFirstAnswers(state);
  const answers = state.diagnostics.flatMap((d): FocusAnswer[] => { const q = d.status === "scored" ? asks.get(d.taskId) : undefined; return q ? [{ ...q, right: d.correct === true, at: d.completedAt }] : []; });
  const good = (t: Task, skill: YkiSkill, focus: WeakFocus): boolean | null => {
    const own = asking(t.id, focus).flatMap(q => answered.has(q) ? [answered.get(q)!] : []);
    if (own.length >= OWN_QUESTIONS) return wentWell(own.filter(Boolean).length, own.length);
    const all = skill === "reading" || skill === "listening" ? firstScore(t.id, state) : null;
    return all && wentWell(all.right, all.of);
  };
  const done = (step: PartStep, skill: YkiSkill, focus: WeakFocus): NewTask[] => step.tasks.flatMap(t => {
    const at = firstDone(t, state), g = at === null ? null : good(t, skill, focus);
    return at === null || (g === null && (skill === "reading" || skill === "listening")) ? [] : [{ at, good: g }];     // a keyed skill without a known first answer says nothing
  });
  const places = weakPlaces((history ?? []).map(h => ({ finishedAt: h.finishedAt, counts: focusCountsOf(h.focus) })), answers,
    (skill, focus) => ykiPart(skill) ? stepsFor(skill, focus).flatMap(s => done(s, skill, focus)) : [], today);
  return places.filter(p => ykiPart(p.skill)).map(p => {
    // The kinds that train it in turn: the one with the fewest tasks since, the best one first when they are equal.
    const open = stepsFor(p.skill, p.focus).flatMap(s => progress(p.skill).some(x => x.id === s.id && x.done < x.total) ? [{ s, since: done(s, p.skill, p.focus).filter(t => localDate(new Date(t.at)) >= p.on).length }] : []);
    const pick = open.sort((a, b) => a.since - b.since)[0]?.s;
    const left = pick ? pick.tasks.filter(t => !courseTaskDone(t, state).done) : [];
    return { ...p, step: pick?.id ?? null, task: (left.find(t => asking(t.id, p.focus).length >= OWN_QUESTIONS) ?? left[0])?.id ?? null };
  });
}
/** In the last days before the exam nothing new is offered; then a place is only something to keep in mind. */
export const weakTarget = (w: WeakRow, plan: ExamPlan | null | undefined, today: string): PartTarget | null => lastDays(plan, today) || w.state === "rests" || !w.step || !w.task ? null : partTarget(w.step, w.task);
