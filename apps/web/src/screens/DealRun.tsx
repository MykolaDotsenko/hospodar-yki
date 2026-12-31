import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { advanceDeal, completeDeal, createDeal, dealDraft, dealEnd, dealElsewhere, dealNode, dealNotes, dealOf, dealOutcomes, dealResult, discoveryModeNow, checkSeen, discoveryStatus, localDate, restoreDealDraft,
  EMPTY_DEAL_INPUT, type CallDid, type CallWay, type Deal, type DealEvent, type DealInput, type DealMode, type DealResult, type DealSession, type DealSet, type FactFate, type LearnerState } from "@hospodar/domain";
import { DEAL_FRAMES, dealLine, dealSets } from "../content/deals.ts";
import { places } from "../content/places.ts";
import { voicesOfFolder } from "../content/readers.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { dealDrafts } from "../storage/practiceDrafts.ts";
import { useCallTakes } from "../ui/callTakes.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { whenUk } from "../ui/formatUk.ts";
import { Icon } from "../ui/icons.tsx";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { OWN_TAKE_CONSENT_UK } from "../ui/OwnTake.tsx";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { PassageButton } from "../ui/PassageButton.tsx";
import { startStep } from "../ui/stepStart.ts";
import { TrustNote } from "../ui/TrustNote.tsx";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { HOW, Slip } from "./BriefRun.tsx";
import { DealCard, DealElsewhere, DealFateFields, DealFateKey, DealOwn, HeardKey, useDealTalk } from "./DealTalk.tsx";
import { Uk } from "./DiscoveryScreen.tsx";
import type { R08Saving } from "./R08MissionScreen.tsx";
import { TaskKind } from "../ui/TaskKind.tsx";
import { AfterCheck, AgainNote, againUk } from "../ui/checkAgain.tsx";

const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
/** One answer of a talk is short; a longer take is cut off. */
const TURN_MAX_MS = 60_000;
const DID: readonly [CallDid, string][] = [["yes", "Так"], ["partly", "Частково"], ["no", "Ні"]];
const DID_UK: Record<CallDid, string> = { yes: "сказано все", partly: "сказано не все", no: "не сказано" };
/** Heard, the own card, and said are three results, said apart. */
const resultUk = (r: DealResult) => `Почуто й записано правильно: ${r.notes.right} з ${r.notes.of}. Доля твоїх умов визначена правильно: ${r.card.right} з ${r.card.of}. Сказано все, що треба, на твою думку: ${r.did.yes} з ${r.did.of}.`;
const placeUk = (s: DealSet) => places.find(p => p.id === s.place)?.title_uk ?? "";
const Voice = () => <p className="muted">{voicesOfFolder("deals", "Усіх співрозмовників озвучує один синтетичний голос; на слух записи ніхто не перевіряв.")}</p>;
const Line = ({ deal, id, about }: { deal: Deal; id: string; about: string }) => <PassageButton src={dealLine(deal, id).src} span={[0, dealLine(deal, id).seconds]} label="Послухати" about={about} />;

/** The whole talk written down: every line the partner has, and what each answer would lead to. */
function Script({ deal }: { deal: Deal }) {
  return (<>
    <ol className="call-script">
      {deal.nodes.map((n, i) => (
        <li key={n.id}>
          <p lang="fi">{n.partner_fi}</p>
          <p className="muted"><Uk text={n.partner_uk} /></p>
          <Line deal={deal} id={n.id} about={`репліка ${i + 1}`} />
          {n.ways.map(w => <p key={w.model_fi}>{w.label_uk ?? "Можлива відповідь"}: <span lang="fi">{w.model_fi}</span></p>)}
        </li>
      ))}
    </ol>
    <h3>Чим може закінчитися</h3>
    <ul className="call-script">{deal.ends.map((e, i) => <li key={e.id}><p>{e.agreed_uk}</p><p lang="fi">{e.partner_fi}</p><Line deal={deal} id={e.id} about={`закінчення ${i + 1}`} /></li>)}</ul>
  </>);
}

/** «Домовитися»: the talks by theme, or one of them open. */
export function DealScreen({ onHome, initialId, back, ...saving }: Omit<R08Saving, "onNext"> & { onHome: () => void; initialId?: string | null; back?: { label: string; go: () => void } }) {
  const { snapshot } = saving, today = localDate();
  const statusOf = (s: DealSet) => discoveryStatus(s, snapshot.state, today);
  const [open, setOpen] = useState<{ set: DealSet; mode: DealMode | null } | null>(() => {
    const set = dealSets.find(s => s.id === initialId);
    return set ? { set, mode: discoveryModeNow(statusOf(set)) } : null;
  });
  // A talk already done, once more by another way: nothing of it is recorded.
  const [again, setAgain] = useState<DealMode | null>(null);
  useSubScreen(open ? `deals:${open.set.id}${again ? `:${again}` : ""}` : "list");
  const drafts = dealDrafts.read();
  const unfinished = new Set(dealSets.filter(s => restoreDealDraft(drafts[s.id], s, snapshot.state, today)).map(s => s.id));
  const rank = (s: DealSet) => { const st = statusOf(s).state; return unfinished.has(s.id) ? 0 : st === "due" ? 1 : st === "new" ? 2 : st === "waiting" ? 3 : 4; };
  const sets = [...dealSets].sort((a, b) => rank(a) - rank(b));
  if (open) {
    const exit = back?.go ?? (() => setOpen(null)), next = sets.find(s => s.id !== open.set.id && rank(s) < 3) ?? null;
    if (again) return <DealRun key={`${open.set.id}:again:${again}`} set={open.set} mode={again} unsaved="again" onExit={() => setAgain(null)} exitLabel="До розмови" />;
    return open.mode
      ? <DealRun key={`${open.set.id}:${open.mode}`} set={open.set} mode={open.mode} onExit={exit} exitLabel={back?.label}
          saving={{ ...saving, onNext: next && !back ? () => setOpen({ set: next, mode: discoveryModeNow(statusOf(next)) }) : null }} />
      : <DealReread set={open.set} state={snapshot.state} onExit={exit} exitLabel={back?.label} onAgain={setAgain} />;
  }
  const note = (s: DealSet) => {
    const st = statusOf(s);
    if (unfinished.has(s.id)) return "незавершене — продовжиться з того самого місця";
    if (st.state === "new") return "ще не пройдено";
    const again = againUk(st, today); if (again) return again;
    if (st.state === "due") return "сьогодні: нова розмова";
    if (st.state === "waiting") return `нова розмова — ${whenUk(st.opens, today)} · переглянути ще раз`;
    return "пройдено · переглянути ще раз";
  };
  return (
    <section className="panel" data-accent="speaking" aria-labelledby="deals-list-title">
      <Eyebrow accent="speaking">Навчання · розмова</Eyebrow>
      <h1 id="deals-list-title">Домовитися</h1>
      <p>Ти знаєш те, чого не знає співрозмовник, а він – те, чого не знаєш ти. Розкажи, розпитай і вирішуй: кожне рішення змінює розмову.</p>
      <TrustNote many of={dealSets}>Програма не розпізнає, що ти кажеш, і не оцінює цього.</TrustNote>
      <ul className="choices" aria-label="Розмови за темами">
        {sets.map(s => (
          <li key={s.id}><button type="button" className="choice" data-opens={`deals:${s.id}`} onClick={() => setOpen({ set: s, mode: discoveryModeNow(statusOf(s)) })}>
            <span>{s.title_uk}</span>
            <span className="choice-uk">{placeUk(s)}</span>
            <small>{s.level} · {note(s)}</small>
          </button></li>
        ))}
      </ul>
      <Voice />
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

/** A set between its two talks and after them: the talks met, written down with every way; the second only once it was held. */
function DealReread({ set, state, onExit, exitLabel = "До списку", onAgain }: { set: DealSet; state: LearnerState; onExit: () => void; exitLabel?: string; onAgain: (mode: DealMode) => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const status = discoveryStatus(set, state), o = dealOutcomes(set.id, state.attempts);
  const part = (deal: Deal, r: DealResult | null, mode: DealMode) => (<>
    {r && <p>{resultUk(r)}</p>}
    <p><Uk text={deal.situation_uk} /></p>
    <DealCard deal={deal} level={3} />
    <div className="actions"><button type="button" className="btn secondary" onClick={() => onAgain(mode)}>Провести розмову інакше</button></div>
    <p className="muted">Для вправи: ця спроба не записується.</p>
    <details className="why"><summary>Уся розмова з усіма рішеннями</summary><Script deal={deal} /></details>
  </>);
  return (
    <section className="panel" aria-labelledby="deal-read-title">
      <p className="eyebrow">Навчання · домовитися</p>
      <h1 id="deal-read-title" ref={heading} tabIndex={-1}>{set.title_uk}</h1>
      <AgainNote status={status} />
      {status.state === "waiting" && !status.again && <p className="feedback" role="status">Нова розмова на цю тему — {whenUk(status.opens, localDate())}.</p>}
      {part(set.talk, o.run, "discover")}
      {checkSeen(status) && <><h2>Друга розмова: {set.delayed_check.talk.title_uk}</h2>{part(set.delayed_check.talk, o.check, "check")}</>}
      <Voice />
      <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button></div>
    </section>
  );
}

/**
 * One talk with an own card. `unsaved`: a reviewer looks at it, or the learner tries another way through a talk already done;
 * nothing is persisted then. Otherwise the run is saved at its end.
 */
export function DealRun({ set, mode, unsaved = null, onExit, exitLabel = "До списку", saving }: { set: DealSet; mode: DealMode; unsaved?: "reviewer" | "again" | null; onExit: () => void; exitLabel?: string; saving?: R08Saving }) {
  const learner = !unsaved && !!saving;
  const deal = dealOf(set, mode), check = mode === "check";
  const reviews = saving?.snapshot.state.cards[set.id]?.reviews ?? 0;
  const [kept] = useState(() => (learner ? restoreDealDraft(dealDrafts.read()[set.id], set, saving!.snapshot.state) : null));
  const [session, setSession] = useState<DealSession>(() => kept?.session ?? createDeal(deal));
  const [events, setEvents] = useState<DealEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState<DealInput>(() => kept?.draft.input ?? EMPTY_DEAL_INPUT);
  const [way, setWay] = useState<CallWay>("aloud");
  const [consent, setConsent] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [savedDue, setSavedDue] = useState<string | null>(null);
  const busy = useRef(false), heading = useRef<HTMLHeadingElement>(null);
  const own = useCallTakes(TURN_MAX_MS);
  const phase = session.phase, talking = phase === "talk" || phase === "way" || phase === "close";
  useLayoutEffect(() => { startStep(heading.current); }, [talking ? "talk" : phase]);
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = dealDraft(set, mode, reviews, events, input);
      if (d) dealDrafts.write(set.id, d); else dealDrafts.clear(set.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершену розмову: після перезавантаження вона почнеться заново."); }
  }, [events, input]);

  const act = (ev: DealEvent) => { setError(null); setSession(s => advanceDeal(s, deal, ev)); setEvents(e => [...e, ev]); setInput(EMPTY_DEAL_INPUT); };
  async function mic() { if (consent && own.mic !== "on") { setAsking(true); await own.open(); setAsking(false); } }
  const consentBox = own.supported && <label className="radio"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> <span>{OWN_TAKE_CONSENT_UK}</span></label>;
  const talk = useDealTalk({ deal, talk: session, send: act, text: input.text, onText: text => setInput(x => ({ ...x, text })), own, heading,
    resume: { box: consentBox, busy: asking, go: () => void begin() } });
  async function begin() {
    if (asking) return;
    if (phase === "ready" ? way === "aloud" : session.way === "aloud") await mic();
    if (phase === "ready") act({ type: "BEGIN", way });
    talk.start();
  }
  /** The last step of a run: a learner's run is saved first and shown as saved only after an exact readback. */
  async function finish() {
    const ev: DealEvent = { type: "CONTINUE" }, done = advanceDeal(session, deal, ev);
    if (!learner) { setSession(done); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    const { repository, snapshot, onSaved } = saving!;
    try {
      const next = completeDeal(snapshot.state, done, set, mode);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      setSavedDue(verified.state.cards[set.id]?.due ?? null);
      onSaved(verified); setSession(done); setEvents(x => [...x, ev]); setSaveState("saved");
      try { dealDrafts.clear(set.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Написане залишилося на екрані. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }
  const asked = talking || phase === "ready" ? [] : dealNotes(deal, session.said, session.at);
  const put = <K extends "notes" | "card" | "did">(key: K, i: number, value: DealInput[K][number]) => setInput(x => { const list = [...x[key]] as DealInput[K][number][]; while (list.length < i) list.push(""); list[i] = value; return { ...x, [key]: list }; });
  function submitNotes(e: FormEvent) {
    e.preventDefault();
    const right = session.notes?.right;
    act(right ? { type: "NOTES_AGAIN", answers: right.map((ok, i) => ok ? null : input.notes[i] ?? "") } : { type: "NOTES", answers: asked.map((_, i) => input.notes[i] ?? "") });
  }
  function submitCard(e: FormEvent) {
    e.preventDefault();
    if (deal.card.some((_, i) => !input.card[i])) { setError("Познач кожен рядок картки."); return; }
    act({ type: "CARD", fates: input.card as FactFate[] });
  }
  function submitLook(e: FormEvent) {
    e.preventDefault();
    if (session.said.some((_, i) => !input.did[i])) { setError("Познач кожну відповідь: так, частково чи ні."); return; }
    act({ type: "LOOK", did: input.did as CallDid[] });
  }

  const notes = session.notes, again = phase === "notesAgain", heard = !notes?.right.includes(false), repaired = !!notes?.againRight && !notes.againRight.includes(false);
  const title = { ready: deal.title_uk, talk: deal.title_uk, way: deal.title_uk, close: deal.title_uk, notes: "Що ти почув(ла)?", notesAgain: "Послухай ці місця ще раз", card: "Що сталося з твоїми умовами?", look: "Твої відповіді", models: "Можливі відповіді", done: "Готово" }[phase];
  const written = session.way === "written";
  const problemText = error && <p className="feedback error" role="alert">{error}</p>;
  const noteField = (i: number) => {
    const { note: n, at } = asked[i]!;
    return (
      <div className={again ? "brief-again" : undefined} key={n.prompt_fi}>
        <label className="field" htmlFor={`deal-n${i}`}><span lang="fi">{n.prompt_fi}</span></label>
        {again && <>
          {notes!.first[i] && <p>Твоя відповідь: <span lang="fi">{notes!.first[i]}</span></p>}
          <Slip detail={n} written={notes!.first[i]!} />
          <PassageButton src={dealLine(deal, at).src} span={[0, dealLine(deal, at).seconds]} label="Послухати цю репліку" about={n.prompt_fi} />
        </>}
        <input id={`deal-n${i}`} className="answer brief-field" lang="fi" inputMode={HOW[n.kind].mode} aria-describedby={`deal-h${i}`} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={60} value={input.notes[i] ?? ""} onChange={e => put("notes", i, e.target.value)} />
        <p className="muted brief-how" id={`deal-h${i}`}>{n.kind === "word" ? "коротко, фінською" : HOW[n.kind].uk}</p>
        {n.kind === "word" && <FinnishLetters target={`deal-n${i}`} />}
      </div>
    );
  };
  const end = dealEnd(deal, session.at), elsewhere = phase === "models" ? dealElsewhere(session, deal) : [];

  return (
    <section className="panel" aria-labelledby="deal-title">
      {unsaved === "reviewer" && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow"><span>{phase === "talk" || phase === "way" ? `Домовитися · відповідь\u00a0${session.said.length + 1}` : "Навчання · домовитися"}</span></p>
      <h1 id="deal-title" ref={heading} tabIndex={-1}>{title}</h1>
      <TaskKind id={set.id} answered={phase === "done"} />
      {unsaved === "again" && phase === "ready" && <p className="feedback" role="status">Та сама розмова для вправи. Виріши інакше; ця спроба не записується.</p>}
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершену розмову відновлено з цього пристрою — з того самого місця. Записи голосу не зберігаються, тож їх уже немає.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}
      {talk.player}

      {phase === "ready" && (<>
        <p><Uk text={deal.situation_uk} /></p>
        <p><strong>Мета:</strong> {deal.goal_uk}</p>
        <DealCard deal={deal} />
        <p>Співрозмовник цього не знає. Якщо щось не підходить, скажи про це сам(а).</p>
        {!check && <details className="why"><summary>Фрази, щоб домовитися</summary><ul className="skill-lines">{DEAL_FRAMES.map(f => <li key={f.fi}><p lang="fi">{f.fi}</p><p className="muted">{f.uk}</p></li>)}</ul></details>}
        <fieldset className="choices-set"><legend>Як відповідати</legend>
          <label className="radio"><input type="radio" name="deal-way" checked={way === "aloud"} onChange={() => setWay("aloud")} /> <span>Уголос, як у справжній розмові</span></label>
          <label className="radio"><input type="radio" name="deal-way" checked={way === "written"} onChange={() => setWay("written")} /> <span>Письмово</span></label>
        </fieldset>
        {way === "aloud" && consentBox}
        <p className="muted">Реплік на екрані не видно, але можна попросити повторити.{check ? " Це нова розмова, тому готових фраз немає." : ""}</p>
        <div className="actions"><button type="button" className="btn" disabled={asking} onClick={() => void begin()}><Icon name="speaking" /> Почати розмову</button></div>
        <Voice />
      </>)}

      {talking && talk.view}

      {(phase === "notes" || again) && (
        <form onSubmit={submitNotes} noValidate>
          <p>{again ? `${notes!.right.includes(true) ? "Решта правильно. " : ""}Ось репліки, де це сказано. Рахується лише перша спроба.` : "Запиши з пам'яті. Що не запам'яталося, лиши порожнім."}</p>
          {asked.map((_, i) => again && notes!.right[i] ? null : noteField(i))}
          <div className="actions">
            <button type="submit" className="btn">{again ? "Перевірити ще раз" : "Перевірити"}</button>
            {again && <button type="button" className="btn secondary" onClick={() => act({ type: "SKIP_AGAIN" })}>Показати відповіді</button>}
          </div>
        </form>
      )}

      {phase === "card" && (
        <form onSubmit={submitCard} noValidate>
          <p>Порівняй те, на чому ви зупинилися, зі своєю карткою. Поступитися – теж рішення. Головне – помітити це.</p>
          <DealFateFields deal={deal} value={input.card} onPut={(i, x) => put("card", i, x)} />
          {problemText}
          <div className="actions"><button type="submit" className="btn">Перевірити</button></div>
        </form>
      )}

      {phase === "look" && (
        <form onSubmit={submitLook} noValidate>
          <p className="deal-end"><strong>Підсумок:</strong> {end!.agreed_uk}</p>
          <h2>Твої умови</h2>
          <DealFateKey deal={deal} said={session.said} first={session.card!.first} right={session.card!.right} />
          <h2>Що ти почув(ла)</h2>
          {repaired && <p className="feedback" role="status">З другого разу все правильно. У підсумку рахується лише перша спроба.</p>}
          {heard && <p className="feedback" role="status">Усе записано правильно.</p>}
          <HeardKey asked={asked.map(a => a.note)} first={notes!.first} right={notes!.right} />
          <h2>Що сказано у відповідь</h2>
          <p>{written ? "Перечитай" : "Послухай"} себе й дай відповідь на питання під кожною реплікою. Приклади будуть після цього.</p>
          <ol className="call-script">
            {session.said.map((x, i) => {
              const n = dealNode(deal, x.node)!;
              return (
                <li key={n.id}>
                  <p lang="fi">{n.partner_fi}</p>
                  <p className="muted"><Uk text={n.partner_uk} /></p>
                  <DealOwn text={x.text} take={own.takes[i]} turn={i} way={session.way} />
                  <fieldset className="choices-set call-did"><legend>{n.check_uk}</legend>
                    {DID.map(([d, label]) => <label key={d} className="radio"><input type="radio" name={`deal-did-${i}`} checked={input.did[i] === d} onChange={() => put("did", i, d)} /> <span>{label}</span></label>)}
                  </fieldset>
                </li>
              );
            })}
          </ol>
          {problemText}
          <div className="actions"><button type="submit" className="btn">Показати приклади</button></div>
        </form>
      )}

      {phase === "models" && (<>
        <p>Це лише один із можливих варіантів. Візьми з нього фразу, якої тобі бракувало, і скажи її вголос.</p>
        <ol className="call-script">
          {session.said.map((x, i) => {
            const n = dealNode(deal, x.node)!;
            return (
              <li key={n.id}>
                <p lang="fi">{n.partner_fi}</p>
                <DealOwn text={x.text} take={own.takes[i]} turn={i} way={session.way} />
                <p className="muted">На твою думку: {DID_UK[session.did![i]!]}.</p>
                <p>Можлива відповідь: <strong lang="fi">{n.ways[x.way]!.model_fi}</strong></p>
              </li>
            );
          })}
        </ol>
        <DealElsewhere ways={elsewhere} />
        {written && <OwnTextLook id="deal-look" texts={[session.said.map(s => s.text).filter(Boolean).join("\n")]} spoken />}
        {problemText}
        <div className="actions"><button type="button" className="btn" disabled={saveState === "saving"} onClick={() => void finish()}>{saveState === "saving" ? "Зберігаю…" : "Завершити"}</button></div>
      </>)}

      {phase === "done" && (<>
        <div className="feedback" role="status" data-testid="deal-done">
          <p>{unsaved === "reviewer" ? "Перегляд завершено. Нічого не збережено." : unsaved ? "Ця спроба не записується." : "Збережено на цьому пристрої."}</p>
          <p>{end!.agreed_uk}</p>
          <p>{resultUk(dealResult(session, deal))}</p>
          {learner && !check && savedDue && <p>{whenUk(savedDue, localDate()).replace(/^./u, c => c.toLocaleUpperCase("uk"))} — нова розмова на цю тему, з іншими умовами.</p>}
          {learner && check && <AfterCheck id={set.id} state={saving?.snapshot.state} done="Цю тему завершено." />}
        </div>
        <div className="actions">
          {learner && saving!.onNext && <button type="button" className="btn" onClick={saving!.onNext}>Наступна розмова</button>}
          <button type="button" className={learner && saving!.onNext ? "btn secondary" : "btn"} onClick={onExit}>{exitLabel}</button>
        </div>
      </>)}
    </section>
  );
}
