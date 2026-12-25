/**
 * One saving at a time, whichever screen started it (UC-02, WEB-05): begun from a task it goes on when the learner moves to
 * the next one, and «Офлайн-доступ» shows the same progress instead of starting the files a second time.
 */
import { useSyncExternalStore } from "react";
import type { OfflineFile, OfflineManifest, OfflinePack } from "./manifest.ts";
import { downloadPack, type CachesLike, type DownloadResult } from "./offline.ts";

export type Saving = { id: OfflinePack["id"]; done: number; total: number };
let now: Saving | null = null;
const listeners = new Set<() => void>();
const say = (next: Saving | null) => { now = next; listeners.forEach(l => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useSaving = (): Saving | null => useSyncExternalStore(subscribe, () => now);

/** Saves a pack, or some of its files. Null: another saving is under way, nothing was started. */
export async function save(pack: OfflinePack, files: OfflineFile[] = pack.files, store: CachesLike = caches, run: typeof downloadPack = downloadPack): Promise<DownloadResult | null> {
  if (now) return null;
  say({ id: pack.id, done: 0, total: files.length });
  try { return await run({ ...pack, files }, store, (done, total) => say({ id: pack.id, done, total })); }
  finally { say(null); }
}

/** The pack a file of this build belongs to, by its address on the page. */
export function packOf(manifest: OfflineManifest, src: string, base: string): { pack: OfflinePack; file: OfflineFile } | null {
  const href = new URL(src, base).href;
  for (const pack of manifest.packs) {
    const file = pack.files.find(f => new URL(f.url, base).href === href);
    if (file) return { pack, file };
  }
  return null;
}

/** Why a file did not stay on the device, in plain Ukrainian. */
export const SAVE_PROBLEM_UK: Record<Exclude<DownloadResult, { ok: true }>["reason"], string> = {
  NETWORK: "немає з'єднання", HTTP: "файл недоступний на сервері", SIZE_MISMATCH: "файл пошкоджено під час завантаження", HASH_MISMATCH: "файл не збігається з перевіреною версією", QUOTA_OR_DISK_FULL: "бракує місця на пристрої", CACHE_READBACK_FAILED: "не вдалося перевірити файл у локальному кеші",
};
