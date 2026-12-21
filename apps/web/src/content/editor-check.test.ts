import { afterEach, describe, expect, it, vi } from "vitest";
import { isEditorCheckedItem } from "@hospodar/domain";
import registry from "../../../../learning/editor-checks.json";
import { reviewBanks } from "./reviewBanks.ts";

type Round = { id: string; files: string[]; unchecked: { file: string; id: string; reason_uk: string }[]; checker_role: string; human_s2_review: boolean };
type Withheld = { file: string; id: string; reason_uk: string };
const rounds = (registry as unknown as { rounds: Round[] }).rounds;
const withheld = new Set(((registry as unknown as { withheld?: Withheld[] }).withheld ?? []).map(w => `${w.file}#${w.id}`));
const learnUnits = reviewBanks.flatMap(b => b.units.map(u => ({ bank: b.id, ...u })));
// The final editor round preceded the outdoor intake. Keep its completeness guarantee for all older units;
// only the named newly authored tasks may be pending, with their reasons preserved in the registry.
const awaitingMediaEditor = new Set(["b2-picture-shared-outdoor-spaces", "av-a21-koirasuomea-1",
  "av-a22-koirasuomea-2", "av-b11-koirasuomea-3", "ytm-luontosuhde", "ytm-koti-ja-naapurit",
  "a2-picture-library-machine", "a1-picture-checkout", "b1-picture-laundry-reservation", "b2-picture-heritage-reuse",
  "av-a13-checkout-price", "av-a13-library-directions", "av-a13-neighbour-smalltalk", "av-a21-cafe-food",
  "ytm-kirjastokortti", "ytm-opiskelijan-arki", "ytm-tyopaikan-etasaannot", "ytm-ruokakaupan-keskustelut"]);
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
    import("./diagnostic.ts"), import("./masterclasses.ts"), import("./externalMissions.ts"), import("./peerReview.ts"), import("./words.ts"), import("./places.ts"), import("./r08.ts"), import("./corpusDiscovery.ts"), import("./photoSituations.ts")]);
  return { release: m[0], cloze: m[1], practice: m[2], dialogues: m[3], reading: m[4], clinic: m[5], listening: m[6], pictures: m[7], transfer: m[8],
    retention: m[9], media: m[10], diagnostic: m[11], masterclasses: m[12], external: m[13], peer: m[14], words: m[15], places: m[16] };
}

describe("editor check: which content still carries the draft note", () => {
  it("every LEARN review unit is known to the screens' draft lookup by its id", async () => {
    const { release } = await loadAll();
    const missing = reviewBanks.flatMap(b => b.units.filter(u => !release.tracesToUnits(u.id)).map(u => `${b.id}: ${u.id}`));
    expect(missing).toEqual([]);
  });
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
  it("after the final editor round only the explicitly pending media intakes is unproofread and not withheld", async () => {
    const m = await loadAll();
    await Promise.all([import("./exam.ts")]);
    expect(m.release.unproofreadIds().sort()).toEqual([...awaitingMediaEditor].sort());
    for (const id of awaitingMediaEditor) expect(m.release.showsDraft(id), id).toBe(true);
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
