import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "./icons.tsx";

/**
 * The learner's own voice, heard back (LEARN-10, research #31 R04-L2, methods shadowing and fluency practice): a take is
 * made only after the learner's own consent tick, only in this tab — never stored, never sent, never scored (no ASR, no
 * pronunciation judgement: R04 «no raw audio access → do not assess») — and it is gone when its owner goes (a phrase, a
 * card). Withdrawing the consent removes the take at once. A missing or refused microphone says so; the text answer works
 * the same without it. «Голос у навчанні не зберігається» («Мої дані») stays true.
 */
export const OWN_TAKE_CONSENT_UK = "За бажанням: дозволяю записати мій голос лише в цій вкладці. Запис ніде не зберігається і нікуди не надсилається.";

/** The sound behind each own take that can still be heard: it leaves memory together with its URL. */
const sounds = new Map<string, Blob>();
export const soundUrl = (sound: Blob) => { const url = URL.createObjectURL(sound); sounds.set(url, sound); return url; };
export const dropSound = (url: string) => { sounds.delete(url); URL.revokeObjectURL(url); };
export const soundOf = (url: string): Blob | null => sounds.get(url) ?? null;

/** An own take's object URL; the previous one is revoked when replaced, the last one when its owner unmounts. */
export function useTakeUrl(): readonly [string | null, (url: string | null) => void] {
  const [url, setUrl] = useState<string | null>(null);
  const current = useRef<string | null>(null);
  const set = useCallback((next: string | null) => {
    if (current.current && current.current !== next) dropSound(current.current);
    current.current = next;
    setUrl(next);
  }, []);
  useEffect(() => () => { if (current.current) dropSound(current.current); current.current = null; }, []);
  return [url, set] as const;
}

/** The recorder behind every own take: one at a time, cut off after `maxMs`, nothing outlives its owner. */
export function useTakeRecorder(onUrl: (url: string, sound: Blob) => void, maxMs: number) {
  const supported = typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";
  const [state, setState] = useState<"idle" | "recording" | "denied">("idle");
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const alive = useRef(true);
  const asking = useRef(false);                                                     // a second tap while the browser asks opens no second microphone
  const release = () => { window.clearTimeout(timer.current); stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; };
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; if (recorder.current?.state === "recording") recorder.current.stop(); release(); };
  }, []);
  /** True once the recording runs; false when the microphone is missing or refused. */
  async function start(): Promise<boolean> {
    if (asking.current || recorder.current?.state === "recording") return false;
    asking.current = true;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) { s.getTracks().forEach(t => t.stop()); return false; }      // the owner went while the browser asked
      stream.current = s;
      const r = new MediaRecorder(s); const chunks: Blob[] = [];
      r.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      r.onstop = () => {
        release();
        if (!alive.current) return;                                                 // nothing outlives its owner
        const sound = new Blob(chunks, { type: r.mimeType || "audio/webm" });
        onUrl(soundUrl(sound), sound);
        setState("idle");
      };
      recorder.current = r; r.start(); setState("recording");
      timer.current = window.setTimeout(() => { if (r.state === "recording") r.stop(); }, maxMs);
      return true;
    } catch { release(); if (alive.current) setState("denied"); return false; }
    finally { asking.current = false; }
  }
  const stop = () => { if (recorder.current?.state === "recording") recorder.current.stop(); };
  return { supported, state, start, stop };
}

export function OwnTakeRecorder({ consent, onConsent, url, onUrl, maxMs, audioLabel, hint, deniedHint }: {
  consent: boolean; onConsent: (v: boolean) => void; url: string | null; onUrl: (url: string | null) => void;
  /** A take longer than this is cut off. */
  maxMs: number; audioLabel: string; hint: string; deniedHint: string;
}) {
  const { supported, state, start, stop } = useTakeRecorder(onUrl, maxMs);
  if (!supported) return null;
  return (
    <div className="audio-box">
      <label className="radio"><input type="checkbox" checked={consent} disabled={state === "recording"}
        onChange={e => { onConsent(e.target.checked); if (!e.target.checked) onUrl(null); }} /> {OWN_TAKE_CONSENT_UK}</label>
      <div className="actions">
        {state === "recording"
          ? <button type="button" className="btn secondary" onClick={() => stop()}><Icon name="stop" /> Зупинити запис</button>
          : <button type="button" className="btn secondary" disabled={!consent} onClick={() => void start()}><Icon name="mic" /> {url ? "Записати себе ще раз" : "Записати себе"}</button>}
      </div>
      {state === "recording" && <p role="status">Іде запис…</p>}
      {state === "denied" && <p className="feedback warn" role="alert">Мікрофон недоступний або доступ не дозволено. {deniedHint}</p>}
      {url && state !== "recording" && <>
        <p className="muted">{hint}</p>
        <audio controls preload="none" src={url} aria-label={audioLabel} />
      </>}
    </div>
  );
}
