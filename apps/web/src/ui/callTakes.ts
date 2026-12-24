import { useCallback, useEffect, useRef, useState } from "react";
import { dropSound, soundUrl } from "./OwnTake.tsx";

/**
 * The learner's own turns of a phone call (LEARN-10, R04-L2): one microphone for the whole call, one take for each turn, so
 * nothing is recorded while the partner speaks. The same promise as every own take: only after the own consent tick, only
 * in this tab, never stored, sent or judged, and gone with its owner.
 */
export interface Take { url: string; sound: Blob }
export type MicState = "off" | "on" | "denied";

export function useCallTakes(maxMs: number) {
  const supported = typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";
  const [mic, setMic] = useState<MicState>("off");
  const [takes, setTakes] = useState<Record<number, Take>>({});
  const [recording, setRecording] = useState(false);
  const stream = useRef<MediaStream | null>(null), recorder = useRef<MediaRecorder | null>(null), timer = useRef<number | undefined>(undefined);
  const alive = useRef(true), kept = useRef<Record<number, Take>>({});
  /** Ends the take that runs. `keep` = false: the line is asked for again, so the turn starts over. */
  const end = useCallback((keep = true) => {
    window.clearTimeout(timer.current);
    const r = recorder.current;
    recorder.current = null;
    setRecording(false);
    if (r && r.state === "recording") { if (!keep) r.onstop = null; r.stop(); }
  }, []);
  const close = useCallback(() => { end(); stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; if (alive.current) setMic(m => m === "denied" ? m : "off"); }, [end]);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      window.clearTimeout(timer.current);
      if (recorder.current?.state === "recording") recorder.current.stop();
      stream.current?.getTracks().forEach(t => t.stop());
      for (const t of Object.values(kept.current)) dropSound(t.url);
      kept.current = {};
    };
  }, []);
  /** Asks for the microphone; the call goes on without it too. */
  async function open(): Promise<boolean> {
    if (!supported) return false;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) { s.getTracks().forEach(t => t.stop()); return false; }        // the owner went while the browser asked
      stream.current = s; setMic("on");
      return true;
    } catch { if (alive.current) setMic("denied"); return false; }
  }
  /** The own turn begins: the partner's line has just ended. */
  function begin(turn: number): void {
    if (!stream.current || recorder.current) return;
    try {
      const r = new MediaRecorder(stream.current), chunks: Blob[] = [];
      r.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      r.onstop = () => {
        if (!alive.current || chunks.length === 0) return;
        const sound = new Blob(chunks, { type: r.mimeType || "audio/webm" }), old = kept.current[turn];
        if (old) dropSound(old.url);
        kept.current = { ...kept.current, [turn]: { url: soundUrl(sound), sound } };
        setTakes(kept.current);
      };
      r.start(); recorder.current = r; setRecording(true);
      timer.current = window.setTimeout(() => end(), maxMs);
    } catch { setMic("denied"); }
  }
  return { supported, mic, takes, recording, open, begin, end, close };
}
