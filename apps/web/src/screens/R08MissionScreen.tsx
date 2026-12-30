import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { advanceR08, checkReturn, choosesForm, completeMission, createR08Trial, discoveryModeNow, discoveryStatus, dueCards, inputOutcomes, isGovernment, localDate, restoreInputDraft, linkOutcomes, partsOutcomes, r08Draft, r08MeaningOf, r08MissionResult, r08ContrastSet, r08SameMeaning, r08SeenSentence, r08SentenceNow, r08SentenceOf, r08View, restoreLinkDraft, restorePartsDraft, restoreR08Draft, restoreStemDraft, stemOutcomes,
  R08_CHOICE_UK, R08_FAMILY_UK, type InputMode, type InputSet, type LearnerState, type LinkMode, type LinkSet, type PartsMode, type PartsSet, type R08Event, type R08Session, type R08Task, type StemMode, type StemSet } from "@hospodar/domain";
import { learnerR08Sentences, learnerR08Tasks, r08TaskNow } from "../content/r08.ts";
import { inputByEar, inputSets } from "../content/structuredInput.ts";
import { linkSets } from "../content/linkIdeas.ts";
import { partsSets } from "../content/wordParts.ts";
import { governmentSets, objectSets, placeSets, STEM_GROUPS, stemSets, wordSets, wordSetNow } from "../content/stemForms.ts";
import type { LearnerRepository } from "../storage/learnerRepository.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { inputDrafts, linkDrafts, partsDrafts, r08Drafts, stemDrafts } from "../storage/practiceDrafts.ts";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { countUk, whenUk } from "../ui/formatUk.ts";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { Uk } from "./DiscoveryScreen.tsx";
import { InputReread, meaningUk, StructuredInputRun } from "./StructuredInputRun.tsx";
import { StemReread, StemRun } from "./StemRun.tsx";
import { LinkReread, LinkRun } from "./LinkRun.tsx";
import { PartsReread, WordPartsRun } from "./WordPartsRun.tsx";
import { voicesOfFolder } from "../content/readers.ts";
import { startStep } from "../ui/stepStart.ts";
import { againUk } from "../ui/checkAgain.tsx";

type Snap = { state: LearnerState; revision: number };
/** A learner run saves through the ordinary mission store; a reviewer preview has none and records nothing. */
export interface R08Saving { repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onNext: (() => void) | null }
/** The eight groups of the list. */
type Group = "input" | "stem" | "place" | "rektio" | "object" | "form" | "parts" | "link";
const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");

/**
 * «Форма і значення»: eight groups — understand what an ending says, build the word in front of it, build the form of a place
 * from its two decisions, recall the case a verb asks for, choose the form of the object, then decide and write the form a meaning needs,
 * understand a long word from what it is made of, and at last join two thoughts into one sentence.
 * - «Що вирішує закінчення» (structured-input-grammar): sets of sentences whose meaning only one ending decides, read or
 *   heard; a day-7 check on new sentences (StructuredInputRun.tsx).
 * - «Основа слова» (finnish-morph-contrast): the ending is given, the stem changes (kauppa → kaupassa); a day-7 check on
 *   new words (StemRun.tsx).
 * - «Де, звідки, куди» (contrast-uk-fi, explicit-context-grammar; M01, IV2-04): the verb's question and the type of place are
 *   chosen on cards that draw the picture, then the form; the last words and the day-7 check come without cards.
 * - «Дієслово вирішує відмінок» (chunk-learning, contrast-uk-fi; M04, M3-06): the same steps with the ending left to the
 *   learner; the day-7 check asks the same verbs in new sentences.
 * - «Весь предмет чи частина» (explicit-context-grammar, contrast-uk-fi; M03, M3-05): what the sentence says decides the
 *   form of the object – negation, an amount, an action going on, a whole thing done, a request; day-7 check on new sentences.
 * - «Значення → форма» (R03/R08; explicit-context-grammar, finnish-morph-contrast): the proofread meaning → form tasks. A
 *   row is new, unfinished, due again today (1/3/7/14/30 after a wrong first form) or done.
 * - «З чого складене слово» (chunk-learning, productive-paraphrasing, comprehensible-input): a compound or derived word is
 *   understood in a sentence, its parts shown only after a miss; then words are built; day-7 check on new words (WordPartsRun.tsx).
 * - «Зв'язати думки» (explicit-context-grammar, yki-constructive-alignment, writing-revision; R04 coherence): two short
 *   sentences become one, then a choppy text is edited; day-7 check on new pairs (LinkRun.tsx).
 */
export function R08Screen({ repository, snapshot, onSaved, onHome, initialId, workshop }: { repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onHome: () => void;
  initialId?: string | null;
  /** Opened from «Майстерня слабких місць» or a step of «Курс за темами» on one set: finishing or leaving it goes back there. */
  workshop?: { label: string; onBack: () => void } }) {
  const today = localDate();
  const statusOf = (s: { id: string }) => discoveryStatus(s, snapshot.state, today);
  const [open, setOpen] = useState<R08Task | null>(() => learnerR08Tasks.find(t => t.id === initialId) ?? null);
  const [run, setRun] = useState<{ set: InputSet; mode: InputMode } | null>(() => {
    const set = inputSets.find(s => s.id === initialId), mode = set ? discoveryModeNow(statusOf(set)) : null;
    return set && mode ? { set, mode } : null;
  });
  const [stem, setStem] = useState<{ set: StemSet; mode: StemMode } | null>(() => {
    const set = wordSets.find(s => s.id === initialId), mode = set ? discoveryModeNow(statusOf(set)) : null;
    return set && mode ? { set, mode } : null;
  });
  const [stemRead, setStemRead] = useState<StemSet | null>(() => { const s = workshop ? wordSets.find(x => x.id === initialId) : null; return s && !discoveryModeNow(statusOf(s)) ? s : null; });
  const [reread, setReread] = useState<InputSet | null>(() => { const s = workshop ? inputSets.find(x => x.id === initialId) : null; return s && !discoveryModeNow(statusOf(s)) ? s : null; });
  const [link, setLink] = useState<{ set: LinkSet; mode: LinkMode } | null>(() => {
    const set = linkSets.find(s => s.id === initialId), mode = set ? discoveryModeNow(statusOf(set)) : null;
    return set && mode ? { set, mode } : null;
  });
  const [linkRead, setLinkRead] = useState<LinkSet | null>(() => { const s = workshop ? linkSets.find(x => x.id === initialId) : null; return s && !discoveryModeNow(statusOf(s)) ? s : null; });
  const [part, setPart] = useState<{ set: PartsSet; mode: PartsMode } | null>(() => {
    const set = partsSets.find(s => s.id === initialId), mode = set ? discoveryModeNow(statusOf(set)) : null;
    return set && mode ? { set, mode } : null;
  });
  const [partRead, setPartRead] = useState<PartsSet | null>(() => { const s = workshop ? partsSets.find(x => x.id === initialId) : null; return s && !discoveryModeNow(statusOf(s)) ? s : null; });
  const [byEar, setByEar] = useState(false);                                  // the learner's choice on this screen; not stored
  const [last, setLast] = useState<Group | null>(null);
  useSubScreen(part ? `parts:${part.set.id}` : partRead ? `parts:${partRead.id}` : link ? `link:${link.set.id}` : linkRead ? `link:${linkRead.id}` : stem ? `stem:${stem.set.id}` : stemRead ? `stem:${stemRead.id}` : run ? `input:${run.set.id}` : reread ? `input:${reread.id}` : open ? `r08:${open.id}` : "list");
  // A finished run is a grammar mission: its card (kept beyond the recent history) or its record marks it as done.
  const known = new Set([...Object.keys(snapshot.state.cards), ...snapshot.state.attempts.map(a => a.taskId)]);
  const due = new Set(dueCards(snapshot.state, today).map(c => c.id));
  // Only a draft that would really be restored counts as unfinished (not one left behind by a run already saved).
  const stored = r08Drafts.read(), storedInput = inputDrafts.read(), storedStem = stemDrafts.read(), storedLink = linkDrafts.read(), storedParts = partsDrafts.read();
  const unfinished = new Set([...learnerR08Tasks.filter(t => restoreR08Draft(stored[t.id], r08TaskNow(t, snapshot.state, draftOf(stored[t.id])), snapshot.state.attempts)).map(t => t.id),
    ...inputSets.filter(s => restoreInputDraft(storedInput[s.id], s, snapshot.state, today)).map(s => s.id),
    ...wordSets.filter(s => restoreStemDraft(storedStem[s.id], wordSetNow(s, snapshot.state), snapshot.state, today)).map(s => s.id),
    ...linkSets.filter(s => restoreLinkDraft(storedLink[s.id], s, snapshot.state, today)).map(s => s.id),
    ...partsSets.filter(s => restorePartsDraft(storedParts[s.id], s, snapshot.state, today)).map(s => s.id)]);
  const rank = (t: R08Task) => unfinished.has(t.id) ? 0 : due.has(t.id) ? 1 : !known.has(t.id) ? 2 : 3;
  const ordered = [...learnerR08Tasks].sort((a, b) => rank(a) - rank(b));
  const inputRank = (s: { id: string }) => { const st = statusOf(s).state; return unfinished.has(s.id) ? 0 : st === "due" ? 1 : st === "new" ? 2 : st === "waiting" ? 3 : 4; };
  const sets = [...inputSets].sort((a, b) => inputRank(a) - inputRank(b));
  const inOrder = <S extends { id: string; mixed?: boolean }>(list: readonly S[]) => [...list].sort((a, b) => inputRank(a) - inputRank(b) || Number(!!a.mixed) - Number(!!b.mixed));
  const stems = inOrder(stemSets), rektio = inOrder(governmentSets), objects = inOrder(objectSets), places = inOrder(placeSets), links = inOrder(linkSets), words = inOrder(partsSets);
  if (part) {
    const next = words.find(s => s.id !== part.set.id && inputRank(s) < 3) ?? null;
    return <WordPartsRun key={`${part.set.id}:${part.mode}`} set={part.set} mode={part.mode} preview={false} onExit={workshop ? workshop.onBack : () => setPart(null)} exitLabel={workshop?.label}
      saving={{ repository, snapshot, onSaved, onNext: next && !workshop ? () => setPart({ set: next, mode: discoveryModeNow(statusOf(next)) ?? "discover" }) : null }} />;
  }
  if (partRead) return <PartsReread set={partRead} status={statusOf(partRead)} state={snapshot.state} onExit={workshop ? workshop.onBack : () => setPartRead(null)} exitLabel={workshop?.label} />;
  if (link) {
    const next = links.find(s => s.id !== link.set.id && inputRank(s) < 3) ?? null;
    return <LinkRun key={`${link.set.id}:${link.mode}`} set={link.set} mode={link.mode} preview={false} onExit={workshop ? workshop.onBack : () => setLink(null)} exitLabel={workshop?.label}
      saving={{ repository, snapshot, onSaved, onNext: next && !workshop ? () => setLink({ set: next, mode: discoveryModeNow(statusOf(next)) ?? "discover" }) : null }} />;
  }
  if (linkRead) return <LinkReread set={linkRead} status={statusOf(linkRead)} state={snapshot.state} onExit={workshop ? workshop.onBack : () => setLinkRead(null)} exitLabel={workshop?.label} />;
  if (stem) {
    const next = (isGovernment(stem.set) ? rektio : stem.set.part === "object" ? objects : stem.set.part === "place" ? places : stems).find(s => s.id !== stem.set.id && inputRank(s) < 3) ?? null;
    return <StemRun key={`${stem.set.id}:${stem.mode}`} set={stem.set} mode={stem.mode} preview={false} onExit={workshop ? workshop.onBack : () => setStem(null)} exitLabel={workshop?.label}
      saving={{ repository, snapshot, onSaved, onNext: next && !workshop ? () => setStem({ set: next, mode: discoveryModeNow(statusOf(next)) ?? "discover" }) : null }} />;
  }
  if (stemRead) return <StemReread set={stemRead} status={statusOf(stemRead)} state={snapshot.state} onExit={workshop ? workshop.onBack : () => setStemRead(null)} exitLabel={workshop?.label} />;
  if (run) {
    const next = sets.find(s => s.id !== run.set.id && inputRank(s) < 3) ?? null;
    return <StructuredInputRun key={`${run.set.id}:${run.mode}`} set={run.set} mode={run.mode} byEar={byEar && inputByEar(run.set)} preview={false} onExit={workshop ? workshop.onBack : () => setRun(null)} exitLabel={workshop?.label}
      saving={{ repository, snapshot, onSaved, onNext: next && !workshop ? () => setRun({ set: next, mode: discoveryModeNow(statusOf(next)) ?? "discover" }) : null }} />;
  }
  if (reread) return <InputReread set={reread} status={statusOf(reread)} state={snapshot.state} onExit={workshop ? workshop.onBack : () => setReread(null)} exitLabel={workshop?.label} />;
  if (open) {
    const next = ordered.find(t => t.id !== open.id && rank(t) < 3) ?? null;
    return <R08MissionScreen key={open.id} task={open} preview={false} onExit={() => setOpen(null)}
      saving={{ repository, snapshot, onSaved, onNext: next ? () => setOpen(next) : null }} />;
  }
  // One group at a time: the one the learner came back from, else understanding first; a group with something due or unfinished is always open.
  const busy: Record<Group, boolean> = { input: sets.some(s => inputRank(s) < 2), stem: stems.some(s => inputRank(s) < 2), place: places.some(s => inputRank(s) < 2), rektio: rektio.some(s => inputRank(s) < 2), object: objects.some(s => inputRank(s) < 2), form: ordered.some(t => rank(t) < 2), parts: words.some(s => inputRank(s) < 2), link: links.some(s => inputRank(s) < 2) };
  const first: Group = sets.some(s => inputRank(s) === 2) ? "input" : stems.some(s => inputRank(s) === 2) ? "stem" : places.some(s => inputRank(s) === 2) ? "place" : rektio.some(s => inputRank(s) === 2) ? "rektio" : objects.some(s => inputRank(s) === 2) ? "object" : ordered.some(t => rank(t) === 2) || words.length + links.length === 0 ? "form" : words.some(s => inputRank(s) === 2) || links.length === 0 ? "parts" : "link";
  const isOpen = (g: Group) => busy[g] || (last ? last === g : !Object.values(busy).some(Boolean) && first === g);
  const tally = (dueToday: number, done: number) => `${dueToday > 0 ? ` · на сьогодні: ${dueToday}` : ""}${done > 0 ? ` · пройдено ${done}` : ""}`;
  const inputNote = (s: InputSet) => {
    const st = statusOf(s);
    if (unfinished.has(s.id)) return "незавершене — продовжиться з того самого кроку";
    if (st.state === "new") return "ще не пройдено";
    const again = againUk(st, today); if (again) return again;
    if (st.state === "due") return "перевірка сьогодні: нові речення, без правила";
    if (st.state === "waiting") return `перевірка на нових реченнях — ${whenUk(st.opens, today)}`;
    const o = inputOutcomes(s.id, snapshot.state.attempts).check;
    return o ? `пройдено · через тиждень: зрозуміло ${meaningUk(o.meaning)}, форма ${o.form ? "з першої спроби" : "ще не та"}` : "пройдено";
  };
  const stemNote = (s: StemSet) => {
    const st = statusOf(s);
    if (unfinished.has(s.id)) return "незавершене — продовжиться з того самого кроку";
    if (st.state === "new") return "ще не пройдено";
    const again = againUk(st, today, checkReturn(s.id, s.delayed_check.words.length, snapshot.state)?.places.length); if (again) return again;
    if (st.state === "due") return `перевірка сьогодні: ${isGovernment(s) ? "ті самі дієслова, нові речення" : choosesForm(s) ? "нові речення" : "нові слова"}, без правила`;
    if (st.state === "waiting") return `перевірка на нових ${choosesForm(s) ? "реченнях" : "словах"} — ${whenUk(st.opens, today)}`;
    const o = stemOutcomes(s.id, snapshot.state.attempts).check;
    return o ? `пройдено · через тиждень з першої спроби: ${o.right} з ${o.of}` : "пройдено";
  };
  const partsNote = (s: PartsSet) => {
    const st = statusOf(s);
    if (unfinished.has(s.id)) return "незавершене — продовжиться з того самого кроку";
    if (st.state === "new") return "ще не пройдено";
    const again = againUk(st, today); if (again) return again;
    if (st.state === "due") return "перевірка сьогодні: нові слова, без правила";
    if (st.state === "waiting") return `перевірка на нових словах — ${whenUk(st.opens, today)}`;
    const o = partsOutcomes(s.id, snapshot.state.attempts).check;
    return o ? `пройдено · через тиждень: зрозуміло ${o.words.right} з ${o.words.of}, утворено ${o.build.right} з ${o.build.of}` : "пройдено";
  };
  const linkNote = (s: LinkSet) => {
    const st = statusOf(s);
    if (unfinished.has(s.id)) return "незавершене — продовжиться з того самого кроку";
    if (st.state === "new") return "ще не пройдено";
    const again = againUk(st, today); if (again) return again;
    if (st.state === "due") return "перевірка сьогодні: нові пари, без правила";
    if (st.state === "waiting") return `перевірка на нових парах — ${whenUk(st.opens, today)}`;
    const o = linkOutcomes(s.id, snapshot.state.attempts).check;
    return o ? `пройдено · через тиждень збіглося з ключем: ${o.right} з ${o.of}` : "пройдено";
  };
  const wordRows = (list: readonly StemSet[], group: Group, label: string) => (
    <ul className="choices" aria-label={label}>
      {list.map(s => {
        const st = statusOf(s), runs = unfinished.has(s.id) || discoveryModeNow(st) !== null;
        return (
          <li key={s.id}><button type="button" className="choice" data-opens={`stem:${s.id}`}
            onClick={() => { setLast(group); if (runs) setStem({ set: s, mode: discoveryModeNow(st) ?? "discover" }); else setStemRead(s); }}>
            <span><Uk text={s.title_uk} /></span>
            {(st.state === "waiting" || st.state === "done") && <span className="choice-uk"><Uk text={s.focus_uk} /></span>}   {/* the focus shows the answer: only after the first run, never before the check */}
            <small>{s.level} · {stemNote(s)}{runs ? "" : isGovernment(s) ? " · переглянути дієслова і правило" : choosesForm(s) ? " · переглянути речення і правило" : " · переглянути слова і правило"}</small>
          </button></li>
        );
      })}
    </ul>
  );
  return (
    <section className="panel" data-accent="grammar" aria-labelledby="r08-list-title">
      <Eyebrow accent="grammar">Навчання · граматика</Eyebrow>
      <h1 id="r08-list-title">Форма і значення</h1>
      <p>Одне закінчення змінює те, що сказано, а перед ним часто змінюється й саме слово. Спершу навчися це помічати, потім пиши форму без підказки.</p>
      <TrustNote many of={[...inputSets, ...wordSets, ...learnerR08Tasks, ...linkSets, ...partsSets]}>Твій текст у кінці не оцінюється автоматично.</TrustNote>
      {sets.length > 0 && (
        <details className="part-rest" open={isOpen("input")} data-testid="meaning-input">
          <summary><span>Що вирішує закінчення · {countUk(sets.length, ["набір", "набори", "наборів"])}{tally(sets.filter(s => inputRank(s) === 1).length, sets.filter(s => statusOf(s).state === "done").length)}</span></summary>
          <p className="muted">П'ять речень: що кожне означає? Потім твоя форма і твій текст. Через 7 днів — нові речення.</p>
          <div className="actions" role="group" aria-label="Як сприймати речення">
            <button type="button" className="btn secondary" aria-pressed={!byEar} onClick={() => setByEar(false)}>Читати</button>
            <button type="button" className="btn secondary" aria-pressed={byEar} onClick={() => setByEar(true)}>На слух</button>
          </div>
          <p className="muted" data-testid="input-mode-note">{byEar
            ? `Спершу чуєш речення, відповідаєш — і лише тоді бачиш текст. ${voicesOfFolder("structured-input", "Голос синтетичний, один; записи ніхто не прослуховував.")}`
            : "Речення бачиш одразу; послухати його можна після відповіді."}</p>
          <ul className="choices" aria-label="Що вирішує закінчення">
            {sets.map(s => {
              const st = statusOf(s), runs = unfinished.has(s.id) || discoveryModeNow(st) !== null;
              return (
                <li key={s.id}><button type="button" className="choice" data-opens={`input:${s.id}`}
                  onClick={() => { setLast("input"); if (runs) setRun({ set: s, mode: discoveryModeNow(st) ?? "discover" }); else setReread(s); }}>
                  <span><Uk text={s.title_uk} /></span>
                  {(st.state === "waiting" || st.state === "done") && <span className="choice-uk"><Uk text={s.focus_uk} /></span>}   {/* the focus states the rule: only after the first run, never before the check */}
                  <small>{s.level} · {inputNote(s)}{runs ? "" : " · переглянути речення і правило"}</small>
                </button></li>
              );
            })}
          </ul>
        </details>
      )}
      {stems.length > 0 && (
        <details className="part-rest" open={isOpen("stem")} data-testid="meaning-stem">
          <summary><span>Основа слова · {countUk(stems.length, ["набір", "набори", "наборів"])}{tally(stems.filter(s => inputRank(s) === 1).length, stems.filter(s => statusOf(s).state === "done").length)}</span></summary>
          <p className="muted">Закінчення дано, а слово перед ним треба змінити. Шість слів у реченнях, правило й твій текст. Через 7 днів — чотири нові слова.</p>
          {STEM_GROUPS.map(g => ({ ...g, sets: stems.filter(g.of) })).filter(g => g.sets.length > 0).map(g => (
            <div key={g.id}>
              <h2 className="stem-group">{g.title_uk}</h2>
              {wordRows(g.sets, "stem", g.title_uk)}
            </div>
          ))}
        </details>
      )}
      {places.length > 0 && (
        <details className="part-rest" open={isOpen("place")} data-testid="meaning-place">
          <summary><span>Де, звідки, куди · {countUk(places.length, ["набір", "набори", "наборів"])}{tally(places.filter(s => inputRank(s) === 1).length, places.filter(s => statusOf(s).state === "done").length)}</span></summary>
          <p className="muted">Українською «забути <strong>де</strong>?», а фінською <span lang="fi">unohtaa mihin?</span> Склади схему з питання й типу місця, впиши форму, а далі роби те саме без карток. Через 7 днів — чотири нові речення.</p>
          {wordRows(places, "place", "Де, звідки, куди")}
        </details>
      )}
      {rektio.length > 0 && (
        <details className="part-rest" open={isOpen("rektio")} data-testid="meaning-rektio">
          <summary><span>Дієслово вирішує відмінок · {countUk(rektio.length, ["набір", "набори", "наборів"])}{tally(rektio.filter(s => inputRank(s) === 1).length, rektio.filter(s => statusOf(s).state === "done").length)}</span></summary>
          <p className="muted">Українською «користуюся чим?», а фінською <span lang="fi">käytän mitä?</span> Закінчення тут не дано: згадай його сам(а). Шість дієслів у реченнях і твій текст, а через 7 днів — ті самі дієслова в нових реченнях.</p>
          {wordRows(rektio, "rektio", "Дієслово вирішує відмінок")}
        </details>
      )}
      {objects.length > 0 && (
        <details className="part-rest" open={isOpen("object")} data-testid="meaning-object">
          <summary><span>Весь предмет чи частина · {countUk(objects.length, ["набір", "набори", "наборів"])}{tally(objects.filter(s => inputRank(s) === 1).length, objects.filter(s => statusOf(s).state === "done").length)}</span></summary>
          <p className="muted">«Читати» й «прочитати» фінською — одне дієслово, а різницю показує форма додатка. Шість речень: заперечення, кількість, дія триває чи завершена. Через 7 днів — чотири нові речення.</p>
          {wordRows(objects, "object", "Весь предмет чи частина")}
        </details>
      )}
      <details className="part-rest" open={isOpen("form")} data-testid="meaning-form">
        <summary><span>Значення → форма · {countUk(ordered.length, ["завдання", "завдання", "завдань"])}{tally(ordered.filter(t => rank(t) === 1).length, ordered.filter(t => known.has(t.id)).length)}</span></summary>
        <p className="muted">Спершу вирішуєш, що означає ситуація: де? куди? звідки? заперечення? Потім пишеш форму слова.</p>
        <ul className="choices" aria-label="Завдання «значення → форма»">
          {ordered.map(t => ({ t, now: r08TaskNow(t, snapshot.state, unfinished.has(t.id) ? draftOf(stored[t.id]) : null) })).map(({ t, now }) => (   // the row shows the sentence it opens
            <li key={t.id}><button type="button" className="choice" data-opens={`r08:${t.id}`} onClick={() => { setLast("form"); setOpen(t); }}>
              <span lang="fi">{now.prompt_fi}</span>
              <span className="choice-uk"><Uk text={now.semantic_question_uk} /></span>
              <small>{t.level ? `${t.level} · ` : ""}{unfinished.has(t.id) ? "незавершене — продовжиться з того самого кроку" : due.has(t.id) ? (now.sentence_n && !r08SeenSentence(t, now.sentence_n, snapshot.state.attempts) ? "повторити сьогодні: нове речення" : "повторити сьогодні") : known.has(t.id) ? lastNote(snapshot.state, t.id) : "ще не пройдено"}</small>
            </button></li>
          ))}
        </ul>
      </details>
      {words.length > 0 && (
        <details className="part-rest" open={isOpen("parts")} data-testid="meaning-parts">
          <summary><span>З чого складене слово · {countUk(words.length, ["набір", "набори", "наборів"])}{tally(words.filter(s => inputRank(s) === 1).length, words.filter(s => statusOf(s).state === "done").length)}</span></summary>
          <p className="muted">Довге незнайоме слово часто складене зі знайомих. П'ять слів у реченнях: що вони означають? Потім утворюєш свої. Через 7 днів — нові слова.</p>
          <ul className="choices" aria-label="З чого складене слово">
            {words.map(s => {
              const st = statusOf(s), runs = unfinished.has(s.id) || discoveryModeNow(st) !== null;
              return (
                <li key={s.id}><button type="button" className="choice" data-opens={`parts:${s.id}`}
                  onClick={() => { setLast("parts"); if (runs) setPart({ set: s, mode: discoveryModeNow(st) ?? "discover" }); else setPartRead(s); }}>
                  <span><Uk text={s.title_uk} /></span>
                  {(st.state === "waiting" || st.state === "done") && <span className="choice-uk"><Uk text={s.focus_uk} /></span>}   {/* the focus is the rule in short: only after the first run */}
                  <small>{s.level} · {partsNote(s)}{runs ? "" : " · переглянути слова і правило"}</small>
                </button></li>
              );
            })}
          </ul>
        </details>
      )}
      {links.length > 0 && (
        <details className="part-rest" open={isOpen("link")} data-testid="meaning-link">
          <summary><span>Зв'язати думки · {countUk(links.length, ["набір", "набори", "наборів"])}{tally(links.filter(s => inputRank(s) === 1).length, links.filter(s => statusOf(s).state === "done").length)}</span></summary>
          <p className="muted">Дві короткі думки — одне речення: чому, хоча, коли, якщо, щоб, чи, який. Потім зв'язуєш цілий текст. Через 7 днів — три нові пари.</p>
          <ul className="choices" aria-label="Зв'язати думки">
            {links.map(s => {
              const st = statusOf(s), runs = unfinished.has(s.id) || discoveryModeNow(st) !== null;
              return (
                <li key={s.id}><button type="button" className="choice" data-opens={`link:${s.id}`}
                  onClick={() => { setLast("link"); if (runs) setLink({ set: s, mode: discoveryModeNow(st) ?? "discover" }); else setLinkRead(s); }}>
                  <span>{s.title_uk}</span>
                  {(st.state === "waiting" || st.state === "done") && <span className="choice-uk"><Uk text={s.focus_uk} /></span>}   {/* the focus names the links: only after the first run */}
                  <small>{s.level} · {linkNote(s)}{runs ? "" : " · переглянути речення і правило"}</small>
                </button></li>
              );
            })}
          </ul>
        </details>
      )}
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

/** Which sentence a stored draft was written for; the draft itself is checked by restoreR08Draft. */
const draftOf = (raw: unknown): { n?: number } | null => (raw && typeof raw === "object" ? raw as { n?: number } : null);

/** What the last saved run of a task says — meaning and form separately, never one score. */
function lastNote(state: LearnerState, id: string): string {
  const a = [...state.attempts].reverse().find(x => x.taskId === id);
  const m = a ? r08MeaningOf(a.grammarTag) : null;
  if (!a || !m) return "уже пройдено";            // the record left the recent history; its card still schedules it
  return `уже пройдено · значення: ${m.meaning === "ok" ? "так" : m.meaning === "other" ? "інше" : "з підказкою"} · форма: ${a.firstCorrect ? "з першої спроби" : "ще не та"}${r08SentenceOf(a.grammarTag) ? " (на іншому слові)" : ""}`;
}

/** R03/R08 meaning → form mission. In `preview` (reviewer) nothing is persisted; a learner run is saved at its end. */
export function R08MissionScreen({ task: base, preview, onExit, saving }: { task: R08Task; preview: boolean; onExit: () => void; saving?: R08Saving }) {
  // COG-11: an unfinished learner run continues where it was left; the replay keeps every first answer as it was.
  // A return a week later or more asks the same meaning with another word (r08Returns.ts); the choice is made once, at the start.
  const [{ task, kept, unseen }] = useState(() => {
    if (preview || !saving) return { task: base, kept: null, unseen: false };
    const { state } = saving.snapshot, stored = r08Drafts.read()[base.id], asDrafted = r08TaskNow(base, state, draftOf(stored));
    const kept = restoreR08Draft(stored, asDrafted, state.attempts), task = kept ? asDrafted : r08TaskNow(base, state);
    return { task, kept, unseen: !!task.sentence_n && !r08SeenSentence(base, task.sentence_n, state.attempts) };
  });
  const [session, setSession] = useState<R08Session>(() => kept?.session ?? createR08Trial(task, { reviewerPreview: preview }));
  const [events, setEvents] = useState<R08Event[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState(kept?.draft.value ?? "");
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const busy = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const view = r08View(session, task);
  const learner = !preview && !!saving;
  // finnish-morph-contrast: the same word in its other meanings, only from tasks this learner already finished.
  const contrast = learner && !task.sentence_n ? r08ContrastSet(task, learnerR08Tasks, new Set([...Object.keys(saving!.snapshot.state.cards), ...saving!.snapshot.state.attempts.map(a => a.taskId)])) : null;
  const sameMeaning = learner && task.sentence_n ? r08SameMeaning(base, learnerR08Sentences, saving!.snapshot.state.attempts, task.sentence_n) : [];
  const saved = learner && saveState === "saved" ? saving!.snapshot.state : null, card = saved?.cards[base.id];
  const returnsNew = !!card && (r08SentenceNow(base, learnerR08Sentences, saved!.attempts, card, new Date(`${card.due}T12:00:00`))?.n ?? 0) !== (task.sentence_n ?? 0);
  // The editor's cause of a wrong form; the research code (M01…M04) is for reviewers only, never a learner's label.
  const cause = (f: keyof typeof R08_FAMILY_UK) => preview ? R08_FAMILY_UK[f] : R08_FAMILY_UK[f].replace(/ \(M\d+\)/, "");
  useLayoutEffect(() => { startStep(heading.current); }, [session.phase]);
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = r08Draft(task, events, input);
      if (d) r08Drafts.write(task.id, d); else r08Drafts.clear(task.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершене завдання: після перезавантаження воно почнеться заново."); }
  }, [events, input]);

  const act = (ev: R08Event) => {
    setError(null);
    try { setSession(advanceR08(session, task, ev)); setEvents(e => [...e, ev]); setInput(""); }
    catch { setError("Спершу дай відповідь."); }
  };
  async function finish() {
    let done: R08Session;
    const ev: R08Event = { type: "SUBMIT_TRANSFER", answer: input };
    try { done = advanceR08(session, task, ev); }
    catch { setError("Спершу напиши речення."); return; }
    if (!learner) { setSession(done); setInput(""); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    const { repository, snapshot, onSaved } = saving!;
    try {
      const next = completeMission(snapshot.state, r08MissionResult(done, task));
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();                          // success only after a fresh, exact readback
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      onSaved(verified); setSession(done); setEvents(e => [...e, ev]); setInput(""); setSaveState("saved");
      try { r08Drafts.clear(task.id); } catch { /* saved; a leftover draft older than this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Твоє речення залишилося в полі. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (view.phase === "form") act({ type: "SUBMIT_FORM", answer: input });
    else if (view.phase === "repair") act(input.trim() ? { type: "SUBMIT_REPAIR", answer: input } : { type: "SKIP_REPAIR" });
    else if (view.phase === "feedback") act({ type: "CONTINUE" });
    else if (view.phase === "transfer") void finish();
  };
  const title = { meaning: "Що означає ця ситуація?", form: "Тепер форма", repair: "Спробуй виправити сам(а)", feedback: "Що вийшло", transfer: "Нова ситуація", done: "Готово" }[view.phase];

  return (
    <section className="panel" aria-labelledby="r08-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow">Навчання · значення → форма</p>
      <h1 id="r08-title" ref={heading} tabIndex={-1}>{title}</h1>
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене завдання відновлено з цього пристрою — з того самого кроку; дані відповіді не змінюються.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {view.phase === "meaning" && (
        <>
          <p className="prompt" lang="fi">{view.contextFi}</p>
          <fieldset className="choices-set">
            <legend><Uk text={view.semanticQuestionUk} /></legend>
            {view.options.map(o => (
              <button key={o} type="button" className="choice" onClick={() => act({ type: "CHOOSE_MEANING", choice: o })}>{R08_CHOICE_UK[o]}</button>
            ))}
          </fieldset>
          <p className="muted">Спершу обери значення — форму напишеш на наступному кроці.</p>
        </>
      )}

      {view.phase === "form" && (
        <form onSubmit={submit} noValidate>
          <p className="prompt" lang="fi">{view.promptFi}</p>
          <label className="field" htmlFor="r08-input">Впиши форму слова <span lang="fi">«{view.lemmaFi}»</span>{task.lemma_uk ? ` (${task.lemma_uk})` : ""}</label>
          <input id="r08-input" className="answer" lang="fi" autoComplete="off" autoCapitalize="none" spellCheck={false} value={input} onChange={e => setInput(e.target.value)} />
          <FinnishLetters target="r08-input" />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn">Перевірити</button></div>
        </form>
      )}

      {view.phase === "repair" && (
        <form onSubmit={submit} noValidate>
          <p className="prompt" lang="fi">{view.promptFi}</p>
          <div className="feedback warn" role="status">
            <p><strong>Значення:</strong> {view.meaningCorrect === null ? "з підказкою" : view.meaningCorrect ? "обрано правильно" : "обрано інше"}. Тут: {R08_CHOICE_UK[view.meaningRelation]}.</p>
            {view.errorFamily && <p>{cause(view.errorFamily)}</p>}
            <p>Правильну форму покажемо після цієї спроби.</p>
          </div>
          <label className="field" htmlFor="r08-repair">Ще раз форма слова <span lang="fi">«{view.lemmaFi}»</span> (необов'язково, не оцінюється)</label>
          <input id="r08-repair" className="answer" lang="fi" autoComplete="off" autoCapitalize="none" spellCheck={false} value={input} onChange={e => setInput(e.target.value)} />
          <FinnishLetters target="r08-repair" />
          <div className="actions"><button type="submit" className="btn">{input.trim() ? "Перевірити ще раз" : "Показати правильну форму"}</button></div>
        </form>
      )}

      {view.phase === "feedback" && (
        <form onSubmit={submit} noValidate>
          <div className="feedback" role="status">
            <p><strong>Значення:</strong> {view.meaningCorrect === null ? "з підказкою" : view.meaningCorrect ? "правильно з першої спроби" : "обрано інше"}. Тут: {R08_CHOICE_UK[view.meaningRelation]}.</p>
            <p><strong>Перша форма:</strong> {view.formCorrect === null ? "з підказкою (не оцінюється)" : view.formCorrect ? "правильна з першої спроби" : "ще не та"}.</p>
            {view.repair && "answer" in view.repair && <p><strong>Самовиправлення:</strong> {view.repair.matchesKey ? "вийшло — це керована спроба, не самостійна" : "ще не та"}.</p>}
            <p lang="fi"><span className="learning-cue">{view.answerFi}</span></p>
            {task.translation_uk && <p>{task.translation_uk}</p>}
            {view.stemCue && <p className="muted">Основа: <span lang="fi">{view.stemCue}</span></p>}
            <p><Uk text={view.explanationUk} /></p>
          </div>
          {sameMeaning.length > 0 && (
            <div className="r08-contrast" data-testid="r08-same-meaning">
              <p><strong>Те саме значення в реченнях, які ти вже писав(ла)</strong></p>
              <ul className="skill-lines" aria-label="Те саме значення в інших реченнях">
                {sameMeaning.map(c => <li key={c.n}><span lang="fi" className="learning-cue">{c.formFi}</span> <span className="muted" lang="fi">{c.promptFi}</span></li>)}
              </ul>
            </div>
          )}
          {contrast && (contrast.shown.length > 0 || contrast.waiting > 0) && (
            <div className="r08-contrast" data-testid="r08-contrast">
              <p><strong>Те саме слово — інше значення</strong></p>
              {contrast.shown.length > 0 && <ul className="skill-lines" aria-label="Те саме слово в інших значеннях">
                {contrast.shown.map(c => <li key={c.taskId}><span lang="fi" className="learning-cue">{c.formFi}</span> — {R08_CHOICE_UK[c.relation]} <span className="muted" lang="fi">{c.promptFi}</span></li>)}
              </ul>}
              {contrast.waiting > 0 && <p className="muted">{contrast.shown.length > 0 ? "І ще в" : "Це слово є ще в"} {countUk(contrast.waiting, ["завданні", "завданнях", "завданнях"])} з іншим значенням — порівняєш, коли пройдеш {contrast.waiting === 1 ? "його" : "їх"}.</p>}
            </div>
          )}
          <div className="actions"><button type="submit" className="btn">Далі: нова ситуація</button></div>
        </form>
      )}

      {view.phase === "transfer" && (
        <form onSubmit={submit} noValidate>
          <p className="prompt" lang={/[\u0400-\u04FF]/.test(view.transferPromptFi) ? "uk" : "fi"}>{view.transferPromptFi}</p>   {/* the 14 editorial drafts ask this in Ukrainian */}
          <label className="field" htmlFor="r08-transfer">Твоє речення фінською (без зразка, не оцінюється автоматично)</label>
          <textarea id="r08-transfer" className="answer" lang="fi" rows={3} maxLength={1600} value={input} onChange={e => setInput(e.target.value)} />
          <FinnishLetters target="r08-transfer" />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn" disabled={saveState === "saving"}>{saveState === "saving" ? "Зберігаю…" : "Завершити"}</button></div>
        </form>
      )}

      {view.phase === "done" && <OwnTextLook id="r08-own" texts={[session.transfer?.answer ?? ""]} />}
      {view.phase === "done" && (
        <div className="feedback" role="status" data-testid="r08-done">
          <p>{preview ? "Перегляд завершено. Нічого не збережено." : "Збережено на цьому пристрої."} {unseen ? "Нове речення, перша форма:" : "Перша форма:"} {!view.independentForm ? "з підказкою" : session.firstForm?.correct ? "правильна з першої спроби" : "ще не та"}. {task.sentence_n ? "Твоє власне" : "Нове"} речення — без автоматичної оцінки.</p>
          {learner && saveState === "saved" && saving!.snapshot.state.cards[task.id] && (
            <p data-testid="r08-next-review">Наступне повторення цього завдання — {whenUk(saving!.snapshot.state.cards[task.id]!.due, localDate())}{returnsNew ? ", з іншим словом" : ""}, без підказки{session.firstForm?.correct === false ? ": першу форму ще не знайдено самостійно" : ""}.</p>)}
          <div className="actions">
            {learner && saving!.onNext && <button type="button" className="btn" onClick={saving!.onNext}>Наступне завдання</button>}
            <button type="button" className={learner && saving!.onNext ? "btn secondary" : "btn"} onClick={onExit}>До списку</button>
          </div>
        </div>
      )}
    </section>
  );
}
