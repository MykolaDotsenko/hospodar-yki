import { describe, expect, it } from "vitest";
import { isEditorCheckedItem, isPublishedItem, isReleasableItem, isWithdrawnItem, needsDraftNote, releaseChannelOf, releasePool } from "../src/index.ts";

const card = (status: string) => ({ review_card: { schema: "hospodar-review-card-v1", status } });
const items = [
  { id: "pub", ...card("published") }, { id: "rev", ...card("s2_reviewed") }, { id: "draft", ...card("draft") },
  { id: "gone", ...card("withdrawn") }, { id: "none" }, { id: "claim", teacher_review: "published" },
];

describe("release channel (docs/29 stage 1, QL-01)", () => {
  it("a release pool keeps every item but the withdrawn and the editor-withheld ones (owner decision 20.12.2026: no review gate)", () => {
    expect(releasePool(items, "release").map(i => i.id)).toEqual(["pub", "rev", "draft", "none", "claim"]);
    const withheld = (x: unknown) => (x as { id?: string }).id === "none";
    expect(releasePool(items, "release", undefined, withheld).map(i => i.id)).toEqual(["pub", "rev", "draft", "claim"]);
    expect(isWithdrawnItem(items[3])).toBe(true);
    expect(isWithdrawnItem(items[0])).toBe(false);
  });
  it("beta keeps every item, withheld and withdrawn included (screens label what is not proofread)", () => {
    expect(releasePool(items, "beta", undefined, () => true).map(i => i.id)).toEqual(items.map(i => i.id));
  });
  it("an entry built from several stored items is kept unless one of them is withheld or withdrawn", () => {
    const entries = [{ id: "a", parts: [items[0], items[2]] }, { id: "b", parts: [items[0], items[3]] }, { id: "c", parts: [] }, { id: "d", parts: [items[0], null] }];
    expect(releasePool(entries, "release", e => e.parts).map(e => e.id)).toEqual(["a"]);
  });
  it("only the exact word 'release' makes a release build; the card must be an object with status published", () => {
    expect(releaseChannelOf("release")).toBe("release");
    for (const v of [undefined, "", "Release", "prod", "beta"]) expect(releaseChannelOf(v)).toBe("beta");
    expect(isPublishedItem({ review_card: "published" })).toBe(false);
    expect(isPublishedItem(null)).toBe(false);
  });

  const check = (over: Record<string, unknown> = {}) => ({ editor_check: { schema: "hospodar-editor-check-v1", round: "2026-12-19", content_hash: "sha256:" + "a".repeat(64), ...over } });
  it("an editor-checked item loses the «ще не вичитано» note, yet is never «published»", () => {
    const checked = { id: "checked", ...check() };
    expect(isEditorCheckedItem(checked)).toBe(true);
    expect(isPublishedItem(checked)).toBe(false);
    expect(isReleasableItem(checked)).toBe(true);
    expect(needsDraftNote([checked])).toBe(false);
    expect(needsDraftNote([items[0]])).toBe(false);
    expect(needsDraftNote([checked, items[0]])).toBe(false);
    expect(needsDraftNote([checked, { id: "plain" }])).toBe(true);    // shown in a release build too, with its note
  });
  it("the draft note stays for anything not fully checked: an unchecked part, an S2-approved but unpublished card, nothing to check", () => {
    expect(needsDraftNote([{ id: "plain" }])).toBe(true);
    expect(needsDraftNote([{ id: "checked", ...check() }, { id: "plain" }])).toBe(true);
    expect(needsDraftNote([items[1]])).toBe(true);                  // s2_reviewed is not yet published
    expect(needsDraftNote([])).toBe(true);
    expect(needsDraftNote([null])).toBe(true);
  });
  it("a malformed editor check counts as none: wrong schema, no round, no hash, a bare string", () => {
    for (const bad of [check({ schema: "hospodar-review-card-v1" }), check({ round: "19.12.2026" }), check({ round: undefined }),
      check({ content_hash: "sha256:abc" }), check({ content_hash: undefined }), { editor_check: "2026-12-19" }, { editor_check: null }]) {
      expect(isEditorCheckedItem(bad), JSON.stringify(bad)).toBe(false);
      expect(needsDraftNote([bad])).toBe(true);
    }
  });
});
