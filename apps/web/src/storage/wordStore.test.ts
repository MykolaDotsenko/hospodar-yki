import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { blankState, localDate, type OwnWord } from "@hospodar/domain";
import { createLearnerRepository } from "./learnerRepository.ts";
import { createWordStore, type WordPicture } from "./wordStore.ts";

const name = () => "words-" + Math.random().toString(16).slice(2);
const NOW = new Date("2026-12-23T10:00:00");
const picture = (n = 32): WordPicture => ({ bytes: new Uint8Array(n).fill(7).buffer, type: "image/jpeg", width: 8, height: 4 });
const lasku = { fi: "lasku", uk: "рахунок", sentence_fi: "Maksoin laskun eilen." };

describe("own word store", () => {
  it("a saved word reads back after reopening, with its form in the sentence and its own picture; the same word twice is refused", async () => {
    const db = name(), store = createWordStore(db);
    const saved = await store.add(lasku, picture(), NOW);
    expect(saved).toMatchObject({ revision: 1, hasPicture: true, word: { fi: "lasku", mark: "laskun", card: { stage: 0, due: localDate(NOW), reviews: 0 } } });
    const again = createWordStore(db);
    expect((await again.all()).words).toEqual([saved]);
    expect((await again.picture(saved.word.id))!.bytes.byteLength).toBe(32);
    await expect(again.add({ fi: " Lasku " })).rejects.toMatchObject({ code: "DUPLICATE" });
    await expect(again.add({ fi: "рахунок" })).rejects.toMatchObject({ code: "NOT_FINNISH" });
    expect(await again.count()).toBe(1);
  });

  it("a word changed in another tab is not overwritten; an edit keeps the schedule and, unless told, the picture", async () => {
    const store = createWordStore(name());
    const { word } = await store.add(lasku, picture(), NOW);
    const reviewed = await store.review(word.id, 1, "own", NOW);
    expect(reviewed.word.card).toMatchObject({ stage: 1, reviews: 1 });
    await expect(store.edit(word.id, 1, { ...word, uk: "інше" })).rejects.toMatchObject({ code: "REVISION_CONFLICT" });
    const edited = await store.edit(word.id, 2, { ...word, uk: "рахунок до сплати" });
    expect(edited).toMatchObject({ revision: 3, hasPicture: true, word: { uk: "рахунок до сплати", card: reviewed.word.card } });
    expect((await store.edit(word.id, 3, edited.word, null)).hasPicture).toBe(false);
    expect(await store.picture(word.id)).toBeNull();
    await store.remove(word.id, 4);
    expect(await store.count()).toBe(0);
  });

  it("a set is added whole, words already there stay as they are; one bad entry adds nothing", async () => {
    const store = createWordStore(name());
    const { word } = await store.add({ ...lasku, uk: "моє значення" }, null, NOW);
    expect(await store.addMany([lasku, { fi: "vuokra", uk: "оренда" }, { fi: "Vuokra" }], NOW)).toEqual({ added: 1, already: 2 });
    expect((await store.all()).words.find(w => w.word.id === word.id)!.word.uk).toBe("моє значення");
    await expect(store.addMany([{ fi: "avain" }, { fi: "ключ" }])).rejects.toMatchObject({ code: "NOT_FINNISH" });
    expect(await store.count()).toBe(2);
  });

  it("a copy is restored only into an empty dictionary and only whole; erasing leaves neither words nor pictures", async () => {
    const from = createWordStore(name());
    await from.add(lasku, picture(), NOW); await from.add({ fi: "vuokra" }, null, NOW);
    const copy: OwnWord[] = (await from.all()).words.map(w => w.word);
    const to = createWordStore(name());
    await expect(to.restore([...copy, { ...copy[0]!, id: "o-x", extra: 1 } as unknown as OwnWord])).rejects.toMatchObject({ code: "SAVE_FAILED" });
    expect(await to.count()).toBe(0);
    await to.restore(copy);
    expect((await to.all()).words.map(w => w.word).sort((a, b) => a.id.localeCompare(b.id))).toEqual([...copy].sort((a, b) => a.id.localeCompare(b.id)));
    await expect(to.restore(copy)).rejects.toMatchObject({ code: "DESTINATION_NOT_EMPTY" });
    await from.eraseAll();
    expect([await from.count(), (await from.all()).words]).toEqual([0, []]);
  });
});

describe("a saved task does not orphan the others", () => {
  it("saving one task (a word, a card) carries the learner's paused drafts along; a draft that was already stale stays stale", async () => {
    const repo = createLearnerRepository(name());
    const first = await repo.commit(blankState(), 0);
    const draft = { session: { itemId: "r1" }, input: "kesken" } as unknown as Parameters<typeof repo.saveReadingDraft>[0];
    await repo.saveReadingDraft(draft, first.revision, 0);
    const second = await repo.commit({ ...blankState() }, first.revision);
    const carried = (await repo.readReadingDraft())!;
    expect(carried).toMatchObject({ learnerRevision: second.revision, revision: 1, input: "kesken" });
    await expect(repo.saveReadingDraft(draft, second.revision, 1)).resolves.toMatchObject({ revision: 2 });     // the learner goes on with the text
    await expect(repo.saveReadingDraft(draft, first.revision, 2)).rejects.toMatchObject({ code: "REVISION_CONFLICT" });   // another tab still cannot
  });
});
