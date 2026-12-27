/**
 * «Мій словник» on this device (domain ownWords.ts): one row per word in its OWN database, so catching a word in the
 * middle of a task never touches the learner's progress, its revision or a paused draft. The learner's own picture of a
 * word lives beside it and never leaves the device: it is not in the export (the screen says so).
 *
 * Every write is one transaction with a compare-and-swap on the row's revision (another tab's newer word is never
 * overwritten) and is read back before it counts as saved. Nothing here is evidence of a skill or an exam result.
 */
import Dexie, { type Table } from "dexie";
import { editOwnWord, newOwnWord, OwnWordError, reviewCard, type Recall, validOwnWord, validOwnWords, type OwnWord, type OwnWordInput } from "@hospodar/domain";
import { isQuotaFailure } from "./browserStorageHealth.ts";
import { StorageError } from "./learnerRepository.ts";

export const WORD_DB_NAME = "hospodar-yki:web-words:v1";
export const PICTURE_MAX_BYTES = 600 * 1024;
export interface WordPicture { bytes: ArrayBuffer; type: "image/jpeg"; width: number; height: number }
interface WordRow { id: string; revision: number; word: OwnWord; hasPicture: boolean; savedAt: string }
interface PictureRow extends WordPicture { id: string }
export interface StoredWord { word: OwnWord; revision: number; hasPicture: boolean }
/** Rows this build cannot read are counted, never shown as words and never deleted silently. */
export interface StoredWords { words: StoredWord[]; unreadable: number }

export interface WordStore {
  all(): Promise<StoredWords>;
  picture(id: string): Promise<WordPicture | null>;
  add(input: OwnWordInput, picture?: WordPicture | null, now?: Date): Promise<StoredWord>;
  /** Several words at once (a theme set): all of them or none. Words already in the dictionary are left as they are. */
  addMany(inputs: readonly OwnWordInput[], now?: Date): Promise<{ added: number; already: number }>;
  /** `picture`: undefined keeps the stored one, null removes it. */
  edit(id: string, revision: number, input: OwnWordInput, picture?: WordPicture | null): Promise<StoredWord>;
  /** One first answer of a session in the 1/3/7/14/30 schedule. */
  review(id: string, revision: number, recall: Recall, now?: Date): Promise<StoredWord>;
  remove(id: string, revision: number): Promise<void>;
  count(): Promise<number>;
  eraseAll(): Promise<void>;
  /** Words of a verified copy, into an empty dictionary only. */
  restore(words: readonly OwnWord[]): Promise<void>;
}

class WordDb extends Dexie {
  words!: Table<WordRow, string>;
  pictures!: Table<PictureRow, string>;
  constructor(name: string) { super(name); this.version(1).stores({ words: "id", pictures: "id" }); }
}
const failure = (e: unknown): Error => e instanceof StorageError || e instanceof OwnWordError ? e
  : new StorageError(isQuotaFailure(e) ? "QUOTA_OR_DISK_FULL" : "SAVE_FAILED", String((e as Error)?.message ?? e));
const wordId = () => `o-${crypto.randomUUID()}`;
const shown = (r: WordRow): StoredWord => ({ word: r.word, revision: r.revision, hasPicture: r.hasPicture });
const validPicture = (p: WordPicture) => p.type === "image/jpeg" && p.bytes.byteLength > 0 && p.bytes.byteLength <= PICTURE_MAX_BYTES && p.width > 0 && p.height > 0;

export function createWordStore(dbName: string = WORD_DB_NAME): WordStore {
  const db = new WordDb(dbName);
  const tables = [db.words, db.pictures];
  /** Success is only what a fresh read returns. */
  async function readBack(row: WordRow): Promise<StoredWord> {
    let back: WordRow | undefined;
    try { back = await db.words.get(row.id); } catch (e) { throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e)); }
    if (!back || JSON.stringify(back) !== JSON.stringify(row)) throw new StorageError("READBACK_MISMATCH", "The word was not read back as saved");
    return shown(back);
  }
  const current = async (id: string, revision: number): Promise<WordRow> => {
    const row = await db.words.get(id);
    if (!row || row.revision !== revision) throw new StorageError("REVISION_CONFLICT", "The word was changed in another tab");
    return row;
  };
  return {
    async all() {
      let rows: WordRow[];
      try { rows = await db.words.toArray(); } catch (e) { throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e)); }
      const words = rows.filter(r => validOwnWord(r.word) && r.word.id === r.id);
      return { words: words.map(shown).sort((a, b) => b.word.addedAt.localeCompare(a.word.addedAt) || a.word.fi.localeCompare(b.word.fi, "fi")), unreadable: rows.length - words.length };
    },
    async picture(id) {
      try { const p = await db.pictures.get(id); return p ? { bytes: p.bytes, type: p.type, width: p.width, height: p.height } : null; }
      catch (e) { throw new StorageError("READ_FAILED", String((e as Error)?.message ?? e)); }
    },
    async add(input, picture = null, now = new Date()) {
      if (picture && !validPicture(picture)) throw new StorageError("SAVE_FAILED", "The picture is not a prepared JPEG");
      try {
        const row = await db.transaction("rw", tables, async () => {
          const word = newOwnWord(input, (await db.words.toArray()).map(r => r.word), wordId(), now);
          const r: WordRow = { id: word.id, revision: 1, word, hasPicture: !!picture, savedAt: now.toISOString() };
          await db.words.add(r);
          if (picture) await db.pictures.put({ id: word.id, ...picture });
          return r;
        });
        return await readBack(row);
      } catch (e) { throw failure(e); }
    },
    async addMany(inputs, now = new Date()) {
      try {
        const rows = await db.transaction("rw", db.words, async () => {
          const have = (await db.words.toArray()).map(r => r.word), fresh: WordRow[] = [];
          for (const input of inputs) {
            try {
              const word = newOwnWord(input, have, wordId(), now);
              have.push(word); fresh.push({ id: word.id, revision: 1, word, hasPicture: false, savedAt: now.toISOString() });
            } catch (e) { if (!(e instanceof OwnWordError) || e.code !== "DUPLICATE") throw e; }
          }
          await db.words.bulkAdd(fresh);
          return fresh;
        });
        const back = await db.words.bulkGet(rows.map(r => r.id));
        if (JSON.stringify(back) !== JSON.stringify(rows)) throw new StorageError("READBACK_MISMATCH", "The words were not read back as saved");
        return { added: rows.length, already: inputs.length - rows.length };
      } catch (e) { throw failure(e); }
    },
    async edit(id, revision, input, picture) {
      if (picture && !validPicture(picture)) throw new StorageError("SAVE_FAILED", "The picture is not a prepared JPEG");
      try {
        const row = await db.transaction("rw", tables, async () => {
          const old = await current(id, revision);
          const word = editOwnWord(old.word, input, (await db.words.toArray()).map(r => r.word));
          const r: WordRow = { id, revision: revision + 1, word, hasPicture: picture === undefined ? old.hasPicture : !!picture, savedAt: new Date().toISOString() };
          await db.words.put(r);
          if (picture) await db.pictures.put({ id, ...picture });
          else if (picture === null) await db.pictures.delete(id);
          return r;
        });
        return await readBack(row);
      } catch (e) { throw failure(e); }
    },
    async review(id, revision, recall, now = new Date()) {
      try {
        const row = await db.transaction("rw", db.words, async () => {
          const old = await current(id, revision);
          const r: WordRow = { ...old, revision: revision + 1, word: { ...old.word, card: reviewCard(old.word.card, recall, now) }, savedAt: now.toISOString() };
          await db.words.put(r);
          return r;
        });
        return await readBack(row);
      } catch (e) { throw failure(e); }
    },
    async remove(id, revision) {
      try {
        await db.transaction("rw", tables, async () => { await current(id, revision); await db.words.delete(id); await db.pictures.delete(id); });
      } catch (e) { throw failure(e); }
      if (await db.words.get(id) || await db.pictures.get(id)) throw new StorageError("DELETE_NOT_VERIFIED", "The word is still stored");
    },
    async count() { return db.words.count(); },
    async eraseAll() {
      try { await db.transaction("rw", tables, async () => { await db.words.clear(); await db.pictures.clear(); }); } catch (e) { throw failure(e); }
      if (await db.words.count() || await db.pictures.count()) throw new StorageError("DELETE_NOT_VERIFIED", "Some words are still stored");
    },
    async restore(words) {
      if (!validOwnWords(words)) throw new StorageError("SAVE_FAILED", "The copy holds a word this version cannot read");
      const savedAt = new Date().toISOString();
      const rows: WordRow[] = words.map(word => ({ id: word.id, revision: 1, word, hasPicture: false, savedAt }));
      try {
        await db.transaction("rw", tables, async () => {
          if (await db.words.count() || await db.pictures.count()) throw new StorageError("DESTINATION_NOT_EMPTY", "The dictionary already has words");
          await db.words.bulkAdd(rows);
        });
        const back = await db.words.bulkGet(rows.map(r => r.id));
        if (JSON.stringify(back) !== JSON.stringify(rows)) throw new StorageError("READBACK_MISMATCH", "The words were not read back as saved");
      } catch (e) { throw failure(e); }
    },
  };
}

/** The longest side of a stored picture: sharp enough beside a word, small enough for thousands of words. */
export const PICTURE_SIDE = 640;
/** The learner's own photo as a small JPEG, made on the device (a phone photo is 3–8 MB; its place and camera data are left behind). */
export async function preparePicture(file: Blob): Promise<WordPicture> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const k = Math.min(1, PICTURE_SIDE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * k)), height = Math.max(1, Math.round(bitmap.height * k));
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const ink = canvas.getContext("2d");
    if (!ink) throw new Error("no canvas");
    ink.fillStyle = "#fff"; ink.fillRect(0, 0, width, height);                 // a transparent PNG gets paper, not black
    ink.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, "image/jpeg", 0.82));
    if (!blob || blob.type !== "image/jpeg") throw new Error("no JPEG");
    return { bytes: await blob.arrayBuffer(), type: "image/jpeg", width, height };
  } finally { bitmap.close(); }
}
