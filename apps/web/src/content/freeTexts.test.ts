import { describe, expect, it } from "vitest";
import type { LearnerState } from "@hospodar/domain";
import { freeTexts } from "./ownTextLabels.ts";

const row = (response: string, skill = "writing", status = "ungraded") => ({ skill, status, response, taskId: "t", completedAt: "2026-12-30T10:00:00.000Z" });
const state = (...rows: object[]) => ({ diagnostics: rows }) as unknown as LearnerState;

describe("the texts in which own dictionary words are looked for", () => {
  it("takes free writing and written speech, newest first, without its label", () => {
    expect(freeTexts(state(
      row("[independent draft with own dictionary words shown; self-check 1/3] Kylpyhuoneen seinässä on nyt tumma läikkä."),
      row("Kävin eilen kaupassa ja ostin uuden takin.", "speaking"),
    ))).toEqual(["Kävin eilen kaupassa ja ostin uuden takin.", "Kylpyhuoneen seinässä on nyt tumma läikkä."]);
  });
  it("leaves out what is no free use: after a model, a given word, Ukrainian, a keyed or a very short answer", () => {
    expect(freeTexts(state(
      row("[guided rewrite after the model] Huomasin kylpyhuoneen seinässä tumman läikän eilen."), row("[marked word, own new sentence] Ostin eilen uuden takin kaupasta itselleni."),
      row("Дякую, я прийду завтра о п'ятій годині."), row("Hän meni eilen kauppaan ja osti leipää.", "reading", "scored"), row("Kyllä, sopii."),
    ))).toEqual([]);
  });
});
