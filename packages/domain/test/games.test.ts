import { describe, expect, it } from "vitest";
import {
  bestTold, blankState, completeGame, followEnd, forbiddenWords, goodGameDraft, guideEnd, isTheWord, makeRoom, makeTrip, puzzleEnd, puzzleProblems, puzzleSolutions, putEnd, replayFollow, replayPut, replayPuzzle, replayRiddle, replayTell,
  riddleEnd, saveTold, saveToldBack, tellEnd, toldReturns, toldReturnsDue, type Puzzle, type Riddle, type RoomTask,
} from "../src/index.ts";

const NOW = new Date("2026-12-26T10:00:00Z");
const group = (values_fi: string[]) => ({ name_fi: "", name_uk: "", values_fi, values_uk: values_fi }), clue = (...rules: Puzzle["clues"][number]["rules"]) => ({ fi: "", uk: "", rules });
const puzzle: Puzzle = { id: "p", level: "A2.1", title_uk: "", intro_fi: "", intro_uk: "", words: [], groups: [group(["Anna", "Mikko", "Liisa"]), group(["kahvi", "tee", "mehu"])], clues: [clue(["not", "0:0", "1:0"], ["not", "0:0", "1:1"]), clue(["not", "0:1", "1:0"])] };
const riddle: Riddle = { id: "r", level: "A2.1", word_fi: "loma", word_uk: "відпустка", accept_fi: ["kesäloma"], clues: [{ fi: "1", uk: "" }, { fi: "2", uk: "" }, { fi: "3", uk: "" }] };

describe("games: played again from what the learner did (gamification, SENS-09, COG-11)", () => {
  it("the first answer is the one that counts; the text open before it makes it reading", () => {
    const t = makeTrip("follow", 7, 2), wrong = t.town.places.find(p => p !== t.goal)!;
    expect(followEnd(t, [`tap:${t.goal}`])!.answer).toEqual({ skill: "listening", correct: true, text: t.goal });
    expect(replayFollow(t, [`tap:${wrong}`])).toMatchObject({ phase: "again", text: true, right: false });
    expect(followEnd(t, [`tap:${wrong}`])).toBeNull();
    expect(followEnd(t, [`tap:${wrong}`, `tap:${t.goal}`, "tap:koulu"])!.answer).toEqual({ skill: "listening", correct: false, text: `${wrong}, ${t.goal}` });
    expect(followEnd(t, ["text", `tap:${t.goal}`])!.answer!.skill).toBe("reading");
  });
  it("a room is heard step by step: a wrong first place stays in the record, the thing still ends where it was asked", () => {
    const t = makeRoom("put", 5, 3), [a, b, c] = t.steps!;
    const all = replayPut(t, [`put:${a!.thing}>${a!.to}`, `put:${b!.thing}>${a!.to}`, `put:${b!.thing}>${a!.to}`, "next", `put:${c!.thing}>${c!.to}`]);
    expect(all).toMatchObject({ phase: "done", firsts: [true, false, true] });
    for (const s of t.steps!) expect(all.room[s.thing]).toBe(s.to);
    expect(putEnd(t, [`put:${a!.thing}>${a!.to}`])).toBeNull();
  });
  it("«beside the table» is also between the table and the bed", () => {
    const t: RoomTask = { id: "x", level: "", kind: "put", title_uk: "", intro_uk: "", start: { lamppu: "rug-on" }, steps: [{ fi: "", uk: "", thing: "lamppu", to: "table-beside" }] };
    expect(replayPut(t, ["put:lamppu>between"])).toMatchObject({ phase: "done", firsts: [true], room: { lamppu: "between" } });
  });
  it("own words: every message moves the world, the whole record is the learner's Finnish and is never graded", () => {
    const g = makeTrip("guide", 11, 2), end = guideEnd(g, ["say:Käänny oikealla.", ...g.model_fi!.map(l => `say:${l}`)])!;
    expect(end.told).toMatchObject({ stops: 1 });
    const t = makeRoom("tell", 3, 3), said = t.model_fi!.map(l => `say:${l}`);
    expect(tellEnd(t, said.slice(0, 2))).toBeNull();
    expect(replayTell(t, [...said.slice(0, 2), "reset"]).room).toEqual(t.start);
    const state = completeGame(blankState(), tellEnd(t, said)!, NOW), d = state.diagnostics.at(-1)!;
    expect(d).toMatchObject({ skill: "writing", status: "ungraded", taskId: t.id });
    expect(d.correct).toBeUndefined();
    expect(bestTold(state, t.id)).toMatchObject({ steps: 3, stops: 0 });
  });
  it("a puzzle: one solution, a check names the clue that does not fit, the first check is the answer", () => {
    expect([puzzleProblems(puzzle), puzzleSolutions(puzzle).length]).toEqual([[], 1]);
    const bad = 'check:[[0,1,2]]', good = 'check:[[2,1,0]]';
    expect(replayPuzzle(puzzle, [bad])).toMatchObject({ done: false, checks: [{ broken: 0 }] });
    expect(puzzleEnd(puzzle, [bad, good])!.answer).toMatchObject({ skill: "reading", correct: false });
    expect(puzzleEnd(puzzle, [good])!.answer!.correct).toBe(true);
    expect(replayPuzzle(puzzle, ["show"]).done).toBe(false);                 // nothing is shown before an own attempt
    expect(replayPuzzle(puzzle, ["check:nonsense", 'check:[[0,0,1]]']).checks).toEqual([]);
  });
  it("a riddle: a wrong guess opens the next clue, the answer is shown only after the last one", () => {
    expect(replayRiddle(riddle, ["guess:työ"])).toMatchObject({ clues: 2, done: false });
    expect(replayRiddle(riddle, ["show"]).done).toBe(false);
    expect(replayRiddle(riddle, ["clue", "guess:Kesäloma!"])).toMatchObject({ done: true, solved: 2 });
    expect(riddleEnd(riddle, ["clue", "clue", "show"])!.answer!.correct).toBe(false);
    // the first guess is the answer that counts; a word found after a «no» and one more clue is still found, but is no evidence
    expect(riddleEnd(riddle, ["clue", "guess:loma"])!.answer).toMatchObject({ correct: true, skill: "listening" });
    expect(replayRiddle(riddle, ["guess:työ", "guess:loma"])).toMatchObject({ done: true, solved: 2, first: false });
    expect(riddleEnd(riddle, ["guess:työ", "text", "guess:loma"])!.answer).toMatchObject({ correct: false, skill: "listening" });
    expect(riddleEnd(riddle, ["text", "guess:loma"])!.answer).toMatchObject({ correct: true, skill: "reading" });
    expect([isTheWord(riddle, " LOMA "), isTheWord(riddle, "lomalla")]).toEqual([true, false]);
  });
  it("the own explanation comes back after three days without its word, once, and stays ungraded", () => {
    const word = { id: "gx-t-x" }, s = saveTold(blankState(), word, "Silloin ei ole töitä.", NOW);
    expect(toldReturns([word], s)[0]).toMatchObject({ own: "Silloin ei ole töitä.", opens: "2026-12-29" });
    expect(toldReturnsDue([word], s, "2026-12-28")).toEqual([]);
    expect(toldReturnsDue([word], s, "2026-12-29")).toHaveLength(1);
    const back = saveToldBack(s, word, "loma", true, new Date("2026-12-29T10:00:00Z"));
    expect(toldReturns([word], back)).toEqual([]);
    expect(back.diagnostics.every(d => d.status === "ungraded")).toBe(true);
    expect(() => saveTold(blankState(), word, "  ")).toThrow();
  });
  it("forbidden words: the word, its accepted twins and its neighbours in any form", () => {
    const read = (w: string) => (({ portaita: [{ lemma: "porras" }], portaat: [{ lemma: "porras" }], hissillä: [{ lemma: "hissi" }], nostin: [{ lemma: "nostin" }] }) as Record<string, { lemma: string }[]>)[w] ?? [];
    const lex = { read } as unknown as Parameters<typeof forbiddenWords>[2], x = { word_fi: "hissi", accept_fi: ["nostin"], avoid: ["portaat"] };
    expect(forbiddenWords("Hissillä ei tarvitse portaita, nostin vie ylös.", x, lex)).toEqual(["Hissillä", "portaita", "nostin"]);
    expect(forbiddenWords("Hissillä pääsee, hissi", x, null)).toEqual(["hissi"]);
  });
  it("a draft that cannot be trusted is not opened", () => {
    const d = { id: "a", seed: null, size: 2, events: ["say:Moi"], value: "", savedAt: "" };
    expect(goodGameDraft(d, "a")).toBe(d);
    for (const bad of [{ ...d, id: "b" }, { ...d, seed: 1.5 }, { ...d, events: [1] }, { ...d, size: 9 }, null]) expect(goodGameDraft(bad, "a")).toBeNull();
  });
});
