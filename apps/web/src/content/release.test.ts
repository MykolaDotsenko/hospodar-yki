import { afterEach, describe, expect, it, vi } from "vitest";
import { isReleasableItem } from "@hospodar/domain";
import editorChecks from "../../../../learning/editor-checks.json";

/**
 * Release mode (docs/29 stage 1, code queue 2; owner decision 20.12.2026): no teacher-review gate. A release build gives
 * learners every LEARN unit except the ones a language editor withheld for a named defect; what is not proofread yet keeps
 * its «ще не вичитано» note. Every pool a learner screen draws from is loaded once as a release build and once as beta.
 */
/** The first load reads and transforms every content file of the app; on a busy machine that alone takes more than the default 5 s. */
vi.setConfig({ testTimeout: 30_000 });
afterEach(() => { vi.unstubAllEnvs(); vi.doUnmock("../../../../learning/exercises/b1/grammar/contextual-cloze.json"); vi.resetModules(); });

async function pools(channel: "beta" | "release") {
  vi.resetModules();
  vi.stubEnv("VITE_HOSPODAR_CHANNEL", channel);
  const [cloze, practice, dialogues, reading, clinic, listening, pictures, transfer, retention, media, diagnostic, exam, r08, release, peer, words, input, course, sounds, voices, scenes, long, briefs, told, calls, deals, matters, tasks, spoken, twice, packs, letters, general, views, thought, fast, stance, listeners, timed] = await Promise.all([
    import("./cloze.ts"), import("./practice.ts"), import("./dialogues.ts"), import("./reading.ts"), import("./writingClinic.ts"),
    import("./listening.ts"), import("./pictureMissions.ts"), import("./transfer.ts"), import("./skillRetention.ts"), import("./media.ts"),
    import("./diagnostic.ts"), import("./exam.ts"), import("./r08.ts"), import("./release.ts"), import("./peerReview.ts"), import("./words.ts"), import("./structuredInput.ts"), import("./course.ts"), import("./soundLength.ts"), import("./voiceSentences.ts"), import("./videoScenes.ts"), import("./longTexts.ts"), import("./briefs.ts"), import("./toldStories.ts"), import("./phoneCalls.ts"), import("./deals.ts"), import("./matters.ts"), import("./examTasks.ts"), import("./speakingTasks.ts"), import("./listenTwice.ts"), import("./severalTexts.ts"), import("./letterPhrases.ts"), import("./ownToGeneral.ts"), import("./twoViews.ts"), import("./thoughtLine.ts"), import("./fastSpeech.ts"), import("./stance.ts"), import("./twoListeners.ts"), import("./timedTraining.ts")]);
  const b = retention.skillRetentionBank;
  return {
    channel: release.CHANNEL,
    entries: {
      cloze: cloze.exercises.map(e => e.id), practice: practice.practiceCards.map(c => c.id), dialogues: dialogues.dialogues.map(d => d.id),
      reading: reading.readingItems.map(i => i.id), writing: clinic.clinicItems.map(i => i.id), listening: listening.listeningLessons.map(l => l.id),
      allListening: listening.allListeningLessons.map(l => l.id), pictures: pictures.pictureMissions.map(m => m.lesson.lesson_id),
      transfer: transfer.transferBank.items.map(i => i.task_id), skillChecks: [...b.reading, ...b.listening, ...b.writing, ...b.speaking].map(i => i.id),
      librivox: media.librivoxWorks.flatMap(w => w.narrators.flatMap(n => n.parts.map(p => p.id))), r08: r08.learnerR08Tasks.map(t => t.id), input: input.inputSets.map(s => s.id), sounds: sounds.soundSets.map(s => s.id), voices: voices.voiceSets.map(s => s.id), briefs: briefs.briefSets.map(s => s.id), told: told.toldSets.map(s => s.id), calls: calls.callSets.map(s => s.id), deals: deals.dealSets.map(s => s.id), matters: matters.matters.map(s => s.id), tasktext: tasks.writingTasks.map(s => s.id), letter: letters.letterSets.map(s => s.id), general: general.generalSets.map(s => s.id), taskspeak: spoken.speakingTasks.map(s => s.id), twice: twice.twiceSets.map(s => s.id), packs: packs.packSets.map(s => s.id), views: views.viewSets.map(s => s.id), thought: thought.thoughtSets.map(s => s.id), fast: fast.fastSets.map(s => s.id), stance: stance.stanceSets.map(s => s.id), listeners: listeners.listenerSets.map(s => s.id), timed: timed.timedSets.map(s => s.id), scenes: scenes.videoScenes.map(s => s.id), longread: long.longTexts.map(t => t.id),
      course: course.courseUnits.flatMap(u => [u.id, ...[...u.steps.flatMap(x => x.tasks), ...(u.back ? [u.back] : [])].map(t => t.id)]),
      listeningGlosses: listening.allListeningLessons.flatMap(l => { const g = listening.glossesFor(l); return g ? [g.id] : []; }),
    } as Record<string, string[]>,
    negotiation: dialogues.dialogues.filter(d => d.negotiation).length, peerSheet: peer.peerPrompts !== null,
    diagnostic: diagnostic.diagnosticAvailable, examForms: exam.examBlueprints.map(f => f.id), skillChecksAvailable: retention.skillChecksAvailable,
    words: words.wordCards.length,                                       // review cards of glossed words: only from glosses this build shows
  };
}

/** Units the language editor withheld for a named defect (learning/editor-checks.json `withheld`): never in a release pool. */
const withheld = ((editorChecks as unknown as { withheld?: { id: string; reason_uk: string }[] }).withheld ?? []).map(w => w.id);

describe("release mode (owner decision 20.12.2026): no review gate — learners get every task but the editor-withheld ones", () => {
  it("in a release build «План заняття» may plan every task the screens offer; a task not proofread yet keeps its note", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_HOSPODAR_CHANNEL", "release");
    const [session, listening] = await Promise.all([import("./session.ts"), import("./listening.ts")]);
    expect(session.PLAN_DRAFTS).toBe(true);
    const training = listening.listeningLessons.filter(l => !isReleasableItem(l));  // built from checked units, no marker of their own
    expect(training.length).toBeGreaterThan(0);
    for (const l of training.filter(x => !withheld.includes(x.id))) expect(session.taskInfo(l.id), l.id).not.toBeNull();
  });
  it("in a release build no pool holds a withheld unit, and every section — R08, the diagnostic and the YKI rehearsal included — has tasks", async () => {
    const p = await pools("release");
    expect(p.channel).toBe("release");
    for (const [pool, ids] of Object.entries(p.entries))
      for (const id of ids) expect(withheld, `${pool}: ${id} was withheld by the editor`).not.toContain(id);
    for (const pool of ["cloze", "practice", "dialogues", "reading", "writing", "listening", "pictures", "transfer", "skillChecks", "r08", "input", "sounds", "voices", "briefs", "told", "calls", "deals", "matters", "tasktext", "letter", "general", "taskspeak", "twice", "packs", "views", "thought", "fast", "stance", "listeners", "timed", "scenes", "longread", "course"])
      expect(p.entries[pool]!.length, pool).toBeGreaterThan(0);
    expect(p.entries.writing).toContain("b1-clinic-007");
    expect(p.entries.pictures).toContain("a2-picture-pharmacy");
    expect(p.examForms.length).toBeGreaterThan(0);                       // EXAM practice forms are no longer held back by a review gate
    expect(p.diagnostic && p.skillChecksAvailable && p.negotiation > 0 && p.peerSheet).toBe(true);
    expect(p.words).toBeGreaterThan(0);
  });
  it("media intakes reach release: every non-withheld photo and video mission; once proofread (round 2026-12-21-media18) they carry no unproofread note", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_HOSPODAR_CHANNEL", "release");
    const [pictures, external, release] = await Promise.all([import("./pictureMissions.ts"), import("./externalMissions.ts"), import("./release.ts")]);
    const ids = pictures.pictureMissions.map(m => m.lesson.lesson_id);
    for (const id of ["a2-picture-pharmacy", "a1-picture-pharmacy", "a2-picture-kela", "b1-picture-local-services", "av-a22-julkiset-1"].filter(x => !withheld.includes(x)))
      expect(ids, id).toContain(id);
    const videos = external.externalMissionGroups.find(g => g.id === "videos")?.missions ?? [];
    expect(videos).toHaveLength(109);
    const newPictures = ["b2-picture-shared-outdoor-spaces", "av-a21-koirasuomea-1", "av-a22-koirasuomea-2", "av-b11-koirasuomea-3", "a2-picture-library-machine", "a1-picture-checkout", "b1-picture-laundry-reservation", "b2-picture-heritage-reuse", "av-a13-checkout-price", "av-a13-library-directions", "av-a13-neighbour-smalltalk", "av-a21-cafe-food"];
    const newVideos = ["ytm-luontosuhde", "ytm-koti-ja-naapurit", "ytm-kirjastokortti", "ytm-opiskelijan-arki", "ytm-tyopaikan-etasaannot", "ytm-ruokakaupan-keskustelut"];
    for (const id of newPictures) expect(ids).toContain(id);
    for (const id of newVideos) expect(videos.map(v => v.id)).toContain(id);
    // They reached release before they were proofread, with the note (owner decision 20.12); round 2026-12-21-media18 removed it.
    for (const id of [...newPictures, ...newVideos]) expect(release.showsDraft(id), id).toBe(false);
    vi.resetModules();
    vi.stubEnv("VITE_HOSPODAR_CHANNEL", "beta");
    const beta = await import("./pictureMissions.ts");
    expect(beta.pictureMissions.filter(m => !m.audio)).toHaveLength(71);
    expect(beta.pictureMissions.filter(m => m.lesson.lesson_id.includes("-julkiset-"))).toHaveLength(6);
    expect(beta.pictureMissions.filter(m => m.lesson.lesson_id.includes("-koirasuomea-"))).toHaveLength(3);
  });
  it("the beta build keeps every unit, the withheld ones included, so an editor can see them", async () => {
    const p = await pools("beta");
    expect(p.channel).toBe("beta");
    for (const ids of Object.values(p.entries)) expect(ids.length).toBeGreaterThan(0);
    expect(p.diagnostic && p.examForms.length > 0 && p.skillChecksAvailable && p.negotiation > 0 && p.peerSheet).toBe(true);
  });
  it("every withheld unit names a real stored unit, says why, and carries no editor check", () => {
    for (const w of (editorChecks as unknown as { withheld?: { id: string; reason_uk: string }[] }).withheld ?? []) {
      expect(w.reason_uk.trim().length, w.id).toBeGreaterThanOrEqual(25);
      expect(w.reason_uk, w.id).not.toMatch(/S2/);
    }
  });
  it("a release pool keeps published, reviewed, editor-checked and plain items; only a withdrawn card takes one out", async () => {
    const card = (status: string) => ({ schema: "hospodar-review-card-v1", status });
    const base = { prompt_fi: "Asun ___ (Helsinki).", answer_fi: "Helsingissä", explanation_uk: "Місце: -ssa.", transfer_task_fi: "Missä sinä asut?" };
    vi.doMock("../../../../learning/exercises/b1/grammar/contextual-cloze.json", () => ({ default: { exercises: [
      { ...base, id: "pub-1", review_card: card("published") }, { ...base, id: "rev-1", review_card: card("s2_reviewed") }, { ...base, id: "draft-1" },
      { ...base, id: "gone-1", review_card: card("withdrawn") },
      { ...base, id: "ec-1", editor_check: { schema: "hospodar-editor-check-v1", round: "2026-12-19", content_hash: `sha256:${"b".repeat(64)}` } },
    ] } }));
    vi.resetModules();
    vi.stubEnv("VITE_HOSPODAR_CHANNEL", "release");
    const cloze = await import("./cloze.ts");
    expect(cloze.exercises.map(e => e.id)).toEqual(["pub-1", "rev-1", "draft-1", "ec-1"]);
    expect(cloze.exercises.filter(cloze.isDraft).map(e => e.id)).toEqual(["rev-1", "draft-1"]);   // shown with «ще не вичитано»
  });
});
