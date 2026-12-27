// @ts-expect-error Node only: the word lists are files of their own, not part of the bundle
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { brokenClue, cafeLine, cafeProblems, forbiddenWords, goodQuestions, openFaces, puzzleSolutions, TOLD_MIN_WORDS, toldWordCount, traitLine } from "@hospodar/domain";
import { FinnishLexicon } from "@hospodar/domain/finnish";
import { gameNames, gameTitle } from "./gameNames.ts";
import { cafeLines, cafesAll, faceLines, facesAll, gameLinesAll, gameVoice, makeCafe, makeFaceTask, makeRoom, makeTrip, puzzleProblems, puzzlesAll, riddlesAll, roomLines, roomsAll, toldVoice, toldWordsAll, tripLines, tripsAll } from "./games.ts";

const read = (p: string) => JSON.parse(readFileSync(new URL(`../../../../knowledge/dictionaries/fi/${p}`, import.meta.url), "utf8"));
const lex = new FinnishLexicon({ ...read("word-classes-v1.json"), words: read("inflection-types-v1.json").words });

describe("«Ігри»: the banks (gamification, task-based, productive-paraphrasing; SENS-09, GAM-01)", () => {
  it("games: every puzzle has exactly one solution, needs each of its clues, and the answer is not the order in which the options are listed", () => {
    for (const p of puzzlesAll) {
      expect(puzzleProblems(p), p.id).toEqual([]);
      const all = puzzleSolutions(p);
      expect(all, p.id).toHaveLength(1);
      expect(brokenClue(p, all[0]!), p.id).toBeNull();
      p.clues.forEach((_, i) => expect(puzzleSolutions({ ...p, clues: p.clues.filter((__, k) => k !== i) }).length, `${p.id} without clue ${i + 1}`).toBeGreaterThan(1));
      // people are listed in some order; no other group may simply follow it
      for (const row of all[0]!) expect(row.every((v, i) => v === i), `${p.id}: listing order`).toBe(false);
    }
  });
  it("games: no clue and no model explanation holds the word it is about or a word the learner must do without", { timeout: 30_000 }, () => {
    for (const r of riddlesAll) for (const c of r.clues) expect(forbiddenWords(c.fi, { word_fi: r.word_fi, accept_fi: r.accept_fi, avoid: [] }, lex), `${r.id}: ${c.fi}`).toEqual([]);
    for (const w of toldWordsAll) {
      expect(forbiddenWords(w.model_fi, w, lex), `${w.id}: ${w.model_fi}`).toEqual([]);
      expect(toldWordCount(w.model_fi), w.id).toBeGreaterThanOrEqual(TOLD_MIN_WORDS);
      expect(forbiddenWords(w.word_fi, w, lex), w.id).toHaveLength(1);
    }
  });
  it("games: a new way and a new room are put together only from proofread sentences, and everything a game says has its recording", () => {
    const known = new Set(gameLinesAll.flatMap(s => s.lines.map(l => l.fi)));
    expect(gameLinesAll.map(s => s.lines.map(l => l.fi))).toEqual([tripLines(), roomLines(), faceLines(), cafeLines()].map(x => x.map(l => l.fi)));
    const silent: string[] = [], say = (id: string, lines: readonly string[]) => lines.forEach((fi, i) => { if (!gameVoice(id, i, fi)) silent.push(`${id}: ${fi}`); });
    for (let seed = 1; seed <= 60; seed++) {
      const trip = makeTrip("follow", seed, (1 + seed % 3) as 1 | 2 | 3), room = makeRoom("put", seed, (3 + seed % 3) as 3 | 4 | 5);
      for (const fi of [...trip.lines_fi!, ...room.steps!.map(s => s.fi)]) expect(known.has(fi), fi).toBe(true);
      const find = openFaces(makeFaceTask("find", seed, 1 + seed % 3)).says.map(x => traitLine(x.trait, x.yes).fi), cafe = makeCafe(seed, 2 + seed % 4).orders.map(o => cafeLine(o).fi);
      for (const fi of [...find, ...cafe]) expect(known.has(fi), fi).toBe(true);
      say("gf-new-find", find); say("gk-new-order", cafe);
      say("gc-new-follow", trip.lines_fi!); say("gr-new-put", room.steps!.map(s => s.fi));
    }
    for (const t of tripsAll) say(t.id, t.lines_fi ?? []);
    for (const t of roomsAll) say(t.id, (t.steps ?? []).map(s => s.fi));
    for (const t of facesAll) say(t.id, t.lines_fi ?? []);
    for (const t of cafesAll) say(t.id, t.lines_fi);
    say("gl-faces-said", faceLines().map(l => l.fi));
    for (const r of riddlesAll) say(r.id, r.clues.map(c => c.fi));
    expect([...silent, ...toldWordsAll.filter(w => !toldVoice(w.id)).map(w => w.id)]).toEqual([]);
  });
  it("games: the written-down people, descriptions and orders are the ones the game really makes, and the model questions find the person", () => {
    for (const row of facesAll) {
      const g = openFaces(row);
      expect(g.target, row.id).toBe(row.target);
      if (row.kind === "find") expect(g.says.map(x => traitLine(x.trait, x.yes).fi), row.id).toEqual(row.lines_fi);
      else expect(goodQuestions(g), row.id).toEqual(row.model_fi);
    }
    for (const t of cafesAll) { expect(cafeProblems(t), t.id).toEqual([]); expect(t.orders.map(o => cafeLine(o).fi), t.id).toEqual(t.lines_fi); }
  });
  it("games: the light list holds every task once, with its name", () => {
    const ids = [...tripsAll, ...roomsAll, ...facesAll, ...cafesAll, ...puzzlesAll, ...riddlesAll, ...toldWordsAll].map(x => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(gameNames.map(n => n.id)).toEqual(ids);
    for (const id of [...ids, "gc-new-follow", "gr-new-tell", "gf-new-find", "gf-new-ask", "gk-new-order"]) expect(gameTitle(id), id).toBeTruthy();
  });
});
