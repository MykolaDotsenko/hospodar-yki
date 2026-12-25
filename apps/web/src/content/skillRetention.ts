/**
 * Delayed 7/14/30 checks for all four skills (GL-03). Items are WITHHELD: the inference texts and the
 * theme prompts are loaded by no LEARN screen; listening has three recordings of its own, which only this file loads,
 * and falls back to a lesson this learner has not met (first exposure). Never an EXAM item.
 */
import { buildSkillRetentionBank, isVideoLesson, validateSkillRetentionBank } from "@hospodar/domain";
import inference from "../../../../learning/exercises/b1/high-yield/reading-inference-bank.json";
import heldOut from "../../../../learning/exercises/b1/held-out/listening-checks-v1.json";
import exam from "../../../../learning/exercises/b1/exam-patterns/mini-rehearsals-v1.json";
import { allListeningLessons, isNovella, isTalk, mediaFor } from "./listening.ts";
import { IN_RELEASE, learnerPool } from "./release.ts";

interface WithheldLesson { id: string; check_day: number; path: string; subtitles_path: string; transcript_path: string }
const themeFiles = import.meta.glob("../../../../learning/exercises/b1/themes/*.json", { eager: true, import: "default" }) as Record<string, { writing: never[]; speaking: never[] }>;
const examItemIds = (exam as unknown as { blueprints: { skill_blocks: { item_id: string }[] }[] }).blueprints.flatMap(b => b.skill_blocks.map(s => s.item_id));

const themeTasks = learnerPool(Object.values(themeFiles).flatMap(t => [...t.writing, ...t.speaking]));
const inPool = (ids: string[]) => ids.filter(id => themeTasks.some(t => (t as { id: string }).id === id));   // release: published ones only
const withheld = learnerPool([...(heldOut as unknown as { lessons: WithheldLesson[] }).lessons].sort((a, b) => a.check_day - b.check_day));
const built = buildSkillRetentionBank({
  version: "skill-retention-v1",
  inference: learnerPool((inference as unknown as { items: never[] }).items),
  themeTasks,
  writingIds: inPool(["02-koti-ja-asuminen-writing-02", "03-kaupat-ja-palvelut-writing-01", "06-terveys-ja-hyvinvointi-writing-02"]),
  speakingIds: inPool(["02-koti-ja-asuminen-speaking-01", "05-matkustaminen-speaking-01", "08-ymparisto-speaking-02"]),
  // The bank drops exam ids itself. A video lesson is no check: its picture helps, and the check has a sound player only.
  // Nor is a story read aloud: slow reading of up to eight minutes would make the later check easier and longer than the earlier one.
  // Nor a passage of an unscripted conversation: fast colloquial speech would make the later check harder than the earlier one.
  // Nor a beginners' recording or one of the hardest: three checks of one skill must not differ in level by design.
  listening: allListeningLessons.filter(l => !isVideoLesson(l) && !isNovella(l) && !isTalk(l) && !["A2.1", "B2.1"].includes((l as { level_target?: string }).level_target ?? "")) as never[],
  listeningWithheld: withheld as never[],
  examItemIds,
});
/** Beta: an invalid bank is a content bug and stops the build. Release: too few published items simply means no delayed
 *  skill checks yet (never a partial or draft check). */
const valid = validateSkillRetentionBank(built);
if (!valid && !IN_RELEASE) throw new Error("skill retention bank is invalid");
export const skillRetentionBank = valid ? built : { ...built, reading: [], listening: [], writing: [], speaking: [] };
export const skillChecksAvailable = valid;
/** Ids only, for counting answers already given (kindTexts.ts): neither the recordings nor the questions leave this module. */
export const listeningCheckIds: readonly { id: string; questions: readonly { id: string }[] }[] = (heldOut as unknown as { lessons: { id: string; questions: { id: string }[] }[] }).lessons
  .map(l => ({ id: l.id, questions: l.questions.map(q => ({ id: q.id })) }));

const heldAudio = import.meta.glob("../../../../assets/audio/held-out/*.ogg", { query: "?url", import: "default", eager: true }) as Record<string, string>;
const heldVtt = import.meta.glob("../../../../assets/audio/held-out/*.vtt", { query: "?url", import: "default", eager: true }) as Record<string, string>;
const heldText = import.meta.glob("../../../../assets/audio/held-out/*.txt", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const at = (files: Record<string, string>, path: string) => Object.entries(files).find(([k]) => k.endsWith(`/${path}`))?.[1] ?? null;
export const listeningMediaFor = (itemId: string) => {
  const own = withheld.find(x => x.id === itemId);
  if (own) return { audio: at(heldAudio, own.path), subtitles: at(heldVtt, own.subtitles_path), transcript: at(heldText, own.transcript_path) };
  const l = allListeningLessons.find(x => x.id === itemId);
  return l ? mediaFor(l) : { audio: null, subtitles: null, transcript: null };
};
