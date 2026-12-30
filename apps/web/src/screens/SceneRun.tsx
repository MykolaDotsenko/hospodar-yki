import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { advanceSceneRun, completeSceneRun, createSceneRun, discoveryModeNow, discoveryStatus, isKnownWording, isStandardForm, lineCue, localDate, restoreSceneDraft, sceneCounts, sceneDraft,
  sceneLineAt, sceneOutcomes, sceneText, sceneUrl, standardForms, videoClock, type LearnerState, type SceneCounts, type SceneEvent, type SceneLine, type SceneMode, type SceneSession, type VideoScene } from "@hospodar/domain";
import { SCENE_CREDIT, sceneVideos, videoOf, videoScenes } from "../content/videoScenes.ts";
import { draftCount } from "../content/release.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { sceneDrafts } from "../storage/practiceDrafts.ts";
import { CreditLine } from "../ui/CreditLine.tsx";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { OwnTakeRecorder, useTakeUrl } from "../ui/OwnTake.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { GlossBox, useWordGlosses } from "../ui/WordGlosses.tsx";
import { countUk, whenUk } from "../ui/formatUk.ts";
import { NextByEar } from "../ui/NextByEar.tsx";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { Uk } from "./DiscoveryScreen.tsx";
import type { R08Saving } from "./R08MissionScreen.tsx";
import { startStep } from "../ui/stepStart.ts";
import { VideoGone } from "../ui/VideoGone.tsx";
import { TaskKind } from "../ui/TaskKind.tsx";
import { AfterCheck, AgainNote, againUk } from "../ui/checkAgain.tsx";

const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
const SCENES: [string, string, string] = ["сцена", "сцени", "сцен"], LINES: [string, string, string] = ["репліка", "репліки", "реплік"];
const OWN_TAKE_MAX_MS = 120_000;
/** Other right wordings worth reading: up to three short ones, one of a long line (the rest only move a word). */
const shownVariants = (l: SceneLine) => { const v = standardForms(l).slice(1); return v.slice(0, Math.max(1, Math.min(3, Math.floor(90 / l.standard_fi.length)))); };
const NO_PICKS = [null, null, null] as (number | null)[];
const times = (s: VideoScene) => `${videoClock(s.start_seconds)}–${s.end_seconds === null ? "до кінця" : videoClock(s.end_seconds)}`;
const runUk = (c: Pick<SceneCounts, "questions" | "forms">) => `Відповіді про розмову: ${c.questions.right} з ${c.questions.of}. Репліки стандартною мовою з першої спроби: ${c.forms.right} з ${c.forms.of}.`;

/** The scene on YouTube's own page, opened at its first second. Nothing of the video is loaded into the app. */
function SceneLink({ scene, subtitled = false, label }: { scene: VideoScene; subtitled?: boolean; label: string }) {
  return <a className="btn secondary" href={sceneUrl(videoOf(scene), scene, subtitled)} target="_blank" rel="noopener noreferrer" data-testid={subtitled ? "scene-subtitled" : "scene-link"}>{label} ↗</a>;
}

/** The printed script of the scene, with the meanings of its harder words on request. Shown only after the answers. */
function SceneScript({ scene }: { scene: VideoScene }) {
  const g = useWordGlosses(sceneText(scene), scene.glosses);
  let start = 0;
  return (
    <section aria-labelledby="scene-script-title">
      <h2 id="scene-script-title">Текст розмови</h2>
      <p className="muted">Репліки записано так, як їх кажуть: скорочені слова тут не помилка.</p>
      <dl className="scene-script">
        {scene.script.map((t, i) => { const at = start; start += t.text_fi.length + 1;
          return <div key={i}><dt lang="fi">{t.who_fi}</dt><dd lang="fi">{g.withGlosses(t.text_fi, at)}</dd></div>; })}
      </dl>
      {scene.glosses.length > 0 && <GlossBox g={g} draft={draftCount([scene]) > 0} />}
      <CreditLine c={SCENE_CREDIT} />
    </section>
  );
}

/** The key of the three questions, each with the words of the scene that carry it. */
function SceneKey({ scene, answers }: { scene: VideoScene; answers: number[] }) {
  return (
    <ol className="skill-lines">
      {scene.questions.map((q, i) => { const right = answers[i] === q.correct_index;
        return (
          <li key={q.prompt_fi}><p><span lang="fi">{q.prompt_fi}</span></p>
            {answers.length > 0 && !right && <p>Твоя відповідь: <span lang="fi">{q.options_fi[answers[i]!]}</span></p>}
            <p>{answers.length === 0 ? "Відповідь" : right ? "Правильно" : "Правильна відповідь"}: <strong lang="fi">{q.options_fi[q.correct_index]}</strong></p>
            <p className="muted">У розмові: <span lang="fi">«{q.evidence_fi}»</span>. <Uk text={q.why_uk} /></p>
          </li>); })}
    </ol>
  );
}

/** One line said, written and explained. `own`: what the learner wrote. */
function LineKey({ line, own }: { line: SceneLine; own?: string }) {
  const others = shownVariants(line);
  return (<div className="input-answered">
    <p>Кажуть: <span lang="fi">{line.spoken_fi}</span></p>
    <p>Пишуть: <strong lang="fi">{line.standard_fi}</strong></p>
    <p className="muted">{line.meaning_uk}</p>
    {own && <p>Твоє: <span lang="fi">{own}</span></p>}
    {others.length > 0 && <p className="muted">Також правильно: {others.map((v, i) => <span key={v}>{i > 0 && " · "}<span lang="fi">{v}</span></span>)}</p>}
    {line.note_uk && <p className="muted"><Uk text={line.note_uk} /></p>}
  </div>);
}

/** «Живі сцени»: the three filmed conversations with their scenes in order, or one scene open. */
export function SceneScreen({ onHome, initialId, onListen, ...saving }: Omit<R08Saving, "onNext"> & { onHome: () => void; initialId?: string | null; /** Opens a recording of «Аудіювання». */ onListen?: (lessonId: string) => void }) {
  const { snapshot } = saving, today = localDate();
  const statusOf = (s: VideoScene) => discoveryStatus(s, snapshot.state, today);
  const [open, setOpen] = useState<{ scene: VideoScene; mode: SceneMode | null } | null>(() => {
    const scene = videoScenes.find(s => s.id === initialId);
    return scene ? { scene, mode: discoveryModeNow(statusOf(scene)) } : null;
  });
  const [last, setLast] = useState<string | null>(open?.scene.video ?? null);
  useSubScreen(open ? `scenes:${open.scene.id}` : "list");
  const drafts = sceneDrafts.read();
  const unfinished = new Set(videoScenes.filter(s => restoreSceneDraft(drafts[s.id], s, snapshot.state, today)).map(s => s.id));
  const go = (scene: VideoScene) => { setLast(scene.video); setOpen({ scene, mode: discoveryModeNow(statusOf(scene)) }); };
  if (open) {
    const left = videoScenes.filter(s => s.id !== open.scene.id && ["new", "due"].includes(statusOf(s).state));
    const next = left.find(s => s.video === open.scene.video && s.order > open.scene.order) ?? left[0] ?? null;
    // The whole conversation has been watched: the next thing is only heard (IV2-02).
    const watchedAll = open.mode === "discover" && !left.some(s => s.video === open.scene.video && statusOf(s).state === "new");
    return open.mode
      ? <SceneRun key={`${open.scene.id}:${open.mode}`} scene={open.scene} mode={open.mode} preview={false} onExit={() => setOpen(null)} saving={{ ...saving, onNext: next ? () => go(next) : null }}
          after={watchedAll && onListen && <NextByEar topic={open.scene.topic} level={open.scene.level} state={snapshot.state} onOpen={onListen} />} />
      : <SceneReread scene={open.scene} state={snapshot.state} onExit={() => setOpen(null)} />;
  }
  const note = (s: VideoScene) => {
    const st = statusOf(s);
    if (unfinished.has(s.id)) return "незавершене — продовжиться з того самого кроку";
    if (st.state === "new") return "ще не пройдено";
    const again = againUk(st, today); if (again) return again;
    if (st.state === "due") return "сьогодні: ті самі репліки з пам'яті";
    if (st.state === "waiting") return `репліки з пам'яті — ${whenUk(st.opens, today)} · перечитати`;
    const o = sceneOutcomes(s.id, snapshot.state.attempts).check;
    return `${o ? `пройдено · через тиждень з пам'яті ${o.right} з ${o.of}` : "пройдено"} · перечитати`;
  };
  // One conversation is open at a time: where the learner was, else the first with something for today, else the first with a new scene.
  const waiting = videoScenes.find(s => unfinished.has(s.id) || statusOf(s).state === "due") ?? videoScenes.find(s => statusOf(s).state === "new") ?? videoScenes[0];
  const shown = last ?? waiting?.video;
  return (
    <section className="panel" data-accent="listening" aria-labelledby="scene-list-title">
      <Eyebrow accent="listening">Навчання · аудіювання й говоріння</Eyebrow>
      <h1 id="scene-list-title">Живі сцени</h1>
      <p>Три розмови в ресторані, зіграні й зняті для тих, хто вчить фінську. Подивись коротку сцену, зрозумій її, а тоді скажи те саме сам(а): попроси інший прибор, поскаржся, заплати окремо, запитай дорогу.</p>
      <p className="muted">Відео відкривається на YouTube, тому потрібен інтернет.</p>
      <TrustNote many of={videoScenes}>Твої відповіді вголос і в тексті не оцінюються автоматично.</TrustNote>
      {sceneVideos.map(v => { const of = videoScenes.filter(s => s.video === v.id), done = of.filter(s => statusOf(s).state !== "new").length, due = of.filter(s => statusOf(s).state === "due").length;
        return of.length === 0 ? null : (
          <details key={v.id} className="part-rest" open={v.id === shown || due > 0} data-testid={`scenes-${v.id}`}>
            <summary><span>{v.title_uk} · {countUk(of.length, SCENES)}{done > 0 && ` · пройдено ${done}`}{due > 0 && ` · з пам'яті сьогодні: ${due}`}</span></summary>
            <ul className="choices" aria-label={v.title_uk}>
              {of.map(s => (
                <li key={s.id}><button type="button" className="choice" data-opens={`scenes:${s.id}`} onClick={() => go(s)}>
                  <span>{s.order}. {s.title_uk}</span>
                  <span className="choice-uk">{s.focus_uk}</span>
                  <small>{s.level} · <span className="time-range">{times(s)}</span> · {note(s)}</small>
                </button></li>))}
            </ul>
          </details>); })}
      <CreditLine c={SCENE_CREDIT} />
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

/** A scene between its runs and after them: the video again, the script, the keys and the lines. */
function SceneReread({ scene, state, onExit }: { scene: VideoScene; state: LearnerState; onExit: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const status = discoveryStatus(scene, state), o = sceneOutcomes(scene.id, state.attempts);
  return (
    <section className="panel" aria-labelledby="scene-read-title">
      <p className="eyebrow">Навчання · живі сцени</p>
      <h1 id="scene-read-title" ref={heading} tabIndex={-1}>{scene.title_uk}</h1>
      <AgainNote status={status} />
      {status.state === "waiting" && !status.again && <p className="feedback" role="status">Репліки з пам'яті — {whenUk(status.opens, localDate())}. До того дня краще сюди не зазирати: тоді побачиш, що справді залишилося.</p>}
      {o.run && <p>{runUk(o.run)}</p>}
      {o.check && <p>Через тиждень з пам'яті: {o.check.right} з {o.check.of}.</p>}
      <VideoGone url={sceneUrl(videoOf(scene), scene, false)} />
      <p className="actions"><SceneLink scene={scene} label="Сцена на YouTube" /> <SceneLink scene={scene} subtitled label="Із субтитрами" /></p>
      <SceneScript scene={scene} />
      <h2>Питання</h2><SceneKey scene={scene} answers={[]} />
      <h2>Репліки</h2><ul className="skill-lines">{scene.lines.map(l => <li key={l.spoken_fi}><LineKey line={l} /></li>)}</ul>
      <div className="actions"><button type="button" className="btn" onClick={onExit}>До списку</button></div>
    </section>
  );
}

/**
 * One run of a scene. First run: watch and answer → key and script → two or three lines in standard Finnish → own reply;
 * seven days later the same lines from their meaning. In `preview` (reviewer) nothing is persisted.
 */
export function SceneRun({ scene, mode, preview, onExit, saving, after }: { scene: VideoScene; mode: SceneMode; preview: boolean; onExit: () => void; saving?: R08Saving;
  /** Shown under the result of a finished scene. */ after?: ReactNode }) {
  const learner = !preview && !!saving;
  const reviews = saving?.snapshot.state.cards[scene.id]?.reviews ?? 0;
  const [kept] = useState(() => (learner ? restoreSceneDraft(sceneDrafts.read()[scene.id], scene, saving!.snapshot.state) : null));
  const [session, setSession] = useState<SceneSession>(() => kept?.session ?? createSceneRun(scene, mode, { reviewerPreview: preview }));
  const [events, setEvents] = useState<SceneEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState(kept?.draft.value ?? "");
  const [picks, setPicks] = useState<(number | null)[]>(kept?.draft.picks ?? NO_PICKS);
  const [consent, setConsent] = useState(false);
  const [take, setTake] = useTakeUrl();
  const [aloud, setAloud] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [savedDue, setSavedDue] = useState<string | null>(null);
  const busy = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const check = session.mode === "check", at = sceneLineAt(session), line = scene.lines[at]!, form = session.forms[at], of = scene.lines.length;
  useLayoutEffect(() => { startStep(heading.current); }, [session.phase, at]);
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = sceneDraft(scene, session.mode, reviews, events, input, session.phase === "watch" ? picks : NO_PICKS);
      if (d) sceneDrafts.write(scene.id, d); else sceneDrafts.clear(scene.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершене завдання: після перезавантаження воно почнеться заново."); }
  }, [events, input, picks]);

  const act = (ev: SceneEvent) => {
    setError(null);
    try {
      const next = advanceSceneRun(session, scene, ev);
      setSession(next); setEvents(e => [...e, ev]);
      setInput(next.phase === "repair" ? next.forms[next.forms.length - 1]!.first : "");      // the own text is corrected, not typed again
    } catch { setError("Спершу напиши відповідь."); }
  };
  async function finish(ev: SceneEvent) {
    let done: SceneSession;
    try { done = advanceSceneRun(session, scene, ev); } catch { setError("Скажи відповідь уголос і познач це або напиши її."); return; }
    if (!learner) { setSession(done); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    const { repository, snapshot, onSaved } = saving!;
    try {
      const next = completeSceneRun(snapshot.state, done, scene);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();                          // success only after a fresh, exact readback
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      setSavedDue(verified.state.cards[scene.id]?.due ?? null);
      onSaved(verified); setSession(done); setEvents(e => [...e, ev]); setSaveState("saved");
      try { sceneDrafts.clear(scene.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Відповіді залишилися на екрані. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }
  const submit = (e: FormEvent) => { e.preventDefault(); act({ type: "SUBMIT", text: input }); };
  const chosen = picks.filter(p => p !== null).length, asked = scene.questions.length;
  const title = { watch: scene.title_uk, key: "Про що вони говорили", form: `Репліка ${at + 1} з ${of}: стандартною мовою`, repair: "Спробуй ще раз", form_key: form?.correct || form?.repair?.correct ? "Так пишуть" : "Порівняй",
    own: "Тепер твоя ситуація", recall: `Репліка ${at + 1} з ${of}: з пам'яті`, compare: "Порівняй із розмовою", done: "Готово" }[session.phase];
  const errorNote = error && <p className="feedback error" role="alert">{error}</p>;
  const saveLabel = (idle: string) => saveState === "saving" ? "Зберігаю…" : idle;

  return (
    <section className="panel" aria-labelledby="scene-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow"><span>{check ? "Навчання · репліки через тиждень" : `${videoOf(scene).title_uk} · сцена ${scene.order}`}</span></p>
      <h1 id="scene-title" ref={heading} tabIndex={-1}>{title}</h1>
      <TaskKind id={scene.id} answered={session.phase === "done"} />
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене завдання відновлено з цього пристрою — з того самого кроку; дані відповіді збережено.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {session.phase === "watch" && (<>
        <p>{scene.situation_uk}</p>
        <TrustNote of={scene} />
        <p>Прочитай питання, а тоді дивись сцену без субтитрів: <span className="time-range">{times(scene)}</span>. Час приблизний.</p>
        <VideoGone url={sceneUrl(videoOf(scene), scene, false)} />
        <p className="actions"><SceneLink scene={scene} label="Відкрити сцену на YouTube" /></p>
        <details><summary>Відео не відкривається?</summary><p className="muted">Для нього потрібен інтернет, а іноді YouTube прибирає відео. Повернись до сцени пізніше: вибрані відповіді залишаться, у прогрес нічого не запишеться.</p></details>
        <form onSubmit={e => { e.preventDefault(); if (chosen === asked) act({ type: "ANSWER", options: picks as number[] }); }}>
          {scene.questions.map((q, i) => (
            <fieldset key={q.prompt_fi} className="choices-set">
              <legend><span className="muted">{i + 1}. </span><span lang="fi">{q.prompt_fi}</span></legend>
              {q.options_fi.map((o, n) => <label key={o} className="radio"><input type="radio" name={`scene-q${i}`} checked={picks[i] === n} onChange={() => setPicks(p => p.map((x, k) => k === i ? n : x))} /> <span lang="fi">{o}</span></label>)}
            </fieldset>))}
          <p className="muted" id="scene-chosen">{chosen < asked ? `Вибрано ${chosen} з ${asked}. ` : ""}Після звірки відповіді вже не змінити, а розмову покажемо текстом.</p>
          <div className="actions"><button type="submit" className="btn" disabled={chosen < asked} aria-describedby="scene-chosen">Звірити відповіді</button></div>
        </form>
      </>)}

      {session.phase === "key" && (<>
        <div className="feedback" role="status"><p>Правильно: {sceneCounts(session, scene).questions.right} з {asked}.</p></div>
        <SceneKey scene={scene} answers={session.answers} />
        <SceneScript scene={scene} />
        <p>Подивись сцену ще раз, тепер уже знаючи текст.</p>
        <p className="actions"><SceneLink scene={scene} subtitled label="Сцена із субтитрами" /></p>
        <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>Далі: {countUk(of, LINES)} стандартною мовою</button></div>
      </>)}

      {(session.phase === "form" || session.phase === "repair") && (<>
        <p>У сцені кажуть: <strong lang="fi">{line.spoken_fi}</strong></p>
        <p className="muted">{line.meaning_uk}</p>
        {session.phase === "form" && at === 0 && <p>Так говорять. На письмі, у листі чи в офіційній розмові потрібні повні форми. Запиши те саме ними.</p>}
        {session.phase === "repair" && form && <div className="feedback" role="status" data-testid="scene-cue">
          <p>Такого варіанта немає серед записаних. Це не обов'язково помилка. Перевір виділені слова й чи нічого не пропущено:</p>
          <p lang="fi">{lineCue(line, form.first).map((w, i) => <span key={i}>{i > 0 && " "}{w.shared ? w.word : <mark className="discovery-target">{w.word}</mark>}</span>)}</p>
        </div>}
        <form onSubmit={submit} noValidate>
          <label className="field" htmlFor="scene-line">{session.phase === "form" ? "Те саме стандартною мовою" : "Твій виправлений варіант"}</label>
          <textarea id="scene-line" className="answer" lang="fi" rows={line.spoken_fi.length > 40 ? 3 : 2} autoCapitalize="none" spellCheck={false} maxLength={400} value={input} onChange={e => setInput(e.target.value)} />
          <FinnishLetters target="scene-line" />
          {errorNote}
          <div className="actions"><button type="submit" className="btn" disabled={!input.trim()}>Перевірити</button></div>
        </form>
      </>)}

      {session.phase === "form_key" && form && (<>
        <div className="feedback" role="status">
          <p>{form.correct ? "Збігається з першої спроби." : form.repair?.correct ? "Після виправлення збігається." : "Серед записаних варіантів твого немає. Порівняй слово за словом."}</p>
          <LineKey line={line} own={form.repair?.text ?? form.first} />
        </div>
        <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>{session.forms.length < of ? "Далі: наступна репліка" : "Далі: твоя ситуація"}</button></div>
      </>)}

      {session.phase === "own" && (<>
        <p className="prompt" lang="fi">{scene.own_fi}</p>
        <p>Скажи це вголос, як у ресторані, а якщо хочеш — напиши. Тут можна говорити розмовною. Відповідь не оцінюється.</p>
        <OwnTakeRecorder consent={consent} onConsent={setConsent} url={take} onUrl={setTake} maxMs={OWN_TAKE_MAX_MS} audioLabel="Твій запис відповіді" deniedHint="Скажи відповідь уголос без запису."
          hint="Послухай себе: чи зрозумів би офіціант, що сталося і чого ти хочеш?" />
        <label className="radio"><input type="checkbox" checked={aloud} onChange={e => setAloud(e.target.checked)} /> <span>Відповідь сказано вголос</span></label>
        <form onSubmit={e => { e.preventDefault(); void finish({ type: "OWN", text: input, voice: aloud || !!take }); }} noValidate>
          <label className="field" htmlFor="scene-own">Твоя відповідь фінською (якщо пишеш)</label>
          <textarea id="scene-own" className="answer" lang="fi" rows={4} spellCheck={false} maxLength={1200} value={input} onChange={e => setInput(e.target.value)} />
          <FinnishLetters target="scene-own" />
          {errorNote}
          <div className="actions"><button type="submit" className="btn" disabled={saveState === "saving" || (!input.trim() && !aloud && !take)}>{saveLabel("Завершити сцену")}</button></div>
        </form>
      </>)}

      {session.phase === "recall" && (<>
        {at === 0 && <p>Тиждень тому ти дивився (дивилася) сцену «{scene.title_uk}». {scene.situation_uk}</p>}
        <p>Як це сказати фінською?</p>
        <p className="prompt">{line.meaning_uk}</p>
        <form onSubmit={submit} noValidate>
          <label className="field" htmlFor="scene-recall">Спершу скажи вголос, потім запиши — розмовною чи стандартною</label>
          <textarea id="scene-recall" className="answer" lang="fi" rows={line.spoken_fi.length > 40 ? 3 : 2} autoCapitalize="none" spellCheck={false} maxLength={400} value={input} onChange={e => setInput(e.target.value)} />
          <FinnishLetters target="scene-recall" />
          {errorNote}
          <div className="actions"><button type="submit" className="btn" disabled={!input.trim()}>{session.recalls.length + 1 < of ? "Далі" : "Порівняти"}</button></div>
        </form>
        <p className="muted">Відповіді з розмови побачиш після останньої репліки.</p>
      </>)}

      {session.phase === "compare" && (<>
        <ul className="skill-lines">{scene.lines.map((l, i) => <li key={l.spoken_fi}>
          <p>{isKnownWording(l, session.recalls[i]!) ? (isStandardForm(l, session.recalls[i]!) ? "Згадано стандартною мовою." : "Згадано так, як у розмові.") : "Інше формулювання: порівняй, чи каже воно те саме."}</p>
          <LineKey line={l} own={session.recalls[i]!} /></li>)}</ul>
        {errorNote}
        <div className="actions"><button type="button" className="btn" disabled={saveState === "saving"} onClick={() => void finish({ type: "CONTINUE" })}>{saveLabel("Завершити")}</button></div>
      </>)}

      {session.phase === "done" && (
        <div className="feedback" role="status" data-testid="scene-done">
          <p>{preview ? "Перегляд завершено. Нічого не збережено." : "Збережено на цьому пристрої."}</p>
          <p>{check ? `З пам'яті, як у розмові чи стандартною мовою: ${sceneCounts(session, scene).lines.right} з ${of}.` : runUk(sceneCounts(session, scene))}</p>
          {learner && !check && savedDue && <p>Ці самі репліки з пам'яті — {whenUk(savedDue, localDate())}.</p>}
          {learner && check && <AfterCheck id={scene.id} state={saving?.snapshot.state} done="Цю сцену завершено." />}
          <div className="actions">
            {learner && saving!.onNext && <button type="button" className="btn" onClick={saving!.onNext}>Наступна сцена</button>}
            <button type="button" className={learner && saving!.onNext ? "btn secondary" : "btn"} onClick={onExit}>До списку</button>
          </div>
        </div>
      )}
      {session.phase === "done" && after}
    </section>
  );
}
