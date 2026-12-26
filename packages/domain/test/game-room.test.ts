import { describe, expect, it } from "vitest";
import { makeRoom, roomLines, roomProblems, sameRoom, tidyByWords, ROOM_SPOTS, ROOM_THINGS, type RoomState } from "../src/index.ts";

const room: RoomState = { lamppu: "sofa-on", kirja: "rug-on", kissa: "bed-on" };
const tell = (text: string, r = room) => tidyByWords(r, text);
const ask = (text: string) => tell(text).moves.at(-1)!.ask?.reply_fi ?? null;
const notes = (text: string) => tell(text).moves.flatMap(m => m.notes.map(n => `${n.said} → ${n.better}`));

describe("«Кімната»: things land where the words put them (gamification, task-based, contrast-uk-fi)", () => {
  it("the same request said in many right ways gives the same room", () => {
    for (const t of ["Laita lamppu pöydälle ja kirja hyllylle.", "Pane lamppu pöydän päälle. Pane kirja hyllyyn.", "Voisitko laittaa lampun pöydälle ja siirtää kirjan hyllylle?", "Siirtäkää lamppu pöydälle, sitten viekää kirja hyllylle, kiitos!",
      "Ota lamppu sohvalta ja laita se pöydälle. Kirja hyllylle.", "Sinun pitää laittaa lamppu pöydälle ja kirja hyllylle", "Laitat lampun pöydälle ja nostat kirjan hyllylle."]) {
      const r = tell(t);
      expect(r.moves.filter(m => m.ask || m.notes.length > 0), t).toEqual([]);
      expect(sameRoom(r.room, { ...room, lamppu: "table-on", kirja: "shelf-on" }), t).toBe(true);
    }
  });
  it("every place can be said, with its postposition or its ending", () => {
    for (const [id, s] of Object.entries(ROOM_SPOTS)) {
      const r = tell(`Laita lamppu ${s.to}.`, { lamppu: id === "rug-on" ? "sofa-on" : "rug-on" });
      expect([r.room.lamppu, r.moves[0]!.ask, r.moves[0]!.notes], id).toEqual([id, null, []]);
      expect(tell(`Laita lamppu ${s.at}.`, { lamppu: "rug-on" }).moves[0]!.ask?.reply_fi, s.at).toBe("Anteeksi, mihin minä panen sen?");      // «where» moves nothing
    }
  });
  it("a slip that leaves the meaning clear is acted on and named afterwards", () => {
    expect(notes("Laita lampun pöydälle.")).toEqual(["lampun → lamppu"]);
    expect(notes("Voisitko laittaa lamppu pöydälle?")).toEqual(["lamppu → lampun"]);
    expect(notes("Laita kirja pöytä alle.")).toEqual(["pöytä → pöydän"]);
    expect(notes("Laita kirja poydalle")).toEqual(["poydalle → pöydälle"]);
    expect(notes("Laita kirja pöytään.")).toEqual(["pöytään → pöydälle"]);
    expect(tell("Laita kirja pöytä alle.").room.kirja).toBe("table-under");
  });
  it("what cannot be done is asked about in Finnish, and nothing moves", () => {
    expect(ask("Laita kirja sohvalle.")).toBe("Siinä on jo lamppu.");
    expect(ask("Laita pallo sohvalle.")).toBe("Täällä ei ole palloa.");
    expect(ask("Laita kirja kaapille.")).toBe("Kaappiin vai kaapin päälle?");
    expect(ask("Laita kirja lattialle.")).toBe("Mihin kohtaan lattiaa?");
    expect(ask("Laita kirja.")).toBe("Mihin minä panen sen?");
    expect(ask("Laita pöydälle.")).toBe("Mitä minä siirrän?");
    expect(ask("Laita kirja ja lamppu pöydälle.")).toBe("Yksi tavara kerrallaan, kiitos.");
    expect(ask("Laitan kirjan pöydälle.")).toBe("Anteeksi, kuka? Minäkö?");
    expect(ask("Laittaa kirja pöydälle.")).toBe("Anteeksi, mitä minun pitää tehdä?");
    expect(ask("Laita kirja sängyn väliin.")).toBe("Minkä väliin?");
    expect(ask("Laita kirja oven viereen.")).toBe("Siihen en voi panna mitään.");
    expect(ask("Paistetaan kakku.")).toContain("tarkoittaa");
    expect(tell("Laita kirja pöydällä.").room).toEqual(room);
    // what came before the question stays done
    expect(tell("Laita kissa matolle.").moves[0]!.ask?.reply_fi).toBe("Siinä on jo kirja.");
    expect(tell("Laita kirja hyllylle. Laita kissa sohvalle.").room).toEqual({ ...room, kirja: "shelf-on" });
  });
  it("a new room: the same seed gives the same one, its model puts it right, every sentence is one of the recorded ones", () => {
    const said = new Set(roomLines().map(l => l.fi));
    expect(said.size).toBe(Object.keys(ROOM_THINGS).length * Object.keys(ROOM_SPOTS).length);
    for (let seed = 1; seed <= 300; seed++) for (const n of [3, 4, 5] as const) for (const kind of ["put", "tell"] as const) {
      const t = makeRoom(kind, seed, n);
      expect(roomProblems(t), `${kind} ${seed}/${n}`).toEqual([]);
      expect((t.steps?.map(s => s.fi) ?? t.model_fi!).every(x => said.has(x))).toBe(true);
    }
    expect(makeRoom("tell", 5, 4)).toEqual(makeRoom("tell", 5, 4));
  });
});
