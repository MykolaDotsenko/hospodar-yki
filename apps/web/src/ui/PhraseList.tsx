import { PHRASE_MARKS_MAX, type ActPhrase } from "@hospodar/domain";

/**
 * The set phrases of a speech act beside the learner's own answer (chunk-learning): each row is a tick, so the learner
 * keeps the few that are worth it; nothing is chosen for them. Marked phrases are scheduled by the task's final save.
 */
export function PhraseList({ phrases, marked, onToggle, disabled = false }: { phrases: readonly ActPhrase[]; marked: readonly string[]; onToggle: (cardId: string) => void; disabled?: boolean }) {
  const full = marked.length >= PHRASE_MARKS_MAX;
  return (
    <fieldset className="choices-set phrase-list" data-testid="act-phrases">
      <legend>Фрази, які підійдуть ще не раз</legend>
      <p className="muted">Познач ті, які хочеш запам'ятати (до {PHRASE_MARKS_MAX}): вони повернуться завтра в «Практику».</p>
      {phrases.map(p => (
        <label key={p.cardId} className="radio"><input type="checkbox" checked={marked.includes(p.cardId)} disabled={disabled || (full && !marked.includes(p.cardId))} onChange={() => onToggle(p.cardId)} />
          <span><span lang="fi">{p.fi}</span><small>{p.uk}</small></span></label>
      ))}
      {full && <p className="muted" role="status">Уже позначено {PHRASE_MARKS_MAX} — цього досить на один раз. Щоб додати іншу, зніми якусь позначку.</p>}
    </fieldset>
  );
}
/** After the save: the marked phrases now scheduled, said once (nothing when none were marked). */
export function PhrasesScheduled({ count }: { count: number }) {
  if (count < 1) return null;
  return <p data-testid="phrases-scheduled">{count === 1 ? "Позначена фраза повернеться" : `Позначені фрази (${count}) повернуться`} в «Практику» завтра:
    спершу згадаєш фразу фінською, потім ужиєш її у своїй ситуації.</p>;
}
