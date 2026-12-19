import { afterEach, describe, expect, it, vi } from "vitest";
import { isEditorCheckedItem } from "@hospodar/domain";
import registry from "../../../../learning/editor-checks.json";
import { reviewBanks } from "./reviewBanks.ts";

type Round = { id: string; files: string[]; unchecked: { file: string; id: string; reason_uk: string }[]; checker_role: string; human_s2_review: boolean };
const rounds = (registry as unknown as { rounds: Round[] }).rounds;
const unchecked = new Set(rounds.flatMap(r => r.unchecked.map(u => `${u.file}#${u.id}`)));
const learnUnits = reviewBanks.filter(b => b.id !== "r08").flatMap(b => b.units.map(u => ({ bank: b.id, ...u })));

/**
 * Editor check (owner decision 19.12.2026): the beta draft note is dropped only for a stored unit that carries a valid
 * `editor_check` marker or an S2 `published` card. These tests guard the wiring between the stored units and what the
 * screens ask `showsDraft` about — a bank that is not wired must keep its label, never lose it by accident.
 */
afterEach(() => { vi.unstubAllEnvs(); vi.doUnmock("../../../../learning/exercises/b1/grammar/contextual-cloze.json"); vi.resetModules(); });

async function loadAll() {
  vi.resetModules();
  vi.stubEnv("VITE_HOSPODAR_CHANNEL", "beta");
  const m = await Promise.all([
    import("./release.ts"), import("./cloze.ts"), import("./practice.ts"), import("./dialogues.ts"), import("./reading.ts"), import("./writingClinic.ts"),
    import("./listening.ts"), import("./pictureMissions.ts"), import("./transfer.ts"), import("./skillRetention.ts"), import("./media.ts"),
    import("./diagnostic.ts"), import("./masterclasses.ts"), import("./externalMissions.ts"), import("./peerReview.ts"), import("./words.ts"), import("./places.ts")]);
  return { release: m[0], cloze: m[1], practice: m[2], dialogues: m[3], reading: m[4], clinic: m[5], listening: m[6], pictures: m[7], transfer: m[8],
    retention: m[9], media: m[10], diagnostic: m[11], masterclasses: m[12], external: m[13], peer: m[14], words: m[15], places: m[16] };
}

describe("editor check: which content still carries the draft note", () => {
  it("every LEARN review unit is known to the screens' draft lookup by its id", async () => {
    const { release } = await loadAll();
    const missing = reviewBanks.filter(b => b.id !== "r08").flatMap(b => b.units.filter(u => !release.tracesToUnits(u.id)).map(u => `${b.id}: ${u.id}`));
    expect(missing).toEqual([]);
  });
  it("every LEARN unit is either editor-checked or listed as unchecked with a reason — never both, never neither", () => {
    const wrong = learnUnits.filter(u => isEditorCheckedItem(u.item) === unchecked.has(`${u.file}#${u.id}`)).map(u => `${u.bank}: ${u.id}`);
    expect(wrong).toEqual([]);
    for (const r of rounds) {
      expect(r.checker_role).toBe("ai_language_editor");                  // never a teacher's review
      expect(r.human_s2_review).toBe(false);
      for (const u of r.unchecked) expect(u.reason_uk.length, u.id).toBeGreaterThan(20);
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
  it("a checked unit loses the draft note, an unchecked one keeps it", async () => {
    const { release } = await loadAll();
    const checked = learnUnits.filter(u => isEditorCheckedItem(u.item));
    const open = learnUnits.filter(u => unchecked.has(`${u.file}#${u.id}`));
    expect(checked.length).toBeGreaterThan(500);
    expect(open.length).toBeGreaterThan(0);
    // An id shared by a checked and an unchecked unit (cloze and transfer b1-g-00x) keeps the note: test the others.
    const shared = new Set(open.map(u => u.id));
    for (const u of checked.filter(x => !shared.has(x.id))) expect(release.showsDraft(u.id), u.id).toBe(false);
    for (const u of open) expect(release.showsDraft(u.id), u.id).toBe(true);
    expect(release.showsDraft("no-such-unit")).toBe(true);                // unknown: the label stays
  });
  it("every entry a learner screen shows traces back to stored units, so its label follows them", async () => {
    const m = await loadAll();
    const pools: Record<string, readonly unknown[]> = {
      practice: m.practice.practiceCards, words: m.words.wordCards, dialogues: m.dialogues.dialogues, reading: m.reading.readingItems,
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
