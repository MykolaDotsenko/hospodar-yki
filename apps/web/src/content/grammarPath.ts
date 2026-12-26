/**
 * The bank of «Граматика крок за кроком» (explicit-context-grammar, contrast-uk-fi, interleaving-grammar): original
 * sentences, proofread by an AI language editor; every written key is also checked against the app's own inflection rules
 * (grammarPath.test.ts). Loaded only by the screens that open a rule.
 */
import { RULE_LEVELS, ruleBank, validateRule, type GrammarRule, type RuleBank, type RuleLevel } from "@hospodar/domain";
import data from "../../../../learning/exercises/grammar/path/grammar-path-v1.json";
import { learnerPool } from "./release.ts";

export const rulesAll: readonly GrammarRule[] = (data as unknown as { rules: GrammarRule[] }).rules;
const broken = rulesAll.find(r => !validateRule(r));
if (broken) throw new Error(`grammar-path-v1.json has an invalid rule: ${broken.id}`);
export const rules: readonly GrammarRule[] = learnerPool(rulesAll);
export const pathBank: RuleBank = ruleBank(rules);
export const ruleLevels: readonly RuleLevel[] = RULE_LEVELS.filter(l => rules.some(r => r.level === l));
