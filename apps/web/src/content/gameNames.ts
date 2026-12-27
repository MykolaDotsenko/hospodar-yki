/** The names of «Ігри» (rule-index-plugin.ts): enough for the learning page and an unfinished game. The tasks load with their own screen. */
import trips from "virtual:game-trip-index";
import rooms from "virtual:game-room-index";
import faces from "virtual:game-face-index";
import cafes from "virtual:game-cafe-index";
import puzzles from "virtual:game-puzzle-index";
import riddles from "virtual:game-riddle-index";
import words from "virtual:game-word-index";
import { learnerPool } from "./release.ts";

export interface GameName { id: string; level: string; title_uk?: string; word_uk?: string }
export const gameNames: readonly GameName[] = learnerPool([...trips, ...rooms, ...faces, ...cafes, ...puzzles, ...riddles, ...words]);
export const gameTitle = (id: string): string | null => { const n = gameNames.find(g => g.id === id); return id.startsWith("gc-") ? n?.title_uk ?? "Нова дорога" : id.startsWith("gr-") ? n?.title_uk ?? "Нова кімната" : id.startsWith("gf-new") ? "Знайди людину" : id.startsWith("gk-new") ? "Кав'ярня: нові гості" : n?.title_uk ?? (id.startsWith("gx-r-") ? "Відгадай слово" : id.startsWith("gx-t-") ? "Поясни слово" : null); };
/** The name of a kind of game (gameKind in the domain). */
export const GAME_KIND_UK: Readonly<Record<string, string>> = { gc: "Кур'єр", gr: "Кімната", gf: "Знайди людину", gk: "Кав'ярня", gp: "Хто є хто", "gx-r": "Відгадай слово", "gx-t": "Поясни слово" };
