/**
 * Guided corpus discovery (method guided-corpus-discovery, P0 in the canonical 70-method registry; research #26 GL-05
 * "spelling/grammar in context", R03 morphology): the learner meets four REAL Finnish sentences (UD Finnish-FTB,
 * CC BY 4.0) with one form highlighted, forms an own hypothesis about why — frozen as the first answer — and only then
 * reads the rule. Then one gap in a new corpus sentence (first answer frozen, exact key + listed alternatives), an
 * optional self-repair, the key, and an own sentence (ungraded). Seven days after that first run the set comes back as
 * a delayed check on another unseen corpus sentence, answered BEFORE any example or rule is shown again: that record
 * is the method's measurement ("правильний відмінок у незнайомому контексті через 7 днів"). After it the set is done.
 *
 * Evidence limits: data-driven learning meta-analyses show benefits with wide heterogeneity and mostly short-term
 * outcomes; induction can cost more time than an explicit rule for learners with little grammar background, so the rule
 * always follows the hypothesis and «Не знаю — покажи правило» is an honest, never-penalised path. No learning effect of
 * this app is claimed or measured here.
 *
 * Storage: the ordinary grammar mission record (completeMission) under the set id. The card of the set keeps how many
 * runs exist (reviews: 1 = discovered, 2 = checked), so the state survives the bounded history; the first run's card is
 * due 7 days later instead of the 1-day review.
 */
import { completeMission, localDate, normalizeFinnish, plusLocalDays, type LearnerState, type LocalDate, type MissionResult } from "./learner.ts";

export const DISCOVERY_CHECK_DAYS = 7;
const MAX_TEXT = 1600;

export interface DiscoveryExample { source_id: string; text_fi: string; target_fi: string; gloss_uk: string;
  /** Spoken/written pair (method kirja-puhe): the same thing in standard Finnish, written for this app, not corpus text. Never shown before the hypothesis. */
  standard_fi?: string }
export interface DiscoveryGap {
  source_id: string; prompt_fi: string; lemma_fi: string; answer_fi: string; accepted_alternatives_fi: string[]; translation_uk: string;
  /**
   * Collocation noticing (method corpus-collocation-noticing): the gap is the verb of a verb + noun collocation, chosen
   * among three forms of verbs a Ukrainian speaker might transfer (tehdä / ottaa / pitää…), all in the sentence's own
   * form, so the choice tests the collocation, not the morphology. A wrong choice goes straight to the key: a guided
   * second pick between the two left would be a coin toss, not self-repair.
   */
  choices_fi?: string[];
  /** Spoken/written pair: the real colloquial sentence. `prompt_fi` is then its standard counterpart, `lemma_fi` the colloquial form to be written in standard Finnish. */
  spoken_fi?: string;
}
export interface DiscoverySet {
  id: string; title_uk: string; focus_uk: string;
  /**
   * "collocation": a verb + noun collocation set (corpus-collocation-noticing); "register": real colloquial sentences and
   * their standard counterparts (kirja-puhe): the question asks what was said, so no translation or standard form is
   * shown before the learner's own answer; "verb": a word-form set about a verb or its subject, the same run as an absent
   * kind (a word-form set, guided-corpus-discovery), listed apart.
   */
  kind?: "collocation" | "register" | "verb";
  /** Missions with a licensed human recording whose publisher script contains the set's colloquial form. */
  heard_in?: string[];
  examples: DiscoveryExample[];
  hypothesis: { question_uk: string; options_uk: string[]; correct_index: number };
  rule_uk: string;
  new_situation: DiscoveryGap;
  delayed_check: DiscoveryGap;
  transfer_prompt_uk: string;
}

export type DiscoveryMode = "discover" | "check";
export type DiscoveryPhase = "hypothesis" | "rule" | "gap" | "repair" | "feedback" | "transfer" | "done";
export type DiscoveryEvent =
  | { type: "CHOOSE_HYPOTHESIS"; index: number | null }      // null: «Не знаю — покажи правило»
  | { type: "CONTINUE" }
  | { type: "SUBMIT_GAP"; answer: string }
  | { type: "SUBMIT_REPAIR"; answer: string }
  | { type: "SKIP_REPAIR" }
  | { type: "SUBMIT_TRANSFER"; answer: string };

export interface DiscoverySession {
  setId: string; mode: DiscoveryMode; phase: DiscoveryPhase; preview: boolean;
  hypothesis: { index: number | null; correct: boolean | null } | null;
  first: { answer: string; correct: boolean } | null;
  repair: { answer: string; correct: boolean } | { skipped: true } | null;
  transfer: { answer: string } | null;
}

const clip = (v: unknown) => String(v ?? "").slice(0, MAX_TEXT);
/** The gap this run asks: the new situation on the first run, the second unseen sentence on the day-7 check. */
export const discoveryGap = (set: DiscoverySet, mode: DiscoveryMode): DiscoveryGap => mode === "check" ? set.delayed_check : set.new_situation;
export function checkDiscoveryGap(gap: DiscoveryGap, answer: unknown): boolean {
  const typed = normalizeFinnish(answer);
  return !!typed && [gap.answer_fi, ...gap.accepted_alternatives_fi].some(k => normalizeFinnish(k) === typed);
}

export function createDiscovery(set: DiscoverySet, mode: DiscoveryMode, opts: { reviewerPreview?: boolean } = {}): DiscoverySession {
  if (!set?.id || !Array.isArray(set.examples) || set.examples.length < 3) throw new TypeError("A discovery set needs at least three examples");
  // The check starts at the gap: no example, rule or earlier answer before the learner's own first answer.
  return { setId: set.id, mode, phase: mode === "check" ? "gap" : "hypothesis", preview: !!opts.reviewerPreview,
    hypothesis: null, first: null, repair: null, transfer: null };
}

/** One step. Throws on an empty answer or an event that does not belong to the phase (the first answers never change). */
export function advanceDiscovery(s: DiscoverySession, set: DiscoverySet, ev: DiscoveryEvent): DiscoverySession {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  const gap = discoveryGap(set, s.mode);
  const next = { ...s };
  switch (`${s.phase}:${ev.type}`) {
    case "hypothesis:CHOOSE_HYPOTHESIS": {
      const index = (ev as { index: number | null }).index;
      if (index !== null && !(Number.isInteger(index) && index >= 0 && index < set.hypothesis.options_uk.length)) throw new RangeError("No such option");
      return { ...next, phase: "rule", hypothesis: { index, correct: index === null ? null : index === set.hypothesis.correct_index } };
    }
    case "rule:CONTINUE": return { ...next, phase: "gap" };
    case "gap:SUBMIT_GAP": {
      const answer = clip((ev as { answer: string }).answer).trim();
      if (!answer) throw new Error("Empty answer");
      if (gap.choices_fi && !gap.choices_fi.includes(answer)) throw new RangeError("Not one of the choices");
      const correct = checkDiscoveryGap(gap, answer);
      return { ...next, phase: correct || gap.choices_fi ? "feedback" : "repair", first: { answer, correct } };
    }
    case "repair:SUBMIT_REPAIR": {
      const answer = clip((ev as { answer: string }).answer).trim();
      if (!answer) throw new Error("Empty answer");
      return { ...next, phase: "feedback", repair: { answer, correct: checkDiscoveryGap(gap, answer) } };
    }
    case "repair:SKIP_REPAIR": return { ...next, phase: "feedback", repair: { skipped: true } };
    case "feedback:CONTINUE": return { ...next, phase: "transfer" };
    case "transfer:SUBMIT_TRANSFER": {
      const answer = clip((ev as { answer: string }).answer).trim();
      if (!answer) throw new Error("Empty answer");
      return { ...next, phase: "done", transfer: { answer } };
    }
    default: throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
  }
}

/** The mission record of a finished learner run. The hypothesis decision is kept in the grammar tag, never as a score. */
export function discoveryMissionResult(s: DiscoverySession, set: DiscoverySet): MissionResult {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  if (s.preview) throw new TypeError("A reviewer preview is never learner evidence");
  if (s.phase !== "done" || !s.first || !s.transfer) throw new TypeError("Discovery run is not finished");
  const h = s.mode === "check" ? "d7" : s.hypothesis?.correct === null ? "h:help" : s.hypothesis?.correct ? "h:ok" : "h:other";
  const repair = s.repair && "answer" in s.repair ? s.repair : null;
  return { taskId: set.id, grammarTag: `corpus ${h}`, firstAnswer: s.first.answer, firstCorrect: s.first.correct,
    secondAnswer: repair?.answer ?? "", repairCorrect: repair ? repair.correct : null, transferText: s.transfer.answer };
}

/** Saves a finished run: the first run's card comes back for the check after 7 days, the check keeps its own schedule. */
export function completeDiscovery(state: LearnerState, s: DiscoverySession, set: DiscoverySet, now: Date = new Date()): LearnerState {
  const next = completeMission(state, discoveryMissionResult(s, set), now);
  if (s.mode === "discover") next.cards[set.id] = { ...next.cards[set.id]!, due: plusLocalDays(now, DISCOVERY_CHECK_DAYS) };
  return next;
}

export type DiscoveryStatus =
  | { state: "new" }
  /** `again`: the check was taken and something in it was missed, so the same check comes back (CHECK_AGAIN_MAX). */
  | { state: "waiting"; opens: LocalDate; again?: true }
  | { state: "due"; opens: LocalDate; again?: true }
  | { state: "done" };
/**
 * A check that was missed is not the end of the set: it comes back a week after the last try, at most twice more, and
 * leaves as soon as a first answer is right (spaced-retrieval, error-bottleneck-deliberate). A check that went well never
 * returns, so the time goes to what does not hold yet. The answers of a return are practice on known sentences, not a new
 * independent check.
 */
export const CHECK_AGAIN_MAX = 2;
/** The check was taken at least once, so its sentences and results may be shown. */
export const checkSeen = (s: DiscoveryStatus): boolean => s.state === "done" || ((s.state === "waiting" || s.state === "due") && s.again === true);
/** Where a set stands for this learner, from its card (kept beyond the bounded history). */
export function discoveryStatus(set: Pick<DiscoverySet, "id">, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): DiscoveryStatus {
  const card = state.cards[set.id];
  if (!card || !card.reviews) return { state: "new" };
  if (card.reviews >= 2) {
    if (card.lastCorrect || !card.lastReviewed || card.reviews >= 2 + CHECK_AGAIN_MAX) return { state: "done" };
    const opens = plusLocalDays(new Date(`${card.lastReviewed}T12:00:00`), DISCOVERY_CHECK_DAYS);
    return { state: opens <= today ? "due" : "waiting", opens, again: true };
  }
  return card.due <= today ? { state: "due", opens: card.due } : { state: "waiting", opens: card.due };
}
/**
 * What a check that comes back asks: only what was missed, never again what already held (spaced-retrieval,
 * error-bottleneck-deliberate). A finished check writes the places of its misses into its record (` m:0,3`); a place is
 * always the one in the set's own check, so it stays the same through every return. `round`: 1 – the first return, 2 – the
 * second. Null: this is not a return, or the record has left the history and the whole check is asked.
 */
export const missTag = (places: readonly number[]): string => places.length > 0 ? ` m:${places.join(",")}` : "";
/** Only these two families name single places; in other records `m:` means something else. */
const missedPlaces = (tag: string): number[] | null => /^(?:st|lp) d7 .* m:(\d+(?:,\d+)*)$/.exec(tag)?.[1]!.split(",").map(Number) ?? null;
export interface CheckReturn { round: number; places: readonly number[] }
export function checkReturn(setId: string, of: number, state: Pick<LearnerState, "cards" | "attempts">): CheckReturn | null {
  const card = state.cards[setId];
  if (!card || card.reviews < 2 || card.lastCorrect) return null;
  const places = missedPlaces(state.attempts.filter(a => a.taskId === setId).pop()?.grammarTag ?? "");   // the last record: the history grows at its end
  return places && places.every(p => p < of) && new Set(places).size === places.length ? { round: card.reviews - 1, places } : null;
}
/**
 * What the seven-day checks in the recent history say, first answers only: how many checks there were and how many came out
 * whole; how many came back after a miss and how many of those came out whole then; and, where the record names single words
 * or phrases, how many were missed and how many of them were recalled on their return. Counts, never a level or a share.
 */
export interface ChecksLook { checks: number; whole: number; returns: number; recovered: number; words: { returned: number; recalled: number } }
export function checksLook(attempts: LearnerState["attempts"]): ChecksLook {
  const look: ChecksLook = { checks: 0, whole: 0, returns: 0, recovered: 0, words: { returned: 0, recalled: 0 } }, last = new Map<string, LearnerState["attempts"][number]>();
  for (const a of attempts) {
    if (!/^\S+ d7(?: |$)/.test(a.grammarTag)) continue;
    const before = last.get(a.taskId), asked = before && missedPlaces(before.grammarTag);
    if (!before) { look.checks++; if (a.firstCorrect) look.whole++; }
    else { look.returns++; if (a.firstCorrect) look.recovered++; }
    if (asked) { look.words.returned += asked.length; look.words.recalled += asked.filter(p => !missedPlaces(a.grammarTag)?.includes(p)).length; }
    last.set(a.taskId, a);
  }
  return look;
}
/** The run a set opens now, or null while the check is not open yet / after it was answered. */
export function discoveryModeNow(status: DiscoveryStatus): DiscoveryMode | null {
  return status.state === "new" ? "discover" : status.state === "due" ? "check" : null;
}
/** The first-run and check outcomes still in the recent history (null when that record has left it). */
export function discoveryOutcomes(setId: string, attempts: LearnerState["attempts"]): { hypothesis: "ok" | "other" | "help" | null; first: boolean | null; check: boolean | null } {
  const mine = attempts.filter(a => a.taskId === setId);
  const run = mine.find(a => /^corpus h:/.test(a.grammarTag));
  const check = mine.find(a => a.grammarTag === "corpus d7");
  const h = run ? /^corpus h:(ok|other|help)$/.exec(run.grammarTag)?.[1] as "ok" | "other" | "help" | undefined : undefined;
  return { hypothesis: h ?? null, first: run ? run.firstCorrect : null, check: check ? check.firstCorrect : null };
}

/**
 * An unfinished learner run kept on this device (COG-11): the learner's own events, replayed on restore, so a reload
 * continues at the same step and can never reopen the frozen hypothesis or first answer. `reviews` is the card's count
 * when the run started: a draft from before a run that has since been saved (its clean-up failed) is refused, so the
 * same answers are never recorded twice.
 */
export interface DiscoveryDraft { setId: string; mode: DiscoveryMode; reviews: number; events: DiscoveryEvent[]; value: string; savedAt: string }
const EVENTS = ["CHOOSE_HYPOTHESIS", "CONTINUE", "SUBMIT_GAP", "SUBMIT_REPAIR", "SKIP_REPAIR", "SUBMIT_TRANSFER"];
export function replayDiscovery(set: DiscoverySet, mode: DiscoveryMode, events: unknown): DiscoverySession | null {
  if (!Array.isArray(events) || events.length > 8) return null;
  try {
    let s = createDiscovery(set, mode);
    for (const e of events) {
      if (!e || typeof e !== "object" || !EVENTS.includes(String((e as DiscoveryEvent).type))) return null;
      s = advanceDiscovery(s, set, e as DiscoveryEvent);
    }
    return s;
  } catch { return null; }
}
export function discoveryDraft(set: DiscoverySet, mode: DiscoveryMode, reviews: number, events: DiscoveryEvent[], value: string, now: Date = new Date()): DiscoveryDraft | null {
  const s = replayDiscovery(set, mode, events);
  if (!s || s.phase === "done" || events.length === 0) return null;
  return { setId: set.id, mode, reviews, events: events.map(e => ({ ...e })), value: clip(value), savedAt: now.toISOString() };
}
export function restoreDiscoveryDraft(raw: unknown, set: DiscoverySet, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()):
  { draft: DiscoveryDraft; session: DiscoverySession } | null {
  const d = raw as DiscoveryDraft | null;
  if (!d || typeof d !== "object" || d.setId !== set.id || typeof d.value !== "string" || d.value.length > MAX_TEXT ||
      typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  const mode = discoveryModeNow(discoveryStatus(set, state, today));
  if (!mode || d.mode !== mode || d.reviews !== (state.cards[set.id]?.reviews ?? 0)) return null;
  const session = replayDiscovery(set, mode, d.events);
  if (!session || session.phase === "done" || d.events.length === 0) return null;
  return { draft: { ...d, events: d.events.map(e => ({ ...e })) }, session };
}

/**
 * Colloquial forms left in a text that was asked for in standard Finnish (kirja-puhe). A closed list of whole words that
 * have no other meaning in standard Finnish: «sää» (also "weather"), «multa» (also "soil"), «toi» (also "brought"),
 * «musta» (also "black"), «et» (also "you do not"), «nää» (nämä, sinä or näe), «ne» and «me» are left out on purpose.
 * «mut» is colloquial either way, so both of its standard forms are named. A noticing cue after the learner's own text, never a score: a text without a
 * match is not thereby correct, and a colloquial form is no mistake in a message to a friend.
 */
const SPOKEN_FORMS: Readonly<Record<string, string>> = {
  mä: "minä", mää: "minä", sä: "sinä", mun: "minun", sun: "sinun", mulla: "minulla", sulla: "sinulla", mulle: "minulle", sulle: "sinulle",
  sulta: "sinulta", mut: "mutta / minut", sit: "sitten", tää: "tämä", tän: "tämän", oon: "olen", oot: "olet", meen: "menen", meet: "menet",
  tuun: "tulen", tuut: "tulet", onks: "onko", voinks: "voinko", saanks: "saanko", ootko: "oletko", ootsä: "oletko sinä", miks: "miksi", anteeks: "anteeksi",
  ollu: "ollut", tehny: "tehnyt", käyny: "käynyt", saanu: "saanut", maksanu: "maksanut", tullu: "tullut", menny: "mennyt",
};
export function spokenForms(text: string): Array<{ spoken: string; standard: string }> {
  const out = new Map<string, string>();
  for (const w of text.normalize("NFC").toLocaleLowerCase("fi-FI").match(/[\p{L}]+/gu) ?? [])
    if (Object.hasOwn(SPOKEN_FORMS, w)) out.set(w, SPOKEN_FORMS[w]!);
  return [...out].map(([spoken, standard]) => ({ spoken, standard }));
}
