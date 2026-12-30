/** «Путівник» over the content of this build (domain guide.ts): rules, whole sentences and the themes of the course. Light: no word bank here. */
import { followedGuide, goalPlaces, guideNow, localDate, type CourseStageId, type GoalRecord, type GuideBank, type GuideMove, type GuideNow, type LearnerState } from "@hospodar/domain";
import { courseUnits } from "./course.ts";
import { ruleNames } from "./grammarRules.ts";
import { sentenceSetNames } from "./sentenceSets.ts";

export const guideBank: GuideBank = { rules: ruleNames, sentences: sentenceSetNames, units: courseUnits };
export const guideAt = (from: CourseStageId, state: LearnerState, goals: GoalRecord | null): GuideNow => guideNow(from, guideBank, state, goalPlaces(goals), localDate());
/** The route while the learner follows it, or null. */
export const guideToday = (state: LearnerState, goals: GoalRecord | null): GuideNow | null => { const from = followedGuide(goals); return from ? guideAt(from, state, goals) : null; };
/** The Ukrainian name of a rule or a set of sentences the guide points at. */
export const guideTitle = (m: Exclude<GuideMove, { strand: "themes" }>): string =>
  (m.strand === "rules" ? ruleNames.find(r => r.id === m.id)?.title_uk : sentenceSetNames.find(s => s.id === m.id)?.title_uk) ?? "";
