import type { LearnerState } from "@hospodar/domain";
import type { LearnerRepository } from "./learnerRepository.ts";

export type Snap = { state: LearnerState; revision: number };
export interface Saving { repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void }
/** Writes the progress and reads it back; only then may the screen say that it is saved. */
export async function keepState({ repository, snapshot }: Saving, state: LearnerState): Promise<Snap> {
  const committed = await repository.commit(state, snapshot.revision), verified = await repository.read();
  if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(state)) throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
  return verified;
}
