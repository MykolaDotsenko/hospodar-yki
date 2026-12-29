import { useEffect, useRef } from "react";
import { blockProgress, localDate, delayedTransferQueue, grammarCheckTaskId, dueCheckDays, planSession, PLACE_IDS, SESSION_MINUTES, skillRetentionQueue, skillRetentionTaskId, YKI_SKILLS,
  type DueCheckDay, type LearnerState, type PlaceId, type SessionBlock, type SessionChoice, type SessionMinutes, type SessionPlan, type YkiSkill } from "@hospodar/domain";
import { PLAN_DRAFTS, sessionCandidates, taskInfo } from "../content/session.ts";
import { courseCandidates, courseTask, courseUnit } from "../content/course.ts";
import { courseKit } from "../content/courseMore.ts";
import { COURSE_STEP_UK, unitName } from "./CourseScreen.tsx";
import { formView } from "../content/formChecks.ts";
import { familyInfo } from "../content/workshop.ts";
import { places } from "../content/places.ts";
import { wordCards } from "../content/words.ts";
import { SKILL_UK } from "../ui/MissionChrome.tsx";
import { Icon } from "../ui/icons.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { pictureMissions } from "../content/pictureMissions.ts";
import { grammarChecks } from "../content/grammarCheck.ts";
import { skillRetentionBank } from "../content/skillRetention.ts";
import { transferBank } from "../content/transfer.ts";
import { checkDaysUk, countUk, turnUk } from "../ui/formatUk.ts";

/** A plan lives only in memory for this page visit (MOT-11: nothing about it is stored without consent). */
/** `course`: the unit the learner goes from while «Курс за темами» leads the new tasks (goals.ts), null when it does not. */
export interface ActiveSession { plan: SessionPlan; choice: SessionChoice; course: { at: string | null } | null }
export type PlanTarget = "rules" | "sentences" | "games" | "meaning" | "discovery" | "sounds" | "voices" | "briefs" | "told" | "calls" | "deals" | "matters" | "tasktext" | "letter" | "general" | "taskspeak" | "twice" | "packs" | "views" | "thought" | "real" | "fast" | "stance" | "listeners" | "timed" | "scenes" | "longread" | "reading" | "listening" | "writing" | "dialogue" | "practice" | "mission" | "retention" | "workshop" | "external" | "pictures";

const KIND_UK: Record<SessionBlock["kind"], string> = { review: "Повторення", weak_spot: "Слабке місце", new_task: "Нова справа" };
const placeTitle = (id: PlaceId | null) => (id ? places.find(p => p.id === id)?.title_uk ?? null : null);

export function makeSession(state: LearnerState, choice: SessionChoice, course: ActiveSession["course"] = null, now: Date = new Date()): ActiveSession {
  const candidates = { ...sessionCandidates(state, now), ...(course ? { course: courseCandidates(state, { at: course.at, goals: choice.goals }, localDate(now), courseKit) } : {}) };
  return { plan: planSession(state, candidates, choice, { now, allowDrafts: PLAN_DRAFTS }), choice, course };
}

/** Which missions the block's later recalls come from: «місії із зовнішнім джерелом», «місії з живим голосом» or both. */
function recallKinds(b: SessionBlock): string {
  const ids = b.items.filter(i => i.kind === "recall").map(i => i.id);
  const voice = ids.filter(id => pictureMissions.some(m => m.lesson.lesson_id === id)).length;
  return voice === 0 ? "місії із зовнішнім джерелом" : voice === ids.length ? (voice === 1 ? "місії з живим голосом" : "місій з живим голосом")
    : "місій із зовнішнім джерелом і з живим голосом";
}

/** What the learner reads for a block: the thing to do and why now. Never a level, score or prediction. */
function describe(b: SessionBlock, checkDays: readonly DueCheckDay[] = [], first = true): { title: string; titleLang?: "fi"; place: string | null; why: string } {
  if (b.kind === "review") {
    const n = (k: string) => b.items.filter(i => i.kind === k).length;
    // a due practice card is a phrase or task — or a word the learner marked in a text (named as a word)
    const words = b.items.filter(i => i.kind === "phrase" && wordCards.some(c => c.id === i.id)).length, phrases = n("phrase") - words;
    const parts = [n("delayed") && `відкладена перевірка — ${n("delayed")}`, phrases && `фрази — ${phrases}`, words && `мої слова — ${words}`, n("grammar") && `граматика — ${n("grammar")}`, n("form") && `форма на нових реченнях — ${n("form")}`,
      n("recall") && `відповідь з пам'яті — ${n("recall")}`, n("photo") && `нове фото — ${n("photo")}`].filter(Boolean);
    const why = [b.reasons.includes("DELAYED_CHECK_DUE")
      ? `${checkDays.length ? checkDaysUk(checkDays) : "минуло 7, 14 або 30 днів після початку практики"} — так видно, що справді залишилося в пам'яті` : null,
      b.reasons.includes("PHRASES_DUE") || b.reasons.includes("GRAMMAR_DUE") ? "настав запланований день повторення" : null,
      b.reasons.includes("FORM_CHECK_DUE") ? "минув тиждень, відколи ти розбирав(ла) форму" : null,
      b.reasons.includes("RECALL_DUE") ? `настав день, який назвало завдання ${recallKinds(b)}` : null,
      b.reasons.includes("PHOTO_REPEAT_DUE") ? "минув тиждень після фото на цю тему" : null].filter(Boolean).join("; ");
    return { title: `Повтори: ${parts.join(", ")}`, place: null,
      why: `Чому зараз: ${why}.${b.later > 0 ? ` Ще ${b.later} — іншим разом, надолужувати не треба.` : ""}` };
  }
  if (b.kind === "weak_spot") {
    const fam = b.family ? familyInfo(b.family) ?? null : null;
    return { title: fam ? fam.title_uk : "Майстерня слабких місць", place: null,
      why: b.reasons.includes("WEAK_SPOT_RETEST_DUE")
        ? "Чому зараз: минув тиждень після практики — нове завдання покаже, чи помилка не повертається."
        : "Чому: тут перша відповідь була неправильною щонайменше у двох різних завданнях. Нові завдання — впереміш." };
  }
  if (b.course) {
    const unit = courseUnit(b.course.unit)!, first = courseTask(b.items[0]!.id), back = b.course.step === "return";
    const cards = b.items.length > 1;
    return { title: cards ? `${COURSE_STEP_UK[b.course.step as "phrases"]}: ${countUk(b.items.length, ["картка", "картки", "карток"])}` : first.title, ...(first.lang === "fi" && !cards ? { titleLang: "fi" as const } : {}), place: unitName(unit),
      why: back ? "Чому зараз: минув тиждень після блоку курсу — та сама тема в новій ситуації." : b.reasons.includes("COURSE_MORE") ? "Чому: ще одне на те саме, бо в попередньому завданні курсу з першого разу вийшло не все." : "Чому: наступний крок твого курсу за темами." };
  }
  const t = taskInfo(b.items[0]!.id);
  const why = [b.reasons.includes("CHOSEN_SKILL") ? "ти обрав(ла) цю навичку" : null,
    b.reasons.includes("CHOSEN_PLACE") ? "ти обрав(ла) це місце" : null,
    b.reasons.includes("GOAL_PLACE") ? "це місце — твоя мета" : null,
    b.turn ? turnUk(b.turn, first) : null,
    "ти ще не пробував(ла) це завдання"].filter(Boolean);
  return { title: t ? t.title_fi : b.items[0]!.id, titleLang: "fi", place: placeTitle(b.place), why: `Чому: ${why.join("; ")}.` };
}
export function SessionPlanPanel({ state, session, onSession, go }: {
  state: LearnerState; session: ActiveSession; onSession: (s: ActiveSession | null) => void; go: (v: PlanTarget, id: string | null, course?: string | null) => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const created = session.plan.createdAt;
  useEffect(() => { heading.current?.focus(); }, [created]);
  const { plan, choice } = session;
  const progress = plan.blocks.map(b => blockProgress(b, state, plan.createdAt));
  const current = progress.findIndex(p => !p.complete);
  const rechoose = (next: Partial<SessionChoice>) => onSession(makeSession(state, { ...choice, ...next }, session.course));
  /** The days and areas of this block's own delayed checks (a short plan may hold only some of today's). */
  const checkDaysOf = (b: SessionBlock): DueCheckDay[] => {
    const ids = new Set(b.items.filter(i => i.kind === "delayed").map(i => i.id));
    if (ids.size === 0) return [];
    const at = new Date(plan.createdAt);
    return dueCheckDays(skillRetentionQueue(state, skillRetentionBank, at).filter(q => ids.has(skillRetentionTaskId(q.skill))),
      [...delayedTransferQueue(state, transferBank, at).filter(q => ids.has(q.taskId)), ...grammarChecks(state, at).filter(q => ids.has(grammarCheckTaskId(q.family)))]);
  };

  function open(b: SessionBlock, i: number) {
    const next = progress[i]!.pending[0] ?? b.items[0]!;
    if (b.kind === "weak_spot") return go("workshop", null);
    if (b.course) { const t = courseTask(next.id); return go(t.view, t.id, b.course.unit); }
    if (next.kind === "delayed") return go("retention", null);
    if (next.kind === "phrase") return go("practice", next.id);
    if (next.kind === "grammar") return go("mission", next.id);
    if (next.kind === "form") return go(formView(next.id), next.id);
    // `<mission>-later`: straight into the recall, on the screen of its mission's kind
    if (next.kind === "recall") return go(pictureMissions.some(m => m.lesson.lesson_id === next.id) ? "pictures" : "external", next.done);
    if (next.kind === "photo") return go("pictures", next.id);
    const t = taskInfo(next.id);
    if (t) go(t.view, t.id);
  }

  return (
    <section className="today session-plan" aria-labelledby="plan-title">
      <h2 id="plan-title" className="today-kicker" ref={heading} tabIndex={-1}>План заняття · ≈ {plan.total} хв із {plan.minutes}</h2>
      <div className="actions" role="group" aria-label="Скільки часу на заняття">
        {SESSION_MINUTES.map(m => (
          <button key={m} type="button" className="btn secondary" aria-pressed={choice.minutes === m} onClick={() => rechoose({ minutes: m })}>{m} хв</button>
        ))}
      </div>
      <div className="plan-choice">
        <label className="field" htmlFor="plan-skill">Нова справа — навичка</label>
        <select id="plan-skill" value={choice.skill ?? ""} onChange={e => rechoose({ skill: (e.target.value || null) as YkiSkill | null })}>
          <option value="">{choice.parts?.length && choice.parts.length < YKI_SKILLS.length ? `З обраних: ${choice.parts.map(s => SKILL_UK[s].toLowerCase()).join(", ")}` : "Будь-яка"}</option>
          {YKI_SKILLS.map(s => <option key={s} value={s}>{SKILL_UK[s]}</option>)}
        </select>
        <label className="field" htmlFor="plan-place">Місце</label>
        <select id="plan-place" value={choice.place ?? ""} onChange={e => rechoose({ place: (e.target.value || null) as PlaceId | null })}>
          <option value="">Будь-яке</option>
          {PLACE_IDS.map(p => <option key={p} value={p}>{placeTitle(p)}</option>)}
        </select>
      </div>

      {session.course && <p className="muted" data-testid="plan-course">Нові завдання — з курсу за темами. Обереш навичку чи місце — план візьме інші завдання.</p>}
      {plan.missing === "CHOSEN_TASKS_TOO_LONG" && <p className="feedback" role="status">Нове завдання з таким вибором не вміщується в час, що лишився (письмо — приблизно 15 хв). Обери довше заняття або іншу навичку.</p>}
      {plan.missing === "NO_TASK_FOR_CHOICE" && <p className="feedback" role="status">З таким вибором нових завдань уже немає — спробуй іншу навичку чи місце.</p>}
      {plan.blocks.length === 0 && plan.missing === null && <p className="feedback" role="status">Поки немає завдань для плану на цьому пристрої.</p>}
      <ol className="plan-blocks">
        {plan.blocks.map((b, i) => {
          const d = describe(b, checkDaysOf(b), plan.blocks.findIndex(x => x.kind === "new_task") === i), p = progress[i]!, main = i === current;
          return (
            <li key={`${b.kind}-${i}`} data-testid="plan-block" data-kind={b.kind} data-done={p.complete ? "yes" : "no"}>
              <p className="plan-kind">{KIND_UK[b.kind]}{b.skill ? ` · ${SKILL_UK[b.skill]}` : ""} · ≈ {b.minutes} хв</p>
              <p className="today-title"><span {...(d.titleLang ? { lang: d.titleLang } : {})}>{d.titleLang === "fi" ? d.title : <UkWithFi text={d.title} />}</span>{d.place && <small className="muted"> · {d.place}</small>}</p>
              <p className="today-why">{d.why}</p>
              <p className="muted" aria-live="polite">{p.complete ? <><Icon name="ok" size={16} /> Зроблено</> : p.of > 1 ? `Зроблено ${p.done} з ${p.of}` : "Ще не почато"}</p>
              {!p.complete && <div className="actions"><button type="button" className={main ? "btn" : "btn secondary"} onClick={() => open(b, i)}>{p.done > 0 ? "Продовжити" : "Почати"}</button></div>}
            </li>
          );
        })}
      </ol>
      {plan.blocks.length > 0 && current === -1 && <p className="feedback" role="status"><Icon name="ok" /> План на сьогодні виконано. Можна зупинитися або обрати щось ще.</p>}
      <p className="muted plan-note">Час приблизний — таймера немає. Будь-який крок можна пропустити, а зупинитися — будь-коли: нічого не згорає й надолужувати не треба. Нагадувань немає. План ніде не зберігається і зникне після перезавантаження сторінки.</p>
      <div className="actions"><button type="button" className="btn secondary" onClick={() => onSession(null)}>Закрити план</button></div>
    </section>
  );
}

/** The short entry on the «next step» card: choose a length to get a plan. */
export function PlanStart({ onPick }: { onPick: (m: SessionMinutes) => void }) {
  return (
    <div className="plan-start" role="group" aria-labelledby="plan-start-label">
      <span id="plan-start-label">Або склади план заняття:</span>
      {SESSION_MINUTES.map(m => <button key={m} type="button" className="btn secondary" onClick={() => onPick(m)}>{m} хв</button>)}
    </div>
  );
}
