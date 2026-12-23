/**
 * Repo media for apps/web, read from the physical owners' manifests (assets/*, learning/…/librivox-human.json,
 * sources/youtube). Every item passes the domain rights gate AND must exist as a bundled file; anything else is
 * dropped and listed in `refused` (shown to reviewers, never silently used). YouTube is link-only — no embed.
 */
import { admitMedia, admitVideo, type MediaEntry } from "@hospodar/domain";
import audioManifest from "../../../../assets/audio/available.json";
import videoManifest from "../../../../assets/video/open/available.json";
import pictureManifest from "../../../../assets/images/pictures/available.json";
import wordPhotoManifest from "../../../../assets/images/words/available.json";
import illustrationManifest from "../../../../assets/images/illustrations/library.json";
import librivoxManifest from "../../../../learning/exercises/b1/audio-training/librivox-human.json";
import videoExercises from "../../../../learning/exercises/video/exercises.json";
import { learnerPool } from "./release.ts";

const files = import.meta.glob([
  "../../../../assets/audio/open/**/*.{ogg,oga,mp3}", "../../../../assets/audio/segments/**/*.ogg", "../../../../assets/audio/human/librivox/**/*.ogg",
  "../../../../assets/video/open/*.webm", "../../../../assets/video/open/*.vtt", "../../../../assets/images/pictures/*.jpg", "../../../../assets/images/words/*.jpg", "../../../../assets/images/illustrations/*.svg",
], { query: "?url", import: "default", eager: true }) as Record<string, string>;
const urlOf = (repoPath: string) => Object.entries(files).find(([k]) => k.endsWith("/" + repoPath))?.[1] ?? null;

export interface Credit { credit: string; licence: string; licenceUrl: string | null; source: string | null }
export type Admitted<T> = T & { url: string; credit: Credit };
export const refused: { id: string; reason: string }[] = [];

function admit<T extends MediaEntry>(items: T[]): Admitted<T>[] {
  return items.flatMap(e => {
    const g = admitMedia(e);
    const url = urlOf(e.path);
    if (!g.ok || !url) { refused.push({ id: e.id, reason: g.ok ? "file not bundled" : g.reason }); return []; }
    return [{ ...e, url, credit: { credit: g.credit, licence: g.licence, licenceUrl: e.license_url ?? null, source: g.source } }];
  });
}
/** Commons page title → readable source title ("File:Fi-Suomi_johdanto.ogg" → "Fi-Suomi johdanto"). */
export const sourceTitle = (source: string | null, fallback: string) => {
  const s = source ? decodeURIComponent(source) : "";
  const skn = /\/SKN\w*?_([A-Za-zÅÄÖåäö]+)_\d+\.mp3$/.exec(s);
  if (skn) return `Murrenäyte: ${skn[1]}`;
  const m = /File:(?:Fi-)?([^/?#]+)\.(ogg|oga|mp3|webm|jpg)$/i.exec(s);
  return m ? m[1]!.replace(/_/g, " ") : fallback;
};

/** `title_fi` overrides a file-name title that is English or lost its ä («Numbers 1 to 24», «Artjarvi»). */
type AudioEntry = MediaEntry & { kind: string; title_fi?: string; topic?: string; level?: string; parent?: string; approx_duration_seconds?: number; model_source_note_uk?: string };
const audio = admit((audioManifest as unknown as { items: AudioEntry[] }).items);
const CEFR_RANK: Record<string, number> = { A1: 1, A2: 2, B1: 3, "B1+": 3.5, B2: 4, C1: 5, C2: 6 };
/** Lower bound of an editor's level estimate («A2-B1» → A2); an unknown level sorts last. */
const easiest = (level?: string) => CEFR_RANK[/([ABC][12]\+?)/.exec(level ?? "")?.[1] ?? ""] ?? 9;
/** Whole open recordings, easiest first (lower bound of the level estimate; stable within a level). */
export const openRecordings = audio.filter(a => a.kind === "original_recording").sort((a, b) => easiest(a.level) - easiest(b.level));
/** Everyday recordings first; regional dialect samples (SKN) are a group of their own, after them. */
export const everydayRecordings = openRecordings.filter(r => r.topic !== "dialects");
export const dialectRecordings = openRecordings.filter(r => r.topic === "dialects");
/** Time-cut parts of the two monologues; boundaries are NOT verified phrase boundaries (manifest warning). */
export const segmentsOf = (parentPath: string) => audio.filter(a => a.kind === "derived_excerpt" && a.parent === parentPath);

type LibriVoxEntry = MediaEntry & { work: string; writer: string; duration_seconds: number; boundary_start: string; boundary_end: string; level_hint: string;
  questions: { kind: string; prompt_fi: string }[] };
const librivox = admit(learnerPool((librivoxManifest as unknown as { items: LibriVoxEntry[] }).items));   // release: all but the editor-withheld
/** Grouped by work → narrator → parts (parts cut at detected pauses in read speech). */
export const librivoxWorks = [...new Set(librivox.map(l => l.work))].map(work => {
  const parts = librivox.filter(l => l.work === work);
  return { work, writer: parts[0]!.writer, level: parts[0]!.level_hint, questions: parts[0]!.questions,
    narrators: [...new Set(parts.map(p => p.narrator!))].map(n => ({ narrator: n, parts: parts.filter(p => p.narrator === n) })) };
});

type VideoEntry = MediaEntry & { duration_seconds: number; teacher_review: string; captions_path?: string };
const videoEntries = (videoManifest as unknown as { assets: VideoEntry[] }).assets;
/** Played only with reviewed captions (A11Y-03 / WCAG 1.2.2). The rest are listed as unavailable, with their source. */
export const videos = videoEntries.flatMap(v => {
  const g = admitVideo(v, v.captions_path);
  const url = urlOf(v.path), captions = v.captions_path ? urlOf(v.captions_path) : null;
  if (!g.ok || !url || !captions) return [];
  return [{ ...v, url, captions, credit: { credit: g.credit, licence: g.licence, licenceUrl: v.license_url ?? null, source: g.source } }];
});
export const videosWithoutCaptions = videoEntries.filter(v => !videos.some(x => x.id === v.id)).map(v => {
  const g = admitMedia(v);
  return { ...v, reason: admitVideo(v, v.captions_path).ok ? "file not bundled" : "no reviewed captions",
    credit: g.ok ? { credit: g.credit, licence: g.licence, licenceUrl: v.license_url ?? null, source: g.source } : null };
});

type PictureEntry = MediaEntry & { alt_fi: string; alt_uk: string; topics: string[]; levels: string[]; width: number; height: number };
export const pictures = admit((pictureManifest as unknown as { assets: PictureEntry[] }).assets);
/** One photo of one thing, for a word of «Мій словник» (knowledge/dictionaries/b1/object-words-v1.json); no mission of its own. */
type WordPhotoEntry = MediaEntry & { alt_uk: string; width: number; height: number };
export const wordPhotos = admit((wordPhotoManifest as unknown as { assets: WordPhotoEntry[] }).assets);
const photoById = new Map<string, Admitted<WordPhotoEntry>>([...pictures, ...wordPhotos].map(p => [p.id, p]));
/** A photo a word of the dictionary can carry: a scene of a photo mission or the photo of the thing itself. */
export const photoOf = (id: string | null) => (id ? photoById.get(id) ?? null : null);
const things = new Set(wordPhotos.map(p => p.id));
/** Only the thing itself is on it, so the photo alone can ask for its word (a scene could be named in many ways). */
export const isThingPhoto = (id: string | null) => id !== null && things.has(id);

type IllustrationEntry = MediaEntry & { alt_fi: string; alt_uk: string; topic: string; has_visible_solution: boolean; mode: string };
export const illustrations = admit((illustrationManifest as unknown as { items: IllustrationEntry[] }).items).filter(i => i.mode === "LEARN_only");

/**
 * Questions to the open videos (learning/exercises/video/exercises.json, CURATED-09): gist, detail, opinion — no answer
 * key exists, so the learner's answer is an ungraded note. Release builds keep every item the editor did not withhold.
 */
export interface VideoQuestion { id: string; type: string; prompt_fi: string; prompt_uk: string }
const videoQuestionsById = new Map(learnerPool((videoExercises as unknown as { items: { id: string; questions: VideoQuestion[] }[] }).items)
  .map(i => [i.id, i.questions.filter(q => q.prompt_fi?.trim())]));
export const videoQuestions = (videoId: string): VideoQuestion[] => videoQuestionsById.get(videoId) ?? [];
const videoExerciseItems = learnerPool((videoExercises as unknown as { items: { id: string }[] }).items);
/** The stored units the media screen shows text of (LibriVox excerpt questions, video questions): its draft note follows them. */
export const mediaUnits: readonly unknown[] = [...librivox, ...videoExerciseItems];
