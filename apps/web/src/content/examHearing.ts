/**
 * The parts of an exam recording at its second hearing (EXAM-only; domain/examRun.ts hearingParts, research/yki/29): where
 * the script's segments begin is measured in the recording itself, and each question's place is the sentence its answer
 * stands in. A recording whose questions cannot be placed this way is heard twice whole.
 */
import { hearingParts, type HearingPart } from "@hospodar/domain";
import { examListening } from "./exam.ts";
import { examReviewNotes, startsOf } from "./examReview.ts";

export function hearingPartsFor(sourceId: string, itemIds: readonly string[]): HearingPart[] | null {
  const l = examListening(sourceId), starts = startsOf(l);
  if (!l || starts.length !== l.segments_fi.length) return null;
  const said = new Map(examReviewNotes.filter(n => n.source_id === sourceId).flatMap(n => n.questions.map(q => [q.id, q.evidence_fi] as const)));
  return hearingParts(itemIds.map(id => ({ id, evidence: said.get(id) })), l.segments_fi.map((text, i) => ({ start: starts[i]!, text })));
}
