import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  coreCheckDone, coreCheckReducer, coreLook, coreRound, coreStatus, coreWaiting, CORE_GROUPS, CORE_ROUND, localDate, mostlyKnown, nextCoreGroup, startCoreCheck, wordKey,
  type CoreGroup, type CoreGroupLook, type CoreRecord,
} from "@hospodar/domain";
import { coreEntry, coreItems } from "../content/lexicon.ts";
import { readCoreWords, saveCoreAnswer } from "../storage/coreWords.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { SayWord, useFinnishVoice } from "../ui/DeviceVoice.tsx";
import { countUk } from "../ui/formatUk.ts";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { focusQuietly } from "../ui/stepStart.ts";
import { WordSet } from "./WordSet.tsx";
import { InSentence, SentenceRecording, WordForms, type StudyProps } from "./WordStudy.tsx";
import { useTaskOpen } from "../ui/taskOpen.ts";

const FORMS = ["слово", "слова", "слів"] as const;
/** The dictionary's pages of the core words: the overview, one group (`core:3`), the words said to be unknown but not added yet. */
export const CORE_PAGE = "core", CORE_WAITING = "core:new";
export const corePage = (g: CoreGroup) => `${CORE_PAGE}:${g}`;
type Props = StudyProps & { go: (page: string | null) => void };

/**
 * «Базові слова» (domain coreWords.ts): the most frequent words of Finnish, looked at quickly — the word alone, own recall,
 * then the meaning, its forms and a sentence. What is not known goes to «Мій словник» and is learned there.
 */
export function CoreWords({ page, ...p }: Props & { page: string }) {
  const [record, setRecord] = useState<CoreRecord>(readCoreWords), [run, setRun] = useState(0);
  const mine = useMemo(() => new Set(p.words.map(w => wordKey(w.fi))), [p.words]);
  const group = CORE_GROUPS.find(g => page === corePage(g));
  const home = { label: "До базових слів", go: () => p.go(CORE_PAGE) }, learn = () => p.go("learn");
  if (page === CORE_WAITING) {
    const waiting = coreWaiting(coreItems, record, mine);
    return <WordSet key="waiting" title="Ще не додані слова" eyebrow="Базові слова" lead={waiting.length > 0 ? "Ці слова ти позначив(ла) як незнайомі. Додай ті, які хочеш вчити: невеликий набір легше довести до кінця." : "Усі незнайомі слова вже в словнику."}
      groups={[{ title: "Ще не в словнику", entries: waiting.map(coreEntry) }]} start={waiting.slice(0, CORE_ROUND).map(w => w.id)} {...p} back={home} onLearn={learn} />;
  }
  if (group) return <Group key={`${group}-${run}`} {...{ group, record, mine }} onRecord={setRecord} onAgain={g => { if (g === group) setRun(n => n + 1); else p.go(corePage(g)); window.scrollTo(0, 0); }} {...p} />;
  return <Overview {...{ record, mine }} {...p} />;
}

/** What a group row says: counts of words, never a share or a level. */
function lookText(g: CoreGroupLook): string {
  if (g.new === g.total) return countUk(g.total, FORMS);
  return [g.known > 0 && `знаєш: ${g.known}`, g.learning > 0 && `у словнику: ${g.learning}`, g.waiting > 0 && `ще не додано: ${g.waiting}`, g.new > 0 ? `не перевірено: ${g.new}` : "перевірено всі"].filter(Boolean).join(" · ");
}
export const groupName = (g: CoreGroup): string => `Група ${g}${g === 1 ? " · найуживаніші" : ""}`;

function Overview({ record, mine, go }: Props & { record: CoreRecord; mine: ReadonlySet<string> }) {
  const look = coreLook(coreItems, record, mine), next = nextCoreGroup(look), waiting = coreWaiting(coreItems, record, mine).length, begun = look.some(g => g.known + g.waiting > 0);
  return (
    <section className="panel" aria-labelledby="core-title">
      <Eyebrow accent="reading">Мій словник</Eyebrow>
      <h1 id="core-title" tabIndex={-1}>Базові слова</h1>
      <p>{countUk(coreItems.length, FORMS)}, які часто трапляються у фінських текстах, але яких немає в наборах за темами. Перевір, які ти вже знаєш, а решту візьми у свій словник.</p>
      {next ? <div className="actions"><button type="button" className="btn" data-testid="core-go" onClick={() => go(corePage(next))}>{begun ? "Далі" : "Почати"}: група {next}, {countUk(Math.min(CORE_ROUND, look.find(g => g.group === next)!.new), FORMS)}</button></div>
        : <p role="status">Усі базові слова перевірено.</p>}
      {waiting > 0 && <ul className="choices"><li><button type="button" className="choice" data-testid="core-waiting" onClick={() => go(CORE_WAITING)}><span>Незнайомі, ще не в словнику: {waiting}</span><small>Обери, які з них вчити</small></button></li></ul>}
      <h2>Групи за частотою</h2>
      <ul className="choices">
        {look.map(g => <li key={g.group}><button type="button" className="choice" data-testid={`core-${g.group}`} onClick={() => go(corePage(g.group))}><span>{groupName(g.group)}</span><small>{lookText(g)}</small></button></li>)}
      </ul>
      <p className="muted">Це не перелік слів рівня B1 і не список того, що буде на іспиті: лише частота у фінських текстах і новинах.</p>
      <div className="actions"><button type="button" className="btn secondary" onClick={() => go(null)}>До словника</button></div>
    </section>
  );
}

/** One round of a group, then its result; a group already looked through shows its words. */
function Group({ group, record, mine, onRecord, onAgain, ...p }: Props & { group: CoreGroup; record: CoreRecord; mine: ReadonlySet<string>; onRecord: (r: CoreRecord) => void; onAgain: (g: CoreGroup) => void }) {
  const [round] = useState(() => coreRound(coreItems, record, mine, group));                       // the round stays the same while its answers are being saved
  const [check, setCheck] = useState(() => startCoreCheck(round)), [error, setError] = useState<{ text: string; known: boolean } | null>(null);
  const voice = useFinnishVoice(), title = useRef<HTMLHeadingElement>(null);
  const done = coreCheckDone(check), word = round[check.at];
  useTaskOpen(!done && !!word);
  useLayoutEffect(() => { if (check.at > 0 && !done) { window.scrollTo(0, 0); if (title.current) focusQuietly(title.current); } }, [check.at, done]);
  const back = { label: "До базових слів", go: () => p.go(CORE_PAGE) }, learn = () => p.go("learn");

  if (done || !word) {
    const look = coreLook(coreItems, record, mine), here = look.find(g => g.group === group)!, next = here.new > 0 && !mostlyKnown(here) ? group : nextCoreGroup(look);
    const shown = round.length > 0 ? round : coreItems.filter(i => i.group === group);
    const said = (known: boolean) => shown.filter(i => round.length > 0 ? check.answers[i.id] === known : known ? coreStatus(i, record, mine) !== "waiting" : coreStatus(i, record, mine) === "waiting").map(coreEntry);
    const no = said(false), yes = said(true);
    const lead = round.length === 0 ? "Цю групу перевірено. Будь-яке слово можна взяти у словник і тепер."
      : no.length === 0 ? "Усі ці слова тобі знайомі." : `Знайомі: ${yes.length}. Незнайомі: ${no.length}, їх уже позначено. Додай їх у словник: там вони повертатимуться в реченні, на письмі й на слух.`;
    const jump = next !== null && next !== group && here.new > 0 ? ` Цю групу ти майже всю знаєш, тому далі — група ${next}. До решти слів можна повернутися будь-коли.` : "";
    return <Result key="result" title={round.length === 0 ? groupName(group) : `Перевірено: ${countUk(round.length, FORMS)}`} eyebrow="Базові слова" lead={lead + jump}
      groups={[{ title: "Незнайомі", entries: no }, { title: round.length === 0 ? "Знайомі й ті, що вже в словнику" : "Знайомі", entries: yes }]} start={no.map(e => e.ref)}
      onward={next === null ? null : { label: next === group ? "Далі в цій групі" : `Далі: група ${next}`, go: () => onAgain(next) }} {...p} back={back} onLearn={learn} />;
  }
  const answer = (known: boolean) => {
    try { onRecord(saveCoreAnswer(word.id, known, localDate())); setError(null); setCheck(c => coreCheckReducer(c, { type: "JUDGE", known })); }
    catch (e) { setError({ text: writeFailureAdvice(e), known }); }
  };
  return (
    <section className="panel word-study" aria-labelledby="core-word" data-testid="core-check">
      <Eyebrow accent="reading">Базові слова · група {group} · {check.at + 1} з {round.length}</Eyebrow>
      <h1 id="core-word" ref={title} tabIndex={-1}>{check.shown ? "Звір значення" : "Знаєш це слово?"}</h1>
      <div className="prompt" lang="fi"><p className="word-big">{word.word_fi}</p></div>
      <SayWord key={word.id} text={word.word_fi} voice={voice} />
      {!check.shown ? <>
        <p>Згадай, що воно означає, і лише тоді подивись.</p>
        <div className="actions"><button type="button" className="btn" onClick={() => setCheck(c => coreCheckReducer(c, { type: "SHOW" }))}>Показати значення</button></div>
      </> : <>
        <div className="word-answer">
          <p className="word-big" data-testid="word-meaning">{word.meaning_uk}</p>
          <p className="word-sentence" lang="fi"><InSentence w={{ sentence_fi: word.sentence_fi, mark: word.mark_fi }} /></p>
          <p className="muted">{word.sentence_uk}</p>
          <SentenceRecording key={word.id} sentence={word.sentence_fi} context="learn-after" />
          <WordForms fi={word.word_fi} />
        </div>
        {!error && <p className="muted">Чи згадалося саме це значення?</p>}
        <div className="actions">
          <button type="button" className="btn" onClick={() => answer(true)}>Знаю</button>
          <button type="button" className="btn secondary" onClick={() => answer(false)}>Ще ні</button>
        </div>
      </>}
      {error && <div className="feedback error" role="alert"><p>Відповідь НЕ збережено. {error.text}</p>
        <button type="button" className="btn secondary" onClick={() => answer(error.known)}>Повторити збереження</button></div>}
      <p className="word-leave"><button type="button" className="link-btn" onClick={back.go}>Завершити зараз</button></p>
    </section>
  );
}

/** The result opens at its heading, like every new step. */
function Result(props: Parameters<typeof WordSet>[0]) {
  useLayoutEffect(() => { window.scrollTo(0, 0); const h = document.getElementById("wset-title"); if (h) focusQuietly(h); }, []);
  return <WordSet {...props} />;
}
