import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { cueStillThere, OWN_TEXT_WRITTEN_ONLY } from "@hospodar/domain";
import { cueContext, cuesFor } from "../content/ownText.ts";
import { FinnishLetters } from "./FinnishLetters.tsx";
import { CueText } from "./OwnTextCues.tsx";

/** Short task texts are neither letters nor opinions, so only the rules about form and spelling apply. */
const CONTEXT = cueContext(null);

/**
 * After any own text has been saved (prompted-self-repair, feedback-uptake-not-rewriting; LEARN-11, LE-06): ONE place in it
 * with a question, so a short task does not turn into a list of mistakes. The learner may repair it in a field beside the
 * cue; the saved text stays the unaided one and the repair is not stored. The next place is offered once this one has
 * changed. Nothing noticed = nothing shown, because silence must not read as «correct».
 */
export function OwnTextLook({ id, texts, spoken = false }: { id: string; texts: readonly string[]; spoken?: boolean }) {
  const [now, setNow] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const open = now !== null;
  useLayoutEffect(() => { if (open) field.current?.focus(); }, [open]);
  // the newest text first; an earlier one of the same task only when nothing was noticed in it
  const { text, cues } = useMemo(() => texts.map(t => ({ text: t, cues: cuesFor(t, null, true).shown.filter(c => !(spoken && OWN_TEXT_WRITTEN_ONLY.includes(c.rule))) }))
    .find(x => x.cues.length > 0) ?? { text: "", cues: [] }, [spoken, ...texts]);
  const cue = cues[step];
  if (!cue) return null;
  const changed = now !== null && !cueStillThere(cue, now, CONTEXT);
  const next = cues.findIndex((c, i) => i > step && (now === null || cueStillThere(c, now, CONTEXT)));
  return (
    <section className="own-text" aria-labelledby={`${id}-title`} data-testid="own-text-look">
      <h2 id={`${id}-title`} ref={heading} tabIndex={-1}>Придивись до свого тексту</h2>
      <div className="cue-one" data-rule={cue.rule} data-changed={changed ? "yes" : "no"}><CueText cue={cue} /></div>
      {now === null
        ? <div className="actions"><button type="button" className="btn secondary" onClick={() => setNow(text)}>Виправити тут (за бажанням)</button></div>
        : <>
          <label className="field" htmlFor={`${id}-repair`}>Виправ своє речення. Поле лише для тебе: збережений текст не зміниться, виправлений не зберігається.</label>
          <textarea ref={field} id={`${id}-repair`} className="answer" lang="fi" rows={4} value={now} onChange={e => setNow(e.target.value)} />
          <FinnishLetters target={`${id}-repair`} />
          <p className="cue-state" role="status">{changed ? "Змінено. Програма не каже, чи правильно: звір із прикладом." : "Ще не змінено"}</p>
        </>}
      {changed && next > 0 && <div className="actions"><button type="button" className="btn secondary" onClick={() => { setStep(next); heading.current?.focus(); }}>Ще одне місце</button></div>}
    </section>
  );
}
