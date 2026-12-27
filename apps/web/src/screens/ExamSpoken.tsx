import { useEffect, useRef, useState, type ReactNode } from "react";
import type { InstructionLine } from "@hospodar/domain";
import { voiceOf } from "../content/examVoice.ts";
import { hush, sayClips } from "../exam/voiceGuide.ts";

/**
 * «Kuuntele ohjeet» (EXAM-05, EXAM-PILLAR-04): the instructions on the screen, read aloud when the learner asks for it. The
 * sentence being said is marked in the list; «Pysäytä» keeps the place. No clock runs here, and leaving the screen ends the
 * voice. Sentences without a recording are passed over: everything stands in writing.
 */
export function useSpokenInstructions(sentences: readonly string[]): { now: string | null; control: ReactNode } {
  const [at, setAt] = useState(0), [on, setOn] = useState(false);
  const talk = useRef<number | undefined>(undefined);
  useEffect(() => () => { if (talk.current !== undefined) hush(talk.current); }, []);
  const clips = sentences.map(voiceOf);
  if (clips.every(c => !c)) return { now: null, control: null };
  function press() {
    if (on) { hush(talk.current); setOn(false); return; }
    const from = at;
    setOn(true);
    talk.current = sayClips(clips.slice(from), () => { setOn(false); setAt(0); }, i => setAt(from + i));
  }
  return { now: on ? sentences[at] ?? null : null, control: (
    <div className="spoken-ohje">
      <button type="button" className="btn secondary" onClick={press} data-testid="instructions-voice">{on ? "Pysäytä" : at > 0 ? "Jatka kuuntelua" : "Kuuntele ohjeet"}</button>
      <span className="muted">Ohjeet lukee synteettinen ääni.</span>
    </div>
  ) };
}
export const InstructionLines = ({ lines, now = null }: { lines: readonly InstructionLine[]; now?: string | null }) =>
  <ul className="exam-ohje" lang="fi">{lines.map(l => <li key={l.id} data-said={l.fi === now ? "" : undefined}>{l.fi}</li>)}</ul>;
