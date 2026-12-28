/**
 * EXAM practice rehearsal — XState transition layer over the pure, parity-tested policies in @hospodar/domain
 * (ADR-027: "XState for complex transitions + separate pure policies"; ARCH-03, EXAM-01/03/05/09, SIM-01).
 *
 * Invariants:
 *  - No key, hint, coaching or result before a DURABLE finish (scoreSession is only read in `finished`).
 *  - Every navigation and the finish are persisted BEFORE the machine moves on (persist-before-navigation, C-04);
 *    a failed save keeps the learner on the same item with their text (saveError → RETRY), never a fake success.
 *  - Draft autosave (AUTOSAVE) persists typed text WITHOUT blocking input; while it runs, navigation waits.
 *    An autosave failure is shown and the draft stays dirty — the next navigation retries (fail closed).
 *  - Scope: full four-skill rehearsal or a chosen subset (EXAM-03/04, AC-11–15) — always practice, never an
 *    "official partial YKI". The scope is stored with the checkpoint so a reload restores the same items.
 *  - Finish writes the checkpoint AND an attempt-history record atomically (EXAM-09); no grade, no pass prediction.
 *  - Practice deadline (E04): once expired, answers/navigation are refused and only "finish" is possible.
 *  - Voice (E06): consent is persisted first; a recording counts as STORED only via a verified receipt (bytes already
 *    written + read back + hashed by the voice store) committed with the checkpoint; without consent it is EPHEMERAL
 *    (this page only). A receipt whose bytes no longer verify is dropped (VOICE_UNVERIFIED), never kept as an answer.
 *    A new rehearsal deletes the previous session's clips before clearing the checkpoint.
 */
import { assign, fromPromise, setup } from "xstate";
import { attachVoiceReceipt, createSession, examReport, pinTasks, settleTasks, tasksOfAttempt, recordPlay, type PracticeChoices, finishSession, isPartClosed, isPracticeExpired, navigateTo, resolveExamRules,
  expirePart, inRunOrder, isPartTimeUp, partStarted, runsByItself, startPartClock, withPartHighWater, recordVoiceEvidence, removeVoiceReceipt, scoreAttempt, recordAudioState, type RecordingObservation,
  setVoiceConsent, withElapsedHighWater, writeAnswer, type ExamItem, type ExamSession, type ExamSkill, type SpeakingReceipt } from "@hospodar/domain";
import type { ExamCheckpoint, ExamHistoryRecord, ExamRepository } from "../storage/examRepository.ts";
import { profileById } from "../content/examProfiles.ts";

/** E07-G05: an answer write, stamped so storage can tell a pre-deadline answer from a late one. */
const answered = (session: ExamSession, itemId: string, value: string, now: Date) =>
  ({ ...writeAnswer(session, itemId, value, now), lastAnswerAt: now.toISOString() });
/** The rules of this attempt (its pinned profile, else the learner's practice choices). */
const rulesOf = (session: ExamSession) => resolveExamRules(profileById(session.profileId), session.practiceChoices);
/** TZ-EXAM-08: the section lock of this attempt. */
const sectionLockOf = (session: ExamSession) => rulesOf(session).sectionLock;
/** TZ-EXAM-07: own minutes of a part in this attempt (undefined = no own time). */
const partMinutesOf = (session: ExamSession) => (part: string) => (rulesOf(session).partMinutes as Record<string, number | undefined>)[part];
/** The attempt runs like a test day (examRun.ts): own order, parts started one by one, two parts that run by themselves. */
const likeExam = (session: ExamSession) => session.practiceChoices?.likeExam === true;
/** The next part of such a run never starts because the one before it ran out of time. */
const nextClockOf = (session: ExamSession) => likeExam(session) ? () => undefined : partMinutesOf(session);
/** In a run no task is answered before its part has been started. */
const waiting = (c: ExamContext) => Boolean(c.session) && likeExam(c.session!) && !partStarted(c.session!, c.items[c.session!.index]!.skill);
/** Starts the clock of the part at the current item when that part has its own time. */
const withPartClock = (session: ExamSession, items: ExamItem[], now: Date) => {
  const part = items[session.index]?.skill;
  if (likeExam(session)) return session;                                  // a run like the test day: every part waits for PART_START
  return part && partMinutesOf(session)(part) ? startPartClock(session, part, now) : session;
};
const partTimeUp = (c: ExamContext, now: number) => {
  const part = c.session && c.items[c.session.index]?.skill;
  return Boolean(part) && isPartTimeUp(c.session!, part!, partMinutesOf(c.session!)(part!), new Date(now));
};

export interface ExamContext {
  items: ExamItem[]; session: ExamSession | null; skills: ExamSkill[] | null; revision: number; after: "active" | "finished";
  error: string | null; autosaveError: string | null; dirty: boolean; composingItemId: string | null; blueprintIds: string[];
  /** Navigation candidate is never learner-visible until IndexedDB commit AND fresh readback complete. */
  pendingNavigation: ExamSession | null;
  /** Tasks whose old choice was taken out when this attempt was opened again (UC-09). */
  dropped: string[];
}
export type ExamEvent =
  | { type: "START"; blueprintId: string; minutes: number; now: number; sessionId: string; skills?: ExamSkill[] | null; profile?: { id: string; hash: string } | null;
      practiceChoices?: PracticeChoices | null }
  /** A listening play started; persisted (counted per recording) so a reload never gives a play back. */
  | { type: "AUDIO_PLAYED"; sourceId: string; allowed: number | "unlimited"; now: number }
  /** R11-13: the recording sounded on this device («heard», final) or a problem was shown under its player; saved with the
   *  next autosave, so the practice result never counts an answer given to a recording that could not play here. */
  | { type: "AUDIO_STATE"; sourceId: string; state: RecordingObservation; now: number }
  | { type: "ANSWER"; itemId: string; value: string; now: number }
  | { type: "COMPOSE_START"; itemId: string }
  | { type: "COMPOSE_END"; itemId: string; value: string; now: number }
  | { type: "AUTOSAVE" }
  | { type: "GOTO"; index: number; now: number }
  /** A run like the test day: the learner starts the part in hand; its clock runs from here. */
  | { type: "PART_START"; now: number }
  | { type: "TICK"; now: number; elapsedMs: number }
  | { type: "REQUEST_FINISH" } | { type: "CANCEL_FINISH" } | { type: "CONFIRM_FINISH"; now: number }
  | { type: "RETRY" } | { type: "NEW_REHEARSAL" }
  | { type: "CONSENT"; consent: boolean; now: number }
  | { type: "VOICE_STORED"; itemId: string; receipt: SpeakingReceipt; now: number }
  | { type: "VOICE_EPHEMERAL"; itemId: string; now: number }
  | { type: "VOICE_REMOVED"; itemId: string; now: number }
  | { type: "VOICE_UNVERIFIED"; itemId: string };

/** The part of the voice store the machine needs: deleting a session's clips when a new rehearsal starts. */
export interface VoiceCleanup { pruneSession(sessionId: string, keepStorageKeys?: string[]): Promise<number> }

const SKILLS: ExamSkill[] = ["reading", "listening", "writing", "speaking"];
/** null = full rehearsal; otherwise a non-empty, ordered subset of the four skills. */
export const normaliseSkills = (s: ExamSkill[] | null | undefined): ExamSkill[] | null => {
  const set = SKILLS.filter(k => (s ?? []).includes(k));
  return set.length === 0 || set.length === SKILLS.length ? null : set;
};
const codeOf = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
const expired = (c: ExamContext, now: number) => Boolean(c.session) && isPracticeExpired(c.session, new Date(now));

export function createExamMachine(repo: ExamRepository, itemsFor: (blueprintId: string, skills: ExamSkill[] | null) => ExamItem[],
  blueprintIds: string[], contentVersion = "unversioned", voice: VoiceCleanup | null = null) {
  /** The session with one more play of a recording, or null when none is left (the play is then refused). */
const tryPlay = (context: ExamContext, event: { sourceId: string; allowed: number | "unlimited"; now: number }) => {
  if (!context.session || !context.items.some(i => i.skill === "listening" && i.sourceId === event.sourceId)) return null;
  try { return recordPlay(context.session, event.sourceId, event.allowed, new Date(event.now)); } catch { return null; }
};
/** The session with this recording observation, or null when it is not a listening recording of this attempt or refused. */
const tryAudio = (context: ExamContext, event: { sourceId: string; state: RecordingObservation }) => {
  if (!context.session || !context.items.some(i => i.skill === "listening" && i.sourceId === event.sourceId)) return null;
  try { return recordAudioState(context.session, event.sourceId, event.state); } catch { return null; }
};
const tryAttach = (c: ExamContext, e: { itemId: string; receipt: SpeakingReceipt; now: number }) => {
    if (c.items.find(i => i.id === e.itemId)?.skill !== "speaking") return null;
    try { return attachVoiceReceipt(c.session!, e.itemId, e.receipt, new Date(e.now)); } catch { return null; }
  };
  const record = (c: ExamContext): ExamHistoryRecord => {
    const s = c.session!, score = scoreAttempt(c.items, s);
    return { sessionId: s.sessionId, blueprintId: s.blueprintId, contentVersion, skills: c.skills, startedAt: s.startedAt,
      finishedAt: s.finishedAt!, timeLimitMinutes: s.timeLimitMinutes, bySkill: score.bySkill,
      focus: examReport(c.items, s, score.details, {}).counts,
      ...(s.profileId && s.profileHash ? { profileId: s.profileId, profileHash: s.profileHash } : {}) };
  };
  // An unconsented recording lived only in that page: after a reload it is gone, so it must not count as an answer.
  // UC-09: the app may have been updated in between; a choice given to a question that was reworded is taken out (examPin.ts).
  const restore = (cp: ExamCheckpoint) => {
    // EXAM-10: an attempt goes on with the tasks it was begun with; what an update added to its set is not part of it.
    const listed = tasksOfAttempt(cp.session, itemsFor(cp.session.blueprintId, cp.skills)), items = likeExam(cp.session) ? inRunOrder(listed) : [...listed];
    const { session, dropped } = settleTasks({ ...cp.session, voiceRecorded: Object.fromEntries(Object.keys(cp.session.voiceReceipts ?? {}).map(k => [k, true])) }, items);
    return { session, items, dropped, revision: cp.revision, skills: cp.skills, dirty: !cp.session.finishedAt && session.tasks !== cp.session.tasks, composingItemId: null, pendingNavigation: null };
  };
  return setup({
    types: { context: {} as ExamContext, events: {} as ExamEvent },
    actors: {
      load: fromPromise(async () => repo.read()),
      persist: fromPromise(async ({ input }: { input: { session: ExamSession; revision: number; skills: ExamSkill[] | null } }) =>
        repo.commit(input.session, input.revision, input.skills)),
      finish: fromPromise(async ({ input }: { input: { session: ExamSession; revision: number; skills: ExamSkill[] | null; record: ExamHistoryRecord } }) =>
        repo.finish(input.session, input.revision, input.skills, input.record)),
      clear: fromPromise(async ({ input }: { input: { revision: number; sessionId: string | null } }) => {
        if (voice && input.sessionId) await voice.pruneSession(input.sessionId, []);   // audio first: never orphan a recording
        await repo.clear(input.revision);
      }),
    },
    guards: {
      runningExpired: ({ context, event }) => "now" in event && expired(context, (event as { now: number }).now),
    },
  }).createMachine({
    id: "exam",
    initial: "loading",
    context: { items: [], session: null, skills: null, revision: 0, after: "active", error: null, autosaveError: null, dirty: false, composingItemId: null, blueprintIds, pendingNavigation: null, dropped: [] },
    states: {
      loading: {
        invoke: {
          src: "load",
          onDone: [
            { guard: ({ event }) => !event.output || !blueprintIds.includes((event.output as ExamCheckpoint).session.blueprintId), target: "setup",
              actions: assign({ revision: ({ event }) => (event.output as ExamCheckpoint | null)?.revision ?? 0 }) },
            { guard: ({ event }) => Boolean((event.output as ExamCheckpoint).session.finishedAt), target: "finished",
              actions: assign(({ event }) => restore(event.output as ExamCheckpoint)) },
            { target: "active", actions: assign(({ event }) => restore(event.output as ExamCheckpoint)) },
          ],
          onError: { target: "setup", actions: assign({ error: ({ event }) => codeOf(event.error) }) },
        },
      },
      setup: {
        on: {
          START: { target: "saving", actions: assign(({ event }) => {
            const skills = normaliseSkills(event.skills);
            const listed = itemsFor(event.blueprintId, skills), items = event.practiceChoices?.likeExam ? inRunOrder(listed) : listed;
            return { items, skills, after: "active" as const, error: null, autosaveError: null, dirty: false,
              session: withPartClock(pinTasks(createSession(event.blueprintId, event.minutes, new Date(event.now), event.sessionId, event.profile ?? null, event.practiceChoices ?? null), items), items, new Date(event.now)),
              composingItemId: null, pendingNavigation: null, dropped: [] };
          }) },
        },
      },
      saving: {
        invoke: {
          src: "persist",
          input: ({ context }) => ({ session: context.pendingNavigation ?? context.session!, revision: context.revision, skills: context.skills }),
          // A successful IndexedDB readback is the ONLY event that makes the next item visible.
          onDone: { target: "active", actions: assign(({ context, event }) => ({
            session: context.pendingNavigation ?? context.session,
            pendingNavigation: null, revision: event.output.revision,
            error: null, autosaveError: null, dirty: false,
          })) },
          onError: { target: "saveError", actions: assign({ error: ({ event }) => codeOf(event.error) }) },
        },
      },
      finishing: {
        invoke: {
          src: "finish",
          input: ({ context }) => ({ session: context.session!, revision: context.revision, skills: context.skills, record: record(context) }),
          onDone: { target: "finished", actions: assign({ revision: ({ event }) => event.output.revision, error: null, dirty: false }) },
          onError: { target: "saveError", actions: assign({ error: ({ event }) => codeOf(event.error) }) },
        },
      },
      saveError: {
        on: { RETRY: [{ guard: ({ context }) => context.after === "finished", target: "finishing" }, { target: "saving" }] },
      },
      active: {
        on: {
          COMPOSE_START: {
            guard: ({ context, event }) => context.composingItemId === null &&
              context.items[context.session!.index]?.id === event.itemId &&
              context.items[context.session!.index]?.skill === "writing",
            actions: assign({ composingItemId: ({ event }) => event.itemId }),
          },
          COMPOSE_END: [
            { guard: "runningExpired", target: "expired", actions: assign({ composingItemId: null }) },
            { guard: ({ context, event }) => context.composingItemId === event.itemId,
              actions: assign(({ context, event }) => ({
                composingItemId: null, dirty: true,
                session: answered(context.session!, event.itemId, event.value, new Date(event.now)),
              })) },
          ],
          ANSWER: [
            { guard: ({ context }) => context.composingItemId !== null },
            { guard: "runningExpired", target: "expired" },
            { guard: ({ context }) => waiting(context) },
            // a closed part, or one whose own time is up, takes no more answers (the next TICK moves on)
            { guard: ({ context, event }) => isPartClosed(context.session!, context.items.map(i => i.skill), context.session!.index) || partTimeUp(context, event.now) },
            { actions: assign({ dirty: true, session: ({ context, event }) => answered(context.session!, event.itemId, event.value, new Date(event.now)) }) },
          ],
          PART_START: [
            { guard: "runningExpired", target: "expired" },
            { guard: ({ context }) => waiting(context), target: "saving", actions: assign(({ context, event }) => ({ after: "active" as const,
                pendingNavigation: startPartClock(context.session!, context.items[context.session!.index]!.skill, new Date(event.now)) })) },
          ],
          AUTOSAVE: { guard: ({ context }) => context.dirty && context.composingItemId === null, target: "autosaving" },
          GOTO: [
            { guard: ({ context }) => context.composingItemId !== null },
            { guard: "runningExpired", target: "expired" },
            { guard: ({ context, event }) => event.index < 0 || event.index >= context.items.length || event.index === context.session!.index },
            // Speaking without a way back: a step back from a speaking task is ignored, nothing is saved.
            { guard: ({ context, event }) => event.index < context.session!.index && context.items[context.session!.index]!.skill === "speaking" && rulesOf(context.session!).speakingForward },
            // A run like the test day: recordings and speaking tasks only go forward, one part's end is the next one's door.
            { guard: ({ context, event }) => likeExam(context.session!) && (waiting(context) ||
                (event.index < context.session!.index && runsByItself(context.items[context.session!.index]!.skill))) },
            // A closed part (section lock) is never entered again: the event is ignored, nothing is saved.
            { guard: ({ context, event }) => isPartClosed(context.session!, context.items.map(i => i.skill), event.index) },
            { target: "saving", actions: assign(({ context, event }) => ({ after: "active" as const,
                pendingNavigation: withPartClock(navigateTo(context.session!, event.index, context.items.map(i => i.skill), sectionLockOf(context.session!), new Date(event.now)), context.items, new Date(event.now)) })) },
          ],
          TICK: [
            { guard: "runningExpired", target: "expired" },
            // TZ-EXAM-07: the current part's own time ran out → "submit" finishes; otherwise the part closes and the
            // attempt moves on to the next open part (saved first), or, with none left, only finishing remains.
            { guard: ({ context, event }) => partTimeUp(context, event.now) && rulesOf(context.session!).onExpiry === "submit", target: "finishing",
              actions: assign(({ context, event }) => ({ after: "finished" as const, composingItemId: null, session: finishSession(context.session!, new Date(event.now)) })) },
            { guard: ({ context, event }) => partTimeUp(context, event.now) &&
                expirePart(context.session!, context.items.map(i => i.skill), nextClockOf(context.session!), new Date(event.now)).next,
              target: "saving", actions: assign(({ context, event }) => ({ after: "active" as const, composingItemId: null,
                pendingNavigation: expirePart(context.session!, context.items.map(i => i.skill), nextClockOf(context.session!), new Date(event.now)).session })) },
            { guard: ({ context, event }) => partTimeUp(context, event.now), target: "expired",
              actions: assign(({ context, event }) => ({ composingItemId: null,
                session: expirePart(context.session!, context.items.map(i => i.skill), nextClockOf(context.session!), new Date(event.now)).session })) },
            { actions: assign({ session: ({ context, event }) => {
              const part = context.items[context.session!.index]?.skill;
              const s = withElapsedHighWater(context.session!, event.elapsedMs);
              return part ? withPartHighWater(s, part, new Date(event.now)) : s;
            } }) },
          ],
          REQUEST_FINISH: { guard: ({ context }) => context.composingItemId === null, target: "confirming" },
          AUDIO_PLAYED: [
            { guard: "runningExpired", target: "expired" },
            // While a part runs by itself the learner may be choosing or typing an answer: the count is saved like a draft.
            { guard: ({ context, event }) => likeExam(context.session!) && tryPlay(context, event) !== null, target: "autosaving",
              actions: assign(({ context, event }) => ({ dirty: true, session: tryPlay(context, event)! })) },
            { guard: ({ context, event }) => tryPlay(context, event) !== null, target: "saving",
              actions: assign(({ context, event }) => ({ after: "active" as const, session: tryPlay(context, event)! })) },
          ],
          AUDIO_STATE: [
            { guard: "runningExpired", target: "expired" },
            { guard: ({ context, event }) => (tryAudio(context, event) ?? context.session) !== context.session,
              actions: assign({ dirty: true, session: ({ context, event }) => tryAudio(context, event)! }) },
          ],
          CONSENT: [
            { guard: "runningExpired", target: "expired" },
            { guard: ({ context, event }) => context.session!.voiceConsent !== event.consent && !(event.consent === false &&
                Object.keys(context.session!.voiceReceipts ?? {}).length > 0) ,                       // delete stored clips first
              target: "saving", actions: assign(({ context, event }) => ({ after: "active" as const, session: setVoiceConsent(context.session!, event.consent) })) },
          ],
          VOICE_STORED: [
            { guard: "runningExpired", target: "expired" },
            { guard: ({ context, event }) => tryAttach(context, event) !== null, target: "saving",
              actions: assign(({ context, event }) => ({ after: "active" as const, session: tryAttach(context, event)! })) },
          ],
          VOICE_EPHEMERAL: [
            { guard: "runningExpired", target: "expired" },
            { guard: ({ context, event }) => context.items.find(i => i.id === event.itemId)?.skill === "speaking",
              actions: assign({ dirty: true, session: ({ context, event }) => recordVoiceEvidence(context.session!, event.itemId, true, new Date(event.now)) }) },
          ],
          VOICE_REMOVED: [
            { guard: "runningExpired", target: "expired" },
            { guard: ({ context, event }) => Boolean(context.session!.voiceReceipts?.[event.itemId] || context.session!.voiceRecorded?.[event.itemId]),
              target: "saving", actions: assign(({ context, event }) => ({ after: "active" as const, session: removeVoiceReceipt(context.session!, event.itemId) })) },
          ],
          VOICE_UNVERIFIED: { guard: ({ context, event }) => Boolean(context.session!.voiceReceipts?.[event.itemId]), target: "saving",
            actions: assign(({ context, event }) => ({ after: "active" as const, session: removeVoiceReceipt(context.session!, event.itemId) })) },
        },
      },
      autosaving: {
        invoke: {
          src: "persist",
          input: ({ context }) => ({ session: context.session!, revision: context.revision, skills: context.skills }),
          onDone: { target: "active", actions: assign(({ context, event }) => ({ revision: event.output.revision, autosaveError: null,
            dirty: context.session !== event.output.session })) },        // typed again while saving → still dirty
          onError: { target: "active", actions: assign({ autosaveError: ({ event }) => codeOf(event.error) }) },
        },
        on: {                                                            // typing never blocks; navigation waits for the save
          COMPOSE_START: {
            guard: ({ context, event }) => context.composingItemId === null &&
              context.items[context.session!.index]?.id === event.itemId &&
              context.items[context.session!.index]?.skill === "writing",
            actions: assign({ composingItemId: ({ event }) => event.itemId }),
          },
          COMPOSE_END: [
            { guard: "runningExpired", target: "expired", actions: assign({ composingItemId: null }) },
            { guard: ({ context, event }) => context.composingItemId === event.itemId,
              actions: assign(({ context, event }) => ({ composingItemId: null, dirty: true,
                session: answered(context.session!, event.itemId, event.value, new Date(event.now)) })) },
          ],
          ANSWER: [
            { guard: ({ context }) => context.composingItemId !== null },
            { guard: "runningExpired" },
            { actions: assign({ dirty: true, session: ({ context, event }) => answered(context.session!, event.itemId, event.value, new Date(event.now)) }) },
          ],
          AUDIO_STATE: [
            { guard: "runningExpired" },
            { guard: ({ context, event }) => (tryAudio(context, event) ?? context.session) !== context.session,
              actions: assign({ dirty: true, session: ({ context, event }) => tryAudio(context, event)! }) },
          ],
        },
      },
      confirming: {
        on: {
          CANCEL_FINISH: "active",
          CONFIRM_FINISH: { target: "finishing", actions: assign(({ context, event }) => ({ after: "finished" as const,
            session: finishSession(context.session!, new Date(event.now)) })) },
        },
      },
      expired: {
        on: {
          CONFIRM_FINISH: { target: "finishing", actions: assign(({ context, event }) => ({ after: "finished" as const,
            session: finishSession(context.session!, new Date(event.now)) })) },
        },
      },
      finished: { on: {
        NEW_REHEARSAL: "clearing",
        // finished results must not show a recording that no longer verifies; the finished checkpoint itself is not rewritten
        VOICE_UNVERIFIED: { actions: assign({ session: ({ context, event }) => removeVoiceReceipt(context.session!, event.itemId) }) },
      } },
      clearing: {
        invoke: {
          src: "clear", input: ({ context }) => ({ revision: context.revision, sessionId: context.session?.sessionId ?? null }),
          onDone: { target: "setup", actions: assign({ session: null, items: [], skills: null, revision: 0, error: null, dirty: false, composingItemId: null, pendingNavigation: null }) },
          onError: { target: "finished", actions: assign({ error: ({ event }) => codeOf(event.error) }) },
        },
      },
    },
  });
}
