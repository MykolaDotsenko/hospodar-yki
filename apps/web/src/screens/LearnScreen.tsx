import { useEffect, useMemo, useState, type ReactNode } from "react";
import { courseUnitProgress, delayedTransferQueue, focusMix, focusSkill, goalPlaces, hospodarHome, hospodarMoment, nextRule,
  placeProgress, ruleStatus, sentenceStatus, skillPracticeCounts, skillRetentionQueue, toldReturnsDue, wordsDue as dueWords, type GoalRecord, type LearnerState, type PlaceId, type Skill, type StudyWord } from "@hospodar/domain";
import { courseUnits } from "../content/course.ts";
import { formChecksDue } from "../content/formChecks.ts";
import { ruleNames } from "../content/grammarRules.ts";
import { gameNames, playToday } from "../content/gameNames.ts";
import { sentenceSetNames } from "../content/sentenceSets.ts";
import { placeIndex, places } from "../content/places.ts";
import { grammarChecks } from "../content/grammarCheck.ts";
import { kindsDue, skillKinds } from "../content/skillKinds.ts";
import { skillRetentionBank } from "../content/skillRetention.ts";
import { transferBank } from "../content/transfer.ts";
import { countUk } from "../ui/formatUk.ts";
import { Uk } from "./DiscoveryScreen.tsx";
import { Hospodar } from "../ui/Hospodar.tsx";
import { Icon, type IconName } from "../ui/icons.tsx";
import { SKILL_FI, SKILL_UK } from "../ui/MissionChrome.tsx";
import { PlaceGlyph } from "../ui/PlaceGlyph.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { unitName } from "./CourseScreen.tsx";
import { daySteps, guideLine, SKILL_VIEW, type HomeTarget } from "./HomeScreen.tsx";
import type { Unfinished } from "./unfinished.ts";
import { PROGRESS_NOTE } from "../ui/levelWords.ts";

/**
 * The level counts every labelled text of the app, so the line comes with its own script. Only the words change then: a
 * new button in place of the old one took a press that had already begun, and the focus (WebKit in CI, 31.12.2026).
 */
let lineOf: typeof import("./ProgressBoard.tsx").progressLine | null = null;
function ProgressRow({ state, onOpen }: { state: LearnerState; onOpen: () => void }) {
  const [here, setHere] = useState(lineOf !== null);
  useEffect(() => {
    if (here) return;
    let shown = true;
    import("./ProgressBoard.tsx").then(m => { lineOf = m.progressLine; if (shown) setHere(true); }, () => { /* no connection: the plain words stay */ });
    return () => { shown = false; };
  }, [here]);
  const line = useMemo(() => here && lineOf ? lineOf(state) : { due: false, note: PROGRESS_NOTE }, [here, state]);
  return (
    <button type="button" className="more-tile" data-testid="nav-progress" onClick={onOpen}>
      <Icon name="steps" size={22} /><span><strong>Мій прогрес{line.due ? " · час перевірити себе" : ""}</strong><small>{line.note}</small></span>
    </button>
  );
}

const SKILLS = Object.keys(SKILL_VIEW) as Skill[];
/** What came back today: the same words as ever, only easier to find in a row. */
const Due = ({ n }: { n: number }) => n > 0 ? <span className="due"> · на сьогодні: {n}</span> : null;

/**
 * «01 · Вивчення фінської» (owner requests 23.12, 25.12 and 30.12.2026; MODE-01/02, UX-05, UIO-01): what to do now with one
 * button, the same next step as on Home; then the basis (grammar, whole sentences, words, the course); then a skill to
 * choose, each with a page of its own that names every kind of exercise; then life by places, the games and the lessons
 * that take all skills at once. Nothing stands here twice; the checks live in «Мій прогрес». Preparation by exam part and the simulation have their own doors on Home and in the header.
 */
export function LearnScreen({ state, go, start, has, openPlace, guide = false, goals = null, words = [], newWords = 0, unfinished = null }: {
  state: LearnerState; go: (v: HomeTarget, id?: string) => void; openPlace: (id: PlaceId) => void; guide?: boolean; goals?: GoalRecord | null; words?: readonly StudyWord[]; /** New words still open today. */ newWords?: number;
  /** Opens a task with the unit of the course it belongs to. */ start: Parameters<typeof daySteps>[0]["start"];
  /** Which screens hold something in this build. */ has: (v: HomeTarget) => boolean;
  /** The lesson left in the middle lately. */ unfinished?: Unfinished | null;
}) {
  const day = daySteps({ state, goals, words, newWords, unfinished, withPrep: false, go, start }), first = day.steps[0];
  const goalPlaceIds = goalPlaces(goals), focus = focusSkill(goals), mix = focusMix(goals), practice = skillPracticeCounts(state), wordsToday = dueWords(words).length;
  const skillQueue = skillRetentionQueue(state, skillRetentionBank), delayedDue = [...delayedTransferQueue(state, transferBank), ...grammarChecks(state), ...skillQueue].filter(q => q.due).length;
  const unit = day.step?.unit ?? day.back?.unit ?? day.kept, unitDone = unit ? courseUnitProgress(unit, state) : null;
  const formChecks = formChecksDue(state);
  const grammarToday = kindsDue(skillKinds("grammar", state, has)), rulesDone = ruleNames.filter(r => ruleStatus(r, state).state !== "new").length;
  const rule = rulesDone < ruleNames.length || formChecks.some(f => f.view === "rules") ? nextRule(ruleNames, state) : null;
  const sentencesToday = formChecks.filter(f => f.view === "sentences").length, sentencesDone = sentenceSetNames.filter(s => sentenceStatus(s, state).state === "done").length;
  const toldToday = toldReturnsDue(gameNames.filter(g => g.id.startsWith("gx-t-")), state).length, play = playToday(words, state);
  const estate = placeProgress(state, placeIndex);
  const doors = estate.filter(p => p.doorOpen).length, keys = estate.reduce((n, p) => n + p.keys, 0);
  const skillLine = (s: Skill) => {
    const groups = skillKinds(s, state, has), kinds = groups.reduce((n, g) => n + g.kinds.length, 0);
    return { due: kindsDue(groups), text: [(s === focus || mix?.includes(s)) && "твій фокус", countUk(kinds, ["вид вправ", "види вправ", "видів вправ"]), practice[s] > 0 && `збережено відповідей: ${practice[s]}`].filter(Boolean).join(" · ") };
  };
  const row = (m: { id: string; icon: IconName; label: string; due?: number; note: ReactNode; to: HomeTarget }) => (
    <li key={m.id}><button type="button" className="more-tile" data-testid={`nav-${m.id}`} onClick={() => go(m.to)}>
      <Icon name={m.icon} size={22} /><span><strong>{m.label}<Due n={m.due ?? 0} /></strong><small>{m.note}</small></span>
    </button></li>
  );
  return (
    <section className="prep" aria-labelledby="learn-title">
      <h1 id="learn-title">Вивчення фінської</h1>
      {first && (
        <section className="prep-now" aria-labelledby="learn-now" data-testid="learn-now">
          <p className="prep-now-when">{first.open ? "Незавершене" : "Далі"}</p>
          <h2 id="learn-now"><UkWithFi text={first.title} />{first.titleFi && <> <span lang="fi">{first.titleFi}</span></>}</h2>
          <p>{first.why}</p>
          <div className="actions"><button type="button" className="btn" aria-describedby="learn-now" data-testid="learn-go" onClick={() => day.act(first)}>{first.cta}</button></div>
        </section>
      )}

      {courseUnits.length > 0 && <ul className="more-grid">{row({ id: "guide", icon: "guide", label: "Путівник", to: "guide", note: day.guide ? guideLine(day.guide) : "Що вчити за чим, крок за кроком" })}</ul>}
      <ProgressRow state={state} onOpen={() => go("progress")} />

      <nav aria-labelledby="route-title">
        <h2 id="route-title">Основа</h2>
        <ul className="more-grid">
          {row({ id: "grammar", icon: "grammar", label: "Граматика", due: grammarToday, to: "grammar",
            note: rule ? <>{rulesDone > 0 ? `${rulesDone} з ${ruleNames.length} правил. Далі` : "Перше правило"}: <Uk text={rule.title_uk} /></>
              : ruleNames.length > 0 ? `Пройдено всі правила: ${ruleNames.length}. Повторюй їх упереміш` : "Форми, відмінки, речення з пропуском" })}
          {sentenceSetNames.length > 0 && row({ id: "sentences", icon: "writing", label: "Цілі речення", due: sentencesToday, to: "sentences",
            note: sentencesDone > 0 ? `${sentencesDone} з ${sentenceSetNames.length} наборів. Правила в дії, з пам'яті` : "Правила в дії: усе речення з пам'яті" })}
          {row({ id: "words", icon: "words", label: "Слова", due: wordsToday, to: "words",
            note: words.length ? `Мій словник: ${countUk(words.length, ["слово", "слова", "слів"])}. За типами й рівнями, нові щодня` : "За типами й рівнями, кілька нових щодня" })}
          {delayedDue > 0 && row({ id: "retention", icon: "start", label: "Відкладені перевірки", due: delayedDue, note: "Нове завдання без підказки через 7, 14 або 30 днів", to: "retention" })}
        </ul>
      </nav>

      <nav aria-labelledby="skills-title">
        <h2 id="skills-title">За навичкою</h2>
        <ul className="skill-grid">
          {SKILLS.map(s => { const line = skillLine(s); return (
            <li key={s}>
              <button type="button" className="skill-tile" data-accent={s} data-testid={`nav-${s}`} onClick={() => go(SKILL_VIEW[s])}>
                <span className="skill-tile-head"><Icon name={s} size={24} /><strong>{SKILL_UK[s]}</strong></span>
                <span lang="fi" className="skill-tile-fi">{SKILL_FI[s]}</span>
                <small>{line.text}<Due n={line.due} /></small>
              </button>
            </li>); })}
        </ul>
      </nav>

      {/* «Моє господарство»: the name made visible — life in Finland as nine places. Game elements only where research
          allows them: free choice, never locked, a key only for a correct first independent answer, nothing decays (R08-MOT). */}
      <nav className="estate" aria-labelledby="estate-title">
        <h2 id="estate-title">Моє господарство у Фінляндії</h2>
        {guide && <Hospodar says={hospodarHome(hospodarMoment(state, new Date()), new Date())} />}
        <p className="estate-about estate-count">Відчинено дверей: <strong>{doors}</strong> з {places.length} · ключів: <strong>{keys}</strong>. Двері відчиняє перша спроба, ключ — правильна перша відповідь.</p>
        {!!state.archivedDiagnosticIds?.length && <p className="muted">Давні спроби залишають двері відчиненими. Ключі й спроби зберігаються за відомими першими результатами. Якщо результат давньої спроби невідомий, він не додається до лічильника.</p>}
        <ul className="estate-grid">
          {places.map(pl => {
            const p = estate.find(x => x.place === pl.id);
            return (
              <li key={pl.id}><button type="button" className="place-tile" data-testid={`place-${pl.id}`} data-door={p?.doorOpen ? "open" : "closed"} onClick={() => openPlace(pl.id)}>
                <PlaceGlyph open={Boolean(p?.doorOpen)} />
                <span className="place-tile-text"><strong>{pl.title_uk}</strong><span lang="fi" className="place-tile-fi">{pl.title_fi}</span>
                  {p?.doorOpen ? <small><Icon name="key" size={15} /> ключів: {p.keys} · спроб фінською: {p.practice}{goalPlaceIds.includes(pl.id) && " · твоя мета"}</small>
                    : <>{goalPlaceIds.includes(pl.id) && <small>твоя мета</small>}<span className="visually-hidden">двері ще зачинені</span></>}</span>
              </button></li>
            );
          })}
        </ul>
        {courseUnits.length > 0 && <ul className="more-grid">{row({ id: "course", icon: "steps", label: "Курс за темами", to: "course",
            note: unit && unitDone ? `${day.led ? "Ти тут" : "Курс зупинено"}: ${unitName(unit)} · кроків зроблено: ${unitDone.complete} з ${unitDone.steps.length}` : "Дев'ять тем іспиту від A1.3 до B2.1" })}</ul>}
      </nav>

      <nav aria-labelledby="more-title">
        <h2 id="more-title">Ігри й уроки</h2>
        <ul className="more-grid">
          {gameNames.length > 0 && row({ id: "games", icon: "start", label: "Ігри", due: toldToday, note: play ? `Сьогодні: ${play.label}` : "Знайди людину, кав'ярня, кур'єр, кросворд", to: "games" })}
          {row({ id: "masterclass", icon: "steps", label: "Майстер-класи", note: "Урок на 25 хвилин із власною відповіддю", to: "masterclass" })}
        </ul>
      </nav>
    </section>
  );
}
