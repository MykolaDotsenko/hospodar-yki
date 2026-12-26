/**
 * The names of «Цілі речення» (rule-index-plugin.ts): enough for the learning page, Home and the session plan. The
 * sentences load with their own screen (wholeSentences.ts).
 */
import type { SentenceSet } from "@hospodar/domain";
import index from "virtual:sentence-set-index";
import { learnerPool } from "./release.ts";

export type SentenceSetName = Pick<SentenceSet, "id" | "level" | "title_uk" | "rules">;
export const sentenceSetNames: readonly SentenceSetName[] = learnerPool(index);
