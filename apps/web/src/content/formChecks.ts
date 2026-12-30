/**
 * The seven-day checks of the form sets («Що вирішує закінчення», «Основа слова», «Дієслово вирішує відмінок», «Весь предмет чи частина», «Відкрий правило сам(а)») of the two sets with live voices («Довгі й короткі звуки», «Речення двома голосами»), of «Коротко на слух» and of «Розкажи, як було» that are open today, oldest
 * first: new sentences on a form the learner worked out a week ago, asked before the examples and the rule. One list for
 * Home, «План заняття» and the course, so a check named in one place is never missing in another (MEM-01, LEARN-02).
 */
import { discoveryStatus, localDate, ruleStatus, sentenceStatus, type LearnerState } from "@hospodar/domain";
import { ruleNames } from "./grammarRules.ts";
import { sentenceSetNames } from "./sentenceSets.ts";
import { inputSets } from "./structuredInput.ts";
import { linkSets } from "./linkIdeas.ts";
import { partsSets } from "./wordParts.ts";
import { briefSets } from "./briefs.ts";
import { toldSets } from "./toldStories.ts";
import { callSets } from "./phoneCalls.ts";
import { dealSets } from "./deals.ts";
import { matters } from "./matters.ts";
import { writingTasks } from "./examTasks.ts";
import { letterSets } from "./letterPhrases.ts";
import { generalSets } from "./ownToGeneral.ts";
import { speakingTasks } from "./speakingTasks.ts";
import { twiceSets } from "./listenTwice.ts";
import { packSets } from "./severalTexts.ts";
import { viewSets } from "./twoViews.ts";
import { thoughtSets } from "./thoughtLine.ts";
import { realThemes } from "./realFinnish.ts";
import { fastSets } from "./fastSpeech.ts";
import { stanceSets } from "./stance.ts";
import { listenerSets } from "./twoListeners.ts";
import { timedSets } from "./timedTraining.ts";
import { wordSets } from "./stemForms.ts";
import { discoverySets } from "./corpusDiscovery.ts";
import { soundSets } from "./soundLength.ts";
import { voiceSets } from "./voiceSentences.ts";
import { videoScenes } from "./videoScenes.ts";

export interface FormCheck { id: string; title_uk: string; view: "rules" | "sentences" | "meaning" | "discovery" | "sounds" | "voices" | "briefs" | "told" | "calls" | "deals" | "matters" | "tasktext" | "letter" | "general" | "taskspeak" | "twice" | "packs" | "views" | "thought" | "real" | "fast" | "stance" | "listeners" | "timed" | "scenes"; opens: string;
  /** «Цілі речення»: new sentences after two weeks, not another day with the known ones. */
  fresh?: boolean;
  /** The check was taken a week ago and not everything in it held: the same one again, after every check on new material. */
  again?: boolean }
/** The screen a form set opens on. */
export const formView = (id: string): FormCheck["view"] =>
  ruleNames.some(r => r.id === id) ? "rules" : sentenceSetNames.some(s => s.id === id) ? "sentences" : [...inputSets, ...wordSets, ...linkSets, ...partsSets].some(s => s.id === id) ? "meaning" : soundSets.some(s => s.id === id) ? "sounds" : voiceSets.some(s => s.id === id) ? "voices" : briefSets.some(s => s.id === id) ? "briefs" : toldSets.some(s => s.id === id) ? "told" : callSets.some(s => s.id === id) ? "calls" : dealSets.some(s => s.id === id) ? "deals" : matters.some(s => s.id === id) ? "matters" : writingTasks.some(s => s.id === id) ? "tasktext" : letterSets.some(s => s.id === id) ? "letter" : generalSets.some(s => s.id === id) ? "general" : speakingTasks.some(s => s.id === id) ? "taskspeak" : twiceSets.some(s => s.id === id) ? "twice" : packSets.some(s => s.id === id) ? "packs" : viewSets.some(s => s.id === id) ? "views" : thoughtSets.some(s => s.id === id) ? "thought" : realThemes.some(s => s.id === id) ? "real" : fastSets.some(s => s.id === id) ? "fast" : stanceSets.some(s => s.id === id) ? "stance" : listenerSets.some(s => s.id === id) ? "listeners" : timedSets.some(s => s.id === id) ? "timed" : videoScenes.some(s => s.id === id) ? "scenes" : "discovery";
export function formChecksDue(state: Pick<LearnerState, "cards">, today: string = localDate()): FormCheck[] {
  const due = (sets: readonly { id: string; title_uk: string }[], view: FormCheck["view"]) => sets.flatMap(s => {
    const st = discoveryStatus(s, state, today);
    return st.state === "due" ? [{ id: s.id, title_uk: s.title_uk, view, opens: st.opens, ...(st.again ? { again: true } : {}) }] : [];
  });
  const rules = ruleNames.flatMap(r => { const st = ruleStatus(r, state, today); return st.state === "due" ? [{ id: r.id, title_uk: r.title_uk, view: "rules" as const, opens: st.opens }] : []; });
  const whole = sentenceSetNames.flatMap(s => { const st = sentenceStatus(s, state, today); return st.state === "due" ? [{ id: s.id, title_uk: s.title_uk, view: "sentences" as const, opens: st.opens, fresh: st.run === "check" }] : []; });
  const all: FormCheck[] = [...rules, ...whole, ...due(inputSets, "meaning"), ...due(wordSets, "meaning"), ...due(linkSets, "meaning"), ...due(partsSets, "meaning"), ...due(discoverySets, "discovery"), ...due(soundSets, "sounds"), ...due(voiceSets, "voices"), ...due(briefSets, "briefs"), ...due(toldSets, "told"), ...due(callSets, "calls"), ...due(dealSets, "deals"), ...due(matters, "matters"), ...due(writingTasks, "tasktext"), ...due(letterSets, "letter"), ...due(generalSets, "general"), ...due(speakingTasks, "taskspeak"), ...due(twiceSets, "twice"), ...due(packSets, "packs"), ...due(viewSets, "views"), ...due(thoughtSets, "thought"), ...due(realThemes, "real"), ...due(fastSets, "fast"), ...due(stanceSets, "stance"), ...due(listenerSets, "listeners"), ...due(timedSets, "timed"), ...due(videoScenes, "scenes")].sort((a, b) => a.opens.localeCompare(b.opens));
  return [...all.filter(c => !c.again), ...all.filter(c => c.again)];
}
