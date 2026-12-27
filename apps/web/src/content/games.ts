/**
 * The banks of «Ігри» (gamification, task-based; SENS-09): original tasks, proofread by an AI language editor; games.test.ts
 * proves that every way leads to its house, every room can be put right with its model and every puzzle has one solution.
 * Loaded only by their own screen; the counts for the learning page: gameNames.ts.
 */
import { cafeLines, cafeProblems, faceLines, makeCafe, makeFaceTask, makeRoom, makeTrip, puzzleProblems, roomLines, roomProblems, tripLines, tripProblems, type CafeTask, type CourierTrip, type FaceTask, type Puzzle, type Riddle, type RoomTask, type ToldWord } from "@hospodar/domain";
import courier from "../../../../learning/exercises/games/courier-v1.json";
import room from "../../../../learning/exercises/games/room-v1.json";
import faces from "../../../../learning/exercises/games/faces-v1.json";
import cafe from "../../../../learning/exercises/games/cafe-v1.json";
import who from "../../../../learning/exercises/games/who-is-who-v1.json";
import told from "../../../../learning/exercises/games/words-told-v1.json";
import lines from "../../../../learning/exercises/games/game-lines-v1.json";
import { learnerPool } from "./release.ts";

export const tripsAll = (courier as unknown as { trips: CourierTrip[] }).trips, roomsAll = (room as unknown as { rooms: RoomTask[] }).rooms;
/** A task of «Знайди людину» as it is written down: the seed makes the people, the rest is there to be read and compared (games.test.ts). */
export type FaceRow = FaceTask & { target: string; lines_fi?: string[]; model_fi?: string[] };
export const facesAll = (faces as unknown as { tasks: FaceRow[] }).tasks, cafesAll = (cafe as unknown as { tasks: CafeTask[] }).tasks;
export const puzzlesAll = (who as unknown as { puzzles: Puzzle[] }).puzzles;
export const riddlesAll = (told as unknown as { riddles: Riddle[] }).riddles, toldWordsAll = (told as unknown as { words: ToldWord[] }).words;
export interface GameLines { id: string; level: string; title_uk: string; lines: { fi: string; uk: string }[] }
export const gameLinesAll = (lines as unknown as { sets: GameLines[] }).sets;
const broken = tripsAll.find(t => tripProblems(t).length > 0) ?? roomsAll.find(t => roomProblems(t).length > 0) ?? cafesAll.find(t => cafeProblems(t).length > 0);
if (broken) throw new Error(`An invalid game task: ${broken.id}`);
export const trips: readonly CourierTrip[] = learnerPool(tripsAll), rooms: readonly RoomTask[] = learnerPool(roomsAll), puzzles: readonly Puzzle[] = learnerPool(puzzlesAll);
export const riddles: readonly Riddle[] = learnerPool(riddlesAll), toldWords: readonly ToldWord[] = learnerPool(toldWordsAll);
export const faceTasks: readonly FaceRow[] = learnerPool(facesAll), cafeTasks: readonly CafeTask[] = learnerPool(cafesAll);
/** New tasks are made of proofread sentences only: without them there are none. */
const open = new Set(learnerPool(gameLinesAll).map(s => s.id));
export const newTrips = open.has("gl-courier"), newRooms = open.has("gl-room"), newFaces = open.has("gl-faces"), newOrders = open.has("gl-cafe");
export { cafeLines, faceLines, makeCafe, makeFaceTask, makeRoom, makeTrip, puzzleProblems, roomLines, tripLines };

const files = import.meta.glob("../../../../assets/audio/games/*.ogg", { query: "?url", import: "default", eager: true }) as Record<string, string>;
const file = (name: string): string | null => files[`../../../../assets/audio/games/${name}.ogg`] ?? null;
const nn = (at: number) => `t${String(at + 1).padStart(2, "0")}`;
const madeOf = new Map(gameLinesAll.flatMap(s => s.lines.map((l, i) => [l.fi, `${s.id}-${nn(i)}`] as const)));
/** The recording of a task's sentence by its place; a made-up task's sentence has the recording of its own words (scripts/render_game_audio.py). */
export const gameVoice = (id: string, at: number, fi: string): string | null => file(`${id}-${nn(at)}`) ?? (madeOf.has(fi) ? file(madeOf.get(fi)!) : null);
export const toldVoice = (id: string): string | null => file(id);
