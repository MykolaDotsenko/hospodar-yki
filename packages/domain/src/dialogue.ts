/**
 * LEARN dialogue mission: the learner takes speaker A's turns opposite an in-task interlocutor (DEC-06: NPC as
 * conversation partner, no mascot). IV-REQ-07 (agency), COLOR-14 (correspondence cue only after the attempt), UIO-03.
 *
 *   turns      B lines appear in order; at each A turn the learner writes THEIR reply first, then sees the script's
 *              line as "one possible reply" (never a key — no comparison or score)
 *   questions  open comprehension answer first → model answer + the dialogue line where it is said, highlighted,
 *              + learner's own judgement (same / partly / different) — self-report, never `correct`
 *   transfer   role-play situation, own text/plan                                   → ungraded
 *
 * Negotiation of meaning (method negotiation-repair-dialogues, research #26 GL-02; optional `negotiation`):
 *   repair     at one learner turn the partner did NOT understand → asks for clarification → the learner must say it
 *              again in other words (no model yet) → only then the script line → learner confirms whether the second
 *              version carried the meaning (self-report). A skipped reply gets no repair.
 *   roleplay   own role-play of the new situation → then the CONDITION CHANGES (`transfer`) and the learner adapts.
 *   Items without `negotiation` behave exactly as before.
 *
 * The learner decides (optional `fork`, same method): at one own turn the task leaves the answer open («погодься або
 *   відмовся»). The learner says it in their own words, then marks which way they decided (CHOOSE) — the app does not
 *   read the text — and only then the script line appears and the partner reacts to THAT decision. `turns` with its
 *   questions is the main route; `fork.other` replaces everything from the decision on. Nothing is right or wrong.
 *
 * Scripts only (no recording): this is reading/interaction practice, NOT listening assessment.
 *
 * Situation and turn goals (task-based, R07 meaning first; optional, Ukrainian editorial texts): before the
 * learner speaks they see who they are, who the partner is and what they want (`situation_uk`), and at each own turn
 * WHAT to do in it (`intent_uk`: «запитай, чи…»), never the Finnish words — a guard refuses an item whose situation or
 * turn goal already prints a Finnish word of the learner's scripted line.
 */
import { glossMarks, validWordGlosses, type ReadingGloss } from "./reading.ts";
export interface DialogueTurn { speaker: string; text_fi: string; intent_uk?: string }
export interface DialogueQuestion { id: string; type: string; prompt_fi: string; model_answer_fi: string; evidence_fi: string }
export interface DialogueNegotiation { repairTurn: number; clarification_fi: string; condition_change_fi: string }
export type DialogueRoute = "main" | "other";
/** A decision of the learner: `turns` of the item follow `main`; `other.turns` replace them from index `turn` on. */
export interface DialogueFork {
  turn: number; main: { label_uk: string };
  other: { label_uk: string; turns: DialogueTurn[]; questions: DialogueQuestion[] };
}
export interface DialogueItem {
  id: string; title_fi: string; situation_uk?: string; turns: DialogueTurn[]; questions: DialogueQuestion[]; roleplay_transfer_fi: string;
  audio_status: string; quality_status: string; negotiation?: DialogueNegotiation;
  fork?: DialogueFork;
  /** Explained words of the lines (method glosses): a meaning on request, at most READING_GLOSS_MAX on each way through the talk. */
  glosses?: ReadingGloss[];
}
export type DialoguePhase = "turns" | "questions" | "roleplay" | "transfer" | "done";
export type SelfJudgement = "same" | "partly" | "different";
export interface DialogueSession {
  itemId: string; phase: DialoguePhase; turn: number; replies: Record<number, string>;
  qIndex: number; answers: Record<string, string>; judged: Record<string, SelfJudgement>; transfer: string;
  /** Negotiation: the learner's second wording after the clarification request, its self-check, and the role-play text. */
  repair: string; repairJudged: SelfJudgement | null; roleplay: string;
  /** Only in a dialogue with a decision: which way the learner said they decided (null until then). */
  route?: DialogueRoute | null;
}
export type DialogueEvent =
  | { type: "REPLY"; text: string } | { type: "SKIP_REPLY" } | { type: "NEXT_TURN" }
  | { type: "ANSWER"; questionId: string; text: string } | { type: "JUDGE"; questionId: string; judgement: SelfJudgement }
  | { type: "REPHRASE"; text: string } | { type: "JUDGE_REPAIR"; judgement: SelfJudgement } | { type: "SUBMIT_ROLEPLAY"; text: string }
  | { type: "SUBMIT_TRANSFER"; text: string } | { type: "CHOOSE"; route: DialogueRoute };

export const LEARNER_SPEAKER = "A";
export const DIALOGUE_MAX_CHARS = 800;
export class DialogueError extends Error {
  constructor(public readonly code: "NOT_ALLOWED" | "EMPTY" | "NOT_JUDGED", m: string) { super(m); this.name = "DialogueError"; }
}

const finnishWords = (t: string) => t.normalize("NFC").toLocaleLowerCase("fi-FI").match(/[\p{L}]{5,}/gu) ?? [];
/** True when a situation or a turn goal already shows a Finnish word (5+ letters) of a line the learner must say. */
function leaksLearnerLine(d: DialogueItem): boolean {
  const lower = (t: string | undefined) => (t ?? "").normalize("NFC").toLocaleLowerCase("fi-FI");
  const situation = lower(d.situation_uk);
  return d.turns.some(t => t.speaker === LEARNER_SPEAKER &&
    finnishWords(t.text_fi).some(w => situation.includes(w) || lower(t.intent_uk).includes(w)));
}

/**
 * The conversation as it runs on a route: the item itself, or — after the other decision — its common beginning with the
 * other continuation and questions. Everything after the decision (turns, questions, evidence) is read from here.
 */
export function dialogueOnRoute(d: DialogueItem, route: DialogueRoute | null | undefined): DialogueItem {
  if (!d.fork || route !== "other") return d;
  return { ...d, turns: [...d.turns.slice(0, d.fork.turn), ...d.fork.other.turns], questions: d.fork.other.questions };
}

/** The decision is the learner's own turn after the repair turn, is stated as an open goal, and both ways go on after it. */
function validFork(d: DialogueItem): boolean {
  const f = d.fork;
  if (f === undefined) return true;
  const label = (t: unknown) => typeof t === "string" && t.trim() !== "" && t.length <= 60;
  if (!f || !Number.isInteger(f.turn) || f.turn < 1 || d.turns[f.turn]?.speaker !== LEARNER_SPEAKER || !d.turns[f.turn]?.intent_uk ||
      d.turns[f.turn + 1]?.speaker === LEARNER_SPEAKER || d.turns.length < f.turn + 2 || !label(f.main?.label_uk) || !label(f.other?.label_uk) ||
      f.main.label_uk === f.other.label_uk || !Array.isArray(f.other.turns) || !Array.isArray(f.other.questions) || f.other.turns.length < 2 ||
      f.other.turns[0]?.speaker !== LEARNER_SPEAKER || f.other.turns[1]?.speaker === LEARNER_SPEAKER ||
      f.other.turns[0].text_fi === d.turns[f.turn]!.text_fi || f.other.turns[0].intent_uk !== undefined) return false;
  if (d.negotiation && d.negotiation.repairTurn >= f.turn) return false;
  const { fork: _fork, glosses: _glosses, ...other } = dialogueOnRoute(d, "other");      // the words are checked on both ways at once
  return validateDialogue(other);
}

export function validateDialogue(x: unknown): x is DialogueItem {
  const d = x as DialogueItem;
  if (!d || typeof d.id !== "string" || !/^[a-z\d_-]{1,80}$/i.test(d.id) || !Array.isArray(d.turns) || d.turns.length < 2 ||
      !d.turns.some(t => t.speaker === LEARNER_SPEAKER) || !d.turns.every(t => t && typeof t.text_fi === "string" && t.text_fi) ||
      !Array.isArray(d.questions) || typeof d.roleplay_transfer_fi !== "string" || !d.roleplay_transfer_fi) return false;
  if (d.situation_uk !== undefined && (typeof d.situation_uk !== "string" || !d.situation_uk.trim() || d.situation_uk.length > 400)) return false;
  if (!d.turns.every(t => t.intent_uk === undefined ||
      (t.speaker === LEARNER_SPEAKER && typeof t.intent_uk === "string" && t.intent_uk.trim() !== "" && t.intent_uk.length <= 300))) return false;
  if (leaksLearnerLine(d)) return false;
  const n = d.negotiation;
  if (n !== undefined && (!n || !Number.isInteger(n.repairTurn) || d.turns[n.repairTurn]?.speaker !== LEARNER_SPEAKER ||
      typeof n.clarification_fi !== "string" || !n.clarification_fi.trim() ||
      typeof n.condition_change_fi !== "string" || !n.condition_change_fi.trim())) return false;
  if (!validFork(d) || !validDialogueGlosses(d)) return false;
  // The highlighted evidence must exist in exactly one turn, otherwise the cue would point at the wrong line.
  return d.questions.every(q => q && /^[a-z\d_-]{1,100}$/i.test(q.id) && typeof q.model_answer_fi === "string" &&
    d.turns.filter(t => t.text_fi.includes(q.evidence_fi)).length === 1);
}

/** The lines of the talk on one way through it, one a row: the text the explained words are marked in. */
export const dialogueText = (d: DialogueItem, route?: DialogueRoute | null): string => dialogueOnRoute(d, route).turns.map(t => t.text_fi).join("\n");
/** The explained words that stand in this way through the talk (after a decision only one continuation is said). */
export const dialogueGlosses = (d: DialogueItem, route?: DialogueRoute | null): ReadingGloss[] => {
  const text = dialogueText(d, route);
  return (d.glosses ?? []).filter(g => glossMarks(text, [g]) !== null);
};
/** Every explained word is said on some way through the talk, and on each way the set fits its text like that of a reading text. */
function validDialogueGlosses(d: DialogueItem): boolean {
  if (d.glosses === undefined) return true;
  if (!Array.isArray(d.glosses) || !d.glosses.every(g => g && typeof g.term_fi === "string" && g.term_fi.trim())) return false;
  const routes = d.fork ? ["main", "other"] as const : ["main"] as const;
  return new Set(d.glosses.map(g => g.term_fi)).size === d.glosses.length &&
    d.glosses.every(g => routes.some(r => dialogueGlosses(d, r).includes(g))) && routes.every(r => validWordGlosses(dialogueGlosses(d, r), dialogueText(d, r)));
}

export function startDialogue(d: DialogueItem): DialogueSession {
  if (!validateDialogue(d)) throw new TypeError("Invalid dialogue");
  return { itemId: d.id, phase: "turns", turn: 0, replies: {}, qIndex: 0, answers: {}, judged: {}, transfer: "", repair: "", repairJudged: null, roleplay: "",
    ...(d.fork ? { route: null } : {}) };
}

const clean = (t: string) => {
  const v = t.trim();
  if (!v) throw new DialogueError("EMPTY", "Write something first");
  return v.slice(0, DIALOGUE_MAX_CHARS);
};

/** The learner has answered (or skipped) the open goal and has not yet said which way they decided. */
const awaitingChoice = (s: DialogueSession, d: DialogueItem): boolean =>
  Boolean(d.fork && s.phase === "turns" && s.turn === d.fork.turn && s.turn in s.replies && !s.route);

export function dialogueReducer(s: DialogueSession, item: DialogueItem, e: DialogueEvent): DialogueSession {
  if (item.id !== s.itemId) throw new TypeError("Dialogue mismatch");
  const d = dialogueOnRoute(item, s.route);
  const no = (): never => { throw new DialogueError("NOT_ALLOWED", `${e.type} not allowed`); };
  const cur = d.turns[s.turn];
  const learnerTurn = s.phase === "turns" && cur?.speaker === LEARNER_SPEAKER;
  const production: DialoguePhase = d.negotiation ? "roleplay" : "transfer";
  const advance = (st: DialogueSession): DialogueSession => {
    const turn = st.turn + 1;
    return turn < d.turns.length ? { ...st, turn } : { ...st, turn, phase: d.questions.length ? "questions" : production };
  };
  const repairStep = repairState(s, d);
  switch (e.type) {
    case "REPLY": return learnerTurn && !(s.turn in s.replies) ? { ...s, replies: { ...s.replies, [s.turn]: clean(e.text) } } : no();
    case "SKIP_REPLY": return learnerTurn && !(s.turn in s.replies) ? { ...s, replies: { ...s.replies, [s.turn]: "" } } : no();
    case "NEXT_TURN":
      if (s.phase !== "turns") return no();
      if (learnerTurn && !(s.turn in s.replies)) throw new DialogueError("NOT_ALLOWED", "Your reply first");   // reply-first
      if (repairStep) throw new DialogueError("NOT_ALLOWED", "Clarify first");                                 // partner did not understand
      if (awaitingChoice(s, d)) throw new DialogueError("NOT_ALLOWED", "Say which way you decided");           // the partner reacts to a decision
      return advance(s);
    case "CHOOSE": return awaitingChoice(s, d) && (e.route === "main" || e.route === "other") ? { ...s, route: e.route } : no();
    case "REPHRASE": return repairStep === "rephrase" ? { ...s, repair: clean(e.text) } : no();
    case "JUDGE_REPAIR":
      return repairStep === "confirm" && ["same", "partly", "different"].includes(e.judgement) ? { ...s, repairJudged: e.judgement } : no();
    case "ANSWER": {
      const q = d.questions[s.qIndex];
      if (s.phase !== "questions" || !q || q.id !== e.questionId || q.id in s.answers) return no();
      return { ...s, answers: { ...s.answers, [q.id]: clean(e.text) } };          // first answer frozen
    }
    case "JUDGE": {
      const q = d.questions[s.qIndex];
      if (s.phase !== "questions" || !q || q.id !== e.questionId || !(q.id in s.answers)) return no();
      if (!["same", "partly", "different"].includes(e.judgement)) return no();
      const qIndex = s.qIndex + 1;
      return { ...s, judged: { ...s.judged, [q.id]: e.judgement }, qIndex, phase: qIndex >= d.questions.length ? production : "questions" };
    }
    case "SUBMIT_ROLEPLAY": return s.phase === "roleplay" ? { ...s, roleplay: clean(e.text), phase: "transfer" } : no();
    case "SUBMIT_TRANSFER": return s.phase === "transfer" ? { ...s, transfer: clean(e.text), phase: "done" } : no();
  }
}

/** Which negotiation step is pending at the repair turn: the second wording, then its self-confirmation. */
function repairState(s: DialogueSession, d: DialogueItem): "rephrase" | "confirm" | null {
  const n = d.negotiation;
  if (!n || s.phase !== "turns" || s.turn !== n.repairTurn || !s.replies[s.turn]) return null;     // skipped reply → no repair
  return s.repair === "" ? "rephrase" : s.repairJudged === null ? "confirm" : null;
}

/** Visible state. Script A-lines and model answers/evidence only after the learner's own attempt. */
export function dialogueView(s: DialogueSession, item: DialogueItem) {
  const d = dialogueOnRoute(item, s.route);
  const deciding = awaitingChoice(s, d);
  const shown = s.phase === "turns" ? d.turns.slice(0, s.turn + 1) : d.turns;
  const q = s.phase === "questions" ? d.questions[s.qIndex] : undefined;
  const answered = q ? q.id in s.answers : false;
  const n = d.negotiation;
  return {
    phase: s.phase,
    lines: shown.map((t, i) => {
      const mine = t.speaker === LEARNER_SPEAKER;
      const repaired = Boolean(n && i === n.repairTurn && s.replies[i]);
      // At the repair turn the script line stays hidden until the learner has said it again in other words.
      // At the decision it stays hidden until the learner has said which way they decided: the script line depends on it.
      const revealed = !mine || (i in s.replies && !(repaired && s.repair === "") && !(deciding && i === s.turn));
      return { index: i, mine, text_fi: revealed ? t.text_fi : null, reply: mine ? s.replies[i] ?? null : null,
        clarification_fi: repaired ? n!.clarification_fi : null, repair: repaired && s.repair ? s.repair : null,
        evidence: Boolean(q && answered && t.text_fi.includes(q.evidence_fi)) };
    }),
    awaitingRephrase: repairState(s, d) === "rephrase",
    awaitingRepairConfirm: repairState(s, d) === "confirm",
    /** The two ways of the open goal, after the learner's own words; no way is marked better. */
    decision: deciding && d.fork ? [{ route: "main" as const, label_uk: d.fork.main.label_uk }, { route: "other" as const, label_uk: d.fork.other.label_uk }] : null,
    awaitingReply: s.phase === "turns" && d.turns[s.turn]?.speaker === LEARNER_SPEAKER && !(s.turn in s.replies),
    /** Who you are, whom you talk to, what you want — visible while the conversation and its questions run. */
    situation_uk: s.phase === "turns" || s.phase === "questions" ? d.situation_uk ?? null : null,
    /** What to do in the turn the learner is about to say (never its Finnish words); only before the own reply. */
    intent_uk: s.phase === "turns" && d.turns[s.turn]?.speaker === LEARNER_SPEAKER && !(s.turn in s.replies) ? d.turns[s.turn]!.intent_uk ?? null : null,
    question: q ? { id: q.id, prompt_fi: q.prompt_fi, n: s.qIndex + 1, of: d.questions.length,
      answer: s.answers[q.id] ?? null, model_fi: answered ? q.model_answer_fi : null } : null,
    transfer_fi: s.phase === "roleplay" || s.phase === "transfer" || s.phase === "done" ? d.roleplay_transfer_fi : null,
    /** Only after the learner's own role-play is in: the changed condition they must adapt to. */
    change_fi: n && (s.phase === "transfer" || s.phase === "done") ? n.condition_change_fi : null,
    roleplay: n && (s.phase === "transfer" || s.phase === "done") ? s.roleplay : null,
    scriptOnly: d.audio_status !== "recorded",
    reviewed: d.quality_status === "s2_approved",
  };
}

/**
 * Optional own plan before the role-play (pre-task-planning; research #26/#27). Speaking-like: the plan is hidden while the
 * learner gives their replies and comes back after it (next to what they said) for self-comparison. One line prepares a
 * repair move — what to say if the partner does not understand (negotiation-repair-dialogues). Session only; never scored.
 */
export const DIALOGUE_PLAN_FRAME_UK: readonly string[] = Object.freeze([
  "Чого ти хочеш досягти в цій розмові — одним рядком.",
  "2–3 ключові слова чи фрази, які знадобляться.",
  "Що скажеш, якщо тебе не зрозуміють (інакше, простіше).",
]);
export const DIALOGUE_PLAN_MAX_CHARS = 600;

/** Comprehension answers are open and semantic → ungraded with the learner's self-judgement; transfer → speaking plan, ungraded. */
export function dialogueEvidence(s: DialogueSession, item: DialogueItem, opts: { planned?: boolean } = {}) {
  const d = dialogueOnRoute(item, s.route);
  if (s.phase !== "done") throw new DialogueError("NOT_ALLOWED", "Not finished");
  return [
    ...d.questions.filter(q => q.id in s.answers).map(q => ({ skill: "reading" as const, taskId: q.id, status: "ungraded" as const,
      response: `[dialogue; self-judged ${s.judged[q.id] ?? "none"}] ${s.answers[q.id]}` })),
    ...(s.repair ? [{ skill: "speaking" as const, taskId: `${d.id}-repair`, status: "ungraded" as const,
      response: `[said again after a clarification request; self-judged ${s.repairJudged ?? "none"}] ${s.repair}` }] : []),
    { skill: "speaking" as const, taskId: `${d.id}-roleplay`, status: "ungraded" as const, response: `[role-play plan, text${opts.planned ? "; after an own plan (hidden while replying)" : ""}] ${d.negotiation ? s.roleplay : s.transfer}` },
    ...(d.negotiation ? [{ skill: "speaking" as const, taskId: `${d.id}-change`, status: "ungraded" as const, response: `[adapted to a changed condition] ${s.transfer}` }] : []),
  ];
}

/** Editorial moves file (single owner: learning/exercises/b1/contextual/negotiation-moves-v1.json). */
export interface NegotiationMoves {
  clarification_requests_fi: string[]; condition_changes_fi: string[];
  pairing: Record<string, { repair_turn: number; clarification: number; condition_change: number }>;
}
/** Attach the paired moves; a dialogue without a pairing stays a plain dialogue. Throws on a broken pairing. */
export function withNegotiation(items: DialogueItem[], moves: NegotiationMoves): DialogueItem[] {
  return items.map(d => {
    const p = moves.pairing[d.id];
    if (!p) return d;
    const item: DialogueItem = { ...d, negotiation: { repairTurn: p.repair_turn,
      clarification_fi: moves.clarification_requests_fi[p.clarification] ?? "", condition_change_fi: moves.condition_changes_fi[p.condition_change] ?? "" } };
    if (!validateDialogue(item)) throw new Error(`negotiation pairing for ${d.id} is invalid`);
    return item;
  });
}
