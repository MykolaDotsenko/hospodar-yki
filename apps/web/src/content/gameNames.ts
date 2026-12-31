/** The names of «Ігри» (rule-index-plugin.ts): enough for the learning page and an unfinished game. The tasks load with their own screen. */
import trips from "virtual:game-trip-index";
import rooms from "virtual:game-room-index";
import faces from "virtual:game-face-index";
import cafes from "virtual:game-cafe-index";
import puzzles from "virtual:game-puzzle-index";
import riddles from "virtual:game-riddle-index";
import words from "virtual:game-word-index";
import { gameKind, gameToday, knownTaskIds, toldReturnsDue, type LearnerState, type StudyWord } from "@hospodar/domain";
import { countUk } from "../ui/formatUk.ts";
import { learnerPool } from "./release.ts";

export interface GameName { id: string; level: string; title_uk?: string; word_uk?: string }
export const gameNames: readonly GameName[] = learnerPool([...trips, ...rooms, ...faces, ...cafes, ...puzzles, ...riddles, ...words]);
export const gameTitle = (id: string): string | null => { const n = gameNames.find(g => g.id === id); return id.startsWith("gc-") ? n?.title_uk ?? "Нова дорога" : id.startsWith("gr-") ? n?.title_uk ?? "Нова кімната" : id.startsWith("gf-new") ? "Знайди людину" : id.startsWith("gk-new") ? "Кав'ярня: нові гості" : n?.title_uk ?? (id.startsWith("gx-r-") ? "Відгадай слово" : id.startsWith("gx-t-") ? "Поясни слово" : null); };
/** The name of a kind of game (gameKind in the domain). */
export const GAME_KIND_UK: Readonly<Record<string, string>> = { gc: "Кур'єр", gr: "Кімната", gf: "Знайди людину", gk: "Кав'ярня", gp: "Хто є хто", "gx-r": "Відгадай слово", "gx-t": "Поясни слово" };

const KIND_NOTE: Readonly<Record<string, string>> = {
  gc: "Кур'єр іде туди, куди ведуть слова", gr: "Речі стають туди, куди скажеш", gf: "Питай фінською або слухай опис", gk: "Почуй замовлення й перекажи кухні",
  gp: "Прочитай підказки й з'ясуй, хто, де й коли", "gx-r": "Три підказки на слух", "gx-t": "Поясни слово, не називаючи його",
};
export interface GameOffer { kind: "crossword" | "back" | "game"; id: string | null; label: string; note: string }
/** The game of the day in words: the learning page names it and «Ігри» opens with it, so the two never disagree. */
export function playToday(words: readonly Pick<StudyWord, "fi" | "uk" | "card">[], state: LearnerState): GameOffer | null {
  if (gameNames.length === 0) return null;
  const play = gameToday({ words, games: gameNames, done: knownTaskIds(state), backs: toldReturnsDue(gameNames.filter(g => g.id.startsWith("gx-t-")), state).map(r => `${r.word.id}-back`) });
  if (play.kind === "crossword") return { kind: "crossword", id: null, label: "кросворд із твоїх слів", note: `${countUk(play.words, ["слово чекає", "слова чекають", "слів чекають"])} повторення: згадай і впиши` };
  if (play.kind === "back") return { kind: "back", id: play.id, label: "відгадай власне пояснення", note: "Твій текст без слова: чи зрозуміло, про що він?" };
  return play.kind === "game" ? { kind: "game", id: play.id, label: GAME_KIND_UK[gameKind(play.id)]!, note: KIND_NOTE[gameKind(play.id)]! } : null;
}
