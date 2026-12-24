/** Dialogue scripts + negotiation moves, read from their single physical owner (learning/exercises/b1/contextual). */
import { dialogueOnRoute, validateDialogue, withNegotiation, type DialogueItem, type DialogueRoute, type NegotiationMoves } from "@hospodar/domain";
import data from "../../../../learning/exercises/b1/contextual/dialogues-v1.json";
import moves from "../../../../learning/exercises/b1/contextual/negotiation-moves-v1.json";
import partnerLines from "../../../../assets/audio/dialogues/manifest.json";
import { builtFrom, isOffered, knownUnits, learnerPool } from "./release.ts";
import { readerSrc } from "./readers.ts";

const items = learnerPool((data as unknown as { items: DialogueItem[] }).items);
if (!items.every(validateDialogue)) throw new Error("dialogues-v1.json has an invalid item");
/** Each dialogue with its paired clarification request and changed condition . */
/** In a release build the partner moves join unless the editor withheld that file; then dialogues run without them. */
knownUnits(moves);
const releasedMoves = isOffered(moves) ? (moves as unknown as NegotiationMoves) : { ...(moves as unknown as NegotiationMoves), pairing: {} };
// A dialogue with partner moves shows text of two files: its draft note follows both (its own unit and the moves).
export const dialogues = withNegotiation(items, releasedMoves).map(d => (d.negotiation ? builtFrom(d, d.id, moves) : d));

/**
 * The partner's lines read aloud (assets/audio/dialogues; one synthetic voice for every partner, not checked by ear —
 * the screen says so). A recording belongs to the exact printed line it was made from:
 * scripts/render_dialogue_audio.py --check fails CI when a line changes without a new recording.
 */
const partnerFiles = import.meta.glob("../../../../assets/audio/dialogues/*.ogg", { query: "?url", import: "default", eager: true }) as Record<string, string>;
const partnerRows = (partnerLines as unknown as { items: { key: string; path: string }[] }).items;
const partnerUrl = (key: string): string | null => {
  const row = partnerRows.find(r => r.key === key);
  return (row && (readerSrc(row.path) ?? Object.entries(partnerFiles).find(([k]) => k.endsWith("/" + row.path))?.[1])) ?? null;
};
/** The recording of a partner's line (by its turn index; after the other decision — of that continuation), or null. */
export const partnerAudio = (d: DialogueItem, turn: number, route?: DialogueRoute | null): string | null =>
  partnerUrl(d.fork && route === "other" && turn >= d.fork.turn ? `${d.id}:other:${turn}` : `${d.id}:${turn}`);
/** The recording of the partner's «I did not understand» line, found by its printed text, or null. */
export const clarificationAudio = (text_fi: string): string | null => {
  const n = (moves as unknown as NegotiationMoves).clarification_requests_fi.indexOf(text_fi);
  return n < 0 ? null : partnerUrl(`clarify:${n}`);
};
/** True when every partner line of the dialogue, on both ways of a decision, has a recording (only then is «на слух» offered for it). */
export const dialogueByEar = (d: DialogueItem): boolean =>
  (d.fork ? ["main", "other"] as const : ["main"] as const).every(route =>
    dialogueOnRoute(d, route).turns.every((t, i) => t.speaker === "A" || partnerAudio(d, i, route) !== null));
