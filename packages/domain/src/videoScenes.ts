/**
 * «Живі сцени» (methods comprehensible-input, evidence-guided-listening, pragmatic-speech-acts, spaced-retrieval; CURATED-09):
 * short scenes of a real spoken conversation — several people, colloquial Finnish — filmed by a Finnish vocational college
 * whose authors also print the script and the time every scene ends. The video stays on YouTube: the app opens it at the
 * start of the scene and never embeds or copies it. The script is quoted under its own licence, after the answers.
 *
 *   watch   the link and three questions; the choices are frozen together
 *   key     the key with the line that carries it, then the whole script of the scene
 *   form    two or three lines of the scene written in standard Finnish: first try → a cue → own repair → key
 *   own     the learner's own reply in a new situation, aloud or in writing — ungraded
 *   check   seven days later, without the video and the script: the same lines said from their meaning, then compared
 *
 * Meaning, register and speaking stay apart. A sentence that matches no recorded variant is «not on the list», never
 * «wrong»: standard Finnish has more than one way to say most of these lines.
 *
 * Evidence limits: the app cannot see whether the video was watched, so the choices are the learner's own word for it.
 * No learning effect of this app is claimed or measured here.
 *
 * Storage: the ordinary mission record under the scene id, tag `vs run q:2/3 f:1/3` (questions, standard forms at once) or
 * `vs d7 l:1/3` (lines that came back in a recorded wording). The card counts the runs exactly as for guided discovery.
 */
import { DISCOVERY_CHECK_DAYS, discoveryModeNow, discoveryStatus, spokenForms } from "./corpusDiscovery.ts";
import { markShared } from "./dictogloss.ts";
import { completeMission, localDate, normalizeFinnish, plusLocalDays, type LearnerState, type LocalDate, type MissionResult } from "./learner.ts";
import type { ReadingGloss } from "./reading.ts";

const MAX_TEXT = 1200;
export const SCENE_QUESTIONS = 3;
export interface SceneQuestion { prompt_fi: string; options_fi: string[]; correct_index: number; evidence_fi: string; why_uk: string }
/** One line of the scene: as it is said, in standard Finnish (with other right variants) and what it means. */
export interface SceneLine { spoken_fi: string; standard_fi: string; accepted_fi: string[]; meaning_uk: string; note_uk?: string }
export interface SceneTurn { who_fi: string; text_fi: string }
export interface VideoScene {
  id: string; video: string; order: number; level: string; topic: string; title_uk: string; focus_uk: string; situation_uk: string;
  start_seconds: number; end_seconds: number | null;
  script: SceneTurn[]; questions: SceneQuestion[]; lines: SceneLine[]; glosses: ReadingGloss[]; own_fi: string;
}
export interface SceneVideo { id: string; title_uk: string; title_fi: string; youtube_plain: string; youtube_subtitled: string }

export type SceneMode = "discover" | "check";
export type ScenePhase = "watch" | "key" | "form" | "repair" | "form_key" | "own" | "recall" | "compare" | "done";
export type SceneEvent = { type: "ANSWER"; options: number[] } | { type: "SUBMIT"; text: string } | { type: "OWN"; text: string; voice: boolean } | { type: "CONTINUE" };
export interface SceneForm { first: string; correct: boolean; repair: { text: string; correct: boolean } | null }
export interface SceneSession {
  sceneId: string; mode: SceneMode; phase: ScenePhase; preview: boolean;
  answers: number[]; forms: SceneForm[]; own: { text: string; voice: boolean } | null; recalls: string[];
}

const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
const words = (text: string): string => (normalizeFinnish(text).match(/[\p{L}\p{N}]+/gu) ?? []).join(" ");
/** A sentence equals a recorded one when every word does: case, commas and the full stop are not what is trained here. */
const among = (text: string, variants: readonly string[]): boolean => variants.some(v => words(v) === words(text));
export const standardForms = (l: SceneLine): string[] => [l.standard_fi, ...l.accepted_fi];
export const isStandardForm = (l: SceneLine, text: string): boolean => among(text, standardForms(l));
/** After a week the spoken wording is as right as the standard one: both are said in Finland. */
export const isKnownWording = (l: SceneLine, text: string): boolean => among(text, [l.spoken_fi, ...standardForms(l)]);
/** The recorded standard wording nearest to the learner's text: the one that shares the most words with it (the first on a tie). */
export function nearestForm(l: SceneLine, text: string): string {
  const own = new Set(words(text).split(" ").filter(Boolean));
  const share = (v: string) => { const w = words(v).split(" "); return w.filter(x => own.has(x)).length / w.length; };
  return standardForms(l).reduce((a, b) => share(b) > share(a) ? b : a);
}
/** Cue for the own repair: the learner's words, each marked when the nearest recorded wording has it — the wording itself stays hidden. */
export const lineCue = (l: SceneLine, text: string): { word: string; shared: boolean }[] => markShared(text, nearestForm(l, text));

const scriptOf = (s: Pick<VideoScene, "script">) => s.script.map(t => t.text_fi);
export const sceneText = (s: Pick<VideoScene, "script">): string => scriptOf(s).join("\n");
/** How many turns of the script hold the words. */
const said = (s: VideoScene, part: string) => scriptOf(s).flatMap((t, i) => t.includes(part) ? [i] : []);
export function sceneProblems(s: VideoScene): string[] {
  const bad: string[] = [], no = (ok: boolean, why: string) => { if (!ok) bad.push(why); };
  if (!s || typeof s !== "object") return ["not a scene"];
  no(/^vs-[a-z]+-\d$/.test(s.id ?? ""), "id");
  no([s.video, s.level, s.topic, s.title_uk, s.focus_uk, s.situation_uk, s.own_fi].every(filled), "texts");
  no(Number.isInteger(s.start_seconds) && s.start_seconds >= 0 && (s.end_seconds === null || (Number.isInteger(s.end_seconds) && s.end_seconds >= s.start_seconds + 20)), "times");
  if (!Array.isArray(s.script) || s.script.length < 4 || !s.script.every(t => filled(t?.who_fi) && filled(t?.text_fi))) return [...bad, "script"];
  no(Array.isArray(s.questions) && s.questions.length === SCENE_QUESTIONS, "question count");
  let last = 0;
  for (const [i, q] of (s.questions ?? []).entries()) {
    no(filled(q.prompt_fi) && filled(q.why_uk) && Array.isArray(q.options_fi) && q.options_fi.length === 3 && q.options_fi.every(filled) && new Set(q.options_fi).size === 3 &&
      Number.isInteger(q.correct_index) && q.correct_index >= 0 && q.correct_index < 3, `question ${i + 1}`);
    const at = filled(q.evidence_fi) ? said(s, q.evidence_fi) : [];
    no(at.length === 1, `evidence ${i + 1} is said ${at.length} times`);
    if (at.length === 1) { no(at[0]! >= last, `question ${i + 1} does not follow the scene`); last = at[0]!; }
  }
  no(new Set((s.questions ?? []).map(q => q.correct_index)).size > 1, "one button is always right");
  no(Array.isArray(s.lines) && s.lines.length >= 2 && s.lines.length <= 3, "line count");
  for (const [i, l] of (s.lines ?? []).entries()) {
    no(filled(l.spoken_fi) && filled(l.standard_fi) && filled(l.meaning_uk) && Array.isArray(l.accepted_fi) && l.accepted_fi.every(filled), `line ${i + 1}`);
    no(said(s, l.spoken_fi ?? "").length > 0, `line ${i + 1} is not in the script`);
    no(!isStandardForm(l, l.spoken_fi ?? ""), `line ${i + 1} is standard already`);
    // The key must be standard itself: a colloquial form left in it would teach the opposite.
    no(standardForms(l).every(v => spokenForms(v).length === 0), `line ${i + 1}: the key keeps a colloquial form`);
  }
  no(Array.isArray(s.glosses) && s.glosses.every(g => filled(g.term_fi) && filled(g.gloss_uk) && sceneText(s).includes(g.term_fi)), "glosses");
  return bad;
}
export const validateVideoScene = (s: VideoScene): boolean => sceneProblems(s).length === 0;

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
export const validateSceneVideo = (v: SceneVideo): boolean => !!v && filled(v.id) && filled(v.title_uk) && filled(v.title_fi) && YOUTUBE_ID.test(v.youtube_plain) && YOUTUBE_ID.test(v.youtube_subtitled);
/** YouTube's own watch page at the start of the scene; nothing else is added to the address. */
export const sceneUrl = (v: SceneVideo, s: Pick<VideoScene, "start_seconds">, subtitled = false): string =>
  `https://www.youtube.com/watch?v=${subtitled ? v.youtube_subtitled : v.youtube_plain}${s.start_seconds > 0 ? `&t=${s.start_seconds}s` : ""}`;

export function createSceneRun(scene: VideoScene, mode: SceneMode, opts: { reviewerPreview?: boolean } = {}): SceneSession {
  if (!validateVideoScene(scene)) throw new TypeError("Invalid scene");
  return { sceneId: scene.id, mode, phase: mode === "check" ? "recall" : "watch", preview: !!opts.reviewerPreview, answers: [], forms: [], own: null, recalls: [] };
}
/** The line on screen: the one being written, or (phases «repair» and «form_key») the one just written. */
export const sceneLineAt = (s: SceneSession): number => s.phase === "recall" ? s.recalls.length : s.phase === "form" ? s.forms.length : Math.max(0, s.forms.length - 1);

export function advanceSceneRun(s: SceneSession, scene: VideoScene, ev: SceneEvent): SceneSession {
  if (s.sceneId !== scene.id) throw new TypeError("Session belongs to another scene");
  const text = () => {
    const t = String((ev as { text?: string }).text ?? "").slice(0, MAX_TEXT).trim();
    if (!t) throw new Error("Empty answer");
    return t;
  };
  switch (`${s.phase}:${ev.type}`) {
    case "watch:ANSWER": {
      const { options } = ev as { options: number[] };
      if (!Array.isArray(options) || options.length !== scene.questions.length || !options.every(o => Number.isInteger(o) && o >= 0 && o < 3)) throw new RangeError("Every question needs a choice");
      return { ...s, phase: "key", answers: [...options] };
    }
    case "key:CONTINUE": return { ...s, phase: "form" };
    case "form:SUBMIT": {
      const first = text(), correct = isStandardForm(scene.lines[s.forms.length]!, first);
      return { ...s, phase: correct ? "form_key" : "repair", forms: [...s.forms, { first, correct, repair: null }] };
    }
    case "repair:SUBMIT": {
      const again = text(), at = s.forms.length - 1, correct = isStandardForm(scene.lines[at]!, again);
      return { ...s, phase: "form_key", forms: s.forms.map((f, i) => i === at ? { ...f, repair: { text: again, correct } } : f) };
    }
    case "form_key:CONTINUE": return { ...s, phase: s.forms.length < scene.lines.length ? "form" : "own" };
    case "own:OWN": {
      const { voice } = ev as { voice: boolean }, t = String((ev as { text: string }).text ?? "").slice(0, MAX_TEXT).trim();
      if (!t && !voice) throw new Error("Empty answer");
      return { ...s, phase: "done", own: { text: t, voice: !!voice } };
    }
    case "recall:SUBMIT": {
      const recalls = [...s.recalls, text()];
      return { ...s, recalls, phase: recalls.length < scene.lines.length ? "recall" : "compare" };       // no wording is shown before the last one
    }
    case "compare:CONTINUE": return { ...s, phase: "done" };
    default: throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
  }
}

export interface SceneCounts { questions: { right: number; of: number }; forms: { right: number; of: number }; lines: { right: number; of: number } }
export const sceneCounts = (s: SceneSession, scene: VideoScene): SceneCounts => ({
  questions: { right: s.answers.filter((a, i) => a === scene.questions[i]!.correct_index).length, of: s.answers.length },
  forms: { right: s.forms.filter(f => f.correct).length, of: s.forms.length },
  lines: { right: s.recalls.filter((r, i) => isKnownWording(scene.lines[i]!, r)).length, of: s.recalls.length },
});

export function sceneMissionResult(s: SceneSession, scene: VideoScene): MissionResult {
  if (s.sceneId !== scene.id) throw new TypeError("Session belongs to another scene");
  if (s.preview) throw new TypeError("A reviewer preview is never learner evidence");
  if (s.phase !== "done") throw new TypeError("The run is not finished");
  const c = sceneCounts(s, scene);
  if (s.mode === "check") return { taskId: scene.id, grammarTag: `vs d7 l:${c.lines.right}/${c.lines.of}`, firstAnswer: s.recalls.join(" · "), firstCorrect: c.lines.right === c.lines.of,
    secondAnswer: "", repairCorrect: null, transferText: s.recalls.join(" · ") };
  const wrong = s.forms.filter(f => !f.correct);
  return { taskId: scene.id, grammarTag: `vs run q:${c.questions.right}/${c.questions.of} f:${c.forms.right}/${c.forms.of}`,
    firstAnswer: s.answers.map((a, i) => scene.questions[i]!.options_fi[a]).join(" · "), firstCorrect: c.questions.right === c.questions.of,
    secondAnswer: s.forms.map(f => f.repair?.text ?? f.first).join(" · "), repairCorrect: wrong.length ? wrong.every(f => !!f.repair?.correct) : null,
    transferText: s.own!.text || "[said aloud]" };
}
/** Saves a finished run; the first run brings the scene back after 7 days, however it went. */
export function completeSceneRun(state: LearnerState, s: SceneSession, scene: VideoScene, now: Date = new Date()): LearnerState {
  const next = completeMission(state, sceneMissionResult(s, scene), now);
  if (s.mode === "discover") next.cards[scene.id] = { ...next.cards[scene.id]!, due: plusLocalDays(now, DISCOVERY_CHECK_DAYS) };
  return next;
}
/** The two runs still in the recent history (null: not answered, or the record has left it). */
export function sceneOutcomes(sceneId: string, attempts: LearnerState["attempts"]): { run: Pick<SceneCounts, "questions" | "forms"> | null; check: SceneCounts["lines"] | null } {
  const tags = attempts.filter(a => a.taskId === sceneId).map(a => a.grammarTag);
  const run = tags.map(t => /^vs run q:(\d+)\/(\d+) f:(\d+)\/(\d+)$/.exec(t)).find(Boolean), check = tags.map(t => /^vs d7 l:(\d+)\/(\d+)$/.exec(t)).find(Boolean);
  return { run: run ? { questions: { right: Number(run[1]), of: Number(run[2]) }, forms: { right: Number(run[3]), of: Number(run[4]) } } : null,
    check: check ? { right: Number(check[1]), of: Number(check[2]) } : null };
}

/** An unfinished learner run kept on this device: the learner's own events, replayed on restore (as in guided discovery). */
export interface SceneDraft { sceneId: string; mode: SceneMode; reviews: number; events: SceneEvent[]; value: string; picks: (number | null)[]; savedAt: string }
const validPicks = (p: unknown): p is (number | null)[] => Array.isArray(p) && p.length === SCENE_QUESTIONS && p.every(x => x === null || x === 0 || x === 1 || x === 2);
export function replaySceneRun(scene: VideoScene, mode: SceneMode, events: unknown): SceneSession | null {
  if (!Array.isArray(events) || events.length > 3 * scene.lines.length + 4) return null;
  try {
    let s = createSceneRun(scene, mode);
    for (const e of events) {
      if (!e || typeof e !== "object" || !["ANSWER", "SUBMIT", "OWN", "CONTINUE"].includes(String((e as SceneEvent).type))) return null;
      s = advanceSceneRun(s, scene, e as SceneEvent);
    }
    return s;
  } catch { return null; }
}
/** `picks`: choices made but not submitted yet — the learner leaves for YouTube in the middle of the first step. */
export function sceneDraft(scene: VideoScene, mode: SceneMode, reviews: number, events: SceneEvent[], value: string, picks: (number | null)[], now: Date = new Date()): SceneDraft | null {
  const s = replaySceneRun(scene, mode, events);
  if (!s || s.phase === "done" || !validPicks(picks) || (events.length === 0 && !value.trim() && picks.every(p => p === null))) return null;
  return { sceneId: scene.id, mode, reviews, events: events.map(e => ({ ...e })), value: value.slice(0, MAX_TEXT), picks: [...picks], savedAt: now.toISOString() };
}
export function restoreSceneDraft(raw: unknown, scene: VideoScene, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()):
  { draft: SceneDraft; session: SceneSession } | null {
  const d = raw as SceneDraft | null;
  if (!d || typeof d !== "object" || d.sceneId !== scene.id || typeof d.value !== "string" || d.value.length > MAX_TEXT || !validPicks(d.picks) ||
      typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  const mode = discoveryModeNow(discoveryStatus(scene, state, today));
  // `reviews` belongs to the run the draft was started in: a draft left behind by a run already saved is refused.
  if (!mode || d.mode !== mode || d.reviews !== (state.cards[scene.id]?.reviews ?? 0)) return null;
  const session = replaySceneRun(scene, mode, d.events);
  if (!session || session.phase === "done") return null;
  return { draft: { ...d, events: d.events.map(e => ({ ...e })), picks: [...d.picks] }, session };
}
