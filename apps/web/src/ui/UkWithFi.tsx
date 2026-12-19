import { Fragment, type ReactNode } from "react";

/**
 * Ukrainian prose from content that quotes Finnish — «monta päivää», or one Finnish term in brackets, «(ilmoitustaulu)» —
 * with exactly those parts marked `lang="fi"` (WCAG 2.2 SC 3.1.2 Language of Parts): a screen reader switches to a Finnish
 * voice and Finlandica applies. Nothing else is guessed: a quote with any Cyrillic stays Ukrainian, and brackets count only
 * for one or two lower-case words (a Finnish term), never for names, abbreviations or a sentence.
 */
const PART = /«([^«»]+)»|\(([a-zäöå][a-zäöå-]{2,}(?: [a-zäöå][a-zäöå-]{2,})?)\)/g;
const CYRILLIC = /[\u0400-\u04FF]/;
const LATIN = /[a-zäöå]/i;

export function ukWithFiParts(text: string): Array<{ text: string; fi: boolean }> {
  const out: Array<{ text: string; fi: boolean }> = [];
  let last = 0;
  for (const m of text.matchAll(PART)) {
    const quoted = m[1], term = m[2];
    if (quoted !== undefined && (CYRILLIC.test(quoted) || !LATIN.test(quoted))) continue;
    const open = quoted !== undefined ? "«" : "(", close = quoted !== undefined ? "»" : ")";
    out.push({ text: text.slice(last, m.index) + open, fi: false }, { text: (quoted ?? term)!, fi: true });
    last = m.index! + m[0].length;
    out.push({ text: close, fi: false });
  }
  out.push({ text: text.slice(last), fi: false });
  // merge neighbours of the same language, drop empties
  return out.filter(p => p.text).reduce<Array<{ text: string; fi: boolean }>>((acc, p) => {
    const prev = acc[acc.length - 1];
    if (prev && prev.fi === p.fi && !p.fi) prev.text += p.text; else acc.push({ ...p });
    return acc;
  }, []);
}

export function UkWithFi({ text }: { text: string | null | undefined }): ReactNode {
  if (!text) return null;
  return <>{ukWithFiParts(text).map((p, i) => p.fi ? <span key={i} lang="fi">{p.text}</span> : <Fragment key={i}>{p.text}</Fragment>)}</>;
}
