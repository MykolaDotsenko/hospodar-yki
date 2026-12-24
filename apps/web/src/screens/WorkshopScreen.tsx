import { useMemo } from "react";
import { checkRepeats, HOSPODAR_WORKSHOP, isGovernment, localDate, noteFamily, OWN_TEXT_RECENT, workshopStatus, type CheckRepeat, type FamilyStatus, type LearnerState } from "@hospodar/domain";
import { exercises } from "../content/cloze.ts";
import { familyStems } from "../content/stemForms.ts";
import { FAMILIES, familyInfo, familyInput, tagLabel, workshopItems } from "../content/workshop.ts";
import { Hospodar } from "../ui/Hospodar.tsx";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { countUk, daysUk } from "../ui/formatUk.ts";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { Uk } from "./DiscoveryScreen.tsx";
import { ownTexts, repeatsInOwnTexts } from "../content/ownText.ts";
import { noteFor } from "../content/textCheckNotes.ts";
import { useTextChecks } from "../ui/TextCheck.tsx";

const uaDate = (d: string) => d.split("-").reverse().join(".");
const tagOf = (id: string) => exercises.find(e => e.id === id)?.grammar_tag ?? "";
/** A list of forms, each name in its own language (Finnish grammar terms vs Ukrainian descriptions). */
function Forms({ tags, sep }: { tags: string[]; sep: string }) {
  return <>{tags.map((t, i) => { const l = tagLabel(t); return <span key={`${t}-${i}`}>{i > 0 && sep}<span lang={l.lang}>{l.text}</span></span>; })}</>;
}

/**
 * «Майстерня слабких місць» (methods error-bottleneck-deliberate, interleaving-grammar; PSY-06, COG-10, GL-03).
 * Outside any task: it lists families of confusable forms, marks the ones where the learner's FIRST answer was
 * wrong on two or more tasks, and opens a set of new tasks mixed across forms; seven days after the last practice
 * the next new task is a delayed check. Nothing here is a level, a score or a YKI estimate.
 */
export function WorkshopScreen({ state, guide = false, open, onMeaning, onHome }: {
  state: LearnerState; guide?: boolean; open: (taskId: string) => void; onMeaning?: (setId: string) => void; onHome: () => void;
}) {
  const statuses = workshopStatus(state, FAMILIES, workshopItems, localDate());
  const anyAttempt = statuses.some(s => s.attempted > 0);
  const recent = useMemo(() => ownTexts(state).slice(-OWN_TEXT_RECENT).map(t => t.text), [state.diagnostics]);
  const found = useTextChecks(recent), repeats = useMemo(() => ownRepeats(state, found), [state.diagnostics, found]);
  const firstBottleneck = statuses.find(s => s.isBottleneck)?.family;

  return (
    <section className="panel workshop" data-accent="grammar" aria-labelledby="ws-title">
      <Eyebrow accent="grammar">Навчання · майстерня слабких місць</Eyebrow>
      <h1 id="ws-title">Майстерня слабких місць</h1>
      <p>Сюди потрапляє родина схожих форм, коли твоя <strong>перша</strong> відповідь була неправильною щонайменше у двох різних завданнях.
        Набір — 3–5 нових завдань, яких ти ще не бачив(ла), упереміш зі схожими формами. Через 7 днів після останньої практики наступне нове завдання стає перевіркою без підказки.</p>
      {guide && <Hospodar size={96} says={HOSPODAR_WORKSHOP} />}
      <TrustNote many of={workshopItems}>Завдання й ключі — з наявного банку граматики; нових відповідей тут не вигадано.</TrustNote>
      {!anyAttempt && repeats?.rows.length === 0 && (
        <p className="feedback" role="status">Ще немає твоїх відповідей у граматичних місіях, тож слабких місць не видно. Можна вже зараз потренувати будь-яку родину форм.</p>
      )}
      {repeats && <OwnTextRepeats {...repeats} statuses={statuses} open={open} />}
      <ul className="workshop-list">
        {statuses.map(s => <Family key={s.family} s={s} primary={s.family === firstBottleneck} open={open} input={onMeaning ? familyInput(s.family, state) : null} stems={onMeaning ? familyStems(s, state) : null} onMeaning={onMeaning} />)}
      </ul>
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

interface OwnRepeat { rule: string; title_uk: string; texts: number; latest: string; right: string | null; family: string | null }
/** Repeats «Розбір тексту» sees with the right form, then those only the closed cues see; null while the texts are being read. */
function ownRepeats(state: LearnerState, found: ReturnType<typeof useTextChecks>): { rows: OwnRepeat[]; of: number } | null {
  if (found === null) return null;
  const { rows, of } = repeatsInOwnTexts(state), seen: CheckRepeat[] = Array.isArray(found) ? checkRepeats(found) : [];
  const same = (a: string, b: string) => a.length > 0 && (a.includes(b) || b.includes(a));
  return { of, rows: [
    ...seen.map(r => { const n = noteFor(r.rule); return { rule: r.rule, title_uk: n.title_uk, texts: r.texts, latest: r.latest.fragment, right: r.latest.fix, family: noteFamily(n, r.latest) }; }),
    ...rows.filter(({ repeat }) => !seen.some(r => r.rule === repeat.rule || same(repeat.latest, r.latest.fragment)))
      .map(({ repeat, card }) => ({ rule: repeat.rule, title_uk: card.title_uk, texts: repeat.texts, latest: repeat.latest, right: null, family: card.family ?? null })),
  ] };
}
/**
 * What repeats in the learner's own unaided texts (LEARN writing only) — the other source of a weak spot beside wrong first
 * answers. Read from the saved texts each time; the row disappears after several texts without it.
 */
function OwnTextRepeats({ rows, of, statuses, open }: { rows: OwnRepeat[]; of: number; statuses: FamilyStatus[]; open: (id: string) => void }) {
  if (rows.length === 0) return null;
  return (
    <section className="own-text" aria-labelledby="ws-own" data-testid="workshop-own-texts">
      <h2 id="ws-own">Що повторюється у твоїх текстах</h2>
      <p>Останніх текстів, написаних без зразка: {of}. Ці місця програма знайшла щонайменше у двох із них.</p>
      <ul className="cue-list">
        {rows.map(r => {
          const next = r.family ? statuses.find(f => f.family === r.family)?.set[0] : undefined;
          return (
            <li key={r.rule} data-rule={r.rule}>
              <strong><UkWithFi text={r.title_uk} /></strong>
              <p>Текстів: {r.texts}{r.latest && <>, востаннє <span lang="fi" className="learning-cue">{r.latest}</span></>}{r.right && <> → <strong lang="fi">{r.right}</strong></>}.</p>
              {next && <div className="actions"><button type="button" className="btn secondary" onClick={() => open(next)}>Потренувати: <UkWithFi text={familyInfo(r.family!).title_uk} /></button></div>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Family({ s, primary, open, input, stems, onMeaning }: { s: FamilyStatus; primary: boolean; open: (id: string) => void;
  input: ReturnType<typeof familyInput>; stems: ReturnType<typeof familyStems>; onMeaning?: (setId: string) => void }) {
  const info = familyInfo(s.family);
  const cta = s.retestDue ? "Пройти перевірку на новому завданні" : s.isBottleneck ? "Почати набір" : "Потренувати";
  return (
    <li className="workshop-family" data-family={s.family} data-bottleneck={s.isBottleneck ? "yes" : "no"}>
      <h2><UkWithFi text={info.title_uk} /></h2>
      {s.isBottleneck && <p className="workshop-flag"><strong>Твоє слабке місце</strong> — перша відповідь неправильна у {s.wrongFirst} різних завданнях.</p>}
      <p className="muted"><Forms tags={[...info.tags]} sep=" · " /></p>
      {s.attempted > 0 && <p>Твоїх перших відповідей тут: {s.attempted}, з них неправильних: {s.wrongFirst}.</p>}
      <p className="muted"><UkWithFi text={info.why_uk} /></p>
      {s.retestDue && <p className="feedback warn" role="status">Сьогодні — відкладена перевірка: минуло 7 днів після останньої практики. Підказок не буде до твоєї першої відповіді.</p>}
      {!s.retestDue && s.retestOn && <p>Перевірка на новому завданні — з {uaDate(s.retestOn)} (7 днів після останньої практики).</p>}
      {s.delayed.length > 0 && (
        <ul className="skill-lines" aria-label="Відкладені перевірки">
          {s.delayed.map(d => <li key={d.taskId}>Через {daysUk(d.gapDays)} на новому завданні (<Forms tags={[tagOf(d.taskId)]} sep="" />): {d.correct ? "правильно з першої спроби" : "ще не так"}</li>)}
        </ul>
      )}
      {/* a weak spot: understand the ending first (structured-input-grammar), then the practice set; never at a delayed check */}
      {s.isBottleneck && !s.retestDue && input && onMeaning && (
        <button type="button" className="choice" data-testid={`workshop-meaning-${s.family}`} onClick={() => onMeaning(input.set.id)}>
          <span>{input.due ? "Перевірка сьогодні" : "Спершу зрозумій"}: <Uk text={input.set.title_uk} /></span>
          <small>{input.due ? "Нові речення, без правила" : "П'ять речень, у яких усе вирішує закінчення, потім твоя форма"}</small>
        </button>
      )}
      {/* …and where the missed forms are about the stem itself (finnish-morph-contrast) , the case a verb asks for (M3-06), the form of the object (M3-05) or of a place (IV2-04), that set */}
      {s.isBottleneck && !s.retestDue && stems && onMeaning && (
        <button type="button" className="choice" data-testid={`workshop-stem-${s.family}`} onClick={() => onMeaning(stems.set.id)}>
          <span>{stems.due ? "Перевірка сьогодні" : isGovernment(stems.set) ? "Дієслово й відмінок" : stems.set.part === "object" ? "Форма додатка" : stems.set.part === "place" ? "Форма місця" : "Основа слова"}: <Uk text={stems.set.title_uk} /></span>
          <small>{isGovernment(stems.set) ? (stems.due ? "Ті самі дієслова в нових реченнях, без правила" : "Якого відмінка вимагає дієслово: шість дієслів у реченнях")
            : stems.set.part === "object" ? (stems.due ? "Чотири нові речення, без правила" : "Весь предмет чи частина: шість речень, у яких форму вирішує зміст")
            : stems.set.part === "place" ? (stems.due ? "Чотири нові речення, без карток і правила" : "Питання дієслова, тип місця, потім форма: шість речень")
            : stems.due ? "Чотири нові слова, без правила" : "Що змінюється перед закінченням: шість слів у реченнях"}</small>
        </button>
      )}
      {s.set.length > 0 ? (
        <>
          {/* the set's own order of forms would say which form each next task wants — the decision interleaving trains */}
          <p>У наборі: {countUk(s.set.length, ["нове завдання", "нові завдання", "нових завдань"])} упереміш ({countUk(new Set(s.set.map(tagOf)).size, ["форма", "форми", "форм"])} цієї родини) — яку де вжити, вирішуєш сам(а).
            {s.thin && " Нових завдань цієї родини майже не лишилося."}</p>
          <div className="actions"><button type="button" className={primary ? "btn" : "btn secondary"} data-testid={`workshop-${s.family}`} onClick={() => open(s.set[0]!)}>{cta}</button></div>
        </>
      ) : (
        <p className="muted">Нових завдань цієї родини більше немає: ти бачив(ла) всі. Повторення — у звичайних місіях за розкладом.</p>
      )}
    </li>
  );
}
