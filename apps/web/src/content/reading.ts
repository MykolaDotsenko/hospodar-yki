/** Reading texts for LEARN, minus every text an EXAM blueprint uses (EXAM-11 held-out isolation). */
import { learnReadingPool, validateReadingItem, type ReadingGloss, type ReadingItem } from "@hospodar/domain";
import pack from "../../../../learning/exercises/b1/contextual/reading-pack-v1.json";
import glossBank from "../../../../learning/exercises/b1/contextual/reading-glosses-v1.json";
import exam from "../../../../learning/exercises/b1/exam-patterns/mini-rehearsals-v1.json";
import { learnerPool, showsDraft } from "./release.ts";

/**
 * Word glosses (method glosses, IV2-01) live in their own S2-pending bank and are joined to their text here. A release
 * build keeps only published gloss sets, so an unreviewed gloss never reaches a release learner.
 */
type GlossSet = { id: string; reading_item_id: string; glosses: ReadingGloss[]; quality_status: string };
const glossSets = learnerPool((glossBank as unknown as { items: GlossSet[] }).items);
const glossesOf = (id: string) => glossSets.find(g => g.reading_item_id === id)?.glosses;
/** The gloss set of a text, as stored (its marked words' review cards follow its review state). */
export const readingGlossSet = (id: string) => glossSets.find(g => g.reading_item_id === id) ?? null;
/** True unless the text's gloss set is S2-published or editor-checked: the learner sees the draft label with the glosses. */
export const readingGlossesDraft = (id: string) => showsDraft(readingGlossSet(id));
/** The review status of a text's gloss set (its marked words' review cards carry it). */
export const readingGlossStatus = (id: string): string => glossSets.find(g => g.reading_item_id === id)?.quality_status ?? "pending_S2_teacher_review";

const items = learnerPool((pack as unknown as { items: ReadingItem[] }).items)
  .map(i => { const glosses = glossesOf(i.id); return glosses ? { ...i, glosses } : i; });
if (!items.every(validateReadingItem)) throw new Error("reading-pack-v1.json or reading-glosses-v1.json has an invalid item");
export const readingItems = learnReadingPool(items, (exam as unknown as { blueprints: { skill_blocks: { skill: string; item_id: string }[] }[] }).blueprints);
