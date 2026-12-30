import { useMemo, useState } from "react";
import { COURSE_STAGES, localDate, wordKey, wordsDue, WORD_SESSION_SIZE, type CourseStageId, type StudyWord } from "@hospodar/domain";
import { courseStage } from "../content/course.ts";
import { guideToday } from "../content/guide.ts";
import { countWords, TYPE_UK, WORD_TYPES, wordsOf, type WordType } from "../content/wordLevels.ts";
import { readCoreWords } from "../storage/coreWords.ts";
import { readGoals } from "../storage/goals.ts";
import { countUk } from "../ui/formatUk.ts";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { FindNew } from "./DailyWords.tsx";
import { FormDrill, useForms } from "./FormDrill.tsx";
import { stagePage, TYPES_PAGE } from "./wordPages.ts";
import { WordSet } from "./WordSet.tsx";
import { WordStudy, type StudyProps } from "./WordStudy.tsx";

const FORMS = ["слово", "слова", "слів"] as const, PHRASES = ["фраза", "фрази", "фраз"] as const;
/** A portion that fits one sitting: found, read in sentences and recalled at once. */
const PORTION = 8, LIST_GROUP = 40;
type Props = StudyProps & { go: (page: string | null) => void };

/**
 * «За типами й рівнями» (R8-16, LEARN-02): the app's words by stage and by type. A type is not only a filter: each has its
 * own way to be learned — a verb with its three forms and its question, a noun with its partitive, a link word in an own
 * sentence. Words still come back mixed (spaced-retrieval); a list by type only says what to take next.
 */
export function WordTypes({ page, ...p }: Props & { page: string }) {
  const [, s, t, what] = page.split(":"), stage = COURSE_STAGES.find(x => x === s), type = WORD_TYPES.find(x => x === t);
  return stage && type ? <TypePage key={`${stage}${type}`} {...{ stage, type, what }} {...p} /> : <Overview stage={stage ?? null} {...p} />;
}

function Overview({ stage, words, snapshot, go }: Props & { stage: CourseStageId | null }) {
  const [record] = useState(readCoreWords), mine = useMemo(() => new Set(words.map(w => wordKey(w.fi))), [words]);
  const [here] = useState(() => stage ?? guideToday(snapshot.state, readGoals())?.at ?? COURSE_STAGES[0]);
  return (
    <section className="panel" aria-labelledby="wt-title" data-testid="word-types">
      <Eyebrow accent="reading">Мій словник</Eyebrow>
      <h1 id="wt-title" tabIndex={-1}>Слова за типами й рівнями</h1>
      {COURSE_STAGES.map(s => { const rows = WORD_TYPES.map(t => ({ t, c: countWords(wordsOf(s, t), record, mine) })).filter(r => r.c.of > 0);
        const of = rows.reduce((n, r) => n + r.c.of, 0), have = rows.reduce((n, r) => n + r.c.mine + r.c.known, 0);
        return (
          <details key={s} className="part-rest" open={s === here} data-testid={`types-${s}`}>
            <summary><span>{courseStage(s).title}<small>{have > 0 ? `знаєш або вчиш: ${have} з ${of}` : countUk(of, FORMS)}</small></span></summary>
            <ul className="choices">
              {rows.map(({ t, c }) => <li key={t}><button type="button" className="choice" data-testid={`type-${s}-${t}`} onClick={() => go(stagePage(s, t))}><span>{TYPE_UK[t].title}</span>
                <small>{c.mine + c.known > 0 ? `знаєш або вчиш: ${c.mine + c.known} з ${c.of}` : countUk(c.of, t === "phrase" ? PHRASES : FORMS)}</small></button></li>)}
            </ul>
          </details>); })}
      <p className="muted">Рівень слова — оцінка редактора застосунку: коли його варто вчити. Офіційного переліку слів для рівнів немає.</p>
      <div className="actions"><button type="button" className="btn secondary" onClick={() => go(null)}>До словника</button></div>
    </section>
  );
}

function TypePage({ stage, type, what, ...p }: Props & { stage: CourseStageId; type: WordType; what: string | undefined }) {
  const { words, go } = p, here = stagePage(stage, type), entries = wordsOf(stage, type), look = TYPE_UK[type], title = `${look.title} · ${courseStage(stage).title}`;
  const [fresh, setFresh] = useState<readonly string[]>([]), [run, setRun] = useState(0);
  const keys = useMemo(() => new Set(entries.map(e => wordKey(e.fi))), [entries]), mine = useMemo<StudyWord[]>(() => words.filter(w => keys.has(wordKey(w.fi))), [words, keys]);
  const count = useMemo(() => countWords(entries, readCoreWords(), new Set(mine.map(w => wordKey(w.fi)))), [entries, mine, what]);
  const forms = useForms(mine), due = wordsDue(mine, localDate()).length, left = count.of - count.known - count.mine;
  const again = () => { setFresh([]); setRun(n => n + 1); window.scrollTo(0, 0); }, back = { label: "Назад", go: () => go(here) };
  if (what === "new") return <FindNew key={run} {...p} from={{ title, entries, want: PORTION, back: here }} onLearn={fi => { setFresh(fi); go(`${here}:learn`); window.scrollTo(0, 0); }} />;
  if (what === "learn" || what === "cards") return <WordStudy key={`${what}${run}`} mode={what} {...p} words={mine} only={fresh.length ? mine.filter(w => fresh.includes(w.fi)).map(w => w.key) : null} listLabel={look.title} onList={back.go} onAgain={again} />;
  if (what === "forms") return <FormDrill key={run} words={mine} back={back} onAgain={again} />;
  if (what === "list") return <WordSet key={here} title={title} eyebrow="За типами й рівнями" lead="Частіші слова стоять раніше. Познач ті, які хочеш вчити."
    groups={Array.from({ length: Math.ceil(entries.length / LIST_GROUP) }, (_, i) => ({ title: `${i * LIST_GROUP + 1}–${Math.min(entries.length, (i + 1) * LIST_GROUP)}`, entries: entries.slice(i * LIST_GROUP, (i + 1) * LIST_GROUP) }))} {...p} back={back} onLearn={() => { setFresh([]); go(`${here}:learn`); }} />;
  return (
    <section className="panel" aria-labelledby="wt-type" data-testid="word-type">
      <Eyebrow accent="reading">Слова {courseStage(stage).title}</Eyebrow>
      <h1 id="wt-type" tabIndex={-1}>{look.title}</h1>
      <p>{look.tip}</p>
      <p data-testid="type-count">Знаєш: {count.known} · у словнику: {count.mine} · попереду: {left}</p>
      <div className="actions">
        {due > 0 && <button type="button" className="btn" data-testid="type-due" onClick={() => { setFresh([]); go(`${here}:learn`); }}>Повторити: {countUk(Math.min(due, WORD_SESSION_SIZE), FORMS)}</button>}
        {left > 0 && <button type="button" className={due > 0 ? "btn secondary" : "btn"} data-testid="type-new" onClick={() => go(`${here}:new`)}>Знайти нові: {Math.min(PORTION, left)}</button>}
      </div>
      <ul className="choices">
        {forms.words.length > 0 && <li><button type="button" className="choice" data-testid="type-forms" onClick={() => go(`${here}:forms`)}><span>Форми слова</span><small>{forms.next.length > 0 ? `чекає: ${forms.next.length}` : "на сьогодні все"}</small></button></li>}
        {mine.length > 0 && <li><button type="button" className="choice" onClick={() => { setFresh([]); go(`${here}:cards`); }}><span>Картки з цих слів</span><small>у словнику: {mine.length}</small></button></li>}
        <li><button type="button" className="choice" data-testid="type-list" onClick={() => go(`${here}:list`)}><span>Увесь список</span><small>{countUk(count.of, FORMS)}: обери самостійно</small></button></li>
      </ul>
      <div className="actions"><button type="button" className="btn secondary" onClick={() => go(`${TYPES_PAGE}:${stage}`)}>До типів слів</button></div>
    </section>
  );
}
