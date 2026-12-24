import { useMemo, useState } from "react";
import { wordKey, type StudyWord } from "@hospodar/domain";
import { entryInput, type LexiconEntry } from "../content/lexicon.ts";
import { countUk } from "../ui/formatUk.ts";
import { Icon } from "../ui/icons.tsx";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { wordErrorUk } from "../ui/wordErrorUk.ts";
import { WordPicture } from "../ui/WordPicture.tsx";
import type { StudyProps } from "./WordStudy.tsx";

const FORMS = ["слово", "слова", "слів"] as const;
export const inDictionary = (words: readonly StudyWord[]) => { const have = new Set(words.map(w => wordKey(w.fi))); return (fi: string) => have.has(wordKey(fi)); };

/** How many words one tap marks: a set a learner can finish in a few minutes. */
const NEXT_WORDS = 8;
/**
 * A list to choose from: the learner marks the words to learn; those already in the dictionary stay marked.
 * `start` = marked from the beginning (words the learner has just said they do not know). `onward` = what comes after this
 * list (the next round of a check): the main button once there is nothing left to add.
 */
export function WordSet({ title, eyebrow = "Готовий набір", lead, groups: all, words, store, onWords, back, onLearn, start = [], onward }: StudyProps & {
  title: string; eyebrow?: string; lead: string; groups: { title: string; entries: LexiconEntry[] }[]; back: { label: string; go: () => void }; onLearn: () => void;
  start?: readonly string[]; onward?: { label: string; go: () => void } | null;
}) {
  const have = useMemo(() => inDictionary(words), [words]), groups = all.filter(g => g.entries.length > 0), set = groups.flatMap(g => g.entries);
  const [picked, setPicked] = useState<readonly string[]>(start);
  const [state, setState] = useState<{ kind: "idle" | "saving" } | { kind: "saved"; n: number } | { kind: "error"; text: string }>({ kind: "idle" });
  /** The next few words of a group that are not in the dictionary yet: one tap instead of eight. */
  const nextOf = (g: { entries: LexiconEntry[] }) => g.entries.filter(e => !have(e.fi) && !picked.includes(e.ref)).slice(0, NEXT_WORDS);
  const pickNext = (g: { entries: LexiconEntry[] }) => { setPicked(p => [...p, ...nextOf(g).map(e => e.ref)]); setState({ kind: "idle" }); };
  const toggle = (ref: string) => { setPicked(p => p.includes(ref) ? p.filter(x => x !== ref) : [...p, ref]); setState({ kind: "idle" }); };
  async function add() {
    setState({ kind: "saving" });
    try { const r = await store.addMany(set.filter(e => picked.includes(e.ref)).map(entryInput)); await onWords(); setPicked([]); setState({ kind: "saved", n: r.added }); }
    catch (e) { setState({ kind: "error", text: wordErrorUk(e) }); }
  }
  const saved = state.kind === "saved", idle = onward && !saved && picked.length === 0;
  return (
    <section className="panel" aria-labelledby="wset-title">
      <Eyebrow accent="reading">{eyebrow}</Eyebrow>
      <h1 id="wset-title" tabIndex={-1}>{title}</h1>
      <p>{lead}</p>
      {groups.map((g, i) => <details key={g.title} className="part-rest" open={i === 0}>
      <summary><span>{g.title} · {g.entries.length}</span></summary>
      {nextOf(g).length > 1 && <div className="actions"><button type="button" className="btn secondary" disabled={state.kind === "saving"} onClick={() => pickNext(g)}>Позначити наступні {nextOf(g).length}</button></div>}
      <ul className="word-set" aria-label={g.title}>
        {g.entries.map(e => { const mine = have(e.fi); return (
          <li key={e.ref}><label className="radio"><input type="checkbox" checked={mine || picked.includes(e.ref)} disabled={mine || state.kind === "saving"} onChange={() => toggle(e.ref)} />
            <span><strong lang="fi">{e.fi}</strong> — {e.uk}{mine && <span className="muted"> · у словнику</span>}<br /><small lang="fi">{e.sentence_fi}</small></span>
            <WordPicture word={{ key: e.ref, photoId: e.photoId }} store={store} small /></label></li>); })}
      </ul></details>)}
      <div className="word-set-bar">
        <div role="status">{saved && <p><Icon name="ok" /> Додано: {countUk(state.n, FORMS)}.</p>}</div>
        {state.kind === "error" && <p className="feedback error" role="alert">{state.text}</p>}
        <div className="actions">
          {saved ? <button type="button" className="btn" onClick={onLearn}>Вчити</button>
            : !idle && <button type="button" className="btn" disabled={picked.length === 0 || state.kind === "saving"} onClick={() => void add()}>{picked.length ? `Додати: ${picked.length}` : "Додати"}</button>}
          {onward && <button type="button" className={idle ? "btn" : "btn secondary"} onClick={onward.go}>{onward.label}</button>}
          {!onward && <button type="button" className="btn secondary" onClick={back.go}>{back.label}</button>}
        </div>
      </div>
      {onward && <p className="word-leave"><button type="button" className="link-btn" onClick={back.go}>{back.label}</button></p>}
    </section>
  );
}
