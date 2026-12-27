import type { VoiceClip } from "../content/examVoice.ts";

/**
 * The one player of the simulation's voice (domain examVoice.ts): it says sentences one after another and then lets the
 * attempt go on. The attempt never depends on it: a sentence that cannot sound — offline, a format the browser lacks, a
 * refused play — is skipped at once, and one that does not end in its own time is cut. What it says stands on the screen.
 */
const GRACE_MS = 2500;
let player: HTMLAudioElement | null = null, turn = 0, timer: ReturnType<typeof setTimeout> | undefined, volume = 1;
const element = () => { if (!player && typeof Audio !== "undefined") { player = new Audio(); player.preload = "auto"; player.dataset.examVoice = ""; } return player; };

/** Says the sentences and then calls `done` once; returns the number of this talk, which `hush` can be given. */
export function sayClips(clips: readonly (VoiceClip | null)[], done: () => void, onClip?: (index: number) => void): number {
  const a = element(), mine = ++turn;
  clearTimeout(timer);
  a?.pause();
  const next = (i: number) => {
    if (mine !== turn) return;
    clearTimeout(timer);
    if (i >= clips.length) { if (a) { a.onended = null; a.onerror = null; } done(); return; }
    const clip = clips[i];
    if (!a || !clip) { next(i + 1); return; }
    let over = false;
    const on = () => { if (over || mine !== turn) return; over = true; a.pause(); next(i + 1); };
    onClip?.(i);
    a.onended = on; a.onerror = on;
    a.muted = false; a.volume = volume; a.src = clip.src;
    timer = setTimeout(on, clip.seconds * 1000 + GRACE_MS);
    void a.play().catch(on);
  };
  next(0);
  return mine;
}
/** Silence: nothing more is said and no `done` comes. With a number, only if that talk is still the one going on. */
export function hush(which?: number) {
  if (which !== undefined && which !== turn) return;
  turn++; clearTimeout(timer); player?.pause();
}
/** iOS lets a page speak later only through a player that the learner's own press has started once: this sentence, unheard. */
export function readyVoice(clip: VoiceClip | null) {
  const a = element(), mine = turn;
  if (!a || !clip) return;
  a.muted = true; a.src = clip.src;
  void a.play().then(() => { if (mine === turn) a.pause(); }, () => undefined);
}
export function voiceLoudness(v: number) { volume = v; if (player) player.volume = v; }
