/** The words of «Мій прогрес» for one skill: what holds, on how many answers it rests, what is missing. Counts, never a percentage. */
import { LEVEL_ANSWERS, LEVEL_BANDS, LEVEL_TEXTS, levelChange, type BandLook, type KeyedSkill, type LevelBand, type SkillLook } from "@hospodar/domain";
import { countUk } from "./formatUk.ts";

/** The row before there is anything to count, and while the count is being read. */
export const PROGRESS_NOTE = "Рівень завдань, перевірка й скільки зроблено";
export const LEVEL_NAME: Record<LevelBand, string> = { A: "A1.3–A2", B1: "B1", "B1+": "B1+", B2: "B2.1" };
const PIECES: Record<KeyedSkill, [string, string, string]> = { reading: ["текст", "тексти", "текстів"], listening: ["запис", "записи", "записів"] };
/** «із 3 текстів», the genitive after «у» / «з»: 1 тексті, 2+ текстах. */
const IN: Record<KeyedSkill, [string, string]> = { reading: ["тексті", "текстах"], listening: ["записі", "записах"] };
const ANSWERS: [string, string, string] = ["відповідь", "відповіді", "відповідей"];
const looked = (b: BandLook, skill: KeyedSkill) => `${b.right} з ${b.of} перших відповідей правильні, у ${b.texts} ${IN[skill][b.texts % 10 === 1 && b.texts % 100 !== 11 ? 0 : 1]}`;

export const levelTitle = (l: SkillLook): string => l.level ? `${LEVEL_NAME[l.level]}${l.sure ? "" : " · попередньо"}` : l.known ? `ще не ${LEVEL_NAME[firstMiss(l)!.band]}` : "ще замало відповідей";
const firstMiss = (l: SkillLook): BandLook | undefined => l.bands.find(b => b.state === "not_yet");
/** Why the level is what it is. */
export function levelWhy(l: SkillLook, skill: KeyedSkill): string {
  const at = l.bands.find(b => b.band === l.level) ?? firstMiss(l);
  return at ? `${LEVEL_NAME[at.band]}: ${looked(at, skill)}.` : `Рівень з'явиться після ${LEVEL_TEXTS} ${IN_GEN[skill]} однієї складності й ${LEVEL_ANSWERS} перших відповідей.`;
}
const IN_GEN: Record<KeyedSkill, string> = { reading: "текстів", listening: "записів" };
/** What the next step up still needs; null when there is no step above. */
export function levelNext(l: SkillLook, skill: KeyedSkill): string | null {
  const b = l.bands.find(x => x.band === l.next)!;
  if (l.level === "B2") return "Це найскладніші завдання застосунку.";
  if (b.band === l.level) return null;
  if (b.state === "not_yet") return l.level ? `До ${LEVEL_NAME[b.band]}: поки ${b.right} з ${b.of}, треба три правильні з чотирьох.` : null;
  const need = [b.needTexts > 0 ? `ще ${countUk(b.needTexts, PIECES[skill])}` : null, b.needAnswers > 0 ? `${b.needTexts > 0 ? "" : "ще "}${countUk(b.needAnswers, ANSWERS)}` : null].filter(Boolean).join(" і ");
  return l.level || l.known ? `Щоб судити про ${LEVEL_NAME[b.band]}: ${need}.` : b.of > 0 ? `${LEVEL_NAME[b.band]}: ${need}.` : null;
}
/** «За місяць: з A1.3–A2 до B1»; null when there is nothing to compare. */
export function levelMoved(now: SkillLook, before: SkillLook): string | null {
  const from = before.level ? LEVEL_NAME[before.level] : `рівня нижче ${LEVEL_NAME[LEVEL_BANDS[0]!]}`;
  switch (levelChange(now, before)) {
    case "up": return before.level ? `За 30 днів: з ${from} до ${LEVEL_NAME[now.level!]}.` : `За 30 днів: тепер вдаються завдання ${LEVEL_NAME[now.level!]}.`;
    case "down": return `30 днів тому було ${from}: останні відповіді слабші. Повтори знайоме й перевір себе ще раз.`;
    case "same": return "Те саме, що 30 днів тому.";
    default: return null;
  }
}
/** One cell of the month table. */
export const levelShort = (l: SkillLook): string => l.level ? LEVEL_NAME[l.level] : "—";
