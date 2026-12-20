/**
 * Missions with an external source (CURATED-09; sources/audio/oph-adult-spoken-finnish, sources/learning/a2-b1-verified-
 * source-missions, sources/audio/authentic-dialogues, sources/youtube/youtube-video-missions). The recording, video or
 * text stays on the publisher's site (OPH, Kielibuusti, aoe.fi, a YouTube watch page): nothing is downloaded, copied or embedded. The app gives only an original task around it:
 *
 *   open      the source link and the task; the learner listens or reads THERE, then answers in own words
 *             (or says honestly that the track was not found — then nothing is saved, nothing is invented)
 *   reflect   ONLY NOW: how to check the own answer; and, where the publisher's teacher page shows the answers,
 *             that page's link (before the attempt only the audio index is linked)
 *   transfer  a new situation without the source                                         → ungraded
 *   done      plus a later own recall: when the task text names the delay («huomenna», «kolmen päivän päästä»,
 *             «viikon kuluttua»…), the mission comes back on that day — without the source and without a model —
 *             and the learner's new text is saved beside the old one (ungraded). Otherwise the text is only a suggestion.
 *
 * Nothing is scored: the app never heard the recording the learner chose, so it cannot check the answer.
 * The task texts are original; a release build shows every unit the language editor did not withhold.
 */
import { admitCatalogLink } from "./media.ts";
import { localDate, type Diagnostic, type LearnerState, type LocalDate, type Skill } from "./learner.ts";
import { laterRecallDays, laterRecallId, laterRecallSkill, missionRecall, nextRecallDay, recallDaysSince, recallsOpenToday, type MissionRecall } from "./laterRecall.ts";

export interface ExternalSourceItem {
  id: string; title_fi: string; title_uk?: string; cefr_suggested?: string; material_kind: string; publisher: string;
  source_page: string; audio_index_url?: string; first_attempt_url_policy?: string; source_note_uk?: string;
  is_official_yki?: boolean; ui_status?: string;
  /** A video mission may name one part of a long video (a chapter of the catalog): seconds from the start, end null = to the end. */
  segment?: { start_seconds?: unknown; end_seconds?: unknown; label_fi?: unknown };
  mission?: { independent_prompt_fi?: string; reflection_uk?: string; transfer_prompt_fi?: string; delayed_recall_prompt_fi?: string;
    /** What the learner's own answer is when it is not about the source itself: a message or sentences written with the source as model. */
    response_skill?: "writing" };
}
export interface ExternalMission {
  id: string; title_fi: string; title_uk: string | null; level: string | null; publisher: string;
  /** How the source is taken in (a recording is listened to, a text read). */
  skill: Extract<Skill, "listening" | "reading">;
  /** What the learner's own first answer trains: the source skill, or writing when the task is to write with the source as model. */
  responseSkill: Extract<Skill, "listening" | "reading" | "writing">;
  /** The only link before the attempt. */
  firstUrl: string; firstHost: string;
  /** The source is a video (a YouTube watch page): the app says «відео», not «запис». */
  video: boolean;
  /** The part of a long video the task is about; the link then opens the video at its start. Null = the whole source. */
  segment: VideoSegment | null;
  /** The publisher page with the answers: shown only after the own attempt (null when the first link is that page). */
  afterUrl: string | null;
  note_uk: string | null; prompt_fi: string; reflection_uk: string; transfer_fi: string; later_fi: string | null;
  /** Days after the mission when the later recall opens, read from the task text itself; null = only a suggestion. */
  laterDays: number | null;
}


export interface VideoSegment { start: number; end: number | null; label_fi: string }
/** Videos of the catalog are under four hours; a part is at least ten seconds long. */
const MAX_SECONDS = 4 * 3600;
const whole = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= MAX_SECONDS;
/** A segment is valid or the whole mission is refused (fail closed): a wrong time would send the learner to another scene. */
export function toVideoSegment(x: ExternalSourceItem["segment"]): VideoSegment | null | false {
  if (x === undefined) return null;
  if (!x || !whole(x.start_seconds) || !str(x.label_fi) || x.label_fi.length > 80) return false;
  const end = x.end_seconds ?? null;
  if (end !== null && (!whole(end) || end < x.start_seconds + 10)) return false;
  return { start: x.start_seconds, end, label_fi: x.label_fi.trim() };
}
/** «3:32», «1:02:05» — the way a video player shows a time. */
export function videoClock(seconds: number): string {
  const h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60), s = seconds % 60;
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** Slides, PDFs and written dialogues ("…_not_audio") are read; audio and video kinds are listened to. */
const READ = /not_audio|pdf|slide|docx|written/i;
const LISTEN = /audio|mp3|podcast|video|spoken/i;
const str = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
/** A YouTube video is linked only as its plain watch page (sources/youtube: link-only, never embedded or copied). */
const YOUTUBE_WATCH = /^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/;
const admitSource = (url: unknown, official: unknown, kind: string): ReturnType<typeof admitCatalogLink> =>
  kind !== "youtube_video" ? admitCatalogLink({ url, official_yki: official })
    : official === true ? { ok: false, reason: "official YKI material is not linked from LEARN" }
    : YOUTUBE_WATCH.test(String(url ?? "")) ? { ok: true, url: String(url), host: "www.youtube.com" }
    : { ok: false, reason: "a YouTube mission links only a plain https://www.youtube.com/watch?v=… page" };

/** The catalog's Ukrainian title names the situation; a leading skill word («Слухання · …») is dropped — the app says the skill itself. */
const situationUk = (t: string) => t.replace(/^(?:Слухання|Аудіювання|Читання|Говоріння|Письмо)\s*·\s*/u, "").trim();

export function toExternalMission(x: ExternalSourceItem): ExternalMission | null {
  const m = x?.mission;
  if (!x || !/^[a-z\d_-]{1,80}$/i.test(String(x.id)) || x.is_official_yki === true || x.ui_status !== "external_task_usable_now") return null;
  if (!m || !str(m.independent_prompt_fi) || !str(m.reflection_uk) || !str(m.transfer_prompt_fi) || !str(x.title_fi)) return null;
  const skill = READ.test(x.material_kind) ? "reading" : LISTEN.test(x.material_kind) ? "listening" : null;
  if (!skill) return null;
  const hideTeacherPage = x.first_attempt_url_policy === "audio_index_only_hide_teacher_answer_page_until_attempt";
  if (hideTeacherPage && x.material_kind === "youtube_video") return null;
  const first = admitSource(hideTeacherPage ? x.audio_index_url : x.source_page, x.is_official_yki, x.material_kind);
  if (!first.ok) return null;
  const segment = toVideoSegment(x.segment);
  if (segment === false || (segment && x.material_kind !== "youtube_video")) return null;   // only a video has a timeline the link can open at
  // The plain watch page, opened at the start of the part: YouTube's own «t» parameter, nothing else is added.
  const firstUrl = segment && segment.start > 0 ? `${first.url}&t=${segment.start}s` : first.url;
  let afterUrl: string | null = null;
  if (hideTeacherPage) {
    const after = admitCatalogLink({ url: x.source_page, official_yki: x.is_official_yki });
    if (!after.ok) return null;
    afterUrl = after.url;
  }
  return {
    id: x.id, title_fi: x.title_fi, title_uk: str(x.title_uk) ? situationUk(x.title_uk) : null, level: str(x.cefr_suggested) ? x.cefr_suggested : null,
    publisher: x.publisher, skill, responseSkill: m.response_skill === "writing" ? "writing" : skill, firstUrl, firstHost: first.host, video: x.material_kind === "youtube_video", segment, afterUrl, note_uk: str(x.source_note_uk) ? x.source_note_uk : null,
    prompt_fi: m.independent_prompt_fi, reflection_uk: m.reflection_uk, transfer_fi: m.transfer_prompt_fi,
    later_fi: str(m.delayed_recall_prompt_fi) ? m.delayed_recall_prompt_fi : null,
    laterDays: str(m.delayed_recall_prompt_fi) ? laterRecallDays(m.delayed_recall_prompt_fi) : null,
  };
}

export type ExternalPhase = "open" | "reflect" | "transfer" | "done" | "not_found";
export interface ExternalSession { missionId: string; phase: ExternalPhase; answer: string; transfer: string }
export type ExternalEvent = { type: "ANSWER"; text: string } | { type: "NOT_FOUND" } | { type: "CONTINUE" } | { type: "SUBMIT_TRANSFER"; text: string };
export const EXTERNAL_MAX_CHARS = 1200;
export class ExternalMissionError extends Error {
  constructor(public readonly code: "NOT_ALLOWED" | "EMPTY", m: string) { super(m); this.name = "ExternalMissionError"; }
}

export const startExternal = (m: ExternalMission): ExternalSession => ({ missionId: m.id, phase: "open", answer: "", transfer: "" });
const text = (t: string) => {
  const v = String(t ?? "").trim();
  if (!v) throw new ExternalMissionError("EMPTY", "Write something first");
  return v.slice(0, EXTERNAL_MAX_CHARS);
};

export function externalReducer(s: ExternalSession, m: ExternalMission, e: ExternalEvent): ExternalSession {
  if (m.id !== s.missionId) throw new TypeError("Mission mismatch");
  const no = (): never => { throw new ExternalMissionError("NOT_ALLOWED", `${e.type} not allowed in ${s.phase}`); };
  switch (e.type) {
    case "ANSWER": return s.phase === "open" ? { ...s, answer: text(e.text), phase: "reflect" } : no();
    case "NOT_FOUND": return s.phase === "open" ? { ...s, phase: "not_found" } : no();
    case "CONTINUE": return s.phase === "reflect" ? { ...s, phase: "transfer" } : no();
    case "SUBMIT_TRANSFER": return s.phase === "transfer" ? { ...s, transfer: text(e.text), phase: "done" } : no();
  }
}

export function externalView(s: ExternalSession, m: ExternalMission) {
  const after = s.phase === "reflect" || s.phase === "transfer" || s.phase === "done";
  return {
    phase: s.phase,
    firstUrl: s.phase === "open" || s.phase === "reflect" ? m.firstUrl : null,
    prompt_fi: s.phase === "open" || s.phase === "reflect" ? m.prompt_fi : null,
    ownAnswer: after ? s.answer : null,
    reflection_uk: s.phase === "reflect" ? m.reflection_uk : null,
    afterUrl: after ? m.afterUrl : null,
    transfer_fi: s.phase === "transfer" ? m.transfer_fi : null,
    later_fi: s.phase === "done" ? m.later_fi : null,
  };
}

/** Both texts are ungraded: the app cannot know which recording or page the learner used. */
export function externalEvidence(s: ExternalSession, m: ExternalMission) {
  if (s.phase !== "done") throw new ExternalMissionError("NOT_ALLOWED", "Not finished");
  return [
    { skill: m.responseSkill, taskId: m.id, status: "ungraded" as const, response: `[external source on ${m.firstHost}; own words, not checked by the app] ${s.answer}` },
    { skill: "speaking" as const, taskId: `${m.id}-transfer`, status: "ungraded" as const, response: `[new situation, no source] ${s.transfer}` },
  ];
}

/**
 * Pause and resume an external-source mission (COG-11): the own answer and the text being typed are kept on this
 * device. A finished mission or an honest «not found» is not kept; an inconsistent record is refused.
 */
export interface ExternalDraft { missionId: string; session: ExternalSession; value: string; savedAt: string }
export function externalDraft(s: ExternalSession, value: string, now: Date = new Date()): ExternalDraft | null {
  if (s.phase === "done" || s.phase === "not_found") return null;
  if (s.phase === "open" && !String(value ?? "").trim()) return null;
  return { missionId: s.missionId, session: { ...s }, value: String(value ?? "").slice(0, EXTERNAL_MAX_CHARS), savedAt: now.toISOString() };
}
export function restoreExternalDraft(raw: unknown, m: ExternalMission): ExternalDraft | null {
  const d = raw as ExternalDraft | null;
  const ok = (v: unknown) => typeof v === "string" && v.length <= EXTERNAL_MAX_CHARS;
  if (!d || typeof d !== "object" || d.missionId !== m.id || !ok(d.value) || typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  const s = d.session as ExternalSession | null;
  if (!s || s.missionId !== m.id || !["open", "reflect", "transfer"].includes(s.phase) || !ok(s.answer) || !ok(s.transfer)) return null;
  if ((s.phase !== "open") !== (s.answer.trim() !== "") || s.transfer !== "") return null;
  return { missionId: d.missionId, session: { ...s }, value: d.value, savedAt: d.savedAt };
}

/** The later own recall of a finished mission (laterRecall.ts): open from the day its task names until answered once. */
export type ExternalRecall = MissionRecall;
export const externalRecall = (m: ExternalMission, state: Pick<LearnerState, "diagnostics" | "archivedDiagnosticIds">, today: LocalDate = localDate()): ExternalRecall =>
  missionRecall(m, state, today);

/** Missions whose later recall is open today, oldest first. */
export function externalRecallsDue(missions: readonly ExternalMission[], state: Pick<LearnerState, "diagnostics" | "archivedDiagnosticIds">, today: LocalDate = localDate()) {
  return recallsOpenToday(missions, m => m, state, today).map(({ item, opens, finished }) => ({ mission: item, state: "due" as const, opens, finished }));
}

/** The nearest day a not-yet-open recall opens, and how many open that day (for «Наступне повторення»); null when none. */
export const nextExternalRecallDay = (missions: readonly ExternalMission[], state: Pick<LearnerState, "diagnostics" | "archivedDiagnosticIds">, today: LocalDate = localDate()) =>
  nextRecallDay(missions, m => m, state, today);

/** The learner's earlier text in the new situation, for comparing AFTER the recall is saved (never before). */
export function externalEarlierTransfer(m: Pick<ExternalMission, "id">, diagnostics: readonly Diagnostic[]): string | null {
  const d = diagnostics.find(x => x.taskId === `${m.id}-transfer`);
  return d ? d.response.replace(/^\[new situation, no source\]\s*/, "") : null;
}

/** The recall's own text: ungraded, once; refused unless the recall is open today. */
export function externalRecallEvidence(m: ExternalMission, state: Pick<LearnerState, "diagnostics" | "archivedDiagnosticIds">, answer: string, today: LocalDate = localDate()) {
  const r = externalRecall(m, state, today);
  if (r.state !== "due") throw new ExternalMissionError("NOT_ALLOWED", `Recall is ${r.state}`);
  const days = recallDaysSince(r.finished, today);
  return { skill: laterRecallSkill(m), taskId: laterRecallId(m), status: "ungraded" as const,
    response: `[own recall ${days} days after the mission, no source, no model] ${text(answer)}` };
}
