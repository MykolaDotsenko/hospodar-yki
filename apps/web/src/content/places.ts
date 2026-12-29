/**
 * «Моє господарство»: nine everyday places of life in Finland = the nine YKI keskitaso themes.
 * Built only from LEARN pools that already exclude EXAM items (readingItems, practiceCards) and from
 * LEARN-only banks (dialogues, writing clinic). Theme files contribute titles only — their writing and
 * speaking prompts stay withheld for the delayed 7/14/30 checks (GL-03).
 *
 * Life goals and real-life deeds are Ukrainian editorial drafts (no Finnish answer keys); the app never
 * tracks the deeds (MOT-03). Status: draft, editorial.
 */
import { buildPlaceIndex, buildScenario, isVideoLesson, placeOfTheme, PLACE_IDS, type ScenarioStep, type PlaceId, type PlaceItem, type PlacePart, type PracticeKind, type YkiSkill } from "@hospodar/domain";
import { readingItems } from "./reading.ts";
import { longTexts } from "./longTexts.ts";
import { dialogues } from "./dialogues.ts";
import { clinicItems } from "./writingClinic.ts";
import { PRACTICE_KINDS, practiceCards } from "./practice.ts";
import { briefSets } from "./briefs.ts";
import { realThemes } from "./realFinnish.ts";
import { toldSets } from "./toldStories.ts";
import { callSets } from "./phoneCalls.ts";
import { dealSets } from "./deals.ts";
import { matters } from "./matters.ts";
import { harderWritingTasks, writingTasks } from "./examTasks.ts";
import { harderSpeakingTasks, speakingTasks } from "./speakingTasks.ts";
import { twiceSets } from "./listenTwice.ts";
import { listeningLessons, isNovella, isTalk } from "./listening.ts";
import { externalMissions } from "./externalMissions.ts";
import { EXTERNAL_MISSION_PLACE } from "./externalMissionPlaces.ts";
import { missionTitle, pictureMissions } from "./pictureMissions.ts";
import { PICTURE_MISSION_PLACE } from "./pictureMissionPlaces.ts";
import { sceneVideos, videoScenes } from "./videoScenes.ts";

const themeFiles = import.meta.glob("../../../../learning/exercises/b1/themes/*.json", { eager: true, import: "default" }) as Record<string, { id: string; title_fi: string; title_uk: string }>;
const THEME_FILE: Record<PlaceId, string> = {
  identity: "01-mina-ja-taustani", housing: "02-koti-ja-asuminen", services: "03-kaupat-ja-palvelut", culture: "04-kulttuuri", travel: "05-matkustaminen",
  health: "06-terveys-ja-hyvinvointi", work: "07-tyo", environment: "08-ymparisto", society: "09-yhteiskunta",
};
const titleOf = (p: PlaceId) => {
  const t = Object.values(themeFiles).find(f => f.id === THEME_FILE[p]);
  if (!t) throw new Error(`theme file for ${p} is missing`);
  return { title_fi: t.title_fi, title_uk: t.title_uk };
};

/** What being "господар" of this place means in real life, and one optional deed outside the app. */
const LIFE: Record<PlaceId, { goal_uk: string; deed_uk: string }> = {
  identity: { goal_uk: "Розповісти про себе: звідки ти, чим займаєшся і навіщо тобі фінська.", deed_uk: "Привітайся з сусідом чи колегою фінською й скажи одне речення про себе." },
  housing: { goal_uk: "Зрозуміти оголошення в будинку й домовитися про ремонт.", deed_uk: "Знайди в під'їзді дошку оголошень (ilmoitustaulu) і прочитай одне оголошення до кінця." },
  services: { goal_uk: "Купити, повернути товар, поскаржитися на послугу.", deed_uk: "У магазині запитай фінською, де знайти потрібний товар." },
  culture: { goal_uk: "Записатися на гурток чи подію й домовитися про зустріч.", deed_uk: "Знайди на сайті бібліотеки чи міста одну подію цього тижня й прочитай опис фінською." },
  travel: { goal_uk: "Зрозуміти зміну маршруту й запитати дорогу.", deed_uk: "Перемкни застосунок свого перевізника на фінську й знайди свій маршрут." },
  health: { goal_uk: "Записатися до лікаря й пояснити, що з тобою.", deed_uk: "Прочитай фінською сторінку свого terveysasema про запис на прийом." },
  work: { goal_uk: "Домовитися про зміну, зрозуміти інструктаж на роботі чи навчанні.", deed_uk: "Скажи колезі чи одногрупнику фінською одне речення про свій план на день." },
  environment: { goal_uk: "Сортувати сміття за інструкцією й говорити про погоду та природу.", deed_uk: "Прочитай фінські написи на контейнерах для сміття у своєму дворі." },
  society: { goal_uk: "Впоратися з офіційними справами: Kela, курси, онлайн-послуги міста.", deed_uk: "Відкрий сайт свого міста фінською й знайди одну сторінку, яка тобі справді потрібна." },
};

export type QuestView = "reading" | "listening" | "dialogue" | "writing" | "practice" | "external" | "pictures" | "scenes" | "longread" | "briefs" | "told" | "calls" | "deals" | "matters" | "tasktext" | "taskspeak" | "twice" | "real";
export interface Quest { view: QuestView; itemId: string; kindUk: string; title: string; titleLang: "fi" | "uk"; practiceKind?: PracticeKind; count?: number;
  /** The scenes of one filmed conversation, in order: one row opens the next of them. */ sceneIds?: string[];
  /** Where the place lists it: one of the four exam parts, the phrase cards of no single part, or photo/voice/source missions. */ part: PlacePart;
  /** Evidence task ids start with this when it differs from itemId (listening questions). */ taskPrefix?: string;
  /** The YKI skill of a single-item quest (practice groups have none here). */ skill?: YkiSkill }
export interface Place { id: PlaceId; title_fi: string; title_uk: string; goal_uk: string; deed_uk: string; quests: Quest[];
  /** «Ціла справа»: understand → say → write in this place, or null when the place lacks one of them. */ scenario: ScenarioStep[] | null }

const readingPlace = (id: string): PlaceId | null => placeOfTheme(id.split("-").pop());          // ctx-reading-01-identity
const themeOf = (x: unknown): string | undefined => (x as { theme?: string }).theme;

const indexItems: PlaceItem[] = [];
const questsBy = new Map<PlaceId, Quest[]>(PLACE_IDS.map(p => [p, []]));
for (const r of readingItems) {
  const p = readingPlace(r.id); if (!p) continue;
  indexItems.push({ itemId: r.id, place: p, skill: "reading" });
  questsBy.get(p)!.push({ view: "reading", part: "reading", skill: "reading", itemId: r.id, kindUk: "Читання", title: r.title_fi, titleLang: "fi" });
}
/** «Довгі тексти»: reading like the rest, but never the reading step of «Ціла справа» — that run stays about twenty minutes. */
for (const t of longTexts) {
  const p = placeOfTheme(t.theme)!;
  indexItems.push({ itemId: t.id, place: p, skill: "reading" });
  questsBy.get(p)!.push({ view: "longread", part: "reading", skill: "reading", itemId: t.id, kindUk: "Довгий текст", title: t.title_fi, titleLang: "fi" });
}
for (const d of dialogues) {
  const p = placeOfTheme(themeOf(d)); if (!p) continue;
  indexItems.push({ itemId: d.id, place: p, skill: "speaking" });          // role-play replies (typed today)
  questsBy.get(p)!.push({ view: "dialogue", part: "speaking", skill: "speaking", itemId: d.id, kindUk: "Діалог", title: d.title_fi, titleLang: "fi" });
}
for (const c of clinicItems) {
  const p = placeOfTheme((c as unknown as { topic?: string }).topic); if (!p) continue;
  indexItems.push({ itemId: c.id, place: p, skill: "writing" });
  questsBy.get(p)!.push({ view: "writing", part: "writing", skill: "writing", itemId: c.id, kindUk: "Письмо", title: c.title_fi, titleLang: "fi" });
}
/** Long listening lessons: question ids share one prefix (b1long-1-q1…), which is the evidence key. */
const questionPrefix = (ids: string[]) => {
  const prefixes = new Set(ids.map(id => id.replace(/-q\d+$/, "")));
  if (prefixes.size !== 1) throw new Error(`listening questions do not share one prefix: ${ids.join(", ")}`);
  return [...prefixes][0]!;
};
for (const l of listeningLessons) {
  const p = placeOfTheme((l as unknown as { topic?: string }).topic); if (!p) continue;      // literature stories belong to no place
  const prefix = questionPrefix(l.questions.map(q => q.id));
  indexItems.push({ itemId: prefix, place: p, skill: "listening" });
  questsBy.get(p)!.push({ view: "listening", part: "listening", skill: "listening", itemId: l.id, taskPrefix: prefix, kindUk: isVideoLesson(l) ? "Відео" : isNovella(l) ? "Новела" : isTalk(l) ? "Жива розмова" : "Аудіювання", title: l.title_fi, titleLang: "fi" });
}
/** «Коротко на слух»: one set per theme. Its record is a mission, so it opens the door like any own attempt; never a step of «Ціла справа». */
for (const s of briefSets) {
  const p = placeOfTheme(s.place); if (!p) continue;
  indexItems.push({ itemId: s.id, place: p, mission: true });
  questsBy.get(p)!.push({ view: "briefs", part: "listening", itemId: s.id, kindUk: "Коротко на слух", title: s.title_uk, titleLang: "uk" });
}
/** «Справжня фінська»: one theme of real texts and recordings per place; a mission record too, and never a step of «Ціла справа». */
for (const s of realThemes) {
  const p = placeOfTheme(s.place); if (!p) continue;
  indexItems.push({ itemId: s.id, place: p, mission: true });
  questsBy.get(p)!.push({ view: "real", part: "reading", itemId: s.id, kindUk: "Справжня фінська", title: s.title_uk, titleLang: "uk" });
}
/** «Від завдання до тексту»: writing tasks where every asked thing is shown in the own text; a mission record too, and never a step of «Ціла справа». The harder ones say so in the row. */
for (const s of writingTasks) {
  const p = placeOfTheme(s.place); if (!p) continue;
  indexItems.push({ itemId: s.id, place: p, mission: true });
  questsBy.get(p)!.push({ view: "tasktext", part: "writing", itemId: s.id, kindUk: harderWritingTasks.includes(s) ? `Від завдання до тексту ${s.level}` : "Від завдання до тексту", title: s.title_uk, titleLang: "uk" });
}
/** «Послухати двічі»: real recordings heard twice, with statements and short questions; a mission record too. */
for (const s of twiceSets) {
  const p = placeOfTheme(s.place); if (!p) continue;
  indexItems.push({ itemId: s.id, place: p, mission: true });
  questsBy.get(p)!.push({ view: "twice", part: "listening", itemId: s.id, kindUk: "Послухати двічі", title: s.title_uk, titleLang: "uk" });
}
/** «Від завдання до відповіді»: speaking situations where every asked thing is looked for in the own answer; a mission record too. The harder ones say so in the row. */
for (const s of speakingTasks) {
  const p = placeOfTheme(s.place); if (!p) continue;
  indexItems.push({ itemId: s.id, place: p, mission: true });
  questsBy.get(p)!.push({ view: "taskspeak", part: "speaking", itemId: s.id, kindUk: harderSpeakingTasks.includes(s) ? `Від завдання до відповіді ${s.level}` : "Від завдання до відповіді", title: s.title_uk, titleLang: "uk" });
}
/** «Розмова телефоном»: one set of calls per theme, under speaking; a mission record too, and never a step of «Ціла справа». */
for (const s of callSets) {
  const p = placeOfTheme(s.place); if (!p) continue;
  indexItems.push({ itemId: s.id, place: p, mission: true });
  questsBy.get(p)!.push({ view: "calls", part: "speaking", itemId: s.id, kindUk: "Розмова телефоном", title: s.title_uk, titleLang: "uk" });
}
/** «Домовитися»: one set of talks with an own card per theme, under speaking; a mission record too, and never a step of «Ціла справа». */
for (const s of dealSets) {
  const p = placeOfTheme(s.place); if (!p) continue;
  indexItems.push({ itemId: s.id, place: p, mission: true });
  questsBy.get(p)!.push({ view: "deals", part: "speaking", itemId: s.id, kindUk: "Домовитися", title: s.title_uk, titleLang: "uk" });
}
/** «Справа на 20 хвилин»: one long matter in the themes that have one; it holds all four skills together and stands under speaking. */
for (const m of matters) {
  const p = placeOfTheme(m.place); if (!p) continue;
  indexItems.push({ itemId: m.id, place: p, mission: true });
  questsBy.get(p)!.push({ view: "matters", part: "speaking", itemId: m.id, kindUk: "Справа на 20 хвилин", title: m.title_uk, titleLang: "uk" });
}
/** «Розкажи, як було»: one story per theme, under speaking; a mission record too, and never a step of «Ціла справа». */
for (const s of toldSets) {
  const p = placeOfTheme(s.place); if (!p) continue;
  indexItems.push({ itemId: s.id, place: p, mission: true });
  questsBy.get(p)!.push({ view: "told", part: "speaking", itemId: s.id, kindUk: "Розкажи, як було", title: s.title_uk, titleLang: "uk" });
}
/** Practice kinds → the YKI skill they train; vocabulary and rektio cards train no single skill. */
const PRACTICE_SKILL: Partial<Record<PracticeKind, YkiSkill>> = { paraphrase: "reading", reaction: "speaking", opinion: "speaking" };
const practiceBy = new Map<string, { place: PlaceId; kind: PracticeKind; ids: string[] }>();
for (const c of practiceCards) {
  const p = placeOfTheme(c.group); if (!p) continue;                     // grammar groups (cases) belong to no place
  const skill = PRACTICE_SKILL[c.kind];
  indexItems.push({ itemId: c.id, place: p, ...(skill ? { skill } : {}) });
  const key = `${p}:${c.kind}`;
  if (!practiceBy.has(key)) practiceBy.set(key, { place: p, kind: c.kind, ids: [] });
  practiceBy.get(key)!.ids.push(c.id);
}
for (const { place, kind, ids } of practiceBy.values()) {
  const meta = PRACTICE_KINDS.find(k => k.kind === kind)!;
  questsBy.get(place)!.push({ view: "practice", part: PRACTICE_SKILL[kind] ?? "phrases", itemId: ids[0]!, kindUk: "Практика", title: meta.title, titleLang: "uk", practiceKind: kind, count: ids.length });
}

/**
 * External-source missions (link-only, ungraded) in their place: listed as quests so the learner meets them where the
 * situation belongs. They carry no YKI skill here and stay out of the place index, so they never count as a door, key
 * or YKI map cell, and never become a whole-task step — the app cannot hear the publisher's recording.
 */
for (const m of externalMissions) {
  const p = EXTERNAL_MISSION_PLACE[m.id];
  if (p) questsBy.get(p)!.push({ view: "external", part: "world", itemId: m.id, taskPrefix: m.id, kindUk: "Місія з джерелом", title: m.title_fi, titleLang: "fi" });
}

/**
 * Photo and live-voice missions (A1.3–B1.1, ungraded) in the place their photo shows. The learner's own first answer
 * there opens the door and counts as own practice, like a vocabulary card: they carry no YKI skill, so the YKI map
 * (themes × skills of keskitaso) is unchanged, and they never become a whole-task step. The level is named in the row.
 */
for (const m of pictureMissions) {
  const p = PICTURE_MISSION_PLACE[m.lesson.lesson_id];
  if (!p) continue;
  indexItems.push({ itemId: m.lesson.lesson_id, place: p });
  questsBy.get(p)!.push({ view: "pictures", part: "world", itemId: m.lesson.lesson_id, kindUk: `${m.audio ? "Голос і фото" : "Фото-місія"} ${m.lesson.level}`,
    title: missionTitle(m), titleLang: "uk" });
}

/**
 * «Живі сцени»: a filmed conversation as one row of its place; the row opens the next scene. The learner's own answers
 * and lines are recorded here, so a finished scene opens the door like any other own attempt. They carry no YKI skill:
 * the app cannot see whether the video was watched, so the YKI map (themes × skills) is unchanged.
 */
for (const v of sceneVideos) {
  const own = videoScenes.filter(s => s.video === v.id), p = own[0] ? placeOfTheme(own[0].topic) : null;
  if (!p) continue;
  for (const x of own) indexItems.push({ itemId: x.id, place: p, mission: true });
  questsBy.get(p)!.push({ view: "scenes", part: "world", itemId: own[0]!.id, sceneIds: own.map(s => s.id), kindUk: "Живі сцени", title: v.title_uk, titleLang: "uk" });
}

export const placeIndex = buildPlaceIndex(indexItems);
export const practiceIdsOf = (place: PlaceId, kind: PracticeKind) => practiceBy.get(`${place}:${kind}`)?.ids ?? [];
const scenarioOf = (id: PlaceId) => buildScenario(questsBy.get(id)!.filter(q => q.skill && q.view !== "practice" && q.view !== "longread")
  .map(q => ({ skill: q.skill!, itemId: q.itemId, taskPrefix: q.taskPrefix ?? q.itemId })));
export const places: Place[] = PLACE_IDS.map(id => ({ id, ...titleOf(id), ...LIFE[id], quests: questsBy.get(id)!, scenario: scenarioOf(id) }));
/** The screen that opens a scenario step's item. */
export const viewOfSkill = (skill: YkiSkill): QuestView => skill === "speaking" ? "dialogue" : skill;
