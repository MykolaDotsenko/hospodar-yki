import { describe, expect, it } from "vitest";
import { dialogueOnRoute } from "@hospodar/domain";
import manifest from "../../../../assets/audio/dialogues/manifest.json";
import moves from "../../../../learning/exercises/b1/contextual/negotiation-moves-v1.json";
import { clarificationAudio, dialogueByEar, dialogues, partnerAudio } from "./dialogues.ts";

/** The partner's lines of the LEARN dialogues, read aloud by one synthetic voice (never presented as anything else). */
const sources = import.meta.glob(["../screens/DialogueScreen.tsx", "./exam.ts"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const source = (name: string) => Object.entries(sources).find(([k]) => k.endsWith(name))![1];
const sha = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))),
  b => b.toString(16).padStart(2, "0")).join("");
type Row = { key: string; duration_seconds: number; text_sha256: string };
const rows = (manifest as unknown as { items: Row[] }).items;

describe("the dialogue partner's lines by ear", () => {
  it("dialogue partner audio: every partner line of all eighteen dialogues, on both ways of a decision, has a recording made from exactly its printed text; the learner's own lines have none", async () => {
    expect(dialogues).toHaveLength(18);
    let lines = 0;
    for (const d of dialogues) {
      expect(dialogueByEar(d), d.id).toBe(true);
      for (const route of d.fork ? ["main", "other"] as const : ["main"] as const) {
        for (const [i, t] of dialogueOnRoute(d, route).turns.entries()) {
          const own = route === "other" && i >= d.fork!.turn;                      // the common beginning has one recording
          if (route === "other" && !own) { expect(partnerAudio(d, i, "other")).toBe(partnerAudio(d, i)); continue; }
          if (t.speaker === "A") { expect(partnerAudio(d, i, route), `${d.id}:${i} is the learner's line`).toBeNull(); continue; }
          lines++;
          const url = partnerAudio(d, i, route);
          expect(url, `${d.id}:${route}:${i}`).toMatch(/\.ogg/);
          if (own) expect(url, "the other way has its own recording").not.toBe(partnerAudio(d, i, "main"));
          expect(rows.find(r => r.key === `${d.id}:${own ? "other:" : ""}${i}`)!.text_sha256).toBe(await sha(t.text_fi));
        }
      }
    }
    expect(rows.filter(r => !r.key.startsWith("clarify:"))).toHaveLength(lines);
  });

  it("dialogue partner audio: the one voice is male, so no dialogue presents its partner as a woman", () => {
    for (const d of dialogues) expect(d.situation_uk, d.id).not.toMatch(/сусідк|ницею|чинею|подруг|керівниц|дівчин|лікарк|колежанк|координаторк|волонтерк/i);
  });

  it("dialogue partner audio: each «I did not understand» line has its recording, found by its printed text", async () => {
    const lines = (moves as unknown as { clarification_requests_fi: string[] }).clarification_requests_fi;
    expect(lines).toHaveLength(3);
    for (const [n, text] of lines.entries()) {
      expect(clarificationAudio(text), text).toMatch(/\.ogg/);
      expect(rows.find(r => r.key === `clarify:${n}`)!.text_sha256).toBe(await sha(text));
    }
    expect(clarificationAudio("Jotain muuta.")).toBeNull();
    for (const d of dialogues) if (d.negotiation) expect(clarificationAudio(d.negotiation.clarification_fi), d.id).not.toBeNull();
  });

  it("dialogue partner audio: the manifest and the screen say what the recordings are — one synthetic voice for every partner, not checked by ear; the EXAM loads none", () => {
    const m = manifest as unknown as { synthetic: boolean; speakers: number; checked_by_ear: boolean; limits: string };
    expect([m.synthetic, m.speakers, m.checked_by_ear]).toEqual([true, 1, false]);
    expect(m.limits).toMatch(/not multi-talker/);
    const screen = source("DialogueScreen.tsx");
    expect(screen).toMatch(/const VOICES = voicesOfFolder\("dialogues", "Голос синтетичний, один диктор на всі ролі; записи ніхто не прослуховував\."\)/);
    expect(screen.match(/\{VOICES\}/g)!.length).toBeGreaterThanOrEqual(2);   // the list and the dialogue
    expect(screen).not.toMatch(/живий голос|носі[йяї]|різні голоси/);
    expect(source("/exam.ts")).not.toContain("assets/audio/dialogues");
  });
});
