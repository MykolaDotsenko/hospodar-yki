/** R08 meaning→form tasks. Learners get only items cleared for learner use (domain r08.ts); the others are reachable
 *  through the reviewer preview, which records nothing. */
import { validateR08Task, type R08Task } from "@hospodar/domain";
import { learnerPool } from "./release.ts";
import data from "../../../../learning/exercises/b1/grammar/r08-meaning-stems-original-drafts.json";

type WithCard = R08Task & { review_card?: { status?: string } };
export const r08Drafts = (data as unknown as { exercises: WithCard[] }).exercises;
/** Tasks a learner may run: cleared for learners (domain validateR08Task) and not withheld in this build. */
export const learnerR08Tasks = learnerPool(r08Drafts).filter(t => validateR08Task(t, { requireApproved: true }));
