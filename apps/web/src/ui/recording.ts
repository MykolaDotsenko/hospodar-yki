import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Why a task recording cannot play here (R7-10, R11-13): the browser has no decoder for its format, the device is offline
 * and the file is not in the offline media cache, or the load itself failed. A fact about the device, never about the
 * learner — and never a reason to count a listen, score an answer or invent a fallback recording.
 */
export type RecordingProblem = "unsupported" | "offline_missing" | "failed";

const MIME: Record<string, string> = {
  ogg: "audio/ogg; codecs=vorbis", oga: "audio/ogg; codecs=vorbis", opus: "audio/ogg; codecs=opus",
  mp3: "audio/mpeg", wav: "audio/wav", m4a: "audio/mp4",
};
const extension = (src: string) => /\.([a-z0-9]+)(?:[?#].*)?$/i.exec(src)?.[1]?.toLowerCase() ?? null;

/** The media type a browser is asked about for this file (by extension; Vite keeps it in hashed names). */
export function audioMime(src: string): string | null {
  const ext = extension(src);
  return ext ? MIME[ext] ?? null : null;
}

/** «OGG», «MP3» — how the notice names the format. */
export const formatName = (src: string) => (extension(src) ?? "").toUpperCase();

/** A fresh browser media resource for an explicit retry/replay of the identical local file. The offline SW matches
 * media with ignoreSearch, so a saved recording still uses its verified bytes rather than the network. */
export function recordingAttemptUrl(src: string, base: string, attempt: number): string {
  const url = new URL(src, base);
  if (url.origin !== new URL(base).origin || !/^https?:$/.test(url.protocol)) return src;
  url.searchParams.set("hyk-listen", String(attempt));
  return url.href;
}

export interface RecordingEnv { canPlayType(mime: string): string; online: boolean; cached(url: string): Promise<boolean> }

/**
 * A check that plays, loads and counts nothing: the browser's own answer about the format first, then «offline and not
 * saved on this device». null = no known problem (the load may still fail; that is reported by the media error).
 */
export async function recordingProblem(src: string, env: RecordingEnv): Promise<RecordingProblem | null> {
  const mime = audioMime(src);
  if (mime && env.canPlayType(mime) === "") return "unsupported";
  if (!env.online && !(await env.cached(src))) return "offline_missing";
  return null;
}

function browserEnv(): RecordingEnv {
  return {
    canPlayType: mime => document.createElement("audio").canPlayType(mime),
    online: navigator.onLine,
    // The service worker answers media from its offline cache; without the Cache API nothing can be saved offline.
    cached: async url => {
      try { return typeof caches !== "undefined" && (await caches.match(new URL(url, document.baseURI).href)) !== undefined; }
      catch { return false; }
    },
  };
}

/**
 * The recording's problem for this device, re-checked when the network comes or goes. `failed()` is the media element's
 * error event; a more specific pre-check answer (format, offline) is kept over it. `recheck()` clears a failure so the
 * learner can try again (the caller reloads the element).
 */
export function useRecordingProblem(src: string | null | undefined, env: () => RecordingEnv = browserEnv) {
  const [problem, setProblem] = useState<RecordingProblem | null>(null);
  const seq = useRef(0);
  const recheck = useCallback(() => {
    const mine = ++seq.current;
    if (!src) { setProblem(null); return; }
    void recordingProblem(src, env()).then(p => { if (seq.current === mine) setProblem(p); });
  }, [src, env]);
  useEffect(() => {
    recheck();
    window.addEventListener("online", recheck);
    window.addEventListener("offline", recheck);
    return () => { seq.current++; window.removeEventListener("online", recheck); window.removeEventListener("offline", recheck); };
  }, [recheck]);
  const failed = useCallback(() => setProblem(p => p ?? "failed"), []);
  return { problem, failed, recheck };
}

/** What happened, in one plain Ukrainian sentence (a system notice also in the Finnish exam). */
export function recordingProblemUk(problem: RecordingProblem, src: string): string {
  switch (problem) {
    case "unsupported": return `Браузер на цьому пристрої не відтворює записи формату ${formatName(src) || "цього запису"}.`;
    case "offline_missing": return "Немає мережі, а цей запис не збережений на пристрої.";
    case "failed": return "Запис не завантажився.";
  }
}

/** How to avoid it next time — null when retrying now is the whole answer. */
export function recordingNextTimeUk(problem: RecordingProblem): string | null {
  switch (problem) {
    case "unsupported": return "Слухати можна в іншому браузері — наприклад, Firefox або Chrome.";
    case "offline_missing": return "Щоб слухати без інтернету, збережи аудіо заздалегідь: «Офлайн-доступ» на головній.";
    case "failed": return null;
  }
}
