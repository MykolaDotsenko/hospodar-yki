import { useContext, useId, useState } from "react";
import { wordKey, type OwnWordInput } from "@hospodar/domain";
import { entryInput, suggest } from "../content/lexicon.ts";
import { FinnishLetters } from "./FinnishLetters.tsx";
import { WordSaverContext } from "./wordSaver.ts";
import { wordErrorUk } from "./wordErrorUk.ts";

/**
 * The word that was missing while speaking (fluency-432, feedback-uptake): written in Ukrainian, found among the app's own
 * words with its sentence, and kept in «Мій словник» with one tap. What the app does not know the learner writes down.
 */
export function MissingWord({ label }: { label: string }) {
  const saver = useContext(WordSaverContext);
  const id = useId();
  const [uk, setUk] = useState("");
  const [fi, setFi] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: string } | { error: string } | null>(null);
  const typed = uk.trim(), found = suggest(typed, 3);
  const kept = (word: string) => !!saver?.words.some(w => wordKey(w.fi) === wordKey(word));
  async function keep(input: OwnWordInput) {
    if (!saver) return;
    setBusy(true); setNote(null);
    try { await saver.add(input); setNote({ ok: input.fi }); setFi(""); }
    catch (e) { setNote({ error: wordErrorUk(e) }); }
    finally { setBusy(false); }
  }
  return (
    <div className="missing-word">
      <label className="field" htmlFor={`${id}-uk`}>{label}</label>
      <input id={`${id}-uk`} className="answer" lang="uk" autoComplete="off" maxLength={120} value={uk} onChange={e => { setUk(e.target.value); setNote(null); }} />
      {found.length > 0 && <ul className="skill-lines" aria-label="Знайдено в застосунку">
        {found.map(e => <li key={e.ref}>
          <p><strong lang="fi">{e.fi}</strong> — {e.uk}</p>
          {e.sentence_fi && <p className="muted" lang="fi">{e.sentence_fi}</p>}
          {saver && (kept(e.fi) ? <p className="muted">Є в «Моєму словнику».</p>
            : <button type="button" className="link-btn" disabled={busy} aria-label={`Додати у словник: ${e.uk}`} onClick={() => void keep(entryInput(e))}>Додати у словник</button>)}
        </li>)}
      </ul>}
      {saver && typed.length >= 3 && <details className="why" open={found.length === 0 || undefined}>
        <summary>{found.length === 0 ? "У застосунку цього слова немає" : "Потрібне інше слово"}</summary>
        <label className="field" htmlFor={`${id}-fi`}>Знайди його у своєму словнику й запиши фінською</label>
        <input id={`${id}-fi`} className="answer" lang="fi" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={120} value={fi} onChange={e => setFi(e.target.value)} />
        <FinnishLetters target={`${id}-fi`} />
        <div className="actions"><button type="button" className="btn secondary" disabled={busy || !fi.trim()} onClick={() => void keep({ fi, uk: typed, sentence_fi: "", mark: "", sentence_uk: "", from: "Додано вручну" })}>Додати у словник</button></div>
      </details>}
      <div role="status">{note && "ok" in note && <p className="feedback">Додано: <strong lang="fi">{note.ok}</strong></p>}</div>
      {note && "error" in note && <p className="feedback error" role="alert">{note.error}</p>}
    </div>
  );
}
