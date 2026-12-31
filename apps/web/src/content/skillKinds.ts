/**
 * The kinds of exercise of one skill (UX-05, UIO-01, LEARN-02): one row per kind, said the same way on every skill page,
 * in the order from the easier to the harder. A kind knows how much of it was met, what of it came back today and what
 * comes next, so the page can open with one thing to do. Counts only: never a grade, never a level of the learner.
 */
import { hasDiagnosticEvidence, clinicTaskKind, discoveryStatus, dueCards, externalRecallsDue, knownTaskIds, localDate, missionsFinished, nextDictoglossCue, nextRule, pictureRecallsDue, pictureRepeatsDue, placeOfTheme, practiceDue, ruleStatus, sameKindDue, workshopStatus,
  type ClinicItem, type ClinicTaskKind, type LearnerState, type ListeningLesson, type LocalDate, type PlaceId, type Skill } from "@hospodar/domain";
import type { HomeTarget } from "../screens/HomeScreen.tsx";
import { countUk } from "../ui/formatUk.ts";
import { briefSets } from "./briefs.ts";
import { exercises } from "./cloze.ts";
import { discoverySets } from "./corpusDiscovery.ts";
import { dealSets } from "./deals.ts";
import { dialogues } from "./dialogues.ts";
import { externalMissions } from "./externalMissions.ts";
import { fastSets } from "./fastSpeech.ts";
import { ruleNames } from "./grammarRules.ts";
import { letterSets } from "./letterPhrases.ts";
import { linkSets } from "./linkIdeas.ts";
import { cuesFor, lineCaptions, listeningLessons, liveVoiceOf, mediaFor, novellaLessons, talkLessons, videoLessons } from "./listening.ts";
import { twiceSets } from "./listenTwice.ts";
import { longTexts } from "./longTexts.ts";
import { matters } from "./matters.ts";
import { nextSet } from "./nextSet.ts";
import { generalSets } from "./ownToGeneral.ts";
import { callSets } from "./phoneCalls.ts";
import { pictureBank, pictureMissions } from "./pictureMissions.ts";
import { learnerR08Tasks } from "./r08.ts";
import { evidenceReadingItems, libraryTexts } from "./reading.ts";
import { realThemes } from "./realFinnish.ts";
import { SERIES_ID, seriesReady } from "./reactionSeries.ts";
import { packSets } from "./severalTexts.ts";
import { soundSets } from "./soundLength.ts";
import { speakingTasks } from "./speakingTasks.ts";
import { stanceSets } from "./stance.ts";
import { wordSets } from "./stemForms.ts";
import { inputSets } from "./structuredInput.ts";
import { levelOf } from "./taskLabels.ts";
import { thoughtSets } from "./thoughtLine.ts";
import { timedTalks, timedTexts } from "./timedTraining.ts";
import { toldSets } from "./toldStories.ts";
import { listenerSets } from "./twoListeners.ts";
import { viewSets } from "./twoViews.ts";
import { videoScenes } from "./videoScenes.ts";
import { voiceSets } from "./voiceSentences.ts";
import { partsSets } from "./wordParts.ts";
import { spacedCards } from "./words.ts";
import { FAMILIES, workshopItems } from "./workshop.ts";
import { writingTasks } from "./examTasks.ts";
import { clinicItems } from "./writingClinic.ts";

export type Strand = Skill | "grammar";
/** `id` of a screen's own long list: the list is a page of its own, so the phone's Back returns to the skill. */
export const LIST = "list:";
export const listOf = (id: string | null | undefined): string | null => id?.startsWith(LIST) ? id.slice(LIST.length) : null;

export interface NextOne { view: HomeTarget; id: string | null; title: string; lang: "uk" | "fi"; level: string }
export interface Kind {
  id: string; /** Where the whole kind opens. */ view: HomeTarget; at: string | null;
  title_uk: string; what_uk: string;
  /** «A2.2–B1», the levels its texts were written for; empty where there is no such list. */ levels: string;
  done: number; /** 0: nothing to count (a collection, a link list). */ total: number; count_uk: string;
  /** What of it came back today. */ due: number;
  next: NextOne | null;
  /** May open the page as «what to do now»; collections, clocks and twenty-minute cases wait for the learner's own choice. */ leads: boolean;
}
export interface KindGroup { title_uk: string; kinds: Kind[] }

const TASKS = ["завдання", "завдання", "завдань"] as const, SETS = ["набір", "набори", "наборів"] as const, TEXTS = ["текст", "тексти", "текстів"] as const,
  RECORDINGS = ["запис", "записи", "записів"] as const, THEMES = ["тема", "теми", "тем"] as const, STORIES = ["історія", "історії", "історій"] as const, CASES = ["справа", "справи", "справ"] as const;
type Noun = readonly [string, string, string];
/** A set may itself be written for a range («B1–B1+»): the ends of all of them. */
const span = (levels: readonly string[]) => { const l = [...new Set(levels.flatMap(x => x.split("–")).filter(Boolean))].sort(); return l.length > 1 ? `${l[0]}–${l.at(-1)}` : l[0] ?? ""; };

/** Has every question of a recording been answered? */
export const heardAll = (l: ListeningLesson, state: LearnerState) => l.questions.every(q => hasDiagnosticEvidence(state, q.id));
export const byLevel = <T extends { id: string }>(items: readonly T[]): T[] => [...items].sort((a, b) => (levelOf(a.id) || "~").localeCompare(levelOf(b.id) || "~"));
export const recordings: readonly ListeningLesson[] = byLevel(listeningLessons.filter(l => !liveVoiceOf(l)));
/** Captions written line by line are too short for a dictogloss passage. */
export const dictoLessons: readonly ListeningLesson[] = byLevel(listeningLessons.filter(l => cuesFor(l).length > 0 && lineCaptions(l).length === 0 && mediaFor(l).audio !== null));
export const clinicOf = (kind: ClinicTaskKind): ClinicItem[] => clinicItems.filter(i => clinicTaskKind(i) === kind);
export const themeOf = (i: ClinicItem): PlaceId | null => placeOfTheme(i.topic) as PlaceId | null;
const plainTalks = dialogues.filter(d => !d.fork), forkTalks = dialogues.filter(d => d.fork);

/** `has`: a screen with nothing in it (a release build) is not offered. */
export function skillKinds(strand: Strand, state: LearnerState, has: (v: HomeTarget) => boolean, today: LocalDate = localDate()): KindGroup[] {
  const known = knownTaskIds(state);
  /** A bank of sets with a check after a week. */
  const sets = (id: string, view: HomeTarget, title_uk: string, what_uk: string, of: readonly { id: string; title_uk: string; level?: string }[], noun: Noun = SETS, more: Partial<Kind> = {}): Kind => {
    const st = of.map(s => discoveryStatus(s, state, today).state), n = nextSet(of, state, today);
    return { id, view, at: null, title_uk, what_uk, levels: span(of.map(s => s.level ?? "")), done: st.filter(x => x !== "new").length, total: of.length, count_uk: countUk(of.length, [...noun]), due: st.filter(x => x === "due").length,
      next: n && { view, id: n.set.id, title: n.set.title_uk, lang: "uk", level: n.set.level ?? "" }, leads: true, ...more };
  };
  /** A list of single tasks inside a skill's own screen (or a screen of its own when `list` is null). */
  const list = <T extends { id: string }>(id: string, view: HomeTarget, name: string | null, title_uk: string, what_uk: string, of: readonly T[], done: (x: T) => boolean, title: (x: T) => string, noun: Noun, more: Partial<Kind> = {}): Kind => {
    const next = of.find(x => !done(x));
    return { id, view, at: name && LIST + name, title_uk, what_uk, levels: span(of.map(x => levelOf(x.id))), done: of.filter(done).length, total: of.length, count_uk: countUk(of.length, [...noun]), due: 0,
      next: next ? { view, id: next.id, title: title(next), lang: "fi", level: levelOf(next.id) } : null, leads: true, ...more };
  };
  /** A screen with its own order inside: it is opened whole. */
  const whole = (id: string, view: HomeTarget, at: string | null, title_uk: string, what_uk: string, due = 0, more: Partial<Kind> = {}): Kind =>
    ({ id, view, at, title_uk, what_uk, levels: "", done: 0, total: 0, count_uk: "", due, next: null, leads: false, ...more });
  const heard = (l: ListeningLesson) => heardAll(l, state);
  const groups: Record<Strand, () => KindGroup[]> = {
    reading: () => [
      { title_uk: "Прочитати й відповісти", kinds: [
        list("texts", "reading", "texts", "Читання з доказами", "Відповідаєш, а потім бачиш місце в тексті, де це сказано.", byLevel(evidenceReadingItems), i => known.has(`${i.id}-transfer`), i => i.title_fi, TEXTS),
        list("longread", "longread", null, "Довгі тексти", "Оголошення, лист, новина, думка: шість питань і розбір кожної помилки.", longTexts, t => known.has(`${t.id}-transfer`), t => t.title_fi, TEXTS, { levels: span(longTexts.map(t => t.level)) }),
        sets("packs", "packs", "Кілька текстів разом", "Як у тренувальному тесті: три різні тексти, порядок обираєш сам(а).", packSets),
      ] },
      { title_uk: "Читати заради змісту", kinds: [
        list("library", "library", null, "Бібліотека для читання", "Обираєш один із трьох текстів і читаєш, бо цікаво.", libraryTexts, t => known.has(`${t.id}-transfer`), t => t.title_fi, TEXTS, { levels: span(libraryTexts.map(t => t.level)), due: sameKindDue(libraryTexts, state).length > 0 ? 1 : 0, next: null }),
        sets("real", "real", "Справжня фінська", "Блоги, новини й живі записи людей, написані не для підручника.", realThemes, THEMES),
      ] },
      { title_uk: "Зрозуміти думку автора", kinds: [
        sets("views", "views", "Дві думки про одне", "Хто що думає і яким тоном це сказано.", viewSets),
        sets("thought", "thought", "Хід думки", "Довший текст: куди веде автор і що сказано лише натяком.", thoughtSets),
      ] },
    ],
    listening: () => [
      { title_uk: "Зрозуміти запис", kinds: [
        list("recordings", "listening", "recordings", "Аудіозаписи", "Оголошення, розмови й розповіді спокійним темпом. Майже всі озвучив синтетичний голос.", recordings, heard, l => l.title_fi, RECORDINGS),
        sets("briefs", "briefs", "Коротко на слух", "Повідомлення, новини, реклама: про що йдеться, час, ціна, номер.", briefSets),
        list("novellas", "listening", "novellas", "Новели", "Короткі історії простою фінською, живим голосом і повільно.", byLevel(novellaLessons), heard, l => l.title_fi, STORIES),
        sets("twice", "twice", "Послухати двічі", "Як у тренувальному тесті: питання, запис, відповіді, той самий запис удруге.", twiceSets),
      ] },
      { title_uk: "Як говорять насправді", kinds: [
        list("talks", "listening", "talks", "Жива розмова", "Уривки справжніх розмов про роботу, дітей, крамниці й подорожі.", byLevel(talkLessons), heard, l => l.title_fi, ["уривок", "уривки", "уривків"]),
        list("videos", "listening", "videos", "Живі люди на відео", "Люди розповідають про себе своїм темпом. Можна дивитися частинами.", byLevel(videoLessons), heard, l => l.title_fi, ["відео", "відео", "відео"]),
        sets("real", "real", "Справжня фінська", "Блоги, новини й живі записи: текст і запис чергуються.", realThemes, THEMES),
        sets("scenes", "scenes", "Живі сцени", "Ресторан на відео: зрозумій розмову, а тоді скажи те саме сам(а).", videoScenes as readonly { id: string; title_uk: string }[], ["сцена", "сцени", "сцен"]),
        sets("fast", "fast", "Швидка розмовна фінська", "Запис зупиняється, а ти записуєш останні почуті слова.", fastSets),
        sets("stance", "stance", "Ставлення й натяк", "Людина не каже прямо, що думає: жарт, скромність, обережна скарга.", stanceSets),
      ] },
      { title_uk: "Почути звук і слово", kinds: [
        sets("sounds", "sounds", "Довгі й короткі звуки", "Одна довга літера змінює слово. Живі голоси.", soundSets),
        sets("voices", "voices", "Речення двома голосами", "Те саме речення читають двоє: спершу зміст, потім пропущені слова.", voiceSets),
        list("dicto", "listening", "dicto", "Диктоглос", "Послухай десять секунд і запиши уривок із пам'яті.", dictoLessons, l => nextDictoglossCue(known, l.id, cuesFor(l).length) === null, l => l.title_fi, RECORDINGS, { next: null }),
      ] },
      { title_uk: "Ще послухати", kinds: [
        whole("media", "media", null, "Медіатека", "Живі голоси й відео з джерелами."),
        whole("external", "external", null, "Місії із зовнішніми джерелами", "OPH і Kielibuusti: слухаєш там, відповідаєш тут.", externalRecallsDue(externalMissions, state).length),
      ] },
    ],
    writing: () => [
      { title_uk: "Написати текст", kinds: [
        list("message", "writing", "message", "Особисте повідомлення", "Другові чи знайомому: запросити, подякувати, попросити.", byLevel(clinicOf("message")), i => known.has(`${i.id}-transfer`), i => i.title_fi, TASKS),
        list("formal", "writing", "formal", "Офіційне повідомлення", "Установі, орендодавцю, вчителеві: запит, прохання, скарга.", byLevel(clinicOf("formal")), i => known.has(`${i.id}-transfer`), i => i.title_fi, TASKS),
        list("opinion", "writing", "opinion", "Думка з аргументами", "Твоя позиція, дві причини й інший бік питання.", byLevel(clinicOf("opinion")), i => known.has(`${i.id}-transfer`), i => i.title_fi, TASKS),
        sets("tasktext", "tasktext", "Від завдання до тексту", "Знаходиш усе, що просять, пишеш і показуєш це у своєму тексті.", writingTasks),
        sets("timed", "timed", "На час", "Один текст за відведений час, потім доповнюєш без відліку.", timedTexts, ["тренування", "тренування", "тренувань"], { leads: false }),
      ] },
      { title_uk: "Підготувати слова й думки", kinds: [
        sets("letter", "letter", "Фрази для листа", "Та сама думка другові й установі: фрази з пам'яті, потім свій лист.", letterSets),
        ...(has("meaning") && linkSets.length > 0 ? [sets("link", "meaning", "Зв'язати думки", "З двох коротких речень одне: причина, умова, мета.", linkSets, SETS, { at: nextSet(linkSets, state, today)?.set.id ?? null })] : []),
        sets("general", "general", "Від свого до загального", "Розгорнути думку: не лише про себе, інший бік, приклад.", generalSets),
      ] },
    ],
    speaking: () => [
      { title_uk: "Розмова", kinds: [
        list("dialogues", "dialogue", "dialogues", "Діалоги", "Пишеш свою репліку, потім бачиш, як можна було сказати.", byLevel(plainTalks), d => known.has(`${d.id}-roleplay`), d => d.title_fi, ["діалог", "діалоги", "діалогів"]),
        list("decide", "dialogue", "decide", "Діалоги, де вирішуєш ти", "Погоджуєшся або відмовляєшся, і розмова йде за твоїм рішенням.", byLevel(forkTalks), d => known.has(`${d.id}-roleplay`), d => d.title_fi, ["діалог", "діалоги", "діалогів"]),
        sets("calls", "calls", "Розмова телефоном", "Співрозмовник говорить, ти одразу відповідаєш уголос.", callSets, ["тема", "теми", "тем"]),
        sets("deals", "deals", "Домовитися", "Ти знаєш те, чого не знає співрозмовник, і вирішуєш.", dealSets, THEMES),
      ] },
      { title_uk: "Сказати самому", kinds: [
        ...(has("practice") && seriesReady ? [whole("series", "practice", SERIES_ID, "П'ять ситуацій поспіль", "Прохання, відмова, скарга, порада: коротко й уголос.")] : []),
        sets("told", "told", "Розкажи, як було", "Слухаєш, що було раніше, і розказуєш свою історію.", toldSets, STORIES),
        sets("taskspeak", "taskspeak", "Від завдання до відповіді", "Знаходиш усе, що просять, відповідаєш уголос і перевіряєш себе.", speakingTasks),
        sets("listeners", "listeners", "Двом слухачам", "Та сама справа близькій людині, потім установі.", listenerSets, CASES),
        sets("timed", "timed", "На час", "Чотири відповіді поспіль, як у тренувальному тесті.", timedTalks, ["тренування", "тренування", "тренувань"], { leads: false }),
        sets("matters", "matters", "Справа на 20 хвилин", "Прочитати, прослухати, домовитися, написати.", matters, CASES, { leads: false }),
      ] },
      { title_uk: "Фрази й вимова", kinds: [
        whole("practice", "practice", null, "Практика з пам'яті", "Фрази для життя й власна думка.", practiceDue(state, spacedCards).length),
        list("pictures", "pictures", null, "Фото-місії", "Описуєш справжні місця у Фінляндії.", pictureMissions.map(m => ({ id: m.lesson.lesson_id })), m => known.has(`${m.id}-transfer`), () => "", ["місія", "місії", "місій"],
          { levels: span(pictureMissions.map(m => m.lesson.level)), next: null, due: pictureRecallsDue(pictureMissions.map(m => m.lesson), state).length + pictureRepeatsDue(pictureBank(state), state).length }),
        whole("echo", "media", "echo", "Вимова за живим голосом", "Повторюєш фразу за фразою. Нічого не оцінюється."),
      ] },
    ],
    grammar: () => {
      const rules = ruleNames.map(r => ruleStatus(r, state, today).state), ruleUp = nextRule(ruleNames, state, today), meaning = [...inputSets, ...wordSets, ...linkSets, ...partsSets];
      const due = dueCards(state), shop = workshopStatus(state, FAMILIES, workshopItems, today), weak = shop.filter(w => w.isBottleneck).length;
      return [
        { title_uk: "Зрозуміти правило", kinds: [
          whole("rules", "rules", null, "Граматика крок за кроком", "Здогадка, правило, вправи, своє речення.", rules.filter(x => x === "due").length, { levels: "A1.3–B2.1", done: rules.filter(x => x !== "new").length, total: rules.length, count_uk: countUk(rules.length, ["правило", "правила", "правил"]), leads: true,
            next: ruleUp && { view: "rules", id: ruleUp.id, title: ruleUp.title_uk, lang: "uk", level: ruleUp.level } }),
          sets("discovery", "discovery", "Відкрий правило сам(а)", "Справжні речення: спершу твоя здогадка, потім правило.", discoverySets),
          sets("meaning", "meaning", "Форма і значення", "Закінчення, основа слова, відмінок після дієслова.", meaning, SETS, { due: meaning.filter(s => discoveryStatus(s, state, today).state === "due").length + due.filter(c => learnerR08Tasks.some(t => t.id === c.id)).length, next: null }),
        ] },
        { title_uk: "Закріпити", kinds: [
          whole("mission", "mission", null, "Речення з пропуском", "Одне слово в правильній формі, потім власне речення.", due.filter(c => exercises.some(e => e.id === c.id)).length, { done: missionsFinished(state, exercises.map(e => e.id)), total: exercises.length, count_uk: countUk(exercises.length, [...TASKS]), leads: true }),
          whole("workshop", "workshop", null, "Майстерня слабких місць", weak ? `Нові завдання на твої повторювані помилки. Слабких місць: ${weak}.` : "Нові завдання на твої повторювані помилки.", shop.some(w => w.retestDue) ? 1 : 0),
        ] },
      ];
    },
  };
  return groups[strand]().map(g => ({ ...g, kinds: g.kinds.filter(k => has(k.view) && (k.total > 0 || k.count_uk === "")) })).filter(g => g.kinds.length > 0);
}

/** What came back today over a whole skill. */
export const kindsDue = (groups: readonly KindGroup[]): number => groups.reduce((n, g) => n + g.kinds.reduce((m, k) => m + k.due, 0), 0);

export interface KindMove { kind: Kind; because: "back" | "start" | "next" }
/**
 * The one thing to open the page with, by a rule the learner can check: what came back today; else the kind met least,
 * the easier one first. B2.1 waits until everything easier was tried. Everything else stays one tap away.
 */
export function kindMove(groups: readonly KindGroup[]): KindMove | null {
  const all = groups.flatMap(g => g.kinds), back = all.find(k => k.due > 0);
  if (back) return { kind: back, because: "back" };
  const open = all.filter(k => k.leads && (k.next !== null || k.done < k.total)), hard = (k: Kind) => (k.next?.level ?? "").startsWith("B2");
  const usual = open.filter(k => !hard(k)), of = usual.length > 0 ? usual : open;
  const least = [...of].sort((a, b) => a.done - b.done)[0];
  return least ? { kind: least, because: all.some(k => k.done > 0) ? "next" : "start" } : null;
}
