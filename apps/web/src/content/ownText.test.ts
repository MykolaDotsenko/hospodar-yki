import { describe, expect, it } from "vitest";
import { addDiagnostic, blankState, clinicEvidence, clinicReducer, startClinic, type ClinicEvent, type LearnerState } from "@hospodar/domain";
import { cueCard, ownTexts, repeatsInOwnTexts } from "./ownText.ts";
import { FAMILIES } from "./workshop.ts";
import { clinicItems } from "./writingClinic.ts";

const sources = import.meta.glob(["../**/*.ts", "../**/*.tsx", "!../**/*.test.*"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;

describe("own text cues in the app", () => {
  it("own text cues never reach EXAM: only LEARN screens with a text of the learner's own import them", () => {
    const users = Object.entries(sources).filter(([, code]) => /ownText\.ts"|OwnText(?:Cues|Look)\.tsx"|findOwnTextCues|ownTextCues\(/.test(code)).map(([p]) => p.replace(/^.*\//, "")).sort();
    expect(users).toEqual(["BriefRun.tsx", "CallRun.tsx", "DealRun.tsx", "DialogueScreen.tsx", "DiscoveryScreen.tsx", "GamesScreen.tsx", "GeneralRun.tsx", "GrammarPathScreen.tsx", "LetterPhraseRun.tsx", "LinkRun.tsx", "LongReadingScreen.tsx", "MasterclassScreen.tsx", "MatterRun.tsx", "MissionScreen.tsx", "OwnRepeats.tsx", "OwnTextCues.tsx", "OwnTextLook.tsx", "PhotoSituationRun.tsx", "PictureMissionScreen.tsx", "PracticeScreen.tsx", "R08MissionScreen.tsx", "ReadingScreen.tsx", "SeriesRun.tsx", "StanceRun.tsx", "StemRun.tsx", "StructuredInputRun.tsx", "TaskSpeakRun.tsx", "TaskTextRun.tsx", "ThoughtRun.tsx", "TimedRun.tsx", "ToldRun.tsx", "TwoListenersRun.tsx", "ViewsRun.tsx", "WordPartsRun.tsx", "WordStudy.tsx", "WritingClinicScreen.tsx", "gameParts.tsx", "ownText.ts"]);
  });
  it("every practice family a cue names exists in the workshop", () => {
    const ids = new Set(FAMILIES.map(f => f.id));
    for (const rule of ["where-to", "like", "quantity", "since", "person"] as const) expect(ids.has(cueCard(rule)!.family!), rule).toBe(true);
  });
  it("repeats are read from unaided texts only: the draft and the new situation count, the guided rewrite does not", () => {
    const item = clinicItems[0]!;
    const walk = (draft: string, rewrite: string, fresh: string): LearnerState => {
      const steps: ClinicEvent[] = [{ type: "SUBMIT_DRAFT", text: draft }, { type: "DRAFT_SAVED" }, { type: "CONTINUE" }, { type: "CONTINUE" }, { type: "CONTINUE" }, { type: "CONTINUE" },
        { type: "SUBMIT_REWRITE", text: rewrite }, { type: "SUBMIT_TRANSFER", text: fresh }];
      const s = steps.reduce((x, e) => clinicReducer(x, item, e), startClinic(item));
      return [...clinicEvidence(s, item, "draft"), ...clinicEvidence(s, item, "final")].reduce((st, e) => addDiagnostic(st, e), blankState());
    };
    const BAD = "Hei! Menen kauppa nyt. Terveisin Oleh", GOOD = "Hei! Menen kauppaan nyt. Terveisin Oleh";
    expect(ownTexts(walk(BAD, BAD, GOOD))).toEqual([{ text: BAD, kind: "formal" }, { text: GOOD, kind: "formal" }]);
    expect(repeatsInOwnTexts(walk(BAD, BAD, GOOD)).rows).toEqual([]);
    expect(repeatsInOwnTexts(walk(BAD, GOOD, BAD)).rows.map(r => r.repeat.rule)).toEqual(["where-to"]);
  });
  it("short own texts of other tasks count too, and only the written ones: a reply practised for speaking and a retell after the key do not", () => {
    const say = (skill: "writing" | "speaking", taskId: string, response: string) => (st: LearnerState) => addDiagnostic(st, { skill, taskId, status: "ungraded", response });
    const st = [say("writing", "a-transfer", "[new task, no text shown] Menen kauppa."), say("writing", "b-transfer", "[changed situation, no photo or model] Tulen koti."),
      say("writing", "c-transfer", "[new situation, no model shown] Hyvä."), say("speaking", "d-transfer", "[new situation, no model shown] Menen koulu."),
      say("writing", "e-recall", "[guided retell after feedback] Menen kauppa.")].reduce((s, f) => f(s), blankState());
    expect(ownTexts(st).map(t => t.text)).toEqual(["Menen kauppa.", "Tulen koti.", "Hyvä."]);
    expect(repeatsInOwnTexts(st).rows.map(r => [r.repeat.rule, r.repeat.texts])).toEqual([["where-to", 2]]);
  });
});
