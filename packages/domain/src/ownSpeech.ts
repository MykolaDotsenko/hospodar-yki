/**
 * The learner's own speech as text (LEARN-10, R04; fluency-432, prompted-self-repair): the learner hears the own recording in
 * short parts and writes down what was really said; the text can then be broken down like any other own text. Nothing here
 * recognises speech: the recording is only cut at its own silences (speechPauses.ts).
 */
import type { PauseProfile, Stretch } from "./speechPauses.ts";

/** A part long enough to hold a thought and short enough to be written from memory. */
export const PART_MAX_SECONDS = 8;

/** Stretches of speech joined into parts of at most `max` seconds; a longer unbroken stretch stays whole. */
export function speechParts(p: PauseProfile, max = PART_MAX_SECONDS): Stretch[] {
  const parts: Stretch[] = [];
  for (const r of p.runs) {
    const last = parts[parts.length - 1];
    if (last && r.end - last.start <= max) last.end = r.end; else parts.push({ ...r });
  }
  return parts;
}

const wordsIn = (text: string) => text.split(/\s+/).filter(w => /\p{L}|\p{N}/u.test(w)).length;

/** What can be counted without judging anything: words, seconds from the first to the last sound, and the silences between. */
export function speechFacts(p: PauseProfile, text: string): { words: number; seconds: number; pauses: number; silence: number } {
  return { words: wordsIn(text), seconds: p.seconds, pauses: p.pauses.length, silence: p.pauses.reduce((n, s) => n + s.end - s.start, 0) };
}

/**
 * A ready request for a language helper the learner already uses elsewhere (a person or an assistant program). The app sends
 * nothing: the learner copies it. It asks for the message first, then a few mistakes with reasons, and never for a level.
 */
export function helperRequest({ skill, prompt_fi, response_fi }: { skill: "writing" | "speaking"; prompt_fi: string; response_fi: string }): string {
  return `Я готуюся до іспиту YKI suomi, keskitaso (B1–B2). Нижче моє завдання і моя ${skill === "speaking" ? "усна відповідь, записана словами" : "письмова відповідь"} фінською. Відповідай українською.

1. Чи виконано завдання: що сказано, чого бракує?
2. П'ять найважливіших помилок: моє речення, як правильно, чому (одне речення).${skill === "speaking" ? " Розмовні форми, як-от «mä oon», не вважай помилками." : ""}
3. Що вже вийшло добре?
4. Одне схоже коротке завдання без готової відповіді.

Не переписуй увесь текст за мене й не називай рівень. Якщо в чомусь не маєш певності, так і скажи.

Завдання:
${prompt_fi.trim()}

Моя відповідь:
${response_fi.trim()}
`;
}
