import { useId, useState } from "react";
import { noteExample, ownSentences, whyUk, type CheckFinding, type PlaceState } from "@hospodar/domain";
import { FLOW_LEAST, FLOW_RELATIONS } from "../content/ownFlow.ts";
import { linkSets } from "../content/linkIdeas.ts";
import { noteFor } from "../content/textCheckNotes.ts";
import { UkWithFi } from "./UkWithFi.tsx";

/** A farewell and a name need no link to what stands before them. */
const CLOSING = /^(terveisin|ystävällisin|parhain|t\.|kiitos|nähdään|heippa|moikka)(\s|[.,!]|$)|^\p{Lu}\p{Ll}+[.!]?$/iu;

/** What the program can see of the course of thought: a question about one place of the own text, never a mistake. */
function LinkNote({ f, state }: { f: CheckFinding; state: PlaceState }) {
  const note = noteFor(f.rule), example = noteExample(note, f);
  return (
    <li data-rule={f.rule} data-state={state}>
      <p className="check-title"><strong><UkWithFi text={note.title_uk} /></strong></p>
      <p className="cue-own">У тебе: <span lang="fi" className="learning-cue">{f.fragment}</span></p>
      <p><UkWithFi text={whyUk(note, f)} /></p>
      {example && <details className="cue-example"><summary>Приклад</summary><p><span lang="fi">{example.fi}</span> — <UkWithFi text={example.uk} /></p></details>}
      {state !== "open" && <p className="cue-state">Змінено</p>}
    </li>
  );
}

/**
 * «Чи видно хід думки?» (R04-T02, writing-revision, prompted-self-repair): the learner reads the own sentences as somebody
 * else would and marks where that reader stops; then says what the sentence does, and only then sees the words for it. The
 * program adds the few places it can see itself. Nothing is stored, counted or judged.
 */
export function OwnTextFlow({ text, notes, states, onTrain }: { text: string; notes: readonly CheckFinding[]; states: readonly PlaceState[]; onTrain?: (setId: string) => void }) {
  const uid = useId(), said = ownSentences(text), [marked, setMarked] = useState<ReadonlyMap<number, string>>(new Map());
  if (said.length < FLOW_LEAST && notes.length === 0) return null;
  const put = (i: number, v: string | null) => setMarked(m => { const n = new Map(m); if (v === null) n.delete(i); else n.set(i, v); return n; });
  return (
    <details className="own-flow" data-testid="own-flow" open={notes.length > 0}>
      <summary>Чи видно читачеві хід думки?{notes.length > 0 && <span className="muted"> Варто глянути: {notes.length}.</span>}</summary>
      {notes.length > 0 && <ul className="cue-list" data-testid="flow-notes">{notes.map((f, i) => <LinkNote key={`${f.start}-${f.rule}`} f={f} state={states[i] ?? "open"} />)}</ul>}
      {said.length >= FLOW_LEAST && <fieldset className="choices-set">
        <legend>Прочитай так, ніби це написав хтось інший. Де хочеться спитати: «А до чого тут це?»</legend>
        <ol className="flow-list">
          {said.map((s, i) => { const at = marked.get(i), r = FLOW_RELATIONS.find(x => x.id === at); return (
            <li key={i}>
              {i === 0 || CLOSING.test(s) ? <p lang="fi">{s}</p> : <label className="radio"><input type="checkbox" checked={at !== undefined} onChange={e => put(i, e.target.checked ? "" : null)} /> <span lang="fi" id={`${uid}-${i}`}>{s}</span></label>}
              {at !== undefined && <div className="flow-ask">
                <label className="field" htmlFor={`${uid}-s${i}`}>Що робить це речення?</label>
                <select id={`${uid}-s${i}`} aria-describedby={`${uid}-${i}`} value={at} onChange={e => put(i, e.target.value)}>
                  <option value="">Вибери</option>
                  {FLOW_RELATIONS.map(x => <option key={x.id} value={x.id}>{x.name_uk}</option>)}
                </select>
                <div role="status">{r && <>
                  {r.words_fi.length > 0 && <p>Фінською: {r.words_fi.map((w, n) => <span key={w}>{n > 0 && ", "}<strong lang="fi">{w}</strong></span>)}</p>}
                  <p><UkWithFi text={r.tip_uk} /></p>
                  {r.example && <p><span lang="fi">{r.example.fi}</span> — {r.example.uk}</p>}
                </>}</div>
                {r?.set && onTrain && linkSets.some(x => x.id === r.set) && <div className="actions"><button type="button" className="btn secondary" onClick={() => onTrain(r.set!)}>Потренувати: <UkWithFi text={linkSets.find(x => x.id === r.set)!.title_uk} /></button></div>}
              </div>}
            </li>); })}
        </ol>
      </fieldset>}
      <p className="muted">Програма помічає тут лише поодинокі місця. Чи зрозуміла думка, бачить тільки людина, яка читає.</p>
    </details>
  );
}
