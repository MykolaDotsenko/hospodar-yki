import { realAll } from "./realFinnish.ts";
import { describe, expect, it } from "vitest";
import { moreAll, nearAll, rulesAll } from "./grammarPath.ts";
import { baseStagesAll, sentenceSetsAll } from "./wholeSentences.ts";
import { cafesAll, facesAll, puzzlesAll, riddlesAll, roomsAll, toldWordsAll, tripsAll } from "./games.ts";
import { containsExamItem, EXAM_ITEM_IDS, EXAM_ONLY_FILES, NO_FINNISH_FILES, REVIEWABLE_SOURCE_CATALOGS, reviewBanks, reviewUnitCount } from "./reviewBanks.ts";
import { exercises } from "./cloze.ts";
import { practiceCards } from "./practice.ts";
import { dialogues } from "./dialogues.ts";
import { readingItems } from "./reading.ts";
import { clinicItems } from "./writingClinic.ts";
import { listeningLessons } from "./listening.ts";
import { r08Drafts, r08SentencesAll } from "./r08.ts";
import { inputAll } from "./structuredInput.ts";
import { linkAll } from "./linkIdeas.ts";
import { partsAll } from "./wordParts.ts";
import { againAll, wordSetsAll } from "./stemForms.ts";
import { soundAll } from "./soundLength.ts";
import { voiceAll } from "./voiceSentences.ts";
import { briefAll } from "./briefs.ts";
import { toldAll } from "./toldStories.ts";
import { callsAll } from "./phoneCalls.ts";
import { dealsAll } from "./deals.ts";
import { mattersAll } from "./matters.ts";
import { writingTasksAll } from "./examTasks.ts";
import { letterAll } from "./letterPhrases.ts";
import { generalAll } from "./ownToGeneral.ts";
import { speakingTasksAll } from "./speakingTasks.ts";
import { twiceAll } from "./listenTwice.ts";
import { packsAll } from "./severalTexts.ts";
import { viewsAll } from "./twoViews.ts";
import { thoughtAll } from "./thoughtLine.ts";
import { fastAll } from "./fastSpeech.ts";
import { stanceAll } from "./stance.ts";
import { listenersAll } from "./twoListeners.ts";
import { timedAll } from "./timedTraining.ts";
import { videoScenesAll } from "./videoScenes.ts";
import { longTextsAll } from "./longTexts.ts";
import { discoveryAll } from "./corpusDiscovery.ts";
import { REVIEW_SANDBOX_PREFIX } from "../storage/reviewSandbox.ts";
import { WEB_DB_NAME } from "../storage/learnerRepository.ts";

const sources = import.meta.glob(["./*.ts", "!./*.test.ts", "!./reviewBanks.ts"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const units = reviewBanks.flatMap(b => b.units.map(u => ({ bank: b, u })));

describe("S2 reviewer workspace banks (docs/29 stage 1, QL-01)", () => {
  it("every content file a LEARN screen loads is reviewable here, except EXAM-only files", () => {
    const loaded = new Set<string>();
    for (const src of Object.values(sources)) {
      for (const m of src.matchAll(/["'](?:\.\.\/)+((?:learning\/exercises|learning\/plans|knowledge\/dictionaries)\/[^"'*]+\.json)["']/g)) loaded.add(m[1]!);
      for (const m of src.matchAll(/["'](?:\.\.\/)+((?:learning\/exercises|knowledge\/dictionaries)\/[^"']*)\*\.json["']/g)) loaded.add(m[1]! + "*");
    }
    expect(loaded.size).toBeGreaterThan(15);
    const files = new Set(units.map(x => x.u.file));
    for (const f of loaded) {
      if (EXAM_ONLY_FILES.includes(f) || NO_FINNISH_FILES.includes(f)) continue;
      if (f.endsWith("*") && EXAM_ONLY_FILES.some(x => x.startsWith(f.slice(0, -1)))) continue;            // the ten full sets
      const covered = f.endsWith("*") ? [...files].some(x => x.startsWith(f.slice(0, -1))) : files.has(f);
      expect(covered, f).toBe(true);
    }
  });
  it("no EXAM item is ever listed (EXAM-11), not even nested inside a unit: exam forms are reviewed in their own sealed process", () => {
    expect(EXAM_ITEM_IDS.size).toBeGreaterThan(0);
    const nestedIds = (v: unknown): string[] => Array.isArray(v) ? v.flatMap(nestedIds)
      : v && typeof v === "object" ? Object.entries(v as Record<string, unknown>).flatMap(([k, x]) => (typeof x === "string" && /^(id|lesson_id|task_id|item_id)$/.test(k) ? [x] : nestedIds(x))) : [];
    for (const { u } of units) for (const id of nestedIds(u.item)) expect(EXAM_ITEM_IDS.has(id), `${u.file}#${u.id} contains ${id}`).toBe(false);
    for (const { u } of units) expect(JSON.stringify(u.item)).not.toMatch(/"d-[ws][12]"/);              // the diagnostic's exam prompts
    expect(containsExamItem({ parts: [{ id: "d-w2" }] })).toBe(true);
    for (const { u } of units) expect(EXAM_ONLY_FILES).not.toContain(u.file);
    expect(reviewBanks.reduce((n, b) => n + b.heldOutForExam, 0)).toBeGreaterThan(0);          // the filter is doing real work
  });
  it("every unit has an id that is unique in its file, a readable label and a known content folder", () => {
    const seen = new Set<string>();
    for (const { u } of units) {
      expect(u.id, u.file).toBeTruthy();
      expect(u.label.length, u.id).toBeGreaterThan(1);
      if (!REVIEWABLE_SOURCE_CATALOGS.includes(u.file)) expect(u.file).toMatch(/^(learning\/exercises|learning\/plans|knowledge\/dictionaries)\/[\w./-]+\.json$/);
      expect(seen.has(`${u.file}#${u.id}`), `${u.file}#${u.id}`).toBe(false);
      seen.add(`${u.file}#${u.id}`);
    }
    expect(reviewUnitCount).toBe(units.length);
    expect(reviewUnitCount).toBeGreaterThan(400);
  });
  it("a per-item walk opens that very item on the learner screen", () => {
    const pools: Record<string, Set<string>> = {
      mission: new Set(exercises.map(e => e.id)), practice: new Set(practiceCards.map(c => c.id)), dialogue: new Set(dialogues.map(d => d.id)),
      reading: new Set(readingItems.map(i => i.id)), writing: new Set(clinicItems.map(i => i.id)), listening: new Set(listeningLessons.map(l => l.id)),
      real: new Set(realAll.map(t => t.id)), r08: new Set([...r08Drafts, ...r08SentencesAll].map(t => t.id)), discovery: new Set(discoveryAll.map(s => s.id)), input: new Set(inputAll.map(s => s.id)), rules: new Set([...rulesAll, ...moreAll, ...nearAll].map(r => r.id)), sentences: new Set(sentenceSetsAll.map(s => s.id)), games: new Set([...tripsAll, ...roomsAll, ...facesAll, ...cafesAll, ...puzzlesAll, ...riddlesAll, ...toldWordsAll].map(x => x.id)), base: new Set(baseStagesAll.map(s => s.id)), stem: new Set([...wordSetsAll, ...againAll].map(s => s.id)), link: new Set(linkAll.map(s => s.id)), parts: new Set(partsAll.map(s => s.id)), sounds: new Set(soundAll.map(s => s.id)), voices: new Set(voiceAll.map(s => s.id)), briefs: new Set(briefAll.map(s => s.id)), told: new Set(toldAll.map(s => s.id)), calls: new Set(callsAll.map(s => s.id)), deals: new Set(dealsAll.map(s => s.id)), matters: new Set(mattersAll.map(s => s.id)), tasktext: new Set(writingTasksAll.map(s => s.id)), letter: new Set(letterAll.map(s => s.id)), general: new Set(generalAll.map(s => s.id)), taskspeak: new Set(speakingTasksAll.map(s => s.id)), twice: new Set(twiceAll.map(s => s.id)), packs: new Set(packsAll.map(s => s.id)), views: new Set(viewsAll.map(s => s.id)), thought: new Set(thoughtAll.map(s => s.id)), fast: new Set(fastAll.map(s => s.id)), stance: new Set(stanceAll.map(s => s.id)), listeners: new Set(listenersAll.map(s => s.id)), timed: new Set(timedAll.map(s => s.id)), scenes: new Set(videoScenesAll.map(s => s.id)), longread: new Set(longTextsAll.map(t => t.id)),
    };
    for (const b of reviewBanks.filter(x => x.walk?.perItem)) {
      for (const u of b.units) expect(pools[b.walk!.screen]?.has(u.id), `${b.id}:${u.id}`).toBe(true);
    }
  });
  it("audio banks ask for the transcript check; the sandbox can never be the learner database", () => {
    expect(reviewBanks.filter(b => b.audio).map(b => b.id)).toEqual(expect.arrayContaining(["listening", "story", "librivox"]));
    expect(WEB_DB_NAME.startsWith(REVIEW_SANDBOX_PREFIX)).toBe(false);
    expect(REVIEW_SANDBOX_PREFIX.startsWith(WEB_DB_NAME)).toBe(false);
  });
});
