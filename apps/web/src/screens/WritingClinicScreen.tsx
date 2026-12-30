import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { addDiagnostic, clinicEvidence, clinicReducer, clinicView, startClinic, ClinicError, CLINIC_MAX_CHARS, CLINIC_PLAN_FRAME_UK, CLINIC_PLAN_MAX_CHARS,
  clinicTaskKind, placeOfTheme, type ClinicEvent, type ClinicItem, type ClinicSession, type ClinicTaskKind, type LearnerState, knownTaskIds, localDate, workshopStatus } from "@hospodar/domain";
import { clinicItems, contentFirstHint, FOCUS_UK, writingCriteria } from "../content/writingClinic.ts";
import { places } from "../content/places.ts";
import { FAMILIES, familyInfo, workshopItems } from "../content/workshop.ts";
import { clinicPayload, validClinicDraft } from "../storage/clinicDraft.ts";
import type { ClinicDraftRow, LearnerRepository } from "../storage/learnerRepository.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { CriteriaLook } from "../ui/CriteriaLook.tsx";
import { HelperRequest } from "../ui/HelperRequest.tsx";
import { Eyebrow, ThresholdRoute } from "../ui/MissionChrome.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { StepUp } from "./StepUp.tsx";
import { PeerFeedback, PeerShare } from "./PeerReview.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { debouncedSave, savesSettled } from "../ui/leaveFlush.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { DiscardDraft } from "../ui/DiscardDraft.tsx";
import { SpokenForms } from "../ui/SpokenForms.tsx";
import { OwnTextAfter, OwnTextCues } from "../ui/OwnTextCues.tsx";
import { useEarlierReady } from "../ui/OwnRepeats.tsx";
import { useEarlyCheck } from "../ui/TextCheck.tsx";
import { WordsForText } from "../ui/WordsForText.tsx";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { countUk } from "../ui/formatUk.ts";
import { startStep } from "../ui/stepStart.ts";
import { TaskKind } from "../ui/TaskKind.tsx";
import { levelOf } from "../content/taskLabels.ts";
import { byLevel, clinicOf, listOf, themeOf } from "../content/skillKinds.ts";
import { ListPage } from "../ui/ListPage.tsx";
import { SkillPage, type SkillNav } from "../ui/SkillPage.tsx";

type Snap = { state: LearnerState; revision: number };
type Loaded = { kind: "loading" } | { kind: "ready"; draft: ClinicDraftRow | null; blocked: string | null };
/** The three kinds of text of the YKI writing part, in exam order; each list row names its life place. */
const KINDS: { kind: ClinicTaskKind; title: string }[] = [
  { kind: "message", title: "Особисте повідомлення" }, { kind: "formal", title: "Офіційне повідомлення" }, { kind: "opinion", title: "Думка з аргументами" },
];
const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");

export function WritingClinicScreen({ repository, snapshot, onSaved, onHome, initialId, back, onPractice, onLink, nav }: {
  repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onHome: () => void; initialId?: string | null;
  /** Opened as a step of a place's «Ціла справа»: leaving the task (done, save and exit, discard) returns to that place. */
  back?: { label: string; go: () => void };
  /** Opens a new task of a family of forms that a cue pointed at in the learner's own new text. */
  onPractice?: (taskId: string) => void;
  /** Opens the next set of «Зв'язати думки»: joining sentences before a whole text. */
  onLink?: (setId: string) => void;
  nav: SkillNav;
}) {
  const [selected, setSelected] = useState<ClinicItem | null>(() => clinicItems.find(i => i.id === initialId) ?? null);
  const [loaded, setLoaded] = useState<Loaded>({ kind: "loading" });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [discarding, setDiscarding] = useState(false);
  // The page of the skill offers the unfinished task and keeps the rest open; a task or a list goes straight on with it.
  const goesOn = initialId != null;
  const openDraft = loaded.kind === "ready" && !loaded.blocked && goesOn ? loaded.draft : null;
  const shownId = clinicItems.find(i => i.id === openDraft?.session.itemId)?.id ?? selected?.id;
  useSubScreen(loaded.kind === "loading" ? null : loaded.blocked ? "blocked" : shownId ? `task:${shownId}` : "list");   // the list returns to the row of the task just left
  useEffect(() => {
    let alive = true;
    void savesSettled().then(() => repository.readClinicDraft()).then(row => {
      if (!alive) return;
      const item = clinicItems.find(i => i.id === row?.session?.itemId);
      const blocked = row && (!item || !validClinicDraft({
        session: row.session, input: row.input, contentFingerprint: row.contentFingerprint,
      }, item) || row.learnerRevision !== snapshot.revision)
        ? "Незавершений текст або навчальний прогрес змінився. Чернетку не відкрито, щоб не показати зразок завчасно й не втратити твої відповіді." : null;
      if (row && !blocked && item && goesOn) setSelected(item); // Keep the active screen mounted after the final checkpoint is atomically removed.
      setLoaded({ kind: "ready", draft: row, blocked });
    }).catch(e => { if (alive) { setLoadError(code(e)); setLoaded({ kind: "ready", draft: null, blocked: "Не вдалося прочитати чернетку. Нічого не перезаписано." }); } });
    return () => { alive = false; };
  }, [repository, snapshot.revision, goesOn]);

  async function discardBlocked() {
    if (loaded.kind !== "ready" || !loaded.draft || discarding) return;
    setDiscarding(true); setLoadError(null);
    try {
      await repository.discardClinicDraft(snapshot.revision, loaded.draft.revision);
      setLoaded({ kind: "ready", draft: null, blocked: null });
      setSelected(null);
    } catch (e) { setLoadError(code(e)); }
    finally { setDiscarding(false); }
  }

  if (loaded.kind === "loading") return <section className="panel" role="status">Перевіряю незавершену майстерню письма…</section>;
  if (loaded.blocked) return (
    <section className="panel" aria-labelledby="wc-blocked">
      <h1 id="wc-blocked">Чернетка потребує уваги</h1>
      <p className="feedback warn" role="alert">{loaded.blocked}</p>
      {loadError && <p className="feedback error" role="alert">Помилка читання або відкидання ({loadError}). Нічого не перезаписано.</p>}
      <div className="actions">
        {loaded.draft && <button type="button" className="btn danger" disabled={discarding || loaded.draft.learnerRevision !== snapshot.revision}
          onClick={() => void discardBlocked()}>Відкинути несумісну чернетку</button>}
        <button type="button" className="btn secondary" onClick={onHome}>На головну</button>
      </div>
      {loaded.draft?.learnerRevision !== snapshot.revision && <p className="muted">Онови сторінку перед діями: прогрес іншої вкладки не можна перезаписувати.</p>}
    </section>
  );

  const waiting = loaded.draft ? clinicItems.find(i => i.id === loaded.draft?.session.itemId) ?? null : null, resume = goesOn ? waiting : null;
  const item = resume ?? selected;
  const clear = () => { setSelected(null); setLoaded({ kind: "ready", draft: null, blocked: null }); };
  if (item) return <Clinic key={item.id} item={item} repository={repository} snapshot={snapshot} onSaved={onSaved}
    initialDraft={resume ? loaded.draft : null} onExit={back?.go ?? clear} onHome={back?.go ?? onHome} exitLabel={back?.label} onPractice={onPractice} onLink={onLink} />;
  const list = listOf(initialId), k = KINDS.find(x => x.kind === list);
  if (!k) return <SkillPage strand="writing" state={snapshot.state} nav={nav} unfinished={waiting && { view: "writing", id: waiting.id, title: waiting.title_fi }} />;
  const done = knownTaskIds(snapshot.state), of = byLevel(clinicOf(k.kind));
  return (
    <ListPage accent="writing" title={k.title} onBack={() => nav.open("writing")} about={<>
      <p className="muted">Спершу пишеш сам(а), потім шукаєш слабкі місця в чужій чернетці, бачиш зразок і переписуєш свій текст.</p>
      <TrustNote many of={of}>Письмо автоматично не оцінюється.</TrustNote></>}>
      <ul className="choices" aria-label={k.title}>
        {of.map(i => { const place = places.find(p => p.id === themeOf(i)); return (
          <li key={i.id}><button type="button" className="choice" data-opens={`task:${i.id}`} onClick={() => setSelected(i)}>
            <span lang="fi">{i.title_fi}</span>
            <small>{levelOf(i.id)} · {place ? `${place.title_uk} · ` : ""}{done.has(i.id + "-transfer") ? "уже пройдено" : "ще не пройдено"}</small>
          </button></li>
        ); })}
      </ul>
    </ListPage>
  );
}

function Clinic({ item, repository, snapshot, initialDraft, onSaved, onExit, onHome, exitLabel, onPractice, onLink }: {
  item: ClinicItem; repository: LearnerRepository; snapshot: Snap; initialDraft: ClinicDraftRow | null;
  onSaved: (s: Snap) => void; onExit: () => void; onHome: () => void; exitLabel?: string; onPractice?: (taskId: string) => void; onLink?: (setId: string) => void;
}) {
  // Shown only when this screen OPENED from a kept draft — not when a later save re-reads it (that is no restore).
  const [restoredAtOpen] = useState(() => Boolean(initialDraft));
  const [s, setS] = useState<ClinicSession>(() => initialDraft?.session ?? startClinic(item));
  const latest = useRef(s); latest.current = s;
  const snap = useRef(snapshot); snap.current = snapshot;
  const [text, setText] = useState(initialDraft?.input ?? "");
  const inputRef = useRef(initialDraft?.input ?? "");
  const draftRevision = useRef(initialDraft?.revision ?? 0);
  const lastWritten = useRef(initialDraft ? JSON.stringify(clinicPayload(initialDraft.session, initialDraft.input, item)) : "");
  const queue = useRef<Promise<void>>(Promise.resolve());
  const generation = useRef(0);
  const busy = useRef(false);
  const [working, setWorking] = useState(false);
  const [status, setStatus] = useState<"idle" | "dirty" | "saving" | "saved" | "error">(initialDraft ? "saved" : "idle");
  const [error, setError] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const v = clinicView(s, item);
  useEarlyCheck(v.ownDraft, text !== "");
  useEarlierReady(text !== "");
  // Optional own plan (pre-task-planning): session only, never stored or scored; in view while writing, back next to the model.
  const [planStep, setPlanStep] = useState<"none" | "editing" | "done">("none");
  const [plan, setPlan] = useState("");
  const wordsShown = useRef(false);                                 // Finnish words of the own dictionary were open while writing
  const ownPlan = planStep === "done" && plan.trim() ? plan.trim() : null;
  useLayoutEffect(() => { startStep(heading.current); }, [s.phase]);

  function currentText() {
    // onInput captures the exact value synchronously even before React commits a fast final change.
    return inputRef.current;
  }
  /** A slow keystroke never overwrites a newer step; a successful write is verified by the repository. */
  function checkpoint(state: ClinicSession, input: string) {
    const payload = clinicPayload(state, input, item);
    if (!validClinicDraft(payload, item)) return Promise.reject(new Error("INVALID_DRAFT"));
    const fingerprint = JSON.stringify(payload);
    const next = queue.current.then(async () => {
      if (fingerprint === lastWritten.current) return;
      setStatus("saving");
      const row = await repository.saveClinicDraft(payload, snap.current.revision, draftRevision.current);
      draftRevision.current = row.revision;
      lastWritten.current = fingerprint;
      setStatus("saved");
    });
    queue.current = next.catch(() => {});
    return next;
  }
  useEffect(() => {
    if (busy.current || s.phase === "done" || (s.phase === "write" && !text && draftRevision.current === 0)) return;
    const id = generation.current;
    return debouncedSave(() => {      // at the end of the pause, or at once when the learner leaves
      if (id !== generation.current) return;
      return checkpoint(latest.current, inputRef.current).catch(e => {
        setStatus("error"); setError("Автозбереження не підтверджене (" + code(e) + "). " + writeFailureAdvice(e));
      });
    });
  }, [s, text, item]);

  function changeText(value: string) {
    inputRef.current = value; generation.current++;
    setText(value); setStatus("dirty"); setError(null);
  }
  function mark(e: ClinicEvent) {
    if (busy.current) return;
    try {
      const next = clinicReducer(latest.current, item, e);
      latest.current = next; setS(next); generation.current++; setStatus("dirty"); setError(null);
    } catch { setError("Цей крок зараз недоступний."); }
  }
  function handleError(e: unknown) {
    setStatus("error");
    setError("Збереження не підтверджене (" + code(e) + "). " + writeFailureAdvice(e));
  }
  async function advance(event: ClinicEvent, initialText = "") {
    if (busy.current) return;
    let next: ClinicSession;
    try { next = clinicReducer(latest.current, item, event); }
    catch (e) { setError(e instanceof ClinicError && e.code === "TOO_SHORT" ? "Напиши щонайменше 20 символів." : "Цей крок зараз недоступний."); return; }
    busy.current = true; setWorking(true); generation.current++; setError(null);
    try {
      await queue.current;
      await checkpoint(next, initialText);
      latest.current = next; setS(next); inputRef.current = initialText; setText(initialText);
    } catch (e) { handleError(e); }
    finally { busy.current = false; setWorking(false); }
  }
  async function persistFirst() {
    if (busy.current) return;
    let next: ClinicSession;
    let newState: LearnerState;
    try {
      const current = latest.current;
      next = clinicReducer(clinicReducer(current, item, { type: "DRAFT_SAVED" }), item, { type: "CONTINUE" });
      newState = snap.current.state;
      for (const ev of clinicEvidence(current, item, "draft", { planned: Boolean(ownPlan), words: wordsShown.current })) newState = addDiagnostic(newState, ev);
    } catch (e) { setError("Не вдалося підготувати запис (" + code(e) + ")."); return; }
    busy.current = true; setWorking(true); generation.current++; setError(null); setStatus("saving");
    try {
      await queue.current;
      const payload = clinicPayload(next, "", item);
      const saved = await repository.commitClinicDraftEvidence(newState, payload, snap.current.revision, draftRevision.current);
      snap.current = saved.snapshot; draftRevision.current = saved.draft.revision;
      lastWritten.current = JSON.stringify(payload);
      onSaved(saved.snapshot);
      latest.current = next; setS(next); inputRef.current = ""; setText("");
      setStatus("saved");
    } catch (e) { handleError(e); }
    finally { busy.current = false; setWorking(false); }
  }
  async function finish() {
    if (busy.current) return;
    const exact = currentText();
    let next: ClinicSession;
    try { next = clinicReducer(latest.current, item, { type: "SUBMIT_TRANSFER", text: exact }); }
    catch { setError("Напиши щонайменше 20 символів."); return; }
    busy.current = true; setWorking(true); generation.current++; setError(null); setStatus("saving");
    try {
      await queue.current;
      await checkpoint(latest.current, exact);
      let state = snap.current.state;
      for (const ev of clinicEvidence(next, item, "final")) state = addDiagnostic(state, ev);
      const saved = await repository.finishClinicDraft(state, snap.current.revision, draftRevision.current, item.id, exact);
      snap.current = saved; onSaved(saved);
      draftRevision.current = 0; lastWritten.current = "";
      latest.current = next; setS(next); inputRef.current = ""; setText("");
      setStatus("saved");
    } catch (e) { handleError(e); }
    finally { busy.current = false; setWorking(false); }
  }
  async function pause() {
    if (busy.current) return;
    const exact = s.phase === "write" || s.phase === "rewrite" || s.phase === "transfer" ? currentText() : "";
    busy.current = true; setWorking(true); generation.current++; setError(null);
    try {
      await queue.current;
      if (!(s.phase === "write" && !exact && draftRevision.current === 0)) {
        await checkpoint(latest.current, exact);
        const saved = await repository.readClinicDraft();
        if (!saved || saved.revision !== draftRevision.current ||
            JSON.stringify(clinicPayload(saved.session, saved.input, item)) !== JSON.stringify(clinicPayload(latest.current, exact, item)))
          throw new Error("READBACK_MISMATCH");
      }
      onHome();
    } catch (e) { handleError(e); }
    finally { busy.current = false; setWorking(false); }
  }
  async function discard() {
    if (busy.current) return;
    busy.current = true; setWorking(true); generation.current++; setError(null);
    try {
      await queue.current;
      if (draftRevision.current > 0) await repository.discardClinicDraft(snap.current.revision, draftRevision.current);
      onExit();
    } catch (e) { handleError(e); }
    finally { busy.current = false; setWorking(false); }
  }

  // The task stays in view after the first draft: the other person's draft, the model and the rewrite are all judged
  // against what it asks for («Що має бути в тексті»), and the learner no longer sees it once the own draft is in.
  const taskAgain = (
    <p className="muted" data-testid="clinic-task-again">Завдання: <span lang="fi">{v.prompt_fi}</span>
      {" "}· що має бути в тексті: <span lang="fi">{v.required.join(" · ")}</span></p>
  );
  const titles = { write: "Твій текст", selfcheck: "Перевір себе", spot: "Знайди проблеми в чужій чернетці", issues: "Що варто змінити",
    model: "Зразок", rewrite: "Перепиши свій текст", transfer: "Нова ситуація — без зразка", done: "Готово" };
  const textarea = (id: string, label: string) => (
    <>
      <label className="field" htmlFor={id}>{label}</label>
      <textarea id={id} className="answer" lang="fi" rows={7} maxLength={CLINIC_MAX_CHARS} disabled={working}
        value={text} onInput={e => { inputRef.current = e.currentTarget.value; }} onChange={e => changeText(e.target.value)} />
      <FinnishLetters target={id} disabled={working} />
      {/* A neutral count for the learner's own sense of length — no target, no score, nothing about YKI requirements. */}
      <p className="muted word-count" data-testid="word-count">Слів: {(text.match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu) ?? []).length}</p>
    </>
  );

  return (
    <section className="panel" data-accent="writing" aria-labelledby="cl-title">
      <Eyebrow accent="writing">Навчання · майстерня письма · <span lang="fi">{item.title_fi}</span></Eyebrow>
      <h1 id="cl-title" ref={heading} tabIndex={-1}>{titles[s.phase]}</h1>
      <TaskKind id={item.id} />
      <ThresholdRoute steps={["Твій текст", "Розбір", "Переписування", "Нова ситуація"]}
        current={{ write: 0, selfcheck: 0, spot: 1, issues: 1, model: 1, rewrite: 2, transfer: 3, done: 4 }[s.phase]} accent="writing" />
      <TrustNote of={item}>Без автоматичної оцінки.</TrustNote>
      {restoredAtOpen && s.phase !== "done" && <p className="feedback" role="status">Незавершену майстерню відновлено з перевіреної чернетки на цьому пристрої.</p>}
      {error && <p className="feedback error" role="alert">{error}</p>}

      {s.phase === "write" && planStep === "editing" && (
        <form className="plan-step" onSubmit={e => { e.preventDefault(); setPlanStep("done"); }} noValidate>
          <div className="prompt" lang="fi">{v.prompt_fi}</div>
          <p>Короткий план перед письмом. Без таймера й без оцінки. План буде видно, поки пишеш, і повернеться поруч зі зразком. Він не зберігається — лише на цей раз.</p>
          <ol className="plan-frame">{CLINIC_PLAN_FRAME_UK.map(q => <li key={q}>{q}</li>)}</ol>
          <p>Пункти завдання: <span lang="fi">{v.required.join(" · ")}</span></p>
          <label className="field" htmlFor="cl-plan">Твій план — ключові слова будь-якою мовою</label>
          <textarea id="cl-plan" className="plan-notes" rows={4} maxLength={CLINIC_PLAN_MAX_CHARS} value={plan} onChange={e => setPlan(e.target.value)} />
          <div className="actions">
            <button type="submit" className="btn">План готовий — писати</button>
            <button type="button" className="btn secondary" onClick={() => { setPlan(""); setPlanStep("done"); }}>Без плану</button>
          </div>
        </form>
      )}

      {(s.phase === "transfer" || (s.phase === "write" && planStep !== "editing")) && (
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); if (s.phase === "write")
          void advance({ type: "SUBMIT_DRAFT", text: currentText() });
          else void finish(); }} noValidate>
          <div className="prompt" lang="fi">{v.prompt_fi}</div>
          {s.phase === "write" && <p>Що має бути в тексті: <span lang="fi">{v.required.join(" · ")}</span>.</p>}
          {s.phase === "write" && planStep === "none" && !text && (
            <div className="actions"><button type="button" className="btn secondary" onClick={() => setPlanStep("editing")}>Спершу скласти план (за бажанням)</button></div>
          )}
          {s.phase === "write" && ownPlan && <div className="plan-back" data-testid="clinic-plan"><strong>Твій план:</strong> {ownPlan}</div>}
          {s.phase === "write" && <WordsForText key={item.id} place={themeOf(item)} onShown={() => { wordsShown.current = true; }} />}
          {textarea(s.phase === "write" ? "cl-draft" : "cl-transfer",
            s.phase === "write" ? "Твій текст фінською (зразок з'явиться пізніше)" : "Твій новий текст фінською (зразка й чернетки тут немає)")}
          <div className="actions"><button type="submit" className="btn" disabled={working}>{s.phase === "write" ? "Готово — перевірити себе" : working ? "Зберігаю…" : "Зберегти й завершити"}</button></div>
        </form>
      )}

      {s.phase === "selfcheck" && (
        <>
          <p>Твій текст (зафіксований):</p>
          <div className="prompt transcript" lang="fi">{v.ownDraft}</div>
          <fieldset className="choices-set" disabled={working}>
            <legend>Що з цього є у твоєму тексті? <span className="muted">(самоперевірка — не оцінка)</span></legend>
            {v.required.map((p, i) => (
              <label key={p} className="radio"><input type="checkbox" checked={v.checked.includes(i)}
                onChange={e => mark({ type: "SELF_CHECK", points: e.target.checked ? [...v.checked, i] : v.checked.filter(x => x !== i) })} /> <span lang="fi">{p}</span></label>
            ))}
          </fieldset>
          <div className="actions"><button type="button" className="btn" disabled={working} onClick={() => void persistFirst()}>
            {working ? "Зберігаю…" : "Зберегти чернетку й далі"}</button></div>
          <PeerShare taskFi={v.prompt_fi} requiredFi={v.required} ownTextFi={v.ownDraft ?? ""} />
        </>
      )}

      {(s.phase === "spot" || s.phase === "issues") && (
        <>
          <p>{s.phase === "spot" ? "Це навмисно слабка чернетка іншої людини на те саме завдання. Познач речення, які ти б змінив(ла)." : item.feedback_uk}</p>
          {taskAgain}
          <fieldset className="choices-set" disabled={working || s.phase === "issues"}>
            <legend>Чернетка</legend>
            {v.sentences.map((t, i) => {
              const issue = v.issues?.find(q => q.sentence === i);
              return (
                <div key={i}>
                  <label className="radio"><input type="checkbox" checked={v.marked.includes(i)}
                    onChange={e => mark({ type: "MARK", sentences: e.target.checked ? [...v.marked, i] : v.marked.filter(x => x !== i) })} /> <span lang="fi">{t}</span></label>
                  {issue && (
                    <p className="feedback warn">
                      <strong>{issue.found ? "Ти це помітив(ла)." : "Це варто змінити."}</strong> <span className="muted">({FOCUS_UK[issue.focus] ?? issue.focus})</span>{" "}
                      <span lang="fi"><span className="learning-cue">{issue.fragment_fi}</span></span> — <UkWithFi text={issue.why_uk} />
                    </p>
                  )}
                </div>
              );
            })}
          </fieldset>
          {s.phase === "issues" && v.extraMarked.length > 0 && <p className="muted">Інші позначені речення редактор не виділяв — можливо, їх теж можна покращити; це не помилка.</p>}
          <div className="actions"><button type="button" className="btn" disabled={working} onClick={() => void advance({ type: "CONTINUE" })}>
            {s.phase === "spot" ? "Показати, що варто змінити" : "Далі: зразок"}</button></div>
        </>
      )}

      {s.phase === "model" && v.model && (
        <>
          {taskAgain}
          <div className="prompt transcript" lang="fi">{v.model.text_fi}</div>
          <p className="muted">{v.model.note_uk}</p>
          <h2>Твій текст</h2>
          <div className="prompt transcript" lang="fi">{v.ownDraft}</div>
          {clinicTaskKind(item) === "formal" && <SpokenForms text={v.ownDraft ?? ""} testId="clinic-spoken-left" />}
          {ownPlan && <><h2>Твій план</h2><p className="plan-back" data-testid="clinic-plan">{ownPlan}</p>
            <p className="muted">Порівняй: чи все з плану є в тексті й у зразку? Це самоперевірка, не оцінка.</p></>}
          <div className="actions"><button type="button" className="btn" disabled={working}
            onClick={() => void advance({ type: "CONTINUE" }, v.ownDraft ?? "")}>Переписати свій текст</button></div>
        </>
      )}

      {s.phase === "rewrite" && (
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); void advance({ type: "SUBMIT_REWRITE", text: currentText() }); }} noValidate>
          {taskAgain}
          <details className="why"><summary>Показати зразок ще раз</summary><div className="transcript" lang="fi">{v.model?.text_fi}</div></details>
          <ul>{v.selfCheck_uk.map(q => <li key={q}>{q}</li>)}</ul>
          <details className="why" data-testid="writing-criteria"><summary>Ширші ознаки для самоперевірки (не бал і не шкала YKI)</summary>
            <ul>{writingCriteria.map(c => <li key={c.key}>{c.label_uk}{c.description_uk ? ` — ${c.description_uk}` : ""}</li>)}</ul>
            {contentFirstHint && <p className="muted">{contentFirstHint.replace(/^Оціни/, "Перевір")}</p>}
          </details>
          <PeerFeedback taskFi={v.prompt_fi} requiredFi={v.required} ownTextFi={v.ownDraft ?? ""} />
          <OwnTextCues draft={v.ownDraft ?? ""} kind={clinicTaskKind(item)} now={text} />
          {textarea("cl-rewrite", "Твій переписаний текст (не копіюй зразок — покращ свій)")}
          <div className="actions"><button type="submit" className="btn" disabled={working}>Далі: нова ситуація</button></div>
        </form>
      )}

      {s.phase !== "done" && (
        <>
          {/* Under the task, next to «Зберегти та вийти»: the Finnish task and the own text come first. */}
          <p className="muted" role="status" data-testid="clinic-save-state">
            {status === "saving" ? "Зберігаю…" : status === "saved" ? "Чернетку збережено на цьому пристрої." :
              status === "error" ? "Останнє збереження не підтверджено." : "Зміни зберігаються після короткої паузи. Для негайного запису натисни «Зберегти та вийти»."}
            {" "}Незавершена майстерня не входить у копію даних («Мої дані»).
          </p>
          <div className="actions">
            <button type="button" className="btn secondary" disabled={working} onClick={() => void pause()}>Зберегти та вийти</button>
            {/* Only when there is something to discard: a kept draft, typed text, or a workshop past its first step. */}
            {(draftRevision.current > 0 || text.trim() !== "" || s.phase !== "write") &&
              <DiscardDraft label="Відкинути незавершену чернетку" className="btn secondary" disabled={working} onConfirm={() => void discard()} />}
          </div>
        </>
      )}

      {s.phase === "done" && v.diff && (
        <div>
          <h2>Що ти змінив(ла)</h2>
          <p className="prompt transcript diff" lang="fi">
            {v.diff.map((p, i) => p.kind === "same" ? <span key={i}>{p.text} </span>
              : p.kind === "added" ? <span key={i}><ins>{p.text}</ins> </span> : <span key={i}><del>{p.text}</del> </span>)}
          </p>
          <p className="muted" role="status">{v.diff.some(p => p.kind !== "same") ? "Підкреслене — додано, закреслене — прибрано." : "Ти не змінив(ла) текст."} Переписаний текст — керована спроба (після зразка); новий текст — самостійний. Усе збережено без оцінки.</p>
          <OwnTextAfter draft={s.draft} rewrite={s.rewrite} fresh={s.transfer} kind={clinicTaskKind(item)} practice={onPractice && (family => {
            const next = workshopStatus(snap.current.state, FAMILIES, workshopItems, localDate()).find(f => f.family === family)?.set[0];
            return next ? { label: familyInfo(family).title_uk, open: () => onPractice(next) } : null;
          })} {...(onLink ? { onTrain: onLink } : {})} />
          <CriteriaLook skill="writing" />
          <HelperRequest skill="writing" prompt={item.prompt_fi} text={s.rewrite} />
          <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel ?? "До списку завдань"}</button></div>
        </div>
      )}
      {s.phase === "done" && (                                         // graduated-task-sequencing: the same message, richer each step
        <StepUp card={{ id: item.id, kind: "clinic", transferSkill: "writing" }} situation={{ label_uk: "Завдання", text: item.prompt_fi, lang: "fi" }}
          repository={repository} snapshot={snap.current} onSaved={s2 => { snap.current = s2; onSaved(s2); }} />
      )}
    </section>
  );
}
