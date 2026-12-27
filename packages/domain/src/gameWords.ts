/**
 * Reading a learner's Finnish command in a game (gamification, task-based, contrast-uk-fi; SENS-09, IV2-06): small closed word lists
 * with every form written out, no model and no network. The listener in the game behaves like a patient person: a slip that
 * leaves the meaning clear is acted on and named afterwards (`notes`); a slip that changes the meaning — «where» instead of
 * «where to» — is asked about in Finnish and nothing moves (`Ask`). Nobody is graded here: the map or the room shows what the
 * sentence did.
 */
export type NounCase = "nom" | "gen" | "par" | "ine" | "ela" | "ill" | "ade" | "abl" | "all";
export type NounForms = Readonly<Record<NounCase, string>>;
export const NOUN_CASES: readonly NounCase[] = ["nom", "gen", "par", "ine", "ela", "ill", "ade", "abl", "all"];
/** «kauppa kaupan kauppaa …» in the order of NOUN_CASES. */
export const forms = (row: string): NounForms => {
  const f = row.split(" ");
  if (f.length !== NOUN_CASES.length) throw new Error(`Nine forms needed: ${row}`);
  return Object.fromEntries(NOUN_CASES.map((c, i) => [c, f[i]!])) as unknown as NounForms;
};

/** A slip that did not change what was asked for: the listener acted, and the form is named afterwards. */
export interface CommandNote { said: string; better: string; why_uk: string }
/** The listener could not act: what it says in Finnish, and what to look at, in Ukrainian. */
export interface CommandAsk { reply_fi: string; reply_uk: string; look_uk: string }

const single = (s: string) => s.replace(/(.)\1+/gu, "$1");
const flat = (s: string) => s.replaceAll("ä", "a").replaceAll("ö", "o");
/** One letter wrong, missing or too many. */
export function nearly(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const x = a.slice(i), y = b.slice(i);
  return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y;
}
/** Common words that are close to a form of the game but mean something else: named as unknown, never «corrected». */
const OTHER_WORDS = new Set("hieno kuuma kuuro mukava parka vaino keitä pullo pullon pulloa kanssa kotona kotiin koska paljonko kovasti kaikki kaikkien tuolla tuolta tuolle siksi usein pieni pienen keittiö keittiöön tuoli tuolin tuolille lamput kirjat laukut pallot kukat kissat kellot kirje kirjeen kadulta matka matkalla satu satula koira koiran kauppias".split(" "));
/** A dictionary form where only one of its forms can be meant. */
const ONLY_FORM: Readonly<Record<string, [string, string]>> = { suora: ["suoraan", "іти прямо — suoraan"] };
/** The learner's words, each as a known form when it is one or is nearly one. */
export interface CommandToken { said: string; word: string | null }
export interface TokenRules {
  /** Another way to say the same, spoken forms first of all («onks», «kahvii»): understood without a word about it. */ alias?: (said: string) => string | undefined;
  /** Words that only count when written exactly: names, and words that are near something else. */ exact?: ReadonlySet<string>;
  /** Several forms are equally near: the one that is meant, when all of them belong to one word. */ pick?: (near: readonly string[], before: readonly CommandToken[], said: string) => string | null;
}
export function readTokens(text: string, known: ReadonlySet<string>, rules: TokenRules = {}): { tokens: CommandToken[]; notes: CommandNote[] } {
  const notes: CommandNote[] = [];
  const tokens: CommandToken[] = [];
  const read = (said: string): CommandToken => {
    if (known.has(said)) return { said, word: said };
    const same = rules.alias?.(said);
    if (same !== undefined) return { said, word: same };
    const only = Object.hasOwn(ONLY_FORM, said) ? ONLY_FORM[said]! : null;
    if (only && known.has(only[0])) { notes.push({ said, better: only[0], why_uk: only[1] }); return { said, word: only[0] }; }
    const dots = [...known].filter(k => flat(k) === flat(said)), all = dots.length > 0 ? dots : said.length >= 5 && !OTHER_WORDS.has(said) ? [...known].filter(k => k.length >= 5 && nearly(k, said) && !rules.exact?.has(k)) : [];
    // «munkia»: one letter instead of two is the likeliest slip of all
    const twice = all.length > 1 ? all.filter(k => single(k) === single(said)) : [];
    const one = twice.length === 1 ? twice[0]! : all.length > 1 ? rules.pick?.(all, tokens, said) ?? null : null, near = one ? [one] : all;
    // two forms equally near («oikeallx») mean different things: then nothing is guessed
    if (near.length !== 1) return { said, word: null };
    notes.push({ said, better: near[0]!, why_uk: dots.length > 0 ? "крапки над літерами" : "написання" });
    return { said, word: near[0]! };
  };
  for (const said of text.toLocaleLowerCase("fi-FI").match(/[\p{L}\d]+(?:-[\p{L}]+)*/gu) ?? []) tokens.push(read(said));
  return { tokens, notes };
}
/** The sentence of a longer message, each with its own words; «ja», «sitten» and a comma may start the next command. */
export const sentencesOf = (text: string): string[] => text.split(/[.!?;\n]+/).map(s => s.trim()).filter(Boolean);

/**
 * What of a message was not done yet, from the words that were asked about on: the learner mends them instead of typing all
 * of it again. Nothing when everything was done or when the words were done halfway.
 */
export function leftToSay(text: string, steps: readonly { said: string; ask: CommandAsk | null; path?: readonly unknown[] }[]): string {
  const at = steps.findIndex(s => s.ask), stuck = steps[at];
  if (!stuck || (stuck.path?.length ?? 0) > 0) return "";
  let from = 0, start = -1;
  for (const s of steps.slice(0, at + 1)) {
    const words = s.said.match(/[\p{L}\d-]+/gu) ?? [], m = words.length > 0 ? new RegExp(`(?<![\\p{L}\\d])${words.join("[^\\p{L}\\d]+")}(?![\\p{L}\\d])`, "iu").exec(text.slice(from)) : null;
    if (!m) return "";
    start = from + m.index; from = start + m[0].length;
  }
  return text.slice(start).trim();
}
export const unknownWord = (said: string): CommandAsk => ({ reply_fi: `Anteeksi, mitä ”${said}” tarkoittaa?`, reply_uk: "Перепрошую, що означає це слово?",
  look_uk: "У цій грі такого слова не знають. Перевір написання або скажи простіше." });
export const CALM_WORDS = "kiitos ole hyvä nyt sitten ensin vielä vain taas uudelleen lopuksi seuraavaksi hei moi no niin myös heti sen jälkeen paljon oikein aina noin kiltti ihan siis eli".split(" ");

/** A small seeded sequence: the same number gives the same new task (after a reload too). */
export function seeded(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const mixed = <T,>(xs: readonly T[], next: () => number): T[] => {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [out[i], out[j]] = [out[j]!, out[i]!]; }
  return out;
};
