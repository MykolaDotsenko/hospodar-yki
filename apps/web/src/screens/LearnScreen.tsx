import { Suspense } from "react";
import { courseUnitProgress, delayedTransferQueue, focusMix, focusSkill, gameKind, gameToday, goalPlaces, hospodarHome, hospodarMoment, knownTaskIds, nextRule,
  placeProgress, ruleStatus, sentenceStatus, skillPracticeCounts, skillRetentionQueue, toldReturnsDue, wordsDue as dueWords, type GoalRecord, type LearnerState, type PlaceId, type Skill, type StudyWord } from "@hospodar/domain";
import { courseUnits } from "../content/course.ts";
import { diagnosticFinished } from "../content/diagnostic.ts";
import { formChecksDue } from "../content/formChecks.ts";
import { ruleNames } from "../content/grammarRules.ts";
import { GAME_KIND_UK, gameNames } from "../content/gameNames.ts";
import { sentenceSetNames } from "../content/sentenceSets.ts";
import { placeIndex, places } from "../content/places.ts";
import { grammarChecks } from "../content/grammarCheck.ts";
import { kindsDue, skillKinds, type Strand } from "../content/skillKinds.ts";
import { skillRetentionBank } from "../content/skillRetention.ts";
import { transferBank } from "../content/transfer.ts";
import { countUk } from "../ui/formatUk.ts";
import { Uk } from "./DiscoveryScreen.tsx";
import { BASE_PAGE, OWN_CROSSWORD } from "./wordPages.ts";
import { Hospodar } from "../ui/Hospodar.tsx";
import { Icon, type IconName } from "../ui/icons.tsx";
import { SKILL_FI, SKILL_UK } from "../ui/MissionChrome.tsx";
import { PlaceGlyph } from "../ui/PlaceGlyph.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { unitName } from "./CourseScreen.tsx";
import { daySteps, SKILL_VIEW, type HomeTarget } from "./HomeScreen.tsx";
import type { Unfinished } from "./unfinished.ts";
import { lazyPart } from "../ui/lazyPart.ts";
import { PROGRESS_NOTE } from "../ui/levelWords.ts";

/** The level counts every labelled text of the app: the row says so once its script is here. */
const ProgressRow = lazyPart(() => import("./ProgressBoard.tsx").then(m => m.ProgressRow), ({ onOpen }: { onOpen: () => void }) => <PlainRow onOpen={onOpen} />);
const PlainRow = ({ onOpen }: { onOpen: () => void }) => (
  <button type="button" className="more-tile" data-testid="nav-progress" onClick={onOpen}><Icon name="steps" size={22} /><span><strong>Мій прогрес</strong><small>{PROGRESS_NOTE}</small></span></button>
);

const GAME_KIND_NOTE: Readonly<Record<string, string>> = {
  gc: "Кур'єр іде туди, куди ведуть слова", gr: "Речі стають туди, куди скажеш", gf: "Питай фінською або слухай опис", gk: "Почуй замовлення й перекажи кухні",
  gp: "Прочитай підказки й з'ясуй, хто, де й коли", "gx-r": "Три підказки на слух", "gx-t": "Поясни слово, не називаючи його",
};
const SKILL_WHAT: Record<Strand, string> = {
  reading: "Тексти, від коротких до довгих", listening: "Записи, живі голоси, відео", writing: "Листи, повідомлення, твоя думка",
  speaking: "Діалоги, дзвінки, розповідь, вимова", grammar: "Правила, форми, речення з пропуском",
};
const STRANDS: readonly (Skill | "grammar")[] = [...Object.keys(SKILL_VIEW) as Skill[], "grammar"];

/**
 * «01 · Вивчення фінської» (owner requests 23.12, 25.12 and 30.12.2026; MODE-01/02, UX-05, UIO-01): what to do now with one
 * button, the same next step as on Home; then the basis (rules, whole sentences, words, the course); then a skill to
 * choose, each with a page of its own that names every kind of exercise; then life by places and the lessons that take
 * all skills at once. Preparation by exam part and the simulation have their own doors on Home and in the header.
 */
export function LearnScreen({ state, go, start, has, openPlace, guide = false, goals = null, words = [], unfinished = null }: {
  state: LearnerState; go: (v: HomeTarget, id?: string) => void; openPlace: (id: PlaceId) => void; guide?: boolean; goals?: GoalRecord | null; words?: readonly StudyWord[];
  /** Opens a task with the unit of the course it belongs to. */ start: Parameters<typeof daySteps>[0]["start"];
  /** Which screens hold something in this build. */ has: (v: HomeTarget) => boolean;
  /** The lesson left in the middle lately. */ unfinished?: Unfinished | null;
}) {
  const day = daySteps({ state, goals, words, unfinished, withPrep: false, go, start }), first = day.steps[0];
  const goalPlaceIds = goalPlaces(goals), focus = focusSkill(goals), mix = focusMix(goals), practice = skillPracticeCounts(state), wordsToday = dueWords(words).length;
  const skillQueue = skillRetentionQueue(state, skillRetentionBank), delayedDue = [...delayedTransferQueue(state, transferBank), ...grammarChecks(state), ...skillQueue].filter(q => q.due).length;
  const unit = day.step?.unit ?? day.back?.unit ?? day.kept, unitDone = unit ? courseUnitProgress(unit, state) : null;
  const formChecks = formChecksDue(state);
  const rulesToday = formChecks.filter(f => f.view === "rules").length, rulesDone = ruleNames.filter(r => ruleStatus(r, state).state !== "new").length;
  const rule = rulesDone < ruleNames.length || rulesToday > 0 ? nextRule(ruleNames, state) : null;
  const sentencesToday = formChecks.filter(f => f.view === "sentences").length, sentencesDone = sentenceSetNames.filter(s => sentenceStatus(s, state).state === "done").length;
  const toldBack = toldReturnsDue(gameNames.filter(g => g.id.startsWith("gx-t-")), state), toldToday = toldBack.length;
  const play = gameNames.length > 0 ? gameToday({ words, games: gameNames, done: knownTaskIds(state), backs: toldBack.map(r => `${r.word.id}-back`) }) : null;
  const playRow = !play ? null : play.kind === "crossword" ? { label: "кросворд із твоїх слів", note: `${countUk(play.words, ["слово чекає", "слова чекають", "слів чекають"])} повторення: згадай і впиши`, to: "words" as HomeTarget, at: OWN_CROSSWORD }
    : play.kind === "back" ? { label: "відгадай власне пояснення", note: "Твій текст без слова: чи зрозуміло, про що він?", to: "games" as HomeTarget, at: play.id }
    : play.kind === "game" ? { label: `${GAME_KIND_UK[gameKind(play.id)]}`, note: GAME_KIND_NOTE[gameKind(play.id)]!, to: "games" as HomeTarget, at: play.id } : { label: "нові завдання", note: "Усі готові ігри зіграно: склади нову дорогу, кімнату чи замовлення", to: "games" as HomeTarget };
  const estate = placeProgress(state, placeIndex);
  const doors = estate.filter(p => p.doorOpen).length, keys = estate.reduce((n, p) => n + p.keys, 0);
  const skillLine = (s: Strand) => {
    const groups = skillKinds(s, state, has), due = kindsDue(groups), kinds = groups.reduce((n, g) => n + g.kinds.length, 0);
    return [s !== "grammar" && (s === focus || mix?.includes(s)) && "твій фокус", countUk(kinds, ["вид вправ", "види вправ", "видів вправ"]), s !== "grammar" && practice[s] > 0 && `збережено відповідей: ${practice[s]}`, due > 0 && `на сьогодні: ${due}`].filter(Boolean).join(" · ");
  };
  const row = (m: { id: string; icon: IconName; label: string; note: string; to: HomeTarget; at?: string }) => (
    <li key={m.id}><button type="button" className="more-tile" data-testid={`nav-${m.id}`} onClick={() => go(m.to, m.at)}>
      <Icon name={m.icon} size={22} /><span><strong>{m.label}</strong><small>{m.note}</small></span>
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

      <Suspense fallback={<PlainRow onOpen={() => go("progress")} />}><ProgressRow state={state} onOpen={() => go("progress")} /></Suspense>

      <nav aria-labelledby="route-title">
        <h2 id="route-title">Основа</h2>
        <ul className="more-grid">
          {ruleNames.length > 0 && (
            <li><button type="button" className="more-tile" data-testid="nav-rules" onClick={() => go("rules")}>
              <Icon name="grammar" size={22} /><span><strong>Граматика крок за кроком{rulesToday > 0 ? ` · на сьогодні: ${rulesToday}` : ""}</strong>
                <small>{rule ? <>{rulesDone > 0 ? `${rulesDone} з ${ruleNames.length} правил. Далі` : "Перше правило"}: <Uk text={rule.title_uk} /></>
                  : `Пройдено всі правила: ${ruleNames.length}. Повторюй їх упереміш`}</small></span>
            </button></li>
          )}
          {sentenceSetNames.length > 0 && row({ id: "sentences", icon: "writing", label: `Цілі речення${sentencesToday > 0 ? ` · на сьогодні: ${sentencesToday}` : ""}`, to: "sentences",
            note: sentencesDone > 0 ? `${sentencesDone} з ${sentenceSetNames.length} наборів. Правила в дії, з пам'яті` : "Правила в дії: усе речення з пам'яті" })}
          {row({ id: "words", icon: "words", label: `Слова${wordsToday > 0 ? ` · на сьогодні: ${wordsToday}` : ""}`, to: "words",
            note: words.length ? `Мій словник: ${countUk(words.length, ["слово", "слова", "слів"])}. Повторити давні, взяти нові` : "Кілька нових щодня, картки, написання" })}
          {courseUnits.length > 0 && row({ id: "course", icon: "steps", label: "Курс за темами", to: "course",
            note: unit && unitDone ? `${day.led ? "Ти тут" : "Курс зупинено"}: ${unitName(unit)} · кроків зроблено: ${unitDone.complete} з ${unitDone.steps.length}` : "Дев'ять тем іспиту від A1.3 до B2.1, усі навички" })}
          {delayedDue > 0 && row({ id: "retention", icon: "start", label: `Відкладені перевірки · на сьогодні: ${delayedDue}`, note: "Нове завдання без підказки через 7, 14 або 30 днів", to: "retention" })}
        </ul>
      </nav>

      <nav aria-labelledby="skills-title">
        <h2 id="skills-title">За навичкою</h2>
        <ul className="skill-grid">
          {STRANDS.map(s => (
            <li key={s}>
              <button type="button" className="skill-tile" data-accent={s} data-testid={`nav-${s}`} onClick={() => go(s === "grammar" ? "grammar" : SKILL_VIEW[s])}>
                <span className="skill-tile-head"><Icon name={s} size={24} /><strong>{s === "grammar" ? "Граматика" : SKILL_UK[s]}</strong><span lang="fi" className="skill-tile-fi">{s === "grammar" ? "Kielioppi" : SKILL_FI[s]}</span></span>
                <span className="skill-tile-what">{SKILL_WHAT[s]} <small>{skillLine(s)}</small></span>
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {/* «Моє господарство»: the name made visible — life in Finland as nine places. Game elements only where research
          allows them: free choice, never locked, a key only for a correct first independent answer, nothing decays (R08-MOT). */}
      <nav className="estate" aria-labelledby="estate-title">
        <h2 id="estate-title">Моє господарство у Фінляндії</h2>
        {guide && <Hospodar says={hospodarHome(hospodarMoment(state, new Date()), new Date())} />}
        <p className="estate-about">Дев'ять тем життя. Двері відчиняє перша спроба, ключ — правильна перша відповідь.</p>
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
        <p className="muted estate-count">Відчинено дверей: <strong>{doors}</strong> з {places.length} · ключів: <strong>{keys}</strong></p>
      </nav>

      <nav aria-labelledby="more-title">
        <h2 id="more-title">Ігри, уроки, перевірка</h2>
        <ul className="more-grid">
          {playRow && row({ id: "game-today", icon: "start", ...playRow, label: `Гра на сьогодні: ${playRow.label}` })}
          {gameNames.length > 0 && row({ id: "games", icon: "start", label: `Усі ігри${toldToday > 0 ? ` · на сьогодні: ${toldToday}` : ""}`, note: "Знайди людину, кав'ярня, кур'єр, кросворд", to: "games" })}
          {row({ id: "masterclass", icon: "steps", label: "Майстер-класи", note: "Урок на 25 хвилин: текст, виправлення, своя відповідь", to: "masterclass" })}
          {sentenceSetNames.length > 0 && row({ id: "base", icon: "start", label: "Чи тримається основа", note: "Нові речення й слова без підказки, перед підготовкою до YKI", to: "sentences", at: BASE_PAGE })}
          {row({ id: "diagnostic", icon: "start", label: diagnosticFinished(state) ? "Стартова діагностика (ще раз)" : "Стартова діагностика", note: "Короткі завдання без оцінки рівня", to: "diagnostic" })}
        </ul>
      </nav>
    </section>
  );
}
