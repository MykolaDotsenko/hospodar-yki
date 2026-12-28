/**
 * «Слабкі місця» of the preparation (yki-constructive-alignment, error-bottleneck-deliberate, EXAM-PILLAR-06, TZ-EXAM-16):
 * which kind of question or which side of the own text cost points, what was done about it since, and when it is over.
 * Pure and deterministic; research/yki/26 §7.
 *
 *  - a place comes from the latest simulation that asked enough about it, or from the latest first answers in the
 *    exercises. The later of the two stands: a newer simulation without the trouble takes the place off the list;
 *  - only NEW tasks of the kinds that train it count, and only those finished after it was seen. One good task is not
 *    enough: the place rests for a week and comes back once more with another new task, because the same day shows what was
 *    just explained, not what stayed. A new task that goes badly starts the week again;
 *  - writing and speaking exercises have no key, so there a finished task counts as done, never as good. What the learner
 *    sees in the own answers of a simulation is their own view, and only their next look at it can say more;
 *  - it orders the exercises and names the reason. It locks nothing, and it is no level, percentage or forecast: a
 *    simulation has only a few questions of a kind, so the screen calls it a hint where to look.
 */
import type { QuestionFocus, WeakFocus, WeakSpot } from "./examReport.ts";
import { PART_LOOKS } from "./examReport.ts";
import { localDate, plusLocalDays, type LocalDate } from "./learner.ts";
import { YKI_SKILLS, type YkiSkill } from "./places.ts";

/** Days until a place that went well comes back, and new tasks of one place in a day (then the other parts have their turn). */
export const WEAK_RETURNS = 7, WEAK_A_DAY = 2;
/** The latest first answers of one kind of question that are looked at, and the fewest that say anything. */
export const WEAK_WINDOW = 8, WEAK_LEAST = 5;

const KEYED: readonly QuestionFocus[] = ["statement", "reason", "detail", "opinion", "content"];
const productive = (s: YkiSkill): s is "writing" | "speaking" => s === "writing" || s === "speaking";
const known = (skill: unknown, focus: unknown): boolean => YKI_SKILLS.includes(skill as YkiSkill) &&
  (productive(skill as YkiSkill) ? focus === "points" || (PART_LOOKS[skill as "writing" | "speaking"] as readonly unknown[]).includes(focus) : KEYED.includes(focus as QuestionFocus));
/** Counts kept with a finished simulation, as they may be used: damaged ones are dropped, never guessed. */
export function focusCountsOf(raw: unknown): WeakSpot[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw.flatMap((x: Partial<WeakSpot> | null) => {
    if (!x || typeof x !== "object" || !known(x.skill, x.focus) || !Number.isInteger(x.missed) || !Number.isInteger(x.of) || x.missed! < 0 || x.of! < 1 || x.missed! > x.of! || seen.has(`${x.skill}:${x.focus}`)) return [];
    seen.add(`${x.skill}:${x.focus}`);
    return [{ skill: x.skill!, focus: x.focus!, missed: x.missed!, of: x.of! }];
  });
}

/** A finished simulation: when, and its counts by kind of question. */
export interface SimulationLook { finishedAt: string; counts: readonly WeakSpot[] }
/** A first answer to a keyed question of an exercise. */
export interface FocusAnswer { skill: "reading" | "listening"; focus: QuestionFocus; right: boolean; at: string }
/** A new task finished for the first time. `good`: its first answers; null: it has no key. */
export interface NewTask { at: string; good: boolean | null }

export interface WeakPlace extends WeakSpot {
  from: "simulation" | "exercises"; /** The day it was seen last. */ on: LocalDate;
  /** `new`: nothing has gone well since. `back`: a week has passed after a task that did. `rests`: not today; it returns on `returns`. */
  state: "new" | "back" | "rests"; returns: LocalDate | null;
  /** New tasks finished since it was seen, and those of today. */ done: number; today: number;
}

/** Did a new task go well: at most a third of its first answers were wrong. */
export const wentWell = (right: number, of: number): boolean => of > 0 && (of - right) * 3 <= of;
/** Enough asked, and enough of it missed. In the own answers one gap out of four is worth a look: there is no luck in it. */
const weakIn = (s: WeakSpot): boolean => productive(s.skill) ? s.missed > 0 && s.missed * 4 >= s.of : s.missed >= 2 && s.missed * 3 >= s.of;
const asksEnough = (s: WeakSpot): boolean => s.of >= (productive(s.skill) ? 1 : 2);

interface Seen { spot: WeakSpot; at: string; from: WeakPlace["from"] }
/** The latest five to eight answers of this kind with half or more of them wrong, seen on the last wrong one; null: there are none, or the latest eight are all right. */
function fromExercises(answers: readonly FocusAnswer[]): Omit<Seen, "from"> | null {
  if (answers.slice(-WEAK_WINDOW).every(a => a.right)) return null;
  for (let i = answers.length - 1; i >= Math.max(WEAK_LEAST - 1, answers.length - WEAK_WINDOW); i--) {
    const latest = answers.slice(Math.max(0, i + 1 - WEAK_WINDOW), i + 1), wrong = latest.filter(a => !a.right);
    if (wrong.length * 2 >= latest.length) return { spot: { skill: answers[i]!.skill, focus: answers[i]!.focus, missed: wrong.length, of: latest.length }, at: wrong[wrong.length - 1]!.at };
  }
  return null;
}
const time = (at: string) => Date.parse(at);
const dayOf = (at: string): LocalDate => localDate(new Date(at));
const after = (day: LocalDate, days: number): LocalDate => { const [y, m, d] = day.split("-").map(Number) as [number, number, number]; return plusLocalDays(new Date(y, m - 1, d, 12), days); };

/** Where one place stands after the new tasks since; null: it is over. */
function standing({ spot, at, from }: Seen, tasks: readonly NewTask[], today: LocalDate): WeakPlace | null {
  const since = tasks.filter(t => time(t.at) > time(at) && dayOf(t.at) <= today).sort((a, b) => time(a.at) - time(b.at));
  let well: LocalDate | null = null;
  for (const t of since) {
    const day = dayOf(t.at);
    if (t.good === false) well = null;
    else if (well === null) well = day;
    else if (day >= after(well, WEAK_RETURNS)) return null;
  }
  const now = since.filter(t => dayOf(t.at) === today).length, returns = well !== null ? after(well, WEAK_RETURNS) : now >= WEAK_A_DAY ? after(today, 1) : null;
  return { ...spot, from, on: dayOf(at), done: since.length, today: now, state: returns !== null && returns > today ? "rests" : well !== null ? "back" : "new", returns: returns !== null && returns > today ? returns : null };
}

/**
 * Every place that is not over: those to take today first (what came back, then the one missed most), then those that rest.
 * `tasks`: the new tasks finished in the exercises that train this place.
 */
export function weakPlaces(simulations: readonly SimulationLook[], answers: readonly FocusAnswer[], tasks: (skill: YkiSkill, focus: WeakFocus) => readonly NewTask[], today: LocalDate): WeakPlace[] {
  const sims = simulations.filter(s => !Number.isNaN(time(s.finishedAt))).sort((a, b) => time(b.finishedAt) - time(a.finishedAt)), out: WeakPlace[] = [];
  const sorted = answers.filter(a => !Number.isNaN(time(a.at))).sort((a, b) => time(a.at) - time(b.at));
  for (const skill of YKI_SKILLS) for (const focus of productive(skill) ? ["points", ...PART_LOOKS[skill]] as WeakFocus[] : KEYED) {
    const same = (s: { skill: string; focus: string }) => s.skill === skill && s.focus === focus;
    const sim = sims.flatMap(s => { const spot = s.counts.find(same); return spot && asksEnough(spot) ? [{ spot, at: s.finishedAt }] : []; })[0];
    const own = productive(skill) ? null : fromExercises(sorted.filter(same));
    const seen: Seen | null = own && (!sim || time(own.at) > time(sim.at)) ? { ...own, from: "exercises" } : sim && weakIn(sim.spot) ? { ...sim, from: "simulation" } : null;
    const place = seen && standing(seen, tasks(skill, focus), today);
    if (place) out.push(place);
  }
  const turn = { back: 0, new: 1, rests: 2 };
  return out.sort((a, b) => turn[a.state] - turn[b.state] || (a.returns ?? "").localeCompare(b.returns ?? "") || b.missed - a.missed || b.missed / b.of - a.missed / a.of || YKI_SKILLS.indexOf(a.skill) - YKI_SKILLS.indexOf(b.skill));
}
/** The place that chooses the part of the day: not one that has had its task today, so that the other parts have their turn. */
export const weakLead = (places: readonly WeakPlace[], parts: readonly YkiSkill[]): WeakPlace | null =>
  places.find(p => p.state !== "rests" && p.today === 0 && parts.includes(p.skill)) ?? null;
