import { useState } from "react";
import { courseMoves, courseUnitProgress, delayedTransferQueue, dueCards, externalRecallsDue, focusMix, focusSkill, followedCourse, gameKind, gameToday, goalPlaces, hospodarHome, hospodarMoment, LIBRARY_LEVELS, knownTaskIds, localDate, missionsFinished, nextRule, pictureRecallsDue, pictureRepeatsDue,
  placeProgress, practiceDue, ruleStatus, sameKindDue, sentenceStatus, skillPracticeCounts, skillRetentionQueue, toldReturnsDue, wordsDue as dueWords, workshopStatus, type GoalRecord, type LearnerState, type PlaceId, type Skill, type StudyWord } from "@hospodar/domain";
import { courseUnit, courseUnits } from "../content/course.ts";
import { courseKit } from "../content/courseMore.ts";
import { exercises } from "../content/cloze.ts";
import { discoverySets } from "../content/corpusDiscovery.ts";
import { diagnosticFinished } from "../content/diagnostic.ts";
import { externalMissions } from "../content/externalMissions.ts";
import { formChecksDue } from "../content/formChecks.ts";
import { ruleNames } from "../content/grammarRules.ts";
import { GAME_KIND_UK, gameNames } from "../content/gameNames.ts";
import { sentenceSetNames } from "../content/sentenceSets.ts";
import { linkSets } from "../content/linkIdeas.ts";
import { longTexts } from "../content/longTexts.ts";
import { pictureBank, pictureMissions } from "../content/pictureMissions.ts";
import { placeIndex, places } from "../content/places.ts";
import { learnerR08Tasks } from "../content/r08.ts";
import { libraryTexts } from "../content/reading.ts";
import { grammarChecks } from "../content/grammarCheck.ts";
import { realThemes } from "../content/realFinnish.ts";
import { skillRetentionBank } from "../content/skillRetention.ts";
import { soundSets } from "../content/soundLength.ts";
import { wordSets } from "../content/stemForms.ts";
import { inputSets } from "../content/structuredInput.ts";
import { transferBank } from "../content/transfer.ts";
import { videoScenes } from "../content/videoScenes.ts";
import { voiceSets } from "../content/voiceSentences.ts";
import { partsSets } from "../content/wordParts.ts";
import { spacedCards } from "../content/words.ts";
import { FAMILIES, workshopItems } from "../content/workshop.ts";
import { countUk, daysUk } from "../ui/formatUk.ts";
import { Uk } from "./DiscoveryScreen.tsx";
import { BASE_PAGE, OWN_CROSSWORD, TODAY_PAGE } from "./wordPages.ts";
import { Hospodar } from "../ui/Hospodar.tsx";
import { Icon, type IconName } from "../ui/icons.tsx";
import { SKILL_FI, SKILL_UK } from "../ui/MissionChrome.tsx";
import { PlaceGlyph } from "../ui/PlaceGlyph.tsx";
import { unitName } from "./CourseScreen.tsx";
import { SKILL_VIEW, type HomeTarget } from "./HomeScreen.tsx";

const GAME_KIND_NOTE: Readonly<Record<string, string>> = {
  gc: "Кур'єр іде туди, куди ведуть слова", gr: "Речі стають туди, куди скажеш", gf: "Питай фінською або слухай опис", gk: "Почуй замовлення й перекажи кухні",
  gp: "Прочитай підказки й з'ясуй, хто, де й коли", "gx-r": "Три підказки на слух", "gx-t": "Поясни слово, не називаючи його",
};
const SKILL_WHAT: Record<Skill, string> = {
  reading: "Тексти з питаннями",
  listening: "Записи з питаннями",
  writing: "Листи, повідомлення, твоя думка",
  speaking: "Діалоги, дзвінки, ситуації, розповідь",
};
/** `name`: how the folded line calls the exercise; `due`: what of it came back today. */
type Tile = { id: string; icon: IconName; label: string; note: string; to: HomeTarget; name: string; due: number };
type Strand = Skill | "grammar";
/** Strands the learner unfolded on this visit: Back from an exercise shows the page as it was left. */
let unfolded: ReadonlySet<Strand> = new Set();

/**
 * «01 · Вивчення фінської» (owner requests 23.12 and 25.12.2026; MODE-01/02, UX-05): everything that teaches the language,
 * each exercise in exactly one place. First what is for every day (one rule, words, a step of the course); then what to train — the four
 * skills and grammar, each with its main exercises one tap away and the rest folded under it, named and with what came
 * back today; then life by places; then lessons that take all skills at once. Preparation by exam part and the simulation
 * have their own doors on Home and in the header.
 */
export function LearnScreen({ state, go, openPlace, onHome, guide = false, goals = null, words = [] }: {
  state: LearnerState; go: (v: HomeTarget, id?: string) => void; openPlace: (id: PlaceId) => void; onHome: () => void; guide?: boolean; goals?: GoalRecord | null; words?: readonly StudyWord[];
}) {
  const goalPlaceIds = goalPlaces(goals), focus = focusSkill(goals), mix = focusMix(goals), practice = skillPracticeCounts(state);
  const grammarDue = dueCards(state).filter(c => exercises.some(e => e.id === c.id)).length;
  const practiceDueNow = practiceDue(state, spacedCards), wordsToday = dueWords(words).length;
  const skillQueue = skillRetentionQueue(state, skillRetentionBank), delayedDue = [...delayedTransferQueue(state, transferBank), ...grammarChecks(state), ...skillQueue].filter(q => q.due).length;
  const externalDue = externalRecallsDue(externalMissions, state), pictureDue = pictureRecallsDue(pictureMissions.map(m => m.lesson), state);
  const photosBack = pictureRepeatsDue(pictureBank(state), state);
  const led = followedCourse(goals), kept = courseUnit(goals?.course?.at);
  const moves = led ? courseMoves(courseUnits, state, { at: led.at, goals: goalPlaceIds }, undefined, courseKit) : [];
  const unit = (moves.find(m => m.kind === "step") ?? moves.find(m => m.kind === "return"))?.unit ?? kept;
  const formChecks = formChecksDue(state);
  const rulesToday = formChecks.filter(f => f.view === "rules").length, rulesDone = ruleNames.filter(r => ruleStatus(r, state).state !== "new").length;
  const rule = rulesDone < ruleNames.length || rulesToday > 0 ? nextRule(ruleNames, state) : null;
  const sentencesToday = formChecks.filter(f => f.view === "sentences").length, sentencesDone = sentenceSetNames.filter(s => sentenceStatus(s, state).state === "done").length;
  const toldBack = toldReturnsDue(gameNames.filter(g => g.id.startsWith("gx-t-")), state), toldToday = toldBack.length;
  const play = gameNames.length > 0 ? gameToday({ words, games: gameNames, done: knownTaskIds(state), backs: toldBack.map(r => `${r.word.id}-back`) }) : null;
  const playRow = !play ? null : play.kind === "crossword" ? { label: "кросворд із твоїх слів", note: `${countUk(play.words, ["слово чекає", "слова чекають", "слів чекають"])} повторення: згадай і впиши`, to: "words" as HomeTarget, at: OWN_CROSSWORD }
    : play.kind === "back" ? { label: "відгадай власне пояснення", note: "Твій текст без слова: чи зрозуміло, про що він?", to: "games" as HomeTarget, at: play.id }
    : play.kind === "game" ? { label: `${GAME_KIND_UK[gameKind(play.id)]}`, note: GAME_KIND_NOTE[gameKind(play.id)]!, to: "games" as HomeTarget, at: play.id } : { label: "нові завдання", note: "Усі готові ігри зіграно: склади нову дорогу, кімнату чи замовлення", to: "games" as HomeTarget };
  const checksIn = (view: string) => formChecks.filter(f => f.view === view).length;
  const inputDue = checksIn("meaning"), discoveryDue = checksIn("discovery"), soundDue = checksIn("sounds"), voiceDue = checksIn("voices"), sceneDue = checksIn("scenes");
  const tileState = (skill: Skill) => {
    const q = skillQueue.find(x => x.skill === skill);
    const saved = practice[skill] ? `Збережено відповідей: ${practice[skill]}` : "Ще не тренувалося";
    const later = q?.due ? " · відкладена перевірка сьогодні" : q?.anchorDate && q.nextDay ? ` · перевірка через ${daysUk(q.nextDay - q.ageDays)}` : "";
    return (skill === focus || mix?.includes(skill) ? "Твій фокус · " : "") + saved + later;
  };
  const estate = placeProgress(state, placeIndex);
  const doors = estate.filter(p => p.doorOpen).length, keys = estate.reduce((n, p) => n + p.keys, 0);
  const workshop = workshopStatus(state, FAMILIES, workshopItems, localDate());
  const weakSpots = workshop.filter(w => w.isBottleneck).length, retestToday = workshop.some(w => w.retestDue);
  const r08Due = dueCards(state).filter(c => learnerR08Tasks.some(t => t.id === c.id)).length;
  const libraryReturn = sameKindDue(libraryTexts, state).length > 0;
  const finished = missionsFinished(state, exercises.map(e => e.id));
  const more: Record<Strand, Tile[]> = {
    reading: [
      ...(realThemes.length > 0 ? [{ id: "real", icon: "reading" as IconName, name: "справжня фінська", due: checksIn("real"), label: `Справжня фінська${checksIn("real") > 0 ? ` · перевірка сьогодні: ${checksIn("real")}` : ""}`,
        note: `${countUk(realThemes.length, ["тема", "теми", "тем"])}: блоги, новини й живі записи людей по черзі, до кожного два питання`, to: "real" as HomeTarget }] : []),
      ...(libraryTexts.length > 0 ? [{ id: "library", icon: "reading" as IconName, name: "бібліотека", due: libraryReturn ? 1 : 0, label: `Бібліотека для читання${libraryReturn ? " · новий текст того ж типу, що тиждень тому" : ""}`,
        note: `${countUk(libraryTexts.length, ["текст", "тексти", "текстів"])} ${LIBRARY_LEVELS[0]}–${LIBRARY_LEVELS[LIBRARY_LEVELS.length - 1]}: обери один із трьох і читай заради змісту`, to: "library" as HomeTarget }] : []),
      ...(longTexts.length > 0 ? [{ id: "longread", icon: "reading" as IconName, name: "довгі тексти", due: 0, label: "Довгі тексти",
        note: `${countUk(longTexts.length, ["текст", "тексти", "текстів"])}, як у житті: оголошення, лист, новина, думка — шість питань і розбір кожної помилки`, to: "longread" as HomeTarget }] : []),
    ],
    listening: [
      ...(soundSets.length > 0 ? [{ id: "sounds", icon: "listening" as IconName, name: "довгі й короткі звуки", due: soundDue, label: `Довгі й короткі звуки${soundDue > 0 ? ` · перевірка сьогодні: ${soundDue}` : ""}`,
        note: "Живі голоси: auton чи autoon? Одна довга літера змінює слово", to: "sounds" as HomeTarget }] : []),
      ...(voiceSets.length > 0 ? [{ id: "voices", icon: "listening" as IconName, name: "речення двома голосами", due: voiceDue, label: `Речення двома голосами${voiceDue > 0 ? ` · перевірка сьогодні: ${voiceDue}` : ""}`,
        note: "Те саме речення читають двоє людей: спершу зміст, потім пропущені слова", to: "voices" as HomeTarget }] : []),
      ...(videoScenes.length > 0 ? [{ id: "scenes", icon: "media" as IconName, name: "живі сцени", due: sceneDue, label: `Живі сцени${sceneDue > 0 ? ` · з пам'яті сьогодні: ${sceneDue}` : ""}`,
        note: `${countUk(videoScenes.length, ["сцена", "сцени", "сцен"])} у ресторані на YouTube: зрозумій розмову, а тоді скажи те саме сам(а)`, to: "scenes" as HomeTarget }] : []),
      { id: "media", icon: "media", name: "медіатека", due: 0, label: "Медіатека", note: "Живі голоси й відео з джерелами", to: "media" },
      { id: "external", icon: "listening", name: "зовнішні джерела", due: externalDue.length, label: `Місії із зовнішніми джерелами${externalDue.length > 0 ? ` · з пам'яті сьогодні: ${externalDue.length}` : ""}`, note: "Записи OPH і Kielibuusti на сайтах видавців", to: "external" },
    ],
    writing: [],
    speaking: [
      { id: "practice", icon: "practice", name: "практика з пам'яті", due: practiceDueNow.length, label: `Практика з пам'яті${practiceDueNow.length > 0 ? ` · повторити ${practiceDueNow.length}` : ""}`, note: "П'ять ситуацій поспіль, фрази, власна думка", to: "practice" },
      { id: "pictures", icon: "photo", name: "фото-місії", due: pictureDue.length + photosBack.length, label: `Фото-місії${pictureDue.length > 0 ? ` · з пам'яті сьогодні: ${pictureDue.length}` : ""}${photosBack.length > 0 ? ` · нове фото сьогодні: ${photosBack.length}` : ""}`, note: "Справжні місця у Фінляндії, деякі — з живим голосом", to: "pictures" },
    ],
    grammar: [
      { id: "workshop", icon: "grammar", name: "майстерня слабких місць", due: retestToday ? 1 : 0, label: `Майстерня слабких місць${retestToday ? " · перевірка сьогодні" : weakSpots ? ` · слабких місць: ${weakSpots}` : ""}`,
        note: "Нові завдання впереміш на твої повторювані помилки", to: "workshop" },
      ...(learnerR08Tasks.length + inputSets.length + wordSets.length + linkSets.length + partsSets.length > 0 ? [{ id: "meaning", icon: "grammar" as IconName, name: "форма і значення", due: r08Due + inputDue, label: `Форма і значення${r08Due + inputDue > 0 ? ` · на сьогодні: ${r08Due + inputDue}` : ""}`,
        note: "Закінчення, основа слова, відмінок після дієслова, складені слова, зв'язок двох думок", to: "meaning" as HomeTarget }] : []),
      ...(discoverySets.length > 0 ? [{ id: "discovery", icon: "grammar" as IconName, name: "відкрий правило", due: discoveryDue, label: `Відкрий правило сам(а)${discoveryDue > 0 ? ` · перевірка сьогодні: ${discoveryDue}` : ""}`,
        note: "Справжні фінські речення: спершу твоя здогадка, потім правило", to: "discovery" as HomeTarget }] : []),
    ],
  };
  const [open, setOpen] = useState(unfolded);
  const toggle = (id: Strand, on: boolean) => { if (on === unfolded.has(id)) return; const next = new Set(unfolded); if (on) next.add(id); else next.delete(id); unfolded = next; setOpen(next); };
  const row = (m: Pick<Tile, "id" | "icon" | "label" | "note" | "to"> & { at?: string }) => (
    <li key={m.id}><button type="button" className="more-tile" data-testid={`nav-${m.id}`} onClick={() => go(m.to, m.at)}>
      <Icon name={m.icon} size={22} /><span><strong>{m.label}</strong><small>{m.note}</small></span>
    </button></li>
  );
  /** The rest of a strand, folded: the line names every exercise in it and what of them came back today. */
  const rest = (id: Strand) => {
    const items = more[id], due = items.reduce((n, m) => n + m.due, 0);
    return items.length > 0 && (
      <details className="part-rest strand-more" open={open.has(id)} onToggle={e => toggle(id, e.currentTarget.open)} data-testid={`more-${id}`}>
        <summary><span>Ще {countUk(items.length, ["вид вправ", "види вправ", "видів вправ"])}{due > 0 && ` · на сьогодні: ${due}`}<small>{items.map(m => m.name).join(", ")}</small></span></summary>
        <ul className="more-grid">{items.map(row)}</ul>
      </details>
    );
  };
  return (
    <section aria-labelledby="learn-title">
      <h1 id="learn-title">Вивчення фінської</h1>
      <p className="lead">Спершу відповідаєш сам(а), потім підказка. Що не вдалося — повернеться за кілька днів.</p>

      <nav aria-labelledby="route-title">
        <h2 id="route-title">Щодня</h2>
        <ul className="more-grid">
          {ruleNames.length > 0 && (
            <li><button type="button" className="more-tile" data-testid="nav-rules" onClick={() => go("rules")}>
              <Icon name="grammar" size={22} /><span><strong>Граматика крок за кроком{rulesToday > 0 ? ` · перевірка сьогодні: ${rulesToday}` : ""}</strong>
                <small>{rule ? <>{rulesDone > 0 ? `Пройдено ${rulesDone} з ${ruleNames.length} правил. Далі` : `${countUk(ruleNames.length, ["правило", "правила", "правил"])} від A1.3 до B2.1. Перше`}: <Uk text={rule.title_uk} /></>
                  : `Пройдено всі правила: ${ruleNames.length}. Повторюй їх упереміш`}</small></span>
            </button></li>
          )}
          {sentenceSetNames.length > 0 && (
            <li><button type="button" className="more-tile" data-testid="nav-sentences" onClick={() => go("sentences")}>
              <Icon name="writing" size={22} /><span><strong>Цілі речення{sentencesToday > 0 ? ` · на сьогодні: ${sentencesToday}` : ""}</strong>
                <small>{sentencesDone > 0 ? `Пройдено наборів: ${sentencesDone} з ${sentenceSetNames.length}. ` : ""}Правила в дії: усе речення з пам'яті</small></span>
            </button></li>
          )}
          <li><button type="button" className="more-tile" data-testid="nav-today" onClick={() => go("words", TODAY_PAGE)}>
            <Icon name="words" size={22} /><span><strong>Слова на сьогодні</strong>
              <small>Повтори давні й візьми кілька нових</small></span>
          </button></li>
          <li><button type="button" className="more-tile" data-testid="nav-words" onClick={() => go("words")}>
            <Icon name="words" size={22} /><span><strong>Мій словник{wordsToday > 0 ? ` · на сьогодні: ${wordsToday}` : ""}</strong>
              <small>{words.length ? `${countUk(words.length, ["слово", "слова", "слів"])}: картки, написання, пари` : "Зберігай слова й вчи їх картками"}</small></span>
          </button></li>
          {playRow && row({ id: "game-today", icon: "start", ...playRow, label: `Гра на сьогодні: ${playRow.label}` })}
          {courseUnits.length > 0 && (
            <li><button type="button" className="more-tile" data-testid="nav-course" onClick={() => go("course")}>
              <Icon name="steps" size={22} /><span><strong>Курс за темами: від A1.3 до B2.1</strong>
                <small>{(() => {
                  if (!unit) return "Дев'ять тем іспиту, усі чотири навички";
                  const p = courseUnitProgress(unit, state);
                  return `${led ? "Ти тут" : "Курс зупинено"}: ${unitName(unit)} · кроків зроблено: ${p.complete} з ${p.steps.length}`;
                })()}</small></span>
            </button></li>
          )}
          {delayedDue > 0 && row({ id: "retention", icon: "start", label: `Відкладені перевірки · на сьогодні: ${delayedDue}`, note: "Нове завдання без підказки через 7, 14 або 30 днів", to: "retention" })}
        </ul>
      </nav>

      <nav aria-labelledby="skills-title">
        <h2 id="skills-title">Що тренувати</h2>
        <ul className="skill-grid">
          {(Object.keys(SKILL_VIEW) as Skill[]).map(skill => (
            <li key={skill}>
              <button type="button" className="skill-tile" data-accent={skill} data-testid={`nav-${skill}`} onClick={() => go(SKILL_VIEW[skill])}>
                <span className="skill-tile-head"><Icon name={skill} size={24} /><strong>{SKILL_UK[skill]}</strong><span lang="fi" className="skill-tile-fi">{SKILL_FI[skill]}</span></span>
                <span className="skill-tile-what">{SKILL_WHAT[skill]} <small>{tileState(skill)}</small></span>
              </button>
              {rest(skill)}
            </li>
          ))}
          <li>
            {exercises.length > 0 && (
              <button type="button" className="skill-tile" data-accent="grammar" data-testid="nav-mission" onClick={() => go("mission")}>
                <span className="skill-tile-head"><Icon name="grammar" size={24} /><strong>Граматика</strong><span lang="fi" className="skill-tile-fi">Kielioppi</span></span>
                <span className="skill-tile-what">Речення з пропуском <small>Пройдено {finished} з {exercises.length}{grammarDue > 0 && ` · повторити сьогодні: ${grammarDue}`}</small></span>
              </button>
            )}
            {rest("grammar")}
          </li>
        </ul>
      </nav>

      {/* «Моє господарство»: the name made visible — life in Finland as nine places. Game elements only where research
          allows them: free choice, never locked, a key only for a correct first independent answer, nothing decays (R08-MOT). */}
      <nav className="estate" aria-labelledby="estate-title">
        <h2 id="estate-title">Моє господарство у Фінляндії</h2>
        {guide && <Hospodar says={hospodarHome(hospodarMoment(state, new Date()), new Date())} />}
        <p className="estate-about">Двері відчиняє твоя перша спроба, ключ — правильна перша відповідь без підказки. Нічого не замкнено.</p>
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
        <h2 id="more-title">Усі навички разом</h2>
        <ul className="more-grid">
          {gameNames.length > 0 && row({ id: "games", icon: "start", label: `Ігри${toldToday > 0 ? ` · на сьогодні: ${toldToday}` : ""}`, note: "Знайди людину, кав'ярня, кур'єр, кросворд: твоя фінська рухає справу", to: "games" })}
          {row({ id: "masterclass", icon: "steps", label: "Майстер-класи", note: "Урок на 25 хвилин: текст, виправлення, своя відповідь", to: "masterclass" })}
          {sentenceSetNames.length > 0 && row({ id: "base", icon: "start", label: "Чи тримається основа", note: "Перед підготовкою до YKI: нові речення, слова й слова на слух без підказки", to: "sentences", at: BASE_PAGE })}
          {row({ id: "diagnostic", icon: "start", label: diagnosticFinished(state) ? "Стартова діагностика (ще раз)" : "Стартова діагностика", note: "Короткі завдання без оцінки рівня", to: "diagnostic" })}
        </ul>
      </nav>
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}
