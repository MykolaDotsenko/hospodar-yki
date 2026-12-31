/**
 * «Розбір тексту»: the card that explains each kind of finding, and how the findings are handed to the learner.
 * The learner sees every place first; the right form stands behind a tap (prompted-self-repair), and nothing is scored.
 */

/** `link`: how the thoughts hold together; always a question to the learner, never a mistake (textLinks.ts). */
export type CheckLayer = "form" | "spelling" | "tone" | "link";
export const CHECK_RULES = [
  "word-form", "word-spelling", "word-dots", "word-length", "word-unknown", "spoken", "agree", "person", "negation", "necessity", "have", "age", "infinitive", "purpose",
  "quantity", "much", "number-verb", "government", "adposition", "adposition-order", "before", "none", "where-to", "where", "when", "month", "last-week", "tense",
  "perfect", "possessive", "compound", "capital", "small-letter", "sentence-start", "comma", "kuin", "kun", "repeat", "plural-predicate", "object", "object-must", "ask",
  "buy-where", "duration", "relative", "become", "very", "more", "imperative", "split", "tell", "these", "word-choice", "set-phrase", "well", "clock", "order", "each", "any", "also",
  "and-not", "on-adjective", "as", "language", "condition", "superlative", "experiencer", "passive", "indirect", "extra-comma", "travel", "predicate", "copula",
  "link-who", "link-which", "link-where", "link-promise", "link-double", "link-koska", "link-ja", "link-same", "link-why",
  "usual-form",
] as const;
export type CheckRule = (typeof CHECK_RULES)[number];
/** A form that is right Finnish for another meaning (formImpact.ts, R04-T04). */
export type PlaceQuestion = "where" | "from" | "to";
export type OtherReading =
  /** the verb lives with both endings, and this one answers another question of place: «muutin asunnossa» */
  | { kind: "place"; said: PlaceQuestion; needed: PlaceQuestion }
  /** «kerroin hänestä» = about, «kerroin häneltä» = from; meant: to */
  | { kind: "whom"; said: "about" | "from" }
  /** the thing seems to do itself what is done to it: «talo rakensi» */
  | { kind: "doer" }
  /** «kuin insinööri»: like one, not as one */
  | { kind: "like" }
  /** «en ole auto»: I am not a car */
  | { kind: "am" };
export interface CheckFinding {
  rule: CheckRule; layer: CheckLayer; start: number; end: number; fragment: string;
  /** false: the program only doubts — the word is not in its lists, or the nearest word is far from what was written */
  sure: boolean;
  /** What to write instead of the fragment; null when the program only knows that something is wrong. */
  fix: string | null;
  /** «usual-form» only: another form that is nearly as likely as `fix`. */
  or?: string;
  /** The dictionary form the reason speaks about. */
  lemma?: string;
  /** The case that `lemma` asks for («ela»), when the reason is what a word asks for. */
  asks?: string;
  /** Which form the last word of `fix` is («sg.ine», «pres.sg1»), and the word itself. */
  form?: { lemma: string; tag: string };
  /** What the written form says instead, when it says another thing; absent when it is only not yet right. */
  other?: OtherReading;
}

export interface TextCheckNote {
  id: string; rule: CheckRule; title_uk: string; why_uk: string; examples: { fi: string; uk: string }[]; family: string | null;
  /** For «word-choice»: the difference between the two words, by the dictionary form of the right one. */
  words?: Readonly<Record<string, string>>;
}

export function validateTextCheckNote(x: unknown): x is TextCheckNote {
  const c = x as TextCheckNote;
  return Boolean(c) && c.id === `check-${c.rule}` && (CHECK_RULES as readonly string[]).includes(c.rule)
    && [c.title_uk, c.why_uk].every(t => typeof t === "string" && t.trim().length > 0) && (c.family === null || typeof c.family === "string")
    && Array.isArray(c.examples) && c.examples.length > 0 && c.examples.every(e => Boolean(e?.fi?.trim()) && Boolean(e?.uk?.trim()))
    && (c.words === undefined || Object.values(c.words).every(t => typeof t === "string" && t.trim().length > 0))
    && (!/\{need\}/.test(c.why_uk) || c.rule === "government");
}

export interface TextCheckGroups {
  /** Places the program is sure about: grammar and spelling, in the order of the text. */
  places: CheckFinding[];
  /** Relaxed forms: fine to a friend, not in a formal text. */
  tone: CheckFinding[];
  /** Places where the reader may lose the thought: a question each, in the order of the text. */
  links: CheckFinding[];
  /** Words no list has, or whose nearest word is far: only a question to the learner. */
  doubts: CheckFinding[];
  /** Places where another form of the same word usually stands in such a sentence (finnishFormGuess.ts): a question, no reason known. */
  usual: CheckFinding[];
}
export function groupFindings(findings: readonly CheckFinding[]): TextCheckGroups {
  return { places: findings.filter(f => f.sure && f.layer !== "tone" && f.layer !== "link"), tone: findings.filter(f => f.sure && f.layer === "tone"), links: findings.filter(f => f.layer === "link"), doubts: findings.filter(f => !f.sure && f.layer !== "link" && f.rule !== "usual-form"), usual: findings.filter(f => f.rule === "usual-form") };
}
/** The text cut at the findings, so that a screen can mark each place: every character of the text is in exactly one piece. */
export function cutText(text: string, findings: readonly CheckFinding[]): { text: string; finding: CheckFinding | null }[] {
  const out: { text: string; finding: CheckFinding | null }[] = [];
  let at = 0;
  for (const f of [...findings].sort((a, b) => a.start - b.start)) {
    if (f.start < at) continue;
    if (f.start > at) out.push({ text: text.slice(at, f.start), finding: null });
    out.push({ text: text.slice(f.start, f.end), finding: f }); at = f.end;
  }
  if (at < text.length) out.push({ text: text.slice(at), finding: null });
  return out;
}
/** The sentence around a place, for a row that stands apart from the text. */
export function placeInSentence(text: string, f: Pick<CheckFinding, "start" | "end">): { before: string; after: string } {
  let a = f.start; while (a > 0 && !/[.!?\n]/.test(text[a - 1]!)) a--;
  let b = f.end; while (b < text.length && !/[.!?\n]/.test(text[b]!)) b++;
  return { before: text.slice(a, f.start).trimStart(), after: text.slice(f.end, Math.min(text.length, b + 1)).trimEnd() };
}

const CASES: Readonly<Record<string, string>> = { nom: "основна форма", gen: "генітив, -n", par: "партитив, -a/-ä або -ta/-tä", ine: "«де? у чому?», -ssa/-ssä", ela: "«звідки? про що?», -sta/-stä", ill: "«куди? у що?», наприклад -oon, -iin, -seen",
  ade: "«на чому? чим?», -lla/-llä", abl: "аблатив, -lta/-ltä", all: "«кому? на що?», -lle", ess: "«ким? як хто?», -na/-nä", tra: "«ким стати? якою мовою?», -ksi" };
/** «{need}»: the case a word asks for, said through its question and its ending. */
export const caseUk = (c: string): string => CASES[c] ?? c;
const PERSONS: Readonly<Record<string, string>> = { sg1: "«я»", sg2: "«ти»", sg3: "«він, вона»", pl1: "«ми»", pl2: "«ви»", pl3: "«вони»" };
/** What form the right word is in, for the line «від kauppa: «куди?», наприклад -oon»; null when there is nothing useful to say. */
export function formUk(f: CheckFinding["form"]): string | null {
  if (!f) return null;
  const [a, b] = f.tag.split(".") as [string, string | undefined];
  if (/^(sg|pl)$/.test(a) && b && CASES[b]) return `${CASES[b]}${a === "pl" ? ", множина" : ""}`;
  if (f.tag === "inf1") return "основна форма дієслова";
  if (f.tag === "inf3.ill") return "форма на -maan/-mään";
  if (b === "neg") return "форма після заперечення";
  if (b === "pass") return a === "past" ? "пасив, минулий час" : "пасив";
  const when = { pres: "теперішній час", past: "минулий час", cond: "«би», -isi-" }[a];
  if (when && b && PERSONS[b]) return `${when}, ${PERSONS[b]}`;
  return a === "imp" ? "прохання чи наказ" : null;
}
/** The explanation of one finding: the word it is about and the case that word asks for are put into the card's text. */
export const whyUk = (note: Pick<TextCheckNote, "why_uk" | "words">, f: CheckFinding): string =>
  note.words?.[f.lemma ?? ""] ?? (f.asks ? note.why_uk.replace("{need}", caseUk(f.asks)) : note.why_uk.replace(": {need}", "")).replace("{lemma}", f.lemma ?? f.fragment);
const ASKED: Readonly<Record<PlaceQuestion, string>> = { where: "«де?»", from: "«звідки?»", to: "«куди?»" };
/** What the written form says instead of the thought (R04-T04), in one sentence. */
export const otherUk = (o: OtherReading): string => o.kind === "place" ? `Ця форма відповідає на питання ${ASKED[o.said]}, а тут потрібне ${ASKED[o.needed]}.`
  : o.kind === "whom" ? (o.said === "about" ? "Ця форма каже «про кого?», а тут потрібне «кому?»." : "Ця форма каже «від кого?», а тут потрібне «кому?».")
  : o.kind === "doer" ? "Так виходить, що це зробила сама річ." : o.kind === "like" ? "Слово «kuin» означає «схожий на», а не «у ролі»." : "Так виходить «я є», а не «у мене є».";
/** An example on ANOTHER word than the learner's own, and without the right form itself: that one stays behind the tap. */
export function noteExample(note: TextCheckNote, f: Pick<CheckFinding, "fragment" | "lemma"> & { fix?: string | null }): TextCheckNote["examples"][number] | null {
  const stem = (s: string) => new Set((s.toLocaleLowerCase("fi-FI").match(/\p{L}{4,}/gu) ?? []).map(w => w.slice(0, 4)));
  const own = stem(`${f.fragment} ${f.lemma ?? ""}`), words = (s: string) => s.toLocaleLowerCase("fi-FI").match(/\p{L}{4,}/gu) ?? [], right = new Set(words(f.fix ?? ""));
  return note.examples.find(e => ![...stem(e.fi)].some(w => own.has(w)) && !words(e.fi).some(w => right.has(w))) ?? null;
}

/** Which forms to practise after this place: a misbuilt verb form leads to the verbs, not to the nouns. */
export const noteFamily = (note: Pick<TextCheckNote, "family">, f: Pick<CheckFinding, "form">): string | null =>
  note.family === "nominals" && f.form && !/^(sg|pl)\./.test(f.form.tag) ? "verbs" : note.family;

export type PlaceState = "open" | "changed" | "fixed";
/**
 * After the learner edited the text and it was checked again: is each place still there? «fixed» only when the new text has the
 * right form that the first one did not; «changed» says no more than that the same place is not found any longer, and only of a
 * text that is nearly as long as the first one: a rewrite just begun has not changed what it has not reached.
 */
export function placeStates(places: readonly CheckFinding[], before: string, now: string, again: readonly CheckFinding[]): PlaceState[] {
  const left = again.map(f => `${f.rule}|${f.fragment.toLocaleLowerCase("fi-FI")}`), times = (t: string, w: string) => t.toLocaleLowerCase("fi-FI").split(w.toLocaleLowerCase("fi-FI")).length - 1;
  const words = (t: string) => t.split(/\s+/).filter(Boolean).length, short = words(now) < 0.6 * words(before);
  return places.map(f => {
    const at = left.indexOf(`${f.rule}|${f.fragment.toLocaleLowerCase("fi-FI")}`);
    if (at >= 0) { left.splice(at, 1); return "open"; }
    if (now === before) return "open";
    return [f.fix, f.or].some(w => w && times(now, w) > times(before, w)) ? "fixed" : short ? "open" : "changed";
  });
}

/** A slip of the finger in two texts is no pattern of the learner's Finnish; a missing dot or a lost long sound is. */
const NO_PATTERN: ReadonlySet<CheckRule> = new Set(["word-spelling", "word-unknown", "repeat", "sentence-start"]);
/** A kind of place the breakdown found in several of the latest unaided texts: how many of them, and the last one with its right form. */
export interface CheckRepeat { rule: CheckRule; texts: number; latest: CheckFinding }
/**
 * The same kind of place in two or more texts (error-bottleneck-deliberate). `texts`: the findings of each text, oldest first.
 * It counts texts, not places, and says nothing of what these rules cannot see.
 */
export function checkRepeats(texts: readonly (readonly CheckFinding[])[], least = 2): CheckRepeat[] {
  const seen = new Map<CheckRule, CheckRepeat>();
  for (const found of texts) {
    const last = new Map<CheckRule, CheckFinding>();
    for (const f of groupFindings(found).places) if (!NO_PATTERN.has(f.rule)) last.set(f.rule, f);
    for (const [rule, f] of last) seen.set(rule, { rule, texts: (seen.get(rule)?.texts ?? 0) + 1, latest: f });
  }
  return [...seen.values()].filter(r => r.texts >= least).sort((a, b) => b.texts - a.texts || CHECK_RULES.indexOf(a.rule) - CHECK_RULES.indexOf(b.rule));
}
