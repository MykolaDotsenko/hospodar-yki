import { courseMoves, courseUnitProgress, delayedTransferQueue, dueCards, externalRecallsDue, focusSkill, followedCourse, goalPlaces, hospodarHome, hospodarMoment, LIBRARY_LEVELS, localDate, pictureRecallsDue, pictureRepeatsDue,
  placeProgress, practiceDue, sameKindDue, skillPracticeCounts, skillRetentionQueue, wordsDue as dueWords, workshopStatus, type GoalRecord, type LearnerState, type PlaceId, type Skill, type StudyWord } from "@hospodar/domain";
import { courseUnit, courseUnits } from "../content/course.ts";
import { exercises } from "../content/cloze.ts";
import { discoverySets } from "../content/corpusDiscovery.ts";
import { diagnosticFinished } from "../content/diagnostic.ts";
import { externalMissions } from "../content/externalMissions.ts";
import { formChecksDue } from "../content/formChecks.ts";
import { linkSets } from "../content/linkIdeas.ts";
import { longTexts } from "../content/longTexts.ts";
import { pictureBank, pictureMissions } from "../content/pictureMissions.ts";
import { placeIndex, places } from "../content/places.ts";
import { learnerR08Tasks } from "../content/r08.ts";
import { libraryTexts } from "../content/reading.ts";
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
import { Hospodar } from "../ui/Hospodar.tsx";
import { Icon, type IconName } from "../ui/icons.tsx";
import { SKILL_FI, SKILL_UK } from "../ui/MissionChrome.tsx";
import { PlaceGlyph } from "../ui/PlaceGlyph.tsx";
import { unitName } from "./CourseScreen.tsx";
import { SKILL_VIEW, type HomeTarget } from "./HomeScreen.tsx";

const SKILL_WHAT: Record<Skill, string> = {
  reading: "Тексти з питаннями: спершу відповідь, потім доказ у тексті",
  listening: "Записи: спершу слухаєш і відповідаєш, потім текст",
  writing: "Майстерня письма: твій текст, розбір, нова ситуація",
  speaking: "Діалоги з уточненнями і зміною умов",
};
type Tile = { id: string; icon: IconName; label: string; note: string; to: HomeTarget };

/**
 * «01 · Вивчення фінської» (owner request 23.12.2026; MODE-01/02, UX-05): everything that teaches the language, in one
 * place and in one order — the route (course, own dictionary), the four skills, life by places, then exercises by what
 * they train. Preparation by exam part and the simulation have their own doors on Home and in the header.
 */
export function LearnScreen({ state, go, openPlace, onHome, guide = false, goals = null, words = [] }: {
  state: LearnerState; go: (v: HomeTarget) => void; openPlace: (id: PlaceId) => void; onHome: () => void; guide?: boolean; goals?: GoalRecord | null; words?: readonly StudyWord[];
}) {
  const goalPlaceIds = goalPlaces(goals), focus = focusSkill(goals), practice = skillPracticeCounts(state);
  const grammarDue = dueCards(state).filter(c => exercises.some(e => e.id === c.id)).length;
  const practiceDueNow = practiceDue(state, spacedCards), wordsToday = dueWords(words).length;
  const skillQueue = skillRetentionQueue(state, skillRetentionBank), delayedDue = [...delayedTransferQueue(state, transferBank), ...skillQueue].filter(q => q.due).length;
  const externalDue = externalRecallsDue(externalMissions, state), pictureDue = pictureRecallsDue(pictureMissions.map(m => m.lesson), state);
  const photosBack = pictureRepeatsDue(pictureBank(state), state);
  const led = followedCourse(goals), kept = courseUnit(goals?.course?.at);
  const moves = led ? courseMoves(courseUnits, state, { at: led.at, goals: goalPlaceIds }) : [];
  const unit = (moves.find(m => m.kind === "step") ?? moves.find(m => m.kind === "return"))?.unit ?? kept;
  const formChecks = formChecksDue(state);
  const checksIn = (view: string) => formChecks.filter(f => f.view === view).length;
  const inputDue = checksIn("meaning"), discoveryDue = checksIn("discovery"), soundDue = checksIn("sounds"), voiceDue = checksIn("voices"), sceneDue = checksIn("scenes");
  const tileState = (skill: Skill) => {
    const q = skillQueue.find(x => x.skill === skill);
    const saved = practice[skill] ? `Збережено відповідей: ${practice[skill]}` : "Ще не тренувалося";
    const later = q?.due ? " · відкладена перевірка сьогодні" : q?.anchorDate && q.nextDay ? ` · перевірка через ${daysUk(q.nextDay - q.ageDays)}` : "";
    return (skill === focus ? "Твій фокус · " : "") + saved + later;
  };
  const estate = placeProgress(state, placeIndex);
  const doors = estate.filter(p => p.doorOpen).length, keys = estate.reduce((n, p) => n + p.keys, 0);
  const workshop = workshopStatus(state, FAMILIES, workshopItems, localDate());
  const weakSpots = workshop.filter(w => w.isBottleneck).length, retestToday = workshop.some(w => w.retestDue);
  const r08Due = dueCards(state).filter(c => learnerR08Tasks.some(t => t.id === c.id)).length;
  const libraryReturn = sameKindDue(libraryTexts, state).length > 0;
  const groups: { title: string; items: Tile[] }[] = [
    { title: "Граматика й будова слова", items: [
    ...(exercises.length > 0 ? [{ id: "mission", icon: "grammar" as IconName, label: `Граматика в контексті${grammarDue > 0 ? ` · повторити сьогодні: ${grammarDue}` : ""}`,
      note: "Речення з пропуском: спершу твоя відповідь, потім підказка й самовиправлення", to: "mission" as HomeTarget }] : []),
    { id: "workshop", icon: "grammar", label: `Майстерня слабких місць${retestToday ? " · перевірка сьогодні" : weakSpots ? ` · слабких місць: ${weakSpots}` : ""}`,
      note: "Нові завдання впереміш на твої повторювані помилки", to: "workshop" },
    ...(learnerR08Tasks.length + inputSets.length + wordSets.length + linkSets.length + partsSets.length > 0 ? [{ id: "meaning", icon: "grammar" as IconName, label: `Форма і значення${r08Due + inputDue > 0 ? ` · на сьогодні: ${r08Due + inputDue}` : ""}`,
      note: "Що змінює закінчення, як змінюється саме слово, який відмінок вибирає дієслово, з чого складене довге слово і як зв'язати дві думки", to: "meaning" as HomeTarget }] : []),
    ...(discoverySets.length > 0 ? [{ id: "discovery", icon: "grammar" as IconName, label: `Відкрий правило сам(а)${discoveryDue > 0 ? ` · перевірка сьогодні: ${discoveryDue}` : ""}`,
      note: "Справжні фінські речення: форми слів, сталі звороти, розмовна мова — спершу твоя здогадка, потім правило", to: "discovery" as HomeTarget }] : []),
    ] },
    { title: "Слухати живу фінську", items: [
    ...(soundSets.length > 0 ? [{ id: "sounds", icon: "listening" as IconName, label: `Довгі й короткі звуки${soundDue > 0 ? ` · перевірка сьогодні: ${soundDue}` : ""}`,
      note: "Живі голоси: auton чи autoon? Одна довга літера змінює слово", to: "sounds" as HomeTarget }] : []),
    ...(voiceSets.length > 0 ? [{ id: "voices", icon: "listening" as IconName, label: `Речення двома голосами${voiceDue > 0 ? ` · перевірка сьогодні: ${voiceDue}` : ""}`,
      note: "Те саме речення читають двоє людей: спершу зміст, потім пропущені слова", to: "voices" as HomeTarget }] : []),
    ...(videoScenes.length > 0 ? [{ id: "scenes", icon: "dialogue" as IconName, label: `Живі сцени${sceneDue > 0 ? ` · з пам'яті сьогодні: ${sceneDue}` : ""}`,
      note: `${countUk(videoScenes.length, ["сцена", "сцени", "сцен"])} у ресторані на YouTube: зрозумій розмову, а тоді скажи те саме сам(а)`, to: "scenes" as HomeTarget }] : []),
    { id: "media", icon: "media", label: "Медіатека", note: "Живі голоси й відео з джерелами", to: "media" },
    { id: "external", icon: "listening", label: `Місії із зовнішніми джерелами${externalDue.length > 0 ? ` · з пам'яті сьогодні: ${externalDue.length}` : ""}`, note: "Записи OPH і Kielibuusti на сайтах видавців", to: "external" },
    ] },
    { title: "Читати більше", items: [
    ...(libraryTexts.length > 0 ? [{ id: "library", icon: "reading" as IconName, label: `Бібліотека для читання${libraryReturn ? " · новий текст того ж типу, що тиждень тому" : ""}`,
      note: `${countUk(libraryTexts.length, ["текст", "тексти", "текстів"])} ${LIBRARY_LEVELS[0]}–${LIBRARY_LEVELS[LIBRARY_LEVELS.length - 1]}: обери один із трьох і читай заради змісту`, to: "library" as HomeTarget }] : []),
    ...(longTexts.length > 0 ? [{ id: "longread", icon: "reading" as IconName, label: "Довгі тексти",
      note: `${countUk(longTexts.length, ["текст", "тексти", "текстів"])}, як у житті: оголошення, лист, новина, думка — шість питань і розбір кожної помилки`, to: "longread" as HomeTarget }] : []),
    ] },
    { title: "Говорити й писати", items: [
    { id: "practice", icon: "practice", label: `Практика без підказки${practiceDueNow.length > 0 ? ` · повторити ${practiceDueNow.length}` : ""}`, note: "П'ять ситуацій поспіль, фрази, власна думка", to: "practice" },
    { id: "pictures", icon: "photo", label: `Фото-місії${pictureDue.length > 0 ? ` · з пам'яті сьогодні: ${pictureDue.length}` : ""}${photosBack.length > 0 ? ` · нове фото сьогодні: ${photosBack.length}` : ""}`, note: "Справжні місця у Фінляндії, деякі — з живим голосом", to: "pictures" },
    { id: "masterclass", icon: "steps", label: "Майстер-класи", note: "Урок на 25 хвилин: текст, виправлення, своя відповідь", to: "masterclass" },
    ] },
    { title: "Почати з малого", items: [
    { id: "diagnostic", icon: "start", label: diagnosticFinished(state) ? "Стартова діагностика (ще раз)" : "Стартова діагностика", note: "Короткі завдання без оцінки рівня", to: "diagnostic" },
    ] },
  ];
  const tile = (m: Tile) => (
    <li key={m.id}><button type="button" className="more-tile" data-testid={`nav-${m.id}`} onClick={() => go(m.to)}>
      <Icon name={m.icon} size={22} /><span><strong>{m.label}</strong><small>{m.note}</small></span>
    </button></li>
  );
  return (
    <section aria-labelledby="learn-title">
      <h1 id="learn-title">Вивчення фінської</h1>
      <p className="lead">Спершу твоя власна відповідь, потім підказка й самовиправлення. Те, що не вдалося, повернеться через кілька днів.</p>

      <nav aria-labelledby="route-title">
        <h2 id="route-title">Щодня</h2>
        <ul className="more-grid">
          {courseUnits.length > 0 && (
            <li><button type="button" className="more-tile" data-testid="nav-course" onClick={() => go("course")}>
              <Icon name="steps" size={22} /><span><strong>Курс за темами: A2.2 → B1 → B1+</strong>
                <small>{(() => {
                  if (!unit) return "Дев'ять тем іспиту, у кожній — усі чотири навички; через тиждень тема повертається";
                  const p = courseUnitProgress(unit, state);
                  return `${led ? "Ти тут" : "Курс зупинено"}: ${unitName(unit)} · кроків зроблено: ${p.complete} з ${p.steps.length}`;
                })()}</small></span>
            </button></li>
          )}
          <li><button type="button" className="more-tile" data-testid="nav-words" onClick={() => go("words")}>
            <Icon name="words" size={22} /><span><strong>Мій словник{wordsToday > 0 ? ` · на сьогодні: ${wordsToday}` : ""}</strong>
              <small>{words.length ? `${countUk(words.length, ["слово", "слова", "слів"])}: картки, написання, пари` : "Зберігай слова з текстів або свої та вчи їх картками, з реченням і фото"}</small></span>
          </button></li>
          {delayedDue > 0 && tile({ id: "retention", icon: "start", label: `Відкладені перевірки · на сьогодні: ${delayedDue}`, note: "Нове завдання без підказки через 7, 14 або 30 днів", to: "retention" })}
        </ul>
      </nav>

      <nav aria-labelledby="skills-title">
        <h2 id="skills-title">Чотири навички</h2>
        <ul className="skill-grid">
          {(Object.keys(SKILL_VIEW) as Skill[]).map(skill => (
            <li key={skill}>
              <button type="button" className="skill-tile" data-accent={skill} data-testid={`nav-${skill}`} onClick={() => go(SKILL_VIEW[skill])}>
                <span className="skill-tile-head"><Icon name={skill} size={24} /><strong>{SKILL_UK[skill]}</strong><span lang="fi" className="skill-tile-fi">{SKILL_FI[skill]}</span></span>
                <span className="skill-tile-what">{SKILL_WHAT[skill]}</span>
                <small>{tileState(skill)}</small>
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
        <p className="estate-about">Господар — той, хто сам дає раду своїм справам. Обери місце: двері відчиняються після твоєї першої спроби,
          ключ — за кожну правильну першу відповідь без підказки. Нічого не замкнено.</p>
        {!!state.archivedDiagnosticIds?.length && <p className="muted">Давні спроби залишають двері відчиненими. Ключі й спроби зберігаються за відомими першими результатами. Якщо результат давньої спроби невідомий, він не додається до лічильника.</p>}
        <ul className="estate-grid">
          {places.map(pl => {
            const p = estate.find(x => x.place === pl.id);
            return (
              <li key={pl.id}><button type="button" className="place-tile" data-testid={`place-${pl.id}`} data-door={p?.doorOpen ? "open" : "closed"} onClick={() => openPlace(pl.id)}>
                <PlaceGlyph open={Boolean(p?.doorOpen)} />
                <span className="place-tile-text"><strong>{pl.title_uk}</strong><span lang="fi" className="place-tile-fi">{pl.title_fi}</span>
                  <small>{p?.doorOpen ? <><Icon name="key" size={15} /> ключів: {p.keys} · спроб фінською: {p.practice}</> : "Двері ще зачинені"}{goalPlaceIds.includes(pl.id) && " · твоя мета"}</small></span>
              </button></li>
            );
          })}
        </ul>
        <p className="muted estate-count">Відчинено дверей: <strong>{doors}</strong> з {places.length} · ключів: <strong>{keys}</strong></p>
      </nav>

      <nav aria-labelledby="more-title">
        <h2 id="more-title">Вправи за видом</h2>
        {groups.filter(g => g.items.length > 0).map((g, i) => (
          <div key={g.title} role="group" aria-labelledby={`more-${i}`} className="more-group">
            <h3 id={`more-${i}`}>{g.title}</h3>
            <ul className="more-grid">{g.items.map(tile)}</ul>
          </div>
        ))}
      </nav>
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}
