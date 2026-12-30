import { Suspense, useEffect, useState } from "react";
import { calibrationSummary, delayedTransferQueue, grammarCheckResults, HISTORY_LIMIT, skillTotals, dueCards, externalRecallsDue, homeExamStatus, independentCheckTimeline, isSpacedKind, localDate, nextExternalRecallDay, nextPictureRecallDay, nextPictureRepeatDay, nextReviewDay, pictureRecallsDue, pictureRepeatsDue, practiceDue, skillRetentionQueue, type LearnerState, type PlaceId, type Skill, type TimelinePoint } from "@hospodar/domain";
import { baseline, DIAGNOSTIC_PRODUCTION_IDS } from "../content/diagnostic.ts";
import { grammarChecks } from "../content/grammarCheck.ts";
import { FAMILIES, familyInfo } from "../content/workshop.ts";
import { skillRetentionBank } from "../content/skillRetention.ts";
import { exercises } from "../content/cloze.ts";
import { spacedCards } from "../content/words.ts";
import { transferBank } from "../content/transfer.ts";
import { externalMissions } from "../content/externalMissions.ts";
import { pictureBank, pictureMissions } from "../content/pictureMissions.ts";
import type { ExamHistoryRecord, ExamRepository } from "../storage/examRepository.ts";
import { ExamHistoryList } from "./ExamHistoryList.tsx";
import { examBlueprints } from "../content/examSets.ts";
import { examCycleLine } from "../ui/examCycle.ts";
import { YkiMap } from "./YkiMap.tsx";
import type { CourseTaskInfo } from "../content/course.ts";
import { lazyPart } from "../ui/lazyPart.ts";
import { countUk, dateUk, whenUk } from "../ui/formatUk.ts";

/** Counts over every bank of the app: they come with their own script. */
const kinds = () => import("./TextKinds.tsx");
const TextKinds = lazyPart(() => kinds().then(m => m.TextKinds), () => <p className="muted">Огляд за видами текстів зараз не завантажився. Він з'явиться, коли буде з'єднання.</p>);

/** The level and the count read every labelled text of the app: they come with their own script too. */
/** Asks for both parts at once: they are drawn together, so one after the other would only be a longer wait. */
const board = () => { kinds().catch(() => undefined); return import("./ProgressBoard.tsx"); };
const ProgressBoard = lazyPart(() => board().then(m => m.ProgressBoard), () => <p className="feedback">Рівень і лічильник зараз не завантажилися. Вони з'являться, коли буде з'єднання.</p>);

const SKILLS: Array<{ id: Skill; uk: string; fi: string }> = [
  { id: "reading", uk: "Читання", fi: "Tekstin ymmärtäminen" }, { id: "listening", uk: "Аудіювання", fi: "Puheen ymmärtäminen" },
  { id: "writing", uk: "Письмо", fi: "Kirjoittaminen" }, { id: "speaking", uk: "Говоріння", fi: "Puhuminen" },
];

/** The starting diagnostic's own task ids per skill; listening: the questions of the recordings it may play (PER-01). */
const START_IDS: Partial<Record<Skill, readonly string[]>> = {
  reading: baseline.reading.questions.map(q => q.id), writing: [DIAGNOSTIC_PRODUCTION_IDS.writing], speaking: [DIAGNOSTIC_PRODUCTION_IDS.speaking],
  ...(baseline.listeningProbes?.length ? { listening: baseline.listeningProbes.flatMap(p => p.questions.map(q => q.id)) } : {}),
};
const dmy = dateUk;
const shortDate = (d?: string) => (d ? ` (${dmy(d)})` : "");
/** One separate point of the unseen-check line — counts of first answers only, no %, no trend, no level. */
function pointText(p: TimelinePoint, objective: boolean): string {
  const name = p.point === "start" ? "Початкова діагностика" : `День ${p.point}, нове завдання`;
  switch (p.state) {
    case "done": return `${name}${shortDate(p.date)}: ${!objective ? "збережено без оцінки"
      : p.supported ? "з текстом чи повільніше — без оцінки"
      : `${p.correct ?? 0} з ${p.scored ?? 0} перших відповідей правильні`}`;
    case "not_taken": return `${name}: ще не пройдена`;
    case "not_kept": return `${name}: запис уже не зберігається на пристрої (історія обмежена 120 записами)`;
    case "no_probe": return `${name}: для цієї навички її немає (у діагностиці немає запису)`;
    case "missed": return `${name}: пропущено — не зараховується заднім числом`;
    case "due": return `${name}: відкрита зараз`;
    case "unavailable": return `${name}: вікно відкрите, але нового завдання для тебе вже немає`;
    case "upcoming": return `${name}: ще попереду${p.opens ? ` — відкриється ${dmy(p.opens)}` : ""}`;
  }
}

/** UX-05 / UIO-08 / IV-REQ-09 / DEC-09: what holds now, the regular check and how much is done (ProgressBoard); today's steps; the separate signals per skill below, one tap away. No %, no YKI forecast. */
export function ProgressScreen({ state, examRepository, onHome, onLearn, onPractice, onRetention, onPlace, onExternal = () => {}, onPictures = () => {}, onExam, onTask, onCheck, onBase, onDiagnostic }: { onDiagnostic?: () => void; state: LearnerState; onCheck: () => void; onBase: () => void; onTask?: (task: CourseTaskInfo) => void; examRepository: ExamRepository; onHome: () => void; onLearn: () => void; onPractice: () => void; onRetention: () => void; onPlace?: (id: PlaceId) => void; onExternal?: () => void; onPictures?: () => void; onExam?: () => void }) {
  const [tab, setTab] = useState<"learn" | "exam">("learn");
  const [history, setHistory] = useState<ExamHistoryRecord[] | null>(null);
  const [unfinished, setUnfinished] = useState(false);
  useEffect(() => {
    examRepository.history().then(setHistory, () => setHistory([]));
    examRepository.read().then(c => setUnfinished(!!c && !c.session.finishedAt), () => setUnfinished(false));
  }, [examRepository]);
  const a = state.attempts;
  const independent = a.filter(x => x.firstCorrect).length;
  const guided = a.filter(x => !x.firstCorrect && x.repairCorrect).length;
  const queue = [...delayedTransferQueue(state, transferBank), ...grammarChecks(state)];
  const formResults = grammarCheckResults(state, FAMILIES);
  const skillQueue = skillRetentionQueue(state, skillRetentionBank);
  const retDone = queue.reduce((n, q) => n + q.completed.length, 0) + skillQueue.reduce((n, q) => n + q.completed.length, 0);
  const retMissed = queue.reduce((n, q) => n + q.missed.length, 0) + skillQueue.reduce((n, q) => n + q.missed.length, 0);
  const retDue = queue.filter(q => q.due).length + skillQueue.filter(q => q.due).length;
  const totals = skillTotals(state);
  const timeline = independentCheckTimeline(state, skillQueue, START_IDS);
  const reviews = dueCards(state).filter(c => exercises.some(e => e.id === c.id)).length;
  const practiceDueNow = practiceDue(state, spacedCards);                   // practice cards and words marked in texts
  const practiceReviews = practiceDueNow.length;
  const wordReviews = practiceDueNow.filter(c => c.kind === "word").length;
  const today = localDate();
  // TZ-EXAM-19: the same rehearsal-cycle line as Home's «03» entry — an open rehearsal or the re-check today gets a row
  // to the exam; a planned date or «no unseen set left» is only said. No goal here: with no rehearsal there is no line.
  const examStatus = history ? homeExamStatus({ history, blueprintIds: examBlueprints.map(b => b.id), today, ykiGoal: false, unfinished }) : null;
  const examLine = examStatus ? examCycleLine(examStatus, today) : null;
  const examRow = onExam && (examStatus?.kind === "due" || examStatus?.kind === "unfinished");
  const recallsDue = externalRecallsDue(externalMissions, state, today).length;
  const pictureLessons = pictureMissions.map(m => m.lesson);
  const voiceRecallsDue = pictureRecallsDue(pictureLessons, state, today).length;
  const photos = pictureBank(state), photosBack = pictureRepeatsDue(photos, state, today).length;
  // The nearest scheduled day of any kind: a card review, a mission's own later recall or another photo (same day → counted together).
  const next = [nextReviewDay(state, id => exercises.some(e => e.id === id) || spacedCards.some(c => c.id === id && isSpacedKind(c)), today),
    nextExternalRecallDay(externalMissions, state, today), nextPictureRecallDay(pictureLessons, state, today),
    nextPictureRepeatDay(photos, state, today)].filter((x): x is { day: string; count: number } => x !== null)
    .reduce<{ day: string; count: number } | null>((m, x) => !m || x.day < m.day ? x : x.day === m.day ? { day: m.day, count: m.count + x.count } : m, null);
  const actions = [
    ...(reviews ? [{ text: `Повторити ${countUk(reviews, ["заплановане завдання", "заплановані завдання", "запланованих завдань"])}`, go: onLearn }] : []),
    ...(practiceReviews ? [{ text: `Повторити практику: ${practiceReviews} (${wordReviews === practiceReviews ? "мої слова" : wordReviews ? "фрази, форми, час, мої слова" : "фрази, форми, час"})`, go: onPractice }] : []),
    ...(retDue ? [{ text: "Пройти відкладену перевірку (нова ситуація)", go: onRetention }] : []),
    ...(recallsDue ? [{ text: `Відповісти з пам'яті: ${countUk(recallsDue, ["місія", "місії", "місій"])} із зовнішнім джерелом`, go: onExternal }] : []),
    ...(voiceRecallsDue ? [{ text: `Відповісти з пам'яті: ${countUk(voiceRecallsDue, ["фото-місія", "фото-місії", "фото-місій"])} з живим голосом`, go: onPictures }] : []),
    ...(photosBack ? [{ text: `Описати нове фото на знайому тему: ${photosBack}`, go: onPictures }] : []),
  ].slice(0, 4);
  const back = <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>;
  return (
    <section className="panel" aria-labelledby="prog-title">
      <p className="eyebrow">Мій прогрес</p>
      <h1 id="prog-title">Що вже вмієш і що далі</h1>
      <div className="tabs" role="tablist" aria-label="Розділ прогресу">
        <button type="button" role="tab" aria-selected={tab === "learn"} className="tab" onClick={() => setTab("learn")}>Навчання</button>
        <button type="button" role="tab" aria-selected={tab === "exam"} className="tab" onClick={() => setTab("exam")}>Симуляції</button>
      </div>
      {tab === "exam" ? (
        <div role="tabpanel">
          <p>Завершені тренувальні симуляції. Вони зберігаються окремо від навчання й не змішуються з ним: тут лише кількість відповідей із ключем, без оцінки й без прогнозу YKI.</p>
          {examLine && <>
            <h2>Далі</h2>
            <p data-testid="progress-exam-next">{examLine.text}</p>
            {examRow && <ul className="choices"><li><button type="button" className="choice" onClick={onExam}>{examLine.cta}</button></li></ul>}
            <h2>Історія симуляцій</h2>
          </>}
          <ExamHistoryList history={history} />
          {back}
        </div>
      ) : (
        <div role="tabpanel">
          {/* One wait for every late part: a block that came later pushed «На головну» from under the finger (WebKit in CI, 30.12.2026). */}
          <Suspense fallback={<p className="muted board-wait" role="status">Рахую твій прогрес…</p>}><ProgressBoard state={state} onTask={onTask} onCheck={onCheck} onBase={onBase} onDiagnostic={onDiagnostic} />
          <h2>Сьогодні</h2>
          {actions.length ? <ul className="choices">{actions.map(x => <li key={x.text}><button type="button" className="choice" onClick={x.go}>{x.text}</button></li>)}</ul>
            : next ? <p data-testid="next-review">Сьогодні повторювати нічого. Наступне повторення — {whenUk(next.day, today)}: {countUk(next.count, ["завдання", "завдання", "завдань"])}. Можна почати нову місію.</p>
            : <p>Запланованих повторень немає. Можна почати нову місію.</p>}
          <details className="part-rest" data-testid="progress-more"><summary><span>Докладно: відповіді, відкладені перевірки, види текстів, карта тем</span></summary>
          <h2>Граматика в контексті</h2>
          <ul>
            <li>Самостійно правильно з першої спроби: <strong>{independent}</strong> з {a.length}</li>
            <li>Виправлено з підказкою (не рахується як самостійне): <strong>{guided}</strong></li>
            <li>Власні речення в новій ситуації (без оцінки): <strong>{a.filter(x => x.transferText).length}</strong></li>
          </ul>
          {(() => {                                                              // LE-11 / AC-57: own mark vs first answer, counts only
            const c = calibrationSummary(state);
            const rows = ([["sure", "«Знаю»"], ["unsure", "«Не впевнений(а)»"], ["guess", "«Вгадую»"]] as const).filter(([k]) => c[k].answers > 0);
            return rows.length > 0 && (
              <div data-testid="calibration">
                <h3>Твоє відчуття і перші відповіді</h3>
                <ul>{rows.map(([k, label]) => <li key={k}>Коли ти позначав(ла) {label}: правильно <strong>{c[k].right}</strong> з {c[k].answers}</li>)}</ul>
                <p className="muted">Це лише для тебе: де відчуття «знаю» розходиться з відповіддю, варто повторити уважніше. Не оцінка й не рівень.</p>
              </div>
            );
          })()}
          {a.length >= HISTORY_LIMIT && <p className="muted" data-testid="grammar-history-limit">Граматика: тут рахуються останні {HISTORY_LIMIT} місій — старіші записи цей пристрій не зберігає.</p>}
          <h2>Відкладені перевірки 7 / 14 / 30</h2>
          <ul>
            <li>Виконано: <strong>{retDone}</strong></li>
            <li>Пропущено вікон: <strong>{retMissed}</strong> — пропуск не зараховується заднім числом</li>
            {formResults.map(r => <li key={`${r.family}-${r.day}`} data-testid="form-check-result">{familyInfo(r.family).title_uk}, день {r.day}: {r.correct} з {r.of} нових речень правильно з першої спроби</li>)}
          </ul>
          <h2>Чотири навички</h2>
          <ul className="skill-lines" data-testid="skill-totals">
            {SKILLS.map(s => {
              // Every answer this device knows, not only the last HISTORY_LIMIT (MOT-04): the archive keeps first outcomes.
              const t = totals[s.id];
              return (
                <li key={s.id}><strong>{s.uk}</strong> <span lang="fi" className="muted">· {s.fi}</span><br />
                  {!t.practised ? "Ще не тренувалося в навчанні." :
                    t.scored + t.ungraded === 0 ? "Тренувалося раніше; результати тих відповідей на цьому пристрої не збереглися." :
                    s.id === "writing" || s.id === "speaking"
                      ? `${t.ungraded} без оцінки${t.older ? "" : " — відповіді збережено"}; оцінити може лише людина (викладач).`   // older texts: the note below
                      : `${t.correct} з ${t.scored} перевірених відповідей правильні; ${t.ungraded} без оцінки.`}
                  {(() => {
                    const points = timeline.find(t => t.skill === s.id)!.points;
                    // Nothing in this skill yet: one calm sentence instead of four «ще попереду» lines (COG-07).
                    const empty = !skillQueue.find(q => q.skill === s.id)?.anchorDate && points[0]!.state !== "done";
                    return empty
                      ? <p className="muted" data-testid={`check-line-${s.id}`}>Перевірки на нових завданнях — через 7, 14 і 30 днів після першої відповіді в цій навичці.</p>
                      : <ol className="check-line" aria-label={`${s.uk}: перевірки на нових завданнях`} data-testid={`check-line-${s.id}`}>
                          {points.map(p => <li key={String(p.point)}>{pointText(p, s.id === "reading" || s.id === "listening")}</li>)}
                        </ol>;
                  })()}
                </li>
              );
            })}
          </ul>
          {SKILLS.some(s => totals[s.id].older > 0) && <p className="muted" data-testid="skills-older">Тут усі відповіді, відомі на цьому пристрої. Пристрій тримає докладно останні {HISTORY_LIMIT}; з давніших лишився результат першої спроби, без тексту.</p>}
          <p className="muted">Кожна перевірка — інше, нове для тебе завдання; їхня складність не вирівняна, тому точки не складаються в лінію рівня — порівнюй їх обережно.</p>
          <p className="muted">Це твої відповіді на цьому пристрої, а не результат YKI і не прогноз.</p>
          <TextKinds state={state} onTask={onTask} />
          <YkiMap state={state} onPlace={onPlace} />
          </details>
          {back}
          </Suspense>
        </div>
      )}
    </section>
  );
}
