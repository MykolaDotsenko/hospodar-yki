import manifest from "../../../../assets/audio/human/readers/manifest.json";
import dialogues from "../../../../assets/audio/dialogues/manifest.json";
import calls from "../../../../assets/audio/phone-calls/manifest.json";
import deals from "../../../../assets/audio/deals/manifest.json";
import matters from "../../../../assets/audio/matters/manifest.json";
import briefs from "../../../../assets/audio/short-recordings/manifest.json";
import sentences from "../../../../assets/audio/structured-input/manifest.json";
import answers from "../../../../assets/audio/task-answers/manifest.json";
import library from "../../../../assets/audio/reading-library/manifest.json";
import stories from "../../../../assets/audio/told-stories/manifest.json";
import listeners from "../../../../assets/audio/two-listeners/manifest.json";
import timed from "../../../../assets/audio/timed-answers/manifest.json";

/**
 * People who read the app's texts aloud (scripts/recording_kit.py; CC BY 4.0, each with a consent). Where a person has read
 * a text, their take is played instead of the synthetic recording and the screen names them; the rest stays synthetic and
 * the screen says so. Nothing here changes what is asked or what is right.
 */
export interface ReaderTake { replaces: string; path: string; reader: string; duration_seconds: number; sentences: [number, number][] }
export interface Voiced { src: string; seconds: number; sentences: readonly [number, number][] }
interface Row { path: string; duration_seconds: number; sentences?: [number, number][] }

/** The recording of one text: the person's when there is one, with its own length and sentence places. */
export function voicedBy(row: Row, synthetic: string, take: { row: ReaderTake; src: string } | null): Voiced {
  const from = take?.row ?? row;
  return { src: take?.src ?? synthetic, seconds: from.duration_seconds, sentences: from.sentences ?? [] };
}
/** What a screen says about the voices of one folder. `synthetic` is its sentence for a folder nobody has read yet. */
export function voiceNote(takes: readonly Pick<ReaderTake, "replaces" | "reader">[], folder: string, total: number, synthetic: string): string {
  const mine = takes.filter(t => t.replaces.startsWith(`assets/audio/${folder}/`));
  if (!mine.length) return synthetic;
  const who = `читають люди: ${[...new Set(mine.map(t => t.reader))].join(", ")} (CC BY 4.0)`;
  return mine.length >= total ? `Записи ${who}.` : `Частину записів ${who}. Решту озвучує синтетичний голос; на слух її ніхто не перевіряв.`;
}

const files = import.meta.glob("../../../../assets/audio/human/readers/**/*.ogg", { query: "?url", import: "default", eager: true }) as Record<string, string>;
const items = (manifest as unknown as { items: ReaderTake[] }).items;
const takes = new Map(items.map(row => [row.replaces, { row, src: files[`../../../../${row.path}`]! }]));

export const recordingOf = (row: Row, synthetic: string): Voiced => voicedBy(row, synthetic, takes.get(row.path) ?? null);
export const readerName = (path: string): string | null => takes.get(path)?.row.reader ?? null;
/** The take of a person for this recording, or null: for lists that keep only the file. */
export const readerSrc = (path: string): string | null => takes.get(path)?.src ?? null;
const TOTAL: Record<string, number> = { "short-recordings": briefs.items.length, "phone-calls": calls.items.length, deals: deals.items.length, matters: matters.items.length, "task-answers": answers.items.length, "told-stories": stories.items.length,
  "two-listeners": listeners.items.length, "timed-answers": timed.items.length, "reading-library": library.items.length, dialogues: dialogues.items.length, "structured-input": sentences.items.length };
export const voicesOfFolder = (folder: string, synthetic: string): string => voiceNote(items, folder, TOTAL[folder]!, synthetic);
