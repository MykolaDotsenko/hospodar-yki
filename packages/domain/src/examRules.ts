/**
 * The rules an EXAM attempt runs by, taken from its pinned profile (docs/29 stage 4; TZ-EXAM-07, 08, 12, 13, 17;
 * EXAM-06, YKI-FID-01). For every critical parameter:
 *
 *   verified   the profile has a verified record (source, date, reviewer, scope; see isVerifiedRecord) with a value of
 *              the right type → that value is used, and shown with its source date;
 *   practice   otherwise → the simulator's own practice behaviour below is used, and shown as practice. An unknown rule
 *              is never guessed and never presented as the real exam's.
 *
 * `applied` says whether the simulator actually reproduces a verified value yet. A verified parameter the engine does
 * not apply is shown as such ("confirmed, not reproduced yet"), never as reproduced.
 * Pure and framework-free; the web exam screen reads it, a future Android exam reads the same.
 */
import { CRITICAL_PARAMETERS, isValidParameterValue, isVerifiedRecord, type ExamProfile, type ParameterValue } from "./examProfile.ts";
import type { PracticeChoices } from "./exam.ts";
import { RUN_MINUTES, RUN_ORDER } from "./examRun.ts";


/**
 * What the simulator does today, as data. `null` timing = no fixed time per subtest: the learner chooses one overall
 * practice timer (or none). None of these is an OPH figure.
 */
export const PRACTICE_RULES: Readonly<Record<string, ParameterValue>> = Object.freeze({
  "structure.subtest_order": "reading,listening,writing,speaking",
  "timing.reading_minutes": null, "timing.listening_minutes": null, "timing.writing_minutes": null, "timing.speaking_minutes": null,
  "timing.on_expiry": "lock",
  "navigation.back_allowed": true, "navigation.review_screen": false, "navigation.section_lock": false,
  "listening.plays_allowed": "unlimited", "listening.pause_seek": true,
  "speaking.prep_seconds": "by_task", "speaking.response_seconds": "by_task",
  "speaking.recording_start": "after_prep", "speaking.rerecord_allowed": true,
  "writing.spellcheck": false, "writing.paste_allowed": true, "writing.counter": "none",
  "instructions.language": "fi",
});

/** Parameters whose VERIFIED value the engine applies today (a practice value is always what the engine does). */
export const ENGINE_APPLIES: ReadonlySet<string> = Object.freeze(new Set([
  "navigation.back_allowed", "navigation.review_screen", "navigation.section_lock", "listening.plays_allowed", "listening.pause_seek",
  "timing.reading_minutes", "timing.listening_minutes", "timing.writing_minutes", "timing.speaking_minutes", "timing.on_expiry",
  "writing.spellcheck", "writing.paste_allowed", "writing.counter",
  "speaking.prep_seconds", "speaking.response_seconds",
])) as ReadonlySet<string>;

export interface ExamRule {
  parameter: string; label_uk: string; value: ParameterValue;
  status: "verified" | "practice";
  /** Practice only: the learner chose this value for the attempt (PRACTICE profile settings). */
  chosen?: boolean;
  /** Verified only: is the value actually reproduced by the simulator? Practice values always are. */
  applied: boolean;
  /** Practice only: the rule follows what the official practice tests showed or stated; the day they were looked at. */
  seen?: string;
  observed_on: string | null; source_url: string | null;
}
export interface ExamRules {
  rules: ExamRule[];
  verified: number; practice: number; notApplied: number;
  /** How many of the practice rules follow the official practice tests. */
  seen: number;
  /** Typed accessors for the engine; each falls back to the practice value when the verified one is not applied. */
  backAllowed: boolean;
  /** The attempt runs like a test day (examRun.ts). */
  likeExam: boolean;
  /** No way back from a speaking task, although other parts allow it (the learner's choice or the ready formats). */
  speakingForward: boolean;
  spellcheck: boolean; pasteAllowed: boolean; counter: "none" | "words" | "characters";
  reviewScreen: boolean; playsAllowed: number | "unlimited"; pauseSeek: boolean;
  /** TZ-EXAM-08: once the learner moves on to the next part (subtest), the finished part is closed. */
  sectionLock: boolean;
  /** TZ-EXAM-07: own time per part in minutes (absent = no own time for that part). */
  partMinutes: Partial<Record<"reading" | "listening" | "writing" | "speaking", number>>;
  /** What happens when a part's own time runs out: "submit" finishes the attempt; otherwise the part closes and the attempt moves on. */
  onExpiry: "lock" | "next_subtest" | "submit";
}
/** Which practice rules the learner may choose (only where the profile has no verified value). */
const CHOICE_PARAMS: Record<string, (c: PracticeChoices) => ParameterValue> = {
  "listening.plays_allowed": c => c.plays, "navigation.back_allowed": c => c.likeExam ? "except_speaking" : c.backAllowed && c.speakingForward ? "except_speaking" : c.backAllowed, "navigation.review_screen": c => c.reviewScreen,
  "navigation.section_lock": c => c.sectionLock === true,
  "timing.reading_minutes": c => c.partMinutes?.reading ?? null, "timing.listening_minutes": c => c.partMinutes?.listening ?? null,
  "timing.writing_minutes": c => c.partMinutes?.writing ?? null, "timing.speaking_minutes": c => c.partMinutes?.speaking ?? null,
};
/** What else is fixed in an attempt that runs like a test day. Practice rules all the same: none is a verified 2027 rule. */
const RUN_RULES: Readonly<Record<string, ParameterValue>> = Object.freeze({
  "structure.subtest_order": RUN_ORDER.join(","), "listening.pause_seek": "pause_only", "speaking.rerecord_allowed": false,
  "timing.speaking_minutes": "by_itself", "navigation.review_screen": true, "writing.counter": "words",
});

/**
 * Rules of a test-day run that follow the four official practice tests (research/yki/29): what they state about the real
 * test or how their own screens behave. They stay practice rules — a practice test is not the live test of 2027.
 */
export const PRACTICE_TEST_SEEN_ON = "2026-12-25";
const AS_PRACTICE_TEST: Readonly<Record<string, ParameterValue>> = Object.freeze({
  "timing.reading_minutes": RUN_MINUTES.reading, "timing.listening_minutes": RUN_MINUTES.listening, "timing.writing_minutes": RUN_MINUTES.writing,
  "listening.plays_allowed": 2, "listening.pause_seek": "pause_only", "navigation.back_allowed": "except_speaking", "navigation.review_screen": true,
  "writing.spellcheck": false, "writing.counter": "words", "speaking.rerecord_allowed": false,
});
const seenIn = (rule: ExamRule, likeExam: boolean): ExamRule =>
  likeExam && rule.status === "practice" && rule.parameter in AS_PRACTICE_TEST && AS_PRACTICE_TEST[rule.parameter] === rule.value ? { ...rule, seen: PRACTICE_TEST_SEEN_ON } : rule;

export function resolveExamRules(profile: ExamProfile | null | undefined, choices: PracticeChoices | null | undefined = null): ExamRules {
  const rules: ExamRule[] = CRITICAL_PARAMETERS.map((c): ExamRule => {
    const r = profile?.records.find(x => x.parameter === c.id);
    if (profile && r && isVerifiedRecord(profile, r) && isValidParameterValue(c.id, r.value))
      return { parameter: c.id, label_uk: c.label_uk, value: r.value, status: "verified", applied: ENGINE_APPLIES.has(c.id),
        observed_on: r.observed_on, source_url: r.source_url };
    if (choices?.likeExam && c.id in RUN_RULES)
      return { parameter: c.id, label_uk: c.label_uk, value: RUN_RULES[c.id]!, status: "practice", applied: true, observed_on: null, source_url: null };
    if (choices && CHOICE_PARAMS[c.id])
      return { parameter: c.id, label_uk: c.label_uk, value: CHOICE_PARAMS[c.id]!(choices), status: "practice", chosen: true, applied: true, observed_on: null, source_url: null };
    return { parameter: c.id, label_uk: c.label_uk, value: PRACTICE_RULES[c.id] ?? null, status: "practice", applied: true, observed_on: null, source_url: null };
  }).map(r => seenIn(r, choices?.likeExam === true));
  const likeExam = choices?.likeExam === true;
  const used = (id: string) => {
    const r = rules.find(x => x.parameter === id)!;
    return r.applied ? r.value : likeExam && id in RUN_RULES ? RUN_RULES[id]! : choices && CHOICE_PARAMS[id] ? CHOICE_PARAMS[id]!(choices) : PRACTICE_RULES[id] ?? null;
  };
  return {
    rules, likeExam,
    verified: rules.filter(r => r.status === "verified").length,
    practice: rules.filter(r => r.status === "practice").length,
    notApplied: rules.filter(r => !r.applied).length,
    seen: rules.filter(r => r.seen).length,
    backAllowed: used("navigation.back_allowed") === true || used("navigation.back_allowed") === "except_speaking" || used("navigation.back_allowed") === "text_parts",
    speakingForward: used("navigation.back_allowed") === "except_speaking" || used("navigation.back_allowed") === "text_parts",
    spellcheck: used("writing.spellcheck") === true,
    pasteAllowed: used("writing.paste_allowed") === true,
    counter: used("writing.counter") as ExamRules["counter"],
    reviewScreen: used("navigation.review_screen") === true,
    playsAllowed: used("listening.plays_allowed") as number | "unlimited",
    pauseSeek: used("listening.pause_seek") === true,
    sectionLock: used("navigation.section_lock") === true,
    partMinutes: Object.fromEntries((["reading", "listening", "writing", "speaking"] as const)
      .map(k => [k, used(`timing.${k}_minutes`)]).filter(([, v]) => typeof v === "number" && v > 0)) as ExamRules["partMinutes"],
    onExpiry: (used("timing.on_expiry") ?? "lock") as ExamRules["onExpiry"],
  };
}

/** Learner-facing value, Ukrainian (the rules list is a system notice, not exam content). */
export function ruleValueUk(rule: Pick<ExamRule, "parameter" | "value">): string {
  const v = rule.value;
  if (v === null) return rule.parameter.startsWith("timing.") ? "окремого часу немає — загальний тренувальний таймер обираєш ти" : "невідомо";
  if (typeof v === "boolean") return v ? "так" : "ні";
  const words: Record<string, string> = {
    unlimited: "без обмеження", lock: "відповіді блокуються", next_subtest: "перехід до наступної частини", submit: "спроба завершується",
    learner: "учень починає сам", after_prep: "сам після часу на підготовку", except_speaking: "так, крім говоріння", text_parts: "лише в читанні й письмі, поки частина відкрита", by_itself: "частина йде сама: її тривалість задають записи й завдання", none: "немає", words: "слова", characters: "символи",
    by_task: "залежить від виду завдання; видно в самому завданні", pause_only: "зупинити можна, перемотати не можна",
    fi: "фінська", "fi+sv": "фінська й шведська", "fi+en": "фінська й англійська",
  };
  if (rule.parameter === "structure.subtest_order")
    return String(v).split(",").map(s => ({ reading: "читання", listening: "аудіювання", writing: "письмо", speaking: "говоріння" }[s] ?? s)).join(" → ");
  if (typeof v === "number") return rule.parameter.endsWith("_seconds") ? `${v} с` : rule.parameter.endsWith("_minutes") ? `${v} хв` : `${v}`;
  return words[v] ?? v;
}

/** May the learner go back from a task of this part? */
export const backFrom = (rules: Pick<ExamRules, "backAllowed" | "speakingForward">, skill: string): boolean =>
  rules.backAllowed && !(rules.speakingForward && skill === "speaking");
