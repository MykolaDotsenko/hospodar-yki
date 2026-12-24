/** Reading texts for LEARN, minus every text an EXAM blueprint uses (EXAM-11 held-out isolation). */
import { learnReadingPool, validateLibraryText, validateReadingItem, type LibraryText, type ReadingGloss, type ReadingItem } from "@hospodar/domain";
import pack from "../../../../learning/exercises/b1/contextual/reading-pack-v1.json";
import library from "../../../../learning/exercises/b1/reading-library/graded-reading-v1.json";
import glossBank from "../../../../learning/exercises/b1/contextual/reading-glosses-v1.json";
import exam from "../../../../learning/exercises/b1/exam-patterns/mini-rehearsals-v1.json";
import readAloud from "../../../../assets/audio/reading-library/manifest.json";
import { learnerPool, showsDraft } from "./release.ts";
import { readerName, recordingOf } from "./readers.ts";

/**
 * Word glosses (method glosses, IV2-01) live in their own gloss bank and are joined to their text here. A release
 * build keeps only published gloss sets, so an unreviewed gloss never reaches a release learner.
 */
type GlossSet = { id: string; reading_item_id: string; glosses: ReadingGloss[]; quality_status: string };
const glossSets = learnerPool((glossBank as unknown as { items: GlossSet[] }).items);
const glossesOf = (id: string) => glossSets.find(g => g.reading_item_id === id)?.glosses;
/**
 * Graded reading library (methods extensive-reading, comprehensible-input): its texts carry their glosses inline and
 * are proofread as one unit with them. They run in the same reading screen and draft as every other text.
 */
const libraryAll = (library as unknown as { items: LibraryText[] }).items;
if (!libraryAll.every(validateLibraryText)) throw new Error("graded-reading-v1.json has an invalid text");
const libraryPool = learnerPool(libraryAll);
/** Where a text's glosses are stored: its gloss set, or the library text itself (glosses inline). */
const glossOwner = (id: string): { quality_status: string } | null =>
  glossSets.find(g => g.reading_item_id === id) ?? libraryPool.find(t => t.id === id) ?? null;
/** The stored unit that holds a text's glosses (its marked words' review cards follow its review state). */
export const readingGlossSet = (id: string) => glossOwner(id);
/** True unless the text's glosses are proofread: the learner sees the «ще не вичитано» note with the glosses. */
export const readingGlossesDraft = (id: string) => showsDraft(readingGlossSet(id));
/** The review status of a text's glosses (its marked words' review cards carry it). */
export const readingGlossStatus = (id: string): string => glossOwner(id)?.quality_status ?? "pending_S2_teacher_review";

const items = learnerPool((pack as unknown as { items: ReadingItem[] }).items)
  .map(i => { const glosses = glossesOf(i.id); return glosses ? { ...i, glosses } : i; });
if (!items.every(validateReadingItem)) throw new Error("reading-pack-v1.json or reading-glosses-v1.json has an invalid item");
const blueprints = (exam as unknown as { blueprints: { skill_blocks: { skill: string; item_id: string }[] }[] }).blueprints;
/** The library texts a learner of this build gets (none is in an EXAM blueprint; the filter keeps it so). */
export const libraryTexts: LibraryText[] = learnReadingPool(libraryPool, blueprints);
const libraryIds = new Set(libraryTexts.map(t => t.id));
/** Every reading text of LEARN: the evidence texts and the library (one screen, one draft). */
export const readingItems: ReadingItem[] = [...learnReadingPool(items, blueprints), ...libraryTexts];
/** The evidence-reading list («Читання з доказами»): the texts that are not in the library. */
export const evidenceReadingItems = readingItems.filter(i => !libraryIds.has(i.id));
export const isLibraryText = (id: string) => libraryIds.has(id);

/**
 * Read-aloud recordings of the library texts (assets/audio/reading-library; one synthetic voice, not checked by ear —
 * said on screen wherever a recording is offered). A recording belongs to the exact printed text it was made from:
 * scripts/render_library_audio.py --check fails CI when a text changes without a new recording.
 */
const readAloudFiles = import.meta.glob("../../../../assets/audio/reading-library/*.ogg", { query: "?url", import: "default", eager: true }) as Record<string, string>;
const readAloudRows = (readAloud as unknown as { items: { id: string; path: string; duration_seconds: number }[] }).items;
export interface LibraryAudio { url: string; seconds: number; /** The person who reads it, or null: the synthetic voice. */ reader: string | null }
export const libraryAudio = (id: string): LibraryAudio | null => {
  const row = libraryIds.has(id) ? readAloudRows.find(r => r.id === id) : undefined;
  const url = row ? Object.entries(readAloudFiles).find(([k]) => k.endsWith("/" + row.path))?.[1] : undefined;
  if (!row || !url) return null;
  const take = recordingOf(row, url);
  return { url: take.src, seconds: take.seconds, reader: readerName(row.path) };
};
