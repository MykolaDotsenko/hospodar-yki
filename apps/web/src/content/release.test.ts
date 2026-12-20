import { afterEach, describe, expect, it, vi } from "vitest";
import { isReleasableItem } from "@hospodar/domain";
import editorChecks from "../../../../learning/editor-checks.json";
import { reviewBanks } from "./reviewBanks.ts";

/**
 * Release mode (docs/29 stage 1, code queue 2; owner decision 19.12.2026): a release build gives learners only items that
 * are S2-published or carry the owner-accepted language-editor check — never an unchecked draft. Every pool a learner
 * screen draws from is loaded once as a release build and once as the beta build.
 */
const rawById = new Map<string, unknown>(reviewBanks.flatMap(b => b.units.map(u => [u.id, u.item] as const)));
afterEach(() => { vi.unstubAllEnvs(); vi.doUnmock("../../../../learning/exercises/b1/grammar/contextual-cloze.json"); vi.resetModules(); });

async function pools(channel: "beta" | "release") {
  vi.resetModules();
  vi.stubEnv("VITE_HOSPODAR_CHANNEL", channel);
  const [cloze, practice, dialogues, reading, clinic, listening, pictures, transfer, retention, media, diagnostic, exam, r08, release, peer, words] = await Promise.all([
    import("./cloze.ts"), import("./practice.ts"), import("./dialogues.ts"), import("./reading.ts"), import("./writingClinic.ts"),
    import("./listening.ts"), import("./pictureMissions.ts"), import("./transfer.ts"), import("./skillRetention.ts"), import("./media.ts"),
    import("./diagnostic.ts"), import("./exam.ts"), import("./r08.ts"), import("./release.ts"), import("./peerReview.ts"), import("./words.ts")]);
  const b = retention.skillRetentionBank;
  return {
    channel: release.CHANNEL,
    entries: {
      cloze: cloze.exercises.map(e => e.id), practice: practice.practiceCards.map(c => c.id), dialogues: dialogues.dialogues.map(d => d.id),
      reading: reading.readingItems.map(i => i.id), writing: clinic.clinicItems.map(i => i.id), listening: listening.listeningLessons.map(l => l.id),
      allListening: listening.allListeningLessons.map(l => l.id), pictures: pictures.pictureMissions.map(m => m.lesson.lesson_id),
      transfer: transfer.transferBank.items.map(i => i.task_id), skillChecks: [...b.reading, ...b.listening, ...b.writing, ...b.speaking].map(i => i.id),
      librivox: media.librivoxWorks.flatMap(w => w.narrators.flatMap(n => n.parts.map(p => p.id))), r08: r08.learnerR08Tasks.map(t => t.id),
      listeningGlosses: listening.allListeningLessons.flatMap(l => { const g = listening.glossesFor(l); return g ? [g.id] : []; }),
    } as Record<string, string[]>,
    negotiation: dialogues.dialogues.filter(d => d.negotiation).length, peerSheet: peer.peerPrompts !== null,
    diagnostic: diagnostic.diagnosticAvailable, examForms: exam.examBlueprints.map(f => f.id), skillChecksAvailable: retention.skillChecksAvailable,
    words: words.wordCards.length,                                       // review cards of glossed words: only from glosses this build shows
  };
}

/** Units the editor round left unchecked (learning/editor-checks.json): they must stay out of every release pool. */
const unchecked = (editorChecks as unknown as { rounds: { unchecked: { id: string }[] }[] }).rounds.flatMap(r => r.unchecked.map(u => u.id));

describe("release mode: learners get only checked content (S2-published or editor-checked)", () => {
  it("in a release build «План заняття» may plan every task the release screens offer — a listening lesson built from checked units included", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_HOSPODAR_CHANNEL", "release");
    const [session, listening] = await Promise.all([import("./session.ts"), import("./listening.ts")]);
    expect(session.PLAN_DRAFTS).toBe(false);
    const blocked = session.sessionTasks.filter(t => !t.releasable).map(t => t.id);
    expect(blocked).toEqual([]);                                          // the release pools hold only checked tasks
    const training = listening.listeningLessons.filter(l => !isReleasableItem(l));  // built from checked units, no marker of their own
    expect(training.length).toBeGreaterThan(0);
    for (const l of training) expect(session.taskInfo(l.id)?.releasable, l.id).toBe(true);
  });
  it("in a release build every pool holds only checked items, none of the units left unchecked, and the sections are not empty", async () => {
    const p = await pools("release");
    expect(p.channel).toBe("release");
    expect(unchecked.length).toBeGreaterThan(0);
    for (const [pool, ids] of Object.entries(p.entries)) {
      for (const id of ids) {
        if (rawById.has(id)) expect(isReleasableItem(rawById.get(id)), `${pool}: ${id} is not checked`).toBe(true);
        expect(unchecked, `${pool}: ${id} was left unchecked`).not.toContain(id);
      }
    }
    for (const pool of ["cloze", "practice", "dialogues", "reading", "writing", "listening", "pictures", "transfer", "skillChecks"])
      expect(p.entries[pool]!.length, pool).toBeGreaterThan(0);
    expect(p.entries.writing).toContain("b1-clinic-007");                      // written after round 1, checked by a separate editor in a later round
    expect(p.entries.pictures).toContain("a2-picture-pharmacy");               // a photo of the 19.12.2026 search round, editor-checked
    expect(p.entries.listening).not.toContain("b1long-05-taloyhtion-pihatalkoot");  // a doubtful sentence is in its recording
    expect(p.entries.r08).toEqual([]);                                   // R08 drafts were not in the editor round
    expect(p.diagnostic && p.skillChecksAvailable && p.negotiation > 0).toBe(true);
    expect(p.peerSheet).toBe(true);                                      // the sheet for a writing partner: its questions are editor-checked
    expect(p.words).toBeGreaterThan(0);
  });
  it("both media intakes survive the merge: checked photo and video missions reach release; unchecked photos and transport recordings remain beta-only", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_HOSPODAR_CHANNEL", "release");
    const [pictures, external, exam] = await Promise.all([import("./pictureMissions.ts"), import("./externalMissions.ts"), import("./exam.ts")]);
    const ids = pictures.pictureMissions.map(m => m.lesson.lesson_id);
    expect(ids).toContain("a2-picture-pharmacy");
    for (const id of ["a1-picture-pharmacy", "a2-picture-kela", "b1-picture-local-services", "av-a22-julkiset-1", "b2-picture-shared-outdoor-spaces", "av-a21-koirasuomea-1", "av-a22-koirasuomea-2", "av-b11-koirasuomea-3"])
      expect(ids).not.toContain(id);
    expect(external.externalMissionGroups.find(g => g.id === "videos")?.missions).toHaveLength(16);
    expect(exam.examBlueprints).toEqual([]); // currently unchecked; not promoted by the LEARN editor round
    vi.resetModules();
    vi.stubEnv("VITE_HOSPODAR_CHANNEL", "beta");
    const beta = await import("./pictureMissions.ts");
    expect(beta.pictureMissions.filter(m => !m.audio)).toHaveLength(26);
    expect(beta.pictureMissions.filter(m => m.lesson.lesson_id.includes("-julkiset-"))).toHaveLength(6);
    expect(beta.pictureMissions.filter(m => m.lesson.lesson_id.includes("-koirasuomea-"))).toHaveLength(3);
    expect((await import("./externalMissions.ts")).externalMissionGroups.find(g => g.id === "videos")?.missions).toHaveLength(18);
  });
  it("the beta build keeps every draft as well (labelled), so it holds more than the release build", async () => {
    const p = await pools("beta");
    expect(p.channel).toBe("beta");
    for (const [pool, ids] of Object.entries(p.entries)) if (pool !== "r08") expect(ids.length, pool).toBeGreaterThan(0);
    expect(p.entries.r08).toEqual([]);                                   // R08 is published-only in every build
    expect(p.diagnostic && p.examForms.length > 0 && p.skillChecksAvailable && p.negotiation > 0 && p.peerSheet).toBe(true);
    expect(p.words).toBeGreaterThan(0);
  });
  it("a published or editor-checked item reaches the release pool; an S2-approved-but-unpublished one and a bare draft do not", async () => {
    const card = (status: string) => ({ schema: "hospodar-review-card-v1", status });
    const base = { prompt_fi: "Asun ___ (Helsinki).", answer_fi: "Helsingissä", explanation_uk: "Місце: -ssa.", transfer_task_fi: "Missä sinä asut?" };
    vi.doMock("../../../../learning/exercises/b1/grammar/contextual-cloze.json", () => ({ default: { exercises: [
      { ...base, id: "pub-1", review_card: card("published") }, { ...base, id: "rev-1", review_card: card("s2_reviewed") }, { ...base, id: "draft-1" },
      { ...base, id: "ec-1", editor_check: { schema: "hospodar-editor-check-v1", round: "2026-12-19", content_hash: `sha256:${"b".repeat(64)}` } },
    ] } }));
    vi.resetModules();
    vi.stubEnv("VITE_HOSPODAR_CHANNEL", "release");
    expect((await import("./cloze.ts")).exercises.map(e => e.id)).toEqual(["pub-1", "ec-1"]);
  });
});
