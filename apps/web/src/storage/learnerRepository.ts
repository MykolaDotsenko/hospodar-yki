/**
 * Web LEARN persistence on IndexedDB via Dexie (ADR-024: Web = Dexie/IndexedDB).
 * One versioned learner document, compare-and-swap on `revision`, committed in a single
 * readwrite transaction. The UI shows "saved" only after this promise resolves
 * (CONTRACTS rule 8). Separate DB name: never touches the legacy app's localStorage/IDB.
 */
import Dexie, { type Table } from "dexie";
import { isQuotaFailure } from "./browserStorageHealth.ts";
import { blankState, type LearnerState, type WebRestoreImport } from "@hospodar/domain";
import type { MissionDraftPayload } from "./missionDraft.ts";
import type { ClinicDraftPayload } from "./clinicDraft.ts";
import type { ReadingDraftPayload } from "./readingDraft.ts";
import type { ListeningDraftPayload } from "./listeningDraft.ts";
import type { DialogueDraftPayload } from "./dialogueDraft.ts";
import type { PictureDraftPayload } from "./pictureDraft.ts";
import type { DiagnosticDraftPayload } from "./diagnosticDraft.ts";

export const WEB_DB_NAME = "hospodar-yki:web:v1";
export type StorageErrorCode = "REVISION_CONFLICT" | "QUOTA_OR_DISK_FULL" | "SAVE_FAILED" | "READ_FAILED" | "DESTINATION_NOT_EMPTY" | "READBACK_MISMATCH" | "DELETE_NOT_VERIFIED"
  | "DEADLINE_PASSED" | "ALREADY_FINISHED" | "NOT_IN_HISTORY";
export class StorageError extends Error {
  constructor(public readonly code: StorageErrorCode, message: string) { super(message); this.name = "StorageError"; }
}
interface LearnerRow { id: "current"; revision: number; state: LearnerState; updatedAt: string }
export interface MissionDraftRow extends MissionDraftPayload {
  id: "active"; revision: number; learnerRevision: number; savedAt: string;
}
export interface ClinicDraftRow extends ClinicDraftPayload {
  id: "active"; revision: number; learnerRevision: number; savedAt: string;
}
export interface ReadingDraftRow extends ReadingDraftPayload {
  id: "active"; revision: number; learnerRevision: number; savedAt: string;
}
export interface ListeningDraftRow extends ListeningDraftPayload {
  id: "active"; revision: number; learnerRevision: number; savedAt: string;
}
export interface DialogueDraftRow extends DialogueDraftPayload {
  id: "active"; revision: number; learnerRevision: number; savedAt: string;
}
export interface PictureDraftRow extends PictureDraftPayload {
  id: "active"; revision: number; learnerRevision: number; savedAt: string;
}
export interface DiagnosticDraftRow extends DiagnosticDraftPayload {
  id: "active"; revision: number; learnerRevision: number; savedAt: string;
}
/** Proof of what was imported from the legacy app: hash of the exact original bytes + counts. */
export interface ImportReceipt {
  id: string; source: "legacy_v1_file" | "legacy_v1_this_device"; originalSha256: string; originalBytes: number;
  counts: { attempts: number; diagnostics: number; errors: number; retention: number; cards: number };
  importedAt: string; revision: number;
}

class WebDb extends Dexie {
  learner!: Table<LearnerRow, string>;
  imports!: Table<ImportReceipt, string>;
  missionDraft!: Table<MissionDraftRow, string>;
  clinicDraft!: Table<ClinicDraftRow, string>;
  readingDraft!: Table<ReadingDraftRow, string>;
  listeningDraft!: Table<ListeningDraftRow, string>;
  dialogueDraft!: Table<DialogueDraftRow, string>;
  pictureDraft!: Table<PictureDraftRow, string>;
  diagnosticDraft!: Table<DiagnosticDraftRow, string>;
  constructor(name: string) {
    super(name);
    this.version(1).stores({ learner: "id" });
    this.version(2).stores({ learner: "id", imports: "id" }); // additive: v1 rows untouched
    this.version(3).stores({ learner: "id", imports: "id", missionDraft: "id" }); // additive: no migrations of LEARN history
    this.version(4).stores({ learner: "id", imports: "id", missionDraft: "id", clinicDraft: "id" }); // independent writing drafts
    this.version(5).stores({ learner: "id", imports: "id", missionDraft: "id", clinicDraft: "id", readingDraft: "id" }); // independent Reading drafts
    this.version(6).stores({ learner: "id", imports: "id", missionDraft: "id", clinicDraft: "id", readingDraft: "id", listeningDraft: "id" }); // independent Listening drafts
    this.version(7).stores({ learner: "id", imports: "id", missionDraft: "id", clinicDraft: "id", readingDraft: "id", listeningDraft: "id", dialogueDraft: "id" }); // independent Dialogue drafts
    this.version(8).stores({ learner: "id", imports: "id", missionDraft: "id", clinicDraft: "id", readingDraft: "id", listeningDraft: "id", dialogueDraft: "id", pictureDraft: "id" }); // independent Picture Mission drafts
    this.version(9).stores({ learner: "id", imports: "id", missionDraft: "id", clinicDraft: "id", readingDraft: "id", listeningDraft: "id", dialogueDraft: "id", pictureDraft: "id", diagnosticDraft: "id" }); // independent Diagnostic checkpoint
  }
}

export interface LearnerSnapshot { state: LearnerState; revision: number }
export interface LearnerRepository {
  read(): Promise<LearnerSnapshot>;
  commit(next: LearnerState, expectedRevision: number): Promise<LearnerSnapshot>;
  /** LEARN-16: erase progress AND import receipts in one transaction (CAS), then verify by readback. */
  eraseAll(expectedRevision: number, expectedDraftRevision?: number, expectedClinicRevision?: number, expectedReadingRevision?: number, expectedListeningRevision?: number, expectedDialogueRevision?: number, expectedPictureRevision?: number, expectedDiagnosticRevision?: number): Promise<LearnerSnapshot>;
  /** Import legacy V1 progress into an EMPTY new-app profile, atomically with its receipt. */
  importLegacy(state: LearnerState, receipt: Omit<ImportReceipt, "revision" | "importedAt">): Promise<{ snapshot: LearnerSnapshot; receipt: ImportReceipt }>;
  /** Restore only LEARN from a validated new-Web JSON export into an empty profile (never EXAM/audio). */
  restoreWebLearn(state: LearnerState, imports: WebRestoreImport[], expectedRevision: number): Promise<LearnerSnapshot>;
  listImports(): Promise<ImportReceipt[]>;
  /** A paused, ungraded LEARN cloze checkpoint. Not part of EXAM/finished LEARN history. */
  readMissionDraft(): Promise<MissionDraftRow | null>;
  /** CAS the draft AND the underlying completed LEARN revision (multi-tab safe). */
  saveMissionDraft(draft: MissionDraftPayload, expectedLearnerRevision: number, expectedDraftRevision: number): Promise<MissionDraftRow>;
  /** Atomically write finished LEARN history and delete the *matching* checkpoint. */
  finishMissionDraft(next: LearnerState, expectedLearnerRevision: number, expectedDraftRevision: number, taskId: string): Promise<LearnerSnapshot>;
  /** Explicit abandonment only, no automatic lost progress. */
  discardMissionDraft(expectedLearnerRevision: number, expectedDraftRevision: number): Promise<void>;
  /** A separate, ungraded writing-clinic checkpoint (not part of Web JSON export). */
  readClinicDraft(): Promise<ClinicDraftRow | null>;
  saveClinicDraft(draft: ClinicDraftPayload, expectedLearnerRevision: number, expectedDraftRevision: number): Promise<ClinicDraftRow>;
  /** Atomically record independent first writing and transition from self-check to spot. */
  commitClinicDraftEvidence(next: LearnerState, draft: ClinicDraftPayload, expectedLearnerRevision: number, expectedDraftRevision: number): Promise<{ snapshot: LearnerSnapshot; draft: ClinicDraftRow }>;
  /** Atomically record guided rewrite and independent transfer, then remove checkpoint. */
  finishClinicDraft(next: LearnerState, expectedLearnerRevision: number, expectedDraftRevision: number, itemId: string, exactTransfer: string): Promise<LearnerSnapshot>;
  discardClinicDraft(expectedLearnerRevision: number, expectedDraftRevision: number): Promise<void>;
  /** Unfinished Reading answers are device-local drafts, not finished diagnostic evidence. */
  readReadingDraft(): Promise<ReadingDraftRow | null>;
  saveReadingDraft(draft: ReadingDraftPayload, expectedLearnerRevision: number, expectedDraftRevision: number): Promise<ReadingDraftRow>;
  /** Complete reading evidence and delete the matching transfer checkpoint in ONE transaction. */
  finishReadingDraft(next: LearnerState, expectedLearnerRevision: number, expectedDraftRevision: number, itemId: string, exactTransfer: string): Promise<LearnerSnapshot>;
  discardReadingDraft(expectedLearnerRevision: number, expectedDraftRevision: number): Promise<void>;
  /** Paused listening stage and support-attribution are never scored until confirmed completion. */
  readListeningDraft(): Promise<ListeningDraftRow | null>;
  saveListeningDraft(draft: ListeningDraftPayload, expectedLearnerRevision: number, expectedDraftRevision: number): Promise<ListeningDraftRow>;
  finishListeningDraft(next: LearnerState, expectedLearnerRevision: number, expectedDraftRevision: number, lessonId: string): Promise<LearnerSnapshot>;
  discardListeningDraft(expectedLearnerRevision: number, expectedDraftRevision: number): Promise<void>;
  readDialogueDraft(): Promise<DialogueDraftRow | null>;
  saveDialogueDraft(draft: DialogueDraftPayload, expectedLearnerRevision: number, expectedDraftRevision: number): Promise<DialogueDraftRow>;
  finishDialogueDraft(next: LearnerState, expectedLearnerRevision: number, expectedDraftRevision: number, itemId: string, exactTransfer: string): Promise<LearnerSnapshot>;
  discardDialogueDraft(expectedLearnerRevision: number, expectedDraftRevision: number): Promise<void>;
  /** Unfinished picture descriptions and transfer drafts; neither is a completed score. */
  readPictureDraft(): Promise<PictureDraftRow | null>;
  savePictureDraft(draft: PictureDraftPayload, expectedLearnerRevision: number, expectedDraftRevision: number): Promise<PictureDraftRow>;
  finishPictureDraft(next: LearnerState, expectedLearnerRevision: number, expectedDraftRevision: number, lessonId: string, exactTransfer: string): Promise<LearnerSnapshot>;
  discardPictureDraft(expectedLearnerRevision: number, expectedDraftRevision: number): Promise<void>;
  readDiagnosticDraft(): Promise<DiagnosticDraftRow | null>;
  saveDiagnosticDraft(draft: DiagnosticDraftPayload, expectedLearnerRevision: number, expectedDraftRevision: number): Promise<DiagnosticDraftRow>;
  commitDiagnosticDraftStep(next: LearnerState, nextDraft: DiagnosticDraftPayload, skill: "reading" | "listening" | "writing", expectedLearnerRevision: number, expectedDraftRevision: number): Promise<{ snapshot: LearnerSnapshot; draft: DiagnosticDraftRow }>;
  finishDiagnosticDraft(next: LearnerState, expectedLearnerRevision: number, expectedDraftRevision: number, exactText: string, voiceOnly: boolean): Promise<LearnerSnapshot>;
  discardDiagnosticDraft(expectedLearnerRevision: number, expectedDraftRevision: number): Promise<void>;
}

function mapError(e: unknown): StorageError {
  if (e instanceof StorageError) return e;
  return new StorageError(isQuotaFailure(e) ? "QUOTA_OR_DISK_FULL" : "SAVE_FAILED", String((e as Error)?.message ?? e));
}

/** `close()` releases the connection — the reviewer sandbox closes its throwaway database before deleting it. */
export function createLearnerRepository(dbName: string = WEB_DB_NAME): LearnerRepository & { close(): void } {
  const db = new WebDb(dbName);
  const paused = [db.missionDraft, db.clinicDraft, db.readingDraft, db.listeningDraft, db.dialogueDraft, db.pictureDraft, db.diagnosticDraft] as const;
  /**
   * Saving one task leaves the learner's OTHER unfinished tasks where they were: in the same transaction, a paused draft
   * that was current before this save is carried to the new revision. (Every save used to orphan them: a word reviewed
   * between two halves of a text made that text «incompatible».) A draft that was already stale stays stale.
   */
  const keepPaused = async (before: number, after: number) => {
    for (const table of paused as readonly Table<{ id: "active"; learnerRevision: number }, string>[]) {
      const row = await table.get("active");
      if (row && row.learnerRevision === before) await table.put({ ...row, learnerRevision: after });
    }
  };
  return {
    async read() {
      try {
        const row = await db.learner.get("current");
        return row ? { state: row.state, revision: row.revision } : { state: blankState(), revision: 0 };
      } catch (e) { throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e)); }
    },
    async commit(next, expectedRevision) {
      try {
        return await db.transaction("rw", [db.learner, ...paused], async () => {
          const row = await db.learner.get("current");
          const current = row?.revision ?? 0;
          if (current !== expectedRevision) throw new StorageError("REVISION_CONFLICT", "Progress was changed in another tab");
          const revision = current + 1;
          await db.learner.put({ id: "current", revision, state: next, updatedAt: new Date().toISOString() });
          await keepPaused(expectedRevision, revision);
          return { state: next, revision };
        });
      } catch (e) { throw mapError(e); }
    },
    async eraseAll(expectedRevision, expectedDraftRevision = 0, expectedClinicRevision = 0, expectedReadingRevision = 0, expectedListeningRevision = 0, expectedDialogueRevision = 0, expectedPictureRevision = 0, expectedDiagnosticRevision = 0) {
      try {
        await db.transaction("rw", [db.learner, db.imports, db.missionDraft, db.clinicDraft, db.readingDraft, db.listeningDraft, db.dialogueDraft, db.pictureDraft, db.diagnosticDraft], async () => {
          const current = (await db.learner.get("current"))?.revision ?? 0;
          const activeDraftRevision = (await db.missionDraft.get("active"))?.revision ?? 0;
          const clinicRevision = (await db.clinicDraft.get("active"))?.revision ?? 0;
          const readingRevision = (await db.readingDraft.get("active"))?.revision ?? 0;
          const listeningRevision = (await db.listeningDraft.get("active"))?.revision ?? 0;
          const dialogueRevision = (await db.dialogueDraft.get("active"))?.revision ?? 0;
          const pictureRevision = (await db.pictureDraft.get("active"))?.revision ?? 0;
          const diagnosticRevision = (await db.diagnosticDraft.get("active"))?.revision ?? 0;
          if (current !== expectedRevision || activeDraftRevision !== expectedDraftRevision || clinicRevision !== expectedClinicRevision || readingRevision !== expectedReadingRevision || listeningRevision !== expectedListeningRevision || dialogueRevision !== expectedDialogueRevision || pictureRevision !== expectedPictureRevision || diagnosticRevision !== expectedDiagnosticRevision)
            throw new StorageError("REVISION_CONFLICT", "LEARN progress or draft changed in another tab");
          await db.learner.clear();
          await db.imports.clear();
          await db.missionDraft.clear();
          await db.clinicDraft.clear();
          await db.readingDraft.clear();
          await db.listeningDraft.clear();
          await db.dialogueDraft.clear();
          await db.pictureDraft.clear();
          await db.diagnosticDraft.clear();
        });
      } catch (e) { throw mapError(e); }
      if ((await db.learner.count()) !== 0 || (await db.imports.count()) !== 0 ||
          (await db.missionDraft.count()) !== 0 || (await db.clinicDraft.count()) !== 0 ||
          (await db.readingDraft.count()) !== 0 || (await db.listeningDraft.count()) !== 0 || (await db.dialogueDraft.count()) !== 0 || (await db.pictureDraft.count()) !== 0 || (await db.diagnosticDraft.count()) !== 0)
        throw new StorageError("DELETE_NOT_VERIFIED", "Some progress is still stored");
      return { state: blankState(), revision: 0 };
    },
    async importLegacy(state, partial) {
      let result: { snapshot: LearnerSnapshot; receipt: ImportReceipt };
      try {
        result = await db.transaction("rw", [db.learner, db.imports, db.missionDraft, db.clinicDraft, db.readingDraft, db.listeningDraft, db.dialogueDraft, db.pictureDraft, db.diagnosticDraft], async () => {
          if (await db.missionDraft.count() || await db.clinicDraft.count() || await db.readingDraft.count() || await db.listeningDraft.count() || await db.dialogueDraft.count() || await db.pictureDraft.count() || await db.diagnosticDraft.count()) throw new StorageError("DESTINATION_NOT_EMPTY", "An unfinished LEARN exercise exists");
          const row = await db.learner.get("current");
          // An existing blank learner row or an earlier import receipt is still
          // owned data. After an ambiguous ACK, a retry must NOT append another
          // receipt or silently re-import the same original into a blank profile.
          // A deliberate LEARN wipe is the only route to a genuinely empty target.
          if (row || await db.imports.count())
            throw new StorageError("DESTINATION_NOT_EMPTY", "LEARN profile or import receipts already exist");
          // With an unowned target there is no pre-existing learner revision.
          const revision = 1;
          const importedAt = new Date().toISOString();
          const receipt: ImportReceipt = { ...partial, importedAt, revision };
          await db.learner.put({ id: "current", revision, state, updatedAt: importedAt });
          await db.imports.put(receipt);
          return { snapshot: { state, revision }, receipt };
        });
      } catch (e) { throw mapError(e); }
      // Read back BOTH sides of the committed transaction. A read failure after
      // successful commit is ambiguous (never announce "nothing changed").
      try {
        const [back, receiptBack] = await db.transaction("r", db.learner, db.imports, async () =>
          Promise.all([db.learner.get("current"), db.imports.get(result.receipt.id)]));
        const imported = back?.state;
        if (!imported || back.revision !== result.receipt.revision ||
            JSON.stringify(receiptBack) !== JSON.stringify(result.receipt) ||
            imported.attempts.length !== partial.counts.attempts ||
            imported.diagnostics.length !== partial.counts.diagnostics ||
            imported.errors.length !== partial.counts.errors ||
            imported.retention.length !== partial.counts.retention ||
            Object.keys(imported.cards).length !== partial.counts.cards)
          throw new StorageError("READBACK_MISMATCH", "Import evidence or receipt could not be verified");
        return result;
      } catch (e) {
        if (e instanceof StorageError) throw e;
        throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e));
      }
    },
    async restoreWebLearn(state, imports, expectedRevision) {
      let snapshot: LearnerSnapshot;
      try {
        snapshot = await db.transaction("rw", [db.learner, db.imports, db.missionDraft, db.clinicDraft, db.readingDraft, db.listeningDraft, db.dialogueDraft, db.pictureDraft, db.diagnosticDraft], async () => {
          const row = await db.learner.get("current");
          if ((row?.revision ?? 0) !== expectedRevision)
            throw new StorageError("REVISION_CONFLICT", "The profile changed in another tab");
          // An existing blank row is still owned by another workflow. Never silently overwrite it.
          if (row || await db.imports.count() || await db.missionDraft.count() || await db.clinicDraft.count() || await db.readingDraft.count() || await db.listeningDraft.count() || await db.dialogueDraft.count() || await db.pictureDraft.count() || await db.diagnosticDraft.count())
            throw new StorageError("DESTINATION_NOT_EMPTY", "Existing LEARN data or receipts must not be overwritten");
          const revision = 1;
          await db.learner.add({ id: "current", revision, state, updatedAt: new Date().toISOString() });
          if (imports.length) await db.imports.bulkAdd(imports as ImportReceipt[]);
          return { state, revision };
        });
      } catch (e) { throw mapError(e); }
      // This is a fresh transaction, not the in-memory object returned by the write.
      try {
        const [back, receipts] = await db.transaction("r", db.learner, db.imports, async () =>
          Promise.all([db.learner.get("current"), db.imports.toArray()]));
        const byId = (xs: WebRestoreImport[]) => [...xs].sort((a, b) => a.id.localeCompare(b.id));
        if (!back || back.revision !== snapshot.revision ||
            JSON.stringify(back.state) !== JSON.stringify(state) ||
            JSON.stringify(byId(receipts)) !== JSON.stringify(byId(imports)))
          throw new StorageError("READBACK_MISMATCH", "Restored LEARN data could not be verified");
        return snapshot;
      } catch (e) {
        if (e instanceof StorageError) throw e;
        throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e));
      }
    },
    async listImports() { return db.imports.toArray(); },
    async readMissionDraft() {
      try { return (await db.missionDraft.get("active")) ?? null; }
      catch (e) { throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e)); }
    },
    async saveMissionDraft(draft, expectedLearnerRevision, expectedDraftRevision) {
      let row: MissionDraftRow;
      try {
        row = await db.transaction("rw", db.learner, db.missionDraft, async () => {
          const learnerRevision = (await db.learner.get("current"))?.revision ?? 0;
          const old = await db.missionDraft.get("active");
          if (learnerRevision !== expectedLearnerRevision ||
              (old?.revision ?? 0) !== expectedDraftRevision ||
              (old && old.learnerRevision !== learnerRevision))
            throw new StorageError("REVISION_CONFLICT", "LEARN progress or mission draft changed in another tab");
          const stored: MissionDraftRow = {
            ...structuredClone(draft), id: "active",
            revision: expectedDraftRevision + 1, learnerRevision,
            savedAt: new Date().toISOString(),
          };
          await db.missionDraft.put(stored);
          return stored;
        });
      } catch (e) { throw mapError(e); }
      try {
        const back = await db.missionDraft.get("active");
        if (JSON.stringify(back) !== JSON.stringify(row))
          throw new StorageError("READBACK_MISMATCH", "Mission draft was not durably reread");
        return row;
      } catch (e) {
        if (e instanceof StorageError) throw e;
        throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e));
      }
    },
    async finishMissionDraft(next, expectedLearnerRevision, expectedDraftRevision, taskId) {
      let saved: LearnerSnapshot;
      try {
        saved = await db.transaction("rw", [db.learner, ...paused], async () => {
          const learner = await db.learner.get("current");
          const draft = await db.missionDraft.get("active");
          if ((learner?.revision ?? 0) !== expectedLearnerRevision ||
              !draft || draft.revision !== expectedDraftRevision ||
              draft.learnerRevision !== expectedLearnerRevision ||
              draft.mission.taskId !== taskId || draft.mission.phase !== "transfer")
            throw new StorageError("REVISION_CONFLICT", "The unfinished draft is missing, stale or belongs to a different task");
          const revision = expectedLearnerRevision + 1;
          await db.learner.put({ id: "current", revision, state: next, updatedAt: new Date().toISOString() });
          await keepPaused(expectedLearnerRevision, revision);
          await db.missionDraft.delete("active");
          return { state: next, revision };
        });
      } catch (e) { throw mapError(e); }
      try {
        const [learner, draft] = await db.transaction("r", db.learner, db.missionDraft, async () =>
          Promise.all([db.learner.get("current"), db.missionDraft.get("active")]));
        if (!learner || learner.revision !== saved.revision || draft ||
            JSON.stringify(learner.state) !== JSON.stringify(next))
          throw new StorageError("READBACK_MISMATCH", "Completed LEARN progress not confirmed in storage");
        return saved;
      } catch (e) {
        if (e instanceof StorageError) throw e;
        throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e));
      }
    },
    async discardMissionDraft(expectedLearnerRevision, expectedDraftRevision) {
      try {
        await db.transaction("rw", db.learner, db.missionDraft, async () => {
          const revision = (await db.learner.get("current"))?.revision ?? 0;
          const current = await db.missionDraft.get("active");
          if (revision !== expectedLearnerRevision || !current ||
              current.revision !== expectedDraftRevision)
            throw new StorageError("REVISION_CONFLICT", "Draft was changed or already discarded");
          await db.missionDraft.delete("active");
        });
        if (await db.missionDraft.get("active"))
          throw new StorageError("READBACK_MISMATCH", "Discard could not be verified");
      } catch (e) { throw mapError(e); }
    },
    async readClinicDraft() {
      try { return (await db.clinicDraft.get("active")) ?? null; }
      catch (e) { throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e)); }
    },
    async saveClinicDraft(payload, expectedLearnerRevision, expectedDraftRevision) {
      let stored: ClinicDraftRow;
      try {
        stored = await db.transaction("rw", db.learner, db.clinicDraft, async () => {
          const learnerRevision = (await db.learner.get("current"))?.revision ?? 0;
          const old = await db.clinicDraft.get("active");
          if (learnerRevision !== expectedLearnerRevision || (old?.revision ?? 0) !== expectedDraftRevision ||
              (old && (old.learnerRevision !== learnerRevision || old.session.itemId !== payload.session.itemId)))
            throw new StorageError("REVISION_CONFLICT", "LEARN profile or writing draft changed in another tab");
          const row: ClinicDraftRow = { ...structuredClone(payload), id: "active",
            revision: expectedDraftRevision + 1, learnerRevision, savedAt: new Date().toISOString() };
          await db.clinicDraft.put(row);
          return row;
        });
      } catch (e) { throw mapError(e); }
      try {
        const reread = await db.clinicDraft.get("active");
        if (JSON.stringify(reread) !== JSON.stringify(stored))
          throw new StorageError("READBACK_MISMATCH", "Writing checkpoint was not confirmed");
        return stored;
      } catch (e) {
        if (e instanceof StorageError) throw e;
        throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e));
      }
    },
    async commitClinicDraftEvidence(next, payload, expectedLearnerRevision, expectedDraftRevision) {
      let saved: { snapshot: LearnerSnapshot; draft: ClinicDraftRow };
      try {
        saved = await db.transaction("rw", [db.learner, ...paused], async () => {
          const revision = (await db.learner.get("current"))?.revision ?? 0;
          const draft = await db.clinicDraft.get("active");
          if (revision !== expectedLearnerRevision || !draft || draft.revision !== expectedDraftRevision ||
              draft.learnerRevision !== expectedLearnerRevision || draft.session.phase !== "selfcheck" ||
              payload.session.phase !== "spot" || draft.session.itemId !== payload.session.itemId ||
              draft.session.draft !== payload.session.draft)
            throw new StorageError("REVISION_CONFLICT", "Writing first attempt or profile changed in another tab");
          const newRev = revision + 1;
          const row: ClinicDraftRow = { ...structuredClone(payload), id: "active",
            revision: expectedDraftRevision + 1, learnerRevision: newRev, savedAt: new Date().toISOString() };
          await db.learner.put({ id: "current", revision: newRev, state: next, updatedAt: row.savedAt });
          await keepPaused(expectedLearnerRevision, newRev);
          await db.clinicDraft.put(row);
          return { snapshot: { state: next, revision: newRev }, draft: row };
        });
      } catch (e) { throw mapError(e); }
      try {
        const [learner, draft] = await db.transaction("r", db.learner, db.clinicDraft,
          async () => Promise.all([db.learner.get("current"), db.clinicDraft.get("active")]));
        if (learner?.revision !== saved.snapshot.revision ||
            JSON.stringify(learner?.state) !== JSON.stringify(next) ||
            JSON.stringify(draft) !== JSON.stringify(saved.draft))
          throw new StorageError("READBACK_MISMATCH", "Writing evidence/checkpoint commit not confirmed");
        return saved;
      } catch (e) {
        if (e instanceof StorageError) throw e;
        throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e));
      }
    },
    async finishClinicDraft(next, expectedLearnerRevision, expectedDraftRevision, itemId, exactTransfer) {
      let saved: LearnerSnapshot;
      try {
        saved = await db.transaction("rw", [db.learner, ...paused], async () => {
          const revision = (await db.learner.get("current"))?.revision ?? 0;
          const draft = await db.clinicDraft.get("active");
          if (revision !== expectedLearnerRevision || !draft ||
              draft.revision !== expectedDraftRevision || draft.learnerRevision !== revision ||
              draft.session.phase !== "transfer" || draft.session.itemId !== itemId ||
              draft.input !== exactTransfer)
            throw new StorageError("REVISION_CONFLICT", "Writing response is not durably saved or is stale");
          const newRev = revision + 1;
          await db.learner.put({ id: "current", revision: newRev, state: next, updatedAt: new Date().toISOString() });
          await keepPaused(expectedLearnerRevision, newRev);
          await db.clinicDraft.delete("active");
          return { state: next, revision: newRev };
        });
      } catch (e) { throw mapError(e); }
      try {
        const [learner, draft] = await db.transaction("r", db.learner, db.clinicDraft,
          async () => Promise.all([db.learner.get("current"), db.clinicDraft.get("active")]));
        if (learner?.revision !== saved.revision || draft ||
            JSON.stringify(learner?.state) !== JSON.stringify(next))
          throw new StorageError("READBACK_MISMATCH", "Completed writing evidence was not confirmed");
        return saved;
      } catch (e) {
        if (e instanceof StorageError) throw e;
        throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e));
      }
    },
    async discardClinicDraft(expectedLearnerRevision, expectedDraftRevision) {
      try {
        await db.transaction("rw", db.learner, db.clinicDraft, async () => {
          const revision = (await db.learner.get("current"))?.revision ?? 0;
          const draft = await db.clinicDraft.get("active");
          if (revision !== expectedLearnerRevision || draft?.revision !== expectedDraftRevision)
            throw new StorageError("REVISION_CONFLICT", "Writing draft was changed or already discarded");
          await db.clinicDraft.delete("active");
        });
        if (await db.clinicDraft.get("active"))
          throw new StorageError("READBACK_MISMATCH", "Writing draft deletion not confirmed");
      } catch (e) { throw mapError(e); }
    },

    async readReadingDraft() {
      try { return (await db.readingDraft.get("active")) ?? null; }
      catch (e) { throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e)); }
    },
    async saveReadingDraft(payload, expectedLearnerRevision, expectedDraftRevision) {
      let stored: ReadingDraftRow;
      try {
        stored = await db.transaction("rw", db.learner, db.readingDraft, async () => {
          const learnerRevision = (await db.learner.get("current"))?.revision ?? 0;
          const old = await db.readingDraft.get("active");
          if (learnerRevision !== expectedLearnerRevision ||
              (old?.revision ?? 0) !== expectedDraftRevision ||
              (old && (old.learnerRevision !== learnerRevision || old.session.itemId !== payload.session.itemId)))
            throw new StorageError("REVISION_CONFLICT", "LEARN profile or reading draft changed in another tab");
          const row: ReadingDraftRow = { ...structuredClone(payload), id: "active",
            revision: expectedDraftRevision + 1, learnerRevision, savedAt: new Date().toISOString() };
          await db.readingDraft.put(row);
          return row;
        });
      } catch (e) { throw mapError(e); }
      try {
        const back = await db.readingDraft.get("active");
        if (JSON.stringify(back) !== JSON.stringify(stored))
          throw new StorageError("READBACK_MISMATCH", "Reading checkpoint was not confirmed");
        return stored;
      } catch (e) {
        if (e instanceof StorageError) throw e;
        throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e));
      }
    },
    async finishReadingDraft(next, expectedLearnerRevision, expectedDraftRevision, itemId, exactTransfer) {
      let saved: LearnerSnapshot;
      try {
        saved = await db.transaction("rw", [db.learner, ...paused], async () => {
          const revision = (await db.learner.get("current"))?.revision ?? 0;
          const draft = await db.readingDraft.get("active");
          if (revision !== expectedLearnerRevision || !draft ||
              draft.revision !== expectedDraftRevision || draft.learnerRevision !== revision ||
              draft.session.phase !== "transfer" || draft.session.itemId !== itemId ||
              draft.input !== exactTransfer)
            throw new StorageError("REVISION_CONFLICT", "Reading response was not durably saved or is stale");
          const nextRevision = revision + 1;
          await db.learner.put({ id: "current", revision: nextRevision, state: next, updatedAt: new Date().toISOString() });
          await keepPaused(expectedLearnerRevision, nextRevision);
          await db.readingDraft.delete("active");
          return { state: next, revision: nextRevision };
        });
      } catch (e) { throw mapError(e); }
      try {
        const [learner, draft] = await db.transaction("r", db.learner, db.readingDraft,
          async () => Promise.all([db.learner.get("current"), db.readingDraft.get("active")]));
        if (learner?.revision !== saved.revision || draft ||
            JSON.stringify(learner?.state) !== JSON.stringify(next))
          throw new StorageError("READBACK_MISMATCH", "Completed Reading evidence was not confirmed");
        return saved;
      } catch (e) {
        if (e instanceof StorageError) throw e;
        throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e));
      }
    },
    async discardReadingDraft(expectedLearnerRevision, expectedDraftRevision) {
      try {
        await db.transaction("rw", db.learner, db.readingDraft, async () => {
          const learnerRevision = (await db.learner.get("current"))?.revision ?? 0;
          const draft = await db.readingDraft.get("active");
          if (learnerRevision !== expectedLearnerRevision || draft?.revision !== expectedDraftRevision ||
              draft.learnerRevision !== learnerRevision)
            throw new StorageError("REVISION_CONFLICT", "Reading draft was changed or already discarded");
          await db.readingDraft.delete("active");
        });
        if (await db.readingDraft.get("active"))
          throw new StorageError("READBACK_MISMATCH", "Reading draft deletion not confirmed");
      } catch (e) { throw mapError(e); }
    },

    async readListeningDraft() {
      try { return (await db.listeningDraft.get("active")) ?? null; }
      catch (e) { throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e)); }
    },
    async saveListeningDraft(payload, expectedLearnerRevision, expectedDraftRevision) {
      let stored: ListeningDraftRow;
      try {
        stored = await db.transaction("rw", db.learner, db.listeningDraft, async () => {
          const learnerRevision = (await db.learner.get("current"))?.revision ?? 0;
          const old = await db.listeningDraft.get("active");
          if (learnerRevision !== expectedLearnerRevision ||
              (old?.revision ?? 0) !== expectedDraftRevision ||
              (old && (old.learnerRevision !== learnerRevision || old.session.lessonId !== payload.session.lessonId)))
            throw new StorageError("REVISION_CONFLICT", "LEARN profile or Listening draft changed in another tab");
          const row: ListeningDraftRow = { ...structuredClone(payload), id: "active",
            revision: expectedDraftRevision + 1, learnerRevision, savedAt: new Date().toISOString() };
          await db.listeningDraft.put(row);
          return row;
        });
      } catch (e) { throw mapError(e); }
      try {
        const back = await db.listeningDraft.get("active");
        if (JSON.stringify(back) !== JSON.stringify(stored))
          throw new StorageError("READBACK_MISMATCH", "Listening checkpoint was not confirmed");
        return stored;
      } catch (e) {
        if (e instanceof StorageError) throw e;
        throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e));
      }
    },
    async finishListeningDraft(next, expectedLearnerRevision, expectedDraftRevision, lessonId) {
      let saved: LearnerSnapshot;
      try {
        saved = await db.transaction("rw", [db.learner, ...paused], async () => {
          const revision = (await db.learner.get("current"))?.revision ?? 0;
          const draft = await db.listeningDraft.get("active");
          if (revision !== expectedLearnerRevision || !draft ||
              draft.revision !== expectedDraftRevision || draft.learnerRevision !== revision ||
              !["feedback", "review"].includes(draft.session.phase) ||
              draft.session.lessonId !== lessonId || draft.input !== "")
            throw new StorageError("REVISION_CONFLICT", "Listening checkpoint is missing, stale or not ready");
          const nextRevision = revision + 1;
          await db.learner.put({ id: "current", revision: nextRevision, state: next, updatedAt: new Date().toISOString() });
          await keepPaused(expectedLearnerRevision, nextRevision);
          await db.listeningDraft.delete("active");
          return { state: next, revision: nextRevision };
        });
      } catch (e) { throw mapError(e); }
      try {
        const [learner, draft] = await db.transaction("r", db.learner, db.listeningDraft,
          async () => Promise.all([db.learner.get("current"), db.listeningDraft.get("active")]));
        if (learner?.revision !== saved.revision || draft ||
            JSON.stringify(learner?.state) !== JSON.stringify(next))
          throw new StorageError("READBACK_MISMATCH", "Completed Listening evidence was not confirmed");
        return saved;
      } catch (e) {
        if (e instanceof StorageError) throw e;
        throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e));
      }
    },
    async discardListeningDraft(expectedLearnerRevision, expectedDraftRevision) {
      try {
        await db.transaction("rw", db.learner, db.listeningDraft, async () => {
          const learnerRevision = (await db.learner.get("current"))?.revision ?? 0;
          const draft = await db.listeningDraft.get("active");
          if (learnerRevision !== expectedLearnerRevision || draft?.revision !== expectedDraftRevision ||
              draft.learnerRevision !== learnerRevision)
            throw new StorageError("REVISION_CONFLICT", "Listening draft changed in another tab");
          await db.listeningDraft.delete("active");
        });
        if (await db.listeningDraft.get("active"))
          throw new StorageError("READBACK_MISMATCH", "Listening draft deletion not confirmed");
      } catch (e) { throw mapError(e); }
    },


    async readDialogueDraft() {
      try { return (await db.dialogueDraft.get("active")) ?? null; }
      catch (e) { throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e)); }
    },
    async saveDialogueDraft(payload, expectedLearnerRevision, expectedDraftRevision) {
      let stored: DialogueDraftRow;
      try {
        stored = await db.transaction("rw", db.learner, db.dialogueDraft, async () => {
          const learnerRevision = (await db.learner.get("current"))?.revision ?? 0;
          const old = await db.dialogueDraft.get("active");
          if (learnerRevision !== expectedLearnerRevision ||
              (old?.revision ?? 0) !== expectedDraftRevision ||
              (old && (old.learnerRevision !== learnerRevision || old.session.itemId !== payload.session.itemId)))
            throw new StorageError("REVISION_CONFLICT", "LEARN profile or Dialogue draft changed in another tab");
          const row: DialogueDraftRow = { ...structuredClone(payload), id: "active",
            revision: expectedDraftRevision + 1, learnerRevision, savedAt: new Date().toISOString() };
          await db.dialogueDraft.put(row);
          return row;
        });
      } catch (e) { throw mapError(e); }
      try {
        const back = await db.dialogueDraft.get("active");
        if (JSON.stringify(back) !== JSON.stringify(stored))
          throw new StorageError("READBACK_MISMATCH", "Dialogue checkpoint was not confirmed");
        return stored;
      } catch (e) {
        if (e instanceof StorageError) throw e;
        throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e));
      }
    },
    async finishDialogueDraft(next, expectedLearnerRevision, expectedDraftRevision, itemId, exactTransfer) {
      let saved: LearnerSnapshot;
      try {
        saved = await db.transaction("rw", [db.learner, ...paused], async () => {
          const revision = (await db.learner.get("current"))?.revision ?? 0;
          const draft = await db.dialogueDraft.get("active");
          if (revision !== expectedLearnerRevision || !draft ||
              draft.revision !== expectedDraftRevision || draft.learnerRevision !== revision ||
              draft.session.phase !== "transfer" || draft.session.itemId !== itemId ||
              draft.input !== exactTransfer)
            throw new StorageError("REVISION_CONFLICT", "Dialogue response is not durably saved or is stale");
          const newRevision = revision + 1;
          await db.learner.put({ id: "current", revision: newRevision, state: next, updatedAt: new Date().toISOString() });
          await keepPaused(expectedLearnerRevision, newRevision);
          await db.dialogueDraft.delete("active");
          return { state: next, revision: newRevision };
        });
      } catch (e) { throw mapError(e); }
      try {
        const [learner, draft] = await db.transaction("r", db.learner, db.dialogueDraft,
          async () => Promise.all([db.learner.get("current"), db.dialogueDraft.get("active")]));
        if (learner?.revision !== saved.revision || draft ||
            JSON.stringify(learner?.state) !== JSON.stringify(next))
          throw new StorageError("READBACK_MISMATCH", "Completed Dialogue evidence not confirmed");
        return saved;
      } catch (e) {
        if (e instanceof StorageError) throw e;
        throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e));
      }
    },
    async discardDialogueDraft(expectedLearnerRevision, expectedDraftRevision) {
      try {
        await db.transaction("rw", db.learner, db.dialogueDraft, async () => {
          const learnerRevision = (await db.learner.get("current"))?.revision ?? 0;
          const draft = await db.dialogueDraft.get("active");
          if (learnerRevision !== expectedLearnerRevision || draft?.revision !== expectedDraftRevision ||
              draft.learnerRevision !== learnerRevision)
            throw new StorageError("REVISION_CONFLICT", "Dialogue draft was changed in another tab");
          await db.dialogueDraft.delete("active");
        });
        if (await db.dialogueDraft.get("active"))
          throw new StorageError("READBACK_MISMATCH", "Dialogue draft deletion not confirmed");
      } catch (e) { throw mapError(e); }
    },


    async readPictureDraft() {
      try { return (await db.pictureDraft.get("active")) ?? null; }
      catch (e) { throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e)); }
    },
    async savePictureDraft(payload, expectedLearnerRevision, expectedDraftRevision) {
      let stored: PictureDraftRow;
      try {
        stored = await db.transaction("rw", db.learner, db.pictureDraft, async () => {
          const learnerRevision = (await db.learner.get("current"))?.revision ?? 0;
          const old = await db.pictureDraft.get("active");
          if (learnerRevision !== expectedLearnerRevision ||
              (old?.revision ?? 0) !== expectedDraftRevision ||
              (old && (old.learnerRevision !== learnerRevision || old.session.lessonId !== payload.session.lessonId)))
            throw new StorageError("REVISION_CONFLICT", "LEARN profile or Picture Mission draft changed in another tab");
          const row: PictureDraftRow = { ...structuredClone(payload), id: "active",
            revision: expectedDraftRevision + 1, learnerRevision, savedAt: new Date().toISOString() };
          await db.pictureDraft.put(row);
          return row;
        });
      } catch (e) { throw mapError(e); }
      try {
        const back = await db.pictureDraft.get("active");
        if (JSON.stringify(back) !== JSON.stringify(stored))
          throw new StorageError("READBACK_MISMATCH", "Picture Mission checkpoint was not confirmed");
        return stored;
      } catch (e) {
        if (e instanceof StorageError) throw e;
        throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e));
      }
    },
    async finishPictureDraft(next, expectedLearnerRevision, expectedDraftRevision, lessonId, exactTransfer) {
      let saved: LearnerSnapshot;
      try {
        saved = await db.transaction("rw", [db.learner, ...paused], async () => {
          const revision = (await db.learner.get("current"))?.revision ?? 0;
          const draft = await db.pictureDraft.get("active");
          if (revision !== expectedLearnerRevision || !draft ||
              draft.revision !== expectedDraftRevision || draft.learnerRevision !== revision ||
              draft.session.phase !== "transfer" || draft.session.lessonId !== lessonId ||
              !draft.session.first || draft.input !== exactTransfer)
            throw new StorageError("REVISION_CONFLICT", "Picture Mission checkpoint missing, stale or not ready");
          const nextRevision = revision + 1;
          await db.learner.put({ id: "current", revision: nextRevision, state: next, updatedAt: new Date().toISOString() });
          await keepPaused(expectedLearnerRevision, nextRevision);
          await db.pictureDraft.delete("active");
          return { state: next, revision: nextRevision };
        });
      } catch (e) { throw mapError(e); }
      try {
        const [learner, draft] = await db.transaction("r", db.learner, db.pictureDraft,
          async () => Promise.all([db.learner.get("current"), db.pictureDraft.get("active")]));
        if (learner?.revision !== saved.revision || draft ||
            JSON.stringify(learner?.state) !== JSON.stringify(next))
          throw new StorageError("READBACK_MISMATCH", "Completed Picture Mission evidence was not confirmed");
        return saved;
      } catch (e) {
        if (e instanceof StorageError) throw e;
        throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e));
      }
    },
    async discardPictureDraft(expectedLearnerRevision, expectedDraftRevision) {
      try {
        await db.transaction("rw", db.learner, db.pictureDraft, async () => {
          const learnerRevision = (await db.learner.get("current"))?.revision ?? 0;
          const draft = await db.pictureDraft.get("active");
          if (learnerRevision !== expectedLearnerRevision || draft?.revision !== expectedDraftRevision ||
              draft.learnerRevision !== learnerRevision)
            throw new StorageError("REVISION_CONFLICT", "Picture Mission draft was changed in another tab");
          await db.pictureDraft.delete("active");
        });
        if (await db.pictureDraft.get("active"))
          throw new StorageError("READBACK_MISMATCH", "Picture Mission draft deletion not confirmed");
      } catch (e) { throw mapError(e); }
    },


    async readDiagnosticDraft() {
      try { return (await db.diagnosticDraft.get("active")) ?? null; }
      catch (e) { throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e)); }
    },
    async saveDiagnosticDraft(payload, expectedLearnerRevision, expectedDraftRevision) {
      let stored: DiagnosticDraftRow;
      try {
        stored = await db.transaction("rw", db.learner, db.diagnosticDraft, async () => {
          const learnerRevision = (await db.learner.get("current"))?.revision ?? 0;
          const old = await db.diagnosticDraft.get("active");
          if (learnerRevision !== expectedLearnerRevision ||
              (old?.revision ?? 0) !== expectedDraftRevision ||
              (old && (old.learnerRevision !== learnerRevision || old.session.baselineId !== payload.session.baselineId)))
            throw new StorageError("REVISION_CONFLICT", "LEARN profile or Diagnostic checkpoint changed in another tab");
          const row: DiagnosticDraftRow = { ...structuredClone(payload), id: "active",
            revision: expectedDraftRevision + 1, learnerRevision, savedAt: new Date().toISOString() };
          await db.diagnosticDraft.put(row);
          return row;
        });
      } catch (e) { throw mapError(e); }
      try {
        const back = await db.diagnosticDraft.get("active");
        if (JSON.stringify(back) !== JSON.stringify(stored))
          throw new StorageError("READBACK_MISMATCH", "Diagnostic draft readback was not confirmed");
        return stored;
      } catch (e) {
        if (e instanceof StorageError) throw e;
        throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e));
      }
    },
    async commitDiagnosticDraftStep(next, payload, skill, expectedLearnerRevision, expectedDraftRevision) {
      let result: { snapshot: LearnerSnapshot; draft: DiagnosticDraftRow };
      try {
        result = await db.transaction("rw", [db.learner, ...paused], async () => {
          const revision = (await db.learner.get("current"))?.revision ?? 0;
          const old = await db.diagnosticDraft.get("active");
          // PER-01: a run with a listening part goes reading → listening → writing; one without it reading → writing.
          const withListening = old?.session.listening !== undefined;
          const expectedStep = skill === "reading" ? "reading_feedback" : skill === "listening" ? "listening_feedback" : "writing_check";
          const nextStep = skill === "reading" ? (withListening ? "listening" : "writing") : skill === "listening" ? "writing" : "speaking";
          if (revision !== expectedLearnerRevision || !old ||
              old.revision !== expectedDraftRevision || old.learnerRevision !== revision ||
              (payload.session.listening !== undefined) !== withListening ||
              old.session.step !== expectedStep || payload.session.step !== nextStep ||
              old.session.baselineId !== payload.session.baselineId ||
              old.contentFingerprint !== payload.contentFingerprint ||
              payload.input !== "" || payload.pick !== null ||
              !payload.session.saved.includes(skill) ||
              payload.session.saved.length !== old.session.saved.length + 1)
            throw new StorageError("REVISION_CONFLICT", "Diagnostic step changed or first attempt not confirmed");
          const newRevision = revision + 1;
          const now = new Date().toISOString();
          const draft: DiagnosticDraftRow = { ...structuredClone(payload), id: "active",
            revision: old.revision + 1, learnerRevision: newRevision, savedAt: now };
          await db.learner.put({ id: "current", revision: newRevision, state: next, updatedAt: now });
          await keepPaused(expectedLearnerRevision, newRevision);
          await db.diagnosticDraft.put(draft);
          return { snapshot: { state: next, revision: newRevision }, draft };
        });
      } catch (e) { throw mapError(e); }
      try {
        const [learn, draft] = await db.transaction("r", db.learner, db.diagnosticDraft,
          async () => Promise.all([db.learner.get("current"), db.diagnosticDraft.get("active")]));
        if (learn?.revision !== result.snapshot.revision ||
            JSON.stringify(learn?.state) !== JSON.stringify(next) ||
            JSON.stringify(draft) !== JSON.stringify(result.draft))
          throw new StorageError("READBACK_MISMATCH", "Diagnostic step evidence and checkpoint are not confirmed");
        return result;
      } catch (e) {
        if (e instanceof StorageError) throw e;
        throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e));
      }
    },
    async finishDiagnosticDraft(next, expectedLearnerRevision, expectedDraftRevision, exactText, voiceOnly) {
      let saved: LearnerSnapshot;
      try {
        saved = await db.transaction("rw", [db.learner, ...paused], async () => {
          const revision = (await db.learner.get("current"))?.revision ?? 0;
          const old = await db.diagnosticDraft.get("active");
          const speechAccepted = voiceOnly
            ? old?.session.step === "speaking" && exactText === "" && old.input === ""
            : old?.session.step === "speaking_check" && old.session.speaking.text === exactText && old.input === "";
          if (revision !== expectedLearnerRevision || !old ||
              old.revision !== expectedDraftRevision || old.learnerRevision !== revision ||
              !old.session.saved.includes("reading") || !old.session.saved.includes("writing") ||
              // A listening part that was not skipped must be on record before the run can finish.
              (old.session.listening !== undefined && !old.session.listening.skipped && !old.session.saved.includes("listening")) ||
              !speechAccepted)
            throw new StorageError("REVISION_CONFLICT", "Diagnostic speaking evidence stale or not confirmed");
          const newRevision = revision + 1;
          await db.learner.put({ id: "current", revision: newRevision, state: next, updatedAt: new Date().toISOString() });
          await keepPaused(expectedLearnerRevision, newRevision);
          await db.diagnosticDraft.delete("active");
          return { state: next, revision: newRevision };
        });
      } catch (e) { throw mapError(e); }
      try {
        const [learner, draft] = await db.transaction("r", db.learner, db.diagnosticDraft,
          async () => Promise.all([db.learner.get("current"), db.diagnosticDraft.get("active")]));
        if (learner?.revision !== saved.revision || draft ||
            JSON.stringify(learner?.state) !== JSON.stringify(next))
          throw new StorageError("READBACK_MISMATCH", "Completed Diagnostic evidence not confirmed");
        return saved;
      } catch (e) {
        if (e instanceof StorageError) throw e;
        throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e));
      }
    },
    async discardDiagnosticDraft(expectedLearnerRevision, expectedDraftRevision) {
      try {
        await db.transaction("rw", db.learner, db.diagnosticDraft, async () => {
          const learnerRevision = (await db.learner.get("current"))?.revision ?? 0;
          const old = await db.diagnosticDraft.get("active");
          if (learnerRevision !== expectedLearnerRevision || !old ||
              old.revision !== expectedDraftRevision || old.learnerRevision !== learnerRevision)
            throw new StorageError("REVISION_CONFLICT", "Diagnostic draft changed in another tab");
          await db.diagnosticDraft.delete("active");
        });
        if (await db.diagnosticDraft.get("active"))
          throw new StorageError("READBACK_MISMATCH", "Diagnostic draft deletion not confirmed");
      } catch (e) { throw mapError(e); }
    },
    close() { db.close(); },
  };
}
