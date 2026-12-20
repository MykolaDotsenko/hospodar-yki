/**
 * Questions for a partner who reads the learner's own text (peer-writing-with-prompts), read from their single physical
 * owner (learning/exercises/b1/high-yield). A release build offers the sheet unless the editor withheld the file.
 */
import { validatePeerPrompts, type PeerPrompts } from "@hospodar/domain";
import data from "../../../../learning/exercises/b1/high-yield/peer-review-prompts-v1.json";
import { isOffered, knownUnits, showsDraft } from "./release.ts";

if (!validatePeerPrompts(data)) throw new Error("peer-review-prompts-v1.json is invalid");
knownUnits(data);
/** null in a release build when the editor withheld the questions: then no peer sheet is offered. */
export const peerPrompts: PeerPrompts | null = !isOffered(data) ? null : (data as unknown as PeerPrompts);
/** The questions carry the «ще не вичитано» note, in the app and in the sheet itself, until a language editor proofreads them. */
export const peerPromptsDraft = showsDraft(data);
