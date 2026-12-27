import { useState } from "react";
import { fieldBeds, FIELD_STEPS, INTERVAL_DAYS, localDate, wordsDue, type StudyWord } from "@hospodar/domain";
import { countUk, daysUk } from "./formatUk.ts";
import { Eyebrow } from "./MissionChrome.tsx";

/** «Поле слів» (spaced-retrieval, gamification; SENS-09, IV2-06): how long a break each word already stands. */
const WORDS = ["слово", "слова", "слів"] as const, SHOWN = 24;
const SHAPES: readonly string[] = [
  "M12 27a3 2 0 1 0 .1 0",                                                                                     // a seed in the ground
  "M12 29v-6M12 24c-4 0-5-2-5-4 3 0 5 1 5 4M12 24c4 0 5-2 5-4-3 0-5 1-5 4",
  "M12 29V16M12 24c-4 0-6-2-6-5 4 0 6 2 6 5M12 24c4 0 6-2 6-5-4 0-6 2-6 5M12 17c-2-1-2-3 0-5 2 2 2 4 0 5",
  "M12 29V10M12 25c-5 0-7-2-7-6 4 0 7 2 7 6M12 25c5 0 7-2 7-6-4 0-7 2-7 6M12 17c-4 0-6-2-6-5 4 0 6 2 6 5M12 17c4 0 6-2 6-5-4 0-6 2-6 5",
  "M12 29V8M12 26c-5 0-7-2-7-6 4 0 7 2 7 6M12 26c5 0 7-2 7-6-4 0-7 2-7 6M12 15c-3 0-4-2-4-4 3 0 4 2 4 4M12 15c3 0 4-2 4-4-3 0-4 2-4 4M12 9c-2-1-2-4 0-6 2 2 2 5 0 6",
  "M12 29V8M12 26c-5 0-7-2-7-6 4 0 7 2 7 6M12 26c5 0 7-2 7-6-4 0-7 2-7 6M12 18c-3 0-5-2-5-4 3 0 5 2 5 4M12 18c3 0 5-2 5-4-3 0-5 2-5 4M12 13c-3 0-5-2-5-4 3 0 5 2 5 4M12 13c3 0 5-2 5-4-3 0-5 2-5 4M12 8c-2-1-2-4 0-6 2 2 2 5 0 6",
];
/** Six shapes, not six colours; the words beside it say the same. */
export const Plant = ({ step, size = 24 }: { step: number; size?: number }) => <svg className="plant" data-step={step} viewBox="0 0 24 32" width={size} height={size * 4 / 3} aria-hidden="true" focusable="false"><path className="soil" d="M2 29.5h20" /><path className="green" d={SHAPES[Math.max(0, Math.min(step, FIELD_STEPS))]!} /></svg>;
const bedUk = (days: number | null) => days === null ? "посіяно" : daysUk(days);

/** The whole dictionary at a glance: six beds with their counts. */
export function FieldStrip({ words, onOpen }: { words: readonly StudyWord[]; onOpen: () => void }) {
  const beds = fieldBeds(words);
  return (
    <div className="field-strip" data-testid="field-strip">
      <h2>Поле слів</h2>
      <ul className="field-beds" aria-label="Скільки слів на якій перерві">{beds.map(b => <li key={b.step} data-bed={b.step} data-count={b.words.length}><Plant step={b.step} size={30} /><strong>{b.words.length}</strong><small>{bedUk(b.days)}</small></li>)}</ul>
      <p className="muted">Що довшу перерву слово витримує, то вище воно виросло. <button type="button" className="link-btn" onClick={onOpen}>Роздивитися поле</button></p>
    </div>
  );
}

export function WordFieldPage({ words, onWord, onLearn, onList }: { words: readonly StudyWord[]; onWord: (key: string) => void; onLearn: () => void; onList: () => void }) {
  const [all, setAll] = useState<ReadonlySet<number>>(new Set()), beds = fieldBeds(words), due = wordsDue(words, localDate()).length;
  return (
    <section className="panel" aria-labelledby="field-title" data-testid="word-field">
      <Eyebrow accent="reading">Мій словник</Eyebrow>
      <h1 id="field-title" tabIndex={-1}>Поле слів</h1>
      <p>Слово росте, коли ти згадуєш його без підказки. Кожен крок — довша перерва до наступного разу: {INTERVAL_DAYS.join(", ")} днів. Слово, яке забулося, сіється знову.</p>
      <p>Поле чекає: якщо кілька днів не займатися, тут нічого не зміниться.</p>
      {[...beds].reverse().map(b => { const open = all.has(b.step), shown = open ? b.words : b.words.slice(0, SHOWN); return (
        <section key={b.step} className="field-bed" aria-labelledby={`bed-${b.step}`} data-bed={b.step}>
          <h2 id={`bed-${b.step}`}><Plant step={b.step} size={30} /><span>{b.days === null ? "Посіяно: нові й забуті" : `Перерва ${daysUk(b.days)}`}<small>{b.words.length ? countUk(b.words.length, WORDS) : "поки що порожньо"}</small></span></h2>
          {shown.length > 0 && <ul className="field-words">{shown.map(w => <li key={w.key}><button type="button" className="link-btn" onClick={() => onWord(w.key)}><span lang="fi">{w.fi}</span></button> <span className="muted">{w.uk}</span></li>)}</ul>}
          {!open && b.words.length > SHOWN && <button type="button" className="btn secondary" onClick={() => setAll(s => new Set(s).add(b.step))}>Показати всі {b.words.length}</button>}
        </section>); })}
      <div className="actions">
        {due > 0 && <button type="button" className="btn" onClick={onLearn}>Повторити сьогоднішні: {due}</button>}
        <button type="button" className={due > 0 ? "btn secondary" : "btn"} onClick={onList}>До словника</button>
      </div>
    </section>
  );
}
