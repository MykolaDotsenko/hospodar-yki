/**
 * Questions for a partner who reads the learner's own text (peer-writing-with-prompts), read from their single physical
 * owner (learning/exercises/b1/high-yield). A release build offers the sheet only once the file is S2-published.
 */
import { validatePeerPrompts, type PeerPrompts } from "@hospodar/domain";
import data from "../../../../learning/exercises/b1/high-yield/peer-review-prompts-v1.json";
import { IN_RELEASE, isPublishedItem, knownUnits, showsDraft } from "./release.ts";

if (!validatePeerPrompts(data)) throw new Error("peer-review-prompts-v1.json is invalid");
knownUnits(data);
const published = isPublishedItem(data);
/** null in a release build until the questions are S2-published: then no peer sheet is offered at all. */
export const peerPrompts: PeerPrompts | null = IN_RELEASE && !published ? null : (data as unknown as PeerPrompts);
/** A beta build labels the questions as an editorial draft, in the app and in the sheet itself, until they are
 *  S2-published or editor-checked. */
export const peerPromptsDraft = showsDraft(data);
