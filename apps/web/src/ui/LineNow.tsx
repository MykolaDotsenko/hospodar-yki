import { useEffect, useState, type RefObject } from "react";
import { captionLineAt, type VttCue } from "@hospodar/domain";

/**
 * Reading while listening (read-while-listen-scaffold): the caption line that is being said, under a recording without a
 * picture. Rendered only when the text may be seen — after the answers, or asked for as recorded help. Before the
 * recording starts it says what will appear here, so the place does not jump. Not a live region: a screen reader hears
 * the recording itself, and the whole text stands below.
 */
export function LineNow({ audioRef, lines }: { audioRef: RefObject<HTMLAudioElement | null>; lines: readonly VttCue[] }) {
  const [at, setAt] = useState(-1);
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const on = () => setAt(captionLineAt(lines, a.currentTime));
    a.addEventListener("timeupdate", on); a.addEventListener("seeked", on);
    return () => { a.removeEventListener("timeupdate", on); a.removeEventListener("seeked", on); };
  }, [audioRef, lines]);
  const line = lines[at];
  return <p className="line-now" data-testid="line-now">{line ? <span lang="fi">{line.text}</span> : <span className="muted">Тут з'являтиметься рядок, який зараз звучить.</span>}</p>;
}
