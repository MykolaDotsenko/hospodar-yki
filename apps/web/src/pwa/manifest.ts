/**
 * Offline manifest (WEB-05/WEB-06): which built files form the app shell (always precached by the service worker)
 * and which media form optional, explicitly downloaded packs. Pure; used by the build plugin and the app.
 * A video is offered offline only with its captions in the same build (A11Y-03): without them it is not playable here.
 * The captions themselves are small text files and belong to the shell. The stories read aloud take more space
 * than all other recordings together, so they are a pack of their own: the short recordings can be saved without them.
 * The sentences of the dictionary words are thousands of tiny files, more than all recordings of the tasks: a pack of their own too.
 */
export interface OfflineFile { url: string; bytes: number; sha256?: string }
export interface OfflinePack { id: "audio" | "words" | "stories" | "pictures" | "video"; title_uk: string; files: OfflineFile[]; bytes: number }
export interface OfflineManifest { buildId: string; shell: string[]; shellBytes: number; packs: OfflinePack[]; notOffline: { videos: number } }

const ext = (f: string) => (f.split("?")[0]!.match(/\.([a-z0-9]+)$/i)?.[1] ?? "").toLowerCase();
const SHELL = new Set(["html", "js", "css", "svg", "woff", "woff2", "ico", "json", "webmanifest", "vtt", "bin"]);
const AUDIO = new Set(["mp3", "ogg", "oga", "opus", "wav", "m4a"]);
const PICTURES = new Set(["jpg", "jpeg", "png", "webp", "gif", "avif"]);
const VIDEO = new Set(["webm", "mp4", "m4v", "mov"]);

/** `assets/jenni-puhekieli-DR7TKUfw.webm` → `jenni-puhekieli`; its captions are `jenni-puhekieli.fi-….vtt`. A story read
 *  aloud has captions named the same way; no other recording has. */
const mediaName = (url: string) => url.split("/").pop()!.replace(/(-[\w-]{8})?\.[a-z0-9]+$/i, "");

/** The recordings of `assets/audio/words/` `assets/audio/sentences/` and `assets/audio/games/` are named after their banks; no other recording begins so (offline.test.ts). */
export const wordRecording = (url: string): boolean => /^(?:cw|tw|ow|iw|ctx(?!-dialog)|rektio|gw|gb|gc|gr|gx|gl)-/.test(url.split("/").pop()!);

export function planOffline(files: OfflineFile[], buildId: string): OfflineManifest {
  if (!/^[a-f0-9]{8,64}$/.test(buildId)) throw new TypeError("buildId must be a hex digest");
  const list = files.filter(f => !f.url.endsWith(".map") && f.url !== "sw.js" && f.url !== "offline-manifest.json")
    .sort((a, b) => a.url.localeCompare(b.url));
  const shellFiles = list.filter(f => SHELL.has(ext(f.url)));
  if (!shellFiles.some(f => f.url === "index.html")) throw new Error("index.html missing from the shell");
  const captioned = (f: OfflineFile) => list.some(c => ext(c.url) === "vtt" && c.url.split("/").pop()!.startsWith(mediaName(f.url) + "."));
  const pack = (id: OfflinePack["id"], title_uk: string, kinds: Set<string>, only: (f: OfflineFile) => boolean = () => true): OfflinePack => {
    const fs = list.filter(f => kinds.has(ext(f.url)) && only(f));
    return { id, title_uk, files: fs, bytes: fs.reduce((n, f) => n + f.bytes, 0) };
  };
  return {
    buildId, shell: shellFiles.map(f => f.url), shellBytes: shellFiles.reduce((n, f) => n + f.bytes, 0),
    packs: [pack("audio", "Аудіо: аудіювання, записи текстів бібліотеки, медіатека й записи для іспиту", AUDIO, f => !captioned(f) && !wordRecording(f.url)),
      pack("words", "Слова, речення й ігри на слух", AUDIO, f => wordRecording(f.url)),
      pack("stories", "Новели живим голосом", AUDIO, captioned), pack("pictures", "Фото: фото-місії, медіатека й слова словника", PICTURES),
      pack("video", "Відео: аудіювання з живими людьми, разом із субтитрами", VIDEO, captioned)].filter(p => p.id === "audio" || p.id === "pictures" || p.files.length > 0),
    notOffline: { videos: list.filter(f => VIDEO.has(ext(f.url)) && !captioned(f)).length },
  };
}

export type PackState = "downloaded" | "partial" | "online_only";
/** Honest status: "downloaded" only when every file of the pack is cached. */
export const packState = (total: number, cached: number): PackState => total > 0 && cached === total ? "downloaded" : cached > 0 ? "partial" : "online_only";

