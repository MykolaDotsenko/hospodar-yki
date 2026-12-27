import { type Recall, type StudyWord } from "@hospodar/domain";
import { reviewedMarked } from "../content/myWords.ts";
import type { StudyProps } from "./WordStudy.tsx";

/** The first answer of a word goes to where the word lives: the dictionary's own store, or the learner's cards. */
export async function keepRecall({ own, store, onWords, repository, snapshot, onSaved }: Omit<StudyProps, "words">, w: StudyWord, recall: Recall): Promise<void> {
  if (w.kind === "own") {
    const at = own.get(w.key);
    if (at) { await store.review(w.key, at.revision, recall); await onWords(); }
  } else onSaved(await repository.commit(reviewedMarked(snapshot.state, w.key, recall), snapshot.revision));
}
