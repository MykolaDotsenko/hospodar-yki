import { createContext } from "react";
import type { LearnerState, StudyWord } from "@hospodar/domain";

export type OwnTexts = Pick<LearnerState, "diagnostics">;
/** The learner's own saved texts, for the exercises that look at a new draft (LEARN only; no exam screen reads it). */
export const OwnTextsContext = createContext<OwnTexts | null>(null);
/** The words of «Мій словник», for the own texts of LEARN: what to use before writing and what was used after. */
export const OwnWordsContext = createContext<readonly StudyWord[]>([]);
