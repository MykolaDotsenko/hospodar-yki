/**
 * Finnish numbers and clock times as they are said (yki-constructive-alignment, evidence-guided-listening): «kaksikymmentäneljä»,
 * «puoli neljä», «kymmentä vaille kuusi». Two uses: a key of «Коротко на слух» is checked against the words of its own
 * recording, and a learner who writes the number as a word is not called wrong.
 */
const ONES = ["nolla", "yksi", "kaksi", "kolme", "neljä", "viisi", "kuusi", "seitsemän", "kahdeksan", "yhdeksän"] as const;

/** The number as one written word, 0–999 999. */
export function numberFi(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 999_999) throw new RangeError("Not a number this can say");
  if (n < 10) return ONES[n]!;
  if (n === 10) return "kymmenen";
  if (n < 20) return `${ONES[n - 10]}toista`;
  if (n < 100) return `${ONES[Math.floor(n / 10)]}kymmentä${n % 10 ? ONES[n % 10] : ""}`;
  if (n < 1000) { const h = Math.floor(n / 100); return `${h === 1 ? "sata" : `${ONES[h]}sataa`}${n % 100 ? numberFi(n % 100) : ""}`; }
  const t = Math.floor(n / 1000);
  return `${t === 1 ? "tuhat" : `${numberFi(t)}tuhatta`}${n % 1000 ? numberFi(n % 1000) : ""}`;
}
const WORDS: ReadonlyMap<string, number> = new Map(Array.from({ length: 1000 }, (_, n) => [numberFi(n), n]));
/** What one word says, or null: whole words only, so «kuusikko» is no six. */
export function readNumberFi(word: string): number | null {
  const w = word.normalize("NFC").toLocaleLowerCase("fi").trim();
  const small = WORDS.get(w);
  if (small !== undefined) return small;
  const m = /^(.*?)(?:tuhatta|tuhat)(.*)$/.exec(w);
  if (!m) return null;
  const high = m[1] ? WORDS.get(m[1]) : 1, low = m[2] ? WORDS.get(m[2]) : 0;
  return high !== undefined && low !== undefined ? high * 1000 + low : null;
}
/** Every number said in a text, in order; the genitive and the minutes' partitive («viittä», «kymmentä») count too. */
const FORMS: Readonly<Record<string, number>> = { viittä: 5, kymmentä: 10, varttia: 15, kahtakymmentä: 20, kahtakymmentäviittä: 25 };
export function numbersSaidFi(text: string): number[] {
  return (text.normalize("NFC").toLocaleLowerCase("fi").match(/[a-zäöå]+/g) ?? []).flatMap(w => { const n = readNumberFi(w) ?? FORMS[w]; return n === undefined ? [] : [n]; });
}
export interface ClockTime { hour: number; minute: number }
/** The clock time said in a phrase: «puoli neljä» 3.30, «varttia vaille kuusi» 5.45, «kaksikymmentä yli kolme» 3.20, «neljätoista kolmekymmentäviisi» 14.35, «kello seitsemän» 7.00. */
export function timeSaidFi(phrase: string): ClockTime | null {
  const words = phrase.normalize("NFC").toLocaleLowerCase("fi").match(/[a-zäöå]+/g) ?? [];
  const num = (w: string | undefined): number | null => w === undefined ? null : readNumberFi(w) ?? FORMS[w] ?? null;
  const hour = (h: number | null): h is number => h !== null && h >= 0 && h <= 24;
  const back = (h: number) => (h === 0 ? 23 : h === 1 ? 12 : h - 1);
  for (let i = 0; i < words.length; i++) {
    const a = num(words[i]), next = num(words[i + 1]);
    if (words[i] === "puoli" && hour(next)) return { hour: back(next), minute: 30 };
    if (a !== null && a > 0 && a < 30 && (words[i + 1] === "yli" || words[i + 1] === "vaille")) {
      const h = num(words[i + 2]);
      if (hour(h)) return words[i + 1] === "yli" ? { hour: h, minute: a } : { hour: back(h), minute: 60 - a };
    }
    // «neljätoista nolla viisi» is 14.05
    if (hour(a) && next === 0 && (num(words[i + 2]) ?? 0) > 0 && num(words[i + 2])! < 10) return { hour: a, minute: num(words[i + 2])! };
    if (hour(a) && next !== null && next >= 10 && next < 60) return { hour: a, minute: next };
    if (hour(a)) return { hour: a, minute: 0 };
  }
  return null;
}
