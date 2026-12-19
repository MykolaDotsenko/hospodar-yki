import { useEffect, useRef, useState } from "react";

/**
 * «Відкинути чернетку» deletes the learner's own unsaved answers from the device, and it sits right next to «Зберегти та
 * вийти»: one mis-tap on a phone lost a whole text. The first press only asks; the discard happens on a second, separate
 * button (WCAG 3.3.4 Error Prevention: deleting the learner's own data is confirmed). «Залишити» keeps everything and
 * returns focus to the button the learner pressed. The first button is a quiet secondary one beside the task's main action
 * (UIO-01); the red is kept for the confirming button, where the deletion really happens.
 */
export function DiscardDraft({ label, className = "btn secondary", disabled = false, onConfirm }: {
  label: string; className?: string; disabled?: boolean; onConfirm: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const question = useRef<HTMLParagraphElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const back = useRef(false);
  useEffect(() => {
    if (asking) question.current?.focus();
    else if (back.current) { back.current = false; button.current?.focus(); }
  }, [asking]);
  if (!asking) return <button ref={button} type="button" className={className} disabled={disabled} onClick={() => setAsking(true)}>{label}</button>;
  return (
    <div className="discard-confirm" data-testid="discard-confirm">
      <p ref={question} tabIndex={-1}>Відкинути чернетку? Твої відповіді в ній зникнуть з цього пристрою.</p>
      <div className="actions">
        <button type="button" className="btn danger" disabled={disabled} onClick={onConfirm}>Так, відкинути</button>
        <button type="button" className="btn secondary" onClick={() => { back.current = true; setAsking(false); }}>Залишити</button>
      </div>
    </div>
  );
}
