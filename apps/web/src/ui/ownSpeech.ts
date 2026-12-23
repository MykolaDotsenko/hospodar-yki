/**
 * The learner's own recording read on the device (LEARN-10, fluency-432): the browser decodes it, the pauses are counted
 * (domain speechPauses.ts) and the same sound is kept as a plain WAV in memory, so that any place of it can be played —
 * a take from MediaRecorder has no index to jump by. Nothing is sent or stored.
 */
const RATE = 16_000;
export interface Speech { samples: Float32Array; rate: number }

export async function decodeSpeech(blob: Blob): Promise<Speech> {
  const w = window as unknown as { OfflineAudioContext?: typeof OfflineAudioContext; webkitOfflineAudioContext?: typeof OfflineAudioContext };
  const Ctx = w.OfflineAudioContext ?? w.webkitOfflineAudioContext;
  if (!Ctx) throw new Error("NO_DECODER");
  const bytes = await blob.arrayBuffer();
  let ctx: OfflineAudioContext;
  try { ctx = new Ctx(1, 1, RATE); } catch { ctx = new Ctx(1, 1, 44_100); }                  // older Safari knows only the usual rates
  const sound = await ctx.decodeAudioData(bytes);
  return { samples: sound.getChannelData(0), rate: sound.sampleRate };
}

/** 16-bit mono WAV of the whole recording. */
export function wavOf({ samples, rate }: Speech): Blob {
  const head = new DataView(new ArrayBuffer(44)), size = samples.length * 2;
  const text = (at: number, s: string) => { for (let i = 0; i < s.length; i++) head.setUint8(at + i, s.charCodeAt(i)); };
  text(0, "RIFF"); head.setUint32(4, 36 + size, true); text(8, "WAVEfmt ");
  head.setUint32(16, 16, true); head.setUint16(20, 1, true); head.setUint16(22, 1, true);
  head.setUint32(24, rate, true); head.setUint32(28, rate * 2, true); head.setUint16(32, 2, true); head.setUint16(34, 16, true);
  text(36, "data"); head.setUint32(40, size, true);
  const body = new Int16Array(samples.length);                                               // every platform the app runs on is little-endian
  for (let i = 0; i < samples.length; i++) body[i] = Math.max(-1, Math.min(1, samples[i]!)) * 32_767;
  return new Blob([head.buffer, body.buffer], { type: "audio/wav" });
}
