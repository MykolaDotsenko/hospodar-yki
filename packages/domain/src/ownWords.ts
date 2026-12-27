/**
 * «Мій словник» — the learner's own word collection (methods spaced-retrieval, multimedia-dual-code, chunk-learning,
 * keyword-mnemonic-retrieval, mobile-contextual-micropractice; research #27 COG-01 retrieval practice, COG-08 spacing;
 * registry «isolated-word-lists-only»: a word lives with its sentence, a picture and an own sentence, never as a bare
 * list).
 *
 * Adding   anywhere in LEARN: select a Finnish word → it is saved with its sentence. The meaning is NOT shown there — a
 *          word caught in the middle of a task must not turn into a hint before the own first answer; the learner fills
 *          it in later, in the dictionary. By hand, or from the app's proofread words, with meaning, sentence and photo.
 * Learning one word at a time, own recall first:
 *            meaning  the word in its sentence → what does it mean? The learner compares and says «пам'ятаю» / «ще ні»
 *            write    the Ukrainian meaning, the picture and the sentence with a gap → the learner writes the Finnish
 *                     form, checked letter by letter against the word they saved
 *          A word that was not recalled comes back in the same session until it is recalled once (successive relearning);
 *          only the FIRST answer of the day moves the 1/3/7/14/30 schedule. A hint is there whenever the learner wants one
 *          (wordHints.ts): a word recalled with it counts as recalled, comes once more in the session and returns sooner. Matching pairs is a warm-up: recognition,
 *          so it never moves the schedule.
 * No points, no streak, no level: the schedule says when a word comes back, nothing else.
 *
 * Pure and framework independent: storage and pictures live in apps/web.
 */
import { INTERVAL_DAYS, localDate, plusLocalDays, updateCard, type Card, type LocalDate } from "./learner.ts";
import { directionAt } from "./bothWays.ts";
import { glossBaseParts } from "./words.ts";
import type { PracticeCard } from "./practice.ts";

export const OWN_WORD_LIMIT = 3000;
export const OWN_WORD_MAX = { fi: 80, uk: 120, sentence: 240, cue: 160, from: 80 } as const;
/** How many words one session takes. A small set recalled to the end beats a long list half done. */
export const WORD_SESSION_SIZE = 8;
/** A word not recalled comes back after at least this many other cards (or at the end of a short session). */
const RETRY_GAP = 3;
/** …and at most this many times: after that it simply comes back tomorrow. */
export const WORD_RETRIES_MAX = 3;

export interface OwnWord {
  id: string;
  /** The word or set phrase as the learner keeps it, best in its dictionary form. */
  fi: string;
  /** Its meaning in Ukrainian; empty = caught in a text, the learner has not filled it in yet. */
  uk: string;
  /** A Finnish sentence with the word, and the exact form it has there ("" = the word does not stand in the sentence). */
  sentence_fi: string; mark: string;
  sentence_uk: string;
  /** The learner's own association or note. */
  cue: string;
  /** A photo of the app's library (its id). A learner's own picture stays in the web storage row, not here. */
  photoId: string | null;
  /** Where it came from, in the learner's words («Читання», «Додано вручну»); `ref` = the app's own entry it was copied from. */
  from: string; ref: string | null;
  /** The learner's own new sentence with the word (ungraded). */
  own_fi: string;
  addedAt: string;
  card: Card;
}
/** What the learner typed or picked; everything but the word is optional. */
export type OwnWordInput = Partial<Omit<OwnWord, "id" | "addedAt" | "card">> & { fi: string };

const line = (v: unknown, max: number) => String(v ?? "").normalize("NFC").replace(/[\p{Cc}\s]+/gu, " ").trim().slice(0, max).trim();
/** Two spellings of the same entry: case and spaces do not matter, dots do (näin ≠ nain). */
export const wordKey = (fi: string): string => line(fi, OWN_WORD_MAX.fi).toLocaleLowerCase("fi-FI").replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, "");

export class OwnWordError extends Error {
  constructor(public readonly code: "EMPTY" | "NOT_FINNISH" | "NOT_UKRAINIAN" | "DUPLICATE" | "FULL") { super(code); this.name = "OwnWordError"; }
}

/** The fields of an entry as they are stored: one line each, cut to size, the mark only when it stands in the sentence. */
function fieldsOf(input: OwnWordInput): Omit<OwnWord, "id" | "addedAt" | "card"> {
  const fi = line(input.fi, OWN_WORD_MAX.fi).replace(/^[«»"“”„(]+|[«»"“”„).,;:!?…]+$/gu, "").trim();
  if (!/\p{L}/u.test(fi)) throw new OwnWordError("EMPTY");
  if (/\p{Script=Cyrillic}/u.test(fi)) throw new OwnWordError("NOT_FINNISH");
  const uk = line(input.uk, OWN_WORD_MAX.uk);
  if (uk && !/\p{L}/u.test(uk)) throw new OwnWordError("NOT_UKRAINIAN");
  const sentence_fi = line(input.sentence_fi, OWN_WORD_MAX.sentence);
  const wanted = line(input.mark, OWN_WORD_MAX.fi);
  const mark = wanted && markAt(sentence_fi, wanted) ? wanted : guessMark(fi, sentence_fi) ?? "";
  return {
    fi, uk, sentence_fi, mark, sentence_uk: sentence_fi ? line(input.sentence_uk, OWN_WORD_MAX.sentence) : "",
    cue: line(input.cue, OWN_WORD_MAX.cue), photoId: input.photoId || null,
    from: line(input.from, OWN_WORD_MAX.from), ref: input.ref || null, own_fi: line(input.own_fi, OWN_WORD_MAX.sentence),
  };
}

/** A new entry, due today: the learner has just chosen it. Refuses a word that is already in the dictionary. */
export function newOwnWord(input: OwnWordInput, words: readonly Pick<OwnWord, "fi">[], id: string, now: Date = new Date()): OwnWord {
  const fields = fieldsOf(input);
  if (words.length >= OWN_WORD_LIMIT) throw new OwnWordError("FULL");
  if (words.some(w => wordKey(w.fi) === wordKey(fields.fi))) throw new OwnWordError("DUPLICATE");
  return { id, ...fields, addedAt: now.toISOString(),
    card: { stage: 0, due: localDate(now), reviews: 0, failures: 0, lastCorrect: false, lastReviewed: "" } };
}
/** The learner's correction. The schedule stays: changing a sentence is not a review. */
export function editOwnWord(word: OwnWord, input: OwnWordInput, words: readonly Pick<OwnWord, "id" | "fi">[]): OwnWord {
  const fields = fieldsOf(input);
  if (words.some(w => w.id !== word.id && wordKey(w.fi) === wordKey(fields.fi))) throw new OwnWordError("DUPLICATE");
  return { ...word, ...fields };
}

/** A calendar day as it is stored: YYYY-MM-DD, and a day that exists. */
export const isStoredDate = (v: unknown): v is LocalDate => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  !Number.isNaN(Date.parse(`${v}T00:00:00.000Z`)) && new Date(`${v}T00:00:00.000Z`).toISOString().slice(0, 10) === v;
const isCount = (v: unknown) => Number.isSafeInteger(v) && (v as number) >= 0;
const WORD_KEYS = ["id", "fi", "uk", "sentence_fi", "mark", "sentence_uk", "cue", "photoId", "from", "ref", "own_fi", "addedAt", "card"];
const CARD_KEYS = ["stage", "due", "reviews", "failures", "lastCorrect", "lastReviewed"];
const sameKeys = (o: object, keys: string[]) => Object.keys(o).length === keys.length && keys.every(k => Object.hasOwn(o, k));

/** A stored or restored entry is exactly what this module writes: any extra, missing or oversized field refuses it. */
export function validOwnWord(x: unknown): x is OwnWord {
  if (!x || typeof x !== "object" || Array.isArray(x) || !sameKeys(x, WORD_KEYS)) return false;
  const w = x as OwnWord;
  if (typeof w.id !== "string" || !/^o-[a-z\d-]{1,80}$/i.test(w.id)) return false;
  if ((["fi", "uk", "sentence_fi", "mark", "sentence_uk", "cue", "from", "own_fi"] as const).some(k => typeof w[k] !== "string")) return false;
  if ((["photoId", "ref"] as const).some(k => w[k] !== null && (typeof w[k] !== "string" || !/^[\w:./-]{1,160}$/.test(w[k] as string)))) return false;
  if (typeof w.addedAt !== "string" || Number.isNaN(Date.parse(w.addedAt)) || new Date(w.addedAt).toISOString() !== w.addedAt) return false;
  const c = w.card;
  if (!c || typeof c !== "object" || !sameKeys(c, CARD_KEYS) || !isCount(c.stage) || c.stage > INTERVAL_DAYS.length || !isStoredDate(c.due) ||
      !isCount(c.reviews) || !isCount(c.failures) || typeof c.lastCorrect !== "boolean" || !(c.lastReviewed === "" || isStoredDate(c.lastReviewed))) return false;
  try { const f = fieldsOf(w); return (Object.keys(f) as (keyof typeof f)[]).every(k => f[k] === w[k]); } catch { return false; }
}
/** A whole collection: every entry valid, no id and no word twice. */
export function validOwnWords(xs: unknown): xs is OwnWord[] {
  if (!Array.isArray(xs) || xs.length > OWN_WORD_LIMIT || !xs.every(validOwnWord)) return false;
  return new Set(xs.map(w => w.id)).size === xs.length && new Set(xs.map(w => wordKey(w.fi))).size === xs.length;
}

/**
 * A pasted list, one entry per line: «lasku - рахунок», «lasku; рахунок», a tab (a copied table, a Quizlet export), or the
 * word alone. The Ukrainian may stand first: Cyrillic is always the meaning. A line without a Finnish word is returned
 * in `skipped`, never guessed.
 */
export function parseWordList(text: string): { entries: OwnWordInput[]; skipped: string[] } {
  const entries: OwnWordInput[] = [], skipped: string[] = [], seen = new Set<string>();
  for (const raw of text.split(/\r?\n/)) {
    const row = raw.replace(/^\s*(?:\d+[.)]|[-–—•*])\s+/, "").trim();
    if (!row) continue;
    const parts = row.split(/\t+|\s*[;=|]\s*|\s+[-–—:]\s+|:\s+/).map(p => p.trim()).filter(Boolean);
    const isUk = (p: string) => /\p{Script=Cyrillic}/u.test(p);
    const fi = parts.find(p => !isUk(p)) ?? "", uk = parts.filter(isUk).join("; ");
    if (!/\p{L}/u.test(fi) || fi.length > OWN_WORD_MAX.fi) { skipped.push(row); continue; }
    const key = wordKey(fi);
    if (!seen.has(key)) { seen.add(key); entries.push({ fi, uk }); }
  }
  return { entries, skipped };
}

/* ---- the word in its sentence ---- */

const isLetter = (ch: string | undefined) => ch !== undefined && /[\p{L}\d]/u.test(ch);
/** Where `mark` stands in the sentence as a whole word (or whole words); null when it does not. */
export function markAt(sentence: string, mark: string): { start: number; end: number } | null {
  if (!mark) return null;
  const s = sentence.toLocaleLowerCase("fi-FI"), m = mark.toLocaleLowerCase("fi-FI");
  for (let i = s.indexOf(m); i >= 0; i = s.indexOf(m, i + 1)) {
    if (!isLetter(s[i - 1]) && !isLetter(s[i + m.length])) return { start: i, end: i + m.length };
  }
  return null;
}
/** The words of a sentence, for the learner to point at the one that is meant. */
export const sentenceWords = (sentence: string): string[] => [...new Set(sentence.match(/[\p{L}\d]+(?:[-'’][\p{L}\d]+)*/gu) ?? [])];

const shared = (a: string, b: string) => { let n = 0; while (n < a.length && n < b.length && a[n] === b[n]) n++; return n; };
/** Placeholders of a dictionary entry («etsiä jotakin», «olla kiinnostunut (jostakin)») are not words of the sentence. */
const PLACEHOLDER = /^(jo(ku|kin|ta|takin|stakin|honkin|ssakin|llekin|llakin|ltakin|nkin|nakin|ksikin|takuta|nkun|stakusta|honkuhun|llekulle|llakulla|ltakulta)|jnk|jtk|jstk|jhk|jssk|jllek|jllak|jltak|jksk)$/;
/** «palauttaa tuote» is not «palauttaa tämän»: a pointing word is never the form of a noun. */
const POINTING = /^(tä(mä|män|tä|ssä|stä|hän|llä|ltä|lle|ksi)|tuo[nt]?a?|tuo(ssa|sta|hon|lla|lta|lle)|se|sen|si(tä|inä|itä|ihen|llä|ltä|lle|ksi)|ne|nämä|näitä|niitä)$/;
/**
 * The form the entry has in the sentence: the same words, or their inflected forms standing side by side
 * («varata aika» → «varata ajan»). It is only a proposal the learner sees and can change, so a doubtful one is left out.
 */
export function guessMark(fi: string, sentence: string): string | null {
  const exact = markAt(sentence, fi);
  if (exact) return sentence.slice(exact.start, exact.end);
  const want = (fi.replace(/\([^)]*\)/g, " ").toLocaleLowerCase("fi-FI").match(/[\p{L}\d-]+/gu) ?? []).filter(t => !PLACEHOLDER.test(t));
  const have = [...sentence.matchAll(/[\p{L}\d]+(?:[-'’][\p{L}\d]+)*/gu)].map(m => ({ text: m[0].toLocaleLowerCase("fi-FI"), start: m.index, end: m.index + m[0].length }));
  if (!want.length || want.length > have.length) return null;
  let best: { score: number; start: number; end: number } | null = null, tie = false;
  for (let i = 0; i + want.length <= have.length; i++) {
    let strong = 0, score = 0, ok = true;
    for (let k = 0; k < want.length; k++) {
      const a = want[k]!, b = have[i + k]!.text, n = shared(a, b);
      if (a === b || n >= Math.max(3, Math.ceil(a.length * 0.55))) strong++;
      // a weak match is a changed stem (tehdä → tein, aika → ajan); after the first word it must also look like one
      else if (n < 1 || (k > 0 && (Math.abs(a.length - b.length) > 2 || POINTING.test(b)))) { ok = false; break; }
      score += a === b ? a.length + 1 : n;
    }
    if (!ok || strong < Math.max(1, Math.ceil(want.length / 2))) continue;
    if (!best || score > best.score) { best = { score, start: have[i]!.start, end: have[i + want.length - 1]!.end }; tie = false; }
    else if (score === best.score) tie = true;
  }
  return best && !tie ? sentence.slice(best.start, best.end) : null;
}
/**
 * The sentence of `text` around a selection, one line, cut around the word when it is very long. The caller gives the
 * text of the smallest Finnish block the learner selected in.
 */
export function sentenceAround(text: string, start: number, end: number): string {
  const before = text.slice(0, start), after = text.slice(end);
  const from = Math.max(0, ...[...before.matchAll(/[.!?…]["»”)]?\s+|\n+/gu)].map(m => m.index + m[0].length));
  const stop = /[.!?…]+["»”)]?(?=\s|$)|\n/u.exec(after);
  const to = stop ? end + stop.index + (stop[0] === "\n" ? 0 : stop[0].length) : text.length;
  const whole = line(text.slice(from, to), 10_000);
  if (whole.length <= OWN_WORD_MAX.sentence) return whole;
  const word = line(text.slice(start, end), OWN_WORD_MAX.fi), at = Math.max(0, whole.indexOf(word)), room = Math.floor((OWN_WORD_MAX.sentence - word.length) / 2) - 2;
  const a = Math.max(0, at - room), b = Math.min(whole.length, at + word.length + room);
  return `${a > 0 ? "…" : ""}${whole.slice(a, b).replace(/^\S*\s/, a > 0 ? "" : "$&").replace(b < whole.length ? /\s\S*$/ : /$^/, "").trim()}${b < whole.length ? "…" : ""}`;
}
/** A selection worth offering to the dictionary: one to five Finnish words, no Cyrillic, not a number or a single letter. */
export function selectableWord(text: string): string | null {
  const t = line(text, 200).replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, "");
  if (t.length < 2 || t.length > 60 || !/\p{L}{2}/u.test(t) || /\p{Script=Cyrillic}/u.test(t) || /[.!?…;:]\s/.test(t)) return null;
  return t.split(" ").length <= 5 ? t : null;
}

/* ---- what there is to learn ---- */

/** One word as the study screens see it: an own entry, or a word marked in a text or beside a photo (words.ts). */
export interface StudyWord {
  key: string; kind: "own" | "marked";
  fi: string; uk: string; sentence_fi: string; mark: string; sentence_uk: string; cue: string; own_fi: string;
  photoId: string | null; from: string; card: Card;
}
export const studyWordOf = (w: OwnWord): StudyWord => ({ key: w.id, kind: "own", fi: w.fi, uk: w.uk, sentence_fi: w.sentence_fi, mark: w.mark,
  sentence_uk: w.sentence_uk, cue: w.cue, own_fi: w.own_fi, photoId: w.photoId, from: w.from, card: w.card });
/** A marked word: its gloss, its sentence and its place in the same 1/3/7/14/30 schedule. Null for any other card. */
export function studyWordOfCard(card: PracticeCard, schedule: Card | undefined, photoId: string | null = null): StudyWord | null {
  const at = card.prompt.find(l => l.mark);
  if (card.kind !== "word" || !at?.mark || !schedule || !card.reveal[0]) return null;
  // the dictionary form goes with its own meaning (lasku — рахунок), not with the one of the form in the text
  const i = card.reveal.findIndex(l => l.label_uk === "Словникова форма"), base = card.reveal[i]?.text, baseMeaning = card.reveal[i + 1]?.text;
  return { key: card.id, kind: "marked", fi: base ?? at.mark, uk: (base && baseMeaning) || card.reveal[0].text, sentence_fi: at.text, mark: at.mark, sentence_uk: "", cue: schedule.ownCue ?? "",
    own_fi: "", photoId, from: card.group, card: schedule };
}
/**
 * The dictionary form and meaning of a gloss, when it is a single word; else the form in the text and the gloss — without the
 * capital letter of a sentence's first word («Valitettavasti»). A name has its dictionary form written out, so it keeps its own.
 */
export function glossEntry(term_fi: string, gloss_uk: string, base_uk?: string): { fi: string; uk: string } {
  const parts = glossBaseParts(base_uk);
  if (parts?.length === 1) return parts[0]!;
  return { fi: /^\p{Lu}\p{Ll}/u.test(term_fi) ? term_fi[0]!.toLocaleLowerCase("fi") + term_fi.slice(1) : term_fi, uk: gloss_uk };
}

/** Learnable = the meaning is filled in. */
export const wordReady = (w: Pick<StudyWord, "uk">): boolean => w.uk.trim().length > 0;
export const wordsDue = <T extends Pick<StudyWord, "uk" | "card">>(words: readonly T[], today: LocalDate = localDate()): T[] =>
  words.filter(w => wordReady(w) && w.card.due <= today).sort((a, b) => a.card.due.localeCompare(b.card.due) || a.card.stage - b.card.stage);

/**
 * `name`: the photo of the thing is the whole question — the word itself is asked for, without a translation in between.
 * `hear`: the sentence is only heard — its meaning is remembered before any text; `dictate`: the word is written as it
 * sounds in the sentence, whose other words can be read.
 */
export type WordTask = "meaning" | "write" | "name" | "hear" | "dictate";
export type WordMode = "learn" | "cards" | "write" | "photo" | "hear";
/** Tasks whose answer stays in the learner's head: the learner compares it and says how it went. */
export const selfJudged = (task: WordTask): boolean => task === "meaning" || task === "hear";
/** «Вчити» and «На слух»: the word is understood, on its next return produced, then understood again (bothWays.ts). */
export const taskOf = (w: Pick<StudyWord, "card">, mode: WordMode): WordTask =>
  mode === "cards" ? "meaning" : mode === "write" ? "write" : mode === "photo" ? "name"
    : mode === "hear" ? (directionAt(w.card.stage) === "say" ? "dictate" : "hear") : directionAt(w.card.stage) === "say" ? "write" : "meaning";

/** By ear, a word that already came back once is asked in a sentence it was not learned in, read by another voice, when there is one. */
export const NEW_VOICE_FROM_STAGE = 2;
export const inNewVoice = (w: Pick<StudyWord, "card">): boolean => w.card.stage >= NEW_VOICE_FROM_STAGE;

/** What the learner writes: the form that stands in the sentence, or the entry itself. */
export const writeTarget = (w: Pick<StudyWord, "fi" | "mark" | "sentence_fi">): string => {
  const m = markAt(w.sentence_fi, w.mark);
  return m ? w.sentence_fi.slice(m.start, m.end) : w.fi;
};
/** The answer of a written step: a thing on a photo is named by its dictionary form, a gap needs the form of its sentence. */
export const taskTarget = (w: Pick<StudyWord, "fi" | "mark" | "sentence_fi">, task: WordTask): string => task === "name" ? w.fi : writeTarget(w);
/** The sentence with the word taken out (its length is not given away); null when the word does not stand in it. */
export function gapSentence(w: Pick<StudyWord, "sentence_fi" | "mark">): { before: string; after: string } | null {
  const m = markAt(w.sentence_fi, w.mark);
  return m ? { before: w.sentence_fi.slice(0, m.start), after: w.sentence_fi.slice(m.end) } : null;
}

export type SpellingVerdict = "exact" | "dots" | "base" | "form" | "close" | "different";
const fold = (s: string) => s.replace(/[äå]/g, "a").replace(/ö/g, "o");
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length]!;
}
/**
 * The written word against the saved one. Only the exact form counts as recalled; the other verdicts say what is
 * different: only the dots of ä/ö, the dictionary form where the sentence needs another one (or the other way round for
 * a thing named from its photo), or a letter or two.
 */
export function checkSpelling(answer: string, w: Pick<StudyWord, "fi" | "mark" | "sentence_fi">, task: WordTask = "write"): SpellingVerdict {
  const a = wordKey(answer), t = wordKey(taskTarget(w, task));
  if (a === t) return "exact";
  if (fold(a) === fold(t)) return "dots";
  if (a === wordKey(w.fi)) return "base";
  if (a === wordKey(writeTarget(w))) return "form";
  return distance(a, t) <= (t.length >= 8 ? 2 : t.length >= 4 ? 1 : 0) ? "close" : "different";
}
/** The target letter by letter, each marked as given by the learner or not (longest common subsequence). */
export function spellingDiff(answer: string, target: string): { ch: string; given: boolean }[] {
  const a = [...wordKey(answer)], raw = [...target.normalize("NFC")], t = raw.map(c => c.toLocaleLowerCase("fi-FI"));
  const L = Array.from({ length: a.length + 1 }, () => new Array<number>(t.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = t.length - 1; j >= 0; j--)
    L[i]![j] = a[i] === t[j] ? L[i + 1]![j + 1]! + 1 : Math.max(L[i + 1]![j]!, L[i]![j + 1]!);
  const given = new Array<boolean>(t.length).fill(false);
  for (let i = 0, j = 0; i < a.length && j < t.length;) {
    if (a[i] === t[j]) { given[j] = true; i++; j++; } else if (L[i + 1]![j]! >= L[i]![j + 1]!) i++; else j++;
  }
  return raw.map((ch, j) => ({ ch, given: given[j]! }));
}

/* ---- one session ---- */

/** How the first answer went: the learner's own recall, recalled with a hint, or not recalled. */
export type Recall = "own" | "hint" | "no";
export interface WordStep { key: string; task: WordTask; retry: number }
export interface WordSession {
  mode: WordMode; queue: WordStep[]; phase: "ask" | "shown" | "done";
  answer: string; verdict: SpellingVerdict | null;
  /** How many hints of the word on screen are open. */
  hints: number;
  /** The first answer of each word in this session — the only one the schedule sees. */
  first: Record<string, Recall>;
  /** Words recalled at least once, with a hint or without, in the order they were. */
  recalled: string[];
}
export type WordEvent = { type: "SHOW" } | { type: "WRITE"; text: string } | { type: "JUDGE"; recalled: boolean } | { type: "NEXT" }
  /** One more hint, before the own answer. */
  | { type: "HINT" }
  /** The task cannot be done now (its recording does not play): the word leaves the session, its schedule does not move. */
  | { type: "SKIP" };

/** The words a session takes: those due first (longest waiting first), then — only in a mode the learner chose — the others. */
export function sessionWords<T extends Pick<StudyWord, "uk" | "card">>(words: readonly T[], dueOnly: boolean, today: LocalDate = localDate(), size: number = WORD_SESSION_SIZE): T[] {
  const due = wordsDue(words, today);
  const rest = dueOnly ? [] : words.filter(w => wordReady(w) && w.card.due > today).sort((a, b) => a.card.due.localeCompare(b.card.due));
  return [...due, ...rest].slice(0, size);
}
export const startWordSession = (words: readonly Pick<StudyWord, "key" | "card">[], mode: WordMode): WordSession =>
  ({ mode, queue: words.map(w => ({ key: w.key, task: taskOf(w, mode), retry: 0 })), phase: words.length ? "ask" : "done", answer: "", verdict: null, hints: 0, first: {}, recalled: [] });

/** What an answer counts as: a hint opened before it makes the recall a helped one. */
export const recallOf = (s: Pick<WordSession, "hints">, recalled: boolean): Recall => !recalled ? "no" : s.hints > 0 ? "hint" : "own";
const settle = (s: WordSession, recalled: boolean): WordSession => {
  const [now, ...rest] = s.queue as [WordStep, ...WordStep[]];
  const first = Object.hasOwn(s.first, now.key) ? s.first : { ...s.first, [now.key]: recallOf(s, recalled) };
  // recalled with a hint: once more in this session, then it is enough
  const again = recalled ? s.hints > 0 && now.retry === 0 : now.retry < WORD_RETRIES_MAX;
  const queue = !again ? rest
    : [...rest.slice(0, RETRY_GAP), { ...now, retry: now.retry + 1 }, ...rest.slice(RETRY_GAP)];
  return { ...s, first, queue, phase: queue.length ? "ask" : "done", answer: "", verdict: null, hints: 0,
    recalled: recalled && !s.recalled.includes(now.key) ? [...s.recalled, now.key] : s.recalled };
};

/**
 * ask → shown → (next word). A written word is judged by its letters; a remembered meaning by the learner. The meaning
 * is on screen only in «shown», after the own answer.
 */
export function wordSessionReducer(s: WordSession, word: Pick<StudyWord, "key" | "fi" | "mark" | "sentence_fi">, e: WordEvent): WordSession {
  const now = s.queue[0];
  if (!now || now.key !== word.key) return s;
  switch (e.type) {
    case "HINT": return s.phase === "ask" ? { ...s, hints: s.hints + 1 } : s;
    case "SHOW": return s.phase === "ask" ? { ...s, phase: "shown", answer: "", verdict: selfJudged(now.task) ? null : "different" } : s;
    case "WRITE": {
      const answer = line(e.text, OWN_WORD_MAX.fi);
      return s.phase === "ask" && !selfJudged(now.task) && answer ? { ...s, phase: "shown", answer, verdict: checkSpelling(answer, word, now.task) } : s;
    }
    case "JUDGE": return s.phase === "shown" && selfJudged(now.task) ? settle(s, e.recalled) : s;
    case "NEXT": return s.phase === "shown" && !selfJudged(now.task) ? settle(s, s.verdict === "exact") : s;
    case "SKIP": {
      const queue = s.queue.slice(1);
      return s.phase === "ask" ? { ...s, queue, phase: queue.length ? "ask" : "done", answer: "", verdict: null, hints: 0 } : s;
    }
  }
}
/** What this step's answer will count as when it is settled: the first answer of the word, or null for a retry. */
export const firstAnswer = (s: WordSession, recalled: boolean): Recall | null => {
  const now = s.queue[0];
  return now && !Object.hasOwn(s.first, now.key) ? recallOf(s, recalled) : null;
};

/**
 * One first answer in the schedule. A word recalled before its day keeps its date (extra practice is not a longer
 * interval); a word not recalled comes back tomorrow, whenever it was asked. A word recalled with a hint keeps its step:
 * no miss is counted, and it returns one interval sooner than without the hint (a word at the first step: tomorrow, too).
 */
export function reviewCard(card: Card, recall: Recall, now: Date = new Date()): Card {
  if (recall !== "no" && card.due > localDate(now)) return card;
  if (recall !== "hint") return updateCard(card, recall === "own", now);
  const alone = Math.min(card.stage + 1, INTERVAL_DAYS.length);                                     // the step a recall without a hint would reach
  return { ...card, due: plusLocalDays(now, INTERVAL_DAYS[Math.max(0, alone - 2)]!), reviews: card.reviews + 1, lastCorrect: false, lastReviewed: localDate(now) };
}

/* ---- matching pairs: a warm-up ---- */

export const PAIRS_MAX = 5;
/**
 * Words for one board: no two with the same meaning or the same Finnish form (either could be matched with either).
 * Null when fewer than three are left.
 */
export function pairWords<T extends Pick<StudyWord, "fi" | "uk" | "card">>(words: readonly T[], today: LocalDate = localDate()): T[] | null {
  const seen = new Set<string>(), out: T[] = [];
  for (const w of [...wordsDue(words, today), ...words.filter(w => wordReady(w) && w.card.due > today)]) {
    const uk = `uk:${w.uk.trim().toLocaleLowerCase("uk")}`, fi = `fi:${wordKey(w.fi)}`;
    if (seen.has(uk) || seen.has(fi)) continue;
    seen.add(uk).add(fi); out.push(w);
    if (out.length === PAIRS_MAX) break;
  }
  return out.length >= 3 ? out : null;
}
/** An order for the right-hand column that never repeats the left one's. `pick(n)` gives a whole number from 0 to n − 1. */
export function shuffled(n: number, pick: (n: number) => number): number[] {
  const xs = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.min(i, Math.max(0, Math.floor(pick(i + 1)))); [xs[i], xs[j]] = [xs[j]!, xs[i]!]; }
  return n > 1 && xs.every((x, i) => x === i) ? [...xs.slice(1), xs[0]!] : xs;
}
