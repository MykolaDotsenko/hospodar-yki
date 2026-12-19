/**
 * Starting diagnostic. The reading block comes from its physical owner (learning/exercises/b1/diagnostics); the writing
 * and speaking tasks are theme tasks (learning/exercises/b1/themes); the listening part plays a recorded LEARN lesson
 * (PER-01) — the baseline file's own listening item is a script with no recording, never used.
 *
 * Listening candidates (DIAGNOSTIC_LISTENING_IDS, in order): long everyday recordings with four choice questions whose
 * themes the other parts do not use (reading: a language café; writing: language courses; speaking: moving an
 * appointment) and which no EXAM blueprint uses. One synthetic voice, S2-pending like every LEARN lesson — the screen
 * says so. A run takes the first one the learner has not met (listeningProbeFor), so «ще раз» meets a new recording.
 *
 * EXAM-11: the baseline file's own production tasks (d-w1/d-w2, d-s1/d-s2) are the writing and speaking parts of the
 * EXAM mini rehearsals, so the LEARN diagnostic must never show them — a learner would meet the exam prompt before the
 * exam. It uses the closest theme tasks instead (a formal message about language courses; a call to move an appointment),
 * none of which an EXAM blueprint or the withheld delayed checks use (content/diagnostic.test.ts).
 */
import { hasDiagnosticEvidence, validateBaseline, type DiagnosticBaseline, type DiagnosticListeningProbe, type DiagnosticProductionTask, type LearnerState } from "@hospodar/domain";
import data from "../../../../learning/exercises/b1/diagnostics/baseline-v1.json";
import { listeningLessons, mediaFor } from "./listening.ts";
import { knownUnits, learnerPool } from "./release.ts";

const themeFiles = import.meta.glob("../../../../learning/exercises/b1/themes/*.json", { eager: true, import: "default" }) as
  Record<string, { writing: DiagnosticProductionTask[]; speaking: DiagnosticProductionTask[] }>;
export const DIAGNOSTIC_PRODUCTION_IDS = { writing: "09-yhteiskunta-writing-01", speaking: "06-terveys-ja-hyvinvointi-speaking-01" } as const;
const themeTask = (part: "writing" | "speaking") => {
  const t = Object.values(themeFiles).flatMap(f => f[part]).find(x => x.id === DIAGNOSTIC_PRODUCTION_IDS[part]);
  if (!t) throw new Error(`diagnostic ${part} task ${DIAGNOSTIC_PRODUCTION_IDS[part]} is missing from the theme files`);
  return t;
};

export const DIAGNOSTIC_LISTENING_IDS = ["b1long-04-muuttunut-bussireitti", "b1long-03-verkkokaupan-palautus", "b1long-05-taloyhtion-pihatalkoot"] as const;
/** Only lessons of the LEARN pool (never an EXAM item; a release build: only published ones) that have their recording. */
const probes: DiagnosticListeningProbe[] = DIAGNOSTIC_LISTENING_IDS.flatMap(id => {
  const l = listeningLessons.find(x => x.id === id);
  if (!l || !mediaFor(l).audio) return [];
  return [{ lessonId: l.id, title_fi: l.title_fi, questions: l.questions.map(q => ({ id: q.id, prompt_fi: q.prompt_fi, options: q.options_fi,
    correct_index: q.correct_index, ...(q.why_uk ? { explanation_uk: q.why_uk } : {}) })) }];
});

const b: DiagnosticBaseline = { ...(data as unknown as DiagnosticBaseline), writing: [themeTask("writing")], speaking: [themeTask("speaking")],
  ...(probes.length ? { listeningProbes: probes } : {}) };
if (!validateBaseline(b)) throw new Error("the LEARN diagnostic is invalid");
export const baseline = b;
// Its reading block and the script kept for a future recording are units of this file; writing and speaking are theme tasks.
knownUnits(b.reading, (data as { listening?: unknown }).listening);
/** A first run has a listening part: this build has a recording for it. Welcome and Home name the skills it tries. */
export const diagnosticHasListening = probes.length > 0;
/** «читання, аудіювання, письмо», then «й говоріння» — the invitation's list, without the conjunction. */
export const DIAGNOSTIC_SKILLS_UK: readonly string[] = ["читання", ...(diagnosticHasListening ? ["аудіювання"] : []), "письмо", "говоріння"];
/** Recording and transcript of a probe (the transcript only after the answers). */
export const probeMedia = (lessonId: string) => {
  const l = listeningLessons.find(x => x.id === lessonId);
  return l ? mediaFor(l) : { audio: null, subtitles: null, transcript: null };
};
/** The parts the starting diagnostic shows: its reading block, the writing and the speaking task. A release build offers
 *  it only when all of them are published. */
export const diagnosticAvailable = learnerPool([b], x => [x.reading, x.writing[0], x.speaking[0]]).length === 1;

/**
 * Has this learner finished a starting diagnostic? Its last step is speaking: today's theme task, or «d-s1» in the
 * versions before EXAM-11 moved that prompt to the rehearsal only (EXAM answers never enter LEARN, so «d-s1» in LEARN
 * evidence can only be an earlier diagnostic). Other writing or speaking (the clinic, a dialogue) is not the diagnostic,
 * and a half-done run resumes its draft: «ще раз» only after a finished one. The archive counts (knownTaskIds).
 */
export const diagnosticFinished = (state: Pick<LearnerState, "diagnostics" | "archivedDiagnosticIds">): boolean =>
  [DIAGNOSTIC_PRODUCTION_IDS.speaking, "d-s1"].some(id => hasDiagnosticEvidence(state, id));
