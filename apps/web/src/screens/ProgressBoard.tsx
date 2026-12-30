import { useEffect, useMemo, useState } from "react";
import { checksLook, checkWaits, HISTORY_LIMIT, KEYED_SKILLS, LEVEL_BANDS, levelMonths, localDate, plusLocalDays, PROGRESS_STRANDS, skillLook, sumDone, weeksDone, type LearnerState, type LevelBand, type ProgressStrand } from "@hospodar/domain";
import type { CourseTaskInfo } from "../content/course.ts";
import { diagnosticFinished } from "../content/diagnostic.ts";
import { labelledTexts, nextOfLevel } from "../content/kindTexts.ts";
import { baseLook, checkAhead, checkMinutes, doneBySkill, looksOf, noted } from "../content/progress.ts";
import { readProgressLog, updateProgressLog } from "../storage/progressLog.ts";
import { countUk, dateUk, whenUk } from "../ui/formatUk.ts";
import { Icon } from "../ui/icons.tsx";
import { LEVEL_NAME, PROGRESS_NOTE, levelMoved, levelNext, levelShort, levelTitle, levelWhy } from "../ui/levelWords.ts";
import { SKILL_UK } from "../ui/MissionChrome.tsx";

const STRAND_UK: Record<ProgressStrand, string> = { ...SKILL_UK, grammar: "Граматика" };
const MONTHS = ["січ.", "лют.", "бер.", "квіт.", "трав.", "черв.", "лип.", "серп.", "вер.", "жовт.", "лист.", "груд."];
const TASKS: [string, string, string] = ["завдання", "завдання", "завдань"];

/** Four steps from A1.3–A2 to B2.1, filled up to the level. The same is said in words beside it. */
export function Ladder({ level, next }: { level: LevelBand | null; next: LevelBand | null }) {
  const at = level ? LEVEL_BANDS.indexOf(level) : -1;
  return <span className="ladder" aria-hidden="true">{LEVEL_BANDS.map((b, i) => <span key={b} data-held={i <= at || undefined} data-next={b === next && i > at || undefined}><small>{LEVEL_NAME[b]}</small></span>)}</span>;
}

/**
 * What holds after a week without looking (spaced-retrieval, error-bottleneck-deliberate; COG-15): the seven-day checks,
 * and what became of the misses that came back. First answers only, counted; never a level, a share or a forecast.
 */
function HeldAfterAWeek({ state }: { state: LearnerState }) {
  const look = checksLook(state.attempts);
  return (
    <section aria-labelledby="held-title" data-testid="held">
      <h2 id="held-title">Що тримається через тиждень</h2>
      {look.checks === 0 && look.returns === 0
        ? <p>Тут буде видно, що ти згадуєш без підказки через тиждень після вправи. Перевірка приходить сама через 7 днів.</p>
        : <ul className="skill-lines">
          {look.checks > 0 && <li data-testid="held-checks">Без помилок з першої спроби: <strong>{look.whole} з {countUk(look.checks, ["перевірки", "перевірок", "перевірок"])}</strong>.</li>}
          {look.returns > 0 && <li data-testid="held-returns">Поверталося те, що не вийшло: {countUk(look.returns, ["раз", "рази", "разів"])}. Тоді вийшло без помилок: <strong>{look.recovered}</strong>.</li>}
          {look.words.returned > 0 && <li data-testid="held-words">Слова й фрази, які поверталися: {look.words.returned}. Згадано з першої спроби: <strong>{look.words.recalled}</strong>.</li>}
        </ul>}
      {state.attempts.length >= HISTORY_LIMIT && <p className="muted">За останніми {HISTORY_LIMIT} вправами.</p>}
    </section>
  );
}

/**
 * «Мій прогрес», the first thing on the page (DEC-09; UX-05, UIO-08, IV-REQ-09, QL-09, R6-10): the level of the tasks that
 * hold now, separately for reading and listening; the regular check; how much is done. The level never takes the count
 * into account, and writing and speaking have no level here: no key can judge them.
 */
export function ProgressBoard({ state, onTask, onCheck, onBase, onDiagnostic }: { state: LearnerState; onTask?: (t: CourseTaskInfo) => void; onCheck: () => void; onBase: () => void; onDiagnostic?: () => void }) {
  const [stored] = useState(readProgressLog), today = localDate();
  const log = useMemo(() => noted(stored, state), [stored, state]);
  // The page reads what the state shows even when the browser refuses to keep it; the log is built again next time.
  useEffect(() => { try { updateProgressLog(l => noted(l, state)); } catch { /* the page itself stays right */ } }, [state]);
  const looks = useMemo(() => looksOf(log), [log]), monthAgo = plusLocalDays(new Date(), -30);
  const done = useMemo(() => doneBySkill(state), [state]), now = Object.fromEntries(PROGRESS_STRANDS.map(s => [s, done[s].done])) as Record<ProgressStrand, number>;
  const all = PROGRESS_STRANDS.reduce((n, s) => n + done[s].total, 0), weeks = weeksDone(log, now, today), most = Math.max(1, ...weeks.map(w => w.done));
  const { status: check, ids: plan } = checkAhead(log, state, today), first = check.state === "new" || check.state === "second", base = baseLook(state);
  const months = KEYED_SKILLS.map(s => ({ skill: s, at: levelMonths(log, labelledTexts, s, today, 4) })), columns = months.map(m => m.at).sort((a, b) => b.length - a.length)[0]!.map(m => m.until);
  return (<>
    <section aria-labelledby="level-title" data-testid="levels">
      <h2 id="level-title">Які завдання тобі вже вдаються</h2>
      <ul className="levels">
        {KEYED_SKILLS.map(skill => {
          const l = looks[skill], moved = levelMoved(l, skillLook(log, labelledTexts, skill, monthAgo)), more = levelNext(l, skill), task = onTask ? nextOfLevel(state, skill, l.next)[0] : undefined;
          return (
            <li key={skill} data-accent={skill} data-testid={`level-${skill}`}>
              <h3><Icon name={skill} size={22} /><span>{SKILL_UK[skill]}: <span data-testid={`level-of-${skill}`}>{levelTitle(l)}</span></span></h3>
              <Ladder level={l.level} next={l.next} />
              <p>{levelWhy(l, skill)}{more && <> {more}</>}</p>
              {moved && <p data-testid={`moved-${skill}`}>{moved}</p>}
              {task && <button type="button" className="choice" data-opens={`${task.view}:${task.id}`} onClick={() => onTask!(task)}><span>Далі: <span {...(task.lang === "fi" ? { lang: "fi" } : {})}>{task.title}</span></span><small>{LEVEL_NAME[l.next]} · ≈{task.minutes} хв</small></button>}
            </li>
          );
        })}
        <li data-accent="grammar" data-testid="level-base">
          <h3><Icon name="grammar" size={22} /><span>Граматика й слова: {base.level ? LEVEL_NAME[base.level] : base.tried ? "основа ще не тримається" : "ще не перевірено"}</span></h3>
          <Ladder level={base.level} next={null} />
          <p>{base.day ? `Перевірено ${dateUk(base.day)}: нові речення, слова й слова на слух без підказки.` : "Це покаже окрема перевірка: нові речення, слова й слова на слух без підказки."}</p>
          <button type="button" className="choice" data-testid="nav-base" onClick={onBase}><span>Чи тримається основа</span></button>
        </li>
        <li data-testid="level-none">
          <h3><Icon name="writing" size={22} /><span>Письмо й говоріння: без рівня</span></h3>
          <p>Ключа до них немає, тому рівень ми не вигадуємо. Дивись на лічильник нижче й на розбір своїх текстів.</p>
        </li>
      </ul>
      {columns.length > 1 && (
        <details className="part-rest" data-testid="level-months"><summary><span>Як це змінювалося</span></summary>
          <div className="table-scroll"><table className="yki-map-table">
            <thead><tr><th scope="col">Навичка</th>{columns.map((d, i) => <th key={d} scope="col">{i === columns.length - 1 ? "зараз" : MONTHS[+d.slice(5, 7) - 1]}</th>)}</tr></thead>
            <tbody>{months.map(m => <tr key={m.skill}><th scope="row">{SKILL_UK[m.skill]}</th>{columns.map(d => { const x = m.at.find(a => a.until === d); return <td key={d}>{x ? levelShort(x.look) : "—"}</td>; })}</tr>)}</tbody>
          </table></div>
        </details>
      )}
      <details className="part-rest" data-testid="level-how"><summary><span>Звідки береться рівень</span></summary>
        <p>Рахуються лише перші відповіді без підказок. Рівень тримається, коли в останніх завданнях однієї складності правильні три відповіді з чотирьох. «Попередньо» означає, що відповідей ще менше ніж 20.</p>
        <p>Складність завданням дав редактор застосунку. Тому це рівень наших завдань, а не результат YKI і не прогноз. Скільки завдань зроблено, на рівень не впливає.</p>
      </details>
    </section>

    {(check.state === "open" || plan.length > 0) && (
      <section className="prep-now" aria-labelledby="check-title" data-testid="progress-check">
        <p className="prep-now-when">{first ? `Перша перевірка${check.state === "new" && check.parts === 1 ? "" : `, частина ${check.state === "new" ? 1 : 2} з 2`}: ${SKILL_UK[check.skill].toLowerCase()}` : check.state === "open" ? "Незавершена" : check.state === "due" ? "Час перевірити себе" : `Наступна ${whenUk(check.opens, today)}`}</p>
        <h2 id="check-title">Перевірка прогресу</h2>
        <p>{!first ? "Нові для тебе тексти й записи" : check.skill === "reading" ? "Нові для тебе тексти" : "Нові для тебе записи"}, без підказок. {check.state === "open" ? "Відповіді збережено, можна продовжити." : `≈${checkMinutes(plan)} хв. ${check.state === "new" && check.parts === 2 ? "Друга частина — іншим разом, коли зручно." : check.state === "second" ? "Далі — раз на два тижні, обидві навички разом." : check.state === "new" ? "Далі — раз на два тижні." : "Раз на два тижні."}`}</p>
        <div className="actions"><button type="button" className={check.state === "waiting" ? "btn secondary" : "btn"} aria-describedby="check-title" data-testid="check-go" onClick={onCheck}>{check.state === "open" ? "Продовжити" : check.state === "waiting" ? "Перевірити раніше" : check.state === "second" ? "Почати другу частину" : "Перевірити себе"}</button></div>
      </section>
    )}

    {onDiagnostic && <ul className="choices"><li><button type="button" className="choice" data-testid="nav-diagnostic" onClick={onDiagnostic}>
      <span>{diagnosticFinished(state) ? "Стартова діагностика (ще раз)" : "Стартова діагностика"}</span><small>Короткі завдання всіх навичок без оцінки рівня: звідки почати</small></button></li></ul>}

    <HeldAfterAWeek state={state} />

    <section aria-labelledby="done-title" data-testid="done-scale">
      <h2 id="done-title">Скільки зроблено</h2>
      <p>Усього {countUk(sumDone(now), TASKS)} з {all}.{weeks.length > 0 && <> Цього тижня: <strong data-testid="done-week">{weeks.at(-1)!.done}</strong>.</>}{log.checks.length > 0 && " Тексти й записи з перевірок сюди не входять."}</p>
      <ul className="done-bars">
        {PROGRESS_STRANDS.map(s => <li key={s} data-accent={s} data-testid={`done-${s}`}>
          <span className="done-name">{STRAND_UK[s]}</span><span className="done-count">{done[s].done} з {done[s].total}</span>
          <span className="done-bar" aria-hidden="true"><span style={{ width: `${done[s].done ? Math.max(1.5, done[s].done / Math.max(1, done[s].total) * 100) : 0}%` }} /></span>
        </li>)}
      </ul>
      {weeks.length > 1 && <>
        <h3 id="weeks-title">За тижнями</h3>
        <ol className="week-bars" aria-labelledby="weeks-title">
          {weeks.map((w, i) => <li key={w.monday}><span className="week-count">{w.done}</span><span className="week-bar" aria-hidden="true" style={{ height: `${w.done ? Math.max(4, w.done / most * 64) : 1}px` }} />
            <small>{i === weeks.length - 1 ? "цей" : `${w.monday.slice(8, 10)}.${w.monday.slice(5, 7)}`}</small></li>)}
        </ol>
      </>}
    </section>
  </>);
}

/** The row on «Вивчення фінської»: the levels and the count in one line, and whether it is time for a check. */
export function ProgressRow({ state, onOpen }: { state: LearnerState; onOpen: () => void }) {
  const line = useMemo(() => {
    const log = noted(readProgressLog(), state), looks = looksOf(log), by = doneBySkill(state), done = PROGRESS_STRANDS.reduce((n, s) => n + by[s].done, 0), due = checkWaits(log);
    const levels = KEYED_SKILLS.filter(s => looks[s].known).map(s => `${SKILL_UK[s].toLowerCase()} ${levelTitle(looks[s])}`);
    return { due, note: done === 0 && levels.length === 0 ? PROGRESS_NOTE : [...levels, `зроблено ${countUk(done, TASKS)}`].join(" · ") };
  }, [state]);
  return (
    <button type="button" className="more-tile" data-testid="nav-progress" onClick={onOpen}>
      <Icon name="steps" size={22} /><span><strong>Мій прогрес{line.due ? " · час перевірити себе" : ""}</strong><small>{line.note.replace(/^./, c => c.toUpperCase())}</small></span>
    </button>
  );
}
