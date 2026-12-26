/**
 * «Граматика крок за кроком» (methods explicit-context-grammar, contrast-uk-fi, interleaving-grammar, spaced-retrieval,
 * retrieval-cloze, focus-on-form-trigger; R8-06, R8-11, GL-08, COG-08, COG-10): the rules of Finnish in one order, from the
 * first personal endings to the constructions of written language. Evidence and its limits: research/pedagogy/36.
 *
 * One rule, first time (`learn`): three sentences → the learner's own guess (frozen) → the rule, how Ukrainian does the same
 * thing, the typical trap → ten sentences, each with a first answer (frozen), one own repair, then the key → three sentences
 * of rules met before, unannounced → what never came out right returns until it does (at most twice) → own sentences.
 * After 7 days (`check`) and after a month (`later`): five new sentences, all answered before any key.
 *
 * «Впереміш» (`mix`): eight sentences of rules already met, similar rules side by side, so that the form is chosen and not
 * repeated. Every rule has a second card (`gx-…`) for this practice: its first answers there move the ordinary
 * 1/3/7/14/30 schedule, so a rule that went wrong comes back sooner.
 *
 * «Що вже знаєш» (`probe`): one sentence of every rule of a level, no key before the last answer. It says where to start,
 * it is no level and no score, and it locks nothing.
 *
 * Mixing starts only after a rule was understood (COG-10): the classroom evidence for it is divided, see the research file.
 * No learning effect of this app is claimed or measured here. Pure and framework independent.
 */
import { completeMission, localDate, normalizeFinnish, plusLocalDays, updateCard, type LearnerState, type LocalDate } from "./learner.ts";

export const RULE_LEVELS = ["A1.3", "A2.1", "A2.2", "B1", "B1+", "B2.1"] as const;
export type RuleLevel = (typeof RULE_LEVELS)[number];
/** Rules of one group can be mistaken for each other, so the mixed practice puts them side by side. */
export const RULE_GROUPS = ["person", "tense", "case", "sentence", "short"] as const;
export type RuleGroup = (typeof RULE_GROUPS)[number];

export const RULE_LESSON = 10, RULE_MIX = 3, RULE_CHECK = 5, WARM_UP = 8;
export const RULE_CHECK_DAYS = 7, RULE_LATER_DAYS = 30;
/** How many times a sentence that never came out right returns at the end of the first run. */
export const RULE_RETURNS = 2;
/** Fewer right first answers than this in the check: the second check comes after a week, not after a month. */
export const RULE_CHECK_STEADY = 4;
const MAX_ANSWER = 80, MAX_TEXT = 1600;

export interface RuleNote { fi: string; uk: string }
export interface RuleItem {
  kind: "choose" | "write"; prompt_fi: string; answer_fi: string;
  /** `write`: the dictionary form(s) to use. `choose`: the options. */
  word_fi?: string; options_fi?: string[]; accept_fi?: string[];
  uk: string; why_uk: string;
  /** Likely other answers, each with what helps to repair it; the key is never named here. */
  slips: RuleNote[];
}
export interface GrammarRule {
  id: string; level: RuleLevel; group: RuleGroup; title_uk: string; can_uk: string;
  examples: { fi: string; mark_fi: string; uk: string }[];
  guess: { ask_uk: string; options_uk: string[]; answer: number; why_uk: string };
  rule_uk: string[]; table: { head_uk: string[]; rows: string[][] }; contrast_uk: string; trap_uk: string;
  lesson: RuleItem[]; mix: RuleItem[]; check: RuleItem[]; check_later: RuleItem[];
  own_uk: string; own_later_uk: string; model_fi: string; model_later_fi: string;
  /** Other sets of the app on the same rule, offered when it is done. */
  more?: string[];
}
export type RulePart = "lesson" | "mix" | "check" | "check_later";
export interface RuleRef { rule: string; part: RulePart; at: number }

const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
const keysOf = (i: RuleItem) => [i.answer_fi, ...(i.accept_fi ?? [])].map(normalizeFinnish);
export const ruleItemRight = (i: RuleItem, answer: unknown): boolean => { const t = normalizeFinnish(answer); return !!t && keysOf(i).includes(t); };

const fold = (s: string) => s.replace(/[äå]/g, "a").replace(/ö/g, "o");
/**
 * What can be said about a wrong answer without giving the key: a listed slip with its own note; only the dots of ä / ö;
 * the dictionary form as it is; anything else stays unnamed (M3-07).
 */
export function ruleSlip(i: RuleItem, answer: unknown): { kind: "listed" | "dots" | "lemma" | "other"; note?: string } | null {
  const t = normalizeFinnish(answer);
  if (!t || keysOf(i).includes(t)) return null;
  const listed = i.slips.find(s => normalizeFinnish(s.fi) === t);
  if (listed) return { kind: "listed", note: listed.uk };
  if (keysOf(i).some(k => fold(k) === fold(t))) return { kind: "dots" };
  return i.word_fi && normalizeFinnish(i.word_fi) === t ? { kind: "lemma" } : { kind: "other" };
}

function validItem(i: RuleItem): boolean {
  if (!i || !filled(i.prompt_fi) || i.prompt_fi.split("___").length !== 2 || !filled(i.answer_fi) || i.answer_fi.length > MAX_ANSWER || !filled(i.uk) || !filled(i.why_uk)) return false;
  if (!Array.isArray(i.slips) || !i.slips.every(s => filled(s.fi) && filled(s.uk) && !keysOf(i).includes(normalizeFinnish(s.fi)))) return false;
  if (i.kind === "write") return filled(i.word_fi) && i.options_fi === undefined && (i.accept_fi ?? []).every(filled);
  if (i.kind !== "choose" || !Array.isArray(i.options_fi) || i.options_fi.length !== 3 || !i.options_fi.includes(i.answer_fi)) return false;
  const opts = i.options_fi.map(normalizeFinnish);                                // every wrong option says what it means
  return new Set(opts).size === 3 && opts.every(o => keysOf(i).includes(o) || i.slips.some(s => normalizeFinnish(s.fi) === o));
}
export function validateRule(r: GrammarRule): boolean {
  if (!r || !/^gs-[a-z-]+$/.test(r.id ?? "") || !RULE_LEVELS.includes(r.level) || !RULE_GROUPS.includes(r.group)) return false;
  if (![r.title_uk, r.can_uk, r.contrast_uk, r.trap_uk, r.own_uk, r.own_later_uk, r.model_fi, r.model_later_fi].every(filled)) return false;
  if (r.examples?.length !== 3 || !r.examples.every(e => filled(e.uk) && filled(e.mark_fi) && e.fi.includes(e.mark_fi))) return false;
  if (r.guess?.options_uk?.length !== 3 || !filled(r.guess.ask_uk) || !filled(r.guess.why_uk) || !r.guess.options_uk[r.guess.answer]) return false;
  if (!(r.rule_uk?.length >= 2 && r.rule_uk.length <= 4 && r.rule_uk.every(filled))) return false;
  const cols = r.table?.head_uk?.length ?? 0;
  if (cols < 2 || cols > 3 || !(r.table.rows.length >= 3) || !r.table.rows.every(row => row.length === cols)) return false;
  const parts: [RuleItem[], number][] = [[r.lesson, RULE_LESSON], [r.mix, RULE_MIX], [r.check, RULE_CHECK], [r.check_later, RULE_CHECK]];
  if (!parts.every(([p, n]) => p?.length === n && p.every(validItem))) return false;
  const prompts = parts.flatMap(([p]) => p.map(i => normalizeFinnish(i.prompt_fi.replace("___", i.answer_fi))));
  return new Set(prompts).size === prompts.length;                                // a check never repeats a practised sentence
}

/* ---- where a rule stands ---- */

export const mixId = (ruleId: string): string => ruleId.replace(/^gs-/, "gx-");
export type RuleStatus = { state: "new" } | { state: "waiting" | "due"; run: "check" | "later"; opens: LocalDate } | { state: "done" };
export function ruleStatus(rule: Pick<GrammarRule, "id">, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): RuleStatus {
  const card = state.cards[rule.id];
  if (!card?.reviews) return { state: "new" };
  if (card.reviews >= 3) return { state: "done" };
  return { state: card.due <= today ? "due" : "waiting", run: card.reviews === 1 ? "check" : "later", opens: card.due };
}
/** What the short check of a level said about a rule not studied here: it came out right, it did not, or it was not asked. */
export function ruleProbe(rule: Pick<GrammarRule, "id">, state: Pick<LearnerState, "cards">): "right" | "wrong" | null {
  const card = state.cards[mixId(rule.id)];
  return card?.reviews ? card.lastCorrect ? "right" : "wrong" : null;
}
/** Studied, or right in the short check: may stand among other rules. */
export const ruleMet = (rule: Pick<GrammarRule, "id">, state: Pick<LearnerState, "cards">): boolean =>
  !!state.cards[rule.id]?.reviews || (state.cards[mixId(rule.id)]?.stage ?? 0) > 0;
/** The step to take: a check that is open; else the first rule not studied that was not already right in the short check; else the first one left. */
export function nextRule<T extends Pick<GrammarRule, "id">>(rules: readonly T[], state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): T | null {
  const fresh = rules.filter(r => ruleStatus(r, state, today).state === "new");
  return rules.find(r => ruleStatus(r, state, today).state === "due") ?? fresh.find(r => ruleProbe(r, state) !== "right") ?? fresh[0] ?? null;
}
export const rulesDue = <T extends Pick<GrammarRule, "id">>(rules: readonly T[], state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): T[] =>
  rules.filter(r => ruleStatus(r, state, today).state === "due");
/** Rules whose turn it is in the mixed practice. */
export const mixDue = <T extends Pick<GrammarRule, "id">>(rules: readonly T[], state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): T[] =>
  rules.filter(r => ruleMet(r, state) && (state.cards[mixId(r.id)]?.due ?? today) <= today);

/* ---- which sentences a run asks ---- */

/** A small seeded shuffle: the same day and progress give the same run, so a reload changes nothing. */
function shuffled<T>(xs: readonly T[], seed: string): T[] {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const next = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return (h >>> 0) / 4294967296; };
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [out[i], out[j]] = [out[j]!, out[i]!]; }
  return out;
}
/** Written sentences the learner has met or may meet at any time – never those of a check that is still to come. */
const mixable = (r: GrammarRule): RuleRef[] => [...r.mix.map((_, at) => ({ rule: r.id, part: "mix" as const, at })),
  ...r.lesson.flatMap((i, at) => i.kind === "write" ? [{ rule: r.id, part: "lesson" as const, at }] : [])];

/** The first run: the rule's own ten, then three of rules met before – the ones whose turn came longest ago. */
export function lessonRefs(rule: GrammarRule, rules: readonly GrammarRule[], state: Pick<LearnerState, "cards">): RuleRef[] {
  const seen = (r: GrammarRule) => state.cards[mixId(r.id)]?.lastReviewed || state.cards[r.id]?.lastReviewed || "";
  const before = rules.filter(r => r.id !== rule.id && ruleMet(r, state)).sort((a, b) => seen(a).localeCompare(seen(b))).slice(0, RULE_MIX);
  return [...rule.lesson.map((_, at) => ({ rule: rule.id, part: "lesson" as const, at })),
    ...before.map(r => ({ rule: r.id, part: "mix" as const, at: (state.cards[mixId(r.id)]?.reviews ?? 0) % RULE_MIX }))];
}
/** Eight sentences of four rules: those due first, and beside each a rule of the same group when there is one. Empty until two rules are met. */
export function warmUpRefs(rules: readonly GrammarRule[], state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): RuleRef[] {
  const met = rules.filter(r => ruleMet(r, state));
  if (met.length < 2) return [];
  const card = (r: GrammarRule) => state.cards[mixId(r.id)], due = (r: GrammarRule) => card(r)?.due ?? "";
  const seed = `${today}:${met.reduce((n, r) => n + (card(r)?.reviews ?? 0), 0)}`;
  const queue = shuffled(met, seed).sort((a, b) => due(a).localeCompare(due(b)));
  const picked: GrammarRule[] = [];
  while (picked.length < Math.min(WARM_UP / 2, met.length)) {
    const last = picked.length % 2 === 1 ? picked[picked.length - 1] : undefined, free = queue.filter(r => !picked.includes(r));
    picked.push(free.find(r => last && r.group === last.group) ?? free[0]!);
  }
  const each = Math.ceil(WARM_UP / picked.length);
  const refs = picked.map(r => shuffled(mixable(r), `${seed}:${r.id}`).slice(0, each));
  return Array.from({ length: each }, (_, k) => shuffled(refs.map(x => x[k]!), `${seed}:${k}`)).flat().slice(0, WARM_UP);   // round by round: one rule never twice in a row by design
}
/** One written sentence of every rule of the level. */
export const probeRefs = (level: RuleLevel, rules: readonly GrammarRule[]): RuleRef[] =>
  rules.filter(r => r.level === level).map(r => ({ rule: r.id, part: "mix", at: 0 }));
export const probeId = (level: RuleLevel): string => `gs-probe-${level.toLowerCase().replace(".", "").replace("+", "plus")}`;
export const WARM_UP_ID = "gs-mix";

/* ---- one run ---- */

export type PathKind = "learn" | "check" | "later" | "mix" | "probe";
export type PathPhase = "guess" | "rule" | "item" | "repair" | "key" | "again" | "again_key" | "keys" | "own" | "done";
export type PathEvent =
  | { type: "GUESS"; option: number }
  | { type: "ANSWER"; answer: string }
  | { type: "REPAIR"; answer: string }
  | { type: "SKIP_REPAIR" }
  | { type: "AGAIN"; answer: string }
  | { type: "CONTINUE" }
  | { type: "OWN"; answer: string };
export interface PathAnswer { answer: string; correct: boolean; repair: { answer: string; correct: boolean } | "skipped" | null }
export interface PathSession {
  /** The set the run is saved under: a rule, `gs-mix` or a level's probe. */
  id: string; kind: PathKind; refs: RuleRef[]; phase: PathPhase;
  guess: number | null; answers: PathAnswer[];
  again: { at: number; answer: string; correct: boolean }[];
  own: string | null;
}
export type RuleBank = ReadonlyMap<string, GrammarRule>;
export const ruleBank = (rules: readonly GrammarRule[]): RuleBank => new Map(rules.map(r => [r.id, r]));
export function refItem(ref: RuleRef, bank: RuleBank): RuleItem {
  const item = bank.get(ref.rule)?.[ref.part]?.[ref.at];
  if (!item) throw new TypeError(`No sentence ${ref.rule} ${ref.part} ${ref.at}`);
  return item;
}
/** The checks and the probe keep every key back until the last sentence: the first key would teach the others. */
export const keysAtEnd = (kind: PathKind): boolean => kind === "check" || kind === "later" || kind === "probe";
const hasOwn = (kind: PathKind) => kind === "learn" || kind === "check" || kind === "later";

export function createPath(id: string, kind: PathKind, refs: readonly RuleRef[], bank: RuleBank): PathSession {
  if (refs.length === 0) throw new TypeError("A run needs sentences");
  refs.forEach(r => refItem(r, bank));
  return { id, kind, refs: refs.map(r => ({ ...r })), phase: kind === "learn" ? "guess" : "item", guess: null, answers: [], again: [], own: null };
}
/** The refs of a check: the five new sentences of the rule. */
export const checkRefs = (rule: GrammarRule, run: "check" | "later"): RuleRef[] => {
  const part: RulePart = run === "check" ? "check" : "check_later";
  return rule[part].map((_, at) => ({ rule: rule.id, part, at }));
};
const solved = (s: PathSession, at: number) => s.answers[at]!.correct || (s.answers[at]!.repair !== null && s.answers[at]!.repair !== "skipped" && (s.answers[at]!.repair as { correct: boolean }).correct) ||
  s.again.some(a => a.at === at && a.correct);
/** Sentences that never came out right and may still return: those asked fewest times first. */
export function pathLeft(s: PathSession): number[] {
  const tries = (at: number) => s.again.filter(a => a.at === at).length;
  return s.answers.flatMap((_, at) => !solved(s, at) && tries(at) < RULE_RETURNS ? [at] : []).sort((a, b) => tries(a) - tries(b) || a - b);
}
/** The sentence on screen. */
export const pathAt = (s: PathSession): number =>
  s.phase === "item" ? s.answers.length : s.phase === "again" ? pathLeft(s)[0]! : s.phase === "again_key" ? s.again[s.again.length - 1]!.at : s.answers.length - 1;

export function advancePath(s: PathSession, bank: RuleBank, e: PathEvent): PathSession {
  const text = (max: number) => {
    const t = String((e as { answer?: unknown }).answer ?? "").slice(0, max).trim();
    if (!t) throw new Error("Empty answer");
    return t;
  };
  const last = s.answers.length - 1, patch = (repair: PathAnswer["repair"]) => s.answers.map((a, i) => i === last ? { ...a, repair } : a);
  const after = (x: PathSession): PathPhase => pathLeft(x).length > 0 ? "again" : hasOwn(x.kind) ? "own" : "done";
  switch (`${s.phase}:${e.type}`) {
    case "guess:GUESS": {
      const n = (e as { option: number }).option;
      if (!Number.isInteger(n) || !bank.get(s.id)?.guess.options_uk[n]) throw new Error("Choose one");
      return { ...s, guess: n, phase: "rule" };
    }
    case "rule:CONTINUE": return { ...s, phase: "item" };
    case "item:ANSWER": {
      const answer = text(MAX_ANSWER), correct = ruleItemRight(refItem(s.refs[s.answers.length]!, bank), answer);
      const answers = [...s.answers, { answer, correct, repair: null }];
      return { ...s, answers, phase: keysAtEnd(s.kind) ? (answers.length < s.refs.length ? "item" : "keys") : correct ? "key" : "repair" };
    }
    case "repair:REPAIR": {
      const answer = text(MAX_ANSWER);
      return { ...s, phase: "key", answers: patch({ answer, correct: ruleItemRight(refItem(s.refs[last]!, bank), answer) }) };
    }
    case "repair:SKIP_REPAIR": return { ...s, phase: "key", answers: patch("skipped") };
    case "key:CONTINUE": return { ...s, phase: s.answers.length < s.refs.length ? "item" : after(s) };
    case "again:AGAIN": {
      const answer = text(MAX_ANSWER), at = pathLeft(s)[0]!;
      return { ...s, phase: "again_key", again: [...s.again, { at, answer, correct: ruleItemRight(refItem(s.refs[at]!, bank), answer) }] };
    }
    case "again_key:CONTINUE": return { ...s, phase: after(s) };
    case "keys:CONTINUE": return { ...s, phase: hasOwn(s.kind) ? "own" : "done" };
    case "own:OWN": return { ...s, phase: "done", own: text(MAX_TEXT) };
    default: throw new Error(`Event ${e.type} does not belong to phase ${s.phase}`);
  }
}

/** Right FIRST answers: of the rule itself, and of the rules met before that stood among them. */
export function pathResult(s: PathSession): { right: number; of: number; mixed: number; mixedOf: number } {
  const own = s.answers.filter((_, i) => s.refs[i]!.rule === s.id || !hasOwn(s.kind)), mixed = s.answers.filter((_, i) => s.refs[i]!.rule !== s.id && hasOwn(s.kind));
  return { right: own.filter(a => a.correct).length, of: own.length, mixed: mixed.filter(a => a.correct).length, mixedOf: mixed.length };
}
/** The rules of a run whose first answers were not all right, in the order they were met. */
export const pathMissed = (s: PathSession): string[] => [...new Set(s.answers.flatMap((a, i) => a.correct ? [] : [s.refs[i]!.rule]))];

/**
 * Saves a finished run. Only first answers count. A rule's own card counts its runs and says when the next check opens; the
 * `gx-…` cards of the rules that stood among others move on their usual schedule. After its lesson the rule joins the
 * mixed practice: the next day after any mistake or when it is new there, otherwise on the usual schedule.
 */
export function completePath(state: LearnerState, s: PathSession, now: Date = new Date()): LearnerState {
  if (s.phase !== "done") throw new TypeError("The run is not finished");
  const r = pathResult(s), tag = { learn: "run", check: "d7", later: "d30", mix: "mix", probe: "probe" }[s.kind];
  const next = completeMission(state, { taskId: s.id, grammarTag: `gs ${tag} w:${r.right}/${r.of}${r.mixedOf ? ` m:${r.mixed}/${r.mixedOf}` : ""}`,
    firstAnswer: s.answers.map(a => a.answer).join(" · "), firstCorrect: r.right === r.of, secondAnswer: "", repairCorrect: null,
    transferText: s.own ?? `${r.right}/${r.of}` }, now);
  const card = next.cards[s.id]!;
  if (s.kind === "learn") next.cards[s.id] = { ...card, due: plusLocalDays(now, RULE_CHECK_DAYS) };
  if (s.kind === "check") next.cards[s.id] = { ...card, due: plusLocalDays(now, r.right >= RULE_CHECK_STEADY ? RULE_LATER_DAYS : RULE_CHECK_DAYS) };
  const missed = pathMissed(s);
  for (const id of new Set(s.refs.map(x => x.rule))) if (id !== s.id || s.kind === "learn") {
    const gx = mixId(id);
    next.cards[gx] = updateCard(next.cards[gx], id === s.id ? r.right === r.of : !missed.includes(id), now);
  }
  return next;
}
/** What the runs of a rule said, as far as the recent history still holds them. */
export function ruleOutcomes(ruleId: string, attempts: LearnerState["attempts"]): Partial<Record<"run" | "d7" | "d30", { right: number; of: number }>> {
  const out: Partial<Record<"run" | "d7" | "d30", { right: number; of: number }>> = {};
  for (const a of attempts) {
    const m = a.taskId === ruleId ? /^gs (run|d7|d30) w:(\d+)\/(\d+)/.exec(a.grammarTag) : null;
    if (m) out[m[1] as "run" | "d7" | "d30"] = { right: Number(m[2]), of: Number(m[3]) };
  }
  return out;
}

/* ---- an unfinished run, replayed on restore ---- */

export interface PathDraft { id: string; kind: PathKind; reviews: number; refs: RuleRef[]; events: PathEvent[]; value: string; savedAt: string }
const EVENTS = ["GUESS", "ANSWER", "REPAIR", "SKIP_REPAIR", "AGAIN", "CONTINUE", "OWN"];
const MAX_EVENTS = 100;
export function replayPath(id: string, kind: PathKind, refs: readonly RuleRef[], events: unknown, bank: RuleBank): PathSession | null {
  if (!Array.isArray(events) || events.length > MAX_EVENTS) return null;
  try {
    let s = createPath(id, kind, refs, bank);
    for (const e of events) {
      if (!e || typeof e !== "object" || !EVENTS.includes(String((e as PathEvent).type))) return null;
      s = advancePath(s, bank, e as PathEvent);
    }
    return s;
  } catch { return null; }
}
export function pathDraft(s: PathSession, reviews: number, events: readonly PathEvent[], value: string, now: Date = new Date()): PathDraft | null {
  if (s.phase === "done" || events.length === 0) return null;
  return { id: s.id, kind: s.kind, reviews, refs: s.refs.map(r => ({ ...r })), events: events.map(e => ({ ...e })), value: value.slice(0, MAX_TEXT), savedAt: now.toISOString() };
}
/** The draft continues only the run it was started in: another kind, or a run already saved, is refused. */
export function restorePathDraft(raw: unknown, id: string, kind: PathKind, reviews: number, bank: RuleBank): { draft: PathDraft; session: PathSession } | null {
  const d = raw as PathDraft | null;
  if (!d || typeof d !== "object" || d.id !== id || d.kind !== kind || d.reviews !== reviews || typeof d.value !== "string" || d.value.length > MAX_TEXT ||
    !Array.isArray(d.refs) || d.refs.length > 20 || typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt)) || !d.events?.length) return null;
  const session = replayPath(id, kind, d.refs, d.events, bank);
  return session && session.phase !== "done" ? { draft: d, session } : null;
}
