/**
 * The bank of «Граматика крок за кроком» (explicit-context-grammar, contrast-uk-fi, interleaving-grammar): original
 * sentences, proofread by an AI language editor; every written key is also checked against the app's own inflection rules
 * (grammarPath.test.ts). Loaded only by the screens that open a rule.
 */
import { RULE_LEVELS, ruleBank, validateRule, validNearSet, type GrammarRule, type NearSet, type PathBank, type RuleBank, type RuleItem, type RuleLevel } from "@hospodar/domain";
import more from "../../../../learning/exercises/grammar/path/grammar-path-again-v1.json";
import data from "../../../../learning/exercises/grammar/path/grammar-path-v1.json";
import near from "../../../../learning/exercises/grammar/near/near-sets-v1.json";
import { learnerPool } from "./release.ts";

/** Ten further sentences of one rule, for its returns after both checks. A file of its own: the checked rules stay as they were read. */
export interface RuleMore { id: string; rule_id: string; items: RuleItem[] }
export const moreAll: readonly RuleMore[] = (more as unknown as { rules: RuleMore[] }).rules;
const further = new Map(learnerPool(moreAll).map(m => [m.rule_id, m.items]));
export const rulesAll: readonly GrammarRule[] = (data as unknown as { rules: GrammarRule[] }).rules.map(r => { const again = further.get(r.id); return again ? { ...r, again } : r; });
const broken = rulesAll.find(r => !validateRule(r));
if (broken) throw new Error(`grammar-path-v1.json has an invalid rule: ${broken.id}`);
export const rules: readonly GrammarRule[] = learnerPool(rulesAll);
export const pathBank: RuleBank = ruleBank(rules);
/** «Ще одне на те саме» for grammar sets of the course: six sentences each, run by the same engine as a rule's lesson. */
export const nearAll: readonly NearSet[] = (near as unknown as { sets: NearSet[] }).sets;
const brokenNear = nearAll.find(s => !validNearSet(s));
if (brokenNear) throw new Error(`near-sets-v1.json has an invalid set: ${brokenNear.id}`);
export const nearSets: readonly NearSet[] = learnerPool(nearAll);
export const nearBank: PathBank = new Map(nearSets.map(s => [s.id, s]));
export const ruleLevels: readonly RuleLevel[] = RULE_LEVELS.filter(l => rules.some(r => r.level === l));
