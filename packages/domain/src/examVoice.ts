/**
 * The voice that leads through the listening and the speaking part of a run like the test day (EXAM-05, EXAM-PILLAR-04;
 * research/yki/29 «Голос веде частину»). In the practice tests of the Finnish National Agency for Education a voice says when
 * to read, when to listen, when the preparation starts and ends and when to speak; reading and writing have no voice.
 *
 *  - The words are this simulation's own, one short sentence for each moment. They say what happens now, never anything about a task.
 *  - Whatever the voice says stands on the screen too: the voice can be put off, and a sentence that cannot sound is skipped.
 *  - A pause for reading, preparing or answering begins after its sentence, so the voice takes no time from the learner.
 *
 * Pure and framework-free: which sentences belong to which moment. The recordings are found by their text (content/examVoice.ts).
 */
import type { ExamItem } from "./exam.ts";
import { numberFi } from "./spokenNumbers.ts";

export const RUN_CUES = {
  // listening
  "whole-then-parts": "Kuulet äänitteen ensin kokonaan ja sitten osissa.", "twice-whole": "Kuulet äänitteen kaksi kertaa.",
  "read-one": "Lue ensin kysymys.", "read-many": "Lue ensin kysymykset.", listen: "Kuuntele nyt.", again: "Kuulet äänitteen uudelleen.", "in-parts": "Nyt kuulet äänitteen osissa.",
  "answer-one": "Vastaa kysymykseen.", "answer-many": "Vastaa kysymyksiin.", "part-1": "Osa yksi.", "part-2": "Osa kaksi.", "part-3": "Osa kolme.",
  // speaking
  "name-start": "Sano sukunimesi ja etunimesi.", "name-end": "Sano vielä etunimesi ja sukunimesi.", "task-1": "Tehtävä yksi.", "task-2": "Tehtävä kaksi.", "task-3": "Tehtävä kolme.", "task-4": "Tehtävä neljä.",
  "read-task": "Lue ensin tehtävä.", prepare: "Valmisteluaika alkaa.", "prepare-over": "Valmisteluaika päättyi. Puhu merkkiäänen jälkeen.",
  "read-talk": "Lue tilanne. Keskustelu alkaa kohta.", talk: "Keskustelu alkaa.", "read-situation": "Lue tilanne.", situation: "Kuuntele tilanne.", speak: "Puhu merkkiäänen jälkeen.",
  "next-page": "Siirry seuraavalle sivulle merkkiäänen jälkeen.",
  over: "Kiitos. Puhumisen osa päättyi.",
} as const satisfies Record<string, string>;
export type RunCue = keyof typeof RUN_CUES;
/** The last sentence before a part of the run starts. */
export const PART_BEGINS = { clock: "Aika alkaa, kun aloitat osan.", itself: "Kun aloitat osan, se etenee itsestään loppuun asti." } as const;
/** About how long one sentence takes, for the length of a part said before it starts (the measured mean is about two seconds). */
export const CUE_SECONDS = 2;

type Turn = Pick<ExamItem, "id" | "sourceId" | "taskKind" | "line" | "said">;
const kindOf = (t: Turn) => t.taskKind ?? t.sourceId;
/** What the voice says before a moment of the speaking part: the time to read a task, its preparation, the partner or the situation, the answer. */
export function talkCues(turns: readonly Turn[], item: Turn, moment: "read" | "prepare" | "sound" | "answer"): RunCue[] {
  const first = turns.find(t => t.sourceId === item.sourceId)?.id === item.id;
  if (moment === "prepare") return ["prepare"];
  if (moment === "read") {
    const kinds = turns.map(kindOf).filter((k, i, all) => all.indexOf(k) === i), n = kinds.indexOf(kindOf(item)) + 1;
    const number = `task-${n}`;
    const opens = turns.find(t => kindOf(t) === kindOf(item))?.id === item.id && number in RUN_CUES ? [number as RunCue] : [];
    return [...opens, item.line ? "read-talk" : item.said ? "read-situation" : "read-task"];
  }
  // Inside a conversation nobody announces a line or an answer: the partner speaks, the signal sounds.
  if (moment === "sound") return item.said ? ["situation"] : item.line && first ? ["talk"] : [];
  return item.line ? [] : item.said ? ["speak"] : ["prepare-over"];
}

/** A sentence of the instructions as it is read aloud: its numbers in words. */
export const spokenFi = (fi: string): string => fi.replace(/\d+/g, d => numberFi(Number(d)));
