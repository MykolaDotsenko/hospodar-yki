import { Fragment, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { createActor, type SnapshotFrom } from "xstate";
import { examKinds, reviewNote, sourceReview } from "@hospodar/domain";
import { answerGroups, taskPinOf, tasksUnknown, remainingSeconds, scoreAttempt, audioStateOf, type RecordingObservation, type RecordingProblemState, PRACTICE_LIMITS_MINUTES, type ExamItem, type ExamSession, type ExamSkill, type SpeakingReceipt, voiceEvidenceOf, localDate, preferredBlueprint, repeatedSkills, retestPlan, setStatuses, usesUpRetest, speakingWindows, devicesPending, type DeviceResults } from "@hospodar/domain";
import { createExamMachine } from "../exam/examMachine.ts";
import { audioSecondsFor, audioUrlFor, examBlueprints, examContentVersion, exampleAnswerFor, itemsFor, modelAnswersFor, setSizeOf } from "../content/exam.ts";
import type { SetSize } from "../content/examSets.ts";
import { ExamTalk } from "./ExamTalk.tsx";
import { AnswerField, ChoiceField } from "./ExamAnswer.tsx";
import { ExamRun } from "./ExamRun.tsx";
import { CriteriaLook } from "../ui/CriteriaLook.tsx";
import { durationFi } from "../ui/formatFi.ts";
import type { ExamHistoryRecord, ExamRepository } from "../storage/examRepository.ts";
import type { VoiceStore } from "../storage/voiceStore.ts";
import { ExamVoice, useVerifiedClip } from "./ExamVoice.tsx";
import { ExamFidelity } from "./ExamFidelity.tsx";
import { countUk, dateUk, daysBetween, daysUk } from "../ui/formatUk.ts";
import { ExamDeviceCheck } from "./ExamDeviceCheck.tsx";
import { ThresholdRoute } from "../ui/MissionChrome.tsx";
import { TaskAudio } from "../ui/TaskAudio.tsx";
import { TextCheck } from "../ui/TextCheck.tsx";
import { examReviewNotes, reviewSourceOf } from "../content/examReview.ts";
import { ExamSourceReview } from "./ExamReview.tsx";
import { recordingNextTimeUk, recordingProblemUk, useRecordingProblem } from "../ui/recording.ts";
import { backToRow } from "../ui/stepStart.ts";
import { examProfileFile, examProfiles, pinOf, profileById } from "../content/examProfiles.ts";
import { endsPart, examProfileHash, isPartClosed, partRemainingSeconds, PART_MINUTES_OPTIONS, playsUsed, PRACTICE_TEST_SEEN_ON, RUN_MINUTES, profileAvailability, resolveExamRules, ruleValueUk, PRACTICE_PLAY_OPTIONS, type ExamProfile, type ExamRules, type PracticeChoices } from "@hospodar/domain";
import { examInstructions, type ExamInstructions } from "@hospodar/domain";
import { InstructionsAgain, InstructionsMeaning, InstructionsScreen } from "./ExamInstructions.tsx";
import { ExamLook } from "./ExamLook.tsx";
import { ExamHistoryList, SKILL_UK } from "./ExamHistoryList.tsx";
import { ExamCoverage } from "./ExamCoverage.tsx";
import { HumanReview, RaterNoteView, levelUk } from "./HumanReview.tsx";
import { OwnSpeechText } from "../ui/OwnSpeechText.tsx";
import { HelperRequest } from "../ui/HelperRequest.tsx";
import { ExamKeyboardCheck } from "./ExamKeyboardCheck.tsx";
import { ExamFormats } from "./ExamFormats.tsx";
import { checkPoints, ExamReport, lookPoints, OwnCheck } from "./ExamReport.tsx";
import { readyFormats } from "../content/simulation.ts";
import { backFrom, inRunOrder, examReport, ownMarksOf, withOwnMark, type OwnMarks, type RaterReview } from "@hospodar/domain";
import { YkiAudioGuide } from "./YkiAudioGuide.tsx";
import { debouncedSave } from "../ui/leaveFlush.ts";
import { examLabelOf } from "../content/examLabels.ts";

/** The Finnish instructions of an attempt, or of the choices on the set-up screen: the same data gives the same sentences. */
const instructionsOf = (items: readonly ExamItem[], profile: ExamProfile | null, choices: PracticeChoices | null, minutes: number): ExamInstructions =>
  examInstructions({ items: choices?.likeExam ? inRunOrder(items) : items, rules: resolveExamRules(profile, choices), minutes, windows: speakingWindows(profile) });

/** EXAM practice rehearsal UI. Neutral, Finnish instructions, no learning cues, hints or feedback before a durable finish. */
const SKILL_FI: Record<ExamItem["skill"], string> = { reading: "Tekstin ymmärtäminen", listening: "Puheen ymmärtäminen", writing: "Kirjoittaminen", speaking: "Puhuminen" };
/** R11-13: why a listening answer was not counted (after finish, in the results). */
const UNHEARD_UK: Record<RecordingProblemState, string> = {
  unsupported: "браузер на цьому пристрої не відтворює формат запису",
  offline_missing: "не було мережі, а запис не збережений на пристрої",
  failed: "запис не завантажився",
};
const WORDS = ["слово", "слова", "слів"] as const;
const wordsIn = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
const newId = () => "sess-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
type Machine = ReturnType<typeof createExamMachine>;

export function ExamScreen({ repository, voiceStore, onHome, onImprove, onWords, onFocus, instructions = false, onInstructions, preset, onPrep }: { repository: ExamRepository; voiceStore: VoiceStore; onHome: () => void; /** From the results: the exercise that trains a weak spot, opened from its exam part. */
  onImprove?: (skill: ExamSkill, kinds: readonly string[]) => void;
  /** After the finish: the ready set «Слова завдань та інструкцій». */
  onWords?: () => void;
  /** The Finnish instructions between the set-up and the start are a step of the app's history: Back returns to the set-up. */
  instructions?: boolean; onInstructions?: (open: boolean) => void;
  /** Opened from «Підготовка до YKI»: the parts already ticked in the set-up (the learner may change them) and the way back. */
  preset?: readonly ExamSkill[]; onPrep?: () => void;
  /** Focused mode (TZ-EXAM-17): true while an attempt is open, so the app hides its own navigation. */
  onFocus?: (on: boolean) => void }) {
  const actor = useMemo(() => createActor(createExamMachine(repository, itemsFor, examBlueprints.map(b => b.id), examContentVersion, voiceStore)), [repository, voiceStore]);
  const [snap, setSnap] = useState<SnapshotFrom<Machine>>(() => actor.getSnapshot());
  useEffect(() => { const sub = actor.subscribe(setSnap); actor.start(); return () => { sub.unsubscribe(); actor.stop(); }; }, [actor]);
  const { session, items, error } = snap.context;
  const heading = useRef<HTMLHeadingElement>(null);
  const notice = useRef<HTMLDivElement>(null), finishButton = useRef<HTMLButtonElement>(null);
  // Where the learner is: a task, the finish question, the end of time, the results. Only arriving somewhere new moves
  // the focus. Saving in between (active ⇄ saving ⇄ autosaving) is the same place: taking the focus then stopped the
  // typing in a writing task after every thinking pause and threw a long reading task back to its top after a choice.
  const place = snap.matches("finished") || snap.matches("clearing") ? "finished"
    : snap.matches("confirming") || snap.matches("expired") || snap.matches("setup") || snap.matches("loading") ? String(snap.value)
    : `task-${session?.index}`;
  const cameFrom = useRef(place), talking = useRef(false);
  useEffect(() => {
    const from = cameFrom.current; cameFrom.current = place;
    if (session?.practiceChoices?.likeExam && place.startsWith("task-")) return;   // ExamRun starts every page itself
    if (talking.current && place.startsWith("task-")) return;             // a running conversation moves on by itself: the learner stays at its controls
    // «Jatka» closes the finish question: back to the button that asked it, like any dialog
    if (from === "confirming" && place.startsWith("task-") && finishButton.current && !finishButton.current.disabled) finishButton.current.focus();
    else (notice.current ?? heading.current)?.focus();                    // the question or the notice itself, else the heading
  }, [place]);
  const [, force] = useState(0);
  // R11-13: what the device did with each recording of this attempt. Kept here and handed to the machine whenever it is
  // ready for it (a `playing` event can arrive while the counted play is still being saved), so no observation is lost.
  const observed = useRef<{ sessionId: string | null; states: Record<string, RecordingObservation> }>({ sessionId: null, states: {} });
  const [observedTick, setObservedTick] = useState(0);
  const observe = (sourceId: string, state: RecordingObservation) => {
    const id = snap.context.session?.sessionId ?? null;
    if (observed.current.sessionId !== id) observed.current = { sessionId: id, states: {} };
    const known = observed.current.states[sourceId];
    if (known === "heard" || known === state) return;
    observed.current.states[sourceId] = state;
    setObservedTick(t => t + 1);
  };
  useEffect(() => {
    if (!session || session.finishedAt || observed.current.sessionId !== session.sessionId || !(snap.matches("active") || snap.matches("autosaving"))) return;
    for (const [sourceId, state] of Object.entries(observed.current.states)) {
      const stored = audioStateOf(session, sourceId);
      if (stored !== "heard" && stored !== state) actor.send({ type: "AUDIO_STATE", sourceId, state, now: Date.now() });
    }
  }, [actor, snap, session, observedTick]);
  useEffect(() => {                                                       // practice clock: observe elapsed time once per second
    if (!snap.matches("active") || !session || (!session.timeLimitMinutes && !Object.keys(session.practiceChoices?.partMinutes ?? {}).length && !session.partClock)) return;
    const t = setInterval(() => { actor.send({ type: "TICK", now: Date.now(), elapsedMs: Date.now() - Date.parse(session.startedAt) }); force(x => x + 1); }, 1000);
    return () => clearInterval(t);
  }, [actor, snap, session]);
  useEffect(() => {                                                       // draft autosave: 1.2 s after the last keystroke, never blocks typing
    if (!snap.context.dirty || snap.context.composingItemId || !snap.matches("active")) return;
    return debouncedSave(() => actor.send({ type: "AUTOSAVE" }), 1200);   // or at once when the page is hidden or closed
  }, [actor, snap]);
  const [recording, setRecording] = useState(false);
  const pruned = useRef<string | null>(null);
  useEffect(() => {                                                       // once per resumed session: drop clips no receipt points to
    if (!session || session.finishedAt || pruned.current === session.sessionId || !snap.matches("active")) return;
    pruned.current = session.sessionId;
    void voiceStore.pruneSession(session.sessionId, Object.values(session.voiceReceipts ?? {}).map(r => r.storageKey)).catch(() => {});
  }, [snap, session, voiceStore]);
  // EXAM-10: an attempt found unfinished on opening is an interrupted rehearsal that continues — never "failed".
  const resumed = useRef<{ sessionId: string; index: number } | null | undefined>(undefined);
  if (resumed.current === undefined && !snap.matches("loading")) {
    resumed.current = session && !session.finishedAt && !snap.matches("setup") ? { sessionId: session.sessionId, index: session.index } : null;
  }
  const inAttempt = !!session && !session.finishedAt && !snap.matches("setup") && !snap.matches("loading") && !snap.matches("finished") && !snap.matches("clearing");
  useEffect(() => { onFocus?.(inAttempt); }, [onFocus, inAttempt]);
  useEffect(() => () => onFocus?.(false), [onFocus]);
  const busy = snap.matches("saving") || snap.matches("finishing") || snap.matches("clearing") || snap.matches("loading");
  const navBusy = busy || snap.matches("autosaving") || recording || snap.context.composingItemId !== null;

  if (snap.matches("loading")) return <section className="panel exam" aria-busy="true"><p lang="fi">Ladataan…</p></section>;
  if (snap.matches("setup")) return <ExamSetup error={error} repository={repository} preset={preset} onPrep={onPrep} instructions={instructions} onInstructions={open => onInstructions?.(open)} onStart={(blueprintId, minutes, skills, profile, practiceChoices) => actor.send({ type: "START", blueprintId, minutes, skills, now: Date.now(), sessionId: newId(), profile: pinOf(profile), practiceChoices })} onHome={onHome} />;

  if (snap.matches("finished") || snap.matches("clearing")) return <ExamResults items={items} session={session!} repository={repository} voiceStore={voiceStore} heading={heading}
    error={error} busy={busy} onImprove={onImprove} onWords={onWords} onHome={onHome} onNew={() => actor.send({ type: "NEW_REHEARSAL" })} onUnverified={itemId => actor.send({ type: "VOICE_UNVERIFIED", itemId })} />;

  const item = items[session!.index]!;
  const answer = session!.answers[item.id] ?? "";
  const left = remainingSeconds(session!, new Date());
  const go = (index: number) => actor.send({ type: "GOTO", index, now: Date.now() });
  const set = (value: string) => {
    actor.send({ type: "ANSWER", itemId: item.id, value, now: Date.now() });
    // A choice is one tap, not typing: it is saved at once instead of after the 1.2 s typing pause, so closing the tab
    // or the phone dying right after the tap never loses it (EXAM-10, C-04). A tap while that save runs waits for the pause.
    if (item.kind === "choice" || item.kind === "boolean") actor.send({ type: "AUTOSAVE" });
  };
  const unanswered = items.filter(x => !(session!.answers[x.id] ?? "").trim() && !voiceEvidenceOf(session!, x.id)).length;
  const pinned = profileById(session!.profileId);
  const subtests = items.map(x => x.skill).filter((k, i, a) => a.indexOf(k) === i);         // order of this session
  const parts = items.map(x => x.skill);                                                     // TZ-EXAM-08: the part of every item
  const changed = pinned && session!.profileHash && examProfileHash(pinned) !== session!.profileHash;
  const rules = resolveExamRules(pinned, session!.practiceChoices);       // the rules this attempt runs by, each with its status
  const partLeft = partRemainingSeconds(session!, item.skill, (rules.partMinutes as Record<string, number | undefined>)[item.skill], new Date());   // TZ-EXAM-07
  const partEnded = (session!.closedParts ?? []).find(p => p !== item.skill && session!.partClock?.[p] &&
    partRemainingSeconds(session!, p, (rules.partMinutes as Record<string, number | undefined>)[p], new Date()) === 0);
  const trouble = (<>
    {changed && <p className="muted" data-system-notice lang="uk">Профіль оновився після початку цієї спроби; вона лишається на версії, з якою почалася.</p>}
    {snap.context.autosaveError && <p className="feedback error" role="alert" data-system-notice lang="uk">Чернетку НЕ збережено ({snap.context.autosaveError}). Наступний перехід спробує ще раз — не закривай вкладку.</p>}
    {snap.matches("saveError") && (
      <div className="feedback error" role="alert" data-system-notice lang="uk"><p>НЕ збережено ({error}). Твоя відповідь лишилася тут.</p>
        <button type="button" className="btn" onClick={() => actor.send({ type: "RETRY" })}>Спробувати ще раз</button></div>
    )}
  </>);
  const guide = instructionsOf(items, pinned, session!.practiceChoices ?? null, session!.timeLimitMinutes ?? 0);
  if (rules.likeExam && !snap.matches("expired") && !snap.matches("confirming")) return (
    <ExamRun items={items} session={session!} revision={snap.context.revision} saving={busy || snap.matches("saveError")} ready={snap.matches("active") && snap.context.composingItemId === null} dirty={snap.context.dirty}
      rules={rules} rulesList={<ExamRulesList rules={rules} />} profile={pinned} instructions={guide} voiceStore={voiceStore} send={e => actor.send(e)} observe={observe} onTalking={on => { talking.current = on; setRecording(on); }} onHome={onHome}
      resumed={!!resumed.current && resumed.current.sessionId === session!.sessionId && resumed.current.index === session!.index}
      changed={<Resumed dropped={snap.context.dropped.length} unknown={tasksUnknown(session!, items)} />}>{trouble}</ExamRun>
  );
  return (
    <section className="panel exam" aria-labelledby="ex-item" translate="no" data-exam-attempt lang="fi">
      <div className="exam-bar">
        <span className="pill">{snap.context.skills ? `Osakoeharjoitus: ${snap.context.skills.map(k => SKILL_FI[k]).join(", ")}` : "Harjoituskoe"} · epävirallinen</span>
        <span className="pill" data-testid="exam-profile">Profiili: {pinned?.title_fi ?? "Harjoitus"}</span>
        <span aria-live="polite">Tehtävä {session!.index + 1} / {items.length}</span>
        {left !== null && <span className="pill" aria-live="off">Harjoitusaika {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</span>}
        {partLeft !== null && <span className="pill" aria-live="off" data-testid="part-time">Osan aika {Math.floor(partLeft / 60)}:{String(partLeft % 60).padStart(2, "0")}</span>}
      </div>
      <ThresholdRoute steps={subtests.map(k => SKILL_FI[k])} current={subtests.indexOf(item.skill)} accent="exam" label="Osakokeet" />
      <h1 id="ex-item" ref={heading} tabIndex={-1} lang="fi">{SKILL_FI[item.skill]}</h1>
      {resumed.current && resumed.current.sessionId === session!.sessionId && resumed.current.index === session!.index &&
        <Resumed dropped={snap.context.dropped.length} unknown={tasksUnknown(session!, items)} />}
      {partEnded && parts.indexOf(item.skill) === session!.index && <p className="exam-resumed" role="status" lang="fi" data-testid="part-ended">Osan {SKILL_FI[partEnded]} aika päättyi. Osaan ei voi enää palata.</p>}
      <InstructionsAgain data={guide} skill={item.skill} />
      <ExamRulesList rules={rules} />
      {snap.matches("expired") ? (
        <div role="alert" className="exam-notice" ref={notice} tabIndex={-1}>
          <p lang="fi">{left === 0 || left === null && !partEnded && partLeft !== 0 ? "Harjoitusaika päättyi." : "Viimeisen osan aika päättyi."} Vastauksia ei voi enää muuttaa.</p>
          <div className="actions"><button type="button" className="btn" onClick={() => actor.send({ type: "CONFIRM_FINISH", now: Date.now() })}>Lopeta ja näytä tulokset</button></div>
        </div>
      ) : snap.matches("confirming") ? (
        <div role="alertdialog" aria-labelledby="ex-confirm" className="exam-notice" ref={notice} tabIndex={-1}>
          {rules.reviewScreen && (                                        // review screen before finishing (navigation.review_screen)
            <>
              <h2 lang="fi">Tarkista vastauksesi</h2>
              <ol className="exam-review" lang="fi" data-testid="exam-review">
                {items.map((x, i) => {
                  const done = !!(session!.answers[x.id] ?? "").trim() || !!voiceEvidenceOf(session!, x.id);
                  return <li key={x.id}>Tehtävä {i + 1} · {SKILL_FI[x.skill]}: <strong>{done ? "vastattu" : "vastaamatta"}</strong>
                    {backFrom(rules, item.skill) && i !== session!.index && !isPartClosed(session!, parts, i) && <> <button type="button" className="btn secondary"
                      onClick={() => { actor.send({ type: "CANCEL_FINISH" }); go(i); }}>Siirry tehtävään {i + 1}</button></>}</li>;
                })}
              </ol>
            </>
          )}
          <p id="ex-confirm" lang="fi">Haluatko lopettaa? Vastaamatta: {unanswered}.</p>
          <div className="actions">
            <button type="button" className="btn" onClick={() => actor.send({ type: "CONFIRM_FINISH", now: Date.now() })}>Lopeta koe</button>
            <button type="button" className="btn secondary" onClick={() => actor.send({ type: "CANCEL_FINISH" })}>Jatka</button>
          </div>
        </div>
      ) : (
        <>
          {item.line ? <>
            {/* One conversation, one component: it goes on from turn to turn (key = the conversation, not the turn). */}
            <ExamTalk key={`talk-${item.sourceId}`} turns={items.filter(i => i.sourceId === item.sourceId)} item={item} session={session!} revision={snap.context.revision}
              voiceStore={voiceStore} windows={speakingWindows(pinned, item)} send={e => actor.send(e)} ready={snap.matches("active")}
              onTalking={on => { talking.current = on; setRecording(on); }} onNext={() => go(session!.index + 1)} />
            <details key={`typed-${item.id}`} className="why" open={answer.trim() !== "" || undefined}>
              <summary>Kirjoita vastaus, jos et voi nauhoittaa</summary>
              <AnswerField item={item} answer={answer} onAnswer={set} rules={rules} disabled={busy || snap.matches("saveError")} label="Vastauksesi" />
            </details>
          </> : <ExamItemView key={item.id} item={item} answer={answer} onAnswer={set} rules={rules}
            playsLeft={rules.playsAllowed === "unlimited" ? null : Math.max(0, rules.playsAllowed - playsUsed(session!, item.sourceId))}
            onPlayed={() => actor.send({ type: "AUDIO_PLAYED", sourceId: item.sourceId, allowed: rules.playsAllowed, now: Date.now() })}
            onAudioState={state => observe(item.sourceId, state)}
            onComposeStart={() => actor.send({ type: "COMPOSE_START", itemId: item.id })}
            onComposeEnd={value => actor.send({ type: "COMPOSE_END", itemId: item.id, value, now: Date.now() })}
            disabled={busy || snap.matches("saveError")} />}
          {/* One recorder per task: a dialogue has several speaking tasks in a row, and a page-only clip, a notice or a
              running preparation countdown of one turn must never show up under the next (key = remount). */}
          {item.skill === "speaking" && !item.line && <ExamVoice key={`voice-${item.id}`} item={item} session={session!} revision={snap.context.revision} voiceStore={voiceStore} windows={speakingWindows(pinned, item)}
            send={e => actor.send(e)} disabled={busy || snap.matches("autosaving")} onRecording={setRecording} />}
        </>
      )}
      <p className="muted exam-save" aria-live="polite">{snap.context.composingItemId ? "Syöttö kesken — viimeistele teksti ennen tallennusta." : snap.matches("saving") ? "Tallennetaan siirtymää…" : snap.matches("saveError") ? "Tallennus epäonnistui." : snap.matches("autosaving") ? "Tallennetaan luonnosta…" : snap.context.dirty ? "Luonnos tallentuu pian." : "Tallennettu."}</p>
      {trouble}
      {rules.sectionLock && endsPart(parts, session!.index) && (snap.matches("active") || snap.matches("autosaving")) && (
        <p className="muted" lang="fi" data-testid="part-lock-note">Kun siirryt seuraavaan osaan, tähän osaan ({SKILL_FI[item.skill]}) ei voi enää palata.</p>
      )}
      {(snap.matches("active") || snap.matches("saving") || snap.matches("saveError") || snap.matches("autosaving")) && (
        <div className="actions">
          {backFrom(rules, item.skill) && <button type="button" className="btn secondary" disabled={navBusy || session!.index === 0 || isPartClosed(session!, parts, session!.index - 1)} onClick={() => go(session!.index - 1)}>Edellinen</button>}
          {session!.index < items.length - 1
            ? <button type="button" className="btn" disabled={navBusy} onClick={() => go(session!.index + 1)}>{busy ? "Tallennetaan…" : "Seuraava"}</button>
            : <button type="button" className="btn" ref={finishButton} disabled={navBusy} onClick={() => actor.send({ type: "REQUEST_FINISH" })}>Lopeta koe</button>}
          {/* Focused mode has no app navigation: this is the way out. Everything is already saved; the attempt resumes later (EXAM-10). */}
          <button type="button" className="btn secondary" disabled={navBusy || snap.context.dirty} onClick={onHome}>Keskeytä ja jatka myöhemmin</button>
        </div>
      )}
    </section>
  );
}

function ExamItemView({ item, answer, onAnswer, onComposeStart, onComposeEnd, disabled, rules, playsLeft, onPlayed, onAudioState }: {
  item: ExamItem; answer: string; onAnswer: (v: string) => void; rules: ExamRules; playsLeft: number | null; onPlayed: () => void;
  /** R11-13: the recording sounded on this device, or a problem was shown under its player. */
  onAudioState?: (state: RecordingObservation) => void;
  onComposeStart: () => void; onComposeEnd: (v: string) => void; disabled: boolean;
}) {
  const audio = item.skill === "listening" ? audioUrlFor(item.audioPath) : null;
  const seconds = audio ? audioSecondsFor(item.sourceId) : null;
  return (
    <div className="exam-item">
      {item.passage && <><h2 lang="fi">{item.heading}</h2><div className="exam-passage" lang="fi">{item.passage.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}</div></>}
      {item.skill === "listening" && (
        <div className="exam-audio">
          {/* Media rules: no speed aid in the exam (not an OPH-verified feature); any change goes back to 1×. */}
          {!audio ? <p lang="fi">Äänitettä ei löydy.</p>
            : rules.playsAllowed === "unlimited" && rules.pauseSeek ? <TaskAudio context="exam" src={audio} label={`Äänite: ${item.heading ?? ""}`}
                onStarted={() => onAudioState?.("heard")} onProblem={p => { if (p) onAudioState?.(p); }} />
            : <CountedAudio src={audio} label={`Äänite: ${item.heading ?? ""}`} playsLeft={playsLeft} pauseAllowed={rules.pauseSeek} disabled={disabled} onPlayed={onPlayed} onAudioState={onAudioState} />}
          {/* The player loads nothing ahead (media rule 1) and so reads «0:00 / 0:00» until played: say the length here. */}
          <p className="muted" lang="fi">{seconds !== null && <><span data-testid="exam-audio-length">Äänitteen kesto {durationFi(seconds)}</span> · </>}
            {rules.playsAllowed === "unlimited" ? "Kuuntelukertoja ei rajoiteta" : `Kuuntelukertoja: ${rules.playsAllowed}`}
            {rules.rules.find(r => r.parameter === "listening.plays_allowed")!.status === "practice" ? " · harjoitussääntö (virallista 2027-sääntöä ei ole vahvistettu)." : "."}</p>
        </div>
      )}
      {item.options ? (
        <ChoiceField item={item} answer={answer} onAnswer={onAnswer} disabled={disabled} />
      ) : (
        <>
          <p className="exam-prompt" lang="fi">{item.prompt}</p>
          <AnswerField item={item} answer={answer} onAnswer={onAnswer} rules={rules} disabled={disabled} onComposeStart={onComposeStart} onComposeEnd={onComposeEnd}
            label={item.skill === "speaking" ? "Kirjoita puheenvuorosi suunnitelma (puhetta ei arvioida automaattisesti)" : "Vastauksesi"} />
        </>
      )}
    </div>
  );
}

/** An interrupted attempt goes on (EXAM-10); what an update in between did to its answers is said at once (UC-09, examPin.ts). */
const Resumed = ({ dropped, unknown }: { dropped: number; unknown: boolean }) => (
  <p className="exam-resumed" role="status" lang="fi">Jatkat keskeytynyttä harjoitusta. Vastauksesi on tallennettu.
    {dropped > 0 && <> {dropped === 1 ? "Yksi tehtävä on muuttunut tauon aikana, joten sen vanha vastaus on poistettu." : `Tauon aikana ${dropped} tehtävää on muuttunut, joten niiden vanhat vastaukset on poistettu.`}</>}
    {unknown && <> Harjoitus on aloitettu sovelluksen vanhemmassa versiossa. Tarkista vastauksesi, jos voit palata niihin.</>}</p>
);

const RESULTS_OPEN = 15;
/**
 * The results (EXAM-09, EXAM-PILLAR-06, TZ-EXAM-16/19, AC-20): points per part, weak spots, what to improve; then the
 * day of the re-check; then every answer with its key, its place in the text or recording and, for answers without a key,
 * the learner's own check. Review happens on other material: exam tasks never appear in LEARN.
 */
function ExamResults({ items, session, repository, voiceStore, heading, error, busy, onImprove, onWords, onHome, onNew, onUnverified }: { items: ExamItem[]; session: ExamSession; repository: ExamRepository; voiceStore: VoiceStore;
  heading: RefObject<HTMLHeadingElement | null>; error: string | null; busy: boolean; onImprove?: (skill: ExamSkill, kinds: readonly string[]) => void; onWords?: () => void; onHome: () => void; onNew: () => void; onUnverified: (itemId: string) => void }) {
  const r = useMemo(() => scoreAttempt(items, session), [items, session]);
  const dropped = new Set((taskPinOf(session)?.dropped ?? []).filter(id => !(session.answers[id] ?? "").trim() && items.some(i => i.id === id)));
  const used = profileById(session.profileId);
  const newRehearsal = useRef<HTMLButtonElement>(null);
  const [history, setHistory] = useState<ExamHistoryRecord[] | null>(null);
  const [marks, setMarks] = useState<OwnMarks>({}), [marksError, setMarksError] = useState<string | null>(null);
  const [review, setReview] = useState<RaterReview | null>(null);
  const saves = useRef(Promise.resolve());
  useEffect(() => { repository.history().then(h => { const own = h.find(x => x.sessionId === session.sessionId); setHistory(h); setMarks(ownMarksOf(own?.ownMarks)); setReview(own?.raterReview ?? null); }, () => setHistory([])); }, [repository, session.sessionId]);
  const mark = (key: string, total: number) => (index: number, value: boolean) => {
    const next = withOwnMark(marks, key, total, index, value);
    setMarks(next);
    // one save at a time: a second mark never meets the readback of the first
    saves.current = saves.current.then(() => repository.saveOwnMarks(session.sessionId, next, examReport(items, session, r.details, next).counts)).then(() => setMarksError(null), (e: unknown) => setMarksError((e as { code?: string }).code ?? "SAVE_FAILED"));
  };
  const report = useMemo(() => examReport(items, session, r.details, marks, session.practiceChoices?.partMinutes), [items, session, r, marks]);
  const kinds = useMemo(() => (["reading", "listening"] as const).map(skill => ({ skill, rows: examKinds(items, r.details, examLabelOf, skill) })), [items, r]);
  const human = Object.fromEntries((["writing", "speaking"] as const).map(k => [k, (review?.items ?? []).flatMap(n => n.level && items.find(i => i.id === n.id)?.skill === k ? [levelUk(n.level)] : [])]));
  const plan = history ? retestPlan(history, examBlueprints.map(b => b.id), localDate(), setSizeOf) : null;
  const titleOf = (id: string | null | undefined) => examBlueprints.find(b => b.id === id)?.title_uk ?? "";
  // A large set has some forty answers: each part is a closed row, so the points, the weak spots and the advice stay near.
  const [open, setOpen] = useState<readonly ExamSkill[]>(() => items.length <= RESULTS_OPEN ? items.map(i => i.skill) : []);
  const groups = useRef(new Map<ExamSkill, HTMLElement>());
  const [target, setTarget] = useState<ExamSkill | null>(null);
  useEffect(() => {
    if (!target) return;
    const el = groups.current.get(target)?.querySelector<HTMLElement>("[data-testid=own-check]");
    el?.closest("li")?.scrollIntoView({ block: "start" }); el?.querySelector("input")?.focus({ preventScroll: true });
    setTarget(null);
  }, [target]);
  const check = (skill: ExamSkill) => { setOpen(o => o.includes(skill) ? o : [...o, skill]); setTarget(skill); };
  return (
    <section className="panel exam" aria-labelledby="ex-res">
      <p className="eyebrow">03 · Симуляція YKI · <span lang="fi">harjoituskoe</span></p>
      <h1 id="ex-res" ref={heading} tabIndex={-1}><span lang="fi">Tulokset</span> · Результати</h1>
      <RecheckDue repository={repository} onJump={() => { newRehearsal.current?.scrollIntoView({ block: "center" }); newRehearsal.current?.focus(); }} />
      <ExamReport report={report} kinds={kinds} human={human} onCheck={check} onImprove={onImprove} problems={[...new Set(r.details.flatMap(d => d.problem ? [d.problem] : []))]}>
        {plan?.retestOn && !plan.noneLeft && <p data-testid="exam-next-retest">Повторна перевірка на незнайомому наборі ({titleOf(plan.unseenBlueprint)}) — з {uaDate(plan.retestOn)}, через 14 днів.</p>}
        {plan?.noneLeft && <p className="muted" data-testid="exam-next-retest">Незнайомих наборів для цих навичок більше немає; повторна симуляція покаже знайомі завдання.</p>}
      </ExamReport>
      <h2>Відповіді по завданнях</h2>
      {r.details.some(d => d.status === "unheard") && <p className="muted" data-testid="exam-unheard-note">Не враховано — відповіді на аудіювання, коли запис на цьому пристрої так і не прозвучав. Без прослуховування вони не показують розуміння, тому не входять у бали; ключ нижче — для розбору.</p>}
      {r.details.some(d => d.status === "changed") && <p className="muted" data-testid="exam-changed-note">Після цієї симуляції деякі питання оновлено. Твій вибір стосувався давнішого тексту, тому тут його не показано й не враховано. Бали того дня збережено: «Мій прогрес» → «Симуляції».</p>}
      {dropped.size > 0 && <p className="muted" data-testid="exam-dropped-note">Поки симуляція стояла на паузі, деякі питання оновлено. Твій давніший вибір у них прибрано, щоб не показати відповідь, якої не було.</p>}
      {tasksUnknown(session, items) && <p className="muted" data-testid="exam-unknown-note">Цю симуляцію розпочато в давнішій версії застосунку. Якщо відтоді якесь питання змінили, показана тут відповідь на нього може відрізнятися від твоєї.</p>}
      {marksError && <p className="feedback error" role="alert">Твою перевірку не збережено ({marksError}). Вона лишилася на екрані; познач ще раз, щоб спробувати знову.</p>}
      {/* Grouped like the attempt itself: by part, and inside reading/listening by its text or recording, so a learner
          reviewing a mistake knows which part and which text it came from (the points above name the same parts). */}
      {answerGroups(items, r.details).map(g => {
        const productive = g.skill === "writing" || g.skill === "speaking" ? g.skill : null;
        return (
        <details key={g.skill} className="answer-group" data-skill={g.skill} open={open.includes(g.skill)} ref={el => { if (el) groups.current.set(g.skill, el); else groups.current.delete(g.skill); }}
          onToggle={e => { const is = e.currentTarget.open; setOpen(o => is === o.includes(g.skill) ? o : is ? [...o, g.skill] : o.filter(k => k !== g.skill)); }}>
          <summary><h3><span>{SKILL_UK[g.skill]}</span> <span lang="fi" className="muted">· {SKILL_FI[g.skill]}</span></h3></summary>
          {g.sources.map(src => (
            <Fragment key={src.sourceId}>
              {src.heading && <p className="answer-source">{g.skill === "listening" ? "Запис" : g.skill === "reading" ? "Текст" : "Завдання"}: <span lang="fi">{src.heading}</span></p>}
              <ol className="skill-lines">
                {src.details.map(d => {
                  const it = items.find(x => x.id === d.id)!;
                  const shown = (v: string | number | undefined) => it.options && v !== undefined ? (it.kind === "boolean" ? (String(v) === "true" ? "Oikein" : "Väärin") : it.options[Number(v)]) : null;
                  const key = shown(d.correct), mine = d.status === "incorrect" || d.status === "unheard" ? shown(session.answers[d.id]) : null;
                  const points = d.status === "ungraded" ? checkPoints(it) : [];
                  return <li key={d.id}>{it.line && <HeardLine line={it.line} />}<span className="as-written" lang="fi">{it.prompt}</span><br />
                    <strong>{{ correct: "Правильно", incorrect: "Неправильно", ungraded: "Без ключа", unanswered: "Без відповіді", unheard: "Не враховано", changed: "Не враховано" }[d.status]}</strong>
                    {(d.status === "changed" || dropped.has(d.id)) && <> · питання змінилося</>}
                    {d.problem && <> · {UNHEARD_UK[d.problem]}</>}
                    {/* After the submission a wrong answer names the learner's own choice next to the key (a bare key read as «which one did I pick?»). */}
                    {mine && <> · твоя відповідь: <span lang="fi">{mine}</span></>}
                    {key && <> · ключ: <span lang="fi">{key}</span></>}
                    {/* A short open reading or listening answer is not marked; like a key, its authored example follows the learner's own answer. */}
                    {d.status === "ungraded" && (it.skill === "reading" || it.skill === "listening") && exampleAnswerFor(d.id) &&
                      <> · приклад відповіді: <span lang="fi" data-testid="exam-example">{exampleAnswerFor(d.id)}</span></>}
                    {/* Why the key is the key: beside every answer that was not right; a right one has its place in the review below. */}
                    {d.status !== "correct" && d.status !== "changed" && reviewNote(session, examReviewNotes, d.id) &&
                      <><br /><span className="muted" data-testid="exam-why">{reviewNote(session, examReviewNotes, d.id)!.why_uk}</span></>}
                    {/* An open answer (writing, a typed speaking plan, a short reading answer) can be read again after the finish —
                        the learner's own words, never a model or a mark. */}
                    {!it.options && (session.answers[d.id] ?? "").trim() !== "" && (
                      <details className="why own-answer" data-testid="exam-own-text" open={points.length > 0}>
                        <summary>Твоя відповідь · {countUk(wordsIn(session.answers[d.id]!), WORDS)}</summary>
                        <p className="own-answer-text" lang="fi">{session.answers[d.id]}</p>
                      </details>
                    )}
                    {/* The attempt is over: the language of the own text is broken down here, never while it is being written. */}
                    {(it.skill === "writing" || it.skill === "speaking") && (session.answers[d.id] ?? "").trim() !== "" &&
                      <TextCheck id={`check-${d.id}`} testId="exam-text-check" level="h4" title="Розбір мови" text={session.answers[d.id]!} spoken={it.skill === "speaking"} />}
                    {d.voice === "stored" && <StoredVoice id={d.id} receipt={session.voiceReceipts[d.id]!} voiceStore={voiceStore} onUnverified={() => onUnverified(d.id)} />}
                    {(it.skill === "writing" || it.skill === "speaking") && (session.answers[d.id] ?? "").trim() !== "" && <HelperRequest skill={it.skill} prompt={it.prompt} text={session.answers[d.id]!} />}
                    {review?.items.some(n => n.id === d.id) && <RaterNoteView note={review.items.find(n => n.id === d.id)!} review={review} />}
                    {points.length > 0 && <OwnCheck id={d.id} points={points} question={!it.requiredPoints?.length} marks={marks} onMark={mark(d.id, points.length)} />}
                    {modelAnswersFor(d.id).length > 0 && <PossibleAnswer texts={modelAnswersFor(d.id)} />}</li>;
                })}
              </ol>
              {(() => {
                const stored = reviewSourceOf(src.sourceId);
                const review = stored && sourceReview(session, stored, examReviewNotes, src.details.map(d => d.id));
                return review && <ExamSourceReview review={review} heading={src.heading ?? ""}
                  audio={audioUrlFor(items.find(i => i.sourceId === src.sourceId)?.audioPath)} />;
              })()}
            </Fragment>
          ))}
          {productive && g.sources.some(src => src.details.some(d => d.status === "ungraded")) && (<>
            <h4>{productive === "writing" ? "Подивись на свої тексти загалом" : "Послухай або прочитай свої відповіді загалом"}</h4>
            <p className="muted">Орієнтири — за відкритими критеріями рівня 3, переказаними простими словами. Це не оцінка.</p>
            <OwnCheck id={productive} points={lookPoints(productive)} question marks={marks} onMark={mark(productive, lookPoints(productive).length)} />
            <CriteriaLook skill={productive} ask={false} />
          </>)}
        </details>);
      })}
      <InstructionsMeaning data={instructionsOf(items, used, session.practiceChoices ?? null, session.timeLimitMinutes ?? 0)} onWords={onWords} />
      <HumanReview items={items} session={session} voiceStore={voiceStore} review={review} onReview={async next => { await repository.saveRaterReview(session.sessionId, next); setReview(next); }} />
      {error && <p className="feedback error" role="alert">Не вдалося очистити ({error}).</p>}
      {used && <ExamFidelity profile={used} compact />}
      <NewRehearsal busy={busy} buttonRef={newRehearsal} onNew={onNew} onHome={onHome}
        ownTexts={items.filter(i => !i.options && (session.answers[i.id] ?? "").trim() !== "").length}
        ownVoices={items.filter(i => voiceEvidenceOf(session, i.id) === "stored").length}
        packaged={items.some(i => (i.skill === "writing" || i.skill === "speaking") && (session.answers[i.id] ?? "").trim() !== "")} />
    </section>
  );
}

/** After the finish: what the partner said in this turn, to read and to hear again. */
function HeardLine({ line }: { line: NonNullable<ExamItem["line"]> }) {
  const url = audioUrlFor(line.path);
  return (<>
    <span className="answer-source">Співрозмовник: <span lang="fi">”{line.text_fi}”</span></span>
    {url && <TaskAudio context="learn-after" src={url} label="Репліка співрозмовника" />}
  </>);
}
/** One way to answer a writing or speaking task (one for each topic the task offered), shown only after the attempt and only when asked for: never a key. */
function PossibleAnswer({ texts }: { texts: string[] }) {
  return (
    <details className="why" data-testid="exam-model">
      <summary>{texts.length > 1 ? "Можливі відповіді (тема A і тема B)" : "Можлива відповідь"}</summary>
      {texts.map((text, n) => <Fragment key={n}>
        {texts.length > 1 && <h4 lang="fi">Aihe {"AB"[n]}</h4>}
        {text.split(/\n{2,}|\n/).map((p, i) => <p key={i} lang="fi">{p}</p>)}
      </Fragment>)}
      <p className="muted">{texts.length > 1 ? "Це можливі варіанти для кожної з двох тем." : "Це один із можливих варіантів."} Твоя відповідь може бути іншою й теж доброю.</p>
    </details>
  );
}

/**
 * What makes the timed formats like the test day, and where it comes from: only for the parts in hand. What the practice
 * tests of the Finnish National Agency for Education say or show (research/yki/29) is named as theirs, with the day they
 * were looked at; a practice test is not the live test. The rest of the course stands in «Ohjeet».
 */
function RunFacts({ parts }: { parts: readonly ExamSkill[] }) {
  const has = (k: ExamSkill) => parts.includes(k), several = parts.length > 1;
  const times = [has("reading") && `читання ${RUN_MINUTES.reading} хв`, has("listening") && `аудіювання ${RUN_MINUTES.listening}`, has("writing") && `письмо ${RUN_MINUTES.writing}`].filter(Boolean).join(", ");
  const known = [times, has("listening") && "кожен запис вмикаєш ти, він звучить двічі", has("speaking") && "у говорінні назад не повернутися"].filter(Boolean).join("; ");
  return (
    <p className="muted" data-testid="run-facts"><strong>Повна й середня — як на іспиті:</strong> {[several ? "частини починаєш ти, між ними є перерва" : "", has("speaking") ? "говоріння йде саме" : "час іде від початку частини"].filter(Boolean).join("; ")}.
      {known && ` За тренувальними тестами OPH (переглянуто ${dateUk(PRACTICE_TEST_SEEN_ON)}): ${known}.`} {several ? "Порядок частин і час середньої — наші." : "Час середньої — наш."} Це незалежна симуляція, не офіційний YKI.</p>
  );
}

/** What «Ohjeet» leads to: one of the ready formats or the learner's own settings. */
interface Run { blueprint: string; minutes: number; skills: ExamSkill[] | null; profile: ExamProfile; choices: PracticeChoices | null }
function ExamSetup({ error, repository, onStart, onHome, instructions, onInstructions, preset, onPrep }: { preset?: readonly ExamSkill[]; onPrep?: () => void; error: string | null; repository: ExamRepository; instructions: boolean; onInstructions: (open: boolean) => void; onStart: (b: string, m: number, skills: ExamSkill[] | null, profile: ExamProfile, choices: PracticeChoices | null) => void; onHome: () => void }) {
  const [choices, setChoices] = useState<PracticeChoices>({ plays: "unlimited", backAllowed: true, reviewScreen: false, sectionLock: false });
  const [blueprint, setBlueprint] = useState(examBlueprints[0]!.id);
  const now = new Date();
  const [profileId, setProfileId] = useState(examProfiles.find(p => profileAvailability(p, examProfileFile, now).selectable)!.id);
  const profile = profileById(profileId)!;
  const [minutes, setMinutes] = useState(0);
  const all: ExamSkill[] = ["reading", "listening", "writing", "speaking"];
  const [skills, setSkills] = useState<ExamSkill[]>(() => preset?.length ? all.filter(k => preset.includes(k)) : all);
  const [history, setHistory] = useState<ExamHistoryRecord[] | null>(null);
  useEffect(() => { repository.history().then(setHistory, () => setHistory([])); }, [repository]);
  const partial = skills.length > 0 && skills.length < all.length;
  // TZ-EXAM-14/19, EXV-03: offer a set never seen for the chosen skills; a repeat is allowed but always named as one.
  const ids = examBlueprints.map(b => b.id);
  const statuses = history ? setStatuses(history, ids, skills) : [];
  const [picked, setPicked] = useState(false);
  const [openSizes, setOpenSizes] = useState<Partial<Record<SetSize, boolean>>>({});   // what the learner opened or closed; else the chosen size
  useEffect(() => {
    if (!history || picked) return;
    const unseen = preferredBlueprint(history, ids, skills, setSizeOf);
    if (unseen) setBlueprint(unseen);
  }, [history, skills, picked]);   // eslint-disable-line react-hooks/exhaustive-deps
  // The learner's own choice never folds a group: the page would jump under the finger.
  const isOpen = (size: SetSize) => openSizes[size] ?? setSizeOf(blueprint) === size;
  const pick = (id: string) => { setOpenSizes({ mini: isOpen("mini"), large: isOpen("large"), full: isOpen("full") }); setPicked(true); setBlueprint(id); };
  const chosen = statuses.find(st => st.blueprintId === blueprint);
  const repeat = chosen ? skills.filter(k => chosen.seen.includes(k)) : [];
  const plan = history ? retestPlan(history, ids, localDate(), setSizeOf) : null;
  // TZ-EXAM-19: the re-check needs unseen tasks — say so before the last unseen set is spent early (never blocked).
  const spendsRetest = history ? usesUpRetest(history, ids, blueprint, skills, localDate()) : false;
  const titleOf = (id: string | null) => examBlueprints.find(b => b.id === id)?.title_uk ?? "";
  // TZ-EXAM-17: headphone and microphone check before the start (advisory; never blocks — the typed plan remains).
  const [devices, setDevices] = useState<DeviceResults>({ headphones: "unchecked", microphone: "unchecked" });
  const pending = skills.length ? devicesPending(partial ? skills : null, devices) : [];
  // Only the learner's own «Ohjeet» opens the instructions: a reload on that step has lost the choices and shows the set-up.
  const [run, setRun] = useState<Run | null>(null);
  const [ownOpen, setOwnOpen] = useState(false);          // stays as the learner left it, also after «Takaisin» from the instructions
  if (instructions && run) return <InstructionsScreen onStart={() => onStart(run.blueprint, run.minutes, run.skills, run.profile, run.choices)} onBack={() => onInstructions(false)}
    data={instructionsOf(itemsFor(run.blueprint, run.skills), run.profile, run.choices, run.minutes)} />;
  const toInstructions = (r: Run) => { setRun(r); onInstructions(true); };
  // The two ready formats: all four parts, or the parts the learner came for from «Підготовка до YKI».
  const forParts = preset?.length ? all.filter(k => preset.includes(k)) : all;
  const formats = history ? readyFormats(history, forParts, localDate()) : [];
  const practice = examProfiles.find(p => p.kind === "PRACTICE")!;
  return (
    <section className="panel exam" aria-labelledby="ex-setup">
      <p className="eyebrow">03 · Симуляція YKI</p>
      <h1 id="ex-setup">Симуляція YKI{forParts.length === 1 && <>: {SKILL_UK[forParts[0]!].toLowerCase()}</>}</h1>
      <p>{forParts.length === all.length ? "Чотири частини поспіль, як на іспиті." : forParts.length === 1 ? "Лише одна частина, в умовах іспиту." : `Твої частини поспіль, як на іспиті: ${forParts.map(k => SKILL_UK[k].toLowerCase()).join(", ")}.`} Під час симуляції підказок немає. Наприкінці — бали за кожну частину, слабкі місця й що покращити.</p>
      {error && <p className="feedback error" role="alert">Не вдалося прочитати збережену симуляцію ({error}).</p>}
      {plan?.due && <p className="feedback warn" role="status" data-testid="exam-retest">Сьогодні — повторна перевірка: минуло 14 днів після симуляції {uaDate(plan.lastOn!)}. Незнайомий набір: {titleOf(plan.unseenBlueprint)}.</p>}
      {plan && !plan.due && plan.retestOn && !plan.noneLeft && <p className="muted" data-testid="exam-retest">Повторна перевірка на незнайомому наборі ({titleOf(plan.unseenBlueprint)}) — з {uaDate(plan.retestOn)}, через 14 днів після останньої симуляції.</p>}
      {plan?.noneLeft && <p className="muted" data-testid="exam-retest">Незнайомих наборів для цих навичок більше немає. Повторна симуляція покаже знайомі завдання; нові набори з'являться, коли банк завдань поповниться.</p>}
      {history === null ? <p className="muted" aria-busy="true">Завантаження…</p> : (<>
        <ExamFormats formats={formats} skills={forParts} onStart={f => toInstructions({ blueprint: f.blueprintId, minutes: 0, skills: forParts.length < all.length ? forParts : null, profile: practice, choices: f.choices })} />
        <RunFacts parts={forParts} />
      </>)}
      <details className="exam-own" data-testid="exam-own" open={ownOpen} onToggle={e => setOwnOpen(e.currentTarget.open)}>
        <summary><strong>Налаштувати самостійно</strong> <span className="muted">· набір, частини, час, правила</span></summary>
      <fieldset className="choices-set set-list">
        <legend>Набір завдань</legend>
        {([["mini", "Короткі набори", "по одному тексту, запису й завданню на навичку"], ["large", "Середні набори", "усі 13 типів завдань"], ["full", "Повні набори", "68 запитань до текстів і записів, усі 13 типів завдань"]] as const).map(([size, name, note]) => {
          const sets = examBlueprints.filter(b => setSizeOf(b.id) === size);
          const mine = setSizeOf(blueprint) === size;
          return sets.length > 0 && <details key={size} className="set-group" data-size={size} open={isOpen(size)}
            onToggle={e => { const open = e.currentTarget.open; if (open !== isOpen(size)) setOpenSizes(o => ({ ...o, [size]: open })); }}>
            {/* One decision at a time: the size of the set in hand is open, the other one is a single line (start stays near). */}
            <summary><strong>{name}</strong> <span className="muted">· {note}{mine ? <span className="set-chosen">. Обрано: {titleOf(blueprint)}</span> : null}</span></summary>
            {sets.map(b => {
              const st = statuses.find(x => x.blueprintId === b.id);
              return <label key={b.id} className="radio"><input type="radio" name="bp" checked={blueprint === b.id} onChange={() => pick(b.id)} />
                <span>{b.title_uk}<small className="muted radio-note">{countUk(itemsFor(b.id).length, ["завдання", "завдання", "завдань"])} · {!st || st.seen.length === 0 ? "ще не бачив(ла)" : `уже бачив(ла): ${st.seen.map(k => SKILL_UK[k]).join(", ")}`}</small></span></label>;
            })}
          </details>;
        })}
        <ExamCoverage blueprintId={blueprint} />
        {repeat.length > 0 && <p className="feedback warn" role="status">Ці завдання ({repeat.map(k => SKILL_UK[k]).join(", ")}) ти вже бачив(ла). Результат покаже повторення знайомого, а не нову перевірку.</p>}
        {spendsRetest && plan?.retestOn && <p className="feedback warn" role="status" data-testid="exam-spends-retest">Це останній незнайомий набір для цих навичок. Якщо пройти його зараз, для повторної перевірки з {uaDate(plan.retestOn)} нових завдань не залишиться. Знайомий набір можна повторити будь-коли — результат покаже повторення, а не нову перевірку.</p>}
      </fieldset>
      <fieldset className="choices-set">
        <legend>Навички: усі чотири або частина</legend>
        {all.map(k => (
          <label key={k} className="radio"><input type="checkbox" checked={skills.includes(k)}
            onChange={e => setSkills(s => e.target.checked ? all.filter(x => s.includes(x) || x === k) : s.filter(x => x !== k))} /> <span>{SKILL_UK[k]} <span lang="fi" className="muted">·{"\u00a0"}{SKILL_FI[k]}</span></span></label>
        ))}
        {partial && <p className="muted">Це тренувальний субтест, не «офіційний частковий YKI» (такий можливий лише для підтверджених OPH днів).</p>}
      </fieldset>
      <details className="exam-conditions" data-testid="exam-conditions">
        {/* The usual practice conditions need no decision: the learner opens this only to change them (start stays near). */}
        <summary>Умови симуляції: <span data-testid="exam-conditions-now">{[profile.title_uk, minutes ? `таймер ${minutes} хв` : "без таймера",
          ...(profile.kind === "PRACTICE" ? [choices.plays === "unlimited" ? "запис без обмеження" : choices.plays === 1 ? "запис 1 раз" : `запис ${choices.plays} рази`,
            choices.backAllowed ? "можна повертатися" : "без повернення"] : [])].join(" · ")}</span> <span className="muted">(змінити)</span></summary>
        <fieldset className="choices-set">
          <legend>Режим точності</legend>
          {examProfiles.map(p => {
            const a = profileAvailability(p, examProfileFile, now);
            return <label key={p.id} className="radio"><input type="radio" name="profile" disabled={!a.selectable} checked={profileId === p.id}
              onChange={() => setProfileId(p.id)} />
              <span>{p.title_uk} <span lang="fi" className="muted">· {p.title_fi}</span>
                {a.reason_uk && <small className="muted radio-note">{a.reason_uk}</small>}</span></label>;
          })}
        </fieldset>
        <fieldset className="choices-set">
          <legend>Тренувальний таймер (не офіційний)</legend>
          {PRACTICE_LIMITS_MINUTES.map(m => <label key={m} className="radio"><input type="radio" name="tm" checked={minutes === m} onChange={() => setMinutes(m)} /> {m === 0 ? "Без таймера" : `${m} хв`}</label>)}
        </fieldset>
        {profile.kind === "PRACTICE" && (
          <fieldset className="choices-set" data-testid="practice-choices">
            <legend>Тренувальні правила (обираєш ти; про справжній іспит нічого не стверджують)</legend>
            <fieldset className="choices-set">
              <legend>Скільки разів можна слухати запис</legend>
              {PRACTICE_PLAY_OPTIONS.map(o => <label key={String(o)} className="radio"><input type="radio" name="plays" checked={choices.plays === o}
                onChange={() => setChoices(c => ({ ...c, plays: o }))} /> {o === "unlimited" ? "Без обмеження" : o === 1 ? "1 раз" : `${o} рази`}</label>)}
            </fieldset>
            <label className="radio"><input type="checkbox" checked={choices.backAllowed} onChange={e => setChoices(c => ({ ...c, backAllowed: e.target.checked }))} /> Можна повертатися до попередніх завдань</label>
            <label className="radio"><input type="checkbox" checked={choices.reviewScreen} onChange={e => setChoices(c => ({ ...c, reviewScreen: e.target.checked }))} /> Перед завершенням — екран огляду всіх відповідей</label>
            <label className="radio"><input type="checkbox" checked={choices.sectionLock === true} onChange={e => setChoices(c => ({ ...c, sectionLock: e.target.checked }))} /> Завершену частину закрито: після переходу до наступної частини до неї не повернутися</label>
            <fieldset className="choices-set part-minutes" data-testid="part-minutes">
              <legend>Окремий час на частину (тренувальний; коли він спливає, частина закривається й починається наступна)</legend>
              {skills.map(k => (
                <label key={k} className="field">{SKILL_UK[k]}{" "}
                  <select value={choices.partMinutes?.[k] ?? 0} onChange={e => setChoices(c => {
                    const v = Number(e.target.value), next = { ...(c.partMinutes ?? {}) };
                    if (v) next[k] = v; else delete next[k];
                    const { partMinutes: _old, ...rest } = c;
                    return Object.keys(next).length ? { ...rest, partMinutes: next } : rest;
                  })}>
                    <option value={0}>без окремого часу</option>
                    {PART_MINUTES_OPTIONS.map(m => <option key={m} value={m}>{m} хв</option>)}
                  </select>
                </label>
              ))}
            </fieldset>
          </fieldset>
        )}
      </details>
      <div className="actions">
        <button type="button" className="btn" disabled={skills.length === 0} onClick={() => toInstructions({ blueprint, minutes, skills: partial ? skills : null, profile, choices: profile.kind === "PRACTICE" ? choices : null })}><span lang="fi">Ohjeet</span> · Далі</button>
      </div>
      {skills.length === 0 && <p className="feedback error" role="alert">Обери хоча б одну навичку.</p>}
      </details>
      <p className="muted">Далі — інструкції фінською: як діятиме саме ця симуляція. Час іще не йде, його запустить кнопка <span lang="fi">Aloita</span>. Переклад буде в результатах.</p>
      {skills.length > 0 && <ExamDeviceCheck skills={partial ? skills : null} results={devices} onResults={setDevices} />}
      {skills.length > 0 && <ExamKeyboardCheck skills={partial ? skills : null} />}
      {pending.length > 0 && <p className="muted" data-testid="device-pending">Ще не підтверджено: {pending.map(d => d === "headphones" ? "навушники" : "мікрофон").join(", ")}. Почати можна й так, але перевірка вбереже від технічної проблеми посеред завдання.</p>}
      <ExamFidelity profile={profile} />
      <ExamLook />
      <YkiAudioGuide skills={partial ? skills : null} />
      <h2>Попередні симуляції</h2>
      <ExamHistoryList history={history} />
      <div className="actions">
        {onPrep && <button type="button" className="btn secondary" onClick={onPrep}>Назад до підготовки</button>}
        <button type="button" className="btn secondary" onClick={onHome}>На головну</button>
      </div>
    </section>
  );
}

/** After a durable finish: the learner may listen to their own stored answer — reviewable, never graded (E06). */
function StoredVoice({ id, receipt, voiceStore, onUnverified }: { id: string; receipt: SpeakingReceipt; voiceStore: VoiceStore; onUnverified: () => void }) {
  const url = useVerifiedClip(receipt, voiceStore, onUnverified);
  return url ? <><figure className="player"><figcaption>Твій запис ({Math.max(1, Math.round(receipt.durationMs / 1000))} с) · без оцінки: оцінити може лише людина</figcaption>
    <audio controls src={url} aria-label="Прослухати свою усну відповідь" /></figure>
    <OwnSpeechText id={id} url={url} level="h4" /></> : null;
}

const uaDate = (d: string) => d.split("-").reverse().join(".");

/**
 * TZ-EXAM-19: on the results of the latest rehearsal, the day its re-check on an unseen set is due (Home's «Пройти
 * повторну перевірку» lands here while those results are still open), with a way down to «Нова симуляція».
 */
function RecheckDue({ repository, onJump }: { repository: ExamRepository; onJump: () => void }) {
  const [history, setHistory] = useState<ExamHistoryRecord[] | null>(null);
  useEffect(() => { repository.history().then(setHistory, () => setHistory([])); }, [repository]);
  const plan = history ? retestPlan(history, examBlueprints.map(b => b.id), localDate(), setSizeOf) : null;
  if (!plan?.due || !plan.lastOn) return null;
  const title = examBlueprints.find(b => b.id === plan.unseenBlueprint)?.title_uk;
  return (
    <div className="feedback" role="status" data-testid="exam-recheck-due">
      <p>Сьогодні — повторна перевірка на незнайомому наборі ({title}): від симуляції {uaDate(plan.lastOn)} минуло {daysUk(daysBetween(plan.lastOn, localDate()))}.
        Нижче — результати тієї симуляції; повторну перевірку почни кнопкою «Нова симуляція».</p>
      <button type="button" className="link-btn" onClick={onJump}>Перейти до нової симуляції</button>
    </div>
  );
}

/**
 * «Нова симуляція» removes the finished rehearsal from the device; its history keeps only the summary. When it holds the
 * learner's own words or voice, the learner confirms first and is told how to keep them (WCAG 3.3.4 Error Prevention:
 * deleting the learner's own data is confirmed). A rehearsal without them clears at once, as before.
 */
function NewRehearsal({ busy, buttonRef, onNew, onHome, ownTexts, ownVoices, packaged }: { busy: boolean; buttonRef: RefObject<HTMLButtonElement | null>;
  onNew: () => void; onHome: () => void; ownTexts: number; ownVoices: number; packaged: boolean }) {
  const [asking, setAsking] = useState(false);
  const ask = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (asking) ask.current?.focus(); }, [asking]);
  const what = [ownTexts ? countUk(ownTexts, ["текст", "тексти", "текстів"]) : "",
    ownVoices ? countUk(ownVoices, ["запис голосу", "записи голосу", "записів голосу"]) : ""].filter(Boolean).join(" і ");
  if (asking) return (
    <div className="exam-new-confirm" data-testid="exam-new-confirm">
      <p ref={ask} tabIndex={-1}>Нова симуляція прибере цю з пристрою разом із твоїми відповідями — {what}. В історії лишиться тільки підсумок.
        {packaged && " Письмо й говоріння можна спершу зберегти кнопкою «Завантажити файл для оцінювання» вище."}</p>
      <div className="actions">
        <button type="button" className="btn" disabled={busy} onClick={onNew}>Так, почати нову</button>
        <button type="button" className="btn secondary" onClick={() => { setAsking(false); requestAnimationFrame(() => buttonRef.current?.focus()); }}>Скасувати</button>
      </div>
    </div>
  );
  return (
    <div className="actions">
      <button ref={buttonRef} type="button" className="btn" disabled={busy} onClick={() => ownTexts + ownVoices > 0 ? setAsking(true) : onNew()}>Нова симуляція</button>
      <button type="button" className="btn secondary" onClick={onHome}>На головну</button>
    </div>
  );
}

/**
 * The status of every rule this attempt runs by (EXAM-06, YKI-FID-01): observed in an OPH demo (with its date) or a
 * practice rule. A system notice in Ukrainian, outside the Finnish exam content; closed by default so it never distracts.
 */
function ExamRulesList({ rules }: { rules: ExamRules }) {
  return (
    <details className="exam-rules" data-system-notice lang="uk" data-testid="exam-rules">
      <summary>Правила цієї спроби: {rules.verified} з {rules.rules.length} підтверджено, {rules.practice} тренувальних{rules.seen > 0 && ` (з них ${rules.seen} — як у тренувальному тесті Управління освіти)`}</summary>
      <ul>
        {rules.rules.map(r => (
          <li key={r.parameter} data-rule={r.parameter} data-status={r.status}>
            <strong>{r.label_uk}:</strong> {ruleValueUk(r)} —{" "}
            {r.status === "practice" ? (r.seen ? `тренувальне правило: так у тренувальному тесті Управління освіти Фінляндії (переглянуто ${dateUk(r.seen)}); у справжньому іспиті 2027 може бути інакше`
              : r.chosen ? "тренувальне правило, яке ти обрав(ла) перед стартом" : "тренувальне правило: у справжньому іспиті 2027 може бути інакше (не підтверджено)")
              : r.applied ? `спостережено в демо OPH ${r.observed_on}` : `спостережено в демо OPH ${r.observed_on}, симулятор ще не відтворює — діє тренувальне`}
          </li>
        ))}
      </ul>
    </details>
  );
}

/**
 * A recording played only by the learner's own button: plays are counted per recording and persisted before the play is
 * kept (rules: listening.plays_allowed, listening.pause_seek). No seeking; pausing only if the rules allow it.
 * A recording known not to play here — a format this browser lacks, or offline without the audio saved on the device —
 * keeps its button off with a system notice, so no listen is spent on it (R7-10, R11-13). A load that fails after the
 * start is still counted (the count comes first, so a reload never gives a listen back); the notice says so.
 * The learner's own button is also the way to try again: a press after a failed load loads the recording anew. (It used
 * to need «Спробувати ще раз» first — a press on the play button itself was refused by the browser at once, and the
 * listen was spent on silence.)
 */
function CountedAudio({ src, label, playsLeft, pauseAllowed, disabled, onPlayed, onAudioState }: {
  src: string; label: string; playsLeft: number | null; pauseAllowed: boolean; disabled: boolean; onPlayed: () => void;
  onAudioState?: (state: RecordingObservation) => void;
}) {
  const ref = useRef<HTMLAudioElement>(null);
  const [state, setState] = useState<"idle" | "playing" | "paused">("idle");
  const rec = useRecordingProblem(src);
  const report = useRef(onAudioState);
  report.current = onAudioState;
  useEffect(() => { if (rec.problem) report.current?.(rec.problem); }, [rec.problem]);
  const blocked = rec.problem === "unsupported" || rec.problem === "offline_missing";
  // After a recording that sounded, the learner is back at the row of its button (ui/stepStart.ts backToRow) — unless
  // they are already answering.
  const row = useRef<HTMLDivElement>(null), playButton = useRef<HTMLButtonElement>(null), sounded = useRef(false);
  useEffect(() => {
    if (state === "idle" && sounded.current) { sounded.current = false; backToRow(row.current, playButton.current); }
  }, [state]);
  const start = () => {
    const a = ref.current;
    if (!a || state !== "idle" || playsLeft === 0 || blocked) return;
    onPlayed();                                                           // counted first: a refused or failed play is still used
    if (a.error) { a.load(); rec.recheck(); }                             // after a failed load: load anew, and let a second failure be said again
    a.currentTime = 0;
    setState("playing");
    void a.play().catch(() => setState("idle"));
  };
  return (<>
    <div className="actions" role="group" aria-label={label} ref={row}>
      <TaskAudio context="exam" bare src={src} label={label} audioRef={ref} onEnded={() => setState("idle")} onError={() => { setState("idle"); rec.failed(); }}
        onStarted={() => { sounded.current = true; onAudioState?.("heard"); }} />
      <button ref={playButton} type="button" className="btn secondary" disabled={disabled || blocked || state !== "idle" || playsLeft === 0} onClick={start} lang="fi">
        {state !== "idle" ? "Äänite soi…" : "Kuuntele äänite"}{playsLeft !== null ? ` (jäljellä ${playsLeft})` : ""}</button>
      {pauseAllowed && state !== "idle" && (
        <button type="button" className="btn secondary" lang="fi" onClick={() => {
          const a = ref.current; if (!a) return;
          if (state === "playing") { a.pause(); setState("paused"); } else { void a.play(); setState("playing"); }
        }}>{state === "playing" ? "Tauko" : "Jatka"}</button>
      )}
    </div>
    {rec.problem && (
      <div className="feedback warn" role={rec.problem === "failed" ? "alert" : "status"} data-testid="recording-problem" data-problem={rec.problem} data-system-notice lang="uk">
        <p>{recordingProblemUk(rec.problem, src)} {rec.problem === "offline_missing" ? "Прослуховування не витрачено: кнопка запрацює, щойно з'явиться мережа."
          : rec.problem === "unsupported" ? "Прослуховування не витрачено."
          : "Цей запуск уже зараховано — у тренуванні кожен запуск рахується одразу, тож перезавантаження не дає зайвих прослуховувань."}</p>
        {recordingNextTimeUk(rec.problem) && <p className="muted">{recordingNextTimeUk(rec.problem)}</p>}
        {rec.problem === "failed" && playsLeft !== 0 &&
          <p>Кнопка <span lang="fi">«Kuuntele äänite»</span> спробує завантажити запис ще раз{playsLeft !== null ? " — це буде наступне прослуховування" : ""}.</p>}
      </div>
    )}
  </>);
}
