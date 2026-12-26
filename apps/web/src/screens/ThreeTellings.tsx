import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  addDiagnostic, FLUENCY_NEW_TOPIC_SECONDS, FLUENCY_ROUNDS_SECONDS, fluencyEvidence, fluencyNewTopic, fluencyNewTopicEvidence, fluencySecondsLeft,
  knownTaskIds, longestPauses, meanRun, pauseProfile, silencePerMinute, type FluencyFeel, type LearnerState, type PauseProfile, type PauseReading, type PracticeCard,
} from "@hospodar/domain";
import { practiceCards } from "../content/practice.ts";
import type { LearnerRepository } from "../storage/learnerRepository.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { durationUk } from "../ui/formatUk.ts";
import { Icon } from "../ui/icons.tsx";
import { MissingWord } from "../ui/MissingWord.tsx";
import { OWN_TAKE_CONSENT_UK, dropSound, soundUrl, useTakeRecorder } from "../ui/OwnTake.tsx";
import { decodeSpeech, wavOf } from "../ui/ownSpeech.ts";
import { PassageButton } from "../ui/PassageButton.tsx";
import { OwnSpeechText } from "../ui/OwnSpeechText.tsx";
import { startStep } from "../ui/stepStart.ts";

type Snap = { state: LearnerState; revision: number };
const FEEL_UK: Record<FluencyFeel, string> = { easier: "Легше", same: "Так само", harder: "Важче" };
const TOTAL = FLUENCY_ROUNDS_SECONDS.length, NEW_TOPIC = TOTAL;
const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
const mmss = (x: number) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, "0")}`;
const STRIP_UK = "На смужці заповнене — мовлення, порожнє — тиша.";
const oneDecimal = new Intl.NumberFormat("uk", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** One recorded round: its sound, and its pauses once counted («failed» when the browser cannot read its own recording). */
interface Take { url: string; reading: PauseReading | "failed" | null }
const profileOf = (t: Take | undefined): PauseProfile | null => t?.reading && typeof t.reading === "object" ? t.reading : null;

/** The controls under a round wait for its pauses to be counted; a browser that never answers must not keep the learner there. */
const COUNT_WITHIN_MS = 10_000;
const inTime = <T,>(work: Promise<T>) => new Promise<T>((done, fail) => {
  const t = setTimeout(() => fail(new Error("TOO_LONG")), COUNT_WITHIN_MS);
  work.then(done, fail).finally(() => clearTimeout(t));
});

/** The own recordings of the rounds: only in memory, gone with the card or with the consent. */
function useRounds() {
  const [takes, setTakes] = useState<Readonly<Record<number, Take>>>({});
  const urls = useRef(new Set<string>()), alive = useRef(true);
  const drop = (url: string) => { dropSound(url); urls.current.delete(url); };
  useEffect(() => { alive.current = true; return () => { alive.current = false; urls.current.forEach(dropSound); urls.current.clear(); }; }, []);
  async function add(round: number, url: string, sound: Blob) {
    urls.current.add(url);
    setTakes(t => ({ ...t, [round]: { url, reading: null } }));
    let read: Take;
    try {
      const speech = await inTime(decodeSpeech(sound)), reading = pauseProfile(speech.samples, speech.rate);
      if (!alive.current || !urls.current.has(url)) return;                                    // the card or the consent went meanwhile
      const wav = soundUrl(wavOf(speech));
      urls.current.add(wav); drop(url);
      read = { url: wav, reading };
    } catch { read = { url, reading: "failed" }; }
    if (alive.current) setTakes(t => t[round] ? { ...t, [round]: read } : t);
  }
  const clear = () => { [...urls.current].forEach(drop); setTakes({}); };
  return { takes, add, clear };
}

/** Speaking and silence along the telling; `scale` is the longest of the rounds shown together. The numbers beside it say the same in words. */
function Strip({ p, scale }: { p: PauseProfile; scale: number }) {
  const from = p.runs[0]!.start;
  return <svg className="pause-strip" viewBox={`0 0 ${scale} 10`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
    {p.runs.map(r => <rect key={r.start} x={r.start - from} y={0} width={r.end - r.start} height={10} />)}
  </svg>;
}
function Counted({ take, scale }: { take: Take; scale?: number }) {
  const p = profileOf(take);
  if (p) return <><Strip p={p} scale={scale ?? p.seconds} /><p className="muted">Тиша: {silencePerMinute(p)} с на хвилину. Без зупинки в середньому: {oneDecimal.format(meanRun(p))} с.</p></>;
  return <p className="muted" role={take.reading === null ? "status" : undefined}>{take.reading === null ? "Рахую паузи…" : take.reading === "too_short" ? "Запис закороткий, щоб рахувати паузи."
    : take.reading === "unclear" ? "Паузи не пораховано: запис затихий або поруч гучно. Послухати його можна." : "Паузи не пораховано: браузер не прочитав запис. Послухати його можна."}</p>;
}
/** A round just told: the own voice again and its longest stops, where a word may have been missing. */
function Heard({ take, name, compared = false }: { take: Take; name: string; /** The numbers follow in the comparison below. */ compared?: boolean }) {
  const p = profileOf(take), stops = p ? longestPauses(p) : [];
  return (<>
    <div className="audio-box">
      <audio controls preload="none" src={take.url} aria-label={`Твій запис: ${name}`} />
      {(!compared || !p) && <Counted take={take} />}
      {!compared && p && <p className="muted">{STRIP_UK}</p>}
    </div>
    {stops.length > 0 && <>
      <p>{stops.length === 1 ? "Одна довша зупинка." : "Дві найдовші зупинки."} Послухай: думка закінчилася чи бракувало слова?</p>
      <ul className="skill-lines stops">{stops.map(s => <li key={s.start}>
        <span>{mmss(s.start)} — тиша {oneDecimal.format(s.end - s.start)} с</span>
        <PassageButton src={take.url} span={[Math.max(0, s.start - 4), s.end + 2]} label="Послухати" about={`зупинка на ${mmss(s.start)}`} />
      </li>)}</ul>
    </>}
  </>);
}

/**
 * Repeated telling 4/3/2 (fluency-432, LEARN-10): optional, after a saved opinion card. The same opinion aloud three times
 * with less time each round, then one minute on a new topic. With the learner's own consent every round is recorded in the
 * tab only: between the rounds the learner hears where he or she stopped and finds the missing word, at the end sees the
 * rounds side by side. Counted is sound against silence — never words, correctness or a level; saved is only the own report.
 */
export function ThreeTellings({ card, repository, snapshot, onSaved }: { card: PracticeCard; repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void }) {
  const [round, setRound] = useState<number | null>(null);         // null = not started; NEW_TOPIC after the three
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [, tick] = useState(0);
  const [told, setTold] = useState(0);                             // finished rounds of the three
  const [compare, setCompare] = useState(false);                   // the rounds side by side and the own report
  const [feel, setFeel] = useState<FluencyFeel | null>(null);
  const [saved, setSaved] = useState(false);
  const [newTold, setNewTold] = useState<"no" | "told" | "saved">("no");
  const [consent, setConsent] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { takes, add, clear } = useRounds();
  const recording = useRef(0);
  const recorder = useTakeRecorder((url, sound) => void add(recording.current, url, sound), (FLUENCY_ROUNDS_SECONDS[0]! + 5) * 1000);
  const [topic] = useState(() => fluencyNewTopic(card, practiceCards.filter(c => c.kind === "opinion"), knownTaskIds(snapshot.state)));
  const heading = useRef<HTMLHeadingElement>(null);

  const running = startedAt !== null;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => tick(x => x + 1), 250);
    return () => clearInterval(t);
  }, [running]);
  const left = round !== null && running ? fluencySecondsLeft(round, startedAt, Date.now()) : null;
  useEffect(() => { if (left === 0) finish(); }, [left]);
  const stage = saved && round !== NEW_TOPIC ? "saved" : compare && round !== NEW_TOPIC ? "compare" : round === null ? "start" : `${round}:${running ? "on" : "off"}`;
  const first = useRef(stage);
  useLayoutEffect(() => { if (stage !== first.current) { first.current = ""; startStep(heading.current); } }, [stage]);   // the pressed button is gone: the new step takes the focus

  async function begin(n: number) {
    setError(null);
    if (consent && recorder.supported) {
      setAsking(true);
      recording.current = n;
      const on = await recorder.start();                           // the time starts once the microphone is open
      setAsking(false);
      if (!on) { setConsent(false); return; }
    }
    setRound(n); setStartedAt(Date.now());
  }
  function finish() {
    setStartedAt(null);
    recorder.stop();
    if (round === NEW_TOPIC) { setNewTold("told"); void saveNew(); } else { setTold(n => Math.max(n, round! + 1)); if (round === TOTAL - 1) setCompare(true); }
  }
  async function commit(entry: Parameters<typeof addDiagnostic>[1]) {
    setError(null);
    try {
      const next = addDiagnostic(snapshot.state, entry);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      onSaved(verified);
      return true;
    } catch (err) { setError(`Не збережено (${code(err)}). ${writeFailureAdvice(err)}`); return false; }
  }
  async function save() {
    if (!feel && told > 1) { setError("Познач, як було в останньому раунді."); return; }
    const recorded = Object.keys(takes).filter(k => Number(k) < told).length;
    if (await commit(fluencyEvidence(card.id, told, told > 1 ? feel : null, card.transferSkill === "writing" ? "writing" : "speaking", recorded))) setSaved(true);
  }
  async function saveNew() { if (topic && await commit(fluencyNewTopicEvidence(card.id, topic.id))) setNewTold("saved"); }

  const question = card.prompt.find(l => l.lang === "fi"), voice = Object.keys(takes).length > 0;
  const waiting = asking || recorder.state === "recording";
  /** The strip and the list of stops arrive above the controls once a recording is counted: the controls come with them, or they would move under the finger. */
  const counting = recorder.state === "recording" || Object.values(takes).some(t => t.reading === null);
  const problem = error && <p className="feedback error" role="alert">{error}</p>;
  const head = (text: string) => <h2 id="fluency-title" ref={heading} tabIndex={-1}>{text}</h2>;
  const consentBox = recorder.supported && <>
    <label className="radio"><input type="checkbox" checked={consent} disabled={waiting} onChange={e => { setConsent(e.target.checked); if (!e.target.checked) clear(); }} /> {voice ? "Записувати й далі. Якщо зняти позначку, записи зникнуть одразу." : OWN_TAKE_CONSENT_UK}</label>
    {recorder.state === "denied" && !consent && <p className="feedback warn" role="alert">Мікрофон недоступний або доступ не дозволено. Можна говорити й без запису.</p>}
  </>;
  const speaking = left !== null && (<>
    {/* the clock is not announced every second: a screen reader reads it when the learner asks */}
    <p className="voice-status" role="timer" data-testid="fluency-timer">Говори вголос. Залишилось {mmss(left)}.{recorder.state === "recording" && " Іде запис…"}</p>
    <div className="actions"><button type="button" className="btn secondary" onClick={finish}><Icon name="stop" /> Я закінчив(ла) раніше</button></div>
  </>);
  /** The rounds told so far, on one scale. */
  const side = (rounds: number[]) => { const scale = Math.max(1, ...rounds.map(n => profileOf(takes[n])?.seconds ?? 0)); return (<>
    {scale > 1 && <p className="muted">{STRIP_UK}</p>}
    <ul className="skill-lines">{rounds.filter(n => takes[n]).map(n => { const p = profileOf(takes[n]); return <li key={n}>
      <p><strong>{n === NEW_TOPIC ? "Нова тема" : `Раунд ${n + 1}`}</strong>{p && ` · ${durationUk(p.seconds)}`}</p>
      <Counted take={takes[n]!} scale={scale} />
      {n !== NEW_TOPIC && <audio controls preload="none" src={takes[n]!.url} aria-label={`Твій запис: раунд ${n + 1}`} />}
    </li>; })}</ul>
  </>); };
  const how = <details className="why"><summary>Як це пораховано</summary>
    <p>Пауза тут — тиша від пів секунди. Застосунок порівнює лише гучність: слів, вимови й помилок він не чує, і це не оцінка. Паузи бувають і потрібні: між думками вони допомагають слухачеві.</p></details>;

  if (round === null) return (
    <section className="stepup" aria-labelledby="fluency-title">
      {head("Розповісти тричі, щоразу коротше (4/3/2)")}
      <p>За бажанням: скажи свою думку вголос ще тричі, і щоразу часу менше ({FLUENCY_ROUNDS_SECONDS.join(" / ")} с; тренувальні значення). Без нотаток і без зразка. Потім — одна хвилина на нову тему.</p>
      {recorder.supported && <p>Із записом після кожного раунду можна послухати себе й побачити, де були зупинки.</p>}
      {consentBox}
      <div className="actions"><button type="button" className="btn secondary" disabled={asking} onClick={() => void begin(0)}>Почати перший раунд</button></div>
    </section>
  );

  if (round === NEW_TOPIC && topic) return (
    <section className="stepup" aria-labelledby="fluency-title">
      {head("Нова тема, одна хвилина")}
      <p className="prompt" lang="fi">{topic.prompt.find(l => l.lang === "fi")!.text}</p>
      <p className="muted">{topic.prompt.find(l => l.lang === "uk")?.text}</p>
      {speaking}
      {!running && <>
        {newTold === "saved" && <p className="voice-status" role="status" data-testid="fluency-new-done">Збережено, що ти говорив(ла) на нову тему. Без оцінки й без запису.</p>}
        {problem}
        {error && <div className="actions"><button type="button" className="btn" onClick={() => void saveNew()}>Зберегти ще раз</button></div>}
        {takes[NEW_TOPIC] && <>
          <Heard take={takes[NEW_TOPIC]} name="нова тема" compared={!!takes[0]} />
          {takes[0] && <><h3>Поруч із першим раундом</h3><p>На новій темі зупинок зазвичай більше, ніж у третьому раунді: порівнюй із першим.</p>{side([0, NEW_TOPIC])}{how}</>}
        </>}
        {!counting && <MissingWord label="Якого слова бракувало? Напиши українською" />}
      </>}
    </section>
  );

  if (saved) return (
    <section className="stepup" aria-labelledby="fluency-title">
      {head("Тепер нова тема")}
      <p className="voice-status" role="status" data-testid="fluency-done">{voice ? "Збережено лише твою оцінку раундів. Записи й паузи зникнуть, коли закриєш картку." : "Збережено лише твою оцінку раундів. Мовлення не записувалося й не оцінювалося."}</p>
      {takes[told - 1] && <OwnSpeechText id="fluency-speech" url={takes[told - 1]!.url} />}
      {topic && <>
        <p>За бажанням: одна хвилина на іншу тему, без підготовки. Чи стало легше говорити, видно саме на новій темі.</p>
        {consentBox}
        <div className="actions"><button type="button" className="btn secondary" disabled={asking} onClick={() => void begin(NEW_TOPIC)}>Почати нову тему ({FLUENCY_NEW_TOPIC_SECONDS} с)</button></div>
      </>}
    </section>
  );

  if (compare) return (
    <section className="stepup" aria-labelledby="fluency-title">
      {head(voice && told > 1 ? "Раунди поруч" : "Як говорилося?")}
      {voice && <>
        {side(FLUENCY_ROUNDS_SECONDS.map((_, i) => i))}
        {told > 1 && <p>Менше тиші й довші відрізки без зупинки зазвичай означають, що слова приходять швидше. Порівнюй лише свої раунди.</p>}
        {how}
      </>}
      {!counting && told > 1 && <fieldset className="choices-set">
        <legend>Як тобі говорилося в останньому раунді порівняно з першим? <span className="muted">(самооцінка — не оцінка)</span></legend>
        {(Object.keys(FEEL_UK) as FluencyFeel[]).map(k => (
          <label key={k} className="radio"><input type="radio" name="fluency-feel" checked={feel === k} onChange={() => setFeel(k)} /> {FEEL_UK[k]}</label>
        ))}
      </fieldset>}
      {problem}
      {!counting && <div className="actions"><button type="button" className="btn" onClick={() => void save()}>Зберегти</button></div>}
    </section>
  );

  return (
    <section className="stepup" aria-labelledby="fluency-title">
      {head(`Раунд ${round + 1} з ${TOTAL}`)}
      {question && <p className="prompt" lang="fi">{question.text}</p>}
      {speaking}
      {!running && <>
        {takes[round] && <Heard take={takes[round]} name={`раунд ${round + 1}`} />}
        {!counting && <>
          <MissingWord label="Якого слова бракувало? Напиши українською, знайди його й скажи в наступному раунді" />
          {consentBox}
          <div className="actions">
            <button type="button" className="btn" disabled={waiting} onClick={() => void begin(round + 1)}>Наступний раунд ({FLUENCY_ROUNDS_SECONDS[round + 1]} с)</button>
            <button type="button" className="btn secondary" disabled={waiting} onClick={() => setCompare(true)}>Завершити на цьому</button>
          </div>
        </>}
      </>}
    </section>
  );
}
