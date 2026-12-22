import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { addDiagnostic, blankState, completePractice, dueCards, interleaveByGroup, nextPracticeCard, practiceDue, chunkCard, opinionCard, paraphraseCard, practiceEvidence, practiceReducer, practicePreview, practiceView,
  reactionCard, rektioCard, rektioPatternName, startPractice, validatePracticeCard, PracticeError, type PracticeCard, type ReactionItem, type SpeechAct } from "../src/index.ts";

const root = new URL("../../../", import.meta.url);
const read = (p: string) => JSON.parse(readFileSync(new URL(p, root), "utf8"));
const paraphrase = read("learning/exercises/b1/high-yield/paraphrase-drills.json").items.map(paraphraseCard) as PracticeCard[];
const reactions = read("learning/exercises/b1/high-yield/speaking-reaction-bank.json").items.map((i: ReactionItem) => reactionCard(i)) as PracticeCard[];
const opinions = read("learning/exercises/b1/high-yield/opinion-argumentation-v1.json").items.map(opinionCard) as PracticeCard[];
const chunks = read("knowledge/dictionaries/b1/contextual-chunks-v1.json").items.map(chunkCard) as PracticeCard[];
const rektio = read("knowledge/dictionaries/b1/rektio-v1.json").items.map(rektioCard) as PracticeCard[];
const all = [...paraphrase, ...reactions, ...opinions, ...chunks, ...rektio];

describe("practice without a hint: existing content now playable (research #26 GL-02)", () => {
  it("every real item of the five banks becomes a valid, unpublished card with a unique id", () => {
    expect([paraphrase.length, reactions.length, opinions.length, chunks.length, rektio.length]).toEqual([24, 54, 18, 132, 40]);
    for (const c of all) expect(validatePracticeCard(c), c.id).toBe(true);
    expect(new Set(all.map(c => c.id)).size).toBe(all.length);
    expect(all.some(c => c.reviewStatus === "published")).toBe(false);
    expect(validatePracticeCard({ ...chunks[0]!, reviewStatus: "published" })).toBe(false);
  });
  it("rektio: the revealed pattern is its Finnish name, never the file key; a pattern that depends on the sentence says so in Ukrainian", () => {
    const patterns = rektio.map(c => c.reveal.find(l => l.label_uk === "Відмінок / модель")!.text);
    expect(patterns.filter(t => /_/.test(t))).toEqual([]);                                // no «partitiivi_context», «MA_infinitiivi_illatiivi»
    expect(new Set(patterns)).toEqual(new Set(["partitiivi", "elatiivi", "illatiivi", "allatiivi", "ablatiivi", "MA-infinitiivi (illatiivi)"]));
    const context = rektio.filter(c => c.group === "partitiivi_context");
    expect(context).toHaveLength(2);
    for (const c of context) expect(c.reveal).toContainEqual({ label_uk: "Зверни увагу", text: "Відмінок тут залежить від змісту речення.", lang: "uk" });
    expect(rektio.filter(c => c.group !== "partitiivi_context").every(c => !c.reveal.some(l => l.label_uk === "Зверни увагу"))).toBe(true);
  });
  it("refuses a card whose first screen already prints the expected Finnish answer", () => {
    const c = chunks[0]!;
    expect(validatePracticeCard({ ...c, prompt: [...c.prompt, { label_uk: "x", text: c.reveal[0]!.text, lang: "fi" }] })).toBe(false);
  });
  it("paraphrase: frozen choice → key only in reveal → recall without options → transfer; only the choice is scored", () => {
    const c = paraphrase[0]!, wrong = String(1 - c.choice!.correct_index);
    let s = startPractice(c);
    expect(practiceView(s, c)).toMatchObject({ key_fi: null, reveal: null, correct: null });
    expect(practiceView(s, c).options_fi).toEqual(c.choice!.options_fi);
    expect(() => practiceReducer(s, c, { type: "ANSWER", value: "7" })).toThrow(PracticeError);
    s = practiceReducer(s, c, { type: "ANSWER", value: wrong });
    expect(() => practiceReducer(s, c, { type: "ANSWER", value: String(c.choice!.correct_index) })).toThrow(PracticeError);
    expect(practiceView(s, c)).toMatchObject({ correct: false, key_fi: c.choice!.options_fi[c.choice!.correct_index], options_fi: null });
    s = practiceReducer(s, c, { type: "CONTINUE" });
    expect(practiceView(s, c)).toMatchObject({ phase: "recall", reveal: null, key_fi: null, options_fi: null, recall_uk: c.recall_uk });
    s = practiceReducer(practiceReducer(s, c, { type: "SUBMIT_RECALL", text: "Kauppa on auki eri aikaan." }), c, { type: "SUBMIT_TRANSFER", text: "Oma lause." });
    const ev = practiceEvidence(s, c);
    expect(ev.map(e => [e.taskId, e.status, "correct" in e ? e.correct : null])).toEqual([
      [c.id, "scored", false], [`${c.id}-recall`, "ungraded", null], [`${c.id}-transfer`, "ungraded", null]]);
    let st = blankState(); for (const e of ev) st = addDiagnostic(st, e);
    expect(st.diagnostics).toHaveLength(3);
  });
  it("free text kinds: model hidden until own answer, self-comparison required, transfer without model, never scored", () => {
    for (const c of [reactions[0]!, opinions[0]!, chunks[0]!, rektio[0]!]) {
      let s = startPractice(c);
      expect(practiceView(s, c)).toMatchObject({ reveal: null, options_fi: null });
      expect(() => practiceReducer(s, c, { type: "ANSWER", value: "  " })).toThrow(PracticeError);
      s = practiceReducer(s, c, { type: "ANSWER", value: "Minun vastaukseni" });
      expect(practiceView(s, c).reveal).toEqual(c.reveal);
      expect(() => practiceReducer(s, c, { type: "CONTINUE" })).toThrow(PracticeError);
      s = practiceReducer(practiceReducer(s, c, { type: "JUDGE", judgement: "partly" }), c, { type: "CONTINUE" });
      expect(practiceView(s, c)).toMatchObject({ phase: "transfer", reveal: null, prompt: [], transfer: c.transfer });
      s = practiceReducer(s, c, { type: "SUBMIT_TRANSFER", text: "Uusi tilanne." });
      const ev = practiceEvidence(s, c);
      expect(ev.every(e => e.status === "ungraded" && !("correct" in e))).toBe(true);
      expect(ev[0]!.response).toContain("self-compared partly");
      let st = blankState(); for (const e of ev) st = addDiagnostic(st, e);
      expect(st.diagnostics.some(d => "correct" in d)).toBe(false);
    }
  });
  it("evidence is unavailable before the card is finished", () => {
    expect(() => practiceEvidence(startPractice(chunks[1]!), chunks[1]!)).toThrow(PracticeError);
  });
  it("spaced retrieval: only a phrase the learner did NOT recall is scheduled; review 'same' climbs 1→3 days, a miss returns to day 1", () => {
    const run = (c: PracticeCard, j: "same" | "partly" | "different") => {
      let s = practiceReducer(startPractice(c), c, { type: "ANSWER", value: "vastaus" });
      s = practiceReducer(practiceReducer(s, c, { type: "JUDGE", judgement: j }), c, { type: "CONTINUE" });
      return practiceReducer(s, c, { type: "SUBMIT_TRANSFER", text: "Uusi lause." });
    };
    const c = chunks[0]!, day = (n: number) => new Date(2026, 10, 11 + n, 12);
    let st = completePractice(blankState(), run(c, "same"), c, day(0));
    expect(st.cards).toEqual({});                                             // right at first sight: never floods the SRS
    expect(st.diagnostics).toHaveLength(2);
    st = completePractice(st, run(rektio[0]!, "different"), rektio[0]!, day(0));
    st = completePractice(st, run(c, "partly"), c, day(0));
    expect(Object.keys(st.cards).sort()).toEqual([c.id, rektio[0]!.id].sort());
    expect(st.cards[c.id]).toMatchObject({ stage: 0, due: "2026-11-12", failures: 1, lastCorrect: false });
    expect(practiceDue(st, all, "2026-11-11")).toEqual([]);
    expect(practiceDue(st, all, "2026-11-20").map(x => x.id).sort()).toEqual([c.id, rektio[0]!.id].sort());   // late return is just due
    st = completePractice(st, run(c, "same"), c, day(1));
    expect(st.cards[c.id]).toMatchObject({ stage: 1, due: "2026-11-13" });
    st = completePractice(st, run(c, "same"), c, day(2));
    expect(st.cards[c.id]).toMatchObject({ stage: 2, due: "2026-11-16" });
    st = completePractice(st, run(c, "different"), c, day(5));
    expect(st.cards[c.id]).toMatchObject({ stage: 0, due: "2026-11-17", failures: 2 });
    expect(st.diagnostics.some(d => "correct" in d)).toBe(false);              // self-report schedules, never scores
  });
  it("paraphrase, reaction and opinion cards are never put on the SRS schedule", () => {
    const c = reactions[0]!;
    let s = practiceReducer(startPractice(c), c, { type: "ANSWER", value: "Kiitos." });
    s = practiceReducer(practiceReducer(practiceReducer(s, c, { type: "JUDGE", judgement: "different" }), c, { type: "CONTINUE" }), c, { type: "SUBMIT_TRANSFER", text: "x" });
    const st = completePractice(blankState(), s, c);
    expect(dueCards(st, "2099-01-01")).toEqual([]);
  });
});

describe("pre-task planning on opinion cards (methods pre-task-planning, learner-concept-map)", () => {
  const card = opinions[0]!;
  it("is optional, offered once before the first answer, and only for opinion monologues", () => {
    const s = startPractice(card);
    expect(practiceView(s, card).canPlan).toBe(true);
    expect(practiceView(startPractice(reactions[0]!), reactions[0]!).canPlan).toBe(false);          // quick reactions stay spontaneous
    expect(() => practiceReducer(startPractice(reactions[0]!), reactions[0]!, { type: "START_PLAN" })).toThrow(/not allowed/);
    const planned = practiceReducer(practiceReducer(s, card, { type: "START_PLAN" }), card, { type: "SUBMIT_PLAN", text: "" });
    expect(practiceView(planned, card).canPlan).toBe(false);                                             // "without a plan" ends the offer
    expect(() => practiceReducer(planned, card, { type: "START_PLAN" })).toThrow(/not allowed/);
  });
  it("the plan is hidden while answering, never shows the model, and returns only next to the model for self-comparison", () => {
    let s = practiceReducer(startPractice(card), card, { type: "START_PLAN" });
    const planning = practiceView(s, card);
    expect(planning.planFrame_uk).toHaveLength(3);
    expect(planning.reveal).toBeNull();                                                                  // no scaffold while planning
    s = practiceReducer(s, card, { type: "SUBMIT_PLAN", text: "Etätyö hyvä: aikaa, ei matkoja; esimerkki: kotona" });
    const answering = practiceView(s, card);
    expect(answering).toMatchObject({ phase: "attempt", planHidden: true, plan: null });
    s = practiceReducer(s, card, { type: "ANSWER", value: "Minusta etätyö on hyvä, koska säästän aikaa." });
    expect(practiceView(s, card).plan).toContain("Etätyö hyvä");
    expect(practiceView(s, card).reveal).not.toBeNull();
  });
  it("planning never changes the evidence status: the answer stays ungraded, the plan text is not stored", () => {
    let s = practiceReducer(startPractice(card), card, { type: "START_PLAN" });
    s = practiceReducer(s, card, { type: "SUBMIT_PLAN", text: "salainen suunnitelma" });
    s = practiceReducer(s, card, { type: "ANSWER", value: "Minusta se on hyvä." });
    s = practiceReducer(s, card, { type: "JUDGE", judgement: "partly" });
    s = practiceReducer(s, card, { type: "CONTINUE" });
    s = practiceReducer(s, card, { type: "SUBMIT_TRANSFER", text: "Kirjoitan esimiehelle." });
    const [first] = practiceEvidence(s, card);
    expect(first).toMatchObject({ status: "ungraded" });
    expect(first!.response).toContain("after an own plan");
    expect(JSON.stringify(practiceEvidence(s, card))).not.toContain("salainen suunnitelma");
  });

  it("interleaving (interleaving-grammar): due rektio cards and the next new rektio card switch case instead of repeating one case in a block; chunks keep their order", () => {
    const g = (id: string, group: string) => ({ id, group });
    expect(interleaveByGroup([g("a", "ela"), g("b", "ela"), g("c", "ill"), g("d", "ela"), g("e", "par")]).map(x => x.id)).toEqual(["a", "c", "b", "e", "d"]);
    expect(interleaveByGroup([g("a", "ela"), g("b", "ela")]).map(x => x.id)).toEqual(["a", "b"]);   // no other case left: order kept
    expect(interleaveByGroup([g("a", "ela"), g("b", "ill"), g("c", "ela")], "ela").map(x => x.id)).toEqual(["b", "a", "c"]);   // after an elatiivi task
    expect(interleaveByGroup([g("a", "ela"), g("b", "ela")], "ela").map(x => x.id)).toEqual(["a", "b"]);   // nothing else left: order kept
    expect(interleaveByGroup([g("a", "ela"), g("b", "ill")], "par").map(x => x.id)).toEqual(["a", "b"]);   // a different form before: R06 order kept
    // one case under two file keys is still one case for the learner: partitiivi is not followed by partitiivi_context
    expect(interleaveByGroup([g("a", "partitiivi"), g("b", "partitiivi_context"), g("c", "elatiivi")], undefined, rektioPatternName).map(x => x.id)).toEqual(["a", "c", "b"]);
    const card1 = rektio.find(c => c.group === "partitiivi")!;
    expect(rektioPatternName(nextPracticeCard(rektio, card1, () => false)!.group)).not.toBe("partitiivi");
    const byCase = new Map<string, PracticeCard[]>();
    for (const r of rektio) byCase.set(r.group, [...(byCase.get(r.group) ?? []), r]);
    const ela = byCase.get("elatiivi")!, ill = byCase.get("illatiivi")!;
    let st = blankState();
    for (const c of [ela[0]!, ela[1]!, ill[0]!]) {                         // three problem phrases, two of one case first
      let s = startPractice(c);
      s = practiceReducer(s, c, { type: "ANSWER", value: "väärin" });
      s = practiceReducer(s, c, { type: "JUDGE", judgement: "different" });
      s = practiceReducer(s, c, { type: "CONTINUE" });
      s = practiceReducer(s, c, { type: "SUBMIT_TRANSFER", text: "Uusi lause." });
      st = completePractice(st, s, c, new Date("2026-11-10T09:00:00+02:00"));
    }
    const due = practiceDue(st, all, "2026-11-11").map(c => c.group);
    expect(due).toHaveLength(3);
    expect(due[0]).not.toBe(due[1]);                                        // never two elatiivi in a row while another case waits
    const next = nextPracticeCard(rektio, ela[0]!, () => false)!;
    expect(next.group).not.toBe("elatiivi");
    expect(nextPracticeCard(chunks, chunks[0]!, () => false)!.id).toBe(chunks[1]!.id);   // chunks: simply the next one
    expect(nextPracticeCard(rektio, ela[0]!, id => id !== ela[1]!.id)!.id).toBe(ela[1]!.id);   // only same-case cards left: still offered
  });
});

describe("argument map before a monologue (learner-concept-map)", () => {
  it("a map is kept as plan lines and read back in map order; empty nodes drop out; anything else is plain text", async () => {
    const { argumentMapPlan, readArgumentMap, ARGUMENT_MAP_SLOTS, ARGUMENT_NODE_MAX_CHARS } = await import("../src/index.ts");
    expect(ARGUMENT_MAP_SLOTS.map(x => x.key)).toEqual(["claim", "reason1", "reason2", "example", "conclusion"]);
    const plan = argumentMapPlan({ conclusion: " siksi asun lähellä ", claim: "sijainti on tärkein", reason1: "hinta", example: "  " });
    expect(plan).toBe("Моя думка: sijainti on tärkein\nПричина 1: hinta\nВисновок: siksi asun lähellä");
    expect(readArgumentMap(plan)!.map(n => n.key)).toEqual(["claim", "reason1", "conclusion"]);
    expect(argumentMapPlan({})).toBe("");                                                    // = without a plan
    expect(argumentMapPlan({ claim: "x".repeat(500) }).length).toBe("Моя думка: ".length + ARGUMENT_NODE_MAX_CHARS);
    expect(readArgumentMap("pääajatus: hyvä · syy 1")).toBeNull();                          // an old free-text plan
    expect(readArgumentMap("Моя думка: a\nМоя думка: b")).toBeNull();
    expect(readArgumentMap("")).toBeNull();
  });
});

describe("card list shows what a card is about, never its answer (UIO-08 actionable navigation)", () => {
  it("every real card has a preview taken from what the learner reads before answering", () => {
    for (const c of all) {
      const p = practicePreview(c)!;
      expect(p, c.id).not.toBeNull();
      expect(p.text.length, c.id).toBeLessThanOrEqual(61);
      const answers = [...c.reveal.map(l => l.text), ...(c.choice ? [c.choice.options_fi[c.choice.correct_index]!] : [])]
        .map(t => t.trim()).filter(t => t.length >= 4 && !c.prompt.some(l => l.text.includes(t)));
      for (const a of answers) expect(p.text.includes(a), `${c.id} preview shows the answer «${a}»`).toBe(false);
    }
  });
  it("prefers the learner's own language, else the first Finnish line, cut at a word", () => {
    expect(practicePreview(chunks[0]!)!.lang).toBe("uk");
    const op = practicePreview(opinions[0]!)!;
    expect(op.lang).toBe("uk");
    expect(op.text).toBe(opinions[0]!.prompt.find(l => l.lang === "uk")!.text);
    const long: PracticeCard = { ...paraphrase[0]!, prompt: [{ label_uk: "Ситуація", lang: "fi", text: "Soitat hammashoitolaan ja vastaanottaja kertoo, että vapaa aika olisi vasta tiistaina kello kahdeksan aamulla." }] };
    const cut = practicePreview(long)!;
    expect(cut.lang).toBe("fi");
    expect(cut.text.endsWith("…")).toBe(true);
    expect(cut.text.length).toBeLessThanOrEqual(61);
    expect(long.prompt[0]!.text.startsWith(cut.text.slice(0, -1))).toBe(true);
    expect(cut.text.slice(0, -1).endsWith(" ")).toBe(false);
    expect(practicePreview({ ...paraphrase[0]!, prompt: [] })).toBeNull();
  });
});
