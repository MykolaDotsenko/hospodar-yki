import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { advanceDiscovery, completeDiscovery, createDiscovery, discoveryDraft, discoveryGap, discoveryModeNow, discoveryOutcomes, checkSeen, discoveryStatus,
  localDate, restoreDiscoveryDraft, type DiscoveryEvent, type DiscoveryExample, type DiscoveryGap, type DiscoveryMode, type DiscoverySession,
  type DiscoverySet, type DiscoveryStatus, type LearnerState } from "@hospodar/domain";
import { discoverySets, DISCOVERY_SOURCE_UK } from "../content/corpusDiscovery.ts";
import { missionTitle, pictureMissions } from "../content/pictureMissions.ts";
import type { LearnerRepository } from "../storage/learnerRepository.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { discoveryDrafts } from "../storage/practiceDrafts.ts";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { SpokenForms } from "../ui/SpokenForms.tsx";
import { countUk, whenUk } from "../ui/formatUk.ts";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { startStep } from "../ui/stepStart.ts";
import { AfterCheck, AgainNote, againUk } from "../ui/checkAgain.tsx";

type Snap = { state: LearnerState; revision: number };
export interface DiscoverySaving { repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onNext: (() => void) | null; onMission?: (id: string) => void }
const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");

/**
 * Ukrainian copy of a set (rule, title, focus, options, task) quotes Finnish forms unquoted: «kauppa → kaupan → kaupasta»,
 * «Täällä ei ole kauppaa.», «-sta/-stä». In this bank every Latin-script run is Finnish, so each one is marked `lang="fi"`
 * (WCAG 2.2 SC 3.1.2): a screen reader reads it with a Finnish voice, not as Ukrainian.
 */
const FI_RUN = /-?[A-Za-zÄÖÅäöå][A-Za-zÄÖÅäöå-]*(?:[ ,.!?…/]+-?[A-Za-zÄÖÅäöå][A-Za-zÄÖÅäöå-]*)*[.!?…]?/gu;
export function discoveryParts(text: string): Array<{ text: string; fi: boolean }> {
  const out: Array<{ text: string; fi: boolean }> = [];
  let last = 0;
  for (const m of text.matchAll(FI_RUN)) {
    if (m.index! > last) out.push({ text: text.slice(last, m.index), fi: false });
    out.push({ text: m[0], fi: true });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), fi: false });
  return out;
}
export function Uk({ text }: { text: string }) {
  return <>{discoveryParts(text).map((p, i) => p.fi ? <span key={i} lang="fi" className={p.text.startsWith("-") ? "fi-affix" : undefined}>{p.text}</span> : <span key={i}>{p.text}</span>)}</>;
}

/** A sentence with its highlighted form (the form is marked by more than colour: bold + underline, A11Y). */
export function Highlighted({ text, target }: { text: string; target: string }) {
  const at = text.search(new RegExp(`(?<![\\p{L}])${target}(?![\\p{L}])`, "u"));
  if (at < 0) return <>{text}</>;
  return <>{text.slice(0, at)}<mark className="discovery-target">{text.slice(at, at + target.length)}</mark>{text.slice(at + target.length)}</>;
}
/** `bare` (spoken Finnish, before the own answer): the sentences alone — their translation would answer the question. */
function Examples({ examples, bare = false }: { examples: readonly DiscoveryExample[]; bare?: boolean }) {
  return (
    <ol className="discovery-examples" aria-label="Речення з корпусу">
      {examples.map(e => (
        <li key={e.source_id}><p lang="fi"><Highlighted text={e.text_fi} target={e.target_fi} /></p>
          {!bare && e.standard_fi && <p>Стандартною: <span lang="fi">{e.standard_fi}</span></p>}
          {!bare && <p className="muted">{e.gloss_uk}</p>}</li>
      ))}
    </ol>
  );
}
/** The gap sentence with the key in its place (after the first answer only). */
const filled = (g: DiscoveryGap) => g.prompt_fi.replace(/___(?: \([^)]*\))?/u, "\u0000");   // a word-form gap names its lemma; a collocation gap does not
function KeySentence({ gap, lead }: { gap: DiscoveryGap; lead?: string }) {
  const [before, after] = filled(gap).split("\u0000");
  return <p>{lead && `${lead} `}<span lang="fi">{before}<mark className="discovery-target">{gap.answer_fi}</mark>{after}</span></p>;
}

/** The real colloquial sentence of a spoken/written gap. */
function Spoken({ gap }: { gap: DiscoveryGap }) {
  return gap.spoken_fi ? <p>Кажуть: <span lang="fi"><Highlighted text={gap.spoken_fi} target={gap.lemma_fi} /></span></p> : null;
}

/** The kinds of set: word forms (guided-corpus-discovery), verb + noun collocations (corpus-collocation-noticing), spoken and written Finnish (kirja-puhe). */
const GROUPS = [
  { kind: "form", title: "Форма слова", note: "Чому слово в реченні має саме таку форму." },
  { kind: "verb", title: "Форма дієслова", note: "Хто діє, чи вже сталося, чому друге дієслово має таке закінчення." },
  { kind: "collocation", title: "Сталі звороти: яке дієслово?", note: "Звороти, де українське дієслово підказує не те фінське: «прийняти рішення» — не ottaa." },
  { kind: "register", title: "Як говорять — і як пишуть", note: "Так говорять у розмові й пишуть друзям. Спершу зрозумій сказане, потім напиши те саме стандартною мовою, як в офіційному листі." },
] as const;
const kindOf = (s: DiscoverySet) => s.kind ?? "form";

/**
 * «Відкрий правило сам(а)» (guided-corpus-discovery): four real sentences → own hypothesis (frozen) → rule → a new
 * sentence (first answer frozen) → key → own sentence (ungraded); 7 days later a check on another sentence before any
 * example. Rows: unfinished, check due, new, check waiting, done.
 */
export function DiscoveryScreen({ repository, snapshot, onSaved, onHome, initialId, onMission, back }: { repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void;
  onHome: () => void; initialId?: string | null; onMission?: (id: string) => void;
  /** Opened as a step of «Курс за темами»: finishing or leaving the set goes back to the unit. */ back?: { label: string; go: () => void } }) {
  const today = localDate();
  const statusOf = (s: DiscoverySet) => discoveryStatus(s, snapshot.state, today);
  // The run keeps the mode it was opened in: saving it changes the set's status, but the learner still sees its end.
  const runOf = (x: DiscoverySet | undefined | null) => { const m = x ? discoveryModeNow(discoveryStatus(x, snapshot.state, today)) : null; return x && m ? { set: x, mode: m } : null; };
  const [open, setOpen] = useState<{ set: DiscoverySet; mode: DiscoveryMode } | null>(() => runOf(discoverySets.find(x => x.id === initialId)));
  const [reread, setReread] = useState<DiscoverySet | null>(() => { const x = back ? discoverySets.find(s => s.id === initialId) : null; return x && !runOf(x) ? x : null; });
  const [lastKind, setLastKind] = useState<string | null>(() => { const x = discoverySets.find(s => s.id === initialId); return x ? kindOf(x) : null; });
  useSubScreen(open ? `discovery:${open.set.id}` : reread ? `discovery-read:${reread.id}` : "list");
  const stored = discoveryDrafts.read();
  const unfinished = new Set(discoverySets.filter(s => restoreDiscoveryDraft(stored[s.id], s, snapshot.state, today)).map(s => s.id));
  const rank = (s: DiscoverySet) => {
    if (unfinished.has(s.id)) return 0;
    return ({ due: 1, new: 2, waiting: 3, done: 4 } as const)[statusOf(s).state];
  };
  const ordered = [...discoverySets].sort((a, b) => rank(a) - rank(b));
  if (open) {
    const left = ordered.filter(s => s.id !== open.set.id && rank(s) < 3);
    const next = left.find(s => rank(s) < 2) ?? left.find(s => kindOf(s) === kindOf(open.set)) ?? left[0] ?? null;   // a due check first, then the same group
    return <DiscoveryRun key={`${open.set.id}:${open.mode}`} set={open.set} mode={open.mode} preview={false} onExit={back?.go ?? (() => setOpen(null))} exitLabel={back?.label}
      saving={{ repository, snapshot, onSaved, onMission: back ? undefined : onMission, onNext: next && !back ? () => { setLastKind(kindOf(next)); setOpen(runOf(next)); } : null }} />;
  }
  if (reread) return <Reread set={reread} status={statusOf(reread)} state={snapshot.state} onExit={back?.go ?? (() => setReread(null))} exitLabel={back?.label} />;
  // One group at a time: the one the learner came back from, else the first with something new; a group with a check due or an unfinished set is always open.
  const waiting = ordered.filter(s => rank(s) < 2).map(kindOf);
  const opened = new Set(lastKind ? [lastKind, ...waiting] : waiting.length > 0 ? waiting : [kindOf(ordered.find(s => rank(s) === 2) ?? ordered[0]!)]);
  const tally = (of: readonly DiscoverySet[]) => {
    const due = of.filter(s => statusOf(s).state === "due").length, done = of.filter(s => statusOf(s).state === "done").length;
    return `${due > 0 ? ` · перевірка сьогодні: ${due}` : ""}${done > 0 ? ` · пройдено ${done}` : ""}`;
  };
  const note = (s: DiscoverySet, st: DiscoveryStatus) => {
    if (unfinished.has(s.id)) return "незавершене — продовжиться з того самого кроку";
    if (st.state === "new") return "ще не пройдено";
    const again = againUk(st, today); if (again) return again;
    if (st.state === "due") return "перевірка сьогодні: нове речення, без прикладів";
    if (st.state === "waiting") return `перевірка на новому реченні — ${whenUk(st.opens, today)}`;
    const o = discoveryOutcomes(s.id, snapshot.state.attempts);
    return o.check === null ? "пройдено" : `пройдено · через тиждень: ${o.check ? "з першої спроби" : "ще не та форма"}`;
  };
  return (
    <section className="panel" data-accent="grammar" aria-labelledby="discovery-list-title">
      <Eyebrow accent="grammar">Навчання · граматика</Eyebrow>
      <h1 id="discovery-list-title">Відкрий правило сам(а)</h1>
      <p>Чотири справжні фінські речення. Спершу сам(а) здогадуєшся, що в них спільного, — потім правило, нове речення і твоє власне. Через 7 днів — перевірка на іншому реченні, ще до прикладів.</p>
      <TrustNote many of={discoverySets}>Твоє речення не оцінюється автоматично.</TrustNote>
      {GROUPS.map(g => { const of = ordered.filter(s => kindOf(s) === g.kind); return of.length === 0 ? null : (
      <details key={g.kind} className="part-rest" open={opened.has(g.kind)} data-testid={`discovery-${g.kind}`}>
      <summary><span>{g.title} · {countUk(of.length, ["набір", "набори", "наборів"])}{tally(of)}</span></summary>
      <p className="muted">{g.note}</p>
      <ul className="choices" aria-label={g.title}>
        {of.map(s => {
          const st = statusOf(s);
          const runs = unfinished.has(s.id) || discoveryModeNow(st) !== null;
          return (
            <li key={s.id}><button type="button" className="choice" data-opens={`discovery:${s.id}`} onClick={() => { setLastKind(g.kind); if (runs) setOpen(runOf(s)); else setReread(s); }}>
              <span><Uk text={s.title_uk} /></span>
              {(st.state === "waiting" || st.state === "done") && <span className="choice-uk"><Uk text={s.focus_uk} /></span>}   {/* the focus names the rule: not before the own hypothesis, nor before the check */}
              <small>{note(s, st)}{runs ? "" : " · переглянути речення і правило"}</small>
            </button></li>
          );
        })}
      </ul>
      </details>); })}
      <p className="muted">{DISCOVERY_SOURCE_UK}</p>
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

/** A set between its runs: the examples and the rule; the check sentence only once the check was answered. */
function Reread({ set, status, state, onExit, exitLabel = "До списку" }: { set: DiscoverySet; status: DiscoveryStatus; state: LearnerState; onExit: () => void; exitLabel?: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const o = discoveryOutcomes(set.id, state.attempts);
  return (
    <section className="panel" aria-labelledby="discovery-read-title">
      <p className="eyebrow">Навчання · відкрий правило сам(а)</p>
      <h1 id="discovery-read-title" ref={heading} tabIndex={-1}><Uk text={set.title_uk} /></h1>
      <AgainNote status={status} />
      {status.state === "waiting" && !status.again && <p className="feedback" role="status">Перевірка на новому реченні — {whenUk(status.opens, localDate())}. Її речення тут не показано.</p>}
      <Examples examples={set.examples} />
      <h2>Правило</h2>
      <p className="discovery-rule"><Uk text={set.rule_uk} /></p>
      <h2>Речення, які ти заповнював(ла)</h2>
      <ul className="skill-lines">
        <li><Spoken gap={set.new_situation} /><KeySentence gap={set.new_situation} lead={set.kind === "register" ? "Пишуть:" : undefined} />{o.first !== null && <p className="muted">Перша відповідь: {o.first ? "правильна" : "ще не та"}</p>}</li>
        {checkSeen(status) && <li><Spoken gap={set.delayed_check} /><KeySentence gap={set.delayed_check} lead={set.kind === "register" ? "Пишуть:" : undefined} />{o.check !== null && <p className="muted">Через тиждень: {o.check ? "правильна з першої спроби" : "ще не та"}</p>}</li>}
      </ul>
      <p className="muted">{DISCOVERY_SOURCE_UK}</p>
      <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button></div>
    </section>
  );
}

/** One run of a set. In `preview` (reviewer) nothing is persisted; a learner run is saved at its end. */
export function DiscoveryRun({ set, mode, preview, onExit, exitLabel = "До списку", saving }: { set: DiscoverySet; mode: DiscoveryMode; preview: boolean; onExit: () => void; exitLabel?: string; saving?: DiscoverySaving }) {
  const learner = !preview && !!saving;
  const reviews = saving?.snapshot.state.cards[set.id]?.reviews ?? 0;
  // COG-11: an unfinished learner run continues where it was left; the replay keeps every first answer as it was.
  const [kept] = useState(() => (learner ? restoreDiscoveryDraft(discoveryDrafts.read()[set.id], set, saving!.snapshot.state) : null));
  const [session, setSession] = useState<DiscoverySession>(() => kept?.session ?? createDiscovery(set, mode, { reviewerPreview: preview }));
  const [events, setEvents] = useState<DiscoveryEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState(kept?.draft.value ?? "");
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [savedDue, setSavedDue] = useState<string | null>(null);
  const busy = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const gap = discoveryGap(set, session.mode);
  const check = session.mode === "check";
  const register = set.kind === "register";
  const heard = (set.heard_in ?? []).flatMap(id => pictureMissions.find(m => m.lesson.lesson_id === id) ?? []);
  useLayoutEffect(() => { startStep(heading.current); }, [session.phase]);
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = discoveryDraft(set, session.mode, reviews, events, input);
      if (d) discoveryDrafts.write(set.id, d); else discoveryDrafts.clear(set.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершене завдання: після перезавантаження воно почнеться заново."); }
  }, [events, input]);

  const act = (ev: DiscoveryEvent) => {
    setError(null);
    try { setSession(advanceDiscovery(session, set, ev)); setEvents(e => [...e, ev]); setInput(""); }
    catch { setError("Спершу дай відповідь."); }
  };
  async function finish() {
    const ev: DiscoveryEvent = { type: "SUBMIT_TRANSFER", answer: input };
    let done: DiscoverySession;
    try { done = advanceDiscovery(session, set, ev); }
    catch { setError("Спершу напиши речення."); return; }
    if (!learner) { setSession(done); setInput(""); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    const { repository, snapshot, onSaved } = saving!;
    try {
      const next = completeDiscovery(snapshot.state, done, set);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();                          // success only after a fresh, exact readback
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      setSavedDue(verified.state.cards[set.id]?.due ?? null);
      onSaved(verified); setSession(done); setEvents(e => [...e, ev]); setInput(""); setSaveState("saved");
      try { discoveryDrafts.clear(set.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Твоє речення залишилося в полі. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (session.phase === "gap") act({ type: "SUBMIT_GAP", answer: input });
    else if (session.phase === "repair") act(input.trim() ? { type: "SUBMIT_REPAIR", answer: input } : { type: "SKIP_REPAIR" });
    else if (session.phase === "transfer") void finish();
  };
  const title = { hypothesis: register ? "Що тут кажуть?" : "Що спільного?", rule: "Правило", gap: check ? "Перевірка через тиждень" : "Нове речення",
    repair: "Спробуй виправити сам(а)", feedback: "Що вийшло", transfer: "Твоє речення", done: "Готово" }[session.phase];
  const today = localDate();

  return (
    <section className="panel" aria-labelledby="discovery-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow"><span>Навчання · {check ? "перевірка через тиждень" : <Uk text={set.title_uk} />}</span></p>{/* one flex item: a long title wraps as a line, not as a second column */}
      <h1 id="discovery-title" ref={heading} tabIndex={-1}>{title}</h1>
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене завдання відновлено з цього пристрою — з того самого кроку; дані відповіді не змінюються.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {session.phase === "hypothesis" && (
        <>
          <p>{register ? "Це справжні розмовні речення. Переклад покажемо після твоєї відповіді." : "Прочитай речення і подивись на виділені слова."}</p>
          <Examples examples={set.examples} bare={register} />
          <fieldset className="choices-set">
            <legend><Uk text={set.hypothesis.question_uk} /></legend>
            {set.hypothesis.options_uk.map((o, i) => (
              <button key={o} type="button" className="choice" onClick={() => act({ type: "CHOOSE_HYPOTHESIS", index: i })}><span className="choice-plain"><Uk text={o} /></span></button>
            ))}
            <button type="button" className="choice" onClick={() => act({ type: "CHOOSE_HYPOTHESIS", index: null })}><span className="choice-plain">Не знаю — покажи правило</span></button>
          </fieldset>
          <p className="muted">Відповідь не можна буде змінити. Правило покажемо одразу після неї.</p>
        </>
      )}

      {session.phase === "rule" && (
        <>
          <div className="feedback" role="status">
            <p><strong>Твоя здогадка:</strong> {session.hypothesis?.correct === null ? "ти попросив(ла) правило — це теж чесний шлях" : session.hypothesis?.correct ? "так, саме це" : "інша — порівняй її з правилом і прикладами"}.</p>
            <p className="discovery-rule"><Uk text={set.rule_uk} /></p>
          </div>
          <Examples examples={set.examples} />
          <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>Далі: нове речення</button></div>
        </>
      )}

      {session.phase === "gap" && (
        <form onSubmit={submit} noValidate>
          {check && <p>Речення до правила, яке ти вже відкривав(ла). Спершу твоя відповідь — приклади й правило потім.</p>}
          <Spoken gap={gap} />
          <p className="prompt" lang="fi">{gap.prompt_fi}</p>
          {gap.choices_fi ? (
            <fieldset className="choices-set">
              <legend>Яке дієслово фіни вживають тут разом зі словом <span lang="fi">«{gap.lemma_fi}»</span>?</legend>
              {gap.choices_fi.map(c => (
                <label key={c} className="radio"><input type="radio" name="discovery-choice" value={c} checked={input === c} onChange={() => setInput(c)} /> <span lang="fi">{c}</span></label>
              ))}
            </fieldset>
          ) : (
            <>
              <label className="field" htmlFor="discovery-input">{register ? "Впиши стандартну форму замість" : "Впиши форму слова"} <span lang="fi">«{gap.lemma_fi}»</span></label>
              <input id="discovery-input" className="answer" lang="fi" autoComplete="off" autoCapitalize="none" spellCheck={false} value={input} onChange={e => setInput(e.target.value)} />
              <FinnishLetters target="discovery-input" />
            </>
          )}
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn" disabled={!!gap.choices_fi && !input}>Перевірити</button></div>
        </form>
      )}

      {session.phase === "repair" && (
        <form onSubmit={submit} noValidate>
          <Spoken gap={gap} />
          <p className="prompt" lang="fi">{gap.prompt_fi}</p>
          <div className="feedback warn" role="status">
            <p>Ще не та форма. Правильну покажемо після цієї спроби.</p>
            <p className="discovery-rule"><Uk text={set.rule_uk} /></p>
          </div>
          {check && <Examples examples={set.examples} />}
          <label className="field" htmlFor="discovery-repair">{register ? "Ще раз стандартна форма замість" : "Ще раз форма слова"} <span lang="fi">«{gap.lemma_fi}»</span> (необов'язково, не оцінюється)</label>
          <input id="discovery-repair" className="answer" lang="fi" autoComplete="off" autoCapitalize="none" spellCheck={false} value={input} onChange={e => setInput(e.target.value)} />
          <FinnishLetters target="discovery-repair" />
          <div className="actions"><button type="submit" className="btn">{input.trim() ? "Перевірити ще раз" : "Показати правильну форму"}</button></div>
        </form>
      )}

      {session.phase === "feedback" && (
        <>
          <div className="feedback" role="status">
            <p><strong>{check ? "Відповідь через тиждень" : "Перша відповідь"}:</strong> {session.first?.correct ? "правильна з першої спроби" : "ще не та"}.</p>
            {gap.choices_fi && !session.first?.correct && <p>Ти обрав(ла) <span lang="fi">«{session.first?.answer}»</span> — фіни в цьому звороті кажуть інакше:</p>}
            {session.repair && "answer" in session.repair && <p><strong>Самовиправлення:</strong> {session.repair.correct ? "вийшло — це керована спроба, не самостійна" : "ще не та"}.</p>}
            <Spoken gap={gap} />
            <KeySentence gap={gap} lead={register ? "Пишуть:" : undefined} />
            <p className="muted">{gap.translation_uk}</p>
            {((check && session.first?.correct) || (gap.choices_fi && !session.first?.correct)) && <p className="discovery-rule"><Uk text={set.rule_uk} /></p>}
          </div>
          {check && (session.first?.correct || gap.choices_fi) && <Examples examples={set.examples} />}
          <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>Далі: твоє речення</button></div>
        </>
      )}

      {session.phase === "transfer" && (
        <form onSubmit={submit} noValidate>
          <p className="prompt"><Uk text={set.transfer_prompt_uk} /></p>
          <label className="field" htmlFor="discovery-transfer">Твоє речення фінською (без зразка, не оцінюється автоматично)</label>
          <textarea id="discovery-transfer" className="answer" lang="fi" rows={3} maxLength={1600} value={input} onChange={e => setInput(e.target.value)} />
          <FinnishLetters target="discovery-transfer" />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn" disabled={saveState === "saving"}>{saveState === "saving" ? "Зберігаю…" : "Завершити"}</button></div>
        </form>
      )}

      {session.phase === "done" && <OwnTextLook id="discovery-own" texts={[session.transfer?.answer ?? ""]} />}
      {session.phase === "done" && (
        <div className="feedback" role="status" data-testid="discovery-done">
          <p>{preview ? "Перегляд завершено. Нічого не збережено." : "Збережено на цьому пристрої."} {check ? "Відповідь через тиждень" : "Перша відповідь"}: {session.first?.correct ? "правильна з першої спроби" : "ще не та"}. Твоє речення — без автоматичної оцінки.</p>
          {register && <p>Твій текст: <span lang="fi">{session.transfer?.answer}</span></p>}
          {register && <SpokenForms text={session.transfer?.answer ?? ""} testId="discovery-spoken-left" />}
          {learner && !check && savedDue && <p data-testid="discovery-next-check">Перевірка цього правила на новому реченні — {whenUk(savedDue, today)}, ще до прикладів.</p>}
          {learner && check && <AfterCheck id={set.id} state={saving?.snapshot.state} done="Набір пройдено. Речення і правило можна переглянути зі списку." />}
          {learner && saving!.onMission && heard.length > 0 && (
            <>
              <p id="discovery-heard">Живий запис, де за сценарієм видавця є така розмовна форма, — спробуй її почути:</p>
              <ul className="choices" aria-labelledby="discovery-heard">
                {heard.map(m => <li key={m.lesson.lesson_id}><button type="button" className="choice" onClick={() => saving!.onMission!(m.lesson.lesson_id)}><span>{missionTitle(m)}</span><small>живий запис і завдання</small></button></li>)}
              </ul>
            </>
          )}
          <div className="actions">
            {learner && saving!.onNext && <button type="button" className="btn" onClick={saving!.onNext}>Наступний набір</button>}
            <button type="button" className={learner && saving!.onNext ? "btn secondary" : "btn"} onClick={onExit}>{exitLabel}</button>
          </div>
        </div>
      )}
    </section>
  );
}
