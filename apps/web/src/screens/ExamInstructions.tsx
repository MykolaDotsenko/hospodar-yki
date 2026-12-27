import { useEffect, useRef } from "react";
import { instructionsDuring, partSizeFi, type ExamInstructions, type ExamSkill } from "@hospodar/domain";
import { instructionsSaid } from "../content/examVoice.ts";
import { SKILL_FI } from "../ui/MissionChrome.tsx";
import { InstructionLines as Lines, useSpokenInstructions } from "./ExamSpoken.tsx";

/**
 * «Ohjeet» (EXAM-05, EXAM-PILLAR-04): between the Ukrainian set-up and the first task the learner reads, in Finnish only,
 * how this rehearsal works. The sentences come from the attempt's own rules (domain examInstructions.ts). The clock has
 * not started: only «Aloita» starts it. A voice reads them on the learner's press (ExamSpoken.tsx). The translation waits in the results.
 */
export function InstructionsScreen({ data, onStart, onBack }: { data: ExamInstructions; onStart: () => void; onBack: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const { now, control } = useSpokenInstructions(instructionsSaid(data, p => SKILL_FI[p.skill]));
  useEffect(() => { window.scrollTo(0, 0); heading.current?.focus({ preventScroll: true }); }, []);
  return (
    <section className="panel exam" aria-labelledby="ex-ohjeet" lang="fi" translate="no" data-testid="exam-instructions">
      <p className="eyebrow">Harjoituskoe · epävirallinen</p>
      <h1 id="ex-ohjeet" ref={heading} tabIndex={-1}>Ohjeet</h1>
      {control}
      <Lines lines={data.general} now={now} />
      {data.parts.map(p => (
        <section key={p.skill} aria-labelledby={`ex-ohje-${p.skill}`} data-part={p.skill}>
          <h2 id={`ex-ohje-${p.skill}`}>{SKILL_FI[p.skill]}</h2>
          <p className="muted">{partSizeFi(p)}</p>
          <Lines lines={p.lines} now={now} />
        </section>
      ))}
      <div className="actions">
        <button type="button" className="btn" onClick={onStart}>Aloita</button>
        <button type="button" className="btn secondary" onClick={onBack}>Takaisin</button>
      </div>
    </section>
  );
}

/** One tap away inside the attempt, closed: the instructions of the open part, then how the attempt works. */
export function InstructionsAgain({ data, skill }: { data: ExamInstructions; skill: ExamSkill }) {
  return (
    <details className="exam-rules" lang="fi" data-testid="exam-instructions-again">
      <summary>Ohjeet</summary>
      <Lines lines={instructionsDuring(data, skill)} />
    </details>
  );
}

/** After the finish: each Finnish sentence with its meaning, so the learner sees which instruction was not understood. */
export function InstructionsMeaning({ data, onWords }: { data: ExamInstructions; onWords?: (() => void) | undefined }) {
  return (
    <details className="why" data-testid="exam-instructions-uk">
      <summary>Інструкції перед симуляцією: чи все було зрозуміло?</summary>
      <ul className="exam-ohje">{[...data.general, ...data.parts.flatMap(p => p.lines)].map(l => <li key={l.id}><span lang="fi">{l.fi}</span><br /><span className="muted">{l.uk}</span></li>)}</ul>
      {onWords && <p>Слова, які трапляються в завданнях та інструкціях, зібрано в окремий набір. <button type="button" className="link-btn" onClick={onWords}>Відкрити набір слів</button></p>}
    </details>
  );
}
