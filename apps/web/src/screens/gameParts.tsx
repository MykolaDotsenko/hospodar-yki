/** What all games share: the events and the draft of one game, its frame and end, the player, and the message in the learner's own Finnish. */
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { completeGame, goodGameDraft, type CommandAsk, type CommandNote, type GameEnd, type GameEvent, type LearnerState } from "@hospodar/domain";
import { gameVoice } from "../content/games.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { keepState, type Saving } from "../storage/keepState.ts";
import { gameDrafts } from "../storage/practiceDrafts.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { Dictation } from "../ui/OwnSpeechText.tsx";
import { dictationSupported } from "../ui/dictation.ts";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { startStep } from "../ui/stepStart.ts";
import { TaskAudio } from "../ui/TaskAudio.tsx";

export type Mode = "save" | "again" | "preview";
export interface Play { mode: Mode; saving?: Saving; seed?: number | null; size?: number; onExit: () => void; onNext?: { label: string; go: () => void } | null }
const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
export const ASKED = ["раз", "рази", "разів"] as const;

/* ---- one game: its events, its draft, and one save when it ends ---- */

export function useGame(id: string, { mode, saving, seed = null, size = 2 }: Play, first: readonly GameEvent[], finish: (events: readonly GameEvent[]) => ((s: LearnerState) => LearnerState) | null) {
  const keep = mode === "save" && !!saving;
  const [kept] = useState(() => { const d = keep ? goodGameDraft(gameDrafts.read()[id], id) : null; return d && d.seed === seed ? d : null; });
  const [events, setEvents] = useState<GameEvent[]>(() => kept?.events ?? [...first]), [value, setValue] = useState(kept?.value ?? "");
  const [error, setError] = useState<string | null>(null), [draftError, setDraftError] = useState(false), [state, setState] = useState<"idle" | "saving" | "saved">("idle"), busy = useRef(false);
  const done = finish(events) !== null;
  useEffect(() => {
    if (!keep || state !== "idle" || done) return;
    try {
      if (events.length > first.length || value) gameDrafts.write(id, { id, seed, size, events, value, savedAt: new Date().toISOString() }); else gameDrafts.clear(id);
      setDraftError(false);
    } catch { setDraftError(true); }
  }, [events, value]);
  async function act(e: GameEvent, left = ""): Promise<boolean> {
    if (busy.current || done) return false;
    const next = [...events, e], change = finish(next);
    setError(null);
    if (change && keep) {
      busy.current = true; setState("saving");
      try {
        const verified = await keepState(saving!, change(saving!.snapshot.state));
        setState("saved"); saving!.onSaved(verified);
        try { gameDrafts.clear(id); } catch { /* saved; the old draft only offers the game again */ }
      } catch (err) { setState("idle"); setError(`Не збережено (${code(err)}). Твоя відповідь залишилася тут. ${writeFailureAdvice(err)}`); return false; } finally { busy.current = false; }
    }
    setEvents(next); setValue(left);
    return true;
  }
  return { events, value, setValue, act, done, error, setError, draftError, restored: !!kept && state !== "saved" && !done, saving: state === "saving" };
}
export type Game = ReturnType<typeof useGame>;
export const ended = (end: GameEnd | null) => end && ((s: LearnerState) => completeGame(s, end));

export function Frame({ accent, name, title, step, game, mode, children }: { accent: "listening" | "reading" | "writing"; name: string; title: ReactNode; step: string; game: Game; mode: Mode; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => { startStep(heading.current); }, [step]);
  return (
    <section className="panel game" data-accent={accent} aria-labelledby="game-title" data-testid="game" data-step={step}>
      {mode === "preview" && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow"><span>Ігри · {name}</span></p>
      <h1 id="game-title" ref={heading} tabIndex={-1}>{title}</h1>
      {game.restored && <p className="feedback" role="status" data-testid="lesson-restored">Незавершену гру відновлено: продовжуй з того самого місця.</p>}
      {game.draftError && <p className="feedback warn" role="alert">Браузер не зберіг незавершену гру: після перезавантаження вона почнеться заново.</p>}
      {children}
      {game.error && <p className="feedback error" role="alert">{game.error}</p>}
    </section>
  );
}
const KEPT_UK: Record<Mode, string> = { save: "Збережено на цьому пристрої.", again: "Це повторення: у поступ пішла перша відповідь.", preview: "Перегляд: нічого не збережено." };
export function End({ mode, onExit, onNext, children }: Pick<Play, "mode" | "onExit" | "onNext"> & { children?: ReactNode }) {
  return <>
    <p className="muted" data-testid="game-kept">{KEPT_UK[mode]}</p>
    {children}
    <div className="actions">
      {onNext && <button type="button" className="btn" onClick={onNext.go}>{onNext.label}</button>}
      <button type="button" className={onNext ? "btn secondary" : "btn"} onClick={onExit}>До ігор</button>
    </div>
  </>;
}

/* ---- what is heard ---- */

/** The sentences of one message one after another in the same player, so that each can be heard again alone. */
export function Said({ voices, after = false, name }: { voices: readonly string[]; after?: boolean; name: string }) {
  const [at, setAt] = useState(0), [on, setOn] = useState(false), all = useRef(false), player = useRef<HTMLAudioElement>(null), [turn, setTurn] = useState(0), [slowed, setSlowed] = useState(false);
  useEffect(() => { if (turn > 0) void player.current?.play().catch(() => setOn(false)); }, [turn]);
  const play = (i: number, whole: boolean) => { all.current = whole; setAt(i); setOn(true); setTurn(n => n + 1); };
  const over = () => { if (all.current && at + 1 < voices.length) { setAt(at + 1); setTurn(n => n + 1); } else setOn(false); };
  return (
    <div className="game-said" data-testid="game-said">
      <TaskAudio context={after ? "learn-after" : "learn-task"} src={voices[at]!} label={name} audioRef={player} bare onEnded={over} onError={() => setOn(false)} onSlower={() => setSlowed(true)} />
      {slowed && !after && <p className="muted" role="status">До відповіді запис звучить у звичайному темпі. Повільніше можна послухати після неї.</p>}
      <div className="actions">
        <button type="button" className="btn secondary" onClick={() => { if (on) { player.current?.pause(); setOn(false); } else play(0, true); }}>{on ? "Зупинити" : voices.length > 1 ? "Послухати все" : "Послухати"}</button>
        {voices.length > 1 && voices.map((_, i) => <button key={i} type="button" className="btn secondary" aria-label={`Речення ${i + 1}`} aria-pressed={on && at === i} onClick={() => play(i, false)}>{i + 1}</button>)}
      </div>
    </div>
  );
}
export const heard = (id: string, lines: readonly string[]): string[] | null => { const v = lines.map((l, i) => gameVoice(id, i, l)); return v.every(x => x !== null) ? v as string[] : null; };
export const Lines = ({ fi, uk }: { fi: readonly string[]; uk?: readonly string[] }) => <ol className="game-lines">{fi.map((l, i) => <li key={i}><span lang="fi">{l}</span>{uk && <><br /><span className="muted">{uk[i]}</span></>}</li>)}</ol>;
export const Synthetic = () => <p className="muted">Голос синтезовано.</p>;

/* ---- the learner's own words move the world ---- */

export const Ask = ({ who, ask }: { who: string; ask: CommandAsk }) => <div className="game-ask"><p>{who}: <strong lang="fi">{ask.reply_fi}</strong><br /><span className="muted">{ask.reply_uk}</span></p><p>{ask.look_uk}</p></div>;
export const Mend = ({ on }: { on: boolean }) => on ? <p className="muted">Те, що ще не зроблено, лишилося в полі: виправ і надішли ще раз.</p> : null;
export const Notes = ({ notes }: { notes: readonly CommandNote[] }) => notes.length === 0 ? null : <ul className="plain-list" data-testid="game-notes">{notes.map((n, i) => <li key={i}><span lang="fi">{n.said}</span> → <strong lang="fi">{n.better}</strong>: {n.why_uk}</li>)}</ul>;
/** The message to the one in the game: Enter sends it, dictation fills it. */
export function Message({ g, label, send, rest, onReset, canReset, resetLabel = "Почати спочатку" }: { resetLabel?: string; g: Game; label: string; send: string; /** What of a message will stay undone: it is left in the field to be mended. */ rest: (text: string) => string; onReset: () => void; canReset: boolean }) {
  const enter = (e: KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } };
  const submit = (e: FormEvent) => { e.preventDefault(); if (!/\p{L}/u.test(g.value)) { g.setError("Спершу напиши повідомлення."); return; } const text = g.value.trim(); void g.act(`say:${text}`, rest(text)); };
  return (
    <form onSubmit={submit} noValidate>
      <label className="field" htmlFor="game-message">{label}</label>
      <textarea id="game-message" className="answer" lang="fi" rows={3} maxLength={300} autoComplete="off" autoCorrect="off" spellCheck={false} value={g.value} onKeyDown={enter} onChange={e => g.setValue(e.target.value.replace(/\n/g, " "))} />
      <FinnishLetters target="game-message" />
      {dictationSupported() && <Dictation onWords={w => g.setValue(v => `${v.trimEnd()} ${w}`.trim().slice(0, 300))} />}
      <div className="actions">
        <button type="submit" className="btn" disabled={g.saving}>{send}</button>
        {canReset && <button type="button" className="btn secondary" onClick={onReset}>{resetLabel}</button>}
      </div>
    </form>
  );
}
export const Before = ({ texts }: { texts: readonly string[] }) => texts.length === 0 ? null : <details className="why"><summary>Твої повідомлення: {texts.length}</summary><Lines fi={texts} /></details>;
export function OwnWords({ id, texts, model, hint }: { id: string; texts: readonly string[]; model: readonly string[]; hint?: string }) {
  return <>
    <h2>Твої слова</h2>
    <Lines fi={texts} />
    <OwnTextLook id={id} texts={[texts.join(" ")]} spoken />
    <h2>Можна й так</h2>
    <Lines fi={model} />
    {hint && <p className="muted">{hint}</p>}
  </>;
}
