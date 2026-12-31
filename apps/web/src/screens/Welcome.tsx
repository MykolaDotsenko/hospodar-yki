import { useEffect, useRef, useState } from "react";
import { COURSE_DEFAULT_STAGE, focusChoice, followedCourse, followedGuide, goalRecord, localDate, LEARNER_GOAL_IDS, YKI_SKILLS, type GoalRecord, type LearnerGoal, type YkiSkill } from "@hospodar/domain";
import { courseStage, courseUnit, courseUnits } from "../content/course.ts";
import { unitName } from "./CourseScreen.tsx";
import { places } from "../content/places.ts";
import { DIAGNOSTIC_SKILLS_UK } from "../content/diagnostic.ts";
import { writeGoals } from "../storage/goals.ts";
import { SKILL_FI, SKILL_UK } from "../ui/MissionChrome.tsx";
import { listUk } from "../ui/formatUk.ts";

const GOAL_LABEL = (g: LearnerGoal) => {
  if (g === "yki") return { uk: "Скласти іспит YKI", fi: "YKI-testi" };
  const p = places.find(x => x.id === g)!;
  return { uk: p.title_uk, fi: p.title_fi };
};
export const goalNames = (goals: readonly LearnerGoal[]) => goals.map(g => GOAL_LABEL(g).uk);

/** The goal checkboxes, shared by the first run and «Моя мета». Optional: nothing chosen is a valid answer. */
function GoalChoice({ value, onChange, legend }: { value: LearnerGoal[]; onChange: (v: LearnerGoal[]) => void; legend: string }) {
  return (
    <fieldset className="choices-set goal-choice">
      <legend>{legend}</legend>
      {LEARNER_GOAL_IDS.map(g => {
        const l = GOAL_LABEL(g);
        return (
          <label key={g} className="radio"><input type="checkbox" checked={value.includes(g)}
            onChange={e => onChange(e.target.checked ? [...value, g] : value.filter(x => x !== g))} /> <span>{l.uk} <span lang="fi" className="muted">·{"\u00a0"}{l.fi}</span></span></label>
        );
      })}
    </fieldset>
  );
}

/** The focus as said in a sentence («Фокус навчання: письмо»). */
const FOCUS_NAME: Record<YkiSkill, string> = { reading: "читання", listening: "аудіювання", writing: "письмо", speaking: "говоріння" };

/** What leads the new tasks: one skill, «Курс за темами», or (null) all four skills in turn. */
type Focus = YkiSkill | "guide" | "course" | readonly YkiSkill[] | null;
const isMix = (f: Focus): f is readonly YkiSkill[] => Array.isArray(f);

/**
 * «Фокус навчання» (MODE-02, MODE-05, LEARN-03): all four skills in turn (recommended), the course by topics, one skill, or two or three
 * whose new tasks come first. Only «Моя мета» asks it, never the first run: one more question there would delay the first task.
 */
function FocusChoice({ value, onChange }: { value: Focus; onChange: (v: Focus) => void }) {
  return (
    <fieldset className="choices-set focus-choice">
      <legend>Фокус навчання: звідки брати нові завдання</legend>
      <label className="radio"><input type="radio" name="learn-focus" checked={value === null} onChange={() => onChange(null)} />{" "}
        <span>Усі чотири навички по черзі <span className="muted">— YKI перевіряє всі чотири</span></span></label>
      {courseUnits.length > 0 && <label className="radio"><input type="radio" name="learn-focus" checked={value === "guide"} onChange={() => onChange("guide")} />{" "}
        <span>Путівник: що вчити за чим <span className="muted">— рекомендовано: слова, правила, речення й теми в одному порядку</span></span></label>}
      {courseUnits.length > 0 && <label className="radio"><input type="radio" name="learn-focus" checked={value === "course"} onChange={() => onChange("course")} />{" "}
        <span>Курс за темами: від A1.3 до B2.1 <span className="muted">— наступний крок теми, теж усі чотири навички</span></span></label>}
      {YKI_SKILLS.map(k => (
        <label key={k} className="radio"><input type="radio" name="learn-focus" checked={value === k} onChange={() => onChange(k)} />{" "}
          <span>{SKILL_UK[k]} <span lang="fi" className="muted">·{"\u00a0"}{SKILL_FI[k]}</span></span></label>
      ))}
      <label className="radio"><input type="radio" name="learn-focus" checked={isMix(value)} onChange={() => onChange([])} />{" "}
        <span>Дві або три навички <span className="muted">— по черзі лише з обраних</span></span></label>
      {isMix(value) && <fieldset className="choices-set focus-mix">
        <legend>Обери дві або три</legend>
        {YKI_SKILLS.map(k => (
          <label key={k} className="radio"><input type="checkbox" checked={value.includes(k)}
            onChange={e => onChange(YKI_SKILLS.filter(s => s === k ? e.target.checked : value.includes(s)))} />{" "}<span>{SKILL_UK[k]}</span></label>
        ))}
      </fieldset>}
    </fieldset>
  );
}

/**
 * «Перший запуск» (docs/29 stage 3; MOT-02; R08-MOT §3): what the app is, an optional short diagnostic, and an optional
 * real-life goal one tap away. The way to begin stands on the first screen of a phone; the three sections explain
 * themselves on their own doors right below. No level is asked or invented; nothing is stored until a button is pressed,
 * and then only on this device.
 */
export function Welcome({ onDone }: { onDone: (record: GoalRecord, next: "diagnostic" | "home") => void }) {
  const [goals, setGoals] = useState<LearnerGoal[]>([]);
  const [error, setError] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  function finish(next: "diagnostic" | "home") {
    const record = goalRecord(goals, localDate());
    try { writeGoals(record); }
    catch { setError("Браузер не дав зберегти вибір на цьому пристрої. Можна продовжити й так — вітання з'явиться ще раз."); }
    onDone(record, next);
  }
  return (
    <section className="today welcome" aria-labelledby="welcome-title">
      <h2 id="welcome-title" className="today-kicker" ref={heading} tabIndex={-1}>Перший раз тут</h2>
      <p className="today-title">Фінська для життя у Фінляндії. Пояснення — українською, практика — фінською.</p>
      <p className="today-why">Акаунта немає. Усе зберігається лише на цьому пристрої й нікуди не надсилається.</p>
      <details className="welcome-goals">
        <summary>{goals.length ? `Що тобі потрібно фінською: обрано ${goals.length}` : "Обрати, що тобі потрібно фінською (за бажанням)"}</summary>
        <GoalChoice value={goals} onChange={setGoals} legend="Що тобі треба робити фінською? Можна кілька" />
        <p className="muted">Вибір лише підкаже, з чого почати: усі місця й навички однаково доступні. Змінити його можна будь-коли («Моя мета» на головній).</p>
      </details>
      {error && <p className="feedback error" role="alert">{error}</p>}
      <div className="actions">
        <button type="button" className="btn" onClick={() => finish("diagnostic")}>Почати з короткого знайомства</button>
        <button type="button" className="btn secondary" onClick={() => finish("home")}>Без знайомства — одразу до справ</button>
      </div>
      <p className="muted">Знайомство — по одному завданню на {listUk(DIAGNOSTIC_SKILLS_UK)}, кілька хвилин. Рівня чи оцінки воно не визначає.</p>
    </section>
  );
}

/** «Моя мета» on Home: see, change or clear the goals and the learning focus; stored only when «Зберегти» is pressed. */
export function MyGoals({ record, onSaved }: { record: GoalRecord | null; onSaved: (r: GoalRecord) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<LearnerGoal[]>(record?.goals ?? []);
  const led = followedCourse(record), guided = followedGuide(record), stored: Focus = guided ? "guide" : led ? "course" : focusChoice(record), at = courseUnit(record?.course?.at);
  const [focus, setFocus] = useState<Focus>(stored);
  const [error, setError] = useState<string | null>(null);
  const names = goalNames(record?.goals ?? []);
  function save() {
    if (isMix(focus) && (focus.length < 2 || focus.length > 3)) { setError(focus.length > 3 ? "Обрано всі чотири: познач дві або три чи обери «Усі чотири навички по черзі»." : "Познач дві або три навички."); return; }
    const next = goalRecord(draft, record?.seen ?? localDate(), focus === "course" || focus === "guide" ? null : focus, { on: focus === "course", at: record?.course?.at ?? null }, record?.exam,
      focus === "guide" ? { on: true, from: record?.guide?.from ?? at?.stage ?? COURSE_DEFAULT_STAGE } : record?.guide && { ...record.guide, on: false });   // the place in the course and the exam day are kept
    try { writeGoals(next); onSaved(next); setEditing(false); setError(null); }
    catch { setError("Не вдалося зберегти на цьому пристрої. Попередній вибір не змінено."); }
  }
  return (
    <div className="my-goals">
      <p><strong>Моя мета:</strong> {names.length ? names.join(", ") : "ще не обрано"}.{" "}
        <span data-testid="learn-focus"><strong>Фокус навчання:</strong> {guided ? `путівник (від ${courseStage(guided).title})` : led ? `курс за темами${at ? ` (${unitName(at)})` : ""}` : record?.focus ? FOCUS_NAME[record.focus] : record?.mix ? `${listUk(record.mix.map(k => FOCUS_NAME[k]))} по черзі` : "усі чотири навички по черзі"}.</span>{" "}
        {!editing && <button type="button" className="link-btn" onClick={() => { setDraft(record?.goals ?? []); setFocus(stored); setError(null); setEditing(true); }}>Змінити мету</button>}</p>
      {editing && (
        <>
          <GoalChoice value={draft} onChange={setDraft} legend="Що тобі треба робити фінською? Можна кілька або жодного" />
          <FocusChoice value={focus} onChange={setFocus} />
          <p className="muted">Повторення й відкладені перевірки приходять з усіх навичок, як і раніше. Фокус можна змінити будь-коли: жодна відповідь не зникає.</p>
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions">
            <button type="button" className="btn secondary" onClick={save}>Зберегти</button>
            <button type="button" className="btn secondary" onClick={() => setEditing(false)}>Скасувати</button>
          </div>
        </>
      )}
    </div>
  );
}
