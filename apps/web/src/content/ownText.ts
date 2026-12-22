/**
 * «Придивись до свого тексту»: the questions beside the closed rules of packages/domain ownText.ts, and the learner's own
 * texts those rules may read. LEARN only — no exam screen imports this file (ownText.test.ts).
 */
import { clinicTaskKind, ownTextCues, ownTextRepeats, ownTextWords, OWN_TEXT_MAX_CUES, OWN_TEXT_RECENT, OWN_TEXT_RULE_IDS, validateOwnTextCard, type ClinicTaskKind, type LearnerState, type OwnTextCard, type OwnTextContext, type OwnTextCues,
  type OwnTextRepeat, type OwnTextRuleId } from "@hospodar/domain";
import data from "../../../../learning/exercises/b1/high-yield/own-text-cues-v1.json";
import forms from "../../../../knowledge/dictionaries/b1/word-forms-v1.json";
import { learnerPool } from "./release.ts";
import { clinicItems } from "./writingClinic.ts";

const cards = learnerPool((data as unknown as { items: OwnTextCard[] }).items);
if (!cards.every(validateOwnTextCard)) throw new Error("own-text-cues-v1.json has an invalid card");
const byRule = new Map(cards.map(c => [c.rule, c]));
export const cueCard = (rule: OwnTextRuleId): OwnTextCard | undefined => byRule.get(rule);

const words = ownTextWords(forms);
/** Attribution of the word list (CC BY-SA 4.0, a selection of forms from three open sources). */
export const WORD_FORMS_SOURCE_UK = "Правила перевіряють текст на цьому пристрої, нічого не надсилаючи. Перелік форм слів (CC BY-SA 4.0) вибрано й скорочено з відкритих джерел: "
  + forms.provenance.map(p => `${p.title} — ${p.author}, ${p.license}`).join("; ") + ".";
/** What the rules need beside the text itself: the kind of text and the everyday word forms. */
export const cueContext = (kind: ClinicTaskKind | null): OwnTextContext => ({ kind, words });

/** At most three cues at a time (`all`: every place, for a screen that shows them one by one), and only rules whose question this build has. */
export const cuesFor = (text: string, kind: ClinicTaskKind | null, all = false): OwnTextCues =>
  ownTextCues(text, cueContext(kind), r => byRule.has(r), all ? OWN_TEXT_RULE_IDS.length : OWN_TEXT_MAX_CUES);

/** Labels of texts written before any model or key of that task; a guided rewrite is never the learner's own pattern. */
const OWN = /^\[(independent draft|new task, no (?:model|text) shown|new situation, no |changed situation, no |photo situation, own message before any model|picture, unassisted first attempt|self-check)[^\]]*\]\s*/;
const kindOf = new Map<string, ClinicTaskKind | null>(clinicItems.flatMap(i => [[i.id, clinicTaskKind(i)], [`${i.id}-transfer`, clinicTaskKind(i)]] as const));

/** The learner's own unaided Finnish texts, oldest first, without the evidence label. */
export function ownTexts(state: Pick<LearnerState, "diagnostics">): { text: string; kind: ClinicTaskKind | null }[] {
  return state.diagnostics.filter(d => d.skill === "writing" && d.status === "ungraded" && OWN.test(d.response ?? ""))
    .map(d => ({ text: (d.response ?? "").replace(OWN, ""), kind: kindOf.get(d.taskId ?? "") ?? null }));
}
/** What repeats in the latest own texts, with its question; «of» is how many texts were read. */
export function repeatsInOwnTexts(state: Pick<LearnerState, "diagnostics">): { rows: { repeat: OwnTextRepeat; card: OwnTextCard }[]; of: number } {
  const texts = ownTexts(state);
  return { rows: ownTextRepeats(texts, words).flatMap(repeat => { const card = byRule.get(repeat.rule); return card ? [{ repeat, card }] : []; }),
    of: Math.min(texts.length, OWN_TEXT_RECENT) };
}
