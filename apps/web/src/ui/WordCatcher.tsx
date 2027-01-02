import { useEffect, useRef, useState } from "react";
import { selectableWord, sentenceAround, wordKey, type StudyWord } from "@hospodar/domain";
import { entryInput, lookUpMet } from "../content/lexicon.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import type { WordStore } from "../storage/wordStore.ts";

/** What the learner selected: the word as it stands in the text and the sentence around it. */
interface Caught { word: string; sentence: string }
const BLOCK = "p, li, dd, dt, td, th, blockquote, figcaption, legend, label, h1, h2, h3";
const letter = (ch: string | undefined) => ch !== undefined && /[\p{L}\d]/u.test(ch);

/** The Finnish text of a range as it is read: without the Ukrainian notes inside it and what only a screen reader hears. */
function finnishText(range: Range): string {
  const part = range.cloneContents();
  for (const el of part.querySelectorAll('[lang]:not([lang^="fi"]), .visually-hidden')) el.remove();
  return part.textContent ?? "";
}
/** The Finnish word under the selection, or null: nothing selected, a field, Ukrainian text, or more than a few words. */
export function caughtWord(selection: Selection | null): Caught | null {
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;
  const range = selection.getRangeAt(0), node = range.commonAncestorContainer;
  const el = node instanceof Element ? node : node.parentElement;
  const finnish = el?.closest<HTMLElement>("[lang]");
  if (!el || !finnish || !finnish.lang.toLowerCase().startsWith("fi") || !el.closest("#main") || el.closest("input, textarea, select, [contenteditable]")) return null;
  // one line or paragraph of that text; a selection across paragraphs has no sentence of its own
  const inner = el.closest<HTMLElement>(BLOCK), block = inner && (finnish.contains(inner) || inner.contains(finnish)) ? (finnish.contains(inner) ? inner : finnish) : finnish;
  const all = document.createRange(); all.selectNodeContents(block);
  const text = finnishText(all);
  if (!block.contains(range.startContainer)) return null;
  const before = document.createRange(); before.selectNodeContents(block); before.setEnd(range.startContainer, range.startOffset);
  let start = finnishText(before).length, end = start + finnishText(range).length;
  while (start < end && !letter(text[start])) start++;
  while (end > start && !letter(text[end - 1])) end--;
  while (start > 0 && letter(text[start - 1])) start--;                     // a half-selected word is the whole word
  while (letter(text[end])) end++;
  const word = selectableWord(text.slice(start, end));
  if (!word) return null;
  const sentence = sentenceAround(text, start, end);
  // a task's sentence with a gap is not an example of anything yet; a word alone (a heading, an option) has no sentence
  return { word, sentence: /_{2,}|＿/.test(sentence) || wordKey(sentence) === wordKey(word) ? "" : sentence };
}

/**
 * The dictionary form of a caught word and its meaning, when the form can be one word only («taloissa» → talo): a card for a
 * form alone would teach «у будинках» as a word of its own. Read on the device within a moment, else the word stays as met.
 */
const BASE_WAIT = 1500;
async function baseOf(word: string): Promise<{ fi: string; uk: string } | null> {
  if (!/^\p{L}+$/u.test(word)) return null;
  const read = async () => {
    const [{ lookWords }, { meaningOf, onlyWord }] = await Promise.all([import("../check/textCheck.ts"), import("../content/wordLook.ts")]);
    const one = onlyWord((await lookWords([word]))[0]!);
    return one && { fi: one.lemma, uk: meaningOf(one.lemma)?.uk ?? "" };
  };
  return Promise.race([read().catch(() => null), new Promise<null>(r => setTimeout(r, BASE_WAIT, null))]);
}

/**
 * «Додати в словник» on any LEARN screen: select a Finnish word, one tap saves it with its sentence. The meaning is NOT
 * shown here, even when the app knows it — in the middle of a task it would be a hint before the own first answer
 * (LE-01). Never in the exam, the delayed checks or the starting diagnostic (App decides where it is mounted).
 */
export function WordCatcher({ store, words, from, onAdded }: { store: WordStore; words: readonly StudyWord[]; from: string; onAdded: () => Promise<void> }) {
  const [caught, setCaught] = useState<Caught | null>(null);
  const [said, setSaid] = useState<{ text: string; error?: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    const changed = () => {
      clearTimeout(timer.current);
      // a phone drops the selection on the way to the button: the word stays offered for a moment
      timer.current = setTimeout(() => { const c = caughtWord(getSelection()); setCaught(c); if (c) setSaid(null); }, caughtWord(getSelection()) ? 200 : 700);
    };
    document.addEventListener("selectionchange", changed);
    if (caughtWord(getSelection())) changed();                              // this script comes after the screen: a word selected before it still counts
    return () => { document.removeEventListener("selectionchange", changed); clearTimeout(timer.current); };
  }, []);
  useEffect(() => { if (!said || said.error) return; const t = setTimeout(() => setSaid(null), 6000); return () => clearTimeout(t); }, [said]);

  async function add(c: Caught) {
    clearTimeout(timer.current);
    const known = lookUpMet(c.word, c.sentence);
    // the first word of a sentence is not a name because of its capital letter
    const plain = c.sentence.startsWith(c.word) && /^\p{Lu}[^\p{Lu}]*$/u.test(c.word) ? c.word[0]!.toLocaleLowerCase("fi") + c.word.slice(1) : c.word;
    setSaving(true);
    const base = known ? null : await baseOf(plain), fi = known?.fi ?? base?.fi ?? plain;
    if (words.some(w => wordKey(w.fi) === wordKey(fi) || wordKey(w.mark) === wordKey(c.word))) { setSaving(false); setCaught(null); setSaid({ text: "Це слово вже є у твоєму словнику." }); return; }
    try {
      // the sentence is the one the learner met; the app's own translation belongs to its own example only
      const met = c.sentence ? { sentence_fi: c.sentence, mark: c.word, sentence_uk: known?.sentence_fi === c.sentence ? known.sentence_uk : "" } : {};
      await store.add({ ...(known ? entryInput(known) : base ?? { fi }), ...met, from });
      await onAdded();
      const saved = c.sentence ? "Збережено в «Мій словник» разом із реченням." : "Збережено в «Мій словник».";
      setSaid({ text: known || base?.uk ? saved : `${saved} Значення допишеш там.` });
      getSelection()?.removeAllRanges();
    } catch (e) {
      const code = (e as { code?: string }).code;
      setSaid(code === "DUPLICATE" ? { text: "Це слово вже є у твоєму словнику." } : { text: code === "FULL" ? "Словник заповнено: 3000 слів." : writeFailureAdvice(e), error: true });
    }
    setSaving(false); setCaught(null);
  }
  return (
    <div className="catch-bar" data-open={caught || said ? "true" : "false"} data-testid="word-catcher">
      {caught && <p><button type="button" className="btn" disabled={saving} onPointerDown={e => e.preventDefault()} onMouseDown={e => e.preventDefault()} onClick={() => void add(caught)}>
        Додати в словник: <span lang="fi">{caught.word}</span></button></p>}
      <p role="status">{!caught && said ? said.text : ""}{!caught && said?.error && <> <button type="button" className="link-btn" onClick={() => setSaid(null)}>Сховати</button></>}</p>
    </div>
  );
}
