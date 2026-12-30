/**
 * Graded reading library (methods extensive-reading, comprehensible-input; research №24 §3.1).
 *
 * The list: the suggested level with its reason (the learner may pick any level), «на вибір сьогодні» — one of three
 * unread texts of different kinds, a new text of a kind read a week ago first — and every text of the level. A text
 * opens in the ordinary reading screen (same draft, same first-answer rules, same saved evidence), and «До бібліотеки»
 * brings the learner back here. Nothing of the library itself is stored: the level, the choice and the counts are
 * derived from the saved readings.
 *
 * «Спершу послухати» (comprehensible-input: a graded audio library): the learner may open a text by ear first — its
 * read-aloud recording without the text, then the text and the questions as usual. The choice is the learner's, lives
 * only on this screen and is not stored. The recordings are one synthetic voice nobody has listened to; the screen says so.
 */
import { useEffect, useState } from "react";
import { libraryOutcome, libraryVolume, localDate, LIBRARY_LEVELS, suggestLevel, todaysChoice,
  type LevelReason, type LibraryChoice, type LibraryLevel, type LibraryText, type LearnerState } from "@hospodar/domain";
import { libraryAudio, libraryTexts } from "../content/reading.ts";
import type { LearnerRepository } from "../storage/learnerRepository.ts";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { countUk, durationUk } from "../ui/formatUk.ts";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { ReadingScreen } from "./ReadingScreen.tsx";
import { voicesOfFolder } from "../content/readers.ts";

type Snap = { state: LearnerState; revision: number };

/** The level line: what the suggestion is and why, in words the learner can check against their own readings. */
export function levelReasonUk(r: LevelReason): string {
  switch (r.code) {
    case "start": return "Почни з A2.2: короткі тексти про щоденні справи. Рівень можна змінити будь-коли.";
    case "up": return `Три останні тексти рівня ${r.from} — обидві відповіді правильні з першої спроби, без перекладу слів. Спробуй ${r.level}.`;
    case "finished": return `Усі тексти рівня ${r.from} прочитано. Далі — ${r.level}.`;
    case "down": return `Два останні тексти рівня ${r.from} були важкими (жодна відповідь не збіглася з ключем). Повернися на ${r.level} — а ${r.from} спробуєш знову згодом.`;
    case "stay": return r.clean === 0
      ? `Читай тексти рівня ${r.level}. Наступний рівень — після трьох текстів поспіль, де обидві відповіді правильні з першої спроби без перекладу слів.`
      : `Рівень ${r.level}: ${countUk(r.clean, ["текст", "тексти", "текстів"])} поспіль з обома правильними відповідями — до наступного рівня треба три.`;
  }
}
const WHY_UK: Record<LibraryChoice["why"], string | null> = {
  same_kind: "тиждень тому ти читав(ла) такий самий тип тексту — ось новий",
  new_kind: null, more: null,
};
const OUTCOME_UK = { both: "обидві відповіді правильні", one: "одна відповідь правильна", none: "відповіді не збіглися з ключем", supported: "з перекладом слів" } as const;

export function LibraryScreen({ repository, snapshot, onSaved, onHome, initialId }: {
  repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onHome: () => void; initialId?: string | null;
}) {
  const [open, setOpen] = useState<string | null>(() => libraryTexts.find(t => t.id === initialId)?.id ?? null);
  const suggested = suggestLevel(libraryTexts, snapshot.state);
  const [level, setLevel] = useState<LibraryLevel>(suggested.level);
  const [listenFirst, setListenFirst] = useState(false);
  // An unfinished library reading: named here, because opening any text resumes it first (one reading draft).
  const [unfinished, setUnfinished] = useState<LibraryText | null>(null);
  useEffect(() => {
    let alive = true;
    void repository.readReadingDraft().then(row => {
      if (alive) setUnfinished(libraryTexts.find(t => t.id === row?.session?.itemId) ?? null);
    }).catch(() => { if (alive) setUnfinished(null); });
    return () => { alive = false; };
  }, [repository, snapshot.revision, open]);
  useSubScreen(open ? `text:${open}` : "library");
  if (open) return <ReadingScreen repository={repository} snapshot={snapshot} onSaved={onSaved} onHome={onHome} initialId={open} listenFirst={listenFirst} nav={{ open: () => setOpen(null), has: () => false }}
    back={{ label: "До бібліотеки", go: () => setOpen(null) }} />;

  const today = localDate();
  const choice = todaysChoice(libraryTexts, snapshot.state, level, today);
  const volume = libraryVolume(libraryTexts, snapshot.state);
  const ofLevel = libraryTexts.filter(t => t.level === level);
  const row = (t: LibraryText, note: string | null) => {
    const o = libraryOutcome(t, snapshot.state);
    return (
      <li key={t.id}><button type="button" className="choice" data-opens={`text:${t.id}`} onClick={() => setOpen(t.id)}>
        <span lang="fi">{t.title_fi}</span>
        <small>{t.text_type_uk} · {t.theme_uk.toLowerCase()} · {countUk(t.word_count, ["слово", "слова", "слів"])}{listenFirst && libraryAudio(t.id) ? ` · запис ${durationUk(libraryAudio(t.id)!.seconds)}` : ""}{o ? ` · прочитано: ${OUTCOME_UK[o]}` : ""}{note ? ` · ${note}` : ""}</small>
      </button></li>
    );
  };
  return (
    <section className="panel" data-accent="reading" aria-labelledby="library-title">
      <Eyebrow accent="reading">Навчання · читання</Eyebrow>
      <h1 id="library-title">Бібліотека для читання</h1>
      <p>Читай заради змісту. Обери один текст: спершу одним реченням своїми словами, про що він, потім два питання — головна думка і «чому?». Ключі й місце в тексті — після твоїх відповідей.</p>
      <TrustNote many of={libraryTexts}>Тексти написано для навчання; місця й люди в них вигадані. Рівні — авторська оцінка за довжиною й складністю, не перевірена на учнях.</TrustNote>
      {unfinished && (
        <ul className="choices" aria-label="Незавершене читання">
          {row(unfinished, "незавершене — продовжиться з того самого питання")}
        </ul>
      )}
      <h2 id="library-mode">Як відкрити текст</h2>
      <div className="actions" role="group" aria-labelledby="library-mode">
        <button type="button" className="btn secondary" aria-pressed={!listenFirst} onClick={() => setListenFirst(false)}>Читати одразу</button>
        <button type="button" className="btn secondary" aria-pressed={listenFirst} onClick={() => setListenFirst(true)}>Спершу послухати</button>
      </div>
      <p className="muted" data-testid="library-mode-note">{listenFirst
        ? `Спершу запис тексту без тексту на екрані, потім текст і питання. ${voicesOfFolder("reading-library", "Голос синтетичний, один диктор; записи ніхто не прослуховував — якщо слово звучить дивно, вір тексту.")}`
        : "Текст і питання одразу. Запис тексту можна послухати після перевірки відповідей."}</p>
      <h2 id="library-level">Рівень</h2>
      <div className="actions" role="group" aria-labelledby="library-level">
        {LIBRARY_LEVELS.map(l => (
          <button key={l} type="button" className="btn secondary" aria-pressed={level === l} onClick={() => setLevel(l)}>
            {l}{l === suggested.level ? " (радимо)" : ""}
          </button>
        ))}
      </div>
      <p className="muted" data-testid="library-reason">{levelReasonUk(suggested)}</p>
      <h2>На вибір сьогодні</h2>
      {choice.length ? (
        <ul className="choices" aria-label="На вибір сьогодні" data-testid="library-choice">
          {choice.map(c => row(c.text, WHY_UK[c.why]))}
        </ul>
      ) : <p className="feedback" role="status">Усі тексти рівня {level} прочитано. Обери інший рівень.</p>}
      <h2>Усі тексти рівня {level}</h2>
      <ul className="choices" aria-label={`Усі тексти рівня ${level}`}>
        {ofLevel.map(t => row(t, null))}
      </ul>
      <p className="muted" data-testid="library-volume">
        {volume.texts === 0 ? "Ще не прочитано жодного тексту з бібліотеки."
          : `Прочитано: ${countUk(volume.texts, ["текст", "тексти", "текстів"])} · ${countUk(volume.words, ["фінське слово", "фінські слова", "фінських слів"])}. Це обсяг читання, не оцінка рівня.`}
      </p>
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}
