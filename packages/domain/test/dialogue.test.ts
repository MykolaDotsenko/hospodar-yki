import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { addDiagnostic, blankState, dialogueEvidence, DIALOGUE_PLAN_FRAME_UK, DIALOGUE_PLAN_MAX_CHARS, dialogueReducer, dialogueView, startDialogue, validateDialogue,
  dialogueGlosses, dialogueOnRoute, dialogueText, glossBaseParts, READING_GLOSS_MAX, withNegotiation, DialogueError, type DialogueEvent, type DialogueItem, type DialogueSession, type NegotiationMoves } from "../src/index.ts";

const items: DialogueItem[] = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/contextual/dialogues-v1.json", import.meta.url), "utf8")).items;
const D = items[0]!;
const moves: NegotiationMoves = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/contextual/negotiation-moves-v1.json", import.meta.url), "utf8"));
const negotiated = withNegotiation(items, moves);
const N = negotiated[1]!;                                            // "Soitto huoltoyhtiöön"
const run = (events: DialogueEvent[], s: DialogueSession = startDialogue(D)) => events.reduce((x, e) => dialogueReducer(x, D, e), s);
/** Walk all turns: reply at learner turns (or skip every other one), then advance. */
const walk = (): DialogueEvent[] => D.turns.flatMap((t, i): DialogueEvent[] => t.speaker === "A"
  ? [i === 2 ? { type: "SKIP_REPLY" } : { type: "REPLY", text: `Oma repliikki ${i}` }, { type: "NEXT_TURN" }] : [{ type: "NEXT_TURN" }]);

describe("dialogue mission: learner as speaker A (IV-REQ-07, COLOR-14, DEC-06)", () => {
  it("all 18 real dialogues are valid; each evidence quote is in exactly one turn", () => {
    expect(items).toHaveLength(18);
    for (const d of items) expect(validateDialogue(d)).toBe(true);
    expect(validateDialogue({ ...D, questions: [{ ...D.questions[0]!, evidence_fi: "ei ole dialogissa" }] })).toBe(false);
  });
  it("reply first: the script's A-line is hidden until the learner replies or skips; cannot advance before", () => {
    const s = startDialogue(D);
    expect(dialogueView(s, D).awaitingReply).toBe(true);
    expect(dialogueView(s, D).lines[0]!.text_fi).toBeNull();
    expect(() => dialogueReducer(s, D, { type: "NEXT_TURN" })).toThrow(DialogueError);
    expect(() => dialogueReducer(s, D, { type: "REPLY", text: "  " })).toThrow(/Write/);
    const r = run([{ type: "REPLY", text: "Hei, olen uusi täällä." }]);
    expect(dialogueView(r, D).lines[0]).toMatchObject({ text_fi: D.turns[0]!.text_fi, reply: "Hei, olen uusi täällä." });
    expect(() => dialogueReducer(r, D, { type: "REPLY", text: "toinen" })).toThrow(DialogueError);   // reply frozen
    expect(dialogueView(r, D).lines).toHaveLength(1);                                                   // later turns not shown yet
  });
  it("questions: answer first; model answer and the highlighted line only after answering; self-judgement, never `correct`", () => {
    const q = run(walk());
    expect(q.phase).toBe("questions");
    const v = dialogueView(q, D);
    expect(v.question!.model_fi).toBeNull();
    expect(v.lines.some(l => l.evidence)).toBe(false);
    const Q = D.questions[0]!;
    const a = dialogueReducer(q, D, { type: "ANSWER", questionId: Q.id, text: "Hän haluaa puhua." });
    const av = dialogueView(a, D);
    expect(av.question!.model_fi).toBe(Q.model_answer_fi);
    expect(av.lines.filter(l => l.evidence).map(l => l.text_fi)).toEqual([D.turns.find(t => t.text_fi.includes(Q.evidence_fi))!.text_fi]);
    expect(() => dialogueReducer(a, D, { type: "ANSWER", questionId: Q.id, text: "muutettu" })).toThrow(DialogueError);
  });
  it("transfer and evidence: comprehension saved ungraded with self-judgement; role-play as ungraded speaking plan", () => {
    const done = run([...walk(), ...D.questions.flatMap((q, i): DialogueEvent[] => [{ type: "ANSWER", questionId: q.id, text: `vastaus ${i}` },
      { type: "JUDGE", questionId: q.id, judgement: i === 0 ? "same" : "partly" }]),
      { type: "SUBMIT_TRANSFER", text: "Hei, olen Oksana. Voisitko puhua vähän hitaammin?" }]);
    expect(dialogueView(done, D).transfer_fi).toBe(D.roleplay_transfer_fi);
    const ev = dialogueEvidence(done, D);
    expect(ev.map(e => [e.skill, e.status])).toEqual([["reading", "ungraded"], ["reading", "ungraded"], ["speaking", "ungraded"]]);
    expect(ev[0]!.response).toBe("[dialogue; self-judged same] vastaus 0");
    let st = blankState();
    for (const e of ev) st = addDiagnostic(st, e);
    expect(st.diagnostics.some(d => "correct" in d)).toBe(false);
    expect(dialogueView(done, D).scriptOnly).toBe(true);
  });
});

describe("negotiation of meaning: clarification request and changed condition (negotiation-repair-dialogues)", () => {
  const go = (events: DialogueEvent[], st: DialogueSession = startDialogue(N)) => events.reduce((x, e) => dialogueReducer(x, N, e), st);
  const toRepair: DialogueEvent[] = [{ type: "REPLY", text: "Hei, ikkuna on rikki." }, { type: "NEXT_TURN" }, { type: "NEXT_TURN" }];
  const afterTurns = (): DialogueEvent[] => [...toRepair, { type: "REPLY", text: "Viime viikolla." }, { type: "REPHRASE", text: "Huomasin sen seitsemän päivää sitten." },
    { type: "JUDGE_REPAIR", judgement: "partly" }, { type: "NEXT_TURN" }, { type: "NEXT_TURN" },
    { type: "REPLY", text: "Ei sovi." }, { type: "NEXT_TURN" }, { type: "NEXT_TURN" }, { type: "SKIP_REPLY" }, { type: "NEXT_TURN" }, { type: "NEXT_TURN" }];
  const questions = (): DialogueEvent[] => N.questions.flatMap((q): DialogueEvent[] => [{ type: "ANSWER", questionId: q.id, text: "vastaus" }, { type: "JUDGE", questionId: q.id, judgement: "same" }]);

  it("every real dialogue gets a paired clarification and condition change at a learner turn; a broken pairing is refused", () => {
    expect(negotiated).toHaveLength(18);
    for (const d of negotiated) {
      expect(validateDialogue(d)).toBe(true);
      expect(d.turns[d.negotiation!.repairTurn]!.speaker).toBe("A");
      expect(moves.clarification_requests_fi).toContain(d.negotiation!.clarification_fi);
      expect(moves.condition_changes_fi).toContain(d.negotiation!.condition_change_fi);
    }
    expect(() => withNegotiation(items, { ...moves, pairing: { [D.id]: { repair_turn: 1, clarification: 0, condition_change: 0 } } })).toThrow();
    expect(() => withNegotiation(items, { ...moves, pairing: { [D.id]: { repair_turn: 2, clarification: 9, condition_change: 0 } } })).toThrow();
  });
  it("partner did not understand: script line stays hidden and the dialogue cannot continue until the learner rephrases and confirms", () => {
    const replied = go([...toRepair, { type: "REPLY", text: "Viime viikolla." }]);
    let v = dialogueView(replied, N);
    expect(v).toMatchObject({ awaitingRephrase: true, awaitingRepairConfirm: false });
    expect(v.lines[2]).toMatchObject({ text_fi: null, reply: "Viime viikolla.", clarification_fi: N.negotiation!.clarification_fi, repair: null });
    expect(() => dialogueReducer(replied, N, { type: "NEXT_TURN" })).toThrow(/Clarify/);
    expect(() => dialogueReducer(replied, N, { type: "REPHRASE", text: " " })).toThrow(/Write/);
    expect(() => dialogueReducer(replied, N, { type: "JUDGE_REPAIR", judgement: "same" })).toThrow(DialogueError);
    const said = dialogueReducer(replied, N, { type: "REPHRASE", text: "Huomasin sen seitsemän päivää sitten." });
    v = dialogueView(said, N);
    expect(v).toMatchObject({ awaitingRephrase: false, awaitingRepairConfirm: true });
    expect(v.lines[2]).toMatchObject({ text_fi: N.turns[2]!.text_fi, repair: "Huomasin sen seitsemän päivää sitten." });
    expect(() => dialogueReducer(said, N, { type: "REPHRASE", text: "uudestaan" })).toThrow(DialogueError);       // second wording frozen too
    expect(() => dialogueReducer(said, N, { type: "NEXT_TURN" })).toThrow(/Clarify/);
    const ok = dialogueReducer(said, N, { type: "JUDGE_REPAIR", judgement: "same" });
    expect(dialogueReducer(ok, N, { type: "NEXT_TURN" }).turn).toBe(3);
  });
  it("no clarification at other turns or after a skipped reply", () => {
    const first = go([{ type: "REPLY", text: "Hei." }]);
    expect(dialogueView(first, N)).toMatchObject({ awaitingRephrase: false });
    expect(() => dialogueReducer(first, N, { type: "REPHRASE", text: "x" })).toThrow(DialogueError);
    const skipped = go([...toRepair, { type: "SKIP_REPLY" }]);
    expect(dialogueView(skipped, N)).toMatchObject({ awaitingRephrase: false });
    expect(dialogueView(skipped, N).lines[2]).toMatchObject({ text_fi: N.turns[2]!.text_fi, clarification_fi: null });
    expect(dialogueReducer(skipped, N, { type: "NEXT_TURN" }).turn).toBe(3);
  });
  it("condition change appears only after the learner's own role-play; all productions saved ungraded", () => {
    const rp = go([...afterTurns(), ...questions()]);
    expect(rp.phase).toBe("roleplay");
    expect(dialogueView(rp, N)).toMatchObject({ transfer_fi: N.roleplay_transfer_fi, change_fi: null, roleplay: null });
    expect(() => dialogueReducer(rp, N, { type: "SUBMIT_TRANSFER", text: "x" })).toThrow(DialogueError);
    const changed = dialogueReducer(rp, N, { type: "SUBMIT_ROLEPLAY", text: "Hei, korjaaja ei tullut eilen." });
    expect(dialogueView(changed, N)).toMatchObject({ phase: "transfer", change_fi: N.negotiation!.condition_change_fi, roleplay: "Hei, korjaaja ei tullut eilen." });
    const done = dialogueReducer(changed, N, { type: "SUBMIT_TRANSFER", text: "Valitettavasti se ei sovi. Kävisikö perjantai?" });
    const ev = dialogueEvidence(done, N);
    expect(ev.map(e => e.taskId)).toEqual([...N.questions.map(q => q.id), `${N.id}-repair`, `${N.id}-roleplay`, `${N.id}-change`]);
    expect(ev.find(e => e.taskId.endsWith("-repair"))!.response).toContain("self-judged partly");
    expect(ev.find(e => e.taskId.endsWith("-roleplay"))!.response).toContain("korjaaja ei tullut");
    let st = blankState(); for (const e of ev) st = addDiagnostic(st, e);
    expect(st.diagnostics.some(d => "correct" in d)).toBe(false);
  });
});

describe("dialogue: optional own plan before the role-play (pre-task-planning)", () => {
  it("frame: goal, key phrases, and a repair move for when the partner does not understand — Ukrainian, no Finnish model", () => {
    expect(DIALOGUE_PLAN_FRAME_UK).toHaveLength(3);
    expect(DIALOGUE_PLAN_FRAME_UK[2]).toMatch(/не зрозуміють/);
    for (const l of DIALOGUE_PLAN_FRAME_UK) expect(l).not.toMatch(/[äö]/i);
    expect(DIALOGUE_PLAN_MAX_CHARS).toBeGreaterThan(100);
  });
  it("the role-play evidence says it followed an own plan; still ungraded, the plan text itself is not evidence", () => {
    let s = startDialogue(D);
    s = { ...s, phase: "done", transfer: "Haluaisin varata ajan." };
    const plain = dialogueEvidence(s, D).find(e => e.taskId === `${D.id}-roleplay`)!;
    const planned = dialogueEvidence(s, D, { planned: true }).find(e => e.taskId === `${D.id}-roleplay`)!;
    expect(plain.response).toMatch(/^\[role-play plan, text\] /);
    expect(planned.response).toMatch(/^\[role-play plan, text; after an own plan \(hidden while replying\)\] Haluaisin/);
    expect(planned.status).toBe("ungraded");
  });
});

describe("situation and turn goals before the learner speaks (task-based, R07 meaning first)", () => {
  it("every real dialogue says who you are, whom you talk to and what you want, and gives a goal for every own turn", () => {
    for (const d of items) {
      expect(d.situation_uk, d.id).toMatch(/Мета:/);
      expect(d.turns.filter(t => t.speaker === "A").every(t => typeof t.intent_uk === "string" && t.intent_uk.length > 10), d.id).toBe(true);
      expect(d.turns.filter(t => t.speaker !== "A").some(t => "intent_uk" in t), d.id).toBe(false);
    }
  });
  it("the goal is shown only for the turn about to be said, before the own reply; never the Finnish line", () => {
    let s = startDialogue(D);
    expect(dialogueView(s, D)).toMatchObject({ situation_uk: D.situation_uk, intent_uk: D.turns[0]!.intent_uk });
    expect(dialogueView(s, D).lines[0]!.text_fi).toBeNull();
    s = dialogueReducer(s, D, { type: "REPLY", text: "Hei! Onko tämä kielikahvila?" });
    expect(dialogueView(s, D).intent_uk).toBeNull();                                // after the own reply: the script line instead
    s = dialogueReducer(s, D, { type: "NEXT_TURN" });
    expect(dialogueView(s, D).intent_uk).toBeNull();                                // partner's turn
    s = dialogueReducer(s, D, { type: "NEXT_TURN" });
    expect(dialogueView(s, D).intent_uk).toBe(D.turns[2]!.intent_uk);
  });
  it("refuses a situation or turn goal that already prints a Finnish word the learner must say", () => {
    const leakTurn = { ...D, turns: D.turns.map((t, i) => i === 0 ? { ...t, intent_uk: "Скажи: Onko tässä kielikahvila?" } : t) };
    expect(validateDialogue(leakTurn)).toBe(false);
    expect(validateDialogue({ ...D, situation_uk: "Ти в місці «kielikahvila». Мета: поговорити." })).toBe(false);
    expect(validateDialogue({ ...D, turns: D.turns.map((t, i) => i === 1 ? { ...t, intent_uk: "Відповідай" } : t) })).toBe(false);   // only own turns
  });
});

describe("the learner decides and the partner reacts to that decision (negotiation-repair-dialogues)", () => {
  const forked = negotiated.filter(d => d.fork);
  const F = forked[0]!, at = F.fork!.turn;
  /** Up to the learner's own words at the decision (or its skip), before saying which way it went. */
  const toDecision = (d: DialogueItem, skip = false) => {
    let s = startDialogue(d);
    const go = (e: DialogueEvent) => { s = dialogueReducer(s, d, e); };
    for (let i = 0; i < d.fork!.turn; i++) { if (d.turns[i]!.speaker === "A") go({ type: "SKIP_REPLY" }); go({ type: "NEXT_TURN" }); }
    go(skip ? { type: "SKIP_REPLY" } : { type: "REPLY", text: "Oma ratkaisuni" });
    return s;
  };
  it("nine B1 dialogues, one per theme, hold a decision; both ways are whole conversations with their own ending and questions", () => {
    expect(forked).toHaveLength(9);
    expect(new Set(forked.map(d => (d as unknown as { theme: string }).theme)).size).toBe(9);
    for (const d of forked) {
      const other = dialogueOnRoute(d, "other");
      expect(other.turns).toHaveLength(d.turns.length);
      expect(other.turns.slice(0, d.fork!.turn)).toEqual(d.turns.slice(0, d.fork!.turn));
      for (let i = d.fork!.turn; i < d.turns.length; i++) expect(other.turns[i]!.text_fi, `${d.id}:${i}`).not.toBe(d.turns[i]!.text_fi);
      expect(other.questions.map(q => q.id)).not.toEqual(d.questions.map(q => q.id));
      expect(d.turns[d.fork!.turn]!.intent_uk).toMatch(/^Виріши: /);
    }
  });
  it("the decision comes from the learner: own words first, then which way; no script line and no partner reaction before that", () => {
    for (const skip of [false, true]) {
      const s = toDecision(F, skip), v = dialogueView(s, F);
      expect(v.decision!.map(o => o.label_uk)).toEqual([F.fork!.main.label_uk, F.fork!.other.label_uk]);
      expect(v.lines).toHaveLength(at + 1);
      expect(v.lines[at]!.text_fi).toBeNull();
      expect(JSON.stringify(v)).not.toContain(F.turns[at]!.text_fi);
      expect(() => dialogueReducer(s, F, { type: "NEXT_TURN" })).toThrow(DialogueError);
    }
    expect(dialogueView(startDialogue(F), F).decision).toBeNull();
    expect(() => dialogueReducer(startDialogue(F), F, { type: "CHOOSE", route: "main" })).toThrow(DialogueError);
    expect(() => dialogueReducer(startDialogue(D), D, { type: "CHOOSE", route: "main" })).toThrow(DialogueError);
    const chosen = dialogueReducer(toDecision(F), F, { type: "CHOOSE", route: "other" });
    expect(() => dialogueReducer(chosen, F, { type: "CHOOSE", route: "main" })).toThrow(DialogueError);        // one decision per run
  });
  it("the partner's next line, the questions, the highlighted evidence and the saved record follow the decision", () => {
    for (const d of forked) for (const route of ["main", "other"] as const) {
      const script = dialogueOnRoute(d, route), foreign = dialogueOnRoute(d, route === "main" ? "other" : "main");
      let s = dialogueReducer(toDecision(d), d, { type: "CHOOSE", route });
      expect(dialogueView(s, d).lines[d.fork!.turn]!.text_fi).toBe(script.turns[d.fork!.turn]!.text_fi);
      const go = (e: DialogueEvent) => { s = dialogueReducer(s, d, e); };
      go({ type: "NEXT_TURN" });
      expect(dialogueView(s, d).lines.at(-1)!.text_fi).toBe(script.turns[d.fork!.turn + 1]!.text_fi);
      while (s.phase === "turns") { if (dialogueView(s, d).awaitingReply) go({ type: "SKIP_REPLY" }); go({ type: "NEXT_TURN" }); }
      const seen = dialogueView(s, d).lines.map(l => l.text_fi);
      expect(seen).toEqual(script.turns.map(t => t.text_fi));
      expect(seen).not.toContain(foreign.turns.at(-1)!.text_fi);
      for (const q of script.questions) {
        go({ type: "ANSWER", questionId: q.id, text: "Vastaus" });
        expect(dialogueView(s, d).lines.filter(l => l.evidence)).toHaveLength(1);
        go({ type: "JUDGE", questionId: q.id, judgement: "same" });
      }
      go({ type: "SUBMIT_ROLEPLAY", text: "Rooli" }); go({ type: "SUBMIT_TRANSFER", text: "Muutos" });
      const ev = dialogueEvidence(s, d);
      expect(ev.map(e => e.taskId)).toEqual([...script.questions.map(q => q.id), `${d.id}-roleplay`, `${d.id}-change`]);
      expect(ev.every(e => e.status === "ungraded")).toBe(true);
    }
  });
  it("a broken decision is refused: no open goal, the same labels, the same first line, the partner silent, or evidence missing on the other way", () => {
    const f = F.fork!;
    const bad = (fork: unknown, turns = F.turns) => validateDialogue({ ...F, turns, fork });
    expect(bad(f)).toBe(true);
    expect(bad(f, F.turns.map((t, i) => (i === at ? { speaker: t.speaker, text_fi: t.text_fi } : t)))).toBe(false);
    expect(bad({ ...f, turn: at - 1 })).toBe(false);
    expect(bad({ ...f, other: { ...f.other, label_uk: f.main.label_uk } })).toBe(false);
    expect(bad({ ...f, other: { ...f.other, turns: [F.turns[at], ...f.other.turns.slice(1)] } })).toBe(false);
    expect(bad({ ...f, other: { ...f.other, turns: f.other.turns.slice(0, 1) } })).toBe(false);
    expect(bad({ ...f, other: { ...f.other, questions: F.questions } })).toBe(false);
    expect(validateDialogue({ ...F, negotiation: { ...F.negotiation!, repairTurn: at } })).toBe(false);
  });
});

describe("explained words in a dialogue (method glosses)", () => {
  const g = (term_fi: string, gloss_uk = "слово") => ({ term_fi, gloss_uk });
  const F = items.find(d => d.fork)!;                                    // two ways after the decision
  const only = (route: "main" | "other") => dialogueOnRoute(F, route).turns[F.fork!.turn + 1]!.text_fi.match(/\p{L}{5,}/gu)!.find(w => !dialogueText(F, route === "main" ? "other" : "main").includes(w))!;

  it("every dialogue has its explained words: whole words of its own lines, 4 to 8 on each way, each with a dictionary form the word card can read when it names one", () => {
    for (const d of items) for (const route of d.fork ? ["main", "other"] as const : ["main"] as const) {
      const set = dialogueGlosses(d, route);
      expect(set.length, `${d.id} ${route}`).toBeGreaterThanOrEqual(4);
      expect(set.length, `${d.id} ${route}`).toBeLessThanOrEqual(READING_GLOSS_MAX);
      for (const w of set) if (w.base_uk) expect(glossBaseParts(w.base_uk), `${d.id}: ${w.term_fi}`).toHaveLength(1);
    }
  });
  it("after a decision only the words of the way taken are there; a word said on neither way, said twice in the list, or a ninth word refuses the dialogue", () => {
    const d = { ...F, glosses: [g(only("main")), g(only("other"))] };
    expect(validateDialogue(d)).toBe(true);
    expect(dialogueGlosses(d, "main").map(x => x.term_fi)).toEqual([only("main")]);
    expect(dialogueGlosses(d, null).map(x => x.term_fi)).toEqual([only("main")]);
    expect(dialogueGlosses(d, "other").map(x => x.term_fi)).toEqual([only("other")]);
    expect(validateDialogue({ ...F, glosses: [g("eisanaa")] })).toBe(false);
    expect(validateDialogue({ ...F, glosses: [g(only("main")), g(only("main"), "інше")] })).toBe(false);
    expect(validateDialogue({ ...F, glosses: [g(only("main"), "sana")] })).toBe(false);                     // the meaning is not Ukrainian
    const nine = [...new Set(dialogueText(F).match(/\p{L}{4,}/gu)!)].slice(0, 9).map(w => g(w));
    expect(validateDialogue({ ...F, glosses: nine })).toBe(false);
    expect(validateDialogue({ ...F, glosses: undefined })).toBe(true);
  });
});
