import { useRef } from "react";
import type { SourceReview } from "@hospodar/domain";
import { TaskAudio } from "../ui/TaskAudio.tsx";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/**
 * After a finished rehearsal: the text or the script of a recording once more, each answer's place marked with the number
 * its question has in the list above. A recording can be played again from roughly that place. Closed until asked for;
 * nothing here is saved, counted or graded.
 */
export function ExamSourceReview({ review, heading, audio }: { review: SourceReview; heading: string; audio: string | null }) {
  const player = useRef<HTMLAudioElement>(null);
  const from = (seconds: number) => {
    const a = player.current;
    if (!a) return;
    a.currentTime = seconds;
    void a.play().catch(() => undefined);                // the learner's own press; the player says why it cannot sound
  };
  const heard = audio ? review.places.filter(p => p.seekSeconds !== null).sort((a, b) => a.questionNumber - b.questionNumber) : [];
  return (
    <details className="why exam-review" data-testid="exam-review">
      <summary>{audio ? "Розбір: послухати ще раз і побачити, де сказано відповіді" : "Розбір: де в тексті відповіді"}</summary>
      {audio && <TaskAudio context="learn-after" src={audio} label={`Прослухати ще раз: ${heading}`} audioRef={player} />}
      {heard.length > 0 && (
        <div role="group" aria-label="Послухати місце відповіді">
          <p className="muted">Послухати місце відповіді (час приблизний):</p>
          <div className="actions">{heard.map(p => (
            <button key={p.questionId} type="button" className="btn secondary" onClick={() => from(p.seekSeconds!)}>питання {p.questionNumber} · з {clock(p.seekSeconds!)}</button>
          ))}</div>
        </div>
      )}
      <div className="exam-passage" lang="fi" data-testid="exam-review-text">
        {review.paragraphs.map((runs, i) => <p key={i}>{runs.map((r, j) => r.questionNumber === null ? r.text
          : <mark key={j} className="learning-cue evidence-span">{r.text}<span className="cue-label" lang="uk"> ← питання {r.questionNumber}</span></mark>)}</p>)}
      </div>
    </details>
  );
}
