import { useMemo, useState, type ReactNode } from "react";
import { addedOn, COURSE_DEFAULT_STAGE, COURSE_STAGES, focusChoice, followedGuide, goalPlaces, goalRecord, localDate, wordKey, type CourseStageId, type GoalRecord, type GuideStage, type LearnerState, type StudyWord } from "@hospodar/domain";
import type { StoredWord } from "../storage/wordStore.ts";
import { courseStage, courseStages, courseUnits } from "../content/course.ts";
import { guideTitle } from "../content/guide.ts";
import { diagnosticAvailable } from "../content/diagnostic.ts";
import { adviceFor } from "../content/startPacks.ts";
import { countWords, wordsOfStage } from "../content/wordLevels.ts";
import { readCoreWords } from "../storage/coreWords.ts";
import { writeGoals } from "../storage/goals.ts";
import { countUk } from "../ui/formatUk.ts";
import { Icon } from "../ui/icons.tsx";
import { StartReason, startStepLeft, startStepUk } from "../ui/StartReason.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { unitName } from "./CourseScreen.tsx";
import { daySteps, type HomeTarget } from "./HomeScreen.tsx";
import type { Unfinished } from "./unfinished.ts";
import { stagePage, TODAY_LEARN, TODAY_PAGE } from "./wordPages.ts";

const NEW = ["нове слово", "нові слова", "нових слів"] as const;
interface Props {
  state: LearnerState; goals: GoalRecord | null; onGoals: (r: GoalRecord) => void; words: readonly StudyWord[]; own: ReadonlyMap<string, StoredWord>; newWords: number; unfinished: Unfinished | null;
  go: (v: HomeTarget, id?: string) => void; start: Parameters<typeof daySteps>[0]["start"];
}

/**
 * «Путівник» (LEARN-02, UIO-01, UX-05; domain guide.ts): what to learn after what. Before a start — one question, where to
 * begin; then today's three things in their order and the road of five stages. Nothing is locked: every row of the road
 * opens, and leaving the guide loses nothing.
 */
export function GuideScreen(p: Props) {
  const [error, setError] = useState<string | null>(null), [moving, setMoving] = useState(false);
  const from = followedGuide(p.goals);
  /** The learner's own choice only. The place in the course is kept; a skill focus gives way (one thing leads the new tasks). */
  function follow(on: boolean, stage: CourseStageId) {
    const next = goalRecord(p.goals?.goals ?? [], p.goals?.seen ?? localDate(), on ? null : focusChoice(p.goals), p.goals?.course ?? null, p.goals?.exam, { on, from: stage });
    try { writeGoals(next); p.onGoals(next); setError(null); setMoving(false); }
    catch { setError("Не вдалося зберегти вибір на цьому пристрої. Нічого не змінено."); }
  }
  return (
    <section className="prep" aria-labelledby="guide-title">
      <h1 id="guide-title">Путівник</h1>
      {error && <p className="feedback error" role="alert">{error}</p>}
      {from && !moving ? <Road {...p} onMove={() => setMoving(true)} onStop={() => follow(false, from)} />
        : <Start {...p} kept={p.goals?.guide?.from ?? null} onStart={s => follow(true, s)} onCancel={moving ? () => setMoving(false) : undefined} />}
    </section>
  );
}

function Start({ state, goals, kept, go, onStart, onCancel }: Props & { kept: CourseStageId | null; onStart: (s: CourseStageId) => void; onCancel?: () => void }) {
  const advice = adviceFor(state), course = courseUnits.find(u => u.id === goals?.course?.at)?.stage;
  const [stage, setStage] = useState<CourseStageId>(kept ?? course ?? advice?.stage ?? COURSE_DEFAULT_STAGE);
  return (<>
    <p>Показує, що вчити за чим. Щодня три речі: повторити давнє, кілька нових слів і щось одне нове — правило, цілі речення або тема з життя.</p>
    <fieldset className="choices-set">
      <legend>З якої сходинки почати?</legend>
      {courseStages.map(s => <label key={s.id} className="radio"><input type="radio" name="guide-stage" checked={stage === s.id} onChange={() => setStage(s.id)} />{" "}
        <span><strong>{s.title}</strong> <span className="muted">— {s.about_uk}{advice?.stage === s.id && " · радимо тобі"}</span></span></label>)}
    </fieldset>
    <div className="actions"><button type="button" className="btn" data-testid="guide-start" onClick={() => onStart(stage)}>{onCancel ? "Вести звідси" : "Почати"}</button>
      {onCancel && <button type="button" className="btn secondary" onClick={onCancel}>Скасувати</button>}</div>
    {advice ? <div data-testid="guide-advice"><StartReason advice={advice} />{startStepLeft(advice) !== "none" && <p><button type="button" className="link-btn" onClick={() => go("startcheck")}>{startStepUk(advice)}</button></p>}</div>
      : diagnosticAvailable && <p data-testid="guide-advice">Не знаєш, що обрати? <button type="button" className="link-btn" onClick={() => go("diagnostic")}>Стартова діагностика</button> підкаже за кілька хвилин.</p>}
  </>);
}

function Road({ state, goals, words, own, newWords, unfinished, go, start, onMove, onStop }: Props & { onMove: () => void; onStop: () => void }) {
  const day = daySteps({ state, goals, words, newWords, unfinished, withPrep: false, go: v => go(v), start }), first = day.steps[0], guide = day.guide!;
  const added = addedOn([...own.values()].map(w => w.word), localDate()), next = day.steps.find(s => s.guide);
  const repeat = day.steps.find(s => !s.open && !s.guide && !s.page), here = COURSE_STAGES.indexOf(guide.at);
  const row = (id: string, name: string, done: boolean, note: ReactNode, act: () => void) => (
    <li><button type="button" className="choice" data-testid={`guide-${id}`} data-done={done ? "yes" : "no"} onClick={act}><span>{name}</span><small>{done && <><Icon name="ok" size={15} /> </>}{note}</small></button></li>
  );
  return (<>
    {first && (
      <section className="prep-now" aria-labelledby="guide-now" data-testid="guide-now">
        <p className="prep-now-when">{first.open ? "Незавершене" : "Далі"}</p>
        <h2 id="guide-now"><UkWithFi text={first.title} />{first.titleFi && <> <span lang="fi">{first.titleFi}</span></>}</h2>
        <p>{first.why}</p>
        <div className="actions"><button type="button" className="btn" aria-describedby="guide-now" data-testid="guide-go" onClick={() => day.act(first)}>{first.cta}</button></div>
      </section>
    )}
    <h2 id="guide-day">Сьогодні по черзі</h2>
    <ol className="choices course-steps" aria-labelledby="guide-day">
      {row("repeat", "1. Повторити давнє", day.due === 0, day.due > 0 ? `чекає: ${day.due}` : "нічого не чекає", () => repeat && day.due > 0 ? day.act(repeat) : go("words", TODAY_LEARN))}
      {row("words", "2. Нові слова", newWords === 0, newWords > 0 ? `ще ${countUk(newWords, NEW)}${added > 0 ? `, додано ${added}` : ""}` : `додано ${added}`, () => go("words", TODAY_PAGE))}
      {row("new", "3. Щось одне нове", false, next ? <><UkWithFi text={next.title} />{next.titleFi && <> <span lang="fi">{next.titleFi}</span></>}</> : guide.move ? "незавершене завдання вгорі" : "усе нове пройдено", () => next ? day.act(next) : first ? day.act(first) : go("learn"))}
    </ol>

    <h2>Уся дорога</h2>
    {guide.stages.map((s, i) => <Stage key={s.stage} s={s} at={i === here} open={i === here} {...{ words, goals, go }} />)}
    {here >= 2 && <ul className="choices"><li><button type="button" className="choice" data-testid="guide-yki" onClick={() => go("yki")}><span>Підготовка до YKI</span><small>Із цієї сходинки можна вже брати вправи частин іспиту, паралельно з дорогою.</small></button></li></ul>}
    <p className="muted">Порядок лише радить: відкрити можна будь-що. Далі дорога веде, коли на сходинці пройдено більшу частину правил, речень і тем.</p>
    <div className="actions"><button type="button" className="btn secondary" onClick={onMove}>Змінити сходинку</button>
      <button type="button" className="btn secondary" onClick={onStop}>Зупинити путівник</button></div>
  </>);
}

/** One stage of the road: how much of each strand is behind, and the row that opens its next thing. */
function Stage({ s, at, open, words, goals, go }: { s: GuideStage; at: boolean; open: boolean; words: readonly StudyWord[]; goals: GoalRecord | null; go: Props["go"] }) {
  const w = useMemo(() => countWords(wordsOfStage(s.stage, goalPlaces(goals)), readCoreWords(), new Set(words.map(x => wordKey(x.fi)))), [s.stage, words, goals]);
  const rule = s.next.rules, set = s.next.sentences, theme = s.next.themes;
  const line = (id: string, name: string, done: number, of: number, next: ReactNode, act: () => void) => of > 0 && (
    <li><button type="button" className="choice" data-testid={`road-${s.stage}-${id}`} onClick={act}><span>{name}: {done} з {of}</span><small>{done >= of ? "усе пройдено" : next}</small></button></li>
  );
  return (
    <details className="part-rest" open={open} data-testid={`road-${s.stage}`}>
      <summary><span>{courseStage(s.stage).title}{at && " · ти тут"}<small>правила {s.rules.done}/{s.rules.of} · речення {s.sentences.done}/{s.sentences.of} · теми {s.themes.done}/{s.themes.of}</small></span></summary>
      <ul className="choices">
        {line("rules", "Правила", s.rules.done, s.rules.of, rule && rule.strand !== "themes" ? <>далі: {guideTitle(rule)}</> : "повторюй упереміш", () => rule && rule.strand !== "themes" ? go("rules", rule.id) : go("rules"))}
        {line("sentences", "Цілі речення", s.sentences.done, s.sentences.of, set && set.strand !== "themes" ? <>далі: {guideTitle(set)}</> : "відкриються після своїх правил", () => set && set.strand !== "themes" ? go("sentences", set.id) : go("sentences"))}
        {line("themes", "Теми", s.themes.done, s.themes.of, theme?.strand === "themes" && <>далі: {unitName(theme.move.unit)}</>, () => theme?.strand === "themes" ? go("course", theme.move.unit.id) : go("course"))}
        <li><button type="button" className="choice" data-testid={`road-${s.stage}-words`} onClick={() => go("words", stagePage(s.stage))}><span>Слова: {w.mine + w.known} з {w.of}</span><small>знаєш або вчиш · за типами: дієслова, іменники, прикметники…</small></button></li>
      </ul>
    </details>
  );
}
