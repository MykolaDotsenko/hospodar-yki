/**
 * «Коротко на слух» (methods yki-constructive-alignment, evidence-guided-listening, prompted-self-repair, spaced-retrieval;
 * QL-07): a voicemail, a notice, a news item, an advertisement of 15–35 seconds. One question asks what it is about, two or
 * three ask for exact things: a time, a price, a telephone number, a place. The learner writes these, because a chosen
 * option can be guessed and a written one cannot (research #26 §15).
 *
 * The first answers are frozen. A missed one is sent back to its own place in the recording with a hint its digits allow,
 * never the key, and may be answered once more; only then come the text and the key. A set ends in an own reply. Seven days
 * later: two new recordings, all answered before any key or text.
 *
 * What it is about and the exact things stay two results. One synthetic voice reads everything; how the real exam plays its
 * recordings is not known and nothing here claims it.
 *
 * Storage: the ordinary mission record under the set id, tag `br run g:2/3 d:5/8`.
 */
import { DISCOVERY_CHECK_DAYS, discoveryModeNow, discoveryStatus } from "./corpusDiscovery.ts";
import { completeMission, localDate, normalizeFinnish, plusLocalDays, type LearnerState, type LocalDate, type MissionResult } from "./learner.ts";
import { readNumberFi } from "./spokenNumbers.ts";

export const BRIEFS_IN_SET = 3;
export const BRIEFS_IN_CHECK = 2;
const MAX_DETAIL = 60, MAX_REPLY = 1600;

export const BRIEF_GENRES = ["voicemail", "notice", "news", "ad"] as const;
export type BriefGenre = (typeof BRIEF_GENRES)[number];
export type DetailKind = "time" | "hours" | "date" | "price" | "phone" | "number" | "word";
export interface BriefDetail {
  prompt_fi: string; kind: DetailKind;
  /** How the key is written, and other forms that say the same («3.30» beside «15.30» when the recording leaves it open). */
  answer_fi: string; accepted_fi: string[];
  /** The words of the recording that say it. */
  evidence_fi: string;
}
export interface BriefGist { prompt_fi: string; options_fi: string[]; correct_index: number; evidence_fi: string; why_uk: string }
export interface Brief { id: string; genre: BriefGenre; situation_uk: string; text_fi: string; translation_uk: string; gist: BriefGist; details: BriefDetail[] }
export interface BriefSet {
  id: string; level: string; place: string; title_uk: string; briefs: Brief[]; reply_uk: string; reply_fi: string;
  delayed_check: { briefs: Brief[]; reply_uk: string; reply_fi: string };
}
export type BriefMode = "discover" | "check";
export interface BriefTry { gist: number; details: string[] }
export interface BriefAnswer {
  first: BriefTry; gistRight: boolean; detailsRight: boolean[];
  /** The second try holds only what was missed (null elsewhere); null when nothing was missed, none was due or it was skipped. */
  again: { gist: number | null; details: (string | null)[]; gistRight: boolean | null; detailsRight: (boolean | null)[] } | null;
}
export type BriefPhase = "listen" | "again" | "key" | "keys" | "reply" | "done";
export type BriefEvent =
  | { type: "ANSWER"; gist: number; details: string[] }
  | { type: "ANSWER_AGAIN"; gist: number | null; details: (string | null)[] }
  | { type: "SKIP_AGAIN" }
  | { type: "CONTINUE" }
  | { type: "SUBMIT_REPLY"; answer: string; aloud?: boolean };
export interface BriefSession { setId: string; mode: BriefMode; phase: BriefPhase; preview: boolean; answers: BriefAnswer[]; reply: { answer: string; aloud: boolean } | null }

/* ---------- exact things ---------- */
const MONTHS = ["tammikuuta", "helmikuuta", "maaliskuuta", "huhtikuuta", "toukokuuta", "kesäkuuta", "heinäkuuta", "elokuuta", "syyskuuta", "lokakuuta", "marraskuuta", "joulukuuta"];
const clean = (x: unknown) => normalizeFinnish(String(x ?? "").replace(/[\u2010-\u2015\u2212]/g, "-")).replace(/[!?;]+$/, "").trim();
/** «noin 30 €», «klo 18 jälkeen», «su 13.30»: words that belong to the sentence, not to the thing itself. */
const bare = (x: string): string => x.replace(/^(?:noin|n\.|yli|vähintään|enintään|korkeintaan|jopa|vain|viimeistään)\s+/, "").replace(/^(?:ma|ti|ke|to|pe|la|su|maanantai|tiistai|keskiviikko|torstai|perjantai|lauantai|sunnuntai)(?:na)?\s+(?=(?:klo|kello)?\.?\s*\d)/, "")
  .replace(/\s+(?:jälkeen|asti|saakka|mennessä|alkaen|lähtien|aamulla|illalla|iltapäivällä)$/, "");
const digitsOf = (x: string) => Number(x.replace(/[\s.]/g, ""));
const GROUPED = "\\d{1,3}(?:[\\s.]\\d{3})+|\\d+";                                     // 400 000, 400.000, 400000
/** A whole number with or without its unit («52 m2», «kaksi tuhatta», «23 astetta»); null when it is something else, such as 13.30. */
const whole = (x: string): number | null => {
  const m = new RegExp(`^-?(${GROUPED})\\s*(tuhatta)?(?:\\s*[^\\d\\s.,:-].*)?\\.?$`).exec(x);
  if (m) return digitsOf(m[1]!) * (m[2] ? 1000 : 1);
  const words = x.split(/\s+/);
  for (let n = words.length; n > 0; n--) { const v = readNumberFi(words.slice(0, n).join("")); if (v !== null) return v; }
  return null;
};
/** An amount in cents. */
const amount = (x: string): number | null => {
  const apart = /^(\d+)\s*(?:€|e|euroa?)\s*(?:ja\s*)?(\d{1,2})\s*(?:senttiä|snt|c)?$/.exec(x);
  if (apart) return Number(apart[1]) * 100 + Number(apart[2]);
  const m = new RegExp(`^(${GROUPED})(?:[.,](\\d{1,2}|-))?\\s*(?:(?:€|e|eur|euroa?|euron)(?:[\\s/][^\\d]*)?)?$`).exec(x);
  if (m) return digitsOf(m[1]!) * 100 + (m[2] && m[2] !== "-" ? Number(m[2].padEnd(2, "0")) : 0);
  const n = readNumberFi(x.replace(/\s*euro(?:a|n)?(?:\s.*)?$/, "").replace(/\s+/g, ""));
  return n === null ? null : n * 100;
};
/** A day and its month in any usual order: «3.11.», «3. marraskuuta», «marraskuun 3. päivä», «3. päivä marraskuuta». */
const dayMonth = (x: string): string | null => {
  const m = /^(\d{1,2})\.\s*(\d{1,2})\.?(?:\s*\d{4})?$/.exec(x);
  if (m) return `${Number(m[1])}.${Number(m[2])}.`;
  const a = /^(\d{1,2})\.?\s+(?:päivä\S*\s+)?([a-zäö]+kuu)(?:ta|n)?$/.exec(x), b = /^([a-zäö]+kuu)n?\s+(\d{1,2})\.?(?:\s+päivä\S*)?$/.exec(x);
  const month = MONTHS.indexOf(`${a?.[2] ?? b?.[1]}ta`);
  return month < 0 ? null : `${Number(a?.[1] ?? b?.[2])}.${month + 1}.`;
};
const clock = (x: string): string | null => {
  // «14,30» comes from a phone's number keyboard, «1430» from a hurry: both are the same time
  const m = /^(?:klo|kello)?\.?\s*(\d{1,2})(?:\s*[.:,]?\s*(\d{2}))?\.?$/.exec(x.trim());
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2] ?? 0);
  return h <= 24 && min < 60 ? `${h === 24 ? 0 : h}.${String(min).padStart(2, "0")}` : null;
};
/** One written answer in a form that can be compared; null when it is not that kind of thing at all. */
export function readDetail(kind: DetailKind, written: unknown): string | null {
  const said = clean(written), x = kind === "word" || kind === "phone" ? said : bare(said);
  if (!x) return null;
  if (kind === "time") return clock(x);
  if (kind === "hours") {
    const [a, b, ...more] = x.replace(/^(?:klo|kello)\s*/, "").split(/\s*-\s*|\s+/);
    const from = clock(a ?? ""), to = clock(b ?? "");
    return more.length === 0 && from && to ? `${from}-${to}` : null;
  }
  if (kind === "date") return dayMonth(x);
  if (kind === "price") { const c = amount(x); return c === null ? null : String(c); }
  if (kind === "phone") return /^[\d\s()+-]+$/.test(x) && /\d/.test(x) ? x.replace(/\D/g, "") : null;
  if (kind === "number") { const n = whole(x); return n === null ? null : String(n); }
  return x.replace(/[.,]+$/, "");
}
/** Right in any usual way of writing it. A day written just as it was said is right too; a time is not: «puoli kaksi» has to become 13.30. */
export const checkDetail = (d: BriefDetail, written: unknown): boolean => {
  if (d.kind === "date" && clean(written) === clean(d.evidence_fi)) return true;
  const typed = readDetail(d.kind, written);
  return typed !== null && [d.answer_fi, ...d.accepted_fi].some(k => readDetail(d.kind, k) === typed);
};
/**
 * What the answer itself shows about a miss, without the key: «half» — an hour late at «puoli»; «side» — before and after
 * the hour mixed up; «order» — the right digits in another order; «part» — one half right (one of two hours, the day or the month, the hour, the euros); «digit» — one digit off in a long number; «kind» — not a
 * time, a price or a number as asked; «dots» — only ä / ö; «empty» — nothing was written.
 */
export type DetailSlip = "empty" | "kind" | "half" | "side" | "order" | "part" | "digit" | "dots" | null;
export function detailSlip(d: BriefDetail, written: unknown): DetailSlip {
  if (!clean(written)) return "empty";
  if (checkDetail(d, written)) return null;
  const typed = readDetail(d.kind, written), keys = [d.answer_fi, ...d.accepted_fi].map(k => readDetail(d.kind, k)!);
  if (typed === null) return "kind";
  if (d.kind === "time") {
    const [h, m] = typed.split(".").map(Number) as [number, number], said = clean(d.evidence_fi);
    for (const k of keys) {
      const [kh, km] = k.split(".").map(Number) as [number, number];
      if (/(^|\s)puoli\s/.test(said) && km === 30 && m === 30 && (h - kh + 24) % 12 === 1) return "half";
      if (/\s(yli|vaille)\s/.test(said) && km !== 30 && m === (60 - km) % 60 && (((h - kh + 24) % 12 === 1) || ((kh - h + 24) % 12 === 1))) return "side";
    }
  }
  if (d.kind === "word") { const fold = (s: string) => s.replace(/[äå]/g, "a").replace(/ö/g, "o"); return keys.some(k => fold(k) === fold(typed)) ? "dots" : null; }
  const digits = (s: string) => s.replace(/\D/g, ""), t = digits(typed);
  if (t.length > 1 && keys.some(k => digits(k) !== t && [...digits(k)].sort().join("") === [...t].sort().join(""))) return "order";
  // «24.6.» and «9.15» are pairs, and so is a price once it has cents: the first or the second half may be right on its own
  const halves = (k: string): [string, string] | null => d.kind === "hours" ? k.split("-") as [string, string] : d.kind === "date" || d.kind === "time" ? k.split(".") as [string, string] : d.kind === "price" ? [String(Math.floor(Number(k) / 100)), ""] : null;
  const mine = halves(typed);
  if (mine && keys.some(k => { const h = halves(k)!; return h[0] === mine[0] || (d.kind !== "time" && d.kind !== "price" && h[1] === mine[1]); })) return "part";
  if (d.kind === "phone" && keys.some(k => digits(k).length === t.length && [...digits(k)].filter((c, i) => c !== t[i]).length === 1)) return "digit";
  return null;
}

/* ---------- the bank ---------- */
const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
const once = (text: string, part: string) => filled(part) && text.split(part).length === 2;
/** The sentences of a recording as they are voiced one by one, each with its place in the text. */
export function briefSentences(text: string): { text: string; start: number; end: number }[] {
  const out: { text: string; start: number; end: number }[] = [];
  for (const m of text.matchAll(/\S.*?(?:[.!?](?=\s|$)|$)/g)) out.push({ text: m[0], start: m.index, end: m.index + m[0].length });
  return out;
}
export const sentenceOf = (b: Pick<Brief, "text_fi">, evidence: string): number => {
  const at = b.text_fi.indexOf(evidence);
  return at < 0 ? -1 : briefSentences(b.text_fi).findIndex(s => at >= s.start && at + evidence.length <= s.end);
};
const validBrief = (b: Brief): boolean => !!b && /^br-[a-z]+-\d$/.test(b.id ?? "") && BRIEF_GENRES.includes(b.genre) && [b.situation_uk, b.text_fi, b.translation_uk, b.gist?.prompt_fi, b.gist?.why_uk].every(filled) &&
  !/\d/.test(b.text_fi) &&                                                          // the text is what is said, so numbers are words
  b.gist.options_fi?.length === 3 && b.gist.options_fi.every(filled) && new Set(b.gist.options_fi).size === 3 && Number.isInteger(b.gist.correct_index) && b.gist.correct_index >= 0 && b.gist.correct_index < 3 &&
  once(b.text_fi, b.gist.evidence_fi) && sentenceOf(b, b.gist.evidence_fi) >= 0 &&
  Array.isArray(b.details) && b.details.length >= 2 && b.details.length <= 3 && b.details.every(d => filled(d.prompt_fi) && Array.isArray(d.accepted_fi) &&
    [d.answer_fi, ...d.accepted_fi].every(k => filled(k) && readDetail(d.kind, k) !== null) && once(b.text_fi, d.evidence_fi) && sentenceOf(b, d.evidence_fi) >= 0);
export function validateBriefSet(s: BriefSet): boolean {
  if (!s || !/^br-[a-z]+$/.test(s.id ?? "") || ![s.level, s.place, s.title_uk, s.reply_uk, s.reply_fi, s.delayed_check?.reply_uk, s.delayed_check?.reply_fi].every(filled)) return false;
  if (s.briefs?.length !== BRIEFS_IN_SET || s.delayed_check.briefs?.length !== BRIEFS_IN_CHECK) return false;
  const all = [...s.briefs, ...s.delayed_check.briefs];
  return all.every(validBrief) && new Set(all.map(b => b.id)).size === all.length;
}
export const briefsOf = (set: BriefSet, mode: BriefMode): Brief[] => mode === "check" ? set.delayed_check.briefs : set.briefs;

/* ---------- one run ---------- */
export function createBriefs(set: BriefSet, mode: BriefMode, opts: { reviewerPreview?: boolean } = {}): BriefSession {
  if (!validateBriefSet(set)) throw new TypeError("Invalid set of short recordings");
  return { setId: set.id, mode, phase: "listen", preview: !!opts.reviewerPreview, answers: [], reply: null };
}
/** The recording on screen: being answered, or (after its answers) just answered. */
export const briefAt = (s: BriefSession): number => s.phase === "listen" ? s.answers.length : s.answers.length - 1;
/** What the second try is about: the places of the first answers that missed. */
export const briefMissed = (a: BriefAnswer): { gist: boolean; details: number[] } => ({ gist: !a.gistRight, details: a.detailsRight.flatMap((ok, i) => ok ? [] : [i]) });

/** One step. Throws when nothing was chosen, or when an event does not belong to the phase (first answers never change). */
export function advanceBriefs(s: BriefSession, set: BriefSet, ev: BriefEvent): BriefSession {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  const briefs = briefsOf(set, s.mode), check = s.mode === "check";
  const option = (i: unknown): i is number => Number.isInteger(i) && (i as number) >= 0 && (i as number) < 3;
  switch (`${s.phase}:${ev.type}`) {
    case "listen:ANSWER": {
      const { gist, details } = ev as Extract<BriefEvent, { type: "ANSWER" }>, b = briefs[s.answers.length]!;
      if (!option(gist)) throw new RangeError("No such option");
      if (!Array.isArray(details) || details.length !== b.details.length) throw new TypeError("One field for each question");
      const written = details.map(x => String(x ?? "").slice(0, MAX_DETAIL).trim());         // an empty field says «not heard»: honest, and a miss
      const a: BriefAnswer = { first: { gist, details: written }, gistRight: gist === b.gist.correct_index, detailsRight: b.details.map((d, i) => checkDetail(d, written[i])), again: null };
      const answers = [...s.answers, a], missed = !a.gistRight || a.detailsRight.includes(false);
      // The check keeps text and keys back until its last recording is answered.
      return { ...s, answers, phase: check ? (answers.length < briefs.length ? "listen" : "keys") : missed ? "again" : "key" };
    }
    case "again:ANSWER_AGAIN": {
      const { gist, details } = ev as Extract<BriefEvent, { type: "ANSWER_AGAIN" }>, last = s.answers[s.answers.length - 1]!, b = briefs[s.answers.length - 1]!, missed = briefMissed(last);
      if (missed.gist !== (gist !== null) || (gist !== null && (!option(gist) || gist === last.first.gist))) throw new RangeError("Another option for a missed question, and only for it");
      const written = b.details.map((_, i) => missed.details.includes(i) ? String(details?.[i] ?? "").slice(0, MAX_DETAIL).trim() : null);
      const again = { gist, details: written, gistRight: gist === null ? null : gist === b.gist.correct_index, detailsRight: b.details.map((d, i) => written[i] === null ? null : checkDetail(d, written[i])) };
      return { ...s, answers: [...s.answers.slice(0, -1), { ...last, again }], phase: "key" };
    }
    case "again:SKIP_AGAIN": return { ...s, phase: "key" };
    case "key:CONTINUE": return { ...s, phase: s.answers.length < briefs.length ? "listen" : "reply" };
    case "keys:CONTINUE": return { ...s, phase: "reply" };
    case "reply:SUBMIT_REPLY": {
      // A call is answered by speaking: said aloud is enough, the words may stay unwritten (and no sound is kept).
      const { answer: typed, aloud } = ev as Extract<BriefEvent, { type: "SUBMIT_REPLY" }>, answer = String(typed ?? "").slice(0, MAX_REPLY).trim();
      if (!answer && aloud !== true) throw new Error("Empty answer");
      return { ...s, phase: "done", reply: { answer, aloud: aloud === true } };
    }
    default: throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
  }
}

/** Right first answers: what it is about, and the exact things, apart. */
export interface BriefResult { gist: { right: number; of: number }; details: { right: number; of: number }; /** Each recording apart, in the order of the set; records made before 25.12.2026 have none. */ parts?: { right: number; of: number }[] }
export const briefResult = (s: Pick<BriefSession, "answers">): BriefResult => {
  const d = s.answers.flatMap(a => a.detailsRight);
  return { gist: { right: s.answers.filter(a => a.gistRight).length, of: s.answers.length }, details: { right: d.filter(Boolean).length, of: d.length } };
};
/** The mission record of a finished learner run. Only first answers count. */
export function briefMissionResult(s: BriefSession, set: BriefSet): MissionResult {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  if (s.preview) throw new TypeError("A reviewer preview is never learner evidence");
  if (s.phase !== "done" || !s.reply) throw new TypeError("The run is not finished");
  const r = briefResult(s);
  return { taskId: set.id, grammarTag: `br ${s.mode === "check" ? "d7" : "run"} g:${r.gist.right}/${r.gist.of} d:${r.details.right}/${r.details.of} p:${s.answers.map(a => `${Number(a.gistRight) + a.detailsRight.filter(Boolean).length}/${1 + a.detailsRight.length}`).join(",")}`,
    firstAnswer: s.answers.map(a => a.first.details.map(x => x || "—").join(", ")).join(" · "), firstCorrect: r.gist.right === r.gist.of && r.details.right === r.details.of,
    secondAnswer: "", repairCorrect: null, transferText: s.reply.answer || "[said aloud]" };
}
/** Saves a finished run; the first run brings the set back for its check after 7 days. */
export function completeBriefs(state: LearnerState, s: BriefSession, set: BriefSet, now: Date = new Date()): LearnerState {
  const next = completeMission(state, briefMissionResult(s, set), now);
  if (s.mode === "discover") next.cards[set.id] = { ...next.cards[set.id]!, due: plusLocalDays(now, DISCOVERY_CHECK_DAYS) };
  return next;
}
/** «3/3,2/3»: right and asked, part by part. */
export const readParts = (raw: string): { right: number; of: number }[] => raw.split(",").map(x => { const [right, of] = x.split("/").map(Number); return { right: right || 0, of: of || 0 }; });
/** The two runs still in the recent history (null: not done, or the record has left it). */
export function briefOutcomes(setId: string, attempts: LearnerState["attempts"]): { run: BriefResult | null; check: BriefResult | null } {
  const find = (kind: "run" | "d7"): BriefResult | null => {
    for (const a of attempts) {
      const m = a.taskId === setId ? /^br (run|d7) g:(\d+)\/(\d+) d:(\d+)\/(\d+)(?: p:([\d/,]+))?$/.exec(a.grammarTag) : null;
      if (m && m[1] === kind) return { gist: { right: Number(m[2]), of: Number(m[3]) }, details: { right: Number(m[4]), of: Number(m[5]) }, ...(m[6] ? { parts: readParts(m[6]) } : {}) };
    }
    return null;
  };
  return { run: find("run"), check: find("d7") };
}

/* ---------- an unfinished run ---------- */
/** What stands in the open fields: the chosen option and the written things, or the reply. */
export interface BriefInput { gist: number | null; details: string[]; reply: string; /** The recording of this step really sounded: an answer chosen before it says nothing about that. */ heard?: true }
export interface BriefDraft { setId: string; mode: BriefMode; reviews: number; events: BriefEvent[]; input: BriefInput; savedAt: string }
const EVENTS = ["ANSWER", "ANSWER_AGAIN", "SKIP_AGAIN", "CONTINUE", "SUBMIT_REPLY"];
const goodInput = (x: BriefInput | undefined): x is BriefInput => !!x && typeof x === "object" && (x.gist === null || [0, 1, 2].includes(x.gist)) && Array.isArray(x.details) && x.details.length <= 3 &&
  x.details.every(d => typeof d === "string" && d.length <= MAX_DETAIL) && typeof x.reply === "string" && x.reply.length <= MAX_REPLY && (x.heard === undefined || x.heard === true);
export function replayBriefs(set: BriefSet, mode: BriefMode, events: unknown): BriefSession | null {
  if (!Array.isArray(events) || events.length > BRIEFS_IN_SET * 3 + 1) return null;
  try {
    let s = createBriefs(set, mode);
    for (const e of events) {
      if (!e || typeof e !== "object" || !EVENTS.includes(String((e as BriefEvent).type))) return null;
      s = advanceBriefs(s, set, e as BriefEvent);
    }
    return s;
  } catch { return null; }
}
export function briefDraft(set: BriefSet, mode: BriefMode, reviews: number, events: BriefEvent[], input: BriefInput, now: Date = new Date()): BriefDraft | null {
  const s = replayBriefs(set, mode, events), kept = { gist: input.gist, details: input.details.map(d => d.slice(0, MAX_DETAIL)), reply: input.reply.slice(0, MAX_REPLY), ...(input.heard && { heard: true as const }) };
  const touched = events.length > 0 || kept.gist !== null || kept.details.some(d => d.trim());
  return !s || s.phase === "done" || !touched ? null : { setId: set.id, mode, reviews, events: events.map(e => ({ ...e })), input: kept, savedAt: now.toISOString() };
}
export function restoreBriefDraft(raw: unknown, set: BriefSet, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): { draft: BriefDraft; session: BriefSession } | null {
  const d = raw as BriefDraft | null;
  if (!d || typeof d !== "object" || d.setId !== set.id || !goodInput(d.input) || typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  const mode = discoveryModeNow(discoveryStatus(set, state, today));
  // `reviews` belongs to the run the draft was started in: a draft left behind by a run already saved is refused.
  if (!mode || d.mode !== mode || d.reviews !== (state.cards[set.id]?.reviews ?? 0)) return null;
  const session = replayBriefs(set, mode, d.events);
  return session && session.phase !== "done" ? { draft: { ...d, events: d.events.map(e => ({ ...e })), input: { ...d.input, details: [...d.input.details] } }, session } : null;
}
