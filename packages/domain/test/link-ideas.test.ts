import { describe, expect, it } from "vitest";
import { LINK_CHECK_PAIRS, LINK_PAIRS, LINK_WORDS, advanceLink, blankState, completeLink, createLink, discoveryStatus, linkAt, linkDraft, linkKeys, linkLeft, linkMissionResult, linkOutcomes, linkResult, linkShown,
  lookAtLink, plusLocalDays, replayLink, restoreLinkDraft, validateLinkSet, type LinkEvent, type LinkMode, type LinkPair, type LinkSession, type LinkSet } from "../src/index.ts";
import bank from "../../../learning/exercises/b1/grammar/link-ideas-v1.json";

const sets = bank.sets as unknown as LinkSet[];
const by = (id: string) => sets.find(s => s.id === id)!;
const set = by("li-syy");
const all = (s: LinkSet): LinkPair[] => [...s.pairs, ...s.delayed_check.pairs];
const next: LinkEvent = { type: "CONTINUE" };
const pair = (answer: string): LinkEvent => ({ type: "SUBMIT_PAIR", answer });
const repair = (answer: string): LinkEvent => ({ type: "SUBMIT_REPAIR", answer });
const again = (answer: string): LinkEvent => ({ type: "SUBMIT_AGAIN", answer });
const text: LinkEvent = { type: "SUBMIT_TEXT", answer: "En pääse tänään kurssille, koska poikani on kipeä." };
const play = (s: LinkSet, mode: LinkMode, events: LinkEvent[], preview = false): LinkSession =>
  events.reduce((x, e) => advanceLink(x, s, e), createLink(s, mode, { reviewerPreview: preview }));
const whole = (s: LinkSet): LinkEvent[] => [...s.pairs.flatMap(p => [pair(p.answer_fi), next]), text, { type: "FINISH" }];
const wholeCheck = (s: LinkSet): LinkEvent[] => [...s.delayed_check.pairs.map(p => pair(p.answer_fi)), next, text];
const words = (t: string) => t.toLocaleLowerCase("fi-FI").match(/[\p{L}\p{N}]+/gu) ?? [];

describe("«Зв'язати думки»: the bank (explicit-context-grammar, yki-constructive-alignment)", () => {
  it("every set is valid: three examples, five pairs, three new pairs a week later and a text to edit; no sentence is used twice", () => {
    expect(sets.length).toBeGreaterThanOrEqual(10);
    for (const s of sets) expect(validateLinkSet(s), s.id).toBe(true);
    expect(new Set(sets.map(s => s.id)).size).toBe(sets.length);
    const keys = sets.flatMap(s => [...all(s).map(p => p.answer_fi), ...s.examples.map(e => e.text_fi)]);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it("the link has to be decided: in every set the keys need at least two different links or forms; one link alone has to choose between «якщо» and «якби»", () => {
    const unreal = (k: string) => /isi(n|t|mme|tte|vat)?(?!\p{L})/u.test(k);
    expect(by("li-jos").pairs.filter(p => unreal(p.answer_fi)).length).toBe(2);
    for (const s of sets.filter(x => x.id !== "li-jos")) {
      const used = s.pairs.map(p => p.links_fi.length === 0 ? words(p.answer_fi).find(w => !words(`${p.a_fi} ${p.b_fi}`).includes(w)) ?? "-"
        : LINK_WORDS.find(l => p.links_fi.includes(l.fi) && ` ${words(p.answer_fi).join(" ")} `.includes(` ${l.fi} `))!.fi);
      expect(new Set(used).size, `${s.id}: ${used.join(", ")}`).toBeGreaterThanOrEqual(2);
    }
  });
  it("«more links = better» is not taught: every text keeps sentences that need no link (counter-evidence in research #26 §13)", () => {
    for (const s of sets) {
      const split = (t: string) => t.split(/(?<=[.!?])\s+|\n/).filter(Boolean);
      const rough = split(s.text.rough_fi), kept = split(s.text.model_fi).filter(x => rough.includes(x));
      expect(kept.length, s.id).toBeGreaterThanOrEqual(1);
      expect(split(s.text.model_fi).length, s.id).toBeGreaterThanOrEqual(2);
      expect(split(s.text.model_fi).length, s.id).toBeLessThan(rough.length + 1);
    }
  });
  it("a set with a pair of the check among its first pairs, a key without its link or a trap that is a key is refused (M3-04)", () => {
    const bad = (change: (s: LinkSet) => void) => { const c = structuredClone(set); change(c); return validateLinkSet(c); };
    expect(bad(() => {})).toBe(true);
    expect(bad(s => { s.delayed_check.pairs[0] = s.pairs[0]!; })).toBe(false);
    expect(bad(s => { s.pairs[0]!.answer_fi = "En tullut töihin. Olin sairas."; })).toBe(false);
    expect(bad(s => { s.pairs[0]!.links_fi = ["mutta"]; })).toBe(false);
    expect(bad(s => { s.pairs[0]!.traps![0]!.text_fi = s.pairs[0]!.answer_fi; })).toBe(false);
    expect(bad(s => { s.pairs.pop(); })).toBe(false);
    expect(bad(s => { s.text.marks_fi = ["koska", "vaikka"]; })).toBe(false);
    expect(bad(s => { s.text.model_fi = s.text.rough_fi; })).toBe(false);
    expect(() => createLink({ ...set, id: "x" }, "discover")).toThrow(TypeError);
  });
});

describe("what the app says about a sentence (M3-05, M3-07): only what it can know", () => {
  const p = set.pairs[0]!;
  it("every listed variant matches, whatever the capitals and the punctuation", () => {
    for (const s of sets) for (const q of all(s)) for (const k of linkKeys(q)) {
      expect(lookAtLink(q, k), k).toEqual({ verdict: "match" });
      expect(lookAtLink(q, k.toLocaleUpperCase("fi-FI").replace(/[.,?]/g, "")).verdict, k).toBe("match");
    }
  });
  it("a missing comma is named and never decides; a full stop in its place is fine", () => {
    expect(lookAtLink(p, "En tullut töihin koska olin sairas")).toEqual({ verdict: "match", missingComma: ["koska"] });
    expect(lookAtLink(p, "Koska olin sairas en tullut töihin.")).toEqual({ verdict: "match", missingComma: ["en"] });
    expect(lookAtLink(p, "Olin sairas. Siksi en tullut töihin.")).toEqual({ verdict: "match" });
  });
  it("no comma is asked for before ja and mutta, where it depends on the clauses; the words that link are found in every key", () => {
    expect(lookAtLink(by("li-vaikka").pairs[1]!, "Takki on kallis mutta ostan sen.")).toEqual({ verdict: "match" });
    expect(lookAtLink(p, "Olin sairas, ja siksi en tullut töihin.")).toEqual({ verdict: "match" });
    expect(lookAtLink(set.pairs[1]!, "Bussi oli myöhässä ja siksi myöhästyin kokouksesta.")).toEqual({ verdict: "match" });
    // a two-part link: the comma before either part, none inside it at the start of a sentence
    const [after, soon] = [by("li-aika").pairs[3]!, by("li-aika").pairs[4]!];
    for (const t of ["Varaan liput, heti kun saan palkan.", "Varaan liput heti, kun saan palkan.", "Heti kun saan palkan, minä varaan liput."]) expect(lookAtLink(soon, t), t).toEqual({ verdict: "match" });
    expect(lookAtLink(soon, "Varaan liput heti kun saan palkan.").missingComma).toEqual(["kun"]);
    expect(lookAtLink(after, "Katsoimme elokuvan, sen jälkeen kun lapset menivät nukkumaan.")).toEqual({ verdict: "match" });
    expect([linkShown(p, p.answer_fi), linkShown(p, "Koska olin sairas, en tullut töihin.")]).toEqual(["koska", "Koska"]);
    expect(by("li-onko").pairs.map(q => linkShown(q, q.answer_fi))).toEqual(["onko", "lähteekö", "paljonko", "voitko", "suljinko"]);
    for (const s of sets) for (const q of all(s)) for (const k of [q.answer_fi, ...q.also_fi]) expect(linkShown(q, k), k).not.toBe("");
  });
  it("every trap is named with its own explanation, and never as a match", () => {
    for (const s of sets) for (const q of all(s)) for (const t of q.traps ?? []) expect(lookAtLink(q, t.text_fi), t.text_fi).toEqual({ verdict: "trap", trap: t });
    expect(lookAtLink(p, "En tullut töihin, joten olin sairas.").trap!.why_uk).toContain("joten");
  });
  it("another link is named with what it says; two bare sentences are «no link»", () => {
    expect(lookAtLink(p, "En tullut töihin, vaikka olin sairas.")).toEqual({ verdict: "other_link", link: { fi: "vaikka", uk: "хоча" } });
    expect(lookAtLink(p, "En tullut töihin. Olin sairas.")).toEqual({ verdict: "no_link" });
    // the longest link first: «sen jälkeen kun» is not «kun»
    expect(lookAtLink(p, "Sen jälkeen kun olin sairas, en tullut töihin.").link!.fi).toBe("sen jälkeen kun");
    // a word of the given sentences is no foreign link: «joka päivä»
    const sport = by("li-sekoitus-mielipide").pairs.find(q => q.b_fi.includes("joka päivä"))!;
    expect(lookAtLink(sport, "Lapset tarvitsevat sitä joka päivä, joten liikunta parantaa unta.").verdict).toBe("open");
  });
  it("a fitting link in an unlisted sentence stays open: never called wrong, never counted as a match", () => {
    expect(lookAtLink(p, "Töihin en tullut, koska olin sairas.")).toEqual({ verdict: "open" });
    expect(lookAtLink(p, "En tullut töihin, koska olin kipeä.")).toEqual({ verdict: "words", words: ["kipeä"] });
    expect(lookAtLink(p, "En tullut toihin, koska olin sairas.")).toEqual({ verdict: "words", words: ["toihin"], dots: true });
  });
  it("an indirect question needs no link word: «jos» is a trap, the form with -ko a match, the bare statement is not taken", () => {
    const q = by("li-onko").pairs[0]!;
    expect(q.links_fi).toEqual([]);
    expect(lookAtLink(q, "en tiedä onko kauppa auki")).toEqual({ verdict: "match", missingComma: ["onko"] });
    expect(lookAtLink(q, "En tiedä, jos kauppa on auki.").verdict).toBe("trap");
    expect(lookAtLink(q, "En tiedä, kauppa on auki.").verdict).toBe("trap");
  });
  it("the names of links are plain: every link of the bank is in the list once", () => {
    expect(new Set(LINK_WORDS.map(l => l.fi)).size).toBe(LINK_WORDS.length);
    for (const s of sets) for (const q of all(s)) for (const l of q.links_fi) expect(LINK_WORDS.some(x => x.fi === l), l).toBe(true);
  });
});

describe("a run (prompted-self-repair, writing-revision)", () => {
  const p = set.pairs;
  it("first answers are frozen; the key comes only after an own repair or a wish to see it", () => {
    let s = play(set, "discover", [pair("En tullut töihin. Olin sairas.")]);
    expect(s.phase).toBe("repair");
    expect(() => advanceLink(s, set, next)).toThrow();
    s = advanceLink(s, set, repair(p[0]!.answer_fi));
    expect(s.phase).toBe("key");
    expect(s.answers[0]).toEqual({ answer: "En tullut töihin. Olin sairas.", verdict: "no_link", repair: { answer: p[0]!.answer_fi, verdict: "match" } });
    expect(() => advanceLink(s, set, pair("uusi"))).toThrow();
    expect(play(set, "discover", [pair("En tullut töihin. Olin sairas."), { type: "SKIP_REPAIR" }]).phase).toBe("key");
    expect(() => play(set, "discover", [pair("  ")])).toThrow("Empty answer");
  });
  it("a pair whose link never came out returns once at the end; an own repair or an open sentence does not", () => {
    const events: LinkEvent[] = [pair("En tullut töihin. Olin sairas."), { type: "SKIP_REPAIR" }, next,
      pair("Bussi oli myöhässä, vaikka myöhästyin kokouksesta."), repair(p[1]!.answer_fi), next,
      pair("Kauppa on kiinni tänään, koska on pyhäpäivä."), { type: "SKIP_REPAIR" }, next,
      pair(p[3]!.answer_fi), next, pair(p[4]!.answer_fi), next];
    const s = play(set, "discover", events);
    expect(s.answers.map(a => a.verdict)).toEqual(["no_link", "other_link", "open", "match", "match"]);
    expect([s.phase, linkAt(s), linkLeft(s)]).toEqual(["again", 0, [0]]);
    const t = play(set, "discover", [...events, again("En tullut töihin, joten olin sairas."), next]);
    expect(t.phase).toBe("text");                                        // asked once more, not until it is right
    expect(t.again).toEqual([{ at: 0, answer: "En tullut töihin, joten olin sairas.", verdict: "trap" }]);
    expect(linkResult(t)).toEqual({ right: 2, of: 5, open: 1 });
  });
  it("the choppy text has to be changed before the model is shown; then the learner compares, nothing is scored", () => {
    const s = play(set, "discover", whole(set).slice(0, -2));
    expect(s.phase).toBe("text");
    expect(() => advanceLink(s, set, { type: "SUBMIT_TEXT", answer: ` ${set.text.rough_fi.replace(/\./g, "")} ` })).toThrow("Unchanged text");
    const c = advanceLink(s, set, text);
    expect(c.phase).toBe("compare");
    expect(advanceLink(c, set, { type: "FINISH" }).phase).toBe("done");
  });
  it("the check keeps every key back until the last of its three new pairs is written", () => {
    const q = set.delayed_check.pairs;
    expect([LINK_PAIRS, LINK_CHECK_PAIRS]).toEqual([5, 3]);
    const two = play(set, "check", [pair("väärin"), pair(q[1]!.answer_fi)]);
    expect([two.phase, linkAt(two)]).toEqual(["pair", 2]);
    expect(play(set, "check", [pair("väärin"), pair(q[1]!.answer_fi), pair(q[2]!.answer_fi)]).phase).toBe("keys");
    expect(play(set, "check", wholeCheck(set)).phase).toBe("done");
  });
});

describe("the record and the draft", () => {
  const now = new Date("2026-12-07T09:00:00"), later = new Date("2026-12-14T09:00:00");
  it("a finished run comes back after 7 days with new pairs, and the check closes the set (spaced-retrieval)", () => {
    const state = completeLink(blankState(), play(set, "discover", whole(set)), set, now);
    expect(state.cards[set.id]!.due).toBe(plusLocalDays(now, 7));
    expect(discoveryStatus(set, state, "2026-12-13").state).toBe("waiting");
    expect(discoveryStatus(set, state, "2026-12-14").state).toBe("due");
    const done = completeLink(state, play(set, "check", wholeCheck(set)), set, later);
    expect(discoveryStatus(set, done, "2026-12-14").state).toBe("done");
    expect(linkOutcomes(set.id, done.attempts)).toEqual({ run: { right: 5, of: 5, open: 0 }, check: { right: 3, of: 3, open: 0 } });
  });
  it("the record holds first answers and the learner's own text; a preview or an unfinished run is refused", () => {
    const events: LinkEvent[] = [pair("Töihin en tullut, koska olin sairas."), { type: "SKIP_REPAIR" }, next, ...set.pairs.slice(1).flatMap(p => [pair(p.answer_fi), next]), text, { type: "FINISH" }];
    const r = linkMissionResult(play(set, "discover", events), set);
    expect([r.grammarTag, r.firstCorrect, r.transferText]).toEqual(["li run w:4/5 o:1", false, (text as { answer: string }).answer]);
    expect(r.firstAnswer.startsWith("Töihin en tullut")).toBe(true);
    expect(() => linkMissionResult(play(set, "discover", whole(set), true), set)).toThrow(TypeError);
    expect(() => linkMissionResult(play(set, "discover", whole(set).slice(0, -1)), set)).toThrow(TypeError);
  });
  it("an unfinished run is replayed from the learner's own steps; a foreign, changed or stale draft is refused", () => {
    const events = whole(set).slice(0, 3), state = blankState();
    const d = linkDraft(set, "discover", 0, events, "Sähköt", now)!;
    const back = restoreLinkDraft(JSON.parse(JSON.stringify(d)), set, state, "2026-12-07")!;
    expect([back.session.phase, linkAt(back.session), back.draft.value]).toEqual(["pair", 1, "Sähköt"].map((x, i) => i === 0 ? replayLink(set, "discover", events)!.phase : x));
    expect(restoreLinkDraft(d, by("li-vaikka"), state, "2026-12-07")).toBeNull();
    expect(restoreLinkDraft({ ...d, events: [next] }, set, state, "2026-12-07")).toBeNull();
    expect(restoreLinkDraft({ ...d, events: [{ type: "BOOM" }] }, set, state, "2026-12-07")).toBeNull();
    const saved = completeLink(state, play(set, "discover", whole(set)), set, now);
    expect(restoreLinkDraft(d, set, saved, "2026-12-14")).toBeNull();
    expect(linkDraft(set, "discover", 0, [], "x", now)).toBeNull();
  });
});
