/**
 * Every LEARN content bank a learner can meet, as review units for the reviewer workspace (docs/29 stage 1).
 * A unit is the raw item exactly as stored in its physical owner file — the bytes the content hash covers — plus how a
 * reviewer can walk it on the real learner screen. Items an EXAM blueprint uses are never listed (EXAM-11): exam forms
 * are reviewed in their own sealed process (docs/29 stage 4), so this page cannot expose them.
 */
import type { ReviewSkill, ReviewSourceKind } from "@hospodar/domain";
import exam from "../../../../learning/exercises/b1/exam-patterns/mini-rehearsals-v1.json";
import cloze from "../../../../learning/exercises/b1/grammar/contextual-cloze.json";
import r08 from "../../../../learning/exercises/b1/grammar/r08-meaning-stems-original-drafts.json";
import r08Later from "../../../../learning/exercises/b1/grammar/r08-new-sentences-v1.json";
import structuredInput from "../../../../learning/exercises/b1/grammar/structured-input-v1.json";
import objectCase from "../../../../learning/exercises/b1/grammar/object-case-v1.json";
import linkIdeas from "../../../../learning/exercises/b1/grammar/link-ideas-v1.json";
import wordParts from "../../../../learning/exercises/b1/grammar/word-parts-v1.json";
import againWords from "../../../../learning/exercises/b1/grammar/again-words-v1.json";
import placeCases from "../../../../learning/exercises/b1/grammar/place-cases-v1.json";
import government from "../../../../learning/exercises/b1/grammar/verb-government-v1.json";
import grammarPath from "../../../../learning/exercises/grammar/path/grammar-path-v1.json";
import grammarAgain from "../../../../learning/exercises/grammar/path/grammar-path-again-v1.json";
import nearSets from "../../../../learning/exercises/grammar/near/near-sets-v1.json";
import wholeSentences from "../../../../learning/exercises/grammar/sentences/whole-sentences-v1.json";
import courierGames from "../../../../learning/exercises/games/courier-v1.json";
import roomGames from "../../../../learning/exercises/games/room-v1.json";
import puzzleGames from "../../../../learning/exercises/games/who-is-who-v1.json";
import faceGames from "../../../../learning/exercises/games/faces-v1.json";
import cafeGames from "../../../../learning/exercises/games/cafe-v1.json";
import gameLines from "../../../../learning/exercises/games/game-lines-v1.json";
import toldGames from "../../../../learning/exercises/games/words-told-v1.json";
import baseCheck from "../../../../learning/exercises/grammar/sentences/base-check-v1.json";
import stemForms from "../../../../learning/exercises/b1/grammar/stem-forms-v1.json";
import soundLength from "../../../../learning/exercises/b1/listening/sound-length-v1.json";
import voiceSentences from "../../../../learning/exercises/b1/listening/voice-sentences-v1.json";
import shortRecordings from "../../../../learning/exercises/b1/listening/short-recordings-v1.json";
import listenTwiceBank from "../../../../learning/exercises/b1/exam-prep/listen-twice-v1.json";
import severalTextsBank from "../../../../learning/exercises/b1/exam-prep/several-texts-v1.json";
import twoListenersBank from "../../../../learning/exercises/b1/exam-prep/two-listeners-v1.json";
import timedTrainingBank from "../../../../learning/exercises/b1/exam-prep/timed-training-v1.json";
import fastSpeechBank from "../../../../learning/exercises/b1/exam-prep/fast-speech-v1.json";
import stanceBank from "../../../../learning/exercises/b1/exam-prep/stance-v1.json";
import thoughtLineBank from "../../../../learning/exercises/b1/exam-prep/thought-line-v1.json";
import realFinnishBank from "../../../../learning/exercises/b1/mixed/real-finnish-v1.json";
import twoViewsBank from "../../../../learning/exercises/b1/exam-prep/two-views-v1.json";
import speakingTasksBank from "../../../../learning/exercises/b1/exam-prep/speaking-tasks-v1.json";
import writingTasksBank from "../../../../learning/exercises/b1/exam-prep/writing-tasks-v1.json";
import letterPhrasesBank from "../../../../learning/exercises/b1/exam-prep/letter-phrases-v1.json";
import ownToGeneralBank from "../../../../learning/exercises/b1/exam-prep/from-own-to-general-v1.json";
import phoneCalls from "../../../../learning/exercises/b1/speaking/phone-calls-v1.json";
import dealsBank from "../../../../learning/exercises/b1/speaking/deals-v1.json";
import mattersBank from "../../../../learning/exercises/b1/scenarios/matters-v1.json";
import toldStories from "../../../../learning/exercises/b1/speaking/told-stories-v1.json";
import longTexts from "../../../../learning/exercises/b1/long-texts/long-texts-v1.json";
import videoScenes from "../../../../learning/exercises/b1/listening/video-scenes-v1.json";
import discovery from "../../../../learning/exercises/b1/grammar/corpus-discovery-v1.json";
import collocations from "../../../../learning/exercises/b1/grammar/corpus-collocations-v1.json";
import spoken from "../../../../learning/exercises/b1/grammar/corpus-spoken-v1.json";
import paraphrase from "../../../../learning/exercises/b1/high-yield/paraphrase-drills.json";
import reactions from "../../../../learning/exercises/b1/high-yield/speaking-reaction-bank.json";
import speechActs from "../../../../learning/exercises/b1/high-yield/speech-acts-v1.json";
import opinions from "../../../../learning/exercises/b1/high-yield/opinion-argumentation-v1.json";
import chunks from "../../../../knowledge/dictionaries/b1/contextual-chunks-v1.json";
import formMeanings from "../../../../knowledge/dictionaries/fi/form-meanings-v1.json";
import shortMeanings from "../../../../knowledge/dictionaries/fi/short-meanings-v1.json";
import coreWords from "../../../../knowledge/dictionaries/b1/core-words-v1.json";
import livePhrases from "../../../../knowledge/dictionaries/b1/live-phrases-v1.json";
import instructionWords from "../../../../knowledge/dictionaries/b1/instruction-words-v1.json";
import objectWords from "../../../../knowledge/dictionaries/b1/object-words-v1.json";
import themeWords from "../../../../knowledge/dictionaries/b1/theme-words-v1.json";
import rektio from "../../../../knowledge/dictionaries/b1/rektio-v1.json";
import forms from "../../../../learning/exercises/b1/grammar/ftb-frequency-cloze-v1.json";
import tenses from "../../../../learning/exercises/grammar/tenses/lessons.json";
import clock from "../../../../learning/exercises/grammar/time-and-clock/lessons.json";
import videoExercises from "../../../../learning/exercises/video/exercises.json";
import masterclassLessons from "../../../../learning/exercises/b1/masterclasses/lessons.json";
import ophMissions from "../../../../sources/audio/oph-adult-spoken-finnish-2026-10.json";
import verifiedMissions from "../../../../sources/learning/a2-b1-verified-source-missions-2026-10.json";
import dialogueMissions from "../../../../sources/audio/authentic-dialogues-2026-10.json";
import videoMissions from "../../../../sources/youtube/youtube-video-missions-2026-12.json";
import youtubeCatalog from "../../../../sources/youtube/youtube-catalog.json";
import episodeCatalog from "../../../../sources/publishers/publisher-episode-catalog.json";
import dialogues from "../../../../learning/exercises/b1/contextual/dialogues-v1.json";
import moves from "../../../../learning/exercises/b1/contextual/negotiation-moves-v1.json";
import reading from "../../../../learning/exercises/b1/contextual/reading-pack-v1.json";
import readingLibrary from "../../../../learning/exercises/b1/reading-library/graded-reading-v1.json";
import readingGlosses from "../../../../learning/exercises/b1/contextual/reading-glosses-v1.json";
import clinic from "../../../../learning/exercises/b1/high-yield/writing-repair-clinic.json";
import listening from "../../../../learning/exercises/b1/audio-long/lessons.json";
import videoLessons from "../../../../learning/exercises/video/video-lessons-v1.json";
import novellas from "../../../../learning/exercises/b1/audio-long/human-novellas-v1.json";
import talks from "../../../../learning/exercises/b1/audio-long/human-talk-v1.json";
import courseLessons from "../../../../learning/exercises/b1/audio-long/course-lessons-v1.json";
import ownTextCues from "../../../../learning/exercises/b1/high-yield/own-text-cues-v1.json";
import textCheckNotes from "../../../../learning/exercises/b1/high-yield/text-check-notes-v1.json";
import coursePlan from "../../../../learning/plans/course-v1.json";
import ykiParts from "../../../../learning/plans/yki-parts-v1.json";
import listeningGlosses from "../../../../learning/exercises/b1/audio-long/listening-glosses-v1.json";
import training from "../../../../learning/exercises/b1/audio-training/index.json";
import { heldOutReading } from "./listening.ts";
import stories from "../../../../learning/exercises/b1/audio-long/human-stories.json";
import pictures from "../../../../learning/exercises/a1/image-led/lessons.json";
import photoWords from "../../../../learning/exercises/a1/image-led/photo-words-v1.json";
import photoSituations from "../../../../learning/exercises/a1/image-led/photo-situations-v1.json";
import baseline from "../../../../learning/exercises/b1/diagnostics/baseline-v1.json";
import startStep from "../../../../learning/exercises/b1/diagnostics/start-step-v1.json";
import transfer from "../../../../learning/exercises/b1/grammar/delayed-transfer-v1.json";
import heldListening from "../../../../learning/exercises/b1/held-out/listening-checks-v1.json";
import heldGrammar from "../../../../learning/exercises/b1/held-out/grammar-checks-v1.json";
import inference from "../../../../learning/exercises/b1/high-yield/reading-inference-bank.json";
import librivox from "../../../../learning/exercises/b1/audio-training/librivox-human.json";
import audioVisual from "../../../../learning/exercises/a1/audio-visual/lessons.json";
import peerPrompts from "../../../../learning/exercises/b1/high-yield/peer-review-prompts-v1.json";

type Json = Record<string, unknown>;
export type WalkScreen = "mission" | "rules" | "sentences" | "base" | "games" | "r08" | "input" | "stem" | "link" | "parts" | "discovery" | "sounds" | "voices" | "briefs" | "told" | "calls" | "deals" | "matters" | "tasktext" | "letter" | "general" | "taskspeak" | "twice" | "packs" | "views" | "thought" | "real" | "fast" | "stance" | "listeners" | "timed" | "scenes" | "longread" | "practice" | "dialogue" | "reading" | "writing" | "listening" | "pictures" | "diagnostic" | "media" | "masterclass" | "external";
export interface ReviewUnit { file: string; id: string; item: Json; label: string;
  /** Language of the label as written (a `_fi` field holding Ukrainian is «uk»); none for an id or a name. */
  labelLang?: "fi" | "uk" }
export interface ReviewBank {
  id: string; title_uk: string; skills: ReviewSkill[]; audio: boolean;
  /** Where a learner meets it; `walk` opens that real screen in the reviewer sandbox (perItem: straight at this unit). */
  where_uk: string; walk: { screen: WalkScreen; perItem: boolean } | null;
  source: { kind: ReviewSourceKind; license: string; urlField?: string };
  units: ReviewUnit[]; heldOutForExam: number;
}

/** Ids every EXAM blueprint uses: never listed here (EXAM-11). */
export const EXAM_ITEM_IDS = new Set((exam as unknown as { blueprints: { skill_blocks: { item_id: string }[] }[] }).blueprints
  .flatMap(b => b.skill_blocks.map(s => s.item_id)));
/** Content files that hold only EXAM configuration or forms: reviewed in the sealed exam process, not here. */
export const EXAM_ONLY_FILES = ["learning/exercises/b1/exam-patterns/mini-rehearsals-v1.json", "learning/exercises/b1/exam-patterns/exam-profiles-v1.json",
  "learning/exercises/b1/exam-patterns/practice-forms-v2.json", "learning/exercises/b1/exam-patterns/answer-review-v1.json",
  "learning/exercises/b1/exam-patterns/exam-sets-v1.json", "learning/exercises/b1/exam-patterns/exam-task-labels-v1.json", "learning/exercises/b1/exam-patterns/exam-voice-v1.json", ...Array.from({ length: 10 }, (_, i) => `learning/exercises/b1/exam-patterns/full-sets/set-${String(i + 1).padStart(2, "0")}.json`)];
/** Files a LEARN screen loads that hold no authored Finnish (Ukrainian criteria labels; a list of outbound links whose
 *  titles are the publishers' own; Ukrainian scenario roles, conditions and criteria; the generated list of word forms that
 *  the own-text rules look up and no screen shows; the genre, purpose and level of each task; the stage and type of each word, by id): nothing for a reviewer. */
export const NO_FINNISH_FILES = ["learning/exercises/b1/feedback-rubrics.json", "knowledge/dictionaries/fi/sources-v1.json", "learning/exercises/b1/high-yield/independent-sources.json",
  "learning/exercises/b1/scenarios/whole-task-v1.json", "knowledge/dictionaries/b1/word-forms-v1.json", "learning/plans/task-labels-v1.json", "learning/plans/course-more-v1.json",
  "knowledge/dictionaries/b1/word-levels-v1.json"];

/** Mission catalogs in sources/ whose original Finnish task texts learners see; mirrors REVIEWABLE_SOURCE_CATALOGS in
 *  scripts/validate_content_publication.py (reviewBanks.test.ts checks they agree). */
export const REVIEWABLE_SOURCE_CATALOGS = ["sources/audio/oph-adult-spoken-finnish-2026-10.json",
  "sources/learning/a2-b1-verified-source-missions-2026-10.json", "sources/audio/authentic-dialogues-2026-10.json",
  "sources/youtube/youtube-video-missions-2026-12.json", "sources/youtube/youtube-catalog.json", "sources/publishers/publisher-episode-catalog.json"];

export const unitId = (item: Json) => String(item.id ?? item.lesson_id ?? item.task_id ?? "");
const LABEL_KEYS = ["prompt_fi", "title_fi", "expression_fi", "construction_fi", "question_fi", "stimulus_fi", "source_fi", "initial_prompt_fi",
  "fi", "first_task_fi", "name", "title_uk", "work"];
const labelOf = (item: Json): { label: string; labelLang?: "fi" | "uk" } => {
  for (const k of LABEL_KEYS) if (typeof item[k] === "string" && (item[k] as string).trim()) {
    const label = (item[k] as string).trim();
    if (/[\u0400-\u04FF]/.test(label)) return { label, labelLang: "uk" };
    return k.endsWith("_fi") || k === "fi" ? { label, labelLang: "fi" } : { label };
  }
  return { label: unitId(item) };
};
const unit = (file: string) => (item: Json): ReviewUnit => ({ file, id: unitId(item), item, ...labelOf(item) });
/** True when the item or anything nested in it is an EXAM item — such a unit would expose it, so it is held out whole. */
export function containsExamItem(v: unknown): boolean {
  if (Array.isArray(v)) return v.some(containsExamItem);
  if (!v || typeof v !== "object") return false;
  const o = v as Json;
  if (["id", "lesson_id", "task_id", "item_id"].some(k => typeof o[k] === "string" && EXAM_ITEM_IDS.has(o[k] as string))) return true;
  return Object.values(o).some(containsExamItem);
}
function units(file: string, candidates: unknown[]): { units: ReviewUnit[]; heldOutForExam: number } {
  const all = candidates.filter((x): x is Json => Boolean(x) && typeof x === "object" && Boolean(unitId(x as Json)));
  const learn = all.filter(x => !containsExamItem(x));
  return { units: learn.map(unit(file)), heldOutForExam: all.length - learn.length };
}
const rows = (json: unknown, key: string, file: string) => units(file, (json as Json)[key] as unknown[]);
const root = (json: unknown, file: string) => units(file, [json]);
/** A file whose parts are separate tasks (the diagnostic): each part is a unit, so an EXAM part never rides along. */
const parts = (json: unknown, keys: string[], file: string) =>
  units(file, keys.flatMap(k => { const v = (json as Json)[k]; return Array.isArray(v) ? v : [v]; }));

const B1 = "learning/exercises/b1";
const ORIGINAL = { kind: "project_original", license: "project_original" } as const;
const themeFiles = import.meta.glob("../../../../learning/exercises/b1/themes/*.json", { eager: true, import: "default" }) as Record<string, Json>;
const themeUnits = Object.entries(themeFiles).sort(([a], [b]) => a.localeCompare(b)).flatMap(([path, t]) => {
  const file = `${B1}/themes/${path.split("/").pop()}`;
  const parts = [t.reading, t.listening, ...(t.speaking as Json[]), ...(t.writing as Json[]), ...(t.chunks as Json[])] as Json[];
  return parts.filter(p => p && unitId(p) && !containsExamItem(p)).map(unit(file));
});

export const reviewBanks: ReviewBank[] = [
  { id: "cloze", title_uk: "Граматика в контексті (пропуск у реченні)", skills: ["grammar"], audio: false, source: ORIGINAL,
    where_uk: "Навчання → місія; майстерня слабких місць", walk: { screen: "mission", perItem: true },
    ...rows(cloze, "exercises", `${B1}/grammar/contextual-cloze.json`) },
  { id: "r08", title_uk: "Значення → форма (R08)", skills: ["grammar"], audio: false, source: ORIGINAL,
    where_uk: "Граматика → «Форма і значення» → «Значення → форма»", walk: { screen: "r08", perItem: true },
    ...rows(r08, "exercises", `${B1}/grammar/r08-meaning-stems-original-drafts.json`) },
  { id: "r08-later", title_uk: "Значення → форма: нові речення для повернення через 7 днів", skills: ["grammar"], audio: false, source: ORIGINAL,
    where_uk: "Те саме завдання, коли воно повертається за тиждень або пізніше: те саме значення, інше слово", walk: { screen: "r08", perItem: true },
    ...rows(r08Later, "items", `${B1}/grammar/r08-new-sentences-v1.json`) },
  { id: "structured-input", title_uk: "Що вирішує закінчення: форма → значення", skills: ["grammar", "reading", "listening"], audio: true, source: ORIGINAL,
    where_uk: "Граматика → «Форма і значення» → «Що вирішує закінчення»: перший прохід (тут); перевірка через 7 днів іде на нових реченнях набору", walk: { screen: "input", perItem: true },
    ...rows(structuredInput, "sets", `${B1}/grammar/structured-input-v1.json`) },
  { id: "grammar-path", title_uk: "Граматика крок за кроком: правила A1.3–B2.1", skills: ["grammar", "writing"], audio: false, source: ORIGINAL,
    where_uk: "Вивчення фінської → «Граматика крок за кроком»: перший прохід правила (тут); через 7 і 30 днів — інші речення", walk: { screen: "rules", perItem: true },
    ...rows(grammarPath, "rules", "learning/exercises/grammar/path/grammar-path-v1.json") },
  { id: "grammar-path-again", title_uk: "Граматика крок за кроком: речення для правил, які ще не втрималися", skills: ["grammar"], audio: false, source: ORIGINAL,
    where_uk: "Вивчення фінської → «Граматика крок за кроком»: після обох перевірок, коли правило повертається; тут – усі десять речень поспіль, учень отримує по п'ять", walk: { screen: "rules", perItem: true },
    ...rows(grammarAgain, "rules", "learning/exercises/grammar/path/grammar-path-again-v1.json") },
  { id: "near-sets", title_uk: "Ще одне на те саме: шість речень після граматичного набору курсу", skills: ["grammar"], audio: false, source: ORIGINAL,
    where_uk: "Курс за темами: після граматичного набору, у якому перші відповіді вийшли погано", walk: { screen: "rules", perItem: true },
    ...rows(nearSets, "sets", "learning/exercises/grammar/near/near-sets-v1.json") },
  { id: "whole-sentences", title_uk: "Цілі речення: 15 наборів A1.3–B2.1", skills: ["grammar", "writing"], audio: true, source: ORIGINAL,
    where_uk: "Вивчення фінської → «Цілі речення»: перше заняття набору (тут); через два тижні — вісім нових речень", walk: { screen: "sentences", perItem: true },
    ...rows(wholeSentences, "sets", "learning/exercises/grammar/sentences/whole-sentences-v1.json") },
  { id: "base-check", title_uk: "Чи тримається основа: нові речення трьох щаблів", skills: ["grammar", "writing"], audio: true, source: ORIGINAL,
    where_uk: "Вивчення фінської → «Чи тримається основа»: перша форма (тут); через місяць — друга", walk: { screen: "base", perItem: true },
    ...rows(baseCheck, "stages", "learning/exercises/grammar/sentences/base-check-v1.json") },
  { id: "games-courier", title_uk: "Ігри: «Кур'єр», дорога містом", skills: ["listening", "writing"], audio: true, source: ORIGINAL,
    where_uk: "Вивчення фінської → «Ігри» → «Кур'єр»: знайти будинок на слух або пояснити дорогу", walk: { screen: "games", perItem: true },
    ...rows(courierGames, "trips", "learning/exercises/games/courier-v1.json") },
  { id: "games-room", title_uk: "Ігри: «Кімната», прохання", skills: ["listening", "writing"], audio: true, source: ORIGINAL,
    where_uk: "Вивчення фінської → «Ігри» → «Кімната»: зробити, що просять, або попросити", walk: { screen: "games", perItem: true },
    ...rows(roomGames, "rooms", "learning/exercises/games/room-v1.json") },
  { id: "games-faces", title_uk: "Ігри: «Знайди людину»", skills: ["listening", "writing"], audio: true, source: ORIGINAL,
    where_uk: "Вивчення фінської → «Ігри» → «Знайди людину»: знайти за описом на слух або питати самому", walk: { screen: "games", perItem: true },
    ...rows(faceGames, "tasks", "learning/exercises/games/faces-v1.json") },
  { id: "games-cafe", title_uk: "Ігри: «Кав'ярня», замовлення", skills: ["listening", "writing"], audio: true, source: ORIGINAL,
    where_uk: "Вивчення фінської → «Ігри» → «Кав'ярня»: почути замовлення й переказати кухні", walk: { screen: "games", perItem: true },
    ...rows(cafeGames, "tasks", "learning/exercises/games/cafe-v1.json") },
  { id: "games-puzzles", title_uk: "Ігри: «Хто є хто»", skills: ["reading"], audio: false, source: ORIGINAL,
    where_uk: "Вивчення фінської → «Ігри» → «Хто є хто»: логічні загадки за підказками", walk: { screen: "games", perItem: true },
    ...rows(puzzleGames, "puzzles", "learning/exercises/games/who-is-who-v1.json") },
  { id: "games-riddles", title_uk: "Ігри: «Відгадай слово»", skills: ["listening"], audio: true, source: ORIGINAL,
    where_uk: "Вивчення фінської → «Ігри» → «Відгадай слово»: три підказки на слух", walk: { screen: "games", perItem: true },
    ...rows(toldGames, "riddles", "learning/exercises/games/words-told-v1.json") },
  { id: "games-words", title_uk: "Ігри: «Поясни слово»", skills: ["writing"], audio: true, source: ORIGINAL,
    where_uk: "Вивчення фінської → «Ігри» → «Поясни слово»: пояснення без заборонених слів; за три дні — відгадати власне", walk: { screen: "games", perItem: true },
    ...rows(toldGames, "words", "learning/exercises/games/words-told-v1.json") },
  { id: "games-lines", title_uk: "Ігри: речення для нових завдань", skills: ["listening"], audio: true, source: ORIGINAL,
    where_uk: "Вивчення фінської → «Ігри» → нові дороги, кімнати, люди й гості: з цих речень гра щоразу складає інше завдання", walk: null,
    ...rows(gameLines, "sets", "learning/exercises/games/game-lines-v1.json") },
  { id: "stem-forms", title_uk: "Основа слова: що змінюється перед закінченням", skills: ["grammar", "writing"], audio: false, source: ORIGINAL,
    where_uk: "Граматика → «Форма і значення» → «Основа слова»: перший прохід (тут); перевірка через 7 днів іде на нових словах набору", walk: { screen: "stem", perItem: true },
    ...rows(stemForms, "sets", `${B1}/grammar/stem-forms-v1.json`) },
  { id: "place-cases", title_uk: "Де, звідки, куди: форми місця в реченнях", skills: ["grammar", "writing"], audio: false, source: ORIGINAL,
    where_uk: "Граматика → «Форма і значення» → «Де, звідки, куди»: перший прохід (тут); перевірка через 7 днів іде на нових реченнях без карток", walk: { screen: "stem", perItem: true },
    ...rows(placeCases, "sets", `${B1}/grammar/place-cases-v1.json`) },
  { id: "again-words", title_uk: "Повернення: нові речення для того, що не вийшло в перевірці", skills: ["grammar", "writing"], audio: false, source: ORIGINAL,
    where_uk: "Граматика → «Форма і значення»: через тиждень після перевірки з помилкою; тут – усі речення набору поспіль, учень бачить лише ті, що не вийшли", walk: { screen: "stem", perItem: true },
    ...rows(againWords, "sets", `${B1}/grammar/again-words-v1.json`) },
  { id: "verb-government", title_uk: "Дієслово вирішує відмінок: керування в реченнях", skills: ["grammar", "writing"], audio: false, source: ORIGINAL,
    where_uk: "Граматика → «Форма і значення» → «Дієслово вирішує відмінок»: перший прохід (тут); перевірка через 7 днів іде на тих самих дієсловах у нових реченнях", walk: { screen: "stem", perItem: true },
    ...rows(government, "sets", `${B1}/grammar/verb-government-v1.json`) },
  { id: "object-case", title_uk: "Весь предмет чи частина: форма додатка в реченнях", skills: ["grammar", "writing"], audio: false, source: ORIGINAL,
    where_uk: "Граматика → «Форма і значення» → «Весь предмет чи частина»: перший прохід (тут); перевірка через 7 днів іде на нових реченнях набору", walk: { screen: "stem", perItem: true },
    ...rows(objectCase, "sets", `${B1}/grammar/object-case-v1.json`) },
  { id: "link-ideas", title_uk: "Зв'язати думки: з двох речень – одне", skills: ["grammar", "writing"], audio: false, source: ORIGINAL,
    where_uk: "Граматика → «Форма і значення» → «Зв'язати думки»: перший прохід (тут); перевірка через 7 днів іде на нових парах набору", walk: { screen: "link", perItem: true },
    ...rows(linkIdeas, "sets", `${B1}/grammar/link-ideas-v1.json`) },
  { id: "word-parts", title_uk: "З чого складене слово: складені й похідні слова", skills: ["grammar", "reading"], audio: false, source: ORIGINAL,
    where_uk: "Граматика → «Форма і значення» → «З чого складене слово»: перший прохід (тут); перевірка через 7 днів іде на нових словах набору", walk: { screen: "parts", perItem: true },
    ...rows(wordParts, "sets", `${B1}/grammar/word-parts-v1.json`) },
  { id: "sound-length", title_uk: "Довгі й короткі звуки: фрази носіїв із Google FLEURS (CC BY 4.0)", skills: ["listening", "speaking", "writing"], audio: true,
    source: { kind: "licensed", license: "CC BY 4.0" },
    where_uk: "Головна → «Довгі й короткі звуки»: перший прохід (тут); перевірка через 7 днів іде на нових фразах і голосах набору", walk: { screen: "sounds", perItem: true },
    ...rows(soundLength, "sets", `${B1}/listening/sound-length-v1.json`) },
  { id: "voice-sentences", title_uk: "Речення двома голосами: речення FLORES-200, читають носії з Google FLEURS (CC BY 4.0)", skills: ["listening", "speaking", "writing"], audio: true,
    source: { kind: "licensed", license: "CC BY 4.0" },
    where_uk: "Головна → «Речення двома голосами»: перший прохід (тут); перевірка через 7 днів іде на нових реченнях набору", walk: { screen: "voices", perItem: true },
    ...rows(voiceSentences, "sets", `${B1}/listening/voice-sentences-v1.json`) },
  { id: "short-recordings", title_uk: "Коротко на слух: повідомлення, оголошення, новини, реклама", skills: ["listening", "speaking"], audio: true, source: ORIGINAL,
    where_uk: "Аудіювання → «Коротко на слух»; також у своїй темі в «Моєму господарстві»: перший прохід (тут); перевірка через 7 днів іде на двох нових записах набору", walk: { screen: "briefs", perItem: true },
    ...rows(shortRecordings, "sets", `${B1}/listening/short-recordings-v1.json`) },
  { id: "writing-tasks", title_uk: "Від завдання до тексту: знайти все, що просять, і показати це у своєму тексті", skills: ["writing"], audio: false, source: ORIGINAL,
    where_uk: "Письмо → «Від завдання до тексту»; також у своїй темі в «Моєму господарстві»: перше завдання (тут); через 7 днів — друге завдання набору", walk: { screen: "tasktext", perItem: true },
    ...rows(writingTasksBank, "sets", `${B1}/exam-prep/writing-tasks-v1.json`) },
  { id: "letter-phrases", title_uk: "Фрази для листа: та сама думка двом читачам, з пам'яті, і власний лист", skills: ["writing", "grammar"], audio: false, source: ORIGINAL,
    where_uk: "Письмо → «Фрази для листа»: шість фраз і лист (тут); через 7 днів — ті самі фрази з пам'яті й інший лист", walk: { screen: "letter", perItem: true },
    ...rows(letterPhrasesBank, "sets", `${B1}/exam-prep/letter-phrases-v1.json`) },
  { id: "own-to-general", title_uk: "Від свого до загального: особисті речення для всіх, розвинена думка, власний текст", skills: ["writing", "grammar"], audio: false, source: ORIGINAL,
    where_uk: "Письмо → «Від свого до загального»: два тексти, чотири речення, власний текст двічі (тут); через 7 днів — нові речення й нове питання", walk: { screen: "general", perItem: true },
    ...rows(ownToGeneralBank, "sets", `${B1}/exam-prep/from-own-to-general-v1.json`) },
  { id: "listen-twice", title_uk: "Послухати двічі: твердження й короткі питання до живих записів, які звучать двічі", skills: ["listening"], audio: true, source: ORIGINAL,
    where_uk: "Аудіювання → «Послухати двічі»; також у своїй темі в «Моєму господарстві»: перший запис (тут); через 7 днів — інший запис набору", walk: { screen: "twice", perItem: true },
    ...rows(listenTwiceBank, "sets", `${B1}/exam-prep/listen-twice-v1.json`) },
  { id: "several-texts", title_uk: "Кілька текстів разом: три тексти, дванадцять питань, порядок обирає людина", skills: ["reading"], audio: false, source: ORIGINAL,
    where_uk: "Підготовка до YKI → «Читання»: перші три тексти (тут); через 7 днів — інші три тексти набору", walk: { screen: "packs", perItem: true },
    ...rows(severalTextsBank, "sets", `${B1}/exam-prep/several-texts-v1.json`) },
  { id: "fast-speech", title_uk: "Швидка розмовна фінська: думка мовця, останні слова перед зупинкою, інший уривок", skills: ["listening"], audio: true, source: ORIGINAL,
    where_uk: "Підготовка до YKI → «Слухання», а також «Аудіювання» → «Швидка розмовна фінська»: два уривки (тут); через 7 днів — третій", walk: { screen: "fast", perItem: true },
    ...rows(fastSpeechBank, "sets", `${B1}/exam-prep/fast-speech-v1.json`) },
  { id: "stance", title_uk: "Ставлення й натяк: довші живі розповіді, ставлення мовця, причина, місце, де це чути", skills: ["listening"], audio: true, source: ORIGINAL,
    where_uk: "Підготовка до YKI → «Слухання», а також «Аудіювання» → «Ставлення й натяк»: перший запис (тут); через 7 днів — інша людина", walk: { screen: "stance", perItem: true },
    ...rows(stanceBank, "sets", `${B1}/exam-prep/stance-v1.json`) },
  { id: "two-listeners", title_uk: "Двом слухачам: та сама справа близькій людині й установі, питання без підготовки, кому пасує репліка", skills: ["speaking"], audio: true, source: ORIGINAL,
    where_uk: "Підготовка до YKI → «Говоріння», а також «Діалоги» → «Двом слухачам»: перша справа (тут); через 7 днів — друга справа набору", walk: { screen: "listeners", perItem: true },
    ...rows(twoListenersBank, "sets", `${B1}/exam-prep/two-listeners-v1.json`) },
  { id: "timed-training", title_uk: "На час: один текст або чотири відповіді поспіль із навчальним відліком, далі без відліку з підказками", skills: ["writing", "speaking"], audio: true, source: ORIGINAL,
    where_uk: "«Підготовка до YKI» → письмо або говоріння → «На час»: перше тренування (тут); через 7 днів — друге завдання набору", walk: { screen: "timed", perItem: true },
    ...rows(timedTrainingBank, "sets", `${B1}/exam-prep/timed-training-v1.json`) },
  { id: "thought-line", title_uk: "Хід думки: п'ять питань до одного автора, що робить кожен абзац, власний переказ", skills: ["reading", "writing"], audio: false, source: ORIGINAL,
    where_uk: "Підготовка до YKI → «Читання», а також «Читання» → «Хід думки»: перший текст (тут); через 7 днів — інший текст", walk: { screen: "thought", perItem: true },
    ...rows(thoughtLineBank, "sets", `${B1}/exam-prep/thought-line-v1.json`) },
  { id: "real-finnish", title_uk: "Справжня фінська: дев'ять тем із живих текстів і записів, питання, слова й форми", skills: ["reading", "listening", "grammar"], audio: true, source: { kind: "licensed", license: "CC BY 4.0 / CC BY-SA 4.0" },
    where_uk: "Підготовка до YKI → «Читання» й «Аудіювання»; також у своїй темі в «Моєму господарстві»: тема цілком (тут); через 7 днів — новий текст і новий запис", walk: { screen: "real", perItem: true },
    ...rows(realFinnishBank, "themes", `${B1}/mixed/real-finnish-v1.json`) },
  { id: "two-views", title_uk: "Дві думки про одне: хто що думає, тон маленьких слів, власна відповідь", skills: ["reading", "grammar"], audio: false, source: ORIGINAL,
    where_uk: "Підготовка до YKI → «Читання», а також «Читання» → «Дві думки про одне»: перші два тексти (тут); через 7 днів — двоє інших авторів", walk: { screen: "views", perItem: true },
    ...rows(twoViewsBank, "sets", `${B1}/exam-prep/two-views-v1.json`) },
  { id: "speaking-tasks", title_uk: "Від завдання до відповіді: знайти все, що просять, сказати це вголос і перевірити себе", skills: ["speaking"], audio: true, source: ORIGINAL,
    where_uk: "Говоріння → «Від завдання до відповіді»; також у своїй темі в «Моєму господарстві»: перше завдання (тут); через 7 днів — друге завдання набору", walk: { screen: "taskspeak", perItem: true },
    ...rows(speakingTasksBank, "sets", `${B1}/exam-prep/speaking-tasks-v1.json`) },
  { id: "phone-calls", title_uk: "Розмова телефоном: дзвінки, де треба відповідати одразу", skills: ["speaking", "listening"], audio: true, source: ORIGINAL,
    where_uk: "Говоріння → «Розмова телефоном»; також у своїй темі в «Моєму господарстві»: перший дзвінок (тут); через 7 днів — другий дзвінок набору", walk: { screen: "calls", perItem: true },
    ...rows(phoneCalls, "sets", `${B1}/speaking/phone-calls-v1.json`) },
  { id: "deals", title_uk: "Домовитися: розмови з власною карткою, де кожне рішення змінює відповідь співрозмовника", skills: ["speaking", "listening"], audio: true, source: ORIGINAL,
    where_uk: "Говоріння → «Домовитися»; також у своїй темі в «Моєму господарстві»: перша розмова (тут); через 7 днів — друга розмова набору", walk: { screen: "deals", perItem: true },
    ...rows(dealsBank, "sets", `${B1}/speaking/deals-v1.json`) },
  { id: "matters", title_uk: "Справа на 20 хвилин: пропозиції, повідомлення, розмова, зміна планів і відповідь з іншого боку", skills: ["reading", "listening", "speaking", "writing"], audio: true, source: ORIGINAL,
    where_uk: "Говоріння → «Справа на 20 хвилин»; також у своїй темі в «Моєму господарстві»: уся справа (тут); через 7 днів — розповідь з пам'яті", walk: { screen: "matters", perItem: true },
    ...rows(mattersBank, "items", `${B1}/scenarios/matters-v1.json`) },
  { id: "told-stories", title_uk: "Розкажи, як було: історії про подію й минулі часи", skills: ["speaking", "listening"], audio: true, source: ORIGINAL,
    where_uk: "Говоріння → «Розкажи, як було»; також у своїй темі в «Моєму господарстві»: перший прохід (тут); через 7 днів — нова власна історія й три нові речення набору", walk: { screen: "told", perItem: true },
    ...rows(toldStories, "sets", `${B1}/speaking/told-stories-v1.json`) },
  { id: "video-scenes", title_uk: "Живі сцени: діалоги в ресторані з відео Omnia (CC BY-SA 4.0)", skills: ["listening", "speaking", "writing"], audio: false,
    source: { kind: "licensed", license: "CC BY-SA 4.0" },
    where_uk: "Головна → «Живі сцени»: перший прохід (тут); через 7 днів ті самі репліки з пам'яті", walk: { screen: "scenes", perItem: true },
    ...rows(videoScenes, "scenes", `${B1}/listening/video-scenes-v1.json`) },
  { id: "discovery", title_uk: "Відкрий правило сам(а): речення з корпусу UD Finnish-FTB (CC BY 4.0)", skills: ["grammar"], audio: false,
    source: { kind: "licensed", license: "CC BY 4.0" },
    where_uk: "Граматика → «Відкрий правило сам(а)»: перший прохід (тут); перевірка через 7 днів іде на другому реченні набору", walk: { screen: "discovery", perItem: true },
    ...rows(discovery, "sets", `${B1}/grammar/corpus-discovery-v1.json`) },
  { id: "collocations", title_uk: "Сталі звороти: яке дієслово? Речення з корпусу UD Finnish-FTB (CC BY 4.0)", skills: ["grammar"], audio: false,
    source: { kind: "licensed", license: "CC BY 4.0" },
    where_uk: "Граматика → «Відкрий правило сам(а)» → «Сталі звороти»: перший прохід (тут); перевірка через 7 днів іде на другому реченні набору", walk: { screen: "discovery", perItem: true },
    ...rows(collocations, "sets", `${B1}/grammar/corpus-collocations-v1.json`) },
  { id: "spoken", title_uk: "Як говорять — і як пишуть: розмовні речення з корпусу UD Finnish-FTB (CC BY 4.0)", skills: ["grammar", "listening", "writing"], audio: false,
    source: { kind: "licensed", license: "CC BY 4.0" },
    where_uk: "Граматика → «Відкрий правило сам(а)» → «Як говорять — і як пишуть»: перший прохід (тут); перевірка через 7 днів іде на другому реченні набору", walk: { screen: "discovery", perItem: true },
    ...rows(spoken, "sets", `${B1}/grammar/corpus-spoken-v1.json`) },
  { id: "paraphrase", title_uk: "Те саме іншими словами", skills: ["reading", "writing"], audio: false, source: ORIGINAL,
    where_uk: "Практика з пам'яті", walk: { screen: "practice", perItem: true },
    ...rows(paraphrase, "items", `${B1}/high-yield/paraphrase-drills.json`) },
  { id: "reaction", title_uk: "Реакції в ситуаціях", skills: ["speaking"], audio: false, source: ORIGINAL,
    where_uk: "Практика з пам'яті", walk: { screen: "practice", perItem: true },
    ...rows(reactions, "items", `${B1}/high-yield/speaking-reaction-bank.json`) },
  { id: "speech-acts", title_uk: "Мовленнєві дії: кроки для самоперевірки й фрази", skills: ["speaking"], audio: false, source: ORIGINAL,
    where_uk: "Після власної відповіді — у серії «П'ять ситуацій поспіль» і в картці реакції поруч зі зразком", walk: null,
    ...rows(speechActs, "items", `${B1}/high-yield/speech-acts-v1.json`) },
  { id: "opinion", title_uk: "Моя думка", skills: ["speaking", "writing"], audio: false, source: ORIGINAL,
    where_uk: "Практика з пам'яті", walk: { screen: "practice", perItem: true },
    ...rows(opinions, "items", `${B1}/high-yield/opinion-argumentation-v1.json`) },
  { id: "chunk", title_uk: "Фрази для життя", skills: ["vocabulary"], audio: false, source: ORIGINAL,
    where_uk: "Практика з пам'яті; повторення за розкладом", walk: { screen: "practice", perItem: true },
    ...rows(chunks, "items", "knowledge/dictionaries/b1/contextual-chunks-v1.json") },
  { id: "rektio", title_uk: "Керування дієслів (rektio)", skills: ["grammar"], audio: false, source: ORIGINAL,
    where_uk: "Практика з пам'яті; повторення за розкладом", walk: { screen: "practice", perItem: true },
    ...rows(rektio, "items", "knowledge/dictionaries/b1/rektio-v1.json") },
  { id: "dialogue", title_uk: "Діалоги (текст, без запису)", skills: ["speaking"], audio: false, source: ORIGINAL,
    where_uk: "Діалоги", walk: { screen: "dialogue", perItem: true },
    ...rows(dialogues, "items", `${B1}/contextual/dialogues-v1.json`) },
  { id: "negotiation", title_uk: "Репліки партнера: уточнення й зміна умови", skills: ["speaking"], audio: false, source: ORIGINAL,
    where_uk: "Усередині кожного діалогу", walk: { screen: "dialogue", perItem: false },
    ...root(moves, `${B1}/contextual/negotiation-moves-v1.json`) },
  { id: "reading", title_uk: "Тексти для читання", skills: ["reading"], audio: false, source: ORIGINAL,
    where_uk: "Читання", walk: { screen: "reading", perItem: true },
    ...rows(reading, "items", `${B1}/contextual/reading-pack-v1.json`) },
  { id: "reading-library", title_uk: "Бібліотека для читання (A2.1–B2.1)", skills: ["reading"], audio: false, source: ORIGINAL,
    where_uk: "Бібліотека для читання: текст разом з його перекладами слів", walk: { screen: "reading", perItem: true },
    ...rows(readingLibrary, "items", `${B1}/reading-library/graded-reading-v1.json`) },
  { id: "long-texts", title_uk: "Довгі тексти різних жанрів (B1–B1+): шість питань, пастки й докази", skills: ["reading", "writing"], audio: false, source: ORIGINAL,
    where_uk: "Головна → «Довгі тексти»; також у своїй темі в «Моєму господарстві»", walk: { screen: "longread", perItem: true },
    ...rows(longTexts, "items", `${B1}/long-texts/long-texts-v1.json`) },
  { id: "reading-glosses", title_uk: "Переклад слова на дотик у текстах для читання", skills: ["reading", "vocabulary"], audio: false, source: ORIGINAL,
    where_uk: "Читання: позначені слова тексту; одне значення за раз, відповідь після нього — з підтримкою, без балу", walk: { screen: "reading", perItem: false },
    ...rows(readingGlosses, "items", `${B1}/contextual/reading-glosses-v1.json`) },
  { id: "clinic", title_uk: "Майстерня письма", skills: ["writing"], audio: false, source: ORIGINAL,
    where_uk: "Майстерня письма", walk: { screen: "writing", perItem: true },
    ...rows(clinic, "items", `${B1}/high-yield/writing-repair-clinic.json`) },
  { id: "own-text-cues", title_uk: "Підказки до власного тексту учня", skills: ["writing", "grammar"], audio: false, source: ORIGINAL,
    where_uk: "Майстерня письма: на кроці переписування, після власної чернетки; питання до місця, яке знайшло правило, без правильної форми", walk: { screen: "writing", perItem: false },
    ...rows(ownTextCues, "items", `${B1}/high-yield/own-text-cues-v1.json`) },
  { id: "text-check-notes", title_uk: "Пояснення до «Розбору тексту»", skills: ["writing", "grammar"], audio: false, source: ORIGINAL,
    where_uk: "Усюди, де учень пише сам, і в результатах симуляції: чому місце варто змінити й приклад на іншому слові; саме місце й правильну форму знаходять правила на пристрої", walk: { screen: "writing", perItem: false },
    ...rows(textCheckNotes, "items", `${B1}/high-yield/text-check-notes-v1.json`) },
  { id: "peer-review", title_uk: "Питання для партнера, який читає текст учня", skills: ["writing"], audio: false, source: ORIGINAL,
    where_uk: "Майстерня письма: після того як власний текст зафіксовано, учень сам надсилає його партнерові чи викладачеві з цими питаннями", walk: { screen: "writing", perItem: false },
    ...root(peerPrompts, `${B1}/high-yield/peer-review-prompts-v1.json`) },
  { id: "listening", title_uk: "Аудіювання: довгі записи (синтетичний голос)", skills: ["listening"], audio: true, source: ORIGINAL,
    where_uk: "Аудіювання", walk: { screen: "listening", perItem: true },
    ...rows(listening, "lessons", `${B1}/audio-long/lessons.json`) },
  { id: "course-listening", title_uk: "Аудіювання: довгі записи курсу B1+ (синтетичний голос)", skills: ["listening"], audio: true, source: ORIGINAL,
    where_uk: "Аудіювання і «Курс за темами»", walk: { screen: "listening", perItem: true },
    ...rows(courseLessons, "lessons", `${B1}/audio-long/course-lessons-v1.json`) },
  { id: "video-lessons", title_uk: "Аудіювання: живі люди на відео", skills: ["listening", "speaking"], audio: true, source: ORIGINAL,
    where_uk: "Аудіювання → «Живі люди на відео» і картка відео в медіатеці: питання з ключами, цитата з субтитрів, завдання «Тепер ти» (субтитри відео — у файлах поруч із відео)",
    walk: { screen: "listening", perItem: true },
    ...rows(videoLessons, "lessons", "learning/exercises/video/video-lessons-v1.json") },
  { id: "human-novellas", title_uk: "Аудіювання: новели живим голосом", skills: ["listening", "speaking"], audio: true, source: ORIGINAL,
    where_uk: "Аудіювання → «Новели живим голосом» і «Курс за темами»: питання з ключами, цитата з тексту, завдання «Тепер ти» (сам текст і голос — чужі, CC BY-SA 4.0)",
    walk: { screen: "listening", perItem: true },
    ...rows(novellas, "lessons", `${B1}/audio-long/human-novellas-v1.json`) },
  { id: "human-talk", title_uk: "Аудіювання: жива розмова", skills: ["listening", "speaking"], audio: true, source: ORIGINAL,
    where_uk: "Аудіювання → «Жива розмова» і «Курс за темами»: питання з ключами, цитата з розмови, пари «так кажуть — так пишуть», завдання «Тепер ти» (самі розмови — чужі, CC BY 4.0 і CC BY-SA 4.0)",
    walk: { screen: "listening", perItem: true },
    ...rows(talks, "lessons", `${B1}/audio-long/human-talk-v1.json`) },
  { id: "course", title_uk: "Курс за темами: цілі блоків і склад кроків", skills: ["reading", "listening", "speaking", "writing"], audio: false, source: ORIGINAL,
    where_uk: "Курс за темами: ціль блоку, шість кроків і ситуація через тиждень (самі завдання — у своїх банках)", walk: null,
    ...rows(coursePlan, "items", "learning/plans/course-v1.json") },
  { id: "yki-parts", title_uk: "Підготовка до YKI: що відомо про частини іспиту й навіщо кожна вправа", skills: ["reading", "listening", "speaking", "writing"], audio: false, source: ORIGINAL,
    where_uk: "Підготовка до YKI: сторінка кожної частини – підтверджені факти, на що зважати, чого ми не знаємо, пояснення до вправ (самі завдання – у своїх банках)", walk: null,
    ...rows(ykiParts, "items", "learning/plans/yki-parts-v1.json") },
  { id: "listening-glosses", title_uk: "Переклад слова на дотик у транскриптах аудіювання", skills: ["listening", "vocabulary"], audio: false, source: ORIGINAL,
    where_uk: "Аудіювання: позначені слова транскрипту, лише після власних відповідей; одне значення за раз", walk: { screen: "listening", perItem: false },
    ...rows(listeningGlosses, "items", `${B1}/audio-long/listening-glosses-v1.json`) },
  { id: "tenses", title_uk: "Часи дієслова: вибір форми й пояснення", skills: ["reading", "writing"], audio: false, source: ORIGINAL,
    where_uk: "Практика → «Час дієслова й годинник»: вибір, потім пояснення часу й часова шкала; відкрите завдання стає новою ситуацією",
    walk: { screen: "practice", perItem: false },
    ...rows(tenses, "exercises", "learning/exercises/grammar/tenses/lessons.json") },
  { id: "clock", title_uk: "Годинник і час", skills: ["reading", "writing"], audio: false, source: ORIGINAL,
    where_uk: "Практика → «Час дієслова й годинник»: вибір, потім приклад і годинник (лише після спроби)",
    walk: { screen: "practice", perItem: false },
    ...rows(clock, "exercises", "learning/exercises/grammar/time-and-clock/lessons.json") },
  { id: "video-questions", title_uk: "Питання до відкритих відео", skills: ["listening"], audio: true, source: ORIGINAL,
    where_uk: "Медіатека → Відео: питання (суть, деталь, думка) без ключа; відповідь — нотатка без оцінки",
    walk: { screen: "media", perItem: false },
    ...rows(videoExercises, "items", "learning/exercises/video/exercises.json") },
  { id: "masterclasses", title_uk: "Майстер-класи", skills: ["reading", "listening", "speaking", "writing"], audio: false, source: ORIGINAL,
    where_uk: "Майстер-класи: текст і два питання з ключами після відповіді, невдала відповідь і краща версія, зразок, нова ситуація без зразка",
    walk: { screen: "masterclass", perItem: false },
    ...rows(masterclassLessons, "lessons", `${B1}/masterclasses/lessons.json`) },
  { id: "missions-oph", title_uk: "Місії: OPH Päivää! (розмовна фінська для дорослих)", skills: ["listening", "speaking"], audio: false, source: ORIGINAL,
    where_uk: "Місії із зовнішніми джерелами: власне завдання до запису OPH (запис лише за посиланням, не копіюється); перевірити фінську завдань і нової ситуації",
    walk: { screen: "external", perItem: false },
    ...rows(ophMissions, "items", "sources/audio/oph-adult-spoken-finnish-2026-10.json") },
  { id: "missions-open", title_uk: "Місії: Helppoa suomea, VIERKO та інші відкриті джерела", skills: ["listening", "reading", "speaking"], audio: false, source: ORIGINAL,
    where_uk: "Місії із зовнішніми джерелами: власне завдання до відкритого матеріалу (лише посилання)",
    walk: { screen: "external", perItem: false },
    ...rows(verifiedMissions, "items", "sources/learning/a2-b1-verified-source-missions-2026-10.json") },
  { id: "missions-dialogues", title_uk: "Місії: діалоги Kielibuusti", skills: ["listening", "reading", "speaking"], audio: false, source: ORIGINAL,
    where_uk: "Місії із зовнішніми джерелами: власне завдання до діалогів видавця (лише посилання)",
    walk: { screen: "external", perItem: false },
    ...rows(dialogueMissions, "items", "sources/audio/authentic-dialogues-2026-10.json") },
  { id: "missions-video", title_uk: "Місії: відео на YouTube", skills: ["listening", "speaking", "writing"], audio: false, source: ORIGINAL,
    where_uk: "Місії із зовнішніми джерелами: власне завдання до відео (відео лише за посиланням на YouTube, не копіюється і не вбудовується); перевірити себе після повторного перегляду, нова ситуація, пізніше з пам'яті",
    walk: { screen: "external", perItem: false },
    ...rows(videoMissions, "items", "sources/youtube/youtube-video-missions-2026-12.json") },
  { id: "forms", title_uk: "Форма слова в реченні (корпус UD Finnish FTB, CC BY 4.0)", skills: ["writing"], audio: false,
    source: { kind: "licensed", license: "CC BY 4.0" },
    where_uk: "Практика → «Форма слова в реченні»: самопорівняння, без оцінки; речення з корпусу, потрібне редагування (архаїчний чи літературний контекст)",
    walk: { screen: "practice", perItem: false },
    ...rows(forms, "items", `${B1}/grammar/ftb-frequency-cloze-v1.json`) },
  { id: "training-listening", title_uk: "Аудіювання: короткі записи тем і текстів (синтетичний голос)", skills: ["listening"], audio: true, source: ORIGINAL,
    where_uk: "Аудіювання й місця «Моє господарство»; повільніший і швидший записи — лише після відповідей. Записи текстів 001–003 учням не показуються: ці тексти зарезервовано для відкладених перевірок читання",
    walk: { screen: "listening", perItem: true },
    ...units(`${B1}/audio-training/index.json`, ((training as Json).lessons as { id: string }[])
      .filter(l => !heldOutReading.has(l.id.replace(/-audio$/, "")))) },
  { id: "story", title_uk: "Аудіювання: оповідання (живий голос, суспільне надбання)", skills: ["listening"], audio: true,
    source: { kind: "public_domain", license: "public-domain", urlField: "audio_source" },
    where_uk: "Аудіювання", walk: { screen: "listening", perItem: true },
    ...rows(stories, "items", `${B1}/audio-long/human-stories.json`) },
  { id: "picture", title_uk: "Місії з фото", skills: ["writing", "vocabulary"], audio: false, source: ORIGINAL,
    where_uk: "Місії з фото (лише ті, для яких є допущене фото)", walk: { screen: "pictures", perItem: false },
    ...rows(pictures, "items", "learning/exercises/a1/image-led/lessons.json") },
  { id: "photo-words", title_uk: "Слова з фото (після власного опису фото)", skills: ["vocabulary", "reading"], audio: false, source: ORIGINAL,
    where_uk: "Місії з фото: крок «Приклади» після власного опису; позначені слова — у «Моєму словнику» (переклад після власної відповіді)", walk: { screen: "pictures", perItem: false },
    ...rows(photoWords, "items", "learning/exercises/a1/image-led/photo-words-v1.json") },
  { id: "object-words", title_uk: "Предмети з фото (набори «Мого словника»)", skills: ["vocabulary"], audio: false, source: ORIGINAL,
    where_uk: "«Мій словник»: готові набори за темами, пошук слова, картки, «Написати слово», «Що на фото?»", walk: null,
    ...rows(objectWords, "items", "knowledge/dictionaries/b1/object-words-v1.json") },
  { id: "theme-words", title_uk: "Слова тем і слова, що зв'язують думки (набори «Мого словника»)", skills: ["vocabulary", "reading", "writing"], audio: false, source: ORIGINAL,
    where_uk: "«Мій словник»: готові набори за темами й «Слова, що зв'язують думки», пошук слова, картки, «Написати слово»; рядок «Слова теми» в кожному місці", walk: null,
    ...rows(themeWords, "items", "knowledge/dictionaries/b1/theme-words-v1.json") },
  { id: "instruction-words", title_uk: "Слова завдань та інструкцій (набір «Мого словника»)", skills: ["vocabulary", "reading"], audio: false, source: ORIGINAL,
    where_uk: "«Мій словник»: готовий набір «Слова завдань та інструкцій», пошук слова, картки, «Написати слово»; посилання на набір — у результатах симуляції", walk: null,
    ...rows(instructionWords, "items", "knowledge/dictionaries/b1/instruction-words-v1.json") },
  { id: "core-words", title_uk: "Базові слова (найуживаніші слова, яких немає в наборах тем)", skills: ["vocabulary", "reading", "listening"], audio: false, source: ORIGINAL,
    where_uk: "«Мій словник» → «Базові слова» і рядок «Базові слова» в «Підготовці до YKI»: перевірка «знаю / ще ні», далі картки, письмо й слухання у словнику", walk: null,
    ...rows(coreWords, "items", "knowledge/dictionaries/b1/core-words-v1.json") },
  { id: "short-meanings", title_uk: "Короткі значення частих слів («Знайти слово»)", skills: ["vocabulary", "reading"], audio: false, source: ORIGINAL,
    where_uk: "«Мій словник» → «Знайти слово»: значення словникової форми, коли слова немає в наборах; те саме значення під час додавання слова", walk: null,
    ...rows(shortMeanings, "items", "knowledge/dictionaries/fi/short-meanings-v1.json") },
  { id: "form-meanings", title_uk: "Що каже закінчення («Знайти слово»)", skills: ["grammar", "reading"], audio: false, source: ORIGINAL,
    where_uk: "«Мій словник» → «Знайти слово»: пояснення кожної частини форми, приклад і правило", walk: null,
    ...rows(formMeanings, "items", "knowledge/dictionaries/fi/form-meanings-v1.json") },
  { id: "live-phrases", title_uk: "Слова словника в живій мові: фрази FLORES-200, читають носії з Google FLEURS (CC BY 4.0)", skills: ["vocabulary", "listening"], audio: true,
    source: { kind: "licensed", license: "CC BY 4.0" },
    where_uk: "«Мій словник»: під прикладом на картці після відповіді й на сторінці слова; у режимі «На слух», коли слово повертається вдруге", walk: null,
    ...rows(livePhrases, "items", "knowledge/dictionaries/b1/live-phrases-v1.json") },
  { id: "photo-situations", title_uk: "Фото → ситуація YKI (факт із фото, повідомлення, зміна ситуації)", skills: ["reading", "writing"], audio: false, source: ORIGINAL,
    where_uk: "Місії з фото: розділ «Фото → ситуація YKI» (лише для допущених фото)", walk: { screen: "pictures", perItem: false },
    ...rows(photoSituations, "items", "learning/exercises/a1/image-led/photo-situations-v1.json") },
  { id: "diagnostic", title_uk: "Стартова діагностика: читання й аудіювання", skills: ["reading"], audio: false, source: ORIGINAL,
    where_uk: "Діагностика: читання (письмо й говоріння діагностики — завдання з банку «Теми YKI»; власні d-w/d-s цього файлу належать симуляції іспиту)", walk: { screen: "diagnostic", perItem: false },
    ...parts(baseline, ["reading", "listening", "writing", "speaking"], `${B1}/diagnostics/baseline-v1.json`) },
  { id: "start-step", title_uk: "Звідки почати курс: простіший і складніший крок", skills: ["reading", "listening"], audio: true, source: ORIGINAL,
    where_uk: "Після стартової діагностики й у «Курсі за темами»: короткий текст і запис, по три питання; лише якщо відповіді діагностики майже всі хибні або майже всі правильні", walk: null,
    ...parts(startStep, ["texts", "lessons"], `${B1}/diagnostics/start-step-v1.json`) },
  { id: "transfer", title_uk: "Відкладене перенесення граматики", skills: ["writing"], audio: false, source: ORIGINAL,
    where_uk: "Відкладена перевірка через 7/14/30 днів (тут показано повністю)", walk: null,
    ...rows(transfer, "items", `${B1}/grammar/delayed-transfer-v1.json`) },
  { id: "held-listening", title_uk: "Аудіювання для відкладених перевірок", skills: ["listening"], audio: true, source: ORIGINAL,
    where_uk: "«Через 7 / 14 / 30 днів» → Аудіювання (тут показано повністю); в уроках цих записів немає", walk: null,
    ...rows(heldListening, "lessons", `${B1}/held-out/listening-checks-v1.json`) },
  { id: "held-grammar", title_uk: "Граматика для перевірок через 14 і 30 днів", skills: ["grammar"], audio: false, source: ORIGINAL,
    where_uk: "«Через 7 / 14 / 30 днів» → «Форми в нових реченнях» (тут показано повністю); у вправах цих речень немає", walk: null,
    ...rows(heldGrammar, "items", `${B1}/held-out/grammar-checks-v1.json`) },
  { id: "inference", title_uk: "Читання між рядків (відкладені перевірки)", skills: ["reading"], audio: false, source: ORIGINAL,
    where_uk: "Відкладена перевірка читання (тут показано повністю)", walk: null,
    ...rows(inference, "items", `${B1}/high-yield/reading-inference-bank.json`) },
  { id: "themes", title_uk: "Теми YKI: тексти, діалоги, завдання, фрази", skills: ["reading", "listening", "writing", "speaking"], audio: false, source: ORIGINAL,
    where_uk: "Назви місць; письмо й говоріння — у відкладених перевірках; решта — у старому застосунку app/", walk: null,
    units: themeUnits, heldOutForExam: 0 },
  { id: "media-library-youtube", title_uk: "Медіатека: питання до відео на YouTube", skills: ["listening"], audio: false, source: ORIGINAL,
    where_uk: "Медіатека → Зовнішні джерела → Відео на YouTube: власні фінські питання під кожним посиланням (відео лише за посиланням, не копіюється і не вбудовується); відповідь — без оцінки",
    walk: { screen: "media", perItem: false },
    ...rows(youtubeCatalog, "items", "sources/youtube/youtube-catalog.json") },
  { id: "media-library-yle", title_uk: "Медіатека: завдання після серій Yle Areena «Asiointisuomea»", skills: ["speaking"], audio: false, source: ORIGINAL,
    where_uk: "Медіатека → Зовнішні джерела: власне завдання після серії (серія лише за посиланням на Yle Areena); відповідь — без оцінки",
    walk: { screen: "media", perItem: false },
    ...rows(episodeCatalog, "items", "sources/publishers/publisher-episode-catalog.json") },
  { id: "librivox", title_uk: "Живі голоси LibriVox (уривки)", skills: ["listening"], audio: true,
    source: { kind: "public_domain", license: "public-domain", urlField: "source_page" },
    where_uk: "Медіатека", walk: { screen: "media", perItem: false },
    ...rows(librivox, "items", `${B1}/audio-training/librivox-human.json`) },
  { id: "audio-visual", title_uk: "A1–A2: живий голос і фото", skills: ["listening", "writing"], audio: true, source: ORIGINAL,
    where_uk: "Фото-місії → «З живим голосом» (лише ті, для яких є допущені фото й запис)", walk: { screen: "pictures", perItem: false },
    ...rows(audioVisual, "items", "learning/exercises/a1/audio-visual/lessons.json") },
];

export const reviewUnitCount = reviewBanks.reduce((n, b) => n + b.units.length, 0);
