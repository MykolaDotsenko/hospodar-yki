import type { ReactNode } from "react";
import { examReport, ownPoints, PART_LOOKS, type ExamItem, type ExamReport as Report, type ExamSkill, type Genre, type KindCount, type NextMove, type OwnMarks, type PartLook, type PartScore, type RecordingProblemState, type WeakFocus, type WeakSpot } from "@hospodar/domain";
import { genreUk } from "../content/taskLabels.ts";
import { countUk } from "../ui/formatUk.ts";
import { recordingNextTimeUk } from "../ui/recording.ts";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { SKILL_UK } from "./ExamHistoryList.tsx";

/**
 * The results of a finished simulation in the order a learner asks for them (EXAM-09, EXAM-PILLAR-06, TZ-EXAM-16/19):
 * points per part, where they were lost, what to do next. Counts and the learner's own marks only: no level, no
 * percentage, no pass prediction. The counting itself is packages/domain/src/examReport.ts.
 */
const TASKS = ["завдання", "завдання", "завдань"] as const, QUESTIONS = ["питання", "питання", "питань"] as const, POINTS = ["пункт", "пункти", "пунктів"] as const;

export const LOOK_UK: Record<PartLook, string> = {
  linked: "Речення пов'язані між собою, і не лише словами «ja», «mutta» та «koska».",
  reasons: "До думки чи прохання додано причину або пояснення.",
  forms: "Прості форми правильні: видно, хто що робить і коли.",
  topic: "Кожна відповідь саме про те, що питали.",
  example: "Відповідь довша за одне речення: є подробиця, причина або приклад.",
  clear: "Усе зрозуміло з першого разу: думки закінчені, паузи їх не обривають.",
};
const FOCUS_UK: Record<ExamSkill, Partial<Record<WeakFocus, string>>> = {
  reading: { statement: "твердження: правда чи ні", reason: "питання «чому»", detail: "точні дані: коли, де, скільки", opinion: "що думає автор", content: "що сталося або що треба зробити" },
  listening: { statement: "твердження: правда чи ні", reason: "питання «чому»", detail: "точні дані: коли, де, скільки", opinion: "що думає людина", content: "що сталося або що треба зробити" },
  writing: { points: "прохання із завдання, яких немає в тексті", linked: "зв'язок між реченнями", reasons: "причини й пояснення", forms: "прості форми" },
  speaking: { points: "питання або прохання без відповіді", topic: "відповідь не на те питання", example: "надто короткі відповіді", clear: "незакінчені думки" },
};
/** What to do about a weak spot, and the kinds of exercise in «Підготовка до YKI» that train it, the best one first. */
const HELP: Record<ExamSkill, Partial<Record<WeakFocus, { tip: string; kinds: readonly string[] }>>> = {
  reading: {
    statement: { tip: "Знайди в тексті речення про те саме й порівняй кожне слово: «kaikki» — це не «osa», а «jo» — не «vielä».", kinds: ["longread", "evidence"] },
    reason: { tip: "Причину шукай поруч зі словами «koska», «siksi», «sillä» або в сусідньому реченні.", kinds: ["longread", "evidence"] },
    detail: { tip: "Спершу прочитай питання, а тоді шукай у тексті тільки дату, місце чи число.", kinds: ["evidence", "longread"] },
    opinion: { tip: "Думку видають слова «mielestäni», «valitettavasti», «onneksi». Відрізняй її від фактів.", kinds: ["longread", "library"] },
    content: { tip: "Прочитай питання, знайди абзац, де про це йдеться, і лише його прочитай уважно.", kinds: ["library", "longread"] },
  },
  listening: {
    statement: { tip: "Першого разу слухай, про що йдеться. Другого — перевір саме ці твердження.", kinds: ["twice", "lessons"] },
    reason: { tip: "Чекай на слова «koska», «siksi», «sen takia»: причину кажуть поруч із ними.", kinds: ["lessons", "voices"] },
    detail: { tip: "Перед записом подивися, що треба почути: час, місце чи число. Запиши його одразу.", kinds: ["briefs", "lessons"] },
    opinion: { tip: "Слухай, як людина оцінює подію, а не лише що сталося.", kinds: ["lessons", "voices"] },
    content: { tip: "Перед записом прочитай питання: тоді знатимеш, на що чекати.", kinds: ["twice", "lessons"] },
  },
  writing: {
    points: { tip: "Перед письмом випиши всі прохання із завдання. Після письма знайди кожне у своєму тексті.", kinds: ["tasktext", "clinic"] },
    linked: { tip: "З'єднуй речення словами «kun», «jos», «vaikka», «joten», «joka».", kinds: ["links", "clinic"] },
    reasons: { tip: "До кожної думки чи прохання додай одне речення з причиною.", kinds: ["tasktext", "links"] },
    forms: { tip: "Залиш п'ять хвилин на перевірку: особа дієслова, час, закінчення.", kinds: ["clinic", "links"] },
  },
  speaking: {
    points: { tip: "За час підготовки назви подумки кожен пункт завдання й кажи їх по черзі.", kinds: ["taskspeak", "calls"] },
    topic: { tip: "Почни відповідь словами з питання — так легше втримати тему.", kinds: ["series", "calls"] },
    example: { tip: "Після першого речення додай «koska…» або «esimerkiksi…».", kinds: ["told", "opinion"] },
    clear: { tip: "Кажи короткими реченнями й кожне доводь до кінця. Пауза між реченнями — це нормально.", kinds: ["told", "calls"] },
  },
};
const EMPTY_KINDS: Record<ExamSkill, readonly string[]> = { reading: ["packs", "longread"], listening: ["twice", "briefs"], writing: ["tasktext", "clinic"], speaking: ["taskspeak", "series"] };
export const moveKinds = (m: NextMove): readonly string[] => m.kind === "empty" ? EMPTY_KINDS[m.skill] : HELP[m.skill][m.focus]!.kinds;
export const focusUk = (w: Pick<WeakSpot, "skill" | "focus">): string => FOCUS_UK[w.skill][w.focus]!;

const lowerFirst = (s: string) => s[0]!.toLowerCase() + s.slice(1);
/** The largest weak spots stand in view; a full list of ten would only say «everything is bad». */
const SHOWN = 5;
const Weak = ({ spot: w }: { spot: WeakSpot }) => <li><strong>{SKILL_UK[w.skill]}</strong> — <UkWithFi text={focusUk(w)} /><span className="muted">{" · "}{w.missed}&nbsp;з&nbsp;{w.of}</span></li>;
export function ExamReport({ report, human = {}, onCheck, onImprove, problems, kinds = [], children }: { report: Report;
  /** Keyed answers of this attempt by genre of the text, hardest first (E03-G02). */
  kinds?: readonly { skill: ExamSkill; rows: readonly KindCount<Genre>[] }[];
  /** Levels a person gave to single answers of a part (HumanReview.tsx), in the order of the tasks. */
  human?: Partial<Record<string, string[]>>;
  /** Opens the own check of a part in the answers below. */
  onCheck: (skill: ExamSkill) => void;
  onImprove?: (skill: ExamSkill, kinds: readonly string[]) => void;
  /** Recording problems behind «не враховано», for the next-time advice (R11-13). */
  problems: readonly RecordingProblemState[]; children?: ReactNode }) {
  const unchecked = report.parts.filter(p => p.own.left > 0);
  // Silence is not a weak spot and not a success either: listening was simply not checked (R11-13).
  const changed = report.parts.some(p => p.changed > 0);
  const unheard = report.parts.some(p => p.unheard > 0), nextTime = [...new Set(problems.map(x => recordingNextTimeUk(x)).filter(Boolean))];
  return (<>
    <h2 id="ex-points">Твої бали</h2>
    <ul className="exam-points" aria-labelledby="ex-points" data-testid="exam-points">
      {report.parts.map(p => <PartRow key={p.skill} part={p} human={human[p.skill] ?? []} onCheck={() => onCheck(p.skill)} />)}
    </ul>
    <p className="muted">Справжній YKI дає рівень за кожну частину окремо: нижче 3, 3 або 4. Як бали переходять у рівень, OPH не публікує, тому тут лише бали цієї симуляції — без рівня й без прогнозу.</p>

    <section aria-labelledby="ex-weak" data-testid="exam-weak">
      <h2 id="ex-weak">Слабкі місця</h2>
      {report.weak.length === 0
        ? <p>{report.parts.some(p => p.empty > 0) ? "Серед твоїх відповідей помилок не видно, але є завдання без відповіді: за ними не скажеш, що саме важко."
            : unchecked.length ? "Помилок у завданнях із ключем немає. Решту відповідей перевір за пунктами вище." : unheard || changed ? "Серед врахованих відповідей помилок немає." : "Ця симуляція слабких місць не показала."}</p>
        : (<>
          <ul className="skill-lines">
            {report.weak.slice(0, SHOWN).map(w => <Weak key={`${w.skill}:${w.focus}`} spot={w} />)}
          </ul>
          {report.weak.length > SHOWN && <details><summary>Ще {report.weak.length - SHOWN}</summary><ul className="skill-lines">{report.weak.slice(SHOWN).map(w => <Weak key={`${w.skill}:${w.focus}`} spot={w} />)}</ul></details>}
          <p className="muted">Питань кожного виду мало, тож це підказка, куди подивитися, а не остаточний висновок.</p>
        </>)}
      {kinds.some(k => k.rows.length > 1) && (<>
        <h3 id="ex-kinds">За видом тексту</h3>
        <ul className="skill-lines" aria-labelledby="ex-kinds" data-testid="exam-kinds">
          {kinds.filter(k => k.rows.length > 1).map(k => <li key={k.skill}><strong>{SKILL_UK[k.skill]}</strong> — правильно: {k.rows.map((r, i) => <span key={r.kind}>{i > 0 && ", "}{lowerFirst(genreUk(r.kind))} {r.right}&nbsp;з&nbsp;{r.of}</span>)}</li>)}
        </ul>
      </>)}
    </section>

    <section className="exam-next" aria-labelledby="ex-next">
      <h2 id="ex-next">Що покращити</h2>
      {report.moves.length > 0 && (<>
        <p>Тренуй на інших завданнях: ці завдання іспиту там не з'являються.</p>
        <ol className="skill-lines exam-moves" aria-labelledby="ex-next">
          {report.moves.map((m, i) => (
            <li key={i}><Move move={m} />
              {onImprove && <div className="actions"><button type="button" className="btn secondary" onClick={() => onImprove(m.skill, moveKinds(m))}>Тренувати: {SKILL_UK[m.skill].toLowerCase()}</button></div>}</li>
          ))}
        </ol>
      </>)}
      {unchecked.length > 0 && <p>{report.moves.length === 0 ? "Поради з'являться, коли перевіриш свої відповіді." : "Поради доповняться, коли перевіриш свої відповіді."}</p>}
      {unheard && <p><strong>Аудіювання:</strong> не перевірено, бо запис не прозвучав. {nextTime.length ? nextTime.join(" ") : "Перевір з'єднання та звук і пройди цю частину ще раз."}</p>}
      {report.moves.length === 0 && unchecked.length === 0 && !unheard && !changed && <p>Слабких місць ця симуляція не показала. Далі — новий набір, а між симуляціями тримай усі чотири частини.</p>}
      {children}
    </section>
  </>);
}

function PartRow({ part: p, human, onCheck }: { part: PartScore; human: string[]; onCheck: () => void }) {
  const notes = [
    human.length ? `рівень, на думку людини: ${human.join(", ")}` : "",
    p.empty ? `${countUk(p.empty, TASKS)} без відповіді` : "",
    p.unheard ? `${p.unheard} не враховано: запис не прозвучав` : "",
    p.changed ? `${p.changed} не враховано: питання змінилося` : "",
    p.minutes !== null && p.usedMinutes !== null ? `час: ${p.usedMinutes} з ${p.minutes} хв` : "",
  ].filter(Boolean);
  return (
    <li data-skill={p.skill}>
      <div className="exam-points-row"><strong>{SKILL_UK[p.skill]}</strong>
        {p.of > 0 ? <span className="exam-points-n" data-testid="exam-points-n">{p.points} з {p.of}</span>
          : p.own.of > 0 && p.own.left === 0 ? <span className="exam-points-n" data-testid="exam-points-n">{p.own.yes} з {p.own.of}</span>
          : <span className="muted">{p.unheard + p.changed === p.tasks ? "—" : "чекає на тебе"}</span>}</div>
      {notes.length > 0 && <p className="muted">{notes.join(" · ")}</p>}
      {p.own.of > 0 && (
        <p>{p.own.left > 0
          ? <>{p.of > 0 ? `Ще ${countUk(p.own.left, QUESTIONS)} без ключа: ` : "Автоматичних балів тут немає. "}{p.of > 0 ? "порівняй відповідь зі зразком" : `Перевір, чи є у твоїх відповідях усе, що просили (${countUk(p.own.left, POINTS)})`}. <button type="button" className="link-btn" onClick={onCheck}>Перевірити: {SKILL_UK[p.skill].toLowerCase()}</button></>
          : p.of > 0 ? <span className="muted">Без ключа, за твоєю перевіркою: {p.own.yes} з {p.own.of}.</span>
          : <span className="muted">Пункти завдань за твоєю власною перевіркою, не оцінка екзаменатора.</span>}</p>
      )}
    </li>
  );
}

function Move({ move: m }: { move: NextMove }) {
  if (m.kind === "focus") return <><strong>{SKILL_UK[m.skill]}: <UkWithFi text={focusUk(m)} />.</strong> <UkWithFi text={HELP[m.skill][m.focus]!.tip} /></>;
  const all = m.skill === "writing" ? "На іспиті треба виконати всі три письмові завдання." : m.skill === "speaking" ? "Навіть коротка відповідь краща за тишу."
    : "За помилку балів не знімають, тож вибери найімовірніше, а не лишай порожнім.";
  return <><strong>{SKILL_UK[m.skill]}: відповідай на все.</strong> Без відповіді — {countUk(m.count, TASKS)}. {m.outOfTime ? "Час частини закінчився: спершу зроби те, що видно одразу, а важче лиши на кінець. " : ""}{all}</>;
}

/** «Є / немає» for each point of one open task, beside the learner's own answer. Never a mark of the app. */
export function OwnCheck({ id, points, question, marks, onMark }: { id: string; points: readonly { text: string; fi: boolean }[]; question?: boolean; marks: OwnMarks; onMark: (index: number, value: boolean) => void }) {
  return (
    <div className="own-check" data-testid="own-check" data-item={id}>
      {points.map((p, i) => (
        <div key={i} className="own-row" role="radiogroup" aria-labelledby={`own-${id}-${i}`}>
          <strong id={`own-${id}-${i}`}>{p.fi ? <span lang="fi">{p.text}</span> : <UkWithFi text={p.text} />}</strong>
          <span className="own-pair">{([[true, question ? "Так" : "Є"], [false, question ? "Ні" : "Немає"]] as const).map(([v, name]) => (
            <label key={name} className="radio"><input type="radio" name={`own-${id}-${i}`} checked={marks[id]?.length === points.length && marks[id]![i] === v} onChange={() => onMark(i, v)} /> <span>{name}</span></label>
          ))}</span>
        </div>
      ))}
    </div>
  );
}
/** The points of one open task: what it asked for in Finnish, or one question of the learner's own. */
export const checkPoints = (item: ExamItem): { text: string; fi: boolean }[] => ownPoints(item) === 0 ? []
  : item.requiredPoints?.length ? item.requiredPoints.map(text => ({ text, fi: true }))
  : [{ text: item.skill === "reading" || item.skill === "listening" ? "За змістом збігається зі зразком?" : "Сказано те, що просили?", fi: false }];
export const lookPoints = (skill: "writing" | "speaking") => PART_LOOKS[skill].map(l => ({ text: LOOK_UK[l], fi: false }));
export { examReport };
