/**
 * What kind of text or task a unit is — genre, purpose, difficulty (E03-G02) — and which kind was harder so far.
 *
 *  - The labels are an editor's reading of our own texts (learning/plans/task-labels-v1.json), not an official YKI list; the
 *    level is what the author aimed at and is not calibrated on learners.
 *  - Only first answers with a key count, and only in reading and listening. A second try, an answer after a gloss, a
 *    recording that was known already, writing and speaking are never counted here.
 *  - One kind is called harder only with enough answers and a gap that chance alone rarely makes. The texts differ in
 *    difficulty too, so the finding says where to practise next; it is no level and no forecast.
 */
import { realOutcomes, type RealMode } from "./realFinnish.ts";
import { type BriefMode, briefOutcomes } from "./briefs.ts";
import { fastOutcomes } from "./fastSpeech.ts";
import type { ExamItem } from "./exam.ts";
import type { AttemptDetail } from "./examAudio.ts";
import { knownTaskIds, localDate, type LearnerState, type LocalDate, type Skill } from "./learner.ts";
import { twiceOutcomes } from "./listenTwice.ts";
import { matterOutcomes } from "./matters.ts";
import { packParts, type PackMode, type PackSet } from "./severalTexts.ts";
import { stanceOutcomes } from "./stance.ts";
import { thoughtOutcomes } from "./thoughtLine.ts";
import { viewOutcomes } from "./twoViews.ts";
import { sceneOutcomes } from "./videoScenes.ts";

export const GENRES = ["message", "letter", "notice", "guide", "news", "ad", "opinion", "story", "conversation", "talk", "description"] as const;
export type Genre = typeof GENRES[number];
export const PURPOSES = ["inform", "instruct", "ask", "invite", "persuade", "argue", "tell", "social"] as const;
export type Purpose = typeof PURPOSES[number];
/** Difficulty in four steps; a range («A2.2–B1») belongs to its upper end. */
export const LEVEL_BANDS = ["A", "B1", "B1+", "B2"] as const;
export type LevelBand = typeof LEVEL_BANDS[number];
export interface TaskLabel { skill: Skill; genre: Genre; purpose: Purpose; level: string }

const SKILLS: readonly string[] = ["reading", "listening", "writing", "speaking"];
const LEVEL = /^(?:A1\.3|A2\.[12]|B1(?:\.[12]|\+)?|B2(?:\.1)?)(?:–(?:B1\+?|B2))?$/;
/** Reads «reading notice inform B1»; null when a word is unknown. */
export function readLabel(raw: unknown): TaskLabel | null {
  const [skill, genre, purpose, level, ...rest] = typeof raw === "string" ? raw.split(" ") : [];
  return !rest.length && SKILLS.includes(skill!) && GENRES.includes(genre as Genre) && PURPOSES.includes(purpose as Purpose) && LEVEL.test(level ?? "")
    ? { skill: skill as Skill, genre: genre as Genre, purpose: purpose as Purpose, level: level! } : null;
}
export function levelBand(level: string): LevelBand {
  const top = level.split("–").pop()!;
  return top.startsWith("A") ? "A" : top.startsWith("B2") ? "B2" : top === "B1+" ? "B1+" : "B1";
}

/* ---------- first answers of one text ---------- */
type Part = { right: number; of: number };
/** Where the first answers of a text are kept: by its questions, or in the compact record of a finished run. */
export type TextRecord =
  | { from: "questions"; ids: readonly string[] }
  | { from: "views" | "thought" | "twice" | "fast" | "stance" | "scene"; set: string }
  | { from: "briefs"; set: string; mode: BriefMode; at: number }
  | { from: "real"; set: string; mode: RealMode; at: number }
  | { from: "packs"; set: PackSet; mode: PackMode; at: number }
  | { from: "matterOffers" | "matterVoice"; set: string };
export interface LabelledText { id: string; label: TaskLabel; record: TextRecord }

type History = Pick<LearnerState, "attempts" | "diagnostics" | "archivedDiagnosticIds" | "archivedFirstDiagnostics">;
/** The first answer to each keyed question; one given with help, or whose outcome is no longer known, is left out. */
export function keyedFirstAnswers(state: Omit<History, "attempts">): Map<string, boolean> {
  const out = new Map<string, boolean>(), met = new Set(state.archivedDiagnosticIds ?? []);
  for (const e of state.archivedFirstDiagnostics ?? []) if (met.has(e.taskId) && e.outcome !== "ungraded" && !out.has(e.taskId)) out.set(e.taskId, e.outcome === "correct");
  for (const d of state.diagnostics ?? []) {
    if (met.has(d.taskId)) continue;
    met.add(d.taskId);
    if (d.status === "scored") out.set(d.taskId, d.correct === true);
  }
  return out;
}
const DAYS = ["", "d7-", "d14-", "d30-"];                                            // the same question in a check after 7, 14 or 30 days
/** The runs of a text that still have a record: one for most of them, two when the set came back with a new text. */
function runsOf(r: TextRecord, state: Pick<History, "attempts">, answers: ReadonlyMap<string, boolean>): Part[] {
  const both = <T>(x: { run: T | null; check: T | null }, part: (v: T) => Part | null | undefined): Part[] => [x.run, x.check].flatMap(v => (v && part(v)) || []);
  const { attempts } = state;
  switch (r.from) {
    case "questions": {
      const got = r.ids.flatMap(id => { const key = DAYS.map(d => d + id).find(k => answers.has(k)); return key ? [answers.get(key)!] : []; });
      return got.length ? [{ right: got.filter(Boolean).length, of: got.length }] : [];
    }
    case "views": return both(viewOutcomes(r.set, attempts), v => ({ right: v.who.first + v.tone.right, of: v.who.of + v.tone.of }));
    case "thought": return both(thoughtOutcomes(r.set, attempts), v => ({ right: v.first, of: v.of }));
    case "twice": return both(twiceOutcomes(r.set, attempts), v => v.met ? null : { right: v.claims.first, of: v.claims.of });
    case "fast": return both(fastOutcomes(r.set, attempts), v => ({ right: v.questions.first, of: v.questions.of }));
    case "stance": return both(stanceOutcomes(r.set, attempts), v => ({ right: v.questions.first, of: v.questions.of }));
    case "scene": { const q = sceneOutcomes(r.set, attempts).run?.questions; return q ? [q] : []; }
    case "briefs": {
      const x = briefOutcomes(r.set, attempts), part = (r.mode === "check" ? x.check : x.run)?.parts?.[r.at];
      return part ? [part] : [];
    }
    case "real": {
      const x = realOutcomes(r.set, attempts), part = (r.mode === "check" ? x.check : x.run)?.pieces[r.at];
      return part ? [part] : [];
    }
    case "packs": {
      const part = packParts(attempts, r.set, r.mode)?.[r.at];
      return part?.of ? [part] : [];
    }
    case "matterOffers": case "matterVoice": {
      const x = matterOutcomes(r.set, attempts).run, part = r.from === "matterOffers" ? x?.read : x?.voice;
      return part && part.of ? [part] : [];
    }
  }
}

/* ---------- which kind was harder ---------- */
export interface KindCount<K extends string = string> { kind: K; right: number; of: number; texts: number }
export interface KindReport {
  texts: number; of: number;
  genre: KindCount<Genre>[]; purpose: KindCount<Purpose>[]; level: KindCount<LevelBand>[];
  /** The one kind that went clearly worse than the rest; null: no clear gap, or too few answers to say. */
  harder: Genre | null;
  /** Some kind and the rest of the texts both have enough answers to be compared. */
  enough: boolean;
}
/** Enough to compare: this many texts and answers, in the kind itself and in all the others together. */
export const KIND_TEXTS = 3, KIND_ANSWERS = 12;
/** The gap a kind has to show: in the share of right answers, and against what chance alone makes (two shares; several kinds are looked at at once, so the bar is high). */
const GAP = 0.15, CHANCE = 1.96;

/** Hardest first; kinds with little behind them after the others, so that one unlucky text does not head the list. */
function tally<K extends string>(rows: readonly { kind: K; runs: Part[] }[], order: readonly K[]): KindCount<K>[] {
  return order.flatMap(kind => {
    const runs = rows.filter(r => r.kind === kind).flatMap(r => r.runs);
    return runs.length ? [{ kind, right: runs.reduce((n, p) => n + p.right, 0), of: runs.reduce((n, p) => n + p.of, 0), texts: runs.length }] : [];
  });
}
const enoughFor = (k: Pick<KindCount, "texts" | "of">) => k.texts >= KIND_TEXTS && k.of >= KIND_ANSWERS;
const rest = (all: readonly KindCount[], k: KindCount): Pick<KindCount, "right" | "of" | "texts"> =>
  all.filter(x => x !== k).reduce((n, x) => ({ right: n.right + x.right, of: n.of + x.of, texts: n.texts + x.texts }), { right: 0, of: 0, texts: 0 });
const share = (k: Pick<KindCount, "right" | "of">) => k.right / k.of;

/** The first known run of each text, for the texts that have one. */
export const firstScores = (texts: readonly LabelledText[], state: Pick<History, "attempts">, answers: ReadonlyMap<string, boolean>): { right: number; of: number }[] =>
  texts.flatMap(t => runsOf(t.record, state, answers).slice(0, 1));
/**
 * The first known run of every text with its day: of its last first answer, or of the set it belongs to; "" when the day
 * left the recent history with the answer (progressLevel.ts keeps both from then on).
 */
export function firstRuns(texts: readonly LabelledText[], state: History): Map<string, Part & { day: LocalDate | "" }> {
  const answers = keyedFirstAnswers(state), when = new Map<string, string>(), sets = new Map<string, string>();
  for (const d of state.diagnostics ?? []) if (!when.has(d.taskId)) when.set(d.taskId, d.completedAt);
  for (const a of state.attempts) if (!sets.has(a.taskId)) sets.set(a.taskId, a.completedAt);
  const dayOf = (r: TextRecord): LocalDate | "" => {
    const at = r.from === "questions" ? r.ids.flatMap(id => DAYS.flatMap(d => answers.has(d + id) ? when.get(d + id) ?? [] : [])).sort().at(-1)
      : sets.get(typeof r.set === "string" ? r.set : r.set.id);
    return at ? localDate(new Date(at)) : "";
  };
  return new Map(texts.flatMap(t => { const run = runsOf(t.record, state, answers)[0]; return run ? [[t.id, { ...run, day: dayOf(t.record) }] as const] : []; }));
}
/** Texts with a first answer already behind them: nothing new to answer there. */
export function answeredTexts(texts: readonly LabelledText[], state: History): Set<string> {
  const answers = keyedFirstAnswers(state);
  return new Set(texts.filter(t => runsOf(t.record, state, answers).length > 0).map(t => t.id));
}
export function kindReport(texts: readonly LabelledText[], state: History, skill: "reading" | "listening"): KindReport {
  const answers = keyedFirstAnswers(state);
  const rows = texts.filter(t => t.label.skill === skill).map(t => ({ label: t.label, runs: runsOf(t.record, state, answers) })).filter(r => r.runs.length > 0);
  const genre = tally(rows.map(r => ({ kind: r.label.genre, runs: r.runs })), GENRES);
  const comparable = genre.filter(k => enoughFor(k) && enoughFor(rest(genre, k)));
  const clear = comparable.filter(k => {
    const r = rest(genre, k), gap = share(r) - share(k), all = (k.right + r.right) / (k.of + r.of);
    return gap >= GAP && gap / Math.sqrt(all * (1 - all) * (1 / k.of + 1 / r.of)) >= CHANCE;
  }).sort((a, b) => share(a) - share(b));
  const byShare = (a: KindCount, b: KindCount) => Number(enoughFor(b)) - Number(enoughFor(a)) || share(a) - share(b);
  return {
    texts: rows.reduce((n, r) => n + r.runs.length, 0), of: rows.reduce((n, r) => n + r.runs.reduce((m, p) => m + p.of, 0), 0),
    genre: [...genre].sort(byShare),
    purpose: tally(rows.map(r => ({ kind: r.label.purpose, runs: r.runs })), PURPOSES).sort(byShare),
    level: tally(rows.map(r => ({ kind: levelBand(r.label.level), runs: r.runs })), LEVEL_BANDS),
    harder: clear[0]?.kind ?? null, enough: comparable.length > 0,
  };
}

/* ---------- what was tried without a grade, and one finished simulation ---------- */
/** Writing and speaking have no key: only how many tasks of each genre the learner has finished, every genre of the bank listed. */
export function genresTried(units: readonly { id: string; label: TaskLabel }[], state: LearnerState, skill: "writing" | "speaking"): { kind: Genre; done: number }[] {
  const known = [...knownTaskIds(state)], mine = units.filter(u => u.label.skill === skill);
  const done = (id: string) => (state.cards[id]?.reviews ?? 0) > 0 || known.some(k => k === id || k.startsWith(`${id}-`));
  return GENRES.filter(g => mine.some(u => u.label.genre === g)).map(kind => ({ kind, done: mine.filter(u => u.label.genre === kind && done(u.id)).length }));
}
/**
 * The keyed answers of one finished simulation by genre, hardest first. An empty place and a recording that never sounded
 * say nothing about the kind of text. A single attempt has a few texts of a kind at most, so nothing is called harder here.
 */
export function examKinds(items: readonly Pick<ExamItem, "id" | "skill" | "sourceId" | "options">[], details: readonly Pick<AttemptDetail, "id" | "status">[], labelOf: (sourceId: string) => TaskLabel | null, skill: "reading" | "listening"): KindCount<Genre>[] {
  const status = new Map(details.map(d => [d.id, d.status])), texts = new Map<string, { kind: Genre; runs: Part[] }>();
  for (const i of items) {
    const label = i.skill === skill && i.options ? labelOf(i.sourceId) : null, st = status.get(i.id);
    if (!label || (st !== "correct" && st !== "incorrect")) continue;
    const t = texts.get(i.sourceId) ?? { kind: label.genre, runs: [{ right: 0, of: 0 }] };
    t.runs[0]!.of++; if (st === "correct") t.runs[0]!.right++;
    texts.set(i.sourceId, t);
  }
  return tally([...texts.values()], GENRES).sort((a, b) => share(a) - share(b));
}
