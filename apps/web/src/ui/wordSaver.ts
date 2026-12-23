import { createContext } from "react";
import type { OwnWordInput, StudyWord } from "@hospodar/domain";

/**
 * «Мій словник» for a word whose meaning the learner has just opened (GlossBox): one tap keeps it with its sentence.
 * The app provides it on LEARN screens; without it (a reviewer's preview) the box shows no button.
 */
export interface WordSaver { words: readonly StudyWord[]; add: (input: OwnWordInput) => Promise<void> }
export const WordSaverContext = createContext<WordSaver | null>(null);
