import { describe, expect, it } from "vitest";
import { askEnd, FACE_NAMES, faceLines, facesLeft, findEnd, goodQuestions, hasTrait, makeFaces, makeFaceTask, openFaces, questionFor, readQuestion, readQuestions, replayAsk, replayFind, TRAITS } from "../src/index.ts";

const of = (q: string) => { const r = readQuestion(q); return r.ask ? `? ${r.ask.reply_fi}` : r.guess ?? r.trait; };
const notes = (q: string) => readQuestion(q).notes.map(n => `${n.said} → ${n.better}`);

describe("«Знайди людину»: the people and the descriptions (evidence-guided-listening, SENS-09)", () => {
  it("whatever the seed: twelve different people, and a description fits exactly one of them and needs each of its sentences", () => {
    for (let seed = 1; seed <= 90; seed++) {
      const faces = makeFaces(seed), size = 1 + seed % 2, g = openFaces(makeFaceTask("find", seed, size));
      expect(faces.map(f => f.name)).toEqual([...FACE_NAMES]);
      expect(new Set(faces.map(f => Object.keys(TRAITS).filter(id => hasTrait(f, id)).join())).size).toBe(12);
      expect(facesLeft(g.faces, g.says).map(f => f.name), `seed ${seed}`).toEqual([g.target]);
      g.says.forEach((_, i) => expect(facesLeft(g.faces, g.says.filter((__, k) => k !== i)).length).toBeGreaterThan(1));
      expect(g.says.filter(s => !s.yes)).toHaveLength(1);
      expect(openFaces(makeFaceTask("find", seed, size))).toEqual(g);
    }
  });
  it("a new game always opens and says as many sentences as its row promises, also where a board has nobody two sentences describe", () => {
    const stuck = { ...makeFaceTask("ask", 135, 1), kind: "find" } as const;                   // the search for this board never ended before
    expect(facesLeft(openFaces(stuck).faces, openFaces(stuck).says)).toHaveLength(1);
    for (const size of [1, 2]) for (let seed = 1; seed <= 300; seed++) expect(openFaces(makeFaceTask("find", seed * 7919, size)).says, `seed ${seed}, size ${size}`).toHaveLength(size + 1);
  });
  it("every trait has its two sentences: having something in nominative, not having it in partitive", () => {
    const lines = faceLines().map(l => l.fi);
    expect(new Set(lines).size).toBe(lines.length);
    expect(lines).toEqual(expect.arrayContaining(["Hänellä on vaaleat hiukset.", "Hänellä ei ole vaaleita hiuksia.", "Hänellä ei ole partaa.", "Hänellä ei ole sinistä paitaa.", "Hän ei lue kirjaa.", "Hän ei ole kalju."]));
  });
  it("the first person chosen is the answer that is kept; with the text open it counts as reading", () => {
    const g = openFaces(makeFaceTask("find", 5, 2)), other = g.faces.find(f => f.name !== g.target)!.name;
    expect(findEnd(g, [`tap:${g.target}`])!.answer).toEqual({ skill: "listening", correct: true, text: g.target });
    expect(findEnd(g, [`tap:${other}`])).toBeNull();
    expect(replayFind(g, [`tap:${other}`])).toMatchObject({ phase: "again", text: true });
    expect(findEnd(g, [`tap:${other}`, `tap:${g.target}`])!.answer).toMatchObject({ correct: false });
    expect(findEnd(g, ["text", `tap:${g.target}`])!.answer!.skill).toBe("reading");
  });
});

describe("«Знайди людину»: the learner's own questions (information-gap-decisions, contrast-uk-fi)", () => {
  it("the plain question about every trait is understood as that trait, with nothing to mend", () => {
    for (const id of Object.keys(TRAITS)) { expect(of(questionFor(id)), questionFor(id)).toBe(id); expect(notes(questionFor(id)), questionFor(id)).toEqual([]); }
  });
  it("other good ways of asking are understood as they are", () => {
    const ways: [string, string][] = [["Onko hänellä silmälaseja?", "on:silmälasit"], ["Käyttääkö hän silmälaseja?", "on:silmälasit"], ["Pitääkö hän hattua?", "on:hattu"], ["Onko hänellä päässä pipo?", "on:pipo"], ["Onko hänellä pitkä tukka?", "hair:pitkät"],
      ["Ovatko hänen hiuksensa vaaleat?", "hair:vaaleat"], ["Onko hänen tukkansa tumma?", "hair:tummat"], ["Onko hänen paitansa sininen?", "shirt:sininen"], ["Onko hänellä päällä punainen paita?", "shirt:punainen"], ["Onko sillä koira?", "on:koira"],
      ["Puhuuko hän puhelimeen?", "does:puhuu"], ["Lukeeko hän?", "does:lukee"], ["Eikö hänellä ole partaa?", "on:parta"], ["Onko hänellä huivi kaulassa?", "on:kaulaliina"], ["Hymyileekö hän nyt?", "does:hymyilee"],
      ["Onko hänellä partaa?", "on:parta"], ["Onko hänellä kalju?", "kalju"], ["Onko hänen kaulassaan huivi?", "on:kaulaliina"], ["Onko hänen päässään hattu?", "on:hattu"], ["Entä koira?", "on:koira"], ["Onko hän puhelimessa?", "does:puhuu"], ["Soittaako hän puhelun?", "does:puhuu"], ["Onko hänellä kirja kädessä?", "does:lukee"],
      ["Onko hän sinisessä paidassa?", "shirt:sininen"], ["Onko hän vaaleatukkainen?", "hair:vaaleat"], ["Onko hän tumma?", "hair:tummat"], ["Onko hänellä ruskeat hiukset?", "hair:tummat"], ["Onko hän lukemassa kirjaa?", "does:lukee"], ["Koirako hänellä on?", "on:koira"], ["Onko hänellä punainen t-paita?", "shirt:punainen"]];
    for (const [q, id] of ways) { expect(of(q), q).toBe(id); expect(notes(q), q).toEqual([]); }
  });
  it("spoken Finnish is understood without a word about it", () => {
    const ways: [string, string][] = [["Onks sil koira?", "on:koira"], ["Eiks sil oo partaa?", "on:parta"], ["Onks hänel vaaleet hiukset?", "hair:vaaleat"], ["Lukeeks se?", "does:lukee"], ["Onks sillä vihree paita?", "shirt:vihreä"], ["Onks sil viiksii?", "on:viikset"], ["Joo, entä pipo?", "on:pipo"]];
    for (const [q, id] of ways) { expect(of(q), q).toBe(id); expect(notes(q), q).toEqual([]); }
  });
  it("a question that is not quite about the picture never takes anybody away: the colour of a hat, a named person, a word near a name, «without», «what colour»", () => {
    for (const q of ["Onko hänellä sininen hattu?", "Onko hänellä pitkä parta?", "Onko hänellä keltainen koira?", "Onko hänellä musta paita?", "Onko hän pitkä?", "Onko hän hieno?", "Onko hän kuuro?", "Onko hän vihainen?", "Onko hänellä laukku?"]) expect(of(q), q).toBe("? Sitä en näe kuvasta.");
    for (const q of ["Onko Vieno kalju?", "Onko Rae tumma?", "Se ei ole Rae", "Onko Kainolla hattu?"]) expect(of(q), q).toMatch(/^\?/);
    expect(of("Onko hänellä lippis?")).toBe("? Hattu vai pipo?");
    expect(of("Onko hän ilman hattua?")).toMatch(/onko hänellä se/);
    expect(of("Minkäväriset hiukset hänellä on?")).toMatch(/kyllä/);
    expect(of("Onko hän punainen?")).toBe("? Hiukset vai paita?");
    expect(of("Onko se Vieno?")).toBe("Vieno");
  });
  it("a slip that leaves the question clear is answered, and the better form is named: hänellä, -ko, nominative, the adjective's form", () => {
    const slips: [string, string, string[]][] = [["Onko hän silmälasit?", "on:silmälasit", ["hän → hänellä"]], ["Hänellä on koira?", "on:koira", ["on → onko"]], ["Onko hänellä hatun?", "on:hattu", ["hatun → hattu"]], ["Hänellä ei ole hattua?", "on:hattu", ["ei → eikö"]], ["Eikö hänellä ole koira?", "on:koira", ["koira → koiraa"]], ["Onko hänelle koira?", "on:koira", ["hänelle → hänellä"]], ["Onko hänellä koirra?", "on:koira", ["koirra → koira"]], ["Onko hänellä vaalea hiukset?", "hair:vaaleat", ["vaalea → vaaleat"]],
      ["Lukee hän kirjaa?", "does:lukee", ["lukee → lukeeko"]], ["Lukeeko hän kirja?", "does:lukee", ["kirja → kirjaa"]], ["Käyttääkö hän silmälasit?", "on:silmälasit", ["silmälasit → silmälaseja"]], ["Onko hanella silmalasit?", "on:silmälasit", ["hanella → hänellä", "silmalasit → silmälasit"]],
      ["Puhuuko hän puhelinta?", "does:puhuu", ["puhelinta → puhelimessa"]]];
    for (const [q, id, better] of slips) { expect(of(q), q).toBe(id); expect(notes(q), q).toEqual(better); }
  });
  it("what is not clear, or cannot be seen, takes nobody away: it is asked about in Finnish", () => {
    expect(of("Onko hänellä hiukset?")).toBe("? Millaiset hiukset?");
    expect(of("Onko hänellä paita?")).toBe("? Minkävärinen paita?");
    expect(of("Onko hänellä parta ja silmälasit?")).toMatch(/Yksi kysymys/);
    expect(of("Onko hänellä koira vai kissa?")).toMatch(/Yksi kysymys/);
    expect(of("Onko hän mies?")).toBe("? Sitä en näe kuvasta.");
    expect(of("Onko hänellä auto?")).toMatch(/mitä ”auto” tarkoittaa/);
    expect(of("Hei!")).toMatch(/mitä sinä kysyit/);
    expect(readQuestions("Onko hänellä koira? Onko hän mies? Onko hänellä kissa?").map(q => !!q.ask)).toEqual([false, true]);
  });
  it("each answer leaves exactly the people it fits; a wrong name takes away one; nothing ends before a question was asked", () => {
    const g = openFaces(makeFaceTask("ask", 11, 2)), other = g.faces.find(f => f.name !== g.target)!.name;
    expect(replayAsk(g, [`tap:${g.target}`]).done).toBe(false);
    const one = replayAsk(g, ["say:Onko hänellä silmälasit?"]), target = g.faces.find(f => f.name === g.target)!;
    expect(one.left).toEqual(g.faces.filter(f => f.on.includes("silmälasit") === target.on.includes("silmälasit")).map(f => f.name));
    const events = goodQuestions(g).map(q => `say:${q}`), all = replayAsk(g, events);
    expect(all.left).toEqual([g.target]); expect(all.done).toBe(false); expect(events.length).toBeLessThanOrEqual(6);
    expect(askEnd(g, [...events, `say:Onko se ${g.target}?`])!.told).toMatchObject({ steps: events.length + 1, stops: 0 });
    const wrong = replayAsk(g, ["say:Onko hänellä auto?", events[0]!, `say:Onko se ${other}?`]);
    expect(wrong.left).not.toContain(other); expect(wrong.stops).toBe(1); expect(wrong.done).toBe(false);
  });
});
