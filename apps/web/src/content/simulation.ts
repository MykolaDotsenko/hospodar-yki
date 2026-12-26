/**
 * The three ready formats of «Симуляція YKI» (EXAM-PILLAR-01/04, TZ-EXAM-07/13/14): a full one (68 questions on texts and
 * recordings; an hour to read, an hour to write and 45 minutes to listen, as the official practice tests say of the real test), a middle one with the same kinds of task and its own times, and a short
 * one (a mini set, no clock). Which tasks: a set of that size the learner has not seen
 * for these parts; when none is left, the one seen longest ago, and the screen says that it is a repeat.
 */
import { NAME_SECONDS, listeningMinutes, listeningSeconds, partVolume, preferredBlueprint, RUN_MINUTES, RUN_ORDER, runChoices, setStatuses, simulationChoices, simulationMinutes, usesUpRetest, type ExamSkill, type PracticeChoices, type PrepAttempt } from "@hospodar/domain";
import { audioSecondsFor, itemsFor } from "./exam.ts";
import { hearingPartsFor } from "./examHearing.ts";
import { examBlueprints, setSizeOf, type SetSize } from "./examSets.ts";

export interface ReadyPart { skill: ExamSkill; tasks: number; minutes: number }
export interface ReadyFormat {
  size: SetSize; blueprintId: string; title: string; tasks: number;
  /** Practice minutes of each part; in the short format they only say how long it roughly takes. */
  parts: ReadyPart[]; total: number; timed: boolean;
  seen: ExamSkill[]; spendsRetest: boolean; choices: PracticeChoices;
}
const lastUse = (history: readonly PrepAttempt[], id: string) => history.filter(h => h.blueprintId === id).map(h => h.finishedAt).sort().at(-1) ?? "";

export function readyFormats(history: readonly PrepAttempt[], skills: readonly ExamSkill[], today: string): ReadyFormat[] {
  const all = examBlueprints.map(b => b.id);
  return (["full", "large", "mini"] as const).flatMap(size => {
    const ids = all.filter(id => setSizeOf(id) === size);
    const id = preferredBlueprint(history, ids, skills) ?? [...ids].sort((a, b) => lastUse(history, a).localeCompare(lastUse(history, b)))[0];
    if (!id) return [];
    const items = itemsFor(id, [...skills]);
    const timed = size !== "mini";
    const parts = (timed ? RUN_ORDER.filter(k => skills.includes(k)) : skills).map(skill => {
      const v = partVolume(items, skill, audioSecondsFor);
      return { skill, tasks: v.tasks, minutes: !timed ? simulationMinutes(skill, v)
        : skill === "listening" ? listeningMinutes(listeningSeconds(items, audioSecondsFor, hearingPartsFor), size === "full") : skill === "speaking" ? Math.ceil((v.speakSeconds + 2 * NAME_SECONDS) / 60)
        : skill === "writing" ? RUN_MINUTES.writing : simulationMinutes(skill, v) };
    });
    const clock = (skill: ExamSkill) => parts.find(p => p.skill === skill)?.minutes;
    return [{ size, blueprintId: id, title: examBlueprints.find(b => b.id === id)!.title_uk, tasks: items.length, parts, total: parts.reduce((n, p) => n + p.minutes, 0), timed,
      seen: setStatuses(history, [id], skills)[0]!.seen.filter(k => skills.includes(k)), spendsRetest: usesUpRetest(history, all, id, skills, today),
      choices: timed ? runChoices({ reading: clock("reading"), writing: clock("writing"), listening: clock("listening") }) : simulationChoices(null) }];
  });
}
