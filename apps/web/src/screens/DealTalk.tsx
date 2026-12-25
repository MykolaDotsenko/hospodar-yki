import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { dealDecider, dealEnd, dealFates, dealNode, FACT_FATES, talkStage, type BriefDetail, type CallWay, type Deal, type DealNode, type DealWay, type FactFate, type TalkEvent, type TalkState, type DealSaid } from "@hospodar/domain";
import { dealLine } from "../content/dealAudio.ts";
import type { Take, useCallTakes } from "../ui/callTakes.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { Icon } from "../ui/icons.tsx";
import { Uk } from "./DiscoveryScreen.tsx";
import { recordingProblemUk, useRecordingProblem } from "../ui/recording.ts";

/** What became of a row of the card, in the learner's words. */
export const FATE_UK: Record<FactFate, string> = { kept: "Так, як мені треба", broken: "Ні, вийшло інакше", open: "Про це не було мови" };

/** What only the learner knows. It stands beside the talk from its first line to its last. */
export function DealCard({ deal, level = 2 }: { deal: Deal; level?: 2 | 3 }) {
  const Title = level === 2 ? "h2" : "h3";
  return (
    <div className="deal-card" data-testid="deal-card">
      <Title>Знаєш лише ти</Title>
      <ul>{deal.card.map(f => <li key={f.id}>{f.uk}</li>)}</ul>
    </div>
  );
}

const low = (t: string) => t.replace(/^./u, c => c.toLocaleLowerCase("uk"));
/** «What became of my conditions?»: one answer for each row of the card. */
export function DealFateFields({ deal, value, onPut }: { deal: Deal; value: readonly (FactFate | "")[]; onPut: (row: number, fate: FactFate) => void }) {
  return <>{deal.card.map((f, i) => (
    <fieldset className="choices-set deal-fate" key={f.id}><legend>{f.uk}</legend>
      {FACT_FATES.map(x => <label key={x} className="radio"><input type="radio" name={`deal-fate-${i}`} checked={value[i] === x} onChange={() => onPut(i, x)} /> <span>{FATE_UK[x]}</span></label>)}
    </fieldset>
  ))}</>;
}
/** The key to it: what became of each row and which own answer decided it. */
export function DealFateKey({ deal, said, first, right }: { deal: Deal; said: readonly DealSaid[]; first: readonly FactFate[]; right: readonly boolean[] }) {
  const fates = dealFates(deal, said), decider = dealDecider(deal, said);
  return (
    <ul className="skill-lines brief-keys" data-testid="deal-fates">
      {deal.card.map((f, i) => {
        const by = decider[i] === null ? null : said[decider[i]!]!, label = by && dealNode(deal, by.node)!.ways[by.way]!.label_uk;
        return (
          <li key={f.id} data-fate={fates[i]}><p>{f.uk}</p>
            <p><strong>{FATE_UK[fates[i]!]}.</strong>{label && fates[i] !== "open" ? ` Це вирішила відповідь ${decider[i]! + 1}: ${low(label)}.` : ""}</p>
            {!right[i] && <p>Твоя позначка: {low(FATE_UK[first[i]!])}.</p>}</li>
        );
      })}
    </ul>
  );
}
/** Exact things that were said, each with its place in the line and the learner's own first answer when it was another. */
export function HeardKey({ asked, first, right }: { asked: readonly BriefDetail[]; first: readonly string[]; right: readonly boolean[] }) {
  return (
    <ul className="skill-lines brief-keys">
      {asked.map((n, i) => (
        <li key={n.prompt_fi}><p lang="fi" className="brief-q">{n.prompt_fi}</p>
          <p><strong lang="fi">{n.answer_fi}</strong> <span className="muted">— <span lang="fi">{n.evidence_fi}</span></span></p>
          {!right[i] && <p>Твоя перша відповідь: {first[i] ? <span lang="fi">{first[i]}</span> : "порожньо"}</p>}</li>
      ))}
    </ul>
  );
}
/** The ways not gone: what could have been said, and what the partner would have answered. */
export function DealElsewhere({ ways }: { ways: readonly { node: DealNode; way: DealWay; next: { partner_fi: string; partner_uk: string } }[] }) {
  return ways.length === 0 ? null : (
    <details className="why"><summary>Якби вирішити інакше</summary>
      <ul className="call-script">{ways.map(x => (
        <li key={`${x.node.id}-${x.way.to}-${x.way.label_uk}`}>
          <p>{x.way.label_uk}</p>
          <p lang="fi">{x.way.model_fi}</p>
          <p>Співрозмовник: <span lang="fi">{x.next.partner_fi}</span></p>
          <p className="muted"><Uk text={x.next.partner_uk} /></p>
        </li>
      ))}</ul>
    </details>
  );
}

/** One own answer: written, or heard back, or said without a recording. */
export function DealOwn({ text, take, turn, way }: { text: string; take: Take | undefined; turn: number; way: CallWay | null }) {
  if (way === "written") return <p>Твоя відповідь: {text ? <span lang="fi">{text}</span> : "порожньо"}</p>;
  return take ? <><p>Твоя відповідь:</p><audio controls preload="none" src={take.url} aria-label={`Твоя відповідь ${turn + 1}`} /></>
    : <p className="muted">Запису цієї відповіді немає. Пригадай, що було сказано.</p>;
}

/**
 * The talk itself, for «Домовитися» and for a longer matter: the partner speaks → the own answer → at a decision the learner
 * marks which way they went → the partner goes on along that way. Every line starts from the learner's own press. The owner
 * keeps the state; `start` begins or resumes the talk from inside a press, `player` stays mounted while the talk may run.
 */
export function useDealTalk({ deal, talk, send, text, onText, own, heading, resume }: {
  deal: Deal; talk: TalkState; send: (ev: TalkEvent) => void; text: string; onText: (v: string) => void;
  own: ReturnType<typeof useCallTakes>; heading: RefObject<HTMLHeadingElement | null>;
  /** What stands above the button that goes on after a reload (the consent to record again). */ resume?: { box: ReactNode; go: () => void; busy: boolean };
}): { player: ReactNode; view: ReactNode; start: () => void } {
  // Where the voice is: not running (also after a reload), the partner's line, the own turn, a line that did not play.
  const [line, setLine] = useState<"still" | "partner" | "mine" | "failed">("still");
  const [asked, setAsked] = useState(0);
  const [read, setRead] = useState(false);
  const audio = useRef<HTMLAudioElement>(null), field = useRef<HTMLTextAreaElement>(null), lineText = useRef<HTMLParagraphElement>(null), ways = useRef<HTMLParagraphElement>(null);
  const stage = talkStage(talk, deal), node = dealNode(deal, talk.at), end = dealEnd(deal, talk.at), spoken = (node ?? end)!, turn = talk.said.length;
  const { problem, failed, recheck } = useRecordingProblem(line === "still" ? null : dealLine(deal, talk.at).src);
  const written = talk.way === "written";
  // A button that has gone takes the focus with it: it goes to the question that came, the text of the line, or the heading.
  useLayoutEffect(() => {
    if (stage === "way" && line !== "still") ways.current?.focus({ preventScroll: true });
    else if (line !== "still" && document.activeElement === document.body) (lineText.current ?? heading.current)?.focus({ preventScroll: true });
  }, [line, read, asked, stage]);
  useEffect(() => { setAsked(0); setRead(false); }, [talk.at]);

  function play(id: string) {
    const a = audio.current;
    if (!a) return;
    setLine("partner");
    a.src = dealLine(deal, id).src;
    a.play().catch((e: unknown) => { if ((e as { name?: string })?.name !== "AbortError") { failed(); setLine("failed"); } });
  }
  const mine = () => { setLine("mine"); if (stage === "talk") { own.begin(turn); if (written) field.current?.focus({ preventScroll: true }); } };
  function said() {
    if (line !== "mine" || !node) return;
    own.end();
    send({ type: "SAID", text, asked, read });
    if (node.ways.length === 1) play(node.ways[0]!.to);
  }
  function choose(way: number) { send({ type: "WAY", way }); play(node!.ways[way]!.to); }
  function heard() {
    if (line !== "mine") return;
    setLine("still"); own.close();
    send({ type: "HEARD", asked, read });
  }
  function repeat() {
    if (line !== "mine") return;
    own.end(false);
    setAsked(n => n + 1); recheck();
    play(talk.at);
  }
  const player = <audio ref={audio} preload="none" data-media-context="learn-task" onEnded={mine} onRateChange={e => { if (e.currentTarget.playbackRate !== 1) e.currentTarget.playbackRate = 1; }}
    onError={() => { if (line === "partner") { failed(); setLine("failed"); } }} />;

  const view = stage === null ? null : (<>
    <DealCard deal={deal} />
    {own.mic === "denied" && <p className="feedback warn" role="alert">Мікрофон недоступний або доступ не дозволено. Розмова йде без запису: відповідай уголос.</p>}
    {stage === "way" ? (<>
      {written && <p>Твоя відповідь: {talk.open!.text ? <span lang="fi">{talk.open!.text}</span> : "порожньо"}</p>}
      <p className="call-cue" id="deal-ways" ref={ways} tabIndex={-1}>Що ти зараз відповів(ла)?</p>
      <ul className="choices" aria-labelledby="deal-ways">
        {node!.ways.map((w, i) => <li key={w.label_uk}><button type="button" className="choice" onClick={() => choose(i)}><span className="choice-plain">{w.label_uk}</span></button></li>)}
      </ul>
      <p className="muted">Співрозмовник відповість саме на це.</p>
    </>) : line === "still" ? (<>
      <p>Розмову перервано. Співрозмовник повторить останню репліку.</p>
      {!written && resume?.box}
      <div className="actions"><button type="button" className="btn" disabled={resume?.busy} onClick={resume?.go ?? (() => play(talk.at))}><Icon name="speaking" /> Продовжити розмову</button></div>
    </>) : (<>
      {line === "failed" && (
        <div className="feedback warn" role="alert" data-testid="recording-problem">
          <p>{recordingProblemUk(problem ?? "failed", dealLine(deal, talk.at).src)}</p>
          <div className="actions">
            <button type="button" className="btn secondary" onClick={() => { recheck(); play(talk.at); }}>Спробувати ще раз</button>
            <button type="button" className="btn secondary" onClick={() => { setRead(true); mine(); }}>Прочитати репліку</button>
          </div>
        </div>
      )}
      <p role="status" className="call-now" data-line={line}>{line === "partner" ? "Говорить співрозмовник" : line === "mine" ? stage === "close" ? "Розмову закінчено" : own.recording ? "Твоя черга. Іде запис" : "Твоя черга" : ""}</p>
      <p className="call-cue">{stage === "close" ? "Це остання репліка. Запам'ятай, на чому ви зупинилися." : node!.cue_uk}</p>
      {read && <p lang="fi" ref={lineText} tabIndex={-1} className="own-answer-text" data-testid="deal-line-text">{spoken.partner_fi}</p>}
      {written && stage === "talk" && <>
        <label className="field" htmlFor="deal-text">Твоя відповідь фінською</label>
        <textarea id="deal-text" ref={field} className="answer" lang="fi" rows={3} maxLength={400} value={text} onChange={e => onText(e.target.value)} />
        <FinnishLetters target="deal-text" />
      </>}
      <div className="actions">
        <button type="button" className="btn" aria-disabled={line !== "mine"} onClick={stage === "close" ? heard : said}>{stage === "close" ? "Завершити розмову" : "Готово"}</button>
        <button type="button" className="btn secondary" aria-disabled={line !== "mine"} onClick={repeat}><Icon name="play" /> Попросити повторити</button>
        {asked > 0 && !read && line !== "failed" && <button type="button" className="btn secondary" aria-disabled={line !== "mine"} onClick={() => { if (line === "mine") setRead(true); }}>Прочитати репліку</button>}
      </div>
      {read && <p className="muted">Те, що прочитано, не рахується як почуте.</p>}
    </>)}
  </>);
  return { player, view, start: () => play(talk.at) };
}
