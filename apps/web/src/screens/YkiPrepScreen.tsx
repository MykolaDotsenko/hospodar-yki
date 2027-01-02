import { Fragment, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { daysUntil, examCountdown, examDaysAhead, examParts, familiarStep, goalRecord, homeExamStatus, lastDays, localDate, newThisWeek, newUntilExam, OWN_TEXT_REPEATS, nextPart, nextPartStep, pairNeeds, pairOf, pairsWithin, partProgress,
  focusChoice, registrationOf, setStatuses, WEEK_PACES, weekOf, YKI_SKILLS, type ExamPlan, type GoalRecord, type LearnerState, type PartStepProgress, type StudyWord, type WeekPace, type YkiSkill } from "@hospodar/domain";
import { examBlueprints } from "../content/examSets.ts";
import { formChecksDue } from "../content/formChecks.ts";
import { checkedOn, dayBriefs, officialDays, oldFacts, partSteps, partTarget, stepText, ykiCitizen, ykiDay, ykiGeneral, ykiPart, type PartSource, type PartTarget } from "../content/ykiParts.ts";
import { ownTextCount } from "../content/ownTextLabels.ts";
import { partMove, partToday, prepToday, type PartMove } from "../content/ykiToday.ts";
import { weakRows, weakTarget } from "../content/weakPlaces.ts";
import type { ExamHistoryRecord } from "../storage/examRepository.ts";
import { writeGoals } from "../storage/goals.ts";
import { Icon } from "../ui/icons.tsx";
import { SKILL_FI, SKILL_UK } from "../ui/MissionChrome.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { WeakPlaces, weakWhyUk } from "../ui/WeakPlaces.tsx";
import { examCycleLine } from "../ui/examCycle.ts";
import { countUk, dateUk, daysUk, listUk } from "../ui/formatUk.ts";
import { lazyPart } from "../ui/lazyPart.ts";

/** The rules that read the learner's texts come only when the learner opens the row. */
const WritingRepeats = lazyPart(() => import("../ui/WritingRepeats.tsx").then(m => m.WritingRepeats), () => null);
const CoreWordsNote = lazyPart(() => import("../ui/CoreWordsNote.tsx").then(m => m.CoreWordsNote), () => null);

const PART_UK: Record<YkiSkill, string> = { reading: "читання", listening: "аудіювання", writing: "письмо", speaking: "говоріння" };
export const partsUk = (parts: readonly YkiSkill[]) => parts.length === YKI_SKILLS.length ? "усі чотири частини" : listUk(parts.map(p => PART_UK[p]));
/** «До іспиту 52 дні» — a count of days and nothing about how ready anyone is. */
export const daysLeftUk = (n: number) => n > 1 ? `До іспиту ${daysUk(n)}` : n === 1 ? "Іспит завтра" : n === 0 ? "Іспит сьогодні" : "Іспит уже позаду";
const Bullets = ({ items }: { items: readonly string[] }) => <ul>{items.map(t => <li key={t}><UkWithFi text={t} /></li>)}</ul>;

export interface PrepProps {
  part: YkiSkill | null; /** «День іспиту» is open instead of the overview. */ day: boolean; state: LearnerState; goals: GoalRecord | null; onGoals: (r: GoalRecord) => void;
  /** The rehearsals of this device, or null while they are not read. */
  history: readonly ExamHistoryRecord[] | null;
  onPart: (p: YkiSkill | null) => void; onTask: (t: PartTarget, part: YkiSkill) => void;
  /** Opens the rehearsal set-up with this part alone; null: with the parts of the plan. */
  onRehearse: (part: YkiSkill | null) => void; onHome: () => void;
  /** «Базові слова» of the dictionary, which every part of the exam leans on; null where the dictionary is not available. */
  core: { words: readonly StudyWord[]; open: () => void } | null;
  /** «День іспиту» and what opens from it: its recordings, and its words where the dictionary is available. */
  onDay: () => void; onDayBriefs: (id: string) => void; onDayWords: (() => void) | null;
}
/** «21.12–27.12»: the week the counts belong to. */
const weekUk = (today: string) => { const { from, to } = weekOf(today); return `${dateUk(from).slice(0, 5)}–${dateUk(to).slice(0, 5)}`; };
/** How much new work this week holds against the learner's own pace, over their parts: work above it does not make up for another part. */
export function weekLine(plan: ExamPlan | null | undefined, state: LearnerState, today: string): string | null {
  if (!plan?.pace || lastDays(plan, today) || (plan.date !== null && daysUntil(plan.date, today) < 0)) return null;
  const mine = plan.parts.filter(s => partSteps(s).length > 0), done = mine.reduce((n, s) => n + Math.min(plan.pace!, newThisWeek(partSteps(s), state, today)), 0);
  return `Нових вправ цього тижня: ${done} з ${mine.length * plan.pace}`;
}

/**
 * «Підготовка до YKI» (yki-constructive-alignment, LEARN-02, EXAM-PILLAR-04; research/yki/26 §7): the four parts of the exam,
 * each on its own page: one exercise to start with, then the road of the part — exercises, the same with a clock, a simulation
 * of that part alone. What is confirmed about the exam and why these exercises waits in a fold. The exam day is optional and the learner's own. No level, no forecast, nothing locked.
 */
export function YkiPrepScreen(p: PrepProps) {
  const today = localDate(), due = new Set(formChecksDue(p.state, today).map(f => f.id));
  if (p.day && ykiDay) return <DayPage {...p} today={today} />;
  return p.part && ykiPart(p.part) ? <Part key={p.part} {...p} skill={p.part} today={today} due={due} /> : <Overview {...p} today={today} due={due} />;
}
type Inner = PrepProps & { today: string; due: ReadonlySet<string> };

function Sources({ list, on = checkedOn }: { list: readonly PartSource[]; on?: string }) {
  return <p className="muted">Перевірено {dateUk(on)}: {list.map((s, i) => <span key={s.url}>{i > 0 && ", "}<a href={s.url} target="_blank" rel="noopener noreferrer"><span lang={s.lang ?? "fi"}>{s.title}</span> ↗</a></span>)}.</p>;
}
/** YKI-FID-10: stands in the open, not in a fold, once the rules read then may have changed. */
const OldFacts = ({ on = checkedOn, today }: { on?: string; today: string }) => !oldFacts(on, today) ? null
  : <p data-testid="yki-old-facts"><b>Правила могли змінитися.</b> Останній раз їх перевіряли {dateUk(on)}. Звір із джерелами, перш ніж на них покладатися.</p>;

/** What a step of a part says about itself: what came back today, how much is done — a count, never a grade. */
function stepStatus(s: PartStepProgress): string {
  return [s.due.length > 0 ? `сьогодні повернулося: ${s.due.length}` : null, s.done > 0 ? `зроблено ${s.done} з ${s.total}` : countUk(s.total, ["завдання", "завдання", "завдань"])].filter(Boolean).join(" · ");
}
/** The kinds of exercise of a part that were tried, as segments and in words: how wide the preparation is, never how good. */
function Kinds({ look }: { look: readonly PartStepProgress[] }) {
  const of = look.filter(s => !s.extra), done = of.filter(s => s.done > 0).length;
  return <span className="kinds"><span className="kinds-line" aria-hidden="true">{of.map(s => <span key={s.id} data-done={s.done > 0 || undefined} />)}</span>
    <small>{done === 0 ? countUk(of.length, ["вид вправ", "види вправ", "видів вправ"]) : `спробувано ${done} з ${of.length} видів вправ`}</small></span>;
}
const WHEN: Record<PartMove["because"], string> = { back: "повернулося сьогодні", weak: "слабке місце", last: "знайоме перед іспитом", next: "далі" };
/** The one thing to do now, first on the page: the exercise by its name, what happens in it, and the button that opens it (UIO-01, UX-05). */
function Now({ skill, named = false, move, begun, more, onTask, testid }: { skill: YkiSkill; /** The page does not name the part itself. */ named?: boolean; move: PartMove; begun: boolean; /** The week's own amount is done. */ more: boolean; onTask: (t: PartTarget, part: YkiSkill) => void; testid: string }) {
  const text = stepText(skill, move.step.id), when = more ? "ще одна, якщо хочеться" : move.because === "next" && !begun ? "почни звідси" : WHEN[move.because];
  return (
    <section className="prep-now" data-accent={skill} aria-labelledby="yki-now-title" data-testid="yki-now">
      <p className="prep-now-when"><Icon name={skill} size={22} />{named ? `${SKILL_UK[skill]} · ${when}` : when.replace(/^./, c => c.toUpperCase())}</p>
      <h2 id="yki-now-title">{text.title_uk}</h2>
      <p>{text.do_uk}</p>
      {move.weak && <p className="muted" data-testid="yki-why"><UkWithFi text={weakWhyUk(move.weak)} /></p>}
      <div className="actions"><button type="button" className={more ? "btn secondary" : "btn"} aria-describedby="yki-now-title" data-testid={testid} onClick={() => onTask(partTarget(move.step.id, move.id), skill)}>{move.because === "back" || move.because === "last" ? "Повторити" : "Почати вправу"}</button></div>
    </section>
  );
}

function Overview({ state, goals, history, onGoals, onPart, onTask, onRehearse, onHome, core, onDay, today, due }: Inner) {
  const plan = goals?.exam ?? null, { mine, rest, progress: looks, last, left, over, pace, week, next, met, back, weak, lead } = prepToday(state, goals, today, history, due);
  const now = next && partMove(next, looks.get(next)!, weak, left, lead);
  const row = (s: YkiSkill, extra: string | null = null) => {
    const look = looks.get(s)!, move = partMove(s, look, weak, left), returned = look.reduce((n, x) => n + x.due.length, 0);
    return (
      <li key={s}><button type="button" className="choice part-row" data-accent={s} data-testid={`yki-${s}`} onClick={() => onPart(s)}>
        <Icon name={s} size={26} />
        <span className="part-name">{SKILL_UK[s]} <span lang="fi" className="muted">· {SKILL_FI[s]}</span></span>
        <small>{[pace && !extra ? `нових: ${week.get(s)!} з ${pace}` : null, returned > 0 ? `сьогодні повернулося: ${returned}` : null,
          move ? `${move.because === "last" ? "знайоме" : "далі"}: ${stepText(s, move.step.id).title_uk}` : "усі вправи пройдено", extra].filter(Boolean).join(" · ")}</small>
        <Kinds look={look} />
      </button></li>
    );
  };
  // «День іспиту» stands among the rest until the exam is near; then it is the first thing under the date.
  const near = !over && !!plan?.date && daysUntil(plan.date, today) <= DAY_NEAR;
  const dayRow = ykiDay && <li><button type="button" className="choice" data-testid="yki-day-page" onClick={onDay}>
    <span>День іспиту</span>
    <small>Що взяти, чого не можна, коли буде результат.</small></button></li>;
  const cycle = history?.length ? homeExamStatus({ history, blueprintIds: examBlueprints.map(b => b.id), today, ykiGoal: false, unfinished: false }) : null;
  return (
    <section className="panel course prep" aria-labelledby="yki-title">
      <h1 id="yki-title">Підготовка до YKI</h1>
      <ExamDay goals={goals} onGoals={onGoals} today={today} />
      {near && dayRow && <ul className="choices">{dayRow}</ul>}
      {met && <p role="status" data-testid="yki-week-met">Нове на цей тиждень зроблено. Далі — те, що повертається, або ще одна вправа, якщо хочеться.</p>}
      {now && <Now skill={next} named move={now} begun={looks.get(next)!.some(s => s.done > 0)} more={met && !back} onTask={onTask} testid="yki-go" />}
      <h2>{pace ? `Цей тиждень · ${weekUk(today)}` : last ? "Останні дні: лише знайоме" : rest.length > 0 ? "Твої частини" : "Чотири частини"}</h2>
      {!last && <p className="prep-path">У кожній: вправи, потім на час, потім симуляція.</p>}
      <ul className="choices" aria-label="Частини іспиту">{mine.map(s => row(s))}{rest.map(s => row(s, "не у твоєму плані"))}</ul>
      {!over && <WeakPlaces rows={weak.filter(w => mine.includes(w.skill))} part={false} most={3} target={w => weakTarget(w, plan, today)} onTask={(t, w) => onTask(t, w.skill)} />}
      <h2>Для всіх частин</h2>
      <ul className="choices">
        {core && <li><button type="button" className="choice" data-testid="yki-core-words" onClick={core.open}>
          <span>Базові слова</span>
          <small>Перевір найуживаніші слова й візьми незнайомі у словник.</small>
          <small><Suspense fallback=""><CoreWordsNote words={core.words} /></Suspense></small></button></li>}
        <li><button type="button" className="choice" data-testid="yki-rehearse-all" onClick={() => onRehearse(null)}>
          <span>Симуляція: {partsUk(mine)}</span>
          <small>Нові завдання без підказок, відповіді й розбір наприкінці.</small>
          {cycle && <small data-testid="yki-cycle">{examCycleLine(cycle, today).text}</small>}</button></li>
        {!near && dayRow}
      </ul>
      <OldFacts today={today} />
      {ykiGeneral && <details className="part-rest" data-testid="yki-general">
        <summary>Що відомо про іспит</summary>
        <Bullets items={ykiGeneral.facts_uk} />
        <p className="muted"><UkWithFi text={ykiGeneral.unknown_uk} /></p>
        <Sources list={ykiGeneral.sources} />
      </details>}
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

/** «День іспиту» (EXAM-PILLAR-04, EXAM-05): what the official pages say about the day, then its announcements by ear and its words. */
function DayPage({ state, goals, onPart, onDayBriefs, onDayWords, onHome, today }: PrepProps & { today: string }) {
  const text = ykiDay!, count = examCountdown(goals?.exam, today), briefs = dayBriefs, card = briefs && state.cards[briefs.id];
  return (
    <section className="panel course" aria-labelledby="yki-day-title">
      {count && count.daysLeft >= 0 && <p className="eyebrow">{daysLeftUk(count.daysLeft)}</p>}
      <h1 id="yki-day-title">День іспиту</h1>
      {text.sections.map(s => <Fragment key={s.id}><h2>{s.title_uk}</h2><Bullets items={s.items_uk} /></Fragment>)}
      <p className="muted"><strong>Чого ми не знаємо.</strong> <UkWithFi text={text.unknown_uk} /></p>
      <Sources list={text.sources} on={text.checked_on} />
      <OldFacts on={text.checked_on} today={today} />
      {(briefs || onDayWords) && <>
        <h2>Зрозуміти оголошення цього дня</h2>
        <ul className="choices">
          {briefs && <li><button type="button" className="choice" data-testid="yki-day-briefs" onClick={() => onDayBriefs(briefs.id)}>
            <span>Коротко на слух: день мовного тесту</span>
            <small className="step-why">Вигадані повідомлення: дзвінок зі школи, вказівки перед тестом і після нього. Справжні вказівки дасть твоє місце проведення.</small>
            {card && <small>{card.due && card.due <= today ? "сьогодні повернулося" : "зроблено"}</small>}</button></li>}
          {onDayWords && <li><button type="button" className="choice" data-testid="yki-day-words" onClick={onDayWords}>
            <span>Слова дня іспиту</span>
            <small className="step-why">Документ, запис, наглядачі, нотатки, свідоцтво. Познач незнайомі, і вони підуть у твій словник.</small></button></li>}
        </ul></>}
      <div className="actions">
        <button type="button" className="btn secondary" onClick={() => onPart(null)}>До всіх частин</button>
        <button type="button" className="btn secondary" onClick={onHome}>На головну</button>
      </div>
    </section>
  );
}

/** A part's own road: exercises without a clock, the same with one, and a simulation of this part alone. */
function Part({ skill, state, goals, history, onPart, onTask, onRehearse, onHome, today, due }: Inner & { skill: YkiSkill }) {
  const text = ykiPart(skill)!, plan = goals?.exam ?? null, look = partToday(skill, state, due, today, plan?.target);
  const count = examCountdown(goals?.exam, today), weak = weakRows(state, history, today, s => s === skill ? look : []).filter(w => w.skill === skill);
  const now = partMove(skill, look, weak, lastDays(plan, today) ? count!.daysLeft : null);
  const [texts, setTexts] = useState(false);
  const go = (s: PartStepProgress, id: string | null = s.next) => onTask(partTarget(s.id, id ?? partSteps(skill).find(x => x.id === s.id)!.tasks[0]!.id), skill);
  const mine = history?.filter(h => !h.skills || h.skills.includes(skill)) ?? [];
  const last = mine.map(h => localDate(new Date(h.finishedAt))).sort().at(-1) ?? null;
  const fresh = history ? setStatuses(history, examBlueprints.map(b => b.id), [skill]).filter(s => s.unseenForChoice).length : null;
  const isLevel4 = (s: PartStepProgress) => stepText(skill, s.id).level === 4, isTimed = (s: PartStepProgress) => !!stepText(skill, s.id).timed;
  const usual = look.filter(s => !isLevel4(s) && !isTimed(s)), timed = look.filter(isTimed), harder = look.filter(isLevel4);
  const rows = (of: PartStepProgress[], label: string) => (
      <ul className="choices" aria-label={label}>
        {of.map(s => (
          <li key={s.id}><button type="button" className="choice" data-testid={`yki-step-${s.id}`} onClick={() => go(s)}>
            <span>{stepText(skill, s.id).title_uk}</span>
            <small className="step-why">{stepText(skill, s.id).do_uk}</small>
            <small>{stepStatus(s)}</small>
          </button></li>
        ))}
      </ul>
  );
  let n = 0;
  const stage = (title: string) => <h2 className="stage"><span className="stage-no">{++n}</span> {title}</h2>;
  return (
    <section className="panel course prep" aria-labelledby="yki-part-title">
      {count && count.daysLeft >= 0 && <p className="eyebrow">{daysLeftUk(count.daysLeft)}</p>}
      <h1 id="yki-part-title">{SKILL_UK[skill]} <span lang="fi" className="muted">· {SKILL_FI[skill]}</span></h1>
      <p data-testid="yki-glance">{text.glance_uk}</p>
      {now ? <Now skill={skill} move={now} begun={look.some(s => s.done > 0)} more={false} onTask={onTask} testid="yki-part-go" />
        : <p role="status">Усі вправи цієї частини пройдено. Будь-яку можна взяти ще раз.</p>}
      <WeakPlaces rows={weak} part target={w => weakTarget(w, plan, today)} onTask={t => onTask(t, skill)} />
      {skill === "writing" && ownTextCount(state) >= OWN_TEXT_REPEATS && <details className="part-rest" data-testid="yki-own-repeats" onToggle={e => setTexts(e.currentTarget.open)}>
        <summary>Що повторюється у твоїх текстах</summary>
        {texts && <Suspense fallback={<p role="status">Перечитую твої тексти…</p>}><WritingRepeats state={state} open={id => onTask({ view: "mission", id }, skill)} /></Suspense>}
      </details>}
      {stage("Вправи")}
      <p>Без поспіху, з поясненнями. Порядок вільний.</p>
      {rows(usual, "Вправи цієї частини")}
      {harder.length > 0 && <details className="part-rest" open={plan?.target === 4} data-testid="yki-harder">
        <summary>Складніші вправи для рівня 4 ({harder.length})</summary>
        {plan?.target === 4 && <p>У плані позначено рівень 4, тож ці вправи чергуються з рештою.</p>}
        {rows(harder, "Вправи для рівня 4")}
      </details>}
      {timed.length > 0 && <>
        {stage("На час")}
        <p>Коротке тренування з годинником, до 20 хвилин. Відлік можна вимкнути.</p>
        {rows(timed, "Тренування на час")}
      </>}
      {stage("Симуляція")}
      <p>Лише ця частина: нові завдання без підказок, розбір наприкінці.</p>
      <ul className="choices" aria-label="Симуляція цієї частини"><li><button type="button" className="choice" data-testid="yki-rehearse" onClick={() => onRehearse(skill)}>
        <span>До симуляції: {PART_UK[skill]}</span>
        <small data-testid="yki-rehearsal">{[last ? `Остання симуляція: ${dateUk(last)}.` : null,
          fresh === null ? null : fresh > 0 ? `Наборів, яких ти ще не бачив(ла): ${fresh}.` : "Нових наборів для цієї частини вже немає: симуляція покаже знайомі завдання."].filter(Boolean).join(" ")}</small>
      </button></li></ul>
      <OldFacts today={today} />
      <details className="part-rest" data-testid="yki-facts">
        <summary>Що просить ця частина і на що зважати</summary>
        <Bullets items={text.facts_uk} />
        <h2>На що зважати</h2>
        <Bullets items={text.watch_uk} />
        <p className="muted"><strong>Чого ми не знаємо.</strong> <UkWithFi text={text.unknown_uk} /></p>
        <h2>Чому саме ці вправи</h2>
        <dl className="step-reasons">{look.map(s => <Fragment key={s.id}><dt>{stepText(skill, s.id).title_uk}</dt><dd><UkWithFi text={stepText(skill, s.id).why_uk} /></dd></Fragment>)}
          <dt>Симуляція</dt><dd>{text.rehearsal_uk}</dd></dl>
        <Sources list={text.sources} />
      </details>
      <div className="actions">
        <button type="button" className="btn secondary" onClick={() => onPart(null)}>До всіх частин</button>
        <button type="button" className="btn secondary" onClick={onHome}>На головну</button>
      </div>
    </section>
  );
}

const OTHER = "other", UNKNOWN = "unknown";
/** Days before the registration opens from which it stands on the page without a tap. */
const REGISTRATION_SOON = 14;
/** Days before the exam from which «День іспиту» stands right under the date. */
const DAY_NEAR = 14;
/** The learner's exam day and parts: shown as a countdown with two useful dates, changed only by «Зберегти» (MOT-11). */
function ExamDay({ goals, onGoals, today }: { goals: GoalRecord | null; onGoals: (r: GoalRecord) => void; today: string }) {
  const plan = goals?.exam ?? null, count = examCountdown(plan, today), passed = !!count && count.daysLeft < 0;
  const citizen = plan?.purpose === "citizenship" && ykiCitizen !== null;
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null), moved = useRef(false);
  useEffect(() => { if (moved.current) heading.current?.focus(); }, [editing, plan]);   // the pressed button is gone: focus goes to what replaced it
  function save(exam: ExamPlan | null) {
    const next = goalRecord(goals?.goals ?? [], goals?.seen ?? today, focusChoice(goals), goals?.course ?? null, exam, goals?.guide);
    try { writeGoals(next); moved.current = true; onGoals(next); setEditing(false); setError(null); }
    catch { setError("Не вдалося зберегти на цьому пристрої. Попередній вибір не змінено."); }
  }
  const edit = (on: boolean) => { moved.current = true; setError(null); setEditing(on); };
  const day = plan?.date ? officialDays.find(d => d.date === plan.date) ?? null : null, reg = day ? registrationOf(day, today) : null;
  const registration = !day || !reg ? null : reg === "before" ? `Запис відкриється ${dateUk(day.registration_open)} і триватиме до ${dateUk(day.registration_close)}.`
    : reg === "open" ? `Запис відкрито до ${dateUk(day.registration_close)}.` : `Запис закрито ${dateUk(day.registration_close)}.`;
  const soon = reg === "open" || (reg === "before" && daysUntil(day!.registration_open, today) <= REGISTRATION_SOON);
  let body: ReactNode;
  if (editing) body = <DayForm plan={passed ? null : plan} today={today} error={error} onSave={save} onCancel={() => edit(false)} />;
  else if (count && plan) body = (<>
    <p>{dateUk(plan.date!)} · {partsUk(plan.parts)}{citizen && " · для громадянства"}</p>
    {/* What cannot wait stands open: the registration, when it is open or near, and the last days. The rest is one tap away. */}
    {!passed && soon && <p>{registration}</p>}
    {!passed && !count.lastNewSet && count.daysLeft > 0 && <p>Нова вправа вже не встигне повернутися до іспиту. Краще бери те, що повернулося сьогодні, і знайомі завдання.</p>}
    {!passed && <details className="part-rest" data-testid="yki-dates">
      <summary>Дати й план</summary>
      <ul>
        {!soon && registration && <li>{registration}</li>}
        {count.lastNewSet && <li>Нову вправу варто почати до {dateUk(count.lastNewSet)}: тоді вона встигне повернутися через тиждень.</li>}
        {count.lastRehearsal && <li>Симуляцію варто почати до {dateUk(count.lastRehearsal)}: тоді через 14 днів перевіриш себе на новому наборі.</li>}
        {plan.target === 4 && <li>Потрібен рівень 4: складніші вправи чергуються з рештою.</li>}
        <li>{plan.pace ? `Темп: ${plan.pace} на тиждень для кожної частини.` : "Темп не обрано: вправи за тиждень не рахуються."}</li>
      </ul>
      <div className="actions"><button type="button" className="btn secondary" onClick={() => edit(true)}>Змінити план</button></div>
    </details>}
    {citizen && !passed && <CitizenFacts parts={plan.parts} today={today} />}
    {passed && <div className="actions">
      <button type="button" className="btn secondary" onClick={() => edit(true)}>Обрати інший день</button>
      <button type="button" className="btn secondary" onClick={() => save(null)}>Прибрати дату</button>
    </div>}
  </>);
  else body = (<>
    {plan && <p>Дату ще не обрано. Готуєш: {partsUk(plan.parts)}.{plan.target === 4 && " Потрібен рівень 4."}{citizen && " Свідоцтво для громадянства."}</p>}
    <button type="button" className="link-btn" data-testid="yki-day" onClick={() => edit(true)}>{plan ? "Змінити план" : "Скласти план"}</button>
    {plan && citizen && <CitizenFacts parts={plan.parts} today={today} />}
  </>);
  return (
    <section className="prep-day" aria-labelledby="yki-day-title" data-testid="yki-exam-day">
      <h2 id="yki-day-title" ref={heading} tabIndex={-1}>{count && !editing ? daysLeftUk(count.daysLeft) : "Коли твій іспит?"}</h2>
      {body}
      {error && !editing && <p className="feedback error" role="alert">{error}</p>}
    </section>
  );
}

/** What two parts can do for citizenship, in one line when the plan's own parts do not make a pair; the rules and their source in a fold. */
function CitizenFacts({ parts, today }: { parts: readonly YkiSkill[]; today: string }) {
  return (<>
    <PairGap parts={parts} />
    <CitizenRules today={today} />
  </>);
}
/** The rules with their date and source, one tap away; that they may be old stands in the open (YKI-FID-10). */
function CitizenRules({ today }: { today: string }) {
  const c = ykiCitizen!;
  return (<>
    <OldFacts on={c.checked_on} today={today} />
    <details className="part-rest" data-testid="yki-citizen">
      <summary>Правила для громадянства</summary>
      <Bullets items={c.facts_uk} />
      <p>{c.unknown_uk}</p>
      <Sources list={c.sources} on={c.checked_on} />
    </details>
  </>);
}
/** The chosen parts do not make an accepted pair: says what would, for whoever has the other part already. */
function PairGap({ parts }: { parts: readonly YkiSkill[] }) {
  const needs = pairNeeds(ykiCitizen!.pairs, parts);
  return needs.length === 0 ? null : <p data-testid="yki-pair-gap">Для громадянства {parts.length === 1 ? "цієї частини" : "цих частин"} замало. До пари потрібен іще рівень 3 за {listOr(needs.map(s => PART_UK[s]))}: з цього іспиту або з іншого свідоцтва.</p>;
}
const listOr = (x: readonly string[]) => x.length < 2 ? x.join("") : `${x.slice(0, -1).join(", ")} або ${x[x.length - 1]}`;

function DayForm({ plan, today, error, onSave, onCancel }: { plan: ExamPlan | null; today: string; error: string | null; onSave: (p: ExamPlan | null) => void; onCancel: () => void }) {
  const days = examDaysAhead(officialDays, today), listed = days.some(d => d.date === plan?.date);
  const [pick, setPick] = useState(plan?.date ? listed ? plan.date : OTHER : UNKNOWN);
  const [own, setOwn] = useState(plan?.date && !listed ? plan.date : "");
  const held = (id: string): readonly YkiSkill[] => days.find(d => d.date === id)?.parts ?? YKI_SKILLS;
  const [parts, setParts] = useState<YkiSkill[]>(plan ? [...plan.parts] : [...held(pick)]);
  const choose = (id: string) => {
    // A pair chosen for citizenship stays with the learner when the new day has it too.
    const keep = citizen && parts.length < YKI_SKILLS.length && parts.every(s => held(id).includes(s));
    setPick(id); if (!keep) { setParts([...held(id)]); setFree(false); }
  };
  const [pace, setPace] = useState<WeekPace | 0>(plan?.pace ?? 0), [target, setTarget] = useState(plan?.target === 4);
  const [citizen, setCitizen] = useState(plan?.purpose === "citizenship" && ykiCitizen !== null);
  const pairs = citizen ? pairsWithin(ykiCitizen!.pairs, held(pick)) : [], whole = held(pick).length === YKI_SKILLS.length && parts.length === YKI_SKILLS.length;
  // The learner's own set of parts is opened by hand, and stands open when the plan already holds one that is no pair.
  const [free, setFree] = useState(false), pair = pairOf(pairs, parts), ownSet = free || (!pair && !whole);
  const date = pick === UNKNOWN ? null : pick === OTHER ? own : pick, late = pick === OTHER && own !== "" && daysUntil(own, today) < 0;
  const ready = parts.length > 0 && (pick !== OTHER || (own !== "" && !late));
  return (
    <form onSubmit={e => { e.preventDefault(); if (ready) onSave({ date, parts, ...(pace ? { pace } : {}), ...(citizen ? { purpose: "citizenship" as const } : target ? { target: 4 as const } : {}) }); }}>
      {ykiCitizen && <fieldset className="choices-set">
        <legend>Для чого свідоцтво?</legend>
        <label className="radio"><input type="radio" name="yki-purpose" checked={citizen} onChange={() => setCitizen(true)} />{" "}
          <span>Для громадянства Фінляндії<small className="muted radio-note">для мовної вимоги досить двох частин, але не будь-яких</small></span></label>
        <label className="radio"><input type="radio" name="yki-purpose" checked={!citizen} onChange={() => setCitizen(false)} /> <span>Інше або ще не знаю</span></label>
      </fieldset>}
      <fieldset className="choices-set">
        <legend>День</legend>
        {days.map(d => (
          <label key={d.date} className="radio"><input type="radio" name="yki-day" checked={pick === d.date} onChange={() => choose(d.date)} />{" "}
            <span>{dateUk(d.date)} <span className="muted">· {partsUk(d.parts)}</span><small className="muted radio-note">запис {dateUk(d.registration_open)}–{dateUk(d.registration_close)}{registrationOf(d, today) === "closed" ? ", уже закрито" : registrationOf(d, today) === "open" ? ", відкрито" : ""}{citizen && pairOf(ykiCitizen!.pairs, d.parts) && "; ця пара підходить для громадянства"}</small></span></label>
        ))}
        <label className="radio"><input type="radio" name="yki-day" checked={pick === OTHER} onChange={() => choose(OTHER)} /> <span>Інший день</span></label>
        <label className="radio"><input type="radio" name="yki-day" checked={pick === UNKNOWN} onChange={() => choose(UNKNOWN)} /> <span>Ще не знаю</span></label>
      </fieldset>
      {pick === OTHER && (<>
        <label className="field" htmlFor="yki-own-day">Дата іспиту</label>
        <input id="yki-own-day" className="plan-notes own-day" type="date" min={today} value={own} onChange={e => setOwn(e.target.value)} />
        {late && <p className="feedback error" role="alert">Цей день уже минув. Вкажи сьогоднішній або пізніший.</p>}
      </>)}
      {citizen && (<>
        <fieldset className="choices-set" data-testid="yki-pairs">
          <legend>Яку пару готуєш?</legend>
          {pairs.map(x => (
            <label key={x.join()} className="radio"><input type="radio" name="yki-pair" checked={!ownSet && pair === x} onChange={() => { setParts([...x]); setFree(false); }} /> <span>{partsUk(x).replace(/^./, c => c.toUpperCase())}</span></label>
          ))}
          {held(pick).length === YKI_SKILLS.length && <label className="radio"><input type="radio" name="yki-pair" checked={!ownSet && whole} onChange={() => { setParts([...YKI_SKILLS]); setFree(false); }} />{" "}
            <span>Усі чотири частини<small className="muted radio-note">роботи більше, зате підійде будь-яка з пар</small></span></label>}
          <label className="radio"><input type="radio" name="yki-pair" checked={ownSet} onChange={() => setFree(true)} />{" "}
            <span>Інший набір<small className="muted radio-note">наприклад, одна частина, якщо за другу вже є рівень 3</small></span></label>
        </fieldset>
        <p className="muted">Потрібен рівень 3 в обох частинах пари. У кожній парі є письмо або говоріння.</p>
        <CitizenRules today={today} />
      </>)}
      {(!citizen || ownSet) && <fieldset className="choices-set">
        <legend>Які частини готуєш?</legend>
        {held(pick).map(s => (
          <label key={s} className="radio"><input type="checkbox" checked={parts.includes(s)} onChange={e => setParts(p => YKI_SKILLS.filter(x => x === s ? e.target.checked : p.includes(x)))} />{" "}
            <span>{SKILL_UK[s]} <span lang="fi" className="muted">· {SKILL_FI[s]}</span></span></label>
        ))}
      </fieldset>}
      {citizen && ownSet && <PairGap parts={parts} />}
      {parts.length === 0 && <p className="feedback error" role="alert">Обери хоча б одну частину.</p>}
      {!citizen && (<><fieldset className="choices-set">
        <legend>Який рівень тобі потрібен?</legend>
        <label className="radio"><input type="radio" name="yki-target" checked={!target} onChange={() => setTarget(false)} /> <span>3 або ще не знаю</span></label>
        <label className="radio"><input type="radio" name="yki-target" checked={target} onChange={() => setTarget(true)} />{" "}
          <span>4<small className="muted radio-note">складніші вправи чергуватимуться з рештою</small></span></label>
      </fieldset>
      <p className="muted">Який рівень потрібен саме тобі, скаже установа, до якої ти подаєш свідоцтво. Обидва рівні перевіряє той самий іспит.</p></>)}
      <fieldset className="choices-set">
        <legend>Скільки нових вправ на тиждень?</legend>
        <label className="radio"><input type="radio" name="yki-pace" checked={pace === 0} onChange={() => setPace(0)} /> <span>Не рахувати</span></label>
        {WEEK_PACES.map(n => { const all = late ? null : newUntilExam(date || null, n, today); return (
          <label key={n} className="radio"><input type="radio" name="yki-pace" checked={pace === n} onChange={() => setPace(n)} />{" "}
            <span>{n} на кожну частину{all !== null && <small className="muted radio-note">до іспиту — приблизно {all}</small>}</span></label>
        ); })}
      </fieldset>
      <p className="muted">Це твій орієнтир, а не норма: пропущене не переноситься, у понеділок лічба починається знову.</p>
      <p className="muted">Дні перевірено {dateUk(checkedOn)}. План зберігається лише на цьому пристрої. Нові завдання на головній братимуться з обраних частин; повторення приходитимуть, як і раніше.</p>
      {error && <p className="feedback error" role="alert">{error}</p>}
      <div className="actions">
        <button type="submit" className="btn" disabled={!ready}>Зберегти</button>
        <button type="button" className="btn secondary" onClick={onCancel}>Скасувати</button>
      </div>
    </form>
  );
}
