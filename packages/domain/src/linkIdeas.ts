/**
 * «Зв'язати думки» (methods explicit-context-grammar, yki-constructive-alignment, writing-revision, contrast-uk-fi in the
 * canonical 70-method registry; R04: coherence is one of the published directions of the OPH writing and speaking criteria).
 * Two short Finnish sentences and what has to be said in Ukrainian: the learner writes them as one. Five pairs in which the
 * link has to be decided each time, then a choppy text the learner edits, and only then a model beside it. Seven days later
 * three new pairs, all answered before any key or rule, and an own text (M3-04).
 *
 * What the app can say about a whole sentence is little, and it says no more than that (M3-05, M3-07):
 *  match      — the words are those of a listed variant (commas are looked at apart and never decide);
 *  trap       — a listed sentence that says something else or is not Finnish; its explanation is editorial;
 *  other_link — the link says another thing («vaikka – хоча»);
 *  no_link    — only the given words and no link: the sentences still stand side by side;
 *  words      — the link fits, but some words stand neither in the two sentences nor in a listed variant;
 *  open       — the link and the words fit, the whole is not listed: the learner compares, the app does not call it wrong.
 *
 * Evidence limits (research #26 §13): sentence combining helped the writing of school pupils in their first language; the
 * studies with second-language writers found here are few and small, none is Finnish. The number of links says little about
 * the quality of a text, so nothing here counts them, and every choppy text keeps sentences that need no link.
 * No learning effect of this app is claimed or measured.
 *
 * Storage: the ordinary grammar mission record under the set id, tag `li run w:3/5 o:1` (first answers that match; first
 * answers left to the learner's own comparison). The card counts the runs exactly as for guided discovery.
 */
import { DISCOVERY_CHECK_DAYS, discoveryModeNow, discoveryStatus } from "./corpusDiscovery.ts";
import { completeMission, localDate, normalizeFinnish, plusLocalDays, type LearnerState, type LocalDate, type MissionResult } from "./learner.ts";

export const LINK_PAIRS = 5;
export const LINK_CHECK_PAIRS = 3;
const MAX_TEXT = 1600, MAX_SENTENCE = 240;

/** What a link says. Only for naming a link that does not fit; it is not a list of what is right. */
export const LINK_WORDS: ReadonlyArray<{ fi: string; uk: string }> = Object.freeze([
  { fi: "sen jälkeen kun", uk: "після того як" }, { fi: "siitä huolimatta", uk: "попри це" }, { fi: "ennen kuin", uk: "перш ніж" }, { fi: "heti kun", uk: "щойно" },
  { fi: "sen vuoksi", uk: "через це" }, { fi: "sen takia", uk: "через це" }, { fi: "sen jälkeen", uk: "після цього" },
  { fi: "koska", uk: "бо, тому що" }, { fi: "sillä", uk: "бо, адже" }, { fi: "joten", uk: "тож" }, { fi: "siksi", uk: "тому" },
  { fi: "mutta", uk: "але" }, { fi: "vaikka", uk: "хоча" }, { fi: "kuitenkin", uk: "однак" }, { fi: "kuitenkaan", uk: "однак (після заперечення)" }, { fi: "silti", uk: "усе одно" },
  { fi: "jos", uk: "якщо" }, { fi: "ellei", uk: "якщо не" }, { fi: "kun", uk: "коли" }, { fi: "kunnes", uk: "доки не" },
  { fi: "jotta", uk: "щоб (для якої мети)" }, { fi: "että", uk: "що" }, { fi: "ettei", uk: "що не" }, { fi: "jottei", uk: "щоб не" }, { fi: "lisäksi", uk: "крім того" },
  { fi: "tai", uk: "або" }, { fi: "vai", uk: "чи (вибір у питанні)" }, { fi: "ja", uk: "і" }, { fi: "eli", uk: "тобто" },
  { fi: "joka", uk: "який (хто? що?)" }, { fi: "jotka", uk: "які (хто? що?)" }, { fi: "jonka", uk: "якого, чий" }, { fi: "jota", uk: "якого (частково або після дієслів на кшталт auttaa)" },
  { fi: "joita", uk: "яких" }, { fi: "joiden", uk: "яких, чиї" }, { fi: "jossa", uk: "в якому" }, { fi: "josta", uk: "з якого, про який" }, { fi: "johon", uk: "у який (куди?)" },
  { fi: "jolla", uk: "на якому, у якого" }, { fi: "jolta", uk: "від якого" }, { fi: "jolle", uk: "якому, на який" }, { fi: "mikä", uk: "що" }, { fi: "mitä", uk: "що, чого" },
]);

export interface LinkExample { text_fi: string; link_fi: string; gloss_uk: string }
export interface LinkTrap { text_fi: string; why_uk: string }
export interface LinkPair {
  /** The two thoughts; the first may be an open beginning («En tiedä…»). */
  a_fi: string; b_fi: string;
  /** What the one sentence has to say. */
  say_uk: string;
  /** Links a right sentence may hold; empty where -ko / -kö or a question word does the work. */
  links_fi: string[];
  answer_fi: string;
  /** Other good ways, shown beside the key. */
  also_fi: string[];
  /** Also right, taken silently (word order, an optional pronoun). */
  accepted_alternatives_fi: string[];
  traps?: LinkTrap[];
  why_uk: string;
}
export interface LinkText {
  prompt_uk: string;
  /** Good Finnish in short pieces; the learner edits it. */
  rough_fi: string; model_fi: string;
  /** The words of the model that do the linking, marked in it. */
  marks_fi: string[];
  checks_uk: string[];
}
export interface LinkSet {
  id: string; level: string; title_uk: string; focus_uk: string;
  /** Several relations together: offered after the sets of one relation, never locked. */
  mixed?: boolean;
  examples: LinkExample[]; rule_uk: string; pairs: LinkPair[]; text: LinkText;
  delayed_check: { pairs: LinkPair[]; own_prompt_uk: string };
}

export type LinkMode = "discover" | "check";
export type LinkPhase = "pair" | "repair" | "key" | "again" | "again_key" | "keys" | "text" | "compare" | "done";
export type LinkEvent =
  | { type: "SUBMIT_PAIR"; answer: string }
  | { type: "SUBMIT_REPAIR"; answer: string }
  | { type: "SKIP_REPAIR" }
  | { type: "SUBMIT_AGAIN"; answer: string }
  | { type: "CONTINUE" }
  | { type: "SUBMIT_TEXT"; answer: string }
  | { type: "FINISH" };
export type LinkVerdict = "match" | "trap" | "other_link" | "no_link" | "words" | "open";
export interface LinkLook {
  verdict: LinkVerdict;
  /** other_link: the link that was written and what it says. */
  link?: { fi: string; uk: string };
  trap?: LinkTrap;
  /** words: those found nowhere in the task; `dots`: they differ from a known word only in ä / ö. */
  words?: string[]; dots?: boolean;
  /** match: links and words before which the listed sentence has a comma and the answer has none. */
  missingComma?: string[];
}
export type LinkRepair = { answer: string; verdict: LinkVerdict } | { skipped: true };
export interface LinkAnswer { answer: string; verdict: LinkVerdict; repair: LinkRepair | null }
export interface LinkSession {
  setId: string; mode: LinkMode; phase: LinkPhase; preview: boolean;
  /** One frozen first answer per pair, in order; its repair beside it. */
  answers: LinkAnswer[];
  /** Pairs whose link never came out, asked once more at the end of the first run. */
  again: Array<{ at: number; answer: string; verdict: LinkVerdict }>;
  text: { answer: string } | null;
}

const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
interface Word { w: string; /** What stands right before the word: a comma, the end of a sentence, or nothing. */ before: "" | "," | "." }
function wordsOf(text: unknown): Word[] {
  const out: Word[] = [];
  let before: Word["before"] = "";
  for (const m of normalizeFinnish(text).matchAll(/[\p{L}\p{N}]+(?:[-:’'][\p{L}\p{N}]+)*|[,;:.!?–—]/gu)) {
    if (/^[\p{L}\p{N}]/u.test(m[0])) { out.push({ w: m[0], before: out.length === 0 ? "" : before }); before = ""; }
    else before = m[0] === "," ? "," : ".";
  }
  return out;
}
const plain = (text: unknown): string => wordsOf(text).map(x => x.w).join(" ");
const fold = (s: string) => s.replace(/[äå]/g, "a").replace(/ö/g, "o");
/** Every listed right sentence, the key first. */
export const linkKeys = (p: LinkPair): string[] => [p.answer_fi, ...p.also_fi, ...p.accepted_alternatives_fi];
const has = (haystack: string, words: string) => ` ${haystack} `.includes(` ${words} `);
/** The links standing in a sentence, the longest first, each stretch once. */
function linksIn(text: string): Array<{ fi: string; uk: string }> {
  let rest = ` ${text} `;
  return LINK_WORDS.filter(l => { if (!rest.includes(` ${l.fi} `)) return false; rest = rest.replaceAll(` ${l.fi} `, "  "); return true; });
}

/** What can be told about a sentence without guessing. Throws on an empty one. */
export function lookAtLink(p: LinkPair, answer: unknown): LinkLook {
  const typed = plain(answer), mine = wordsOf(answer);
  if (!typed) throw new Error("Empty answer");
  const key = linkKeys(p).map(k => ({ text: plain(k), words: wordsOf(k) })).filter(k => k.text === typed);
  if (key.length > 0) {
    // The listed variant with the fewest differences in commas; a full stop where the list has a comma is not a missing comma.
    // Before ja and mutta the comma depends on what the clauses share, so its absence is not commented on; a two-part link
    // (heti kun, sen jälkeen kun, siihen asti kun) takes its comma before either part.
    const partOf = (k: Word[], i: number) => k[i]!.w !== "kun" && k[i]!.w !== "että" ? i : k[i - 1]?.w === "heti" ? i - 1 : /^(jälkeen|asti|saakka)$/.test(k[i - 1]?.w ?? "") ? i - 2 : i;
    const missing = key.map(k => k.words.flatMap((x, i) => x.before === "," && x.w !== "ja" && x.w !== "mutta" && mine[i]!.before === "" && mine[partOf(k.words, i)]!.before === "" ? [x.w] : [])).sort((a, b) => a.length - b.length)[0]!;
    return { verdict: "match", ...(missing.length > 0 ? { missingComma: missing } : {}) };
  }
  const trap = p.traps?.find(t => plain(t.text_fi) === typed);
  if (trap) return { verdict: "trap", trap };
  const given = `${plain(p.a_fi)} ${plain(p.b_fi)}`, listed = linkKeys(p).map(plain).join(" ");
  const links = linksIn(typed), allowed = (l: { fi: string }) => p.links_fi.some(x => plain(x) === l.fi);
  const foreign = links.find(l => !allowed(l) && !has(given, l.fi) && !has(listed, l.fi));
  if (foreign) return { verdict: "other_link", link: foreign };
  const known = new Set(`${given} ${listed} ${LINK_WORDS.map(l => l.fi).join(" ")}`.split(" "));
  const strange = [...new Set(typed.split(" ").filter(w => !known.has(w)))];
  if (strange.length > 0) return { verdict: "words", words: strange, ...(strange.every(w => [...known].some(k => fold(k) === fold(w))) ? { dots: true } : {}) };
  if (p.links_fi.length > 0 && !links.some(allowed)) return { verdict: "no_link" };
  return { verdict: "open" };
}
/** The words that do the linking in a listed sentence, as they stand in it: a link of the pair, or the first word of the question. */
export function linkShown(p: LinkPair, sentence: string): string {
  const found = [...p.links_fi].sort((a, b) => b.length - a.length).flatMap(l => new RegExp(`(?<![\\p{L}])${l}(?![\\p{L}])`, "iu").exec(sentence)?.[0] ?? [])[0];
  return found ?? sentence.match(/[\p{L}\p{N}-]+/gu)?.[wordsOf(p.a_fi).length] ?? "";
}
/** The link itself went wrong or is missing: worth one more try later. An open sentence is the learner's to compare. */
const lost = (v: LinkVerdict) => v === "trap" || v === "other_link" || v === "no_link";

const validPair = (p: LinkPair): boolean => !!p && filled(p.a_fi) && filled(p.b_fi) && filled(p.say_uk) && filled(p.answer_fi) && filled(p.why_uk) &&
  [p.links_fi, p.also_fi, p.accepted_alternatives_fi].every(l => Array.isArray(l) && l.every(filled)) && p.also_fi.length <= 3 &&
  linkKeys(p).every(k => k.length <= MAX_SENTENCE) && new Set(linkKeys(p).map(plain)).size === linkKeys(p).length &&
  // the key links: it is not the two sentences side by side (only a question word links by itself), and it holds one of the links the pair names
  (p.links_fi.length === 0 || plain(p.answer_fi) !== `${plain(p.a_fi)} ${plain(p.b_fi)}`) && p.links_fi.every(l => LINK_WORDS.some(x => x.fi === plain(l))) &&
  (p.links_fi.length === 0 || p.links_fi.some(l => has(plain(p.answer_fi), plain(l)))) &&
  (p.traps ?? []).every(t => filled(t.text_fi) && filled(t.why_uk) && !linkKeys(p).some(k => plain(k) === plain(t.text_fi)));
export function validateLinkSet(s: LinkSet): boolean {
  if (!s || !/^li-[a-z-]+$/.test(s.id ?? "") || !filled(s.level) || !filled(s.title_uk) || !filled(s.focus_uk) || !filled(s.rule_uk)) return false;
  if (!Array.isArray(s.examples) || s.examples.length !== 3 || !s.examples.every(e => filled(e.gloss_uk) && filled(e.link_fi) && has(plain(e.text_fi), plain(e.link_fi)))) return false;
  if (s.pairs?.length !== LINK_PAIRS || s.delayed_check?.pairs?.length !== LINK_CHECK_PAIRS || !filled(s.delayed_check.own_prompt_uk)) return false;
  const all = [...s.pairs, ...s.delayed_check.pairs];
  if (!all.every(validPair)) return false;
  // new pairs in the check, and no pair answered by an example (M3-04)
  const seen = [...all.map(p => plain(p.answer_fi)), ...s.examples.map(e => plain(e.text_fi))];
  if (new Set(seen).size !== seen.length) return false;
  const t = s.text;
  return !!t && filled(t.prompt_uk) && filled(t.rough_fi) && filled(t.model_fi) && plain(t.rough_fi) !== plain(t.model_fi) && t.rough_fi.length <= MAX_TEXT / 2 &&
    Array.isArray(t.marks_fi) && t.marks_fi.length >= 2 && t.marks_fi.every(m => filled(m) && has(plain(t.model_fi), plain(m))) &&
    Array.isArray(t.checks_uk) && t.checks_uk.length >= 2 && t.checks_uk.length <= 3 && t.checks_uk.every(filled);
}

export const linkPairs = (set: LinkSet, mode: LinkMode): readonly LinkPair[] => mode === "check" ? set.delayed_check.pairs : set.pairs;
export function createLink(set: LinkSet, mode: LinkMode, opts: { reviewerPreview?: boolean } = {}): LinkSession {
  if (!validateLinkSet(set)) throw new TypeError("Invalid link set");
  return { setId: set.id, mode, phase: "pair", preview: !!opts.reviewerPreview, answers: [], again: [], text: null };
}
const settled = (a: LinkAnswer) => !lost(a.verdict) || (!!a.repair && "verdict" in a.repair && !lost(a.repair.verdict));
/** Pairs of a first run whose link never came out, still to be asked once more. */
export const linkLeft = (s: LinkSession): number[] => s.answers.flatMap((a, i) => !settled(a) && !s.again.some(x => x.at === i) ? [i] : []);
/** The pair on screen: being answered, or (after a key) just answered. */
export const linkAt = (s: LinkSession): number =>
  s.phase === "pair" ? s.answers.length : s.phase === "again" ? linkLeft(s)[0]! : s.phase === "again_key" ? s.again[s.again.length - 1]!.at : s.answers.length - 1;

/** One step. Throws on an empty answer, an unchanged text or an event that does not belong to the phase (first answers never change). */
export function advanceLink(s: LinkSession, set: LinkSet, ev: LinkEvent): LinkSession {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  const pairs = linkPairs(set, s.mode);
  const own = (max: number) => {
    const answer = String((ev as { answer?: unknown }).answer ?? "").slice(0, max).trim();
    if (!plain(answer)) throw new Error("Empty answer");
    return answer;
  };
  const patchLast = (repair: LinkRepair): LinkAnswer[] => s.answers.map((a, i) => i === s.answers.length - 1 ? { ...a, repair } : a);
  switch (`${s.phase}:${ev.type}`) {
    case "pair:SUBMIT_PAIR": {
      const answer = own(MAX_SENTENCE), { verdict } = lookAtLink(pairs[s.answers.length]!, answer);
      const answers: LinkAnswer[] = [...s.answers, { answer, verdict, repair: null }];
      // The check keeps every key back until the last pair is written: the first key would teach the others.
      const phase: LinkPhase = s.mode === "check" ? (answers.length < pairs.length ? "pair" : "keys") : verdict === "match" ? "key" : "repair";
      return { ...s, answers, phase };
    }
    case "repair:SUBMIT_REPAIR": {
      const answer = own(MAX_SENTENCE);
      return { ...s, phase: "key", answers: patchLast({ answer, verdict: lookAtLink(pairs[s.answers.length - 1]!, answer).verdict }) };
    }
    case "repair:SKIP_REPAIR": return { ...s, phase: "key", answers: patchLast({ skipped: true }) };
    case "key:CONTINUE": return { ...s, phase: s.answers.length < pairs.length ? "pair" : linkLeft(s).length > 0 ? "again" : "text" };
    case "again:SUBMIT_AGAIN": {
      const answer = own(MAX_SENTENCE), at = linkLeft(s)[0]!;
      return { ...s, phase: "again_key", again: [...s.again, { at, answer, verdict: lookAtLink(pairs[at]!, answer).verdict }] };
    }
    case "again_key:CONTINUE": return { ...s, phase: linkLeft(s).length > 0 ? "again" : "text" };
    case "keys:CONTINUE": return { ...s, phase: "text" };
    case "text:SUBMIT_TEXT": {
      const answer = own(MAX_TEXT);
      if (s.mode === "discover" && plain(answer) === plain(set.text.rough_fi)) throw new Error("Unchanged text");
      return { ...s, phase: s.mode === "discover" ? "compare" : "done", text: { answer } };
    }
    case "compare:FINISH": return { ...s, phase: "done" };
    default: throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
  }
}

/** First answers that match a listed sentence, and those the app leaves to the learner's own comparison. Never one score. */
export interface LinkResult { right: number; of: number; open: number }
export const linkResult = (s: Pick<LinkSession, "answers">): LinkResult => ({
  right: s.answers.filter(a => a.verdict === "match").length, of: s.answers.length, open: s.answers.filter(a => a.verdict === "open" || a.verdict === "words").length });

/** The mission record of a finished learner run. Only first answers count; repairs and the last round stay out of it. */
export function linkMissionResult(s: LinkSession, set: LinkSet): MissionResult {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  if (s.preview) throw new TypeError("A reviewer preview is never learner evidence");
  if (s.phase !== "done" || !s.text) throw new TypeError("The run is not finished");
  const r = linkResult(s);
  return { taskId: set.id, grammarTag: `li ${s.mode === "check" ? "d7" : "run"} w:${r.right}/${r.of} o:${r.open}`,
    firstAnswer: s.answers.map(a => a.answer).join(" · "), firstCorrect: r.right === r.of, secondAnswer: "", repairCorrect: null, transferText: s.text.answer };
}
/** Saves a finished run; the first run brings the set back for its check after 7 days. */
export function completeLink(state: LearnerState, s: LinkSession, set: LinkSet, now: Date = new Date()): LearnerState {
  const next = completeMission(state, linkMissionResult(s, set), now);
  if (s.mode === "discover") next.cards[set.id] = { ...next.cards[set.id]!, due: plusLocalDays(now, DISCOVERY_CHECK_DAYS) };
  return next;
}
/** The two runs still in the recent history (null: not done, or the record has left it). */
export function linkOutcomes(setId: string, attempts: LearnerState["attempts"]): { run: LinkResult | null; check: LinkResult | null } {
  const find = (kind: "run" | "d7"): LinkResult | null => {
    for (const a of attempts) {
      const m = a.taskId === setId ? /^li (run|d7) w:(\d+)\/(\d+) o:(\d+)$/.exec(a.grammarTag) : null;
      if (m && m[1] === kind) return { right: Number(m[2]), of: Number(m[3]), open: Number(m[4]) };
    }
    return null;
  };
  return { run: find("run"), check: find("d7") };
}

/** An unfinished learner run kept on this device: the learner's own events, replayed on restore (as in guided discovery). */
export interface LinkDraft { setId: string; mode: LinkMode; reviews: number; events: LinkEvent[]; value: string; savedAt: string }
const EVENTS = ["SUBMIT_PAIR", "SUBMIT_REPAIR", "SKIP_REPAIR", "SUBMIT_AGAIN", "CONTINUE", "SUBMIT_TEXT", "FINISH"];
const MAX_EVENTS = LINK_PAIRS * 5 + 2;                                         // every pair: first, repair, on, again, on; then the text
export function replayLink(set: LinkSet, mode: LinkMode, events: unknown): LinkSession | null {
  if (!Array.isArray(events) || events.length > MAX_EVENTS) return null;
  try {
    let s = createLink(set, mode);
    for (const e of events) {
      if (!e || typeof e !== "object" || !EVENTS.includes(String((e as LinkEvent).type))) return null;
      s = advanceLink(s, set, e as LinkEvent);
    }
    return s;
  } catch { return null; }
}
export function linkDraft(set: LinkSet, mode: LinkMode, reviews: number, events: LinkEvent[], value: string, now: Date = new Date()): LinkDraft | null {
  const s = replayLink(set, mode, events);
  if (!s || s.phase === "done" || events.length === 0) return null;
  return { setId: set.id, mode, reviews, events: events.map(e => ({ ...e })), value: value.slice(0, MAX_TEXT), savedAt: now.toISOString() };
}
export function restoreLinkDraft(raw: unknown, set: LinkSet, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()):
  { draft: LinkDraft; session: LinkSession } | null {
  const d = raw as LinkDraft | null;
  if (!d || typeof d !== "object" || d.setId !== set.id || typeof d.value !== "string" || d.value.length > MAX_TEXT ||
      typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  const mode = discoveryModeNow(discoveryStatus(set, state, today));
  // `reviews` belongs to the run the draft was started in: a draft left behind by a run already saved is refused.
  if (!mode || d.mode !== mode || d.reviews !== (state.cards[set.id]?.reviews ?? 0)) return null;
  const session = replayLink(set, mode, d.events);
  if (!session || session.phase === "done" || d.events.length === 0) return null;
  return { draft: { ...d, events: d.events.map(e => ({ ...e })) }, session };
}
