import { useState } from "react";
import { COURSE_DEFAULT_STAGE, COURSE_STAGES, courseNext, courseNextReturn, courseStart, courseUnitProgress, followedCourse, goalPlaces, goalRecord, localDate,
  focusChoice, type CourseScore, type CourseStageId, type CourseStepKind, type CourseUnit, type CourseUnitProgress, type GoalRecord, type LearnerState } from "@hospodar/domain";
import { courseGoal, courseStage, courseStages, courseStepMinutes, courseTask, courseUnit, courseUnits, moveTasks, type CourseTaskInfo } from "../content/course.ts";
import { courseKit, firstScore, moreFor } from "../content/courseMore.ts";
import { adviceFor } from "../content/startPacks.ts";
import { diagnosticAvailable } from "../content/diagnostic.ts";
import { StartReason, startStepLeft, startStepUk } from "../ui/StartReason.tsx";
import { formChecksDue } from "../content/formChecks.ts";
import { places } from "../content/places.ts";
import { writeGoals } from "../storage/goals.ts";
import { Icon } from "../ui/icons.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { countUk, whenUk } from "../ui/formatUk.ts";

/** What each step asks for, in the learner's words; phrases and the form serve all four skills. */
export const COURSE_STEP_UK: Record<CourseStepKind, string> = { reading: "Прочитай", listening: "Послухай", phrases: "Фрази теми", form: "Граматика", speaking: "Скажи", writing: "Напиши" };
/** The first answers of a finished task in words: a count, never a grade. */
export const firstTryUk = (s: CourseScore) => s.of === 1 ? (s.right ? "перша відповідь була правильна" : "перша відповідь була неправильна") : `з першого разу правильно ${s.right} з ${s.of}`;
const COURSE_KIND_UK: Record<CourseStepKind, string> = { reading: "Читання", listening: "Аудіювання", phrases: "Фрази", form: "Граматика", speaking: "Говоріння", writing: "Письмо" };
export const unitName = (u: CourseUnit) => `${places.find(p => p.id === u.place)!.title_uk} · ${courseStage(u.stage).title}`;
const cards = (n: number) => countUk(n, ["картка", "картки", "карток"]);
const Title = ({ t }: { t: CourseTaskInfo }) => t.lang === "fi" ? <span lang="fi">{t.title}</span> : <UkWithFi text={t.title} />;

/** Stages the learner unfolded on this page visit, so Back and «До курсу» show the list as it was left. */
let unfolded: ReadonlySet<CourseStageId> | null = null;

/** One line about a unit in the list: what is left and when it comes back — never a grade. */
function unitStatus(p: CourseUnitProgress, today: string): string {
  if (p.next !== null) return p.started ? `зроблено кроків: ${p.complete} з ${p.steps.length}` : `${countUk(p.steps.length, ["крок", "кроки", "кроків"])} · ≈ ${p.unit.steps.reduce((n, s) => n + courseStepMinutes(s), 0)} хв`;
  if (p.back.state === "waiting") return `пройдено · нова ситуація — ${whenUk(p.back.opens, today)}`;
  return p.back.state === "due" ? "пройдено · нова ситуація чекає сьогодні" : p.back.state === "done" ? "пройдено разом із новою ситуацією" : "пройдено";
}

/**
 * «Курс за темами» (LEARN-02, AC-03, MODE-05): the nine places of «Моє господарство» at three stages. Without a unit — the
 * whole course with its next step; with one — that unit's goal, its steps in order and the new situation a week later.
 * Every step of every unit opens at any time. Whether the course leads Home and the session plan is the learner's own
 * switch, stored with their goals; opening a step never moves their place in the course by itself.
 */
export function CourseScreen({ unitId, state, goals, onGoals, onUnit, onTask, onHome, onStartCheck, onDiagnostic }: {
  unitId: string | null; state: LearnerState; goals: GoalRecord | null; onGoals: (r: GoalRecord) => void;
  onUnit: (id: string | null) => void; onTask: (t: CourseTaskInfo, unit: string) => void; onHome: () => void;
  onStartCheck: () => void; onDiagnostic: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const today = localDate();
  const led = followedCourse(goals), goalIds = goalPlaces(goals);
  const position = { at: goals?.course?.at ?? null, goals: goalIds };
  /** The learner's own choice only: the goals stay, a skill focus gives way to the course (one thing leads the new tasks). */
  function follow(on: boolean, at: string | null): boolean {
    const next = goalRecord(goals?.goals ?? [], goals?.seen ?? today, on ? null : focusChoice(goals), { on, at }, goals?.exam);
    try { writeGoals(next); onGoals(next); setError(null); return true; }
    catch { setError("Не вдалося зберегти вибір на цьому пристрої. Нічого не змінено: блоки можна проходити й так."); return false; }
  }
  const unit = courseUnit(unitId);
  const shared = { state, today, led, position, follow, onUnit, onTask, onHome, error };
  return unit ? <Unit key={unit.id} unit={unit} {...shared} /> : <Overview {...shared} onStartCheck={onStartCheck} onDiagnostic={onDiagnostic} />;
}

interface Shared {
  state: LearnerState; today: string; led: { at: string | null } | null; position: { at: string | null; goals: ReturnType<typeof goalPlaces> };
  follow: (on: boolean, at: string | null) => boolean; onUnit: (id: string | null) => void; onTask: (t: CourseTaskInfo, unit: string) => void; onHome: () => void; error: string | null;
}

function Overview({ state, today, led, position, follow, onUnit, onHome, error, onStartCheck, onDiagnostic }: Shared & { onStartCheck: () => void; onDiagnostic: () => void }) {
  const kept = courseUnit(position.at);
  const advice = adviceFor(state);
  const [stage, setStage] = useState<CourseStageId>(kept?.stage ?? advice?.stage ?? COURSE_DEFAULT_STAGE);
  const progress = courseUnits.map(u => courseUnitProgress(u, state, today));
  const next = courseNext(courseUnits, state, position, today, courseKit);
  const later = courseNextReturn(courseUnits, state, today);
  // Before a start the list is folded: the one question on the screen is where to begin.
  const [open, setOpen] = useState<ReadonlySet<CourseStageId>>(() => unfolded ?? new Set(kept ? [(led ? next?.unit.stage : null) ?? kept.stage] : []));
  const toggle = (id: CourseStageId, on: boolean) => {
    if (open.has(id) === on) return;
    const now = new Set(open); if (on) now.add(id); else now.delete(id);
    unfolded = now; setOpen(now);
  };
  return (
    <section className="panel course" aria-labelledby="course-title">
      <p className="eyebrow">Навчання</p>
      <h1 id="course-title">Курс за темами</h1>
      <p>Дев'ять тем іспиту на п'яти сходинках, від A1.3 до B2.1. У кожному блоці ти читаєш, слухаєш, береш фрази й граматику, а потім кажеш і пишеш своє. Через тиждень після блоку тема повертається новою ситуацією.</p>

      {led ? (
        <section className="course-next" aria-labelledby="course-next-title" data-testid="course-next">
          <h2 id="course-next-title">Твій наступний блок</h2>
          {next ? (<>
            <p className="today-title">{unitName(next.unit)}</p>
            <p className="today-why">{next.kind === "return" ? "Минув тиждень після блоку: та сама тема в новій ситуації." : unitStatus(progress.find(p => p.unit === next.unit)!, today)}</p>
            <div className="actions"><button type="button" className="btn" onClick={() => onUnit(next.unit.id)}>Продовжити курс</button></div>
          </>) : <p role="status">Від твоєї сходинки далі пройдено всі блоки.{later && ` Найближча нова ситуація — ${whenUk(later, today)}.`} Будь-який блок можна пройти ще раз.</p>}
        </section>
      ) : (
        <section className="course-next" aria-labelledby="course-start-title" data-testid="course-start">
          {kept ? (<>
            <h2 id="course-start-title">Курс зупинено</h2>
            <p>Твоє місце збережено: {unitName(kept)}.</p>
            <div className="actions"><button type="button" className="btn" onClick={() => follow(true, kept.id)}>Продовжити курс</button></div>
          </>) : (<>
            <h2 id="course-start-title">З якої сходинки почати?</h2>
            {advice ? <div data-testid="course-advice"><p><strong>Радимо: {courseStage(advice.stage).title}.</strong></p><StartReason advice={advice} />
                {startStepLeft(advice) !== "none" && <p><button type="button" className="link-btn" onClick={onStartCheck}>{startStepUk(advice)}</button></p>}</div>
              : diagnosticAvailable && <p data-testid="course-advice">Не знаєш, що обрати? <button type="button" className="link-btn" onClick={onDiagnostic}>Стартова діагностика</button> підкаже.</p>}
            <fieldset className="choices-set">
              <legend className="visually-hidden">Сходинка</legend>
              {courseStages.map(s => (
                <label key={s.id} className="radio"><input type="radio" name="course-stage" checked={stage === s.id} onChange={() => setStage(s.id)} />{" "}
                  <span><strong>{s.title}</strong> <span className="muted">— {s.about_uk}{advice?.stage === s.id && " · радимо тобі"}</span></span></label>
              ))}
            </fieldset>
            <p className="muted">Це складність матеріалів, а не твій рівень. Почати можна будь-де й будь-коли перейти на іншу сходинку.</p>
            <div className="actions"><button type="button" className="btn" onClick={() => { const u = courseStart(courseUnits, stage, position.goals); if (u && follow(true, u.id)) onUnit(u.id); }}>Почати курс</button></div>
          </>)}
          <p className="muted">Головна й план заняття братимуть нові завдання з курсу. Повторення й відкладені перевірки приходитимуть, як і раніше.</p>
        </section>
      )}
      {error && <p className="feedback error" role="alert">{error}</p>}

      <h2>Усі блоки</h2>
      <p className="muted">Нічого не замкнено: відкрий будь-який блок. На блок іде від години до двох; кроки можна розкласти на кілька днів.</p>
      {courseStages.map(s => {
        const mine = progress.filter(p => p.unit.stage === s.id), finished = mine.filter(p => p.next === null).length;
        return (
          <details key={s.id} className="part-rest" open={open.has(s.id)} onToggle={e => toggle(s.id, e.currentTarget.open)} data-testid={`course-stage-${s.id}`}>
            <summary>{s.title} · пройдено блоків: {finished} з {mine.length}</summary>
            {kept && <p className="muted">{s.about_uk}</p>}
            <ul className="choices" aria-label={`Блоки ${s.title}`}>
              {mine.map(p => (
                <li key={p.unit.id}><button type="button" className="choice" data-testid={p.unit.id} onClick={() => onUnit(p.unit.id)}>
                  <span>{places.find(x => x.id === p.unit.place)!.title_uk}</span>
                  <small>{p.next !== null && !p.started ? <span lang="fi">{places.find(x => x.id === p.unit.place)!.title_fi}</span> : unitStatus(p, today)}{led && next?.unit === p.unit && " · наступний"}{position.goals.includes(p.unit.place) && " · твоя мета"}</small>
                </button></li>
              ))}
            </ul>
          </details>
        );
      })}
      <div className="actions">
        <button type="button" className="btn secondary" onClick={onHome}>На головну</button>
        {led && <button type="button" className="btn secondary" onClick={() => follow(false, next?.unit.id ?? position.at)}>Зупинити курс</button>}
      </div>
      {led && <p className="muted">Якщо зупинити курс, місце в ньому збережеться, а головна знову пропонуватиме навички по черзі.</p>}
    </section>
  );
}

function Unit({ unit, state, today, led, position, follow, onUnit, onTask, onHome, error }: Shared & { unit: CourseUnit }) {
  const p = courseUnitProgress(unit, state, today);
  const place = places.find(x => x.id === unit.place)!;
  const siblings = courseUnits.filter(u => u.stage === unit.stage);
  const checks = new Set(formChecksDue(state, today).map(f => f.id));
  const go = (t: CourseTaskInfo) => onTask(t, unit.id);
  /** The task a step opens: its first unfinished one, or its first when everything there is done (once more). */
  const taskOf = (i: number) => courseTask((moveTasks({ kind: "step", unit, step: i }, state)[0] ?? unit.steps[i]!.tasks[0]!).id);
  const what = (i: number) => { const s = unit.steps[i]!; return s.kind === "phrases" ? <>{cards(s.tasks.length)}</> : <Title t={taskOf(i)} />; };
  const back = unit.back ? courseTask(unit.back.id) : null;
  const more = moreFor(unit, state), extra = more && courseTask(more.task.id);              // one more task of the same kind, never a lock
  const onLabel = p.next !== null && <>{COURSE_STEP_UK[unit.steps[p.next]!.kind].toLowerCase()} · {what(p.next)}</>;
  /** How the first answers of a finished step went, all its keyed tasks together. */
  const tried = (i: number): string => {
    const all = unit.steps[i]!.tasks.flatMap(t => firstScore(t.id, state) ?? []);
    return all.length ? ` · ${firstTryUk(all.reduce((n, s) => ({ right: n.right + s.right, of: n.of + s.of })))}` : "";
  };
  const course = led ? courseNext(courseUnits, state, position, today, courseKit) : null;
  const onward = p.next === null && p.back.state !== "due" && course && course.unit !== unit ? course.unit : null;
  const higher = courseUnits.find(u => u.place === unit.place && COURSE_STAGES.indexOf(u.stage) === COURSE_STAGES.indexOf(unit.stage) + 1);
  return (
    <section className="panel course" aria-labelledby="course-unit-title">
      <p className="eyebrow">Курс за темами · {courseStage(unit.stage).title} · блок {siblings.indexOf(unit) + 1} з {siblings.length}</p>
      <h1 id="course-unit-title">{place.title_uk} <span lang="fi" className="muted">· {place.title_fi}</span></h1>
      <p className="place-goal"><strong>Ціль:</strong> {courseGoal(unit.id)}</p>

      {p.next !== null && more && extra ? (<>
        <p data-testid="course-more">{COURSE_KIND_UK[unit.steps[more.step]!.kind]}: {firstTryUk(more.score)}. Візьми ще одне на те саме{more.easier && ", трохи легше,"} або одразу йди далі.</p>
        <div className="actions">
          <button type="button" className="btn" data-testid="course-go" onClick={() => go(extra)}>Ще одне на те саме: <Title t={extra} /></button>
          <button type="button" className="btn secondary" data-testid="course-on" onClick={() => go(taskOf(p.next!))}>Далі: {onLabel}</button>
        </div>
      </>) : p.next !== null ? (
        <div className="actions"><button type="button" className="btn" data-testid="course-go" onClick={() => go(taskOf(p.next!))}>
          {p.started ? "Далі" : "Почати"}: {onLabel}</button></div>
      ) : p.back.state === "due" ? (
        <div className="actions"><button type="button" className="btn" data-testid="course-go" onClick={() => go(back!)}>Нова ситуація: <Title t={back!} /></button></div>
      ) : (<>
        <p role="status" className="feedback" data-testid="course-unit-done"><Icon name="ok" /> Блок пройдено.{p.back.state === "waiting" && ` Тема повернеться новою ситуацією ${whenUk(p.back.opens, today)}.`}</p>
        {onward && <div className="actions"><button type="button" className="btn" data-testid="course-go" onClick={() => onUnit(onward.id)}>Наступний блок: {unitName(onward)}</button></div>}
      </>)}

      <h2>Кроки блоку</h2>
      <ol className="choices course-steps">
        {p.steps.map((s, i) => (
          <li key={s.kind}><button type="button" className="choice" data-testid={`course-step-${s.kind}`} data-done={s.complete ? "yes" : "no"} onClick={() => go(taskOf(i))}>
            <span>{i + 1}. {COURSE_STEP_UK[s.kind]} · {what(i)}</span>
            <small>{unit.steps[i]!.tasks.some(t => checks.has(t.id)) ? "зроблено · сьогодні перевірка на нових реченнях" : s.complete ? <><Icon name="ok" size={15} /> зроблено{tried(i)} · можна ще раз</> : s.done > 0 ? `зроблено ${s.done} з ${s.of}` : `${s.of > 1 && s.kind !== "phrases" ? `${countUk(s.of, ["завдання", "завдання", "завдань"])} · ` : ""}≈ ${courseStepMinutes(unit.steps[i]!)} хв`}</small>
          </button></li>
        ))}
      </ol>
      {back && (p.back.state === "due" || p.back.state === "done"
        ? <ul className="choices course-back"><li><button type="button" className="choice" data-testid="course-return" onClick={() => go(back)}>
            <span>Через тиждень · нова ситуація</span><small>{p.back.state === "done" ? <><Icon name="ok" size={15} /> зроблено · можна ще раз</> : "відкрито — без текстів цього блоку"}</small></button></li></ul>
        : <p className="course-back" data-testid="course-return"><strong>Через тиждень · нова ситуація.</strong>{" "}
            <span className="muted">{p.back.state === "waiting" ? `Відкриється ${whenUk(p.back.opens, today)}: та сама тема, але без текстів блоку.` : "Відкриється через 7 днів після останнього кроку: та сама тема, але без текстів блоку."}</span></p>)}
      <p className="muted">«Зроблено» означає завершене завдання, де б ти його не виконував(ла), а не оцінку. Кроки можна брати в іншому порядку. Якщо в читанні, аудіюванні чи граматиці з першого разу вийшло не все, блок запропонує ще одне завдання на те саме.</p>

      {error && <p className="feedback error" role="alert">{error}</p>}
      {(!led || (p.next !== null && course?.unit !== unit && led.at !== unit.id)) && (
        <p>{led ? "Курс зараз веде з іншого блоку. " : "Хочеш, щоб головна й план заняття показували наступний крок? "}
          <button type="button" className="link-btn" onClick={() => follow(true, unit.id)}>Іти курсом із цього блоку</button></p>
      )}
      {higher && <p>Та сама тема складніше: <button type="button" className="link-btn" onClick={() => onUnit(higher.id)}>{unitName(higher)}</button></p>}
      <div className="actions">
        <button type="button" className="btn secondary" onClick={() => onUnit(null)}>До курсу</button>
        <button type="button" className="btn secondary" onClick={onHome}>На головну</button>
      </div>
    </section>
  );
}
