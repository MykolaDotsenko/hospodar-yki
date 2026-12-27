/**
 * Every sentence the simulation can show before an attempt starts, and every sentence that leads its listening and speaking:
 * the list its voice must know. Only for the test of the recordings and for scripts/list_exam_voice.mjs; no screen loads it.
 */
import { examInstructions, inRunOrder, PART_BEGINS, PART_MINUTES_OPTIONS, PRACTICE_LIMITS_MINUTES, resolveExamRules, RUN_CUES, speakingWindows, type ExamSkill, type PracticeChoices } from "@hospodar/domain";
import { examBlueprints, itemsFor } from "./exam.ts";
import { examProfiles } from "./examProfiles.ts";
import { instructionsSaid, partSaid } from "./examVoice.ts";
import { readyFormats } from "./simulation.ts";
import { SKILL_FI } from "../ui/MissionChrome.tsx";

const SKILLS: ExamSkill[] = ["reading", "listening", "writing", "speaking"];
const subsets = Array.from({ length: 15 }, (_, m) => SKILLS.filter((_, i) => (m + 1) >> i & 1));
/** Every sentence any attempt of the app can show before it starts: each set, each choice of parts, each time and rule on offer. */
export function everySentence(): Set<string> {
  const said = new Set<string>([...Object.values(RUN_CUES), ...Object.values(PART_BEGINS)]);
  const add = (id: string, skills: ExamSkill[], minutes: number, choices: PracticeChoices | null) => {
    const items = itemsFor(id, skills);
    if (!items.length) return;
    for (const profile of [null, ...examProfiles]) {
      const rules = resolveExamRules(profile, choices);
      const data = examInstructions({ items: choices?.likeExam ? inRunOrder(items) : items, rules, minutes, windows: speakingWindows(profile) });
      for (const s of instructionsSaid(data, p => SKILL_FI[p.skill])) said.add(s);
      for (const p of data.parts) for (const s of partSaid(p, null)) said.add(s);
    }
  };
  for (const skills of subsets) {
    // The run of every set, whatever was taken before: each full and middle set is offered in its turn.
    for (const b of examBlueprints) {
      const others = examBlueprints.filter(x => x.id !== b.id).map(x => ({ attemptId: x.id, blueprintId: x.id, finishedAt: "2026-12-01T10:00:00.000Z", skills: SKILLS }));
      for (const f of readyFormats(others as never, skills, "2026-12-27")) add(f.blueprintId, skills, 0, f.choices);
      for (const [plays, backAllowed, lock, review] of [["unlimited", true, false, true], [1, false, true, false], [2, true, true, true], [2, false, false, false]] as const)
        for (const [i, minutes] of PRACTICE_LIMITS_MINUTES.entries()) add(b.id, skills, minutes, { plays, backAllowed, reviewScreen: review, sectionLock: lock, speakingForward: true, ...(i % 2 ? { partMinutes: { [skills[0]!]: PART_MINUTES_OPTIONS[0] } } : {}) } as PracticeChoices);
    }
  }
  for (const m of PART_MINUTES_OPTIONS) said.add(`Aikaa on ${m} minuuttia.`);
  return said;
}
