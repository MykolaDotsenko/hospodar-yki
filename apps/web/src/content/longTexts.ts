/** «Довгі тексти» (yki-constructive-alignment, comprehensible-input; IV-05, UC-03): whole texts of real-life genres with six questions, for LEARN only. */
import { validateLongText, type LongText } from "@hospodar/domain";
import data from "../../../../learning/exercises/b1/long-texts/long-texts-v1.json";
import { learnerPool } from "./release.ts";

export const longTextsAll: readonly LongText[] = (data as unknown as { items: LongText[] }).items;
if (!longTextsAll.every(validateLongText)) throw new Error("long-texts-v1.json has an invalid text");
export const longTexts: readonly LongText[] = learnerPool(longTextsAll);
/** One estimate for all of them, shown as «≈» (not measured): reading, six answers, the misses looked up again and an own message. */
export const LONG_TEXT_MINUTES = 15;
