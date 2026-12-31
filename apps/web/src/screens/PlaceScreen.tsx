import { Suspense, useEffect, useState } from "react";
import { clearDeedNote, deedDoneOn, deedNote, discoveryStatus, everTried, externalRecall, pictureRecall, pictureRepeatsDue, hospodarAtPlace, localDate, markDeed, placeParts, placeProgress, PLACE_PART_SHOWN_WHOLE, scenarioCheckOf, scenarioProgress, scriptedScenario, setDeedNote, setScenarioCheck, unmarkDeed, type ScriptedStep, DEED_NOTE_MAX_CHARS, DEED_WENT, type DeedLog, type DeedWent, type PlacePart, type LearnerState, type PlaceId, type YkiSkill, type StudyWord } from "@hospodar/domain";
import { onDeedsChanged, readDeeds, updateDeeds } from "../storage/deeds.ts";
import { readScenarioChecks, updateScenarioChecks } from "../storage/scenarioChecks.ts";
import { scenarioScriptFor } from "../content/scenarioScripts.ts";
import { placeIndex, places, practiceIdsOf, viewOfSkill, type Quest, type QuestView } from "../content/places.ts";
import { Icon } from "../ui/icons.tsx";
import { PlaceGlyph } from "../ui/PlaceGlyph.tsx";
import { Hospodar } from "../ui/Hospodar.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { lazyPart } from "../ui/lazyPart.ts";
import { WarmUpBox } from "./WarmUp.tsx";
import { countUk, whenUk } from "../ui/formatUk.ts";
import { externalMissions } from "../content/externalMissions.ts";
import { pictureBank, pictureMissions } from "../content/pictureMissions.ts";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { againUk } from "../ui/checkAgain.tsx";

const WORDS_NOTE = "Слова й фрази з реченнями";
const ThemeWordsNote = lazyPart(() => import("../ui/ThemeWordsNote.tsx").then(m => m.ThemeWordsNote), () => WORDS_NOTE);

const PART_UK: Record<PlacePart, { title: string; fi?: string }> = {
  reading: { title: "Читання", fi: "Tekstin ymmärtäminen" }, listening: { title: "Аудіювання", fi: "Puheen ymmärtäminen" },
  speaking: { title: "Говоріння", fi: "Puhuminen" }, writing: { title: "Письмо", fi: "Kirjoittaminen" },
  phrases: { title: "Фрази й слова" }, world: { title: "Фото, живий голос і зовнішні джерела" },
};
/** Which long parts the learner unfolded in a place: kept for this visit of the app only, so coming back from a quest does not fold them again. */
const OPENED = new Map<PlaceId, ReadonlySet<PlacePart>>();

/**
 * One place of «Моє господарство»: what being "господар" here means in real life, the real missions
 * of this place, the honest keys and the open door. Never locked; nothing decays (R08-MOT, GAM-01).
 */
export function PlaceScreen({ id, state, open, onHome, words = null, guide = false }: {
  id: PlaceId; state: LearnerState; open: (view: QuestView, itemId: string, scenarioNote?: string) => void; onHome: () => void; guide?: boolean;
  /** The way to the ready word set of this place in «Мій словник», and the words already there. */
  words?: { list: readonly StudyWord[]; open: () => void } | null;
}) {
  const place = places.find(p => p.id === id)!;
  // Private real-life marks and reflections: one copy for the whole screen, so a saved reflection shows at the top at once.
  const [deeds, setDeeds] = useState(readDeeds);
  const [deedError, setDeedError] = useState<string | null>(null);
  useEffect(() => onDeedsChanged(() => setDeeds(readDeeds())), []);   // another tab marked, removed or erased
  const saveDeeds = (change: (current: DeedLog) => DeedLog): boolean => {
    try { setDeeds(updateDeeds(change)); setDeedError(null); return true; }
    catch { setDeeds(readDeeds()); setDeedError("Браузер не зберіг зміну. Нічого не змінено."); return false; }
  };
  const lastTime = deedNote(deeds, id);
  const progress = placeProgress(state, placeIndex).find(p => p.place === id)!;
  const tried = (prefix: string) => everTried(state, prefix);
  const today = localDate();
  /** A mission's later own recall (laterRecall.ts): its day, and the place opens it directly. */
  const recallOf = (q: Quest) => {
    if (q.view === "pictures") {
      const p = pictureMissions.find(x => x.lesson.lesson_id === q.itemId);
      return p ? pictureRecall(p.lesson, state, today) : null;
    }
    const m = q.view === "external" ? externalMissions.find(x => x.id === q.itemId) : undefined;
    return m ? externalRecall(m, state, today) : null;
  };
  /** The photo of this place that comes back today in place of one described a week ago (pictureRepeat.ts). */
  const newPhoto = pictureRepeatsDue(pictureBank(state), state, today).find(r => r.place === id)?.next.lesson_id ?? null;
  const away = (q: Quest) => q.view !== "pictures" ? "без зразка"
    : pictureMissions.find(x => x.lesson.lesson_id === q.itemId)?.audio ? "без фото, запису й зразка" : "без фото й зразка";
  /** The scenes of a filmed conversation: their record is a mission card (discoveryStatus), not a diagnostic answer. */
  const scenesOf = (q: Quest) => (q.sceneIds ?? []).map(sid => ({ id: sid, state: discoveryStatus({ id: sid }, state, today).state }));
  /** A set of short recordings, a told story, a set of phone calls or of writing tasks keeps the same kind of record. */
  const briefOf = (q: Quest) => discoveryStatus({ id: q.itemId }, state, today);
  const status = (q: Quest) => {
    if (q.view === "tasktext") {
      const b = briefOf(q);
      const again = againUk(b, today); if (again) return again;
      return b.state === "new" ? "пишеш і показуєш у тексті все, що просили · ще не пройдено" : b.state === "due" ? "перше завдання зроблено · сьогодні — друге" : b.state === "waiting" ? `перше завдання зроблено · друге — ${whenUk(b.opens, today)}` : "пройдено";
    }
    if (q.view === "twice") {
      const b = briefOf(q);
      const again = againUk(b, today); if (again) return again;
      return b.state === "new" ? "запис звучить двічі, далі пояснення · ще не пройдено" : b.state === "due" ? "перший запис пройдено · сьогодні — новий" : b.state === "waiting" ? `перший запис пройдено · новий — ${whenUk(b.opens, localDate())}` : "пройдено обидва записи";
    }
    if (q.view === "real") {
      const b = briefOf(q);
      const again = againUk(b, today); if (again) return again;
      return b.state === "new" ? "живі тексти й записи, 10 питань · ще не пройдено" : b.state === "due" ? "пройдено · сьогодні — новий текст і новий запис" : b.state === "waiting" ? `пройдено · новий текст і запис — ${whenUk(b.opens, localDate())}` : "пройдено двічі";
    }
    if (q.view === "taskspeak") {
      const b = briefOf(q);
      const again = againUk(b, today); if (again) return again;
      return b.state === "new" ? "кажеш усе, що просять, і перевіряєш себе · ще не пройдено" : b.state === "due" ? "перше завдання зроблено · сьогодні — друге" : b.state === "waiting" ? `перше завдання зроблено · друге — ${whenUk(b.opens, today)}` : "пройдено";
    }
    if (q.view === "calls") {
      const b = briefOf(q);
      const again = againUk(b, today); if (again) return again;
      return b.state === "new" ? "відповідаєш одразу, вголос · ще не пробував(ла)" : b.state === "due" ? "ти вже пробував(ла) · сьогодні — новий дзвінок" : b.state === "waiting" ? `ти вже пробував(ла) · новий дзвінок — ${whenUk(b.opens, today)}` : "пройдено";
    }
    if (q.view === "deals") {
      const b = briefOf(q);
      const again = againUk(b, today); if (again) return again;
      return b.state === "new" ? "твоя картка, твої рішення · ще не пробував(ла)" : b.state === "due" ? "ти вже пробував(ла) · сьогодні — нова розмова" : b.state === "waiting" ? `ти вже пробував(ла) · нова розмова — ${whenUk(b.opens, today)}` : "обидві розмови пройдено";
    }
    if (q.view === "matters") {
      const b = briefOf(q);
      const again = againUk(b, today); if (again) return again;
      return b.state === "new" ? "від першої пропозиції до зміни планів · ще не пробував(ла)" : b.state === "due" ? "пройдено · сьогодні — розповісти з пам'яті" : b.state === "waiting" ? `пройдено · розповісти з пам'яті — ${whenUk(b.opens, today)}` : "пройдено до кінця";
    }
    if (q.view === "told") {
      const b = briefOf(q);
      const again = againUk(b, today); if (again) return again;
      return b.state === "new" ? "історія на слух, потім твоя · ще не пробував(ла)" : b.state === "due" ? "ти вже пробував(ла) · сьогодні — нова історія" : b.state === "waiting" ? `ти вже пробував(ла) · нова історія — ${whenUk(b.opens, today)}` : "пройдено";
    }
    if (q.view === "briefs") {
      const b = briefOf(q);
      const again = againUk(b, today); if (again) return again;
      return b.state === "new" ? "3 записи до пів хвилини · ще не пробував(ла)" : b.state === "due" ? "ти вже пробував(ла) · сьогодні — нові записи" : b.state === "waiting" ? `ти вже пробував(ла) · нові записи — ${whenUk(b.opens, today)}` : "пройдено";
    }
    if (q.view === "scenes") {
      const s = scenesOf(q), due = s.filter(x => x.state === "due").length;
      return `${countUk(s.length, ["сцена", "сцени", "сцен"])} на YouTube · пройдено ${s.filter(x => x.state !== "new").length}${due ? ` · сьогодні — з пам'яті: ${due}` : ""}`;
    }
    const r = recallOf(q);
    if (r?.state === "due") return `ти вже пробував(ла) · сьогодні — з пам'яті, ${away(q)}`;
    if (r?.state === "upcoming") return `ти вже пробував(ла) · з пам'яті — ${whenUk(r.opens, today)}`;
    if (q.view === "pictures" && q.itemId === newPhoto) return "ще не пробував(ла) · сьогодні — нове фото на знайому тему";
    if (q.view !== "practice") return tried(q.taskPrefix ?? q.itemId) ? "ти вже пробував(ла)" : "ще не пробував(ла)";
    const ids = practiceIdsOf(id, q.practiceKind!);
    return `${countUk(ids.length, ["картка", "картки", "карток"])} · пройдено ${ids.filter(tried).length}`;
  };
  const go = (q: Quest) => {
    if (q.view === "scenes") { const s = scenesOf(q); return open("scenes", (s.find(x => x.state === "due") ?? s.find(x => x.state === "new") ?? s[0]!).id); }
    if (recallOf(q)?.state === "due") return open(q.view === "pictures" ? "pictures" : "external", `${q.itemId}-later`);
    if (q.view !== "practice") return open(q.view, q.itemId);
    const ids = practiceIdsOf(id, q.practiceKind!);
    open("practice", ids.find(c => !tried(c)) ?? ids[0]!);
  };

  // The place by exam parts: one next quest per part, the rest one step away (placeParts).
  const parts = placeParts(place.quests, q => {
    if (q.view === "scenes") { const s = scenesOf(q); return { started: s.some(x => x.state !== "new"), finished: s.every(x => x.state !== "new"), due: s.some(x => x.state === "due") }; }
    if (q.view === "briefs" || q.view === "told" || q.view === "calls" || q.view === "deals" || q.view === "matters" || q.view === "tasktext" || q.view === "taskspeak" || q.view === "twice" || q.view === "real") { const b = briefOf(q).state; return { started: b !== "new", finished: b !== "new", due: b === "due" }; }
    const due = recallOf(q)?.state === "due" || (q.view === "pictures" && q.itemId === newPhoto);
    if (q.view !== "practice") { const t = tried(q.taskPrefix ?? q.itemId); return { started: t, finished: t, due }; }
    const ids = practiceIdsOf(id, q.practiceKind!);
    return { started: ids.some(tried), finished: ids.every(tried), due };
  });
  const [openParts, setOpenParts] = useState<ReadonlySet<PlacePart>>(() => OPENED.get(id) ?? new Set());
  const rememberPart = (part: PlacePart, isOpen: boolean) => {
    if (openParts.has(part) === isOpen) return;
    const next = new Set(openParts); if (isOpen) next.add(part); else next.delete(part);
    OPENED.set(id, next); setOpenParts(next);
  };
  const row = (q: Quest) => (
    <li key={`${q.view}-${q.itemId}`}><button type="button" className="choice" onClick={() => go(q)}>
      <span>{q.kindUk} · <span lang={q.titleLang}>{q.titleLang === "uk" ? <UkWithFi text={q.title} /> : q.title}</span></span>
      <small>{status(q)}</small>
    </button></li>
  );

  const scenario = place.scenario ? scenarioProgress(state, place.scenario) : null;
  // task-based: the 20-minute run — role, a condition that changes at every step, the learner's own task-success checks.
  const script = place.scenario ? scenarioScriptFor(id) : null;
  const run = place.scenario ? scriptedScenario(place.scenario, script) : null;
  const [checks, setChecks] = useState(readScenarioChecks);
  const verb: Record<YkiSkill, string> = { reading: "Зрозумій текст", listening: "Зрозумій на слух", speaking: "Скажи", writing: "Напиши" };
  const titleOfStep = (itemId: string) => place.quests.find(q => q.itemId === itemId)?.title ?? itemId;
  const stepStatus = { done: "є самостійна спроба", supported: "є спроба з підтримкою", archived: "є попередня спроба — подробиці не збережені" } as const;
  const openStep = (i: number) => {
    const step = scenario?.steps[i];
    if (step) open(viewOfSkill(step.skill), step.itemId, run?.[i]?.condition_uk);
  };

  return (
    <section className="panel place" aria-labelledby="place-title">
      <p className="eyebrow"><Icon name="home" size={18} /> <span>Моє господарство</span></p>
      <div className="place-head">
        <PlaceGlyph open={progress.doorOpen} size={72} />
        <div>
          <h1 id="place-title">{place.title_uk}</h1>
          <p className="place-fi" lang="fi">{place.title_fi}</p>
        </div>
      </div>
      <p className="place-goal"><strong>Бути тут господарем:</strong> <UkWithFi text={place.goal_uk} /></p>
      <TrustNote many of={place.quests.map(q => q.itemId)}>Письмо й говоріння не оцінюються автоматично.</TrustNote>
      {lastTime && (lastTime.next_uk || lastTime.went !== "well") && (
        <p className="plan-back" data-testid="deed-last-time"><strong>Минулого разу в житті — {WENT_UK[lastTime.went].toLowerCase()}.</strong>
          {lastTime.next_uk && <> Твоя нотатка на наступний раз: «{lastTime.next_uk}»</>}
          {lastTime.went !== "well" && <> Можеш спершу потренувати цю ситуацію нижче.</>}</p>
      )}

      <dl className="place-status">
        <div><dt>Двері</dt><dd data-testid="place-door">{progress.doorOpen ? "відчинені" : "ще зачинені"}</dd></div>
        <div><dt><Icon name="key" size={18} /> Ключі</dt><dd data-testid="place-keys">{progress.keys}</dd></div>
        <div><dt>Спроби фінською</dt><dd>{progress.practice}</dd></div>
      </dl>

      {!!state.archivedDiagnosticIds?.length && <p className="muted">Давні спроби залишають двері відчиненими. Відомі перші результати зберігаються навіть без тексту відповіді. Невідомі результати не додаються до лічильників; повтор не додає нового ключа.</p>}

      {guide && <Hospodar size={80} says={hospodarAtPlace(progress.doorOpen)} />}

      {scenario && (
        <section className="scenario" aria-labelledby="scenario-title" data-complete={scenario.complete ? "yes" : "no"}>
          <h2 id="scenario-title">Ціла справа: від розуміння до дії</h2>
          {run && script && (
            <div className="scenario-role" data-testid="scenario-role">
              <p><strong>Твоя роль:</strong> {script.role_uk}</p>
              <p><strong>Мета:</strong> <UkWithFi text={script.goal_uk} /></p>
              <p className="muted">Орієнтовно {countUk(script.minutes, ["хвилина", "хвилини", "хвилин"])}, без таймера. На кожному кроці умова змінюється.</p>
            </div>
          )}
          <ol className="scenario-steps">
            {scenario.steps.map((st, i) => (
              <li key={st.itemId} data-status={st.status}>
                <span>{verb[st.skill]} · <span lang="fi">{titleOfStep(st.itemId)}</span></span>
                {(st.status !== "todo" || scenario.next === i) && <small className="muted"> — {[st.status !== "todo" && stepStatus[st.status], scenario.next === i && "наступний крок"].filter(Boolean).join(" · ")}</small>}
                {run && scenario.next === i && <p className="scenario-condition" data-testid="scenario-condition">{run[i]!.condition_uk}</p>}
                {st.status !== "todo" && <div className="actions"><button type="button" className="btn secondary" onClick={() => openStep(i)} aria-label={`Повторити крок: ${verb[st.skill]} · ${titleOfStep(st.itemId)}`}>Повторити крок</button></div>}
                {run && st.status !== "todo" && (
                  <StepCheck place={id} step={run[i]!} met={scenarioCheckOf(checks, id, st.skill)}
                    save={met => { try { setChecks(updateScenarioChecks(c => setScenarioCheck(c, id, run[i]!, met))); return true; } catch { setChecks(readScenarioChecks()); return false; } }} />
                )}
              </li>
            ))}
          </ol>
          {scenario.next !== null
            ? <button type="button" className="btn" onClick={() => openStep(scenario.next!)}>
                {scenario.next === 0 ? "Почати справу" : `Продовжити: крок ${scenario.next + 1} з ${scenario.steps.length}`}</button>
            : <p className="voice-status" role="status" data-testid="scenario-done">
                Є спроби в усіх кроках справи. {scenario.steps.some(st => st.status === "supported") && "Деякі спроби зроблено з підтримкою. Можеш повторити їх без неї. "}
                {scenario.steps.some(st => st.status === "archived") && "Подробиці давніх спроб не збережені; їхню самостійність не визначаємо. "}
                Письмо й говоріння не оцінюються автоматично. Це практика, не оцінка.</p>}
        </section>
      )}

      <h2 id="quests-title">Справи тут</h2>
      <div data-testid="place-quests">
        {parts.map(pt => {
          const { title, fi } = PART_UK[pt.part];
          const whole = pt.total <= PLACE_PART_SHOWN_WHOLE;
          const first = pt.next ?? pt.quests[0]!;
          const rest = pt.quests.filter(q => q !== first);
          return (
            <section key={pt.part} className="place-part" data-testid={`part-${pt.part}`} aria-labelledby={`part-${pt.part}-title`}>
              <div className="part-head"><h3 id={`part-${pt.part}-title`}>{title}{fi && <> · <span lang="fi">{fi}</span></>}</h3>
                <p className="muted" data-testid={`part-${pt.part}-count`}><span className="visually-hidden">Ти вже пробував(ла): </span>{pt.started} з {pt.total}</p></div>
              {pt.reason !== "new" && <p className="muted part-note">{pt.reason === "due" ? "Сьогодні тут справа з пам'яті." : "Нового тут не лишилося — повторити можна будь-що."}</p>}
              <ul className="choices" aria-label={`${title}: ${whole ? "справи" : pt.reason === null ? "перша справа" : "наступна справа"}`}>
                {(whole ? pt.quests : [first]).map(row)}
                {pt.part === "phrases" && words && (
                  <li><button type="button" className="choice" data-testid="place-words" onClick={words.open}>
                    <span>Мій словник · Слова теми</span>
                    <small><Suspense fallback={WORDS_NOTE}><ThemeWordsNote place={id} words={words.list} /></Suspense></small></button></li>
                )}
              </ul>
              {!whole && (
                <details className="part-rest" open={openParts.has(pt.part)} onToggle={e => rememberPart(pt.part, e.currentTarget.open)}>
                  <summary>Ще {countUk(rest.length, ["справа", "справи", "справ"])}</summary>
                  <ul className="choices" aria-label={`${title}: решта справ`}>{rest.map(row)}</ul>
                </details>
              )}
            </section>
          );
        })}
      </div>

      <h2>Справа в реальному житті</h2>
      <p><UkWithFi text={place.deed_uk} /></p>
      <WarmUpBox place={place.id} state={state} lastTimeNext={lastTime?.next_uk || null} />
      <DeedMark place={place.id} log={deeds} save={saveDeeds} error={deedError} />

      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

/**
 * task-based: after a step, the learner checks the step's task-success criteria themselves (what the task asked for, not
 * Finnish correctness). Saved on this device; a self-report, never a grade; "nothing met" is a valid honest answer.
 */
function StepCheck({ place, step, met, save }: { place: PlaceId; step: ScriptedStep; met: number[] | null; save: (met: number[]) => boolean }) {
  const [marks, setMarks] = useState<number[]>(met ?? []);
  const [editing, setEditing] = useState(met === null);
  const [error, setError] = useState<string | null>(null);
  if (!editing && met) return (
    <p className="muted" data-testid={`scenario-checked-${step.skill}`}>Твоя самоперевірка: {met.length} з {step.success_uk.length}.{" "}
      <button type="button" className="link-btn" onClick={() => { setMarks(met); setEditing(true); }}>Змінити</button></p>
  );
  return (
    <fieldset className="choices-set scenario-check" data-testid={`scenario-check-${step.skill}`}>
      <legend>Чи вдалося те, що просила ситуація? <span className="muted">(самоперевірка — не оцінка)</span></legend>
      {step.success_uk.map((c, i) => (
        <label key={c} className="radio"><input type="checkbox" name={`check-${place}-${step.skill}`} checked={marks.includes(i)}
          onChange={e => setMarks(m => e.target.checked ? [...m, i] : m.filter(x => x !== i))} /> {c}</label>
      ))}
      {error && <p className="feedback error" role="alert">{error}</p>}
      <div className="actions"><button type="button" className="btn secondary" onClick={() => {
        if (save(marks)) { setEditing(false); setError(null); } else setError("Браузер не зберіг самоперевірку. Нічого не змінено.");
      }}>Зберегти самоперевірку</button></div>
    </fieldset>
  );
}

const WENT_UK: Record<DeedWent, string> = { well: "Вдалося", partly: "Частково", hard: "Було важко" };

/**
 * real-world-interaction: an optional private mark that the learner did the deed in real life, and after it an optional
 * short reflection (how it went; what to say differently next time) that comes back at the top of this place next time.
 * Only on this device, never graded or counted, never part of progress or export; removable together with the mark.
 */
function DeedMark({ place, log, save, error }: { place: PlaceId; log: DeedLog; save: (change: (current: DeedLog) => DeedLog) => boolean; error: string | null }) {
  const done = deedDoneOn(log, place);
  const note = deedNote(log, place);
  const [editing, setEditing] = useState(false);
  const [went, setWent] = useState<DeedWent | null>(note?.went ?? null);
  const [text, setText] = useState(note?.next_uk ?? "");
  const [formError, setFormError] = useState<string | null>(null);
  const showForm = !!done && (!note || editing);
  const submit = () => {
    if (!went) { setFormError("Обери, як пройшло."); return; }
    setFormError(null);
    if (save(current => setDeedNote(current, place, went, text))) setEditing(false);
  };
  return (
    <div className="deed" data-testid="deed">
      {done
        ? <p className="voice-status" role="status">Ти позначив(ла): зроблено {new Date(`${done}T12:00:00`).toLocaleDateString("uk-UA")}.</p>
        : null}
      <p className="muted">Необов'язково. Застосунок цього не перевіряє. Позначка приватна: лише на цьому пристрої, без оцінки, не входить у прогрес, рівень чи копію даних.</p>
      {showForm && (
        <fieldset className="choices-set deed-reflection" data-testid="deed-reflection">
          <legend>Як пройшло? (за бажанням, лише для тебе)</legend>
          {DEED_WENT.map(w => (
            <label key={w} className="radio"><input type="radio" name={`went-${place}`} checked={went === w} onChange={() => setWent(w)} /> {WENT_UK[w]}</label>
          ))}
          <label className="field" htmlFor={`deed-next-${place}`}>Що наступного разу скажеш чи зробиш інакше? Будь-якою мовою.</label>
          <textarea id={`deed-next-${place}`} className="plan-notes" rows={2} maxLength={DEED_NOTE_MAX_CHARS} value={text} onChange={e => setText(e.target.value)} />
          <p className="muted">Нотатка з'явиться вгорі цього місця наступного разу. Вона не оцінюється й не потрапляє в копію даних.</p>
          {formError && <p className="feedback error" role="alert">{formError}</p>}
          <div className="actions">
            <button type="button" className="btn secondary" onClick={submit}>Зберегти нотатку</button>
            {editing && <button type="button" className="btn secondary" onClick={() => { setEditing(false); setWent(note?.went ?? null); setText(note?.next_uk ?? ""); }}>Скасувати</button>}
          </div>
        </fieldset>
      )}
      {done && note && !editing && (
        <div data-testid="deed-note">
          <p><strong>Як пройшло:</strong> {WENT_UK[note.went]}{note.next_uk && <> · <strong>Наступного разу:</strong> {note.next_uk}</>}</p>
          <div className="actions">
            <button type="button" className="btn secondary" onClick={() => setEditing(true)}>Змінити нотатку</button>
            <button type="button" className="btn secondary" onClick={() => { if (save(current => clearDeedNote(current, place))) { setWent(null); setText(""); } }}>Видалити нотатку</button>
          </div>
        </div>
      )}
      <div className="actions">
        {done
          ? <button type="button" className="btn secondary" onClick={() => { if (save(current => unmarkDeed(current, place))) { setWent(null); setText(""); setEditing(false); } }}>Зняти позначку</button>
          : <button type="button" className="btn secondary" onClick={() => save(current => markDeed(current, place, localDate()))}>Я зробив(ла) це в житті</button>}
      </div>
      {error && <p className="feedback error" role="alert">{error}</p>}
    </div>
  );
}

