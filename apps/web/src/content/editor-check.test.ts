import { afterEach, describe, expect, it, vi } from "vitest";
import { isEditorCheckedItem } from "@hospodar/domain";
import registry from "../../../../learning/editor-checks.json";
import { reviewBanks } from "./reviewBanks.ts";

type Round = { id: string; files: string[]; unchecked: { file: string; id: string; reason_uk: string }[]; checker_role: string; human_s2_review: boolean };
type Withheld = { file: string; id: string; reason_uk: string };
const rounds = (registry as unknown as { rounds: Round[] }).rounds;
const withheld = new Set(((registry as unknown as { withheld?: Withheld[] }).withheld ?? []).map(w => `${w.file}#${w.id}`));
const learnUnits = reviewBanks.flatMap(b => b.units.map(u => ({ bank: b.id, ...u })));
// Since round 2026-12-21-media18 every LEARN unit is proofread or withheld for a named defect: nothing may wait for the editor.
// A new unit fails this test until a round proofreads it; to ship one unread on purpose, name it here and list it as unchecked.
const awaitingMediaEditor = new Set<string>();
const explicitlyUnchecked = new Map(rounds.flatMap(r => r.unchecked).map(u => [`${u.file}#${u.id}`, u.reason_uk]));

/**
 * Editor check (owner decisions 19.12.2026 and 20.12.2026): the «ще не вичитано» note is dropped only for a stored unit that
 * carries a valid `editor_check` marker or a `published` card. These tests guard the wiring between the stored units and what the
 * screens ask `showsDraft` about — a bank that is not wired must keep its label, never lose it by accident.
 */
afterEach(() => { vi.unstubAllEnvs(); vi.doUnmock("../../../../learning/exercises/b1/grammar/contextual-cloze.json"); vi.resetModules(); });

async function loadAll() {
  vi.resetModules();
  vi.stubEnv("VITE_HOSPODAR_CHANNEL", "beta");
  const m = await Promise.all([
    import("./release.ts"), import("./cloze.ts"), import("./practice.ts"), import("./dialogues.ts"), import("./reading.ts"), import("./writingClinic.ts"),
    import("./listening.ts"), import("./pictureMissions.ts"), import("./transfer.ts"), import("./skillRetention.ts"), import("./media.ts"),
    import("./diagnostic.ts"), import("./masterclasses.ts"), import("./externalMissions.ts"), import("./peerReview.ts"), import("./words.ts"), import("./places.ts"), import("./r08.ts"), import("./corpusDiscovery.ts"), import("./wholeSentences.ts"), import("./wordLook.ts"), import("./textCheckNotes.ts"), import("./startPacks.ts"), import("./lexicon.ts"), import("./structuredInput.ts"), import("./photoSituations.ts"), import("./externalLinks.ts"), import("./learnMore.ts"), import("./ownText.ts"), import("./course.ts"), import("./ykiParts.ts"), import("./speakingTasks.ts"), import("./deals.ts"), import("./matters.ts"), import("./listenTwice.ts"), import("./severalTexts.ts"), import("./liveWords.ts"), import("./games.ts")]);
  return { release: m[0], cloze: m[1], practice: m[2], dialogues: m[3], reading: m[4], clinic: m[5], listening: m[6], pictures: m[7], transfer: m[8],
    retention: m[9], media: m[10], diagnostic: m[11], masterclasses: m[12], external: m[13], peer: m[14], words: m[15], places: m[16] };
}

describe("editor check: which content still carries the draft note", () => {
  it("every LEARN review unit is known to the screens' draft lookup by its id", async () => {
    const { release } = await loadAll();
    const missing = reviewBanks.flatMap(b => b.units.filter(u => !release.tracesToUnits(u.id)).map(u => `${b.id}: ${u.id}`));
    expect(missing).toEqual([]);
  }, 30_000); // loads every bank of the app afresh: about 4 s on a busy machine
  it("every LEARN unit is proofread, explicitly pending editor proofreading, or withheld for a named defect; never both checked and withheld", () => {
    const pending = learnUnits.filter(u => !isEditorCheckedItem(u.item) && !withheld.has(`${u.file}#${u.id}`));
    expect(pending.map(u => u.id).sort()).toEqual([...awaitingMediaEditor].sort());
    for (const u of pending) expect(explicitlyUnchecked.get(`${u.file}#${u.id}`), u.id).toMatch(/ще не вичитано мовним редактором/);
    const wrong = learnUnits.filter(u => isEditorCheckedItem(u.item) && withheld.has(`${u.file}#${u.id}`)).map(u => `${u.bank}: ${u.id}`);
    expect(wrong).toEqual([]);
    expect(withheld.size).toBeGreaterThan(0);
    for (const r of rounds) {
      expect(r.checker_role).toBe("ai_language_editor");                  // an AI proofread is never called a person's review
      expect(r.human_s2_review).toBe(false);
    }
  });
  it("no editor-checked unit claims an S2 review: the marker carries no reviewer and no status", () => {
    for (const u of learnUnits) {
      const m = (u.item as { editor_check?: Record<string, unknown> }).editor_check;
      if (m) expect(Object.keys(m).sort(), u.id).toEqual(["content_hash", "round", "schema"]);
      const card = (u.item as { review_card?: { status?: string } }).review_card;
      if (m) expect(card?.status === "s2_reviewed" || card?.status === "published", u.id).toBe(false);
    }
  });
  it("a proofread unit loses the «ще не вичитано» note; a unit nobody proofread keeps it", async () => {
    const { release } = await loadAll();
    const checked = learnUnits.filter(u => isEditorCheckedItem(u.item));
    expect(checked.length).toBeGreaterThan(680);
    for (const u of checked) expect(release.showsDraft(u.id), u.id).toBe(false);
    for (const u of learnUnits.filter(x => withheld.has(`${x.file}#${x.id}`))) expect(release.showsDraft(u.id), u.id).toBe(true);
    expect(release.showsDraft("no-such-unit")).toBe(true);                // unknown: the note stays
  });
  it("since round 2026-12-21-media18 no unit a learner sees is unproofread unless it is withheld for a named defect", async () => {
    const m = await loadAll();
    await Promise.all([import("./exam.ts")]);
    expect(m.release.unproofreadIds().sort()).toEqual([...awaitingMediaEditor].sort());
    for (const id of awaitingMediaEditor) expect(m.release.showsDraft(id), id).toBe(true);
  });
  it("every entry a learner screen shows traces back to stored units, so its label follows them", async () => {
    const m = await loadAll();
    const pools: Record<string, readonly unknown[]> = {
      practice: m.practice.practiceCards, words: m.words.wordCards, phrases: m.words.spacedCards.filter(c => c.kind === "phrase"), dialogues: m.dialogues.dialogues, reading: m.reading.readingItems,
      writing: m.clinic.clinicItems, listening: m.listening.listeningLessons, pictures: m.pictures.pictureMissions, masterclasses: m.masterclasses.masterclasses,
      external: m.external.externalMissions, transfer: m.transfer.transferBank.items,
      checks: [...m.retention.skillRetentionBank.reading, ...m.retention.skillRetentionBank.listening, ...m.retention.skillRetentionBank.writing, ...m.retention.skillRetentionBank.speaking],
    };
    for (const [name, list] of Object.entries(pools)) {
      expect(list.length, name).toBeGreaterThan(0);
      const lost = list.filter(x => !m.release.tracesToUnits(x)).map(x => (x as { id?: string }).id ?? JSON.stringify(x).slice(0, 60));
      expect(lost, name).toEqual([]);
    }
  });
});
