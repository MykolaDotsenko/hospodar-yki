/**
 * How the thoughts of the learner's own text hold together (R04-T02, writing-revision, prompted-self-repair). The published YKI
 * criteria look at this apart from the forms: at level 3 the text is fairly coherent, at level 4 different means show how the
 * thoughts are related.
 *
 * What does NOT work was measured first: «no joining word between two sentences» stood as often in well connected simple texts
 * (15 in 12) and in rich ones (14 in 12) as in texts with real gaps (12 in 12, two of them on a gap). Good Finnish joins thoughts
 * by order, by a pronoun or by the same word again. So nothing here counts joining words, and short plain sentences are never
 * named. The rules speak only of places where the text itself promises, points or piles up:
 *  - a word that points at someone or somewhere the text has not named, or at one of two people;
 *  - a promised number of reasons that does not come; «vaikka …, mutta …»; one joining word again and again;
 *  - a request or a refusal in a message without a word about why.
 * Whether a thought is missing only a reader can say: the screen lets the learner read as one and mark the place.
 */
import { finite, nominal, some, tokens, type Tok } from "./finnishCheckBase.ts";
import type { FinnishLexicon } from "./finnishLexicon.ts";
import type { CheckFinding, CheckRule } from "./textCheckNotes.ts";

const list = (s: string): ReadonlySet<string> => new Set(s.trim().split(/\s+/));
const REASONS = list(`koska sillä siksi joten vuoksi takia ansiosta syy syynä syystä syitä nimittäin jos kun jotta että siis varten sairas kipeä kiire flunssa kuume rikki valitettavasti
 päättyy loppuu ongelma vika`);
const COUNT: Readonly<Record<string, number>> = { kaksi: 2, kolme: 3, neljä: 4, kahta: 2, kolmea: 3 };
const PROMISED = /^(syytä|etua|haittaa|asiaa|hyötyä|puolta|ehdotusta|kysymystä|ongelmaa|toivetta|vaihtoehtoa|tapaa)$/;
const PLACE_CASE = /^(sg|pl)\.(ine|ela|ill|ade|abl|all)$/;
const SHE = /^(hän|hänen|häntä|hänellä|hänelle|häneltä|hänestä)$/;
const ASKS = /^(haluan|haluaisin|haluamme|haluaisimme|tarvitsen|tarvitsemme|tarvitsisin|voitko|voisitko|voitteko|voisitteko|pyydän|pyytäisin|toivoisin)$/;

interface Sent { t: Tok[]; start: number; end: number; q: boolean }
function sentences(t: readonly Tok[]): Sent[] {
  const out: Tok[][] = [];
  for (const k of t) if (k.first || out.length === 0) out.push([k]); else out.at(-1)!.push(k);
  return out.map(s => ({ t: s, start: s[0]!.start, end: s.at(-1)!.end, q: /^[^\n]*\?/.test(s.at(-1)!.after) }));
}
/** Places of the own text that promise, point or pile up; each is worded as a question, never as a mistake. */
export function linkFindings(text: string, lex: FinnishLexicon): CheckFinding[] {
  const t = tokens(text, lex), ss = sentences(t), out: CheckFinding[] = [];
  const put = (rule: CheckRule, start: number, end: number, lemma?: string) => out.push({ rule, layer: "link", start, end, fragment: text.slice(start, end), sure: true, fix: null, ...(lemma ? { lemma } : {}) });
  const someone = (x: Tok) => /^\p{Lu}/u.test(x.text) && (lex.isPerson(x.low) || x.r.some(r => lex.isPerson(r.lemma))) || x.r.some(r => r.cls === "noun" && /^(äiti|isä|poika|tytär|sisko|veli|mies|vaimo|lääkäri|opettaja|naapuri|pomo|esimies|kollega|työkaveri|lapsi|mummo|vaari|ystävä|kaveri|johtaja|hoitaja|tyttö|serkku|täti|setä|anoppi|appi|asiakas|myyjä|kuljettaja|vuokranantaja|isännöitsijä|nainen|ihminen|valmentaja|ohjaaja|vieras)$/.test(r.lemma));
  // hän: is there anyone it can mean, and is it only one?
  for (const [i, k] of t.entries()) if (SHE.test(k.low)) {
    if (!t.slice(0, i).some(x => someone(x) || (x.cap && !x.first) || x.low === "joku" || x.low === "kuka" || x.r.some(r => /(ja|jä)$/.test(r.lemma) && r.cls === "noun"))) put("link-who", k.start, k.end);
    break;
  }
  // two people just named, then «hän»: «Puhuin Marin ja hänen siskonsa kanssa. Hän sanoi», «poika kävi Artemin luona, ja hän rikkoi»
  const people = (ks: readonly Tok[]) => ks.filter((x, n) => someone(x) && some(x, r => /^sg\./.test(r.tag) || lex.isPerson(r.lemma)) && !(n > 0 && someone(ks[n - 1]!) && near(ks[n - 1]!, x)));
  for (const [i, s] of ss.entries()) {
    const at = s.t.findIndex(k => k.low === "hän"); if (at < 0) continue;
    const k = s.t[at]!, two = at === 0 ? (() => { const who = people(ss[i - 1]?.t ?? []); return who.length === 2 && ss[i - 1]!.t.slice(ss[i - 1]!.t.indexOf(who[0]!) + 1, ss[i - 1]!.t.indexOf(who[1]!)).some(x => x.low === "ja"); })()
      : s.t[at - 1]!.low === "ja" && people(s.t.slice(0, at)).length === 2;
    if (two) put("link-which", k.start, k.end);
  }
  for (const [i, k] of t.entries()) if (/^(siellä|sieltä|sinne)$/.test(k.low)) {
    const place = t.slice(0, i).concat(t.slice(i + 1, i + 3)).some(x => some(x, r => PLACE_CASE.test(r.tag) && (r.cls === "noun" || lex.names.has(r.lemma))) || (x.cap && !x.first) || some(x, r => nominal(r) && r.cls === "noun"));
    if (!place) put("link-where", k.start, k.end);
    break;
  }
  // «on kaksi syytä.» and only one of them
  for (const [i, k] of t.entries()) if (COUNT[k.low] && t[i + 1] && PROMISED.test(t[i + 1]!.low)) {
    const at = ss.findIndex(s => s.t.includes(k)), last = ss[at]!.t.at(-1) === t[i + 1], rest = ss.slice(at + 1).filter(s => s.t.length > 2).length + (/:/.test(ss[at]!.t.at(-1)!.after) ? 1 : 0);
    if (last && rest < COUNT[k.low]!) put("link-promise", k.start, t[i + 1]!.end);
  }
  for (const s of ss) {
    if (s.t[0]!.low === "vaikka") { const m = s.t.find(k => k.low === "mutta" && /,/.test(k.gap)); if (m) put("link-double", s.start, m.end); }
    const because = s.t.filter(k => k.low === "koska"); if (because.length >= 2) put("link-koska", because[0]!.start, because[1]!.end);
    // «… ja … ja … ja …»: whole clauses strung together, not a list of things
    const ands = s.t.filter((k, n) => k.low === "ja" && s.t.slice(n + 1, n + 5).some(x => x.r.length > 0 && x.r.every(r => finite(r) || r.cls === "neg")) && s.t.slice(0, n).some(x => some(x, r => finite(r))));
    if (ands.length >= 3) put("link-ja", ands[0]!.start, ands[0]!.end);
  }
  const heads = new Map<string, Tok[]>();
  for (const s of ss) { const h = s.t[0]!.low === "ja" && s.t[1]?.low === "sitten" ? s.t[1]! : s.t[0]!; if (/^(ja|sitten|mutta|koska|siksi|lisäksi)$/.test(h.low)) heads.set(h.low, [...heads.get(h.low) ?? [], h]); }
  for (const [w, at] of heads) if (at.length >= 3) put("link-same", at[1]!.start, at[1]!.end, w);
  // a request without a word about why, in a message of a few sentences
  const ask = t.find(k => ASKS.test(k.low)), low = new Set(t.map(k => k.low));
  if (ask && /^\s*(hei|moi|moikka|hyvä|hyvää|terve|arvoisa|tervehdys)/i.test(text) && ![...REASONS].some(r => low.has(r))) { const s = ss.find(x => x.t.includes(ask))!; put("link-why", s.start, s.end); }
  return out.sort((a, b) => a.start - b.start);
}
const near = (a: Tok, b: Tok) => /^\s+$/.test(a.after) && !b.first;
