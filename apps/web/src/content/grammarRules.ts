/**
 * The names of «Граматика крок за кроком» (rule-index-plugin.ts): enough for the learning page, Home and the session plan.
 * The sentences load with the rule's own screen (grammarPath.ts).
 */
import type { GrammarRule } from "@hospodar/domain";
import index from "virtual:grammar-path-index";
import { learnerPool } from "./release.ts";

export type RuleName = Pick<GrammarRule, "id" | "level" | "group" | "title_uk" | "can_uk">;
export const ruleNames: readonly RuleName[] = learnerPool(index);
