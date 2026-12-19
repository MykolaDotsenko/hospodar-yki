import { describe, expect, it } from "vitest";
import { isEditorCheckedItem, isPublishedItem, needsDraftNote, releaseChannelOf, releasePool } from "../src/index.ts";

const card = (status: string) => ({ review_card: { schema: "hospodar-review-card-v1", status } });
const items = [
  { id: "pub", ...card("published") }, { id: "rev", ...card("s2_reviewed") }, { id: "draft", ...card("draft") },
  { id: "gone", ...card("withdrawn") }, { id: "none" }, { id: "claim", teacher_review: "published" },
];

describe("release channel (docs/29 stage 1, QL-01)", () => {
  it("a release pool holds only published items — S2-approved but unpublished, drafts, withdrawn and bare claims stay out", () => {
    expect(releasePool(items, "release").map(i => i.id)).toEqual(["pub"]);
  });
  it("beta keeps every item (screens label drafts)", () => {
    expect(releasePool(items, "beta").map(i => i.id)).toEqual(items.map(i => i.id));
  });
  it("an entry built from several stored items is releasable only when all of them are published", () => {
    const entries = [{ id: "a", parts: [items[0], items[0]] }, { id: "b", parts: [items[0], items[1]] }, { id: "c", parts: [] }];
    expect(releasePool(entries, "release", e => e.parts).map(e => e.id)).toEqual(["a"]);
  });
  it("only the exact word 'release' makes a release build; the card must be an object with status published", () => {
    expect(releaseChannelOf("release")).toBe("release");
    for (const v of [undefined, "", "Release", "prod", "beta"]) expect(releaseChannelOf(v)).toBe("beta");
    expect(isPublishedItem({ review_card: "published" })).toBe(false);
    expect(isPublishedItem(null)).toBe(false);
  });

  const check = (over: Record<string, unknown> = {}) => ({ editor_check: { schema: "hospodar-editor-check-v1", round: "2026-12-19", content_hash: "sha256:" + "a".repeat(64), ...over } });
  it("an editor check is not a review: the item stays out of a release pool and is not «published»; only the beta draft note goes", () => {
    const checked = { id: "checked", ...check() };
    expect(isEditorCheckedItem(checked)).toBe(true);
    expect(isPublishedItem(checked)).toBe(false);
    expect(releasePool([checked, items[0]!], "release").map(i => i.id)).toEqual(["pub"]);
    expect(needsDraftNote([checked])).toBe(false);
    expect(needsDraftNote([items[0]])).toBe(false);                 // S2-published needs no note either
    expect(needsDraftNote([checked, items[0]])).toBe(false);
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
