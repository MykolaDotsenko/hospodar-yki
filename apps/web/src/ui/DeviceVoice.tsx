import { useEffect, useState } from "react";
import { Icon } from "./icons.tsx";

/**
 * Hearing one word of the learner's dictionary: the Finnish voice the phone or computer already has. It is a synthetic
 * voice and the button says so; it is never offered as a native speaker or as listening practice. Only a voice that
 * works on the device itself (`localService`): a browser's network voice would send the learner's word to a server.
 * Without such a voice there is no button.
 */
export function useFinnishVoice(): SpeechSynthesisVoice | null {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  useEffect(() => {
    const synth = typeof speechSynthesis === "undefined" ? null : speechSynthesis;
    if (!synth) return;
    const find = () => setVoice(synth.getVoices().find(v => v.localService && /^fi\b/i.test(v.lang)) ?? null);
    find();
    synth.addEventListener?.("voiceschanged", find);
    return () => { synth.removeEventListener?.("voiceschanged", find); synth.cancel(); };
  }, []);
  return voice;
}

export function SayWord({ text, voice }: { text: string; voice: SpeechSynthesisVoice | null }) {
  if (!voice) return null;
  const say = () => {
    speechSynthesis.cancel();                                              // a second press starts again instead of queueing
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice; u.lang = voice.lang; u.rate = 0.9;
    speechSynthesis.speak(u);
  };
  return (
    <div className="actions say-word">
      <button type="button" className="btn secondary" onClick={say}><Icon name="play" size={18} /> Послухати</button>
      <small className="muted">Синтетичний голос твого пристрою</small>
    </div>
  );
}
