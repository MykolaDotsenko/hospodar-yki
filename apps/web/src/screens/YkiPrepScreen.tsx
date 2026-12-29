import { Fragment, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { daysUntil, examCountdown, examDaysAhead, examParts, familiarStep, goalRecord, homeExamStatus, lastDays, localDate, newThisWeek, newUntilExam, OWN_TEXT_REPEATS, nextPart, nextPartStep, partProgress,
  focusChoice, registrationOf, setStatuses, WEEK_PACES, weekOf, YKI_SKILLS, type ExamPlan, type GoalRecord, type LearnerState, type PartStepProgress, type StudyWord, type WeekPace, type YkiSkill } from "@hospodar/domain";
import { examBlueprints } from "../content/examSets.ts";
import { formChecksDue } from "../content/formChecks.ts";
import { checkedOn, dayBriefs, officialDays, oldFacts, partSteps, partTarget, stepText, ykiDay, ykiGeneral, ykiPart, type PartSource, type PartTarget } from "../content/ykiParts.ts";
import { ownTextCount } from "../content/ownTextLabels.ts";
import { partLead, partToday, prepToday } from "../content/ykiToday.ts";
import { weakRows, weakTarget } from "../content/weakPlaces.ts";
import type { ExamHistoryRecord } from "../storage/examRepository.ts";
import { writeGoals } from "../storage/goals.ts";
import { SKILL_FI, SKILL_UK } from "../ui/MissionChrome.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { WeakPlaces, weakWhyUk } from "../ui/WeakPlaces.tsx";
import { examCycleLine } from "../ui/examCycle.ts";
import { dateUk, daysUk, listUk } from "../ui/formatUk.ts";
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
 * each on its own page — what is confirmed about it, what to watch, which kinds of exercise to take, and a rehearsal of that
 * part alone. The exam day is optional and the learner's own. No level, no forecast, nothing locked.
 */
export function YkiPrepScreen(p: PrepProps) {
  const today = localDate(), due = new Set(formChecksDue(p.state, today).map(f => f.id));
  if (p.day && ykiDay) return <DayPage {...p} today={today} />;
  return p.part && ykiPart(p.part) ? <Part key={p.part} {...p} skill={p.part} today={today} due={due} /> : <Overview {...p} today={today} due={due} />;
}
type Inner = PrepProps & { today: string; due: ReadonlySet<string> };

function Sources({ list, on = checkedOn, today }: { list: readonly PartSource[]; on?: string; today: string }) {
  return <>{oldFacts(on, today) && <p data-testid="yki-old-facts"><b>Правила могли змінитися.</b> Останній раз їх перевіряли {dateUk(on)}. Звір із джерелами, перш ніж на них покладатися.</p>}
    <p className="muted">Перевірено {dateUk(on)}: {list.map((s, i) => <span key={s.url}>{i > 0 && ", "}<a href={s.url} target="_blank" rel="noopener noreferrer"><span lang="fi">{s.title}</span> ↗</a></span>)}.</p></>;
}

/** What a step of a part says about itself: what came back today, how much is done — a count, never a grade. */
function stepStatus(s: PartStepProgress, isNext: boolean): string {
  const parts = [s.due.length > 0 ? `сьогодні повернулося: ${s.due.length}` : null, `зроблено ${s.done} з ${s.total}`, isNext ? "далі" : null];
  return parts.filter(Boolean).join(" · ");
}

function Overview({ state, goals, history, onGoals, onPart, onTask, onRehearse, onHome, core, onDay, today, due }: Inner) {
  const plan = goals?.exam ?? null, { mine, rest, progress: looks, last, left, over, pace, week, next, met, back, weak, lead } = prepToday(state, goals, today, history, due);
  const row = (s: YkiSkill, extra: string | null = null) => {
    const look = looks.get(s)!, known = left === null ? null : familiarStep(look, left), usual = known?.step ?? nextPartStep(look), place = partLead(weak, s, usual ?? null, !!known), step = look.find(x => x.id === place?.step) ?? usual, returned = look.reduce((n, x) => n + x.due.length, 0);
    return (
      <li key={s}><button type="button" className="choice" data-testid={`yki-${s}`} onClick={() => onPart(s)}>
        <span>{SKILL_UK[s]} <span lang="fi" className="muted">· {SKILL_FI[s]}</span></span>
        <small>{[pace && !extra ? `нових: ${week.get(s)!} з ${pace}` : null, returned > 0 ? `сьогодні повернулося: ${returned}` : null,
          step ? `${known && !known.due ? "знайоме" : "далі"}: ${stepText(s, step.id).title_uk}` : "усі вправи пройдено", extra].filter(Boolean).join(" · ")}</small>
      </button></li>
    );
  };
  // «День іспиту» stands among the rest until the exam is near; then it is the first thing under the date.
  const near = !over && !!plan?.date && daysUntil(plan.date, today) <= DAY_NEAR;
  const dayRow = ykiDay && <li><button type="button" className="choice" data-testid="yki-day-page" onClick={onDay}>
    <span>День іспиту</span>
    <small className="step-why">Що зробити заздалегідь, що взяти з собою, чого не можна й коли буде результат.</small></button></li>;
  const cycle = history?.length ? homeExamStatus({ history, blueprintIds: examBlueprints.map(b => b.id), today, ykiGoal: false, unfinished: false }) : null;
  return (
    <section className="panel course" aria-labelledby="yki-title">
      <h1 id="yki-title">Підготовка до YKI</h1>
      {!plan?.date && <p>Кожна частина іспиту окремо: що в ній просять, на що зважати, які вправи робити й симуляція лише цієї частини.</p>}
      <ExamDay goals={goals} onGoals={onGoals} today={today} />
      {near && dayRow && <ul className="choices">{dayRow}</ul>}
      <h2>{pace ? `Цей тиждень · ${weekUk(today)}` : last ? "Останні дні: лише знайоме" : rest.length > 0 ? "Твої частини" : "Чотири частини"}</h2>
      {met && <p role="status" data-testid="yki-week-met">Нове на цей тиждень зроблено. Далі — те, що повертається, або ще одна вправа, якщо хочеться.</p>}
      {next && <div className="actions"><button type="button" className={met && !back ? "btn secondary" : "btn"} data-testid="yki-go" onClick={() => onPart(next)}>{met && !back ? "Ще одна" : "Далі"}: {PART_UK[next]}</button></div>}
      {lead && <p data-testid="yki-why"><UkWithFi text={weakWhyUk(lead)} /></p>}
      <ul className="choices" aria-label="Частини іспиту">{mine.map(s => row(s))}{rest.map(s => row(s, "не у твоєму плані"))}</ul>
      {!over && <WeakPlaces rows={weak.filter(w => mine.includes(w.skill))} part={false} most={3} target={w => weakTarget(w, plan, today)} onTask={(t, w) => onTask(t, w.skill)} />}
      {(core || (dayRow && !near)) && <>
        <h2>Для всіх частин</h2>
        <ul className="choices">{core && <li><button type="button" className="choice" data-testid="yki-core-words" onClick={core.open}>
          <span>Базові слова</span>
          <small className="step-why">Без знайомих слів важко і читати, і слухати. Перевір найуживаніші, а незнайомі візьми у свій словник.</small>
          <small><Suspense fallback=""><CoreWordsNote words={core.words} /></Suspense></small></button></li>}{!near && dayRow}</ul></>}
      <h2>{rest.length > 0 ? "Твої частини разом" : "Усі частини разом"}</h2>
      <p>Нові завдання без підказок, одна частина за одною. Відповіді й розбір — наприкінці.</p>
      {cycle && <p className="muted" data-testid="yki-cycle">{examCycleLine(cycle, today).text}</p>}
      <div className="actions"><button type="button" className="btn secondary" data-testid="yki-rehearse-all" onClick={() => onRehearse(null)}>До симуляції: {partsUk(mine)}</button></div>
      {ykiGeneral && (<>
        <h2>Що відомо про іспит</h2>
        <Bullets items={ykiGeneral.facts_uk} />
        <p className="muted"><UkWithFi text={ykiGeneral.unknown_uk} /></p>
        <Sources list={ykiGeneral.sources} today={today} />
      </>)}
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

/** «День іспиту» (EXAM-PILLAR-04, EXAM-05): what the official pages say about the day, then its announcements by ear and its words. */
function DayPage({ state, goals, onPart, onDayBriefs, onDayWords, onHome, today }: PrepProps & { today: string }) {
  const text = ykiDay!, count = examCountdown(goals?.exam, today), briefs = dayBriefs, card = briefs && state.cards[briefs.id];
  return (
    <section className="panel course" aria-labelledby="yki-day-title">
      <p className="eyebrow">Підготовка до YKI{count && count.daysLeft >= 0 && ` · ${daysLeftUk(count.daysLeft).toLowerCase()}`}</p>
      <h1 id="yki-day-title">День іспиту</h1>
      {text.sections.map(s => <Fragment key={s.id}><h2>{s.title_uk}</h2><Bullets items={s.items_uk} /></Fragment>)}
      <p className="muted"><strong>Чого ми не знаємо.</strong> <UkWithFi text={text.unknown_uk} /></p>
      <Sources list={text.sources} on={text.checked_on} today={today} />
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

function Part({ skill, state, goals, history, onPart, onTask, onRehearse, onHome, today, due }: Inner & { skill: YkiSkill }) {
  const text = ykiPart(skill)!, plan = goals?.exam ?? null, look = partToday(skill, state, due, today, plan?.target);
  const count = examCountdown(goals?.exam, today), known = lastDays(goals?.exam, today) ? familiarStep(look, count!.daysLeft) : null, usual = known?.step ?? nextPartStep(look);
  const weak = weakRows(state, history, today, s => s === skill ? look : []).filter(w => w.skill === skill);
  // What came back today goes first, then a weak place, then the kind of exercise tried least.
  const lead = partLead(weak, skill, usual ?? null, !!known), next = lead ? look.find(s => s.id === lead.step)! : usual;
  // The facts stand open until the learner has begun this part; afterwards they are one tap away and the exercises come first.
  const [texts, setTexts] = useState(false);
  const [facts, setFacts] = useState(() => look.every(s => s.done === 0));
  const go = (s: PartStepProgress, id: string | null = s.next) => onTask(partTarget(s.id, id ?? partSteps(skill).find(x => x.id === s.id)!.tasks[0]!.id), skill);
  const mine = history?.filter(h => !h.skills || h.skills.includes(skill)) ?? [];
  const last = mine.map(h => localDate(new Date(h.finishedAt))).sort().at(-1) ?? null;
  const fresh = history ? setStatuses(history, examBlueprints.map(b => b.id), [skill]).filter(s => s.unseenForChoice).length : null;
  const untried = look.filter(s => s.done === 0 && !s.extra).length, isLevel4 = (s: PartStepProgress) => stepText(skill, s.id).level === 4, isTimed = (s: PartStepProgress) => !!stepText(skill, s.id).timed;
  const rows = (of: PartStepProgress[], label: string) => (
      <ul className="choices" aria-label={label}>
        {of.map(s => (
          <li key={s.id}><button type="button" className="choice" data-testid={`yki-step-${s.id}`} onClick={() => go(s)}>
            <span>{stepText(skill, s.id).title_uk}</span>
            <small className="step-why"><UkWithFi text={stepText(skill, s.id).why_uk} /></small>
            <small>{stepStatus(s, !known && s === next)}</small>
          </button></li>
        ))}
      </ul>
  );
  return (
    <section className="panel course" aria-labelledby="yki-part-title">
      <p className="eyebrow">Підготовка до YKI{count && count.daysLeft >= 0 && ` · ${daysLeftUk(count.daysLeft).toLowerCase()}`}</p>
      <h1 id="yki-part-title">{SKILL_UK[skill]} <span lang="fi" className="muted">· {SKILL_FI[skill]}</span></h1>
      {next ? <div className="actions"><button type="button" className="btn" data-testid="yki-part-go" onClick={() => go(next, known?.id ?? lead?.task ?? next.next)}>{next.due.length > 0 ? "Повернулося сьогодні" : known ? "Знайоме" : "Далі"}: {stepText(skill, next.id).title_uk}</button></div>
        : <p role="status">Усі вправи цієї частини пройдено. Будь-яку можна взяти ще раз.</p>}
      {lead && <p data-testid="yki-why"><UkWithFi text={weakWhyUk(lead)} /></p>}
      <details className="part-rest" open={facts} onToggle={e => { if (e.currentTarget.open !== facts) setFacts(e.currentTarget.open); }} data-testid="yki-facts">
        <summary>Що просить ця частина</summary>
        <Bullets items={text.facts_uk} />
        <h2>На що зважати</h2>
        <Bullets items={text.watch_uk} />
        <p className="muted"><strong>Чого ми не знаємо.</strong> <UkWithFi text={text.unknown_uk} /></p>
        <Sources list={text.sources} today={today} />
      </details>
      <WeakPlaces rows={weak} part target={w => weakTarget(w, plan, today)} onTask={t => onTask(t, skill)} />
      {skill === "writing" && ownTextCount(state) >= OWN_TEXT_REPEATS && <details className="part-rest" data-testid="yki-own-repeats" onToggle={e => setTexts(e.currentTarget.open)}>
        <summary>Що повторюється у твоїх текстах</summary>
        {texts && <Suspense fallback={<p role="status">Перечитую твої тексти…</p>}><WritingRepeats state={state} open={id => onTask({ view: "mission", id }, skill)} /></Suspense>}
      </details>}
      {look.some(isTimed) && <>
        <h2>На час</h2>
        <p>Коротке тренування з годинником, до 20 хвилин. Відлік можна не вмикати або прибрати. Якщо такого завдання ще не було, спершу візьми котрусь із вправ нижче.</p>
        {rows(look.filter(isTimed), "Тренування на час")}
      </>}
      <h2>Вправи</h2>
      {rows(look.filter(s => !isLevel4(s) && !isTimed(s)), "Вправи цієї частини")}
      {look.some(isLevel4) && <>
        <h2>Для рівня 4</h2>
        <p>{plan?.target === 4 ? "У плані позначено, що тобі потрібен рівень 4. Тому ці вправи чергуються з рештою." : "Ці вправи складніші. Бери їх, якщо тобі потрібен саме рівень 4."}</p>
        {rows(look.filter(isLevel4), "Вправи для рівня 4")}
      </>}
      <p className="muted">«Зроблено» — це завершені завдання, а не оцінка. Порядок вільний.</p>
      <h2>Симуляція лише цієї частини</h2>
      <p>{text.rehearsal_uk}</p>
      <p className="muted" data-testid="yki-rehearsal">{[last ? `Остання симуляція: ${dateUk(last)}.` : null,
        fresh === null ? null : fresh > 0 ? `Наборів, яких ти ще не бачив(ла): ${fresh}.${untried > 0 ? " Їх небагато, тож спершу спробуй кожен вид вправ." : ""}` : "Нових наборів для цієї частини вже немає: симуляція покаже знайомі завдання."].filter(Boolean).join(" ")}</p>
      <div className="actions">
        <button type="button" className="btn secondary" data-testid="yki-rehearse" onClick={() => onRehearse(skill)}>До симуляції: {PART_UK[skill]}</button>
      </div>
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
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null), moved = useRef(false);
  useEffect(() => { if (moved.current) heading.current?.focus(); }, [editing, plan]);   // the pressed button is gone: focus goes to what replaced it
  function save(exam: ExamPlan | null) {
    const next = goalRecord(goals?.goals ?? [], goals?.seen ?? today, focusChoice(goals), goals?.course ?? null, exam);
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
    <p>{dateUk(plan.date!)} · {partsUk(plan.parts)}</p>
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
    {passed && <div className="actions">
      <button type="button" className="btn secondary" onClick={() => edit(true)}>Обрати інший день</button>
      <button type="button" className="btn secondary" onClick={() => save(null)}>Прибрати дату</button>
    </div>}
  </>);
  else body = (<>
    <p>{plan ? `Дату ще не обрано. Готуєш: ${partsUk(plan.parts)}.${plan.target === 4 ? " Потрібен рівень 4." : ""}` : "Обери день, і застосунок покаже, скільки лишилося й коли починати останні нові вправи. Дата зберігається лише на цьому пристрої."}</p>
    <div className="actions"><button type="button" className="btn secondary" data-testid="yki-day" onClick={() => edit(true)}>Обрати день, частини, рівень і темп</button></div>
  </>);
  return (
    <section className="course-next" aria-labelledby="yki-day-title" data-testid="yki-exam-day">
      <h2 id="yki-day-title" ref={heading} tabIndex={-1}>{count && !editing ? daysLeftUk(count.daysLeft) : "Коли твій іспит?"}</h2>
      {body}
      {error && !editing && <p className="feedback error" role="alert">{error}</p>}
    </section>
  );
}

function DayForm({ plan, today, error, onSave, onCancel }: { plan: ExamPlan | null; today: string; error: string | null; onSave: (p: ExamPlan | null) => void; onCancel: () => void }) {
  const days = examDaysAhead(officialDays, today), listed = days.some(d => d.date === plan?.date);
  const [pick, setPick] = useState(plan?.date ? listed ? plan.date : OTHER : UNKNOWN);
  const [own, setOwn] = useState(plan?.date && !listed ? plan.date : "");
  const held = (id: string): readonly YkiSkill[] => days.find(d => d.date === id)?.parts ?? YKI_SKILLS;
  const [parts, setParts] = useState<YkiSkill[]>(plan ? [...plan.parts] : [...held(pick)]);
  const choose = (id: string) => { setPick(id); setParts([...held(id)]); };
  const [pace, setPace] = useState<WeekPace | 0>(plan?.pace ?? 0), [target, setTarget] = useState(plan?.target === 4);
  const date = pick === UNKNOWN ? null : pick === OTHER ? own : pick, late = pick === OTHER && own !== "" && daysUntil(own, today) < 0;
  const ready = parts.length > 0 && (pick !== OTHER || (own !== "" && !late));
  return (
    <form onSubmit={e => { e.preventDefault(); if (ready) onSave({ date, parts, ...(pace ? { pace } : {}), ...(target ? { target: 4 as const } : {}) }); }}>
      <fieldset className="choices-set">
        <legend>День</legend>
        {days.map(d => (
          <label key={d.date} className="radio"><input type="radio" name="yki-day" checked={pick === d.date} onChange={() => choose(d.date)} />{" "}
            <span>{dateUk(d.date)} <span className="muted">· {partsUk(d.parts)}</span><small className="muted radio-note">запис {dateUk(d.registration_open)}–{dateUk(d.registration_close)}{registrationOf(d, today) === "closed" ? ", уже закрито" : registrationOf(d, today) === "open" ? ", відкрито" : ""}</small></span></label>
        ))}
        <label className="radio"><input type="radio" name="yki-day" checked={pick === OTHER} onChange={() => choose(OTHER)} /> <span>Інший день</span></label>
        <label className="radio"><input type="radio" name="yki-day" checked={pick === UNKNOWN} onChange={() => choose(UNKNOWN)} /> <span>Ще не знаю</span></label>
      </fieldset>
      {pick === OTHER && (<>
        <label className="field" htmlFor="yki-own-day">Дата іспиту</label>
        <input id="yki-own-day" className="plan-notes own-day" type="date" min={today} value={own} onChange={e => setOwn(e.target.value)} />
        {late && <p className="feedback error" role="alert">Цей день уже минув. Вкажи сьогоднішній або пізніший.</p>}
      </>)}
      <fieldset className="choices-set">
        <legend>Які частини готуєш?</legend>
        {held(pick).map(s => (
          <label key={s} className="radio"><input type="checkbox" checked={parts.includes(s)} onChange={e => setParts(p => YKI_SKILLS.filter(x => x === s ? e.target.checked : p.includes(x)))} />{" "}
            <span>{SKILL_UK[s]} <span lang="fi" className="muted">· {SKILL_FI[s]}</span></span></label>
        ))}
      </fieldset>
      {parts.length === 0 && <p className="feedback error" role="alert">Обери хоча б одну частину.</p>}
      <fieldset className="choices-set">
        <legend>Який рівень тобі потрібен?</legend>
        <label className="radio"><input type="radio" name="yki-target" checked={!target} onChange={() => setTarget(false)} /> <span>3 або ще не знаю</span></label>
        <label className="radio"><input type="radio" name="yki-target" checked={target} onChange={() => setTarget(true)} />{" "}
          <span>4<small className="muted radio-note">складніші вправи чергуватимуться з рештою</small></span></label>
      </fieldset>
      <p className="muted">Який рівень потрібен саме тобі, скаже установа, до якої ти подаєш свідоцтво. Обидва рівні перевіряє той самий іспит.</p>
      <fieldset className="choices-set">
        <legend>Скільки нових вправ на тиждень?</legend>
        <label className="radio"><input type="radio" name="yki-pace" checked={pace === 0} onChange={() => setPace(0)} /> <span>Не рахувати</span></label>
        {WEEK_PACES.map(n => { const all = late ? null : newUntilExam(date || null, n, today); return (
          <label key={n} className="radio"><input type="radio" name="yki-pace" checked={pace === n} onChange={() => setPace(n)} />{" "}
            <span>{n} на кожну частину{all !== null && <small className="muted radio-note">до іспиту — приблизно {all}</small>}</span></label>
        ); })}
      </fieldset>
      <p className="muted">Це твій орієнтир, а не норма: пропущене не переноситься, у понеділок лічба починається знову.</p>
      <p className="muted">Дні перевірено {dateUk(checkedOn)}. Нові завдання на головній братимуться з обраних частин; повторення приходитимуть, як і раніше.</p>
      {error && <p className="feedback error" role="alert">{error}</p>}
      <div className="actions">
        <button type="submit" className="btn" disabled={!ready}>Зберегти</button>
        <button type="button" className="btn secondary" onClick={onCancel}>Скасувати</button>
      </div>
    </form>
  );
}
