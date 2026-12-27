import { useState, type FormEvent, type ReactNode } from "react";
import {
  bestTold, followEnd, followWords, fullAnswer, leftToSay, goodGameDraft, guideEnd, isTheWord, knownTaskIds, localDate, puzzleEnd, puzzleSolutions, putEnd, replayFollow, replayGuide, replayPut, replayPuzzle, replayRiddle, replayTell, riddleEnd, GAME_VALUE_MAX, ROOM_SPOTS, ROOM_THINGS, saveTold, saveToldBack, shortestWay, tellEnd, thingKind, TOLD_MIN_WORDS, toldReturns, toldWordCount, TOWN_PLACES,
  type CourierAt, type CourierTrip, type Puzzle, type PuzzleAnswer, type Riddle, type RoomTask, type ToldReturn, type ToldWord,
} from "@hospodar/domain";
import { forbiddenIn } from "../check/textCheck.ts";
import { cafeTasks, faceTasks, makeCafe, makeFaceTask, makeRoom, makeTrip, newFaces, newOrders, newRooms, newTrips, puzzles, riddles, rooms, toldVoice, toldWords, trips } from "../content/games.ts";
import { type Saving } from "../storage/keepState.ts";
import { gameDrafts } from "../storage/practiceDrafts.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { countUk, dateUk, whenUk } from "../ui/formatUk.ts";
import { lookUk, RoomView, roomWords, TownMap, TownOfGames } from "../ui/GameBoards.tsx";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { Dictation } from "../ui/OwnSpeechText.tsx";
import { dictationSupported } from "../ui/dictation.ts";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { AskGame, CafeGame, FindGame } from "./GamesPeople.tsx";
import { Ask, ASKED, Before, End, ended, Frame, heard, Lines, Mend, Message, Notes, OwnWords, Said, Synthetic, useGame, type Mode, type Play } from "./gameParts.tsx";
import { TaskAudio } from "../ui/TaskAudio.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { useSubScreen } from "../ui/useSubScreen.ts";

const BLOCKS = ["квартал", "квартали", "кварталів"] as const, MOVES = ["перестановка", "перестановки", "перестановок"] as const;

/* ---- «Кур'єр»: find the house ---- */

export function FollowGame({ trip, ...play }: Play & { trip: CourierTrip }) {
  const lines = trip.lines_fi!, voices = heard(trip.id, lines), g = useGame(trip.id, play, voices ? [] : ["text"], e => ended(followEnd(trip, e)));
  const r = replayFollow(trip, g.events), [chosen, setChosen] = useState<string | null>(null), way = followWords(trip.town, trip.from, (trip.plain_fi ?? lines).join(" "), trip.goal);
  const path: CourierAt[] = r.phase === "done" ? [trip.from, ...way.steps.flatMap(s => s.path)] : [trip.from], wrong = r.taps[0] !== trip.goal ? r.taps.at(-1) === trip.goal ? r.taps[0] : r.taps.at(-1) : null;
  const uk = (p: string) => TOWN_PLACES[p]!.uk;
  return (
    <Frame accent="listening" name="Кур'єр" title={r.phase === "done" ? r.right ? "Так, посилку доставлено" : "Ось куди вела дорога" : trip.title_uk} step={r.phase} game={g} mode={play.mode}>
      {r.phase !== "done" && <>
        {trip.intro_uk && <p>{trip.intro_uk}</p>}
        <p>{r.phase === "find" ? "Послухай, як пройти, і познач на карті будинок. " : ""}{lookUk(trip.from)}</p>
        {r.phase === "again" && <p className="feedback warn" role="status">Ні, не там ({uk(r.taps[0]!)}). Ось текст: пройди дорогу ще раз.</p>}
        {voices && <Said voices={voices} name="Дорога" />}
        {r.text && <Lines fi={lines} />}
      </>}
      {r.phase === "done" && <div className="feedback" role="status"><p>{r.right ? "З першого разу: " : r.taps.at(-1) === trip.goal ? "З другого разу: " : "Це "}<strong lang="fi">{trip.goal}</strong> — {uk(trip.goal)}.</p></div>}
      <TownMap town={trip.town} path={path} walk={r.phase} goal={r.phase === "done" ? trip.goal : null} wrong={wrong ?? null} chosen={chosen} label="Карта міста" {...(r.phase === "done" ? {} : { onPick: setChosen })} />
      {r.phase !== "done" ? <>
        <p role="status" className="game-choice">{chosen ? <>Обрано: <strong lang="fi">{chosen}</strong></> : "Торкнися будинку на карті."}</p>
        <div className="actions">
          <button type="button" className="btn" disabled={!chosen || g.saving} onClick={() => void g.act(`tap:${chosen}`).then(ok => { if (ok) setChosen(null); })}>Це тут</button>
          {!r.text && <button type="button" className="btn secondary" onClick={() => void g.act("text")}>Показати текст</button>}
        </div>
        {!r.text && <p className="muted">З текстом це буде читання, а не аудіювання.</p>}
      </> : <>
        {voices && <Said voices={voices} after name="Дорога" />}
        <Lines fi={lines} uk={trip.lines_uk} />
        {voices && <Synthetic />}
        <End {...play} />
      </>}
    </Frame>
  );
}

/* ---- «Кімната»: put the things in their places ---- */

export function PutGame({ task, ...play }: Play & { task: RoomTask }) {
  const steps = task.steps!, all = heard(task.id, steps.map(s => s.fi)), g = useGame(task.id, play, all ? [] : ["text"], e => ended(putEnd(task, e)));
  const r = replayPut(task, g.events), s = steps[r.step], [held, setHeld] = useState<string | null>(null), [spot, setSpot] = useState<string | null>(null);
  const free = () => { setHeld(null); setSpot(null); }, where = (x: { thing: string; to: string }) => `${ROOM_THINGS[thingKind(x.thing)]!.uk} — ${ROOM_SPOTS[x.to]!.to_uk}`, right = r.firsts.filter(Boolean).length;
  const showText = !all || r.text || r.phase === "shown";
  return (
    <Frame accent="listening" name="Кімната" title={r.phase === "done" ? "Усе на місці" : r.phase === "shown" ? "Ось як мало бути" : `Прохання ${r.step + 1} з ${steps.length}`} step={`${r.phase}:${r.step}`} game={g} mode={play.mode}>
      {r.phase !== "done" && s && <>
        {r.step === 0 && r.phase === "ask" && task.intro_uk && <p>{task.intro_uk}</p>}
        {r.phase === "again" && r.wrong && <p className="feedback warn" role="status">Ні: {where(r.wrong)} — це інше. Ось текст, спробуй ще раз.</p>}
        {all && <Said key={r.step} voices={[all[r.step]!]} name={`Прохання ${r.step + 1}`} />}
        {showText && <p className="prompt" lang="fi">{s.fi}</p>}
        {r.phase === "shown" && <div className="feedback" role="status"><p>{s.uk}</p></div>}
      </>}
      {r.phase === "done" && <div className="feedback" role="status"><p>З першого разу: <strong>{right} з {steps.length}</strong>.</p></div>}
      <RoomView room={r.phase === "shown" && s ? { ...r.room, [s.thing]: s.to } : r.room} held={held} chosen={spot} moved={r.phase === "shown" ? s?.thing ?? null : null} label="Кімната"
        {...(r.phase === "ask" || r.phase === "again" ? { onThing: (id: string) => { setHeld(id === held ? null : id); setSpot(null); }, onSpot: setSpot } : {})} />
      {(r.phase === "ask" || r.phase === "again") && <>
        <p role="status" className="game-choice">{held ? spot ? <>{ROOM_THINGS[thingKind(held)]!.uk} — {ROOM_SPOTS[spot]!.to_uk}</> : `Обрано: ${ROOM_THINGS[thingKind(held)]!.uk}. Тепер торкнися місця.` : "Торкнися речі, а потім місця."}</p>
        <div className="actions">
          <button type="button" className="btn" disabled={!held || !spot || g.saving} onClick={() => void g.act(`put:${held}>${spot}`).then(ok => { if (ok) free(); })}>Поставити</button>
          {!showText && <button type="button" className="btn secondary" onClick={() => void g.act("text")}>Показати текст</button>}
        </div>
      </>}
      {r.phase === "shown" && <div className="actions"><button type="button" className="btn" disabled={g.saving} onClick={() => void g.act("next")}>{r.step + 1 < steps.length ? "Далі" : "Завершити"}</button></div>}
      {r.phase === "done" && <>
        {all && <Said voices={all} after name="Усі прохання" />}
        <ol className="game-lines">{steps.map((x, i) => <li key={i}><span lang="fi">{x.fi}</span><br /><span className="muted">{x.uk}{r.firsts[i] === false && " Тут перша відповідь була інша."}</span></li>)}</ol>
        {all && <Synthetic />}
        <End {...play} />
      </>}
    </Frame>
  );
}

export function GuideGame({ trip, ...play }: Play & { trip: CourierTrip }) {
  const g = useGame(trip.id, play, [], e => ended(guideEnd(trip, e))), r = replayGuide(trip, g.events), last = r.log.at(-1);
  const from = last ? replayGuide(trip, g.events.slice(0, -1)).at : trip.from, steps = last?.run.steps ?? [], path = [from, ...steps.flatMap(s => s.path)], ask = steps.find(s => s.ask)?.ask ?? null, notes = steps.flatMap(s => s.notes);
  const short = shortestWay(trip.town, trip.from, trip.goal), goal = TOWN_PLACES[trip.goal]!, walked = path.slice(1).filter((p, i) => p.x !== path[i]!.x || p.y !== path[i]!.y).length;
  return (
    <Frame accent="writing" name="Кур'єр" title={r.done ? "Кур'єр на місці" : trip.title_uk} step={r.done ? "done" : "guide"} game={g} mode={play.mode}>
      {!r.done && <>
        {trip.intro_uk && r.log.length === 0 && <p>{trip.intro_uk}</p>}
        <p>Приведи кур'єра до будинку <strong lang="fi">{trip.goal}</strong> ({goal.uk}) і скажи, з якого боку він стоїть. {lookUk(r.at)}</p>
      </>}
      {r.done && <div className="feedback" role="status" data-testid="game-result">
        <p>Пройдено: {countUk(r.blocks, BLOCKS)}{r.blocks > short ? `. Найкоротша дорога — ${countUk(short, BLOCKS)}, спробуй колись і її` : " — коротшої дороги немає"}. {r.stops > 0 ? `Кур'єр перепитував: ${countUk(r.stops, ASKED)}.` : "Кур'єр жодного разу не перепитував."}</p>
        <Notes notes={r.log.flatMap(l => l.run.steps.flatMap(s => s.notes))} />
      </div>}
      <TownMap town={trip.town} path={path} walk={`${g.events.length}`} goal={trip.goal} label="Карта міста" />
      {!r.done ? <>
        {last && <div className={ask ? "feedback warn" : "feedback"} role="status" data-testid="game-reply">
          <p className="own-answer-text" lang="fi">{last.text}</p>
          {ask ? <><Ask who="Кур'єр" ask={ask} /><Mend on={leftToSay(last.text, last.run.steps) !== ""} /></> : <p>{walked > 0 ? `Кур'єр пройшов ${countUk(walked, BLOCKS)}` : "Кур'єр повернув"} і чекає, що далі.{r.at && roomNear(trip, r.at) ? " Будинок уже поруч: скажи, з якого він боку." : ""}</p>}
          <Notes notes={notes} />
        </div>}
        <Message g={g} label="Поясни дорогу фінською" send="Надіслати" rest={text => leftToSay(text, replayGuide(trip, [...g.events, `say:${text}`]).log.at(-1)?.run.steps ?? [])} canReset={r.log.length > 0} onReset={() => void g.act("reset")} />
        {trip.hint_uk && <details className="why"><summary>Потрібні слова</summary><p>{trip.hint_uk}</p></details>}
        <Before texts={r.log.slice(0, -1).map(l => l.text)} />
      </> : <>
        <OwnWords id={trip.id} texts={r.log.map(l => l.text)} model={trip.model_fi!} hint={trip.hint_uk} />
        <End {...play} />
      </>}
    </Frame>
  );
}
const roomNear = (t: CourierTrip, at: CourierAt) => followWords(t.town, at, "Talo on oikealla.", t.goal).found === t.goal || followWords(t.town, at, "Talo on vasemmalla.", t.goal).found === t.goal;

export function TellGame({ task, ...play }: Play & { task: RoomTask }) {
  const g = useGame(task.id, play, [], e => ended(tellEnd(task, e))), r = replayTell(task, g.events), last = r.log.at(-1), target = task.target!;
  const ask = last?.moves.find(m => m.ask)?.ask ?? null, notes = last?.moves.flatMap(m => m.notes) ?? [], went = last?.moves.filter(m => m.to && !m.ask) ?? [], left = Object.keys(target).filter(t => r.room[t] !== target[t]), least = Object.keys(target).filter(t => task.start[t] !== target[t]).length;
  const goal = (t: string) => `${ROOM_THINGS[t]!.uk}: ${ROOM_SPOTS[r.room[t]!]!.at_uk} → ${ROOM_SPOTS[target[t]!]!.to_uk}`;
  return (
    <Frame accent="writing" name="Кімната" title={r.done ? "Усе на місці" : task.title_uk} step={r.done ? "done" : "tell"} game={g} mode={play.mode}>
      {!r.done && <>
        {task.intro_uk && r.log.length === 0 && <p>{task.intro_uk}</p>}
        <p>Стрілки показують, куди мають потрапити речі. Попроси про це фінською.</p>
      </>}
      {r.done && <div className="feedback" role="status" data-testid="game-result">
        <p>{countUk(r.steps, MOVES)}{r.steps > least ? `, а речей не на своєму місці було ${least}` : ""}. {r.stops > 0 ? `Помічник перепитував: ${countUk(r.stops, ASKED)}.` : "Помічник жодного разу не перепитував."}</p>
        <Notes notes={r.log.flatMap(l => l.moves.flatMap(m => m.notes))} />
      </div>}
      <RoomView room={r.room} {...(r.done ? {} : { goals: target })} moved={went.at(-1)?.thing ?? null} label={`Кімната: ${roomWords(r.room)}`} />
      {!r.done ? <>
        {last && <div className={ask ? "feedback warn" : "feedback"} role="status" data-testid="game-reply">
          <p className="own-answer-text" lang="fi">{last.text}</p>
          {went.length > 0 && <p>Зроблено: {went.map(m => `${ROOM_THINGS[m.thing!]!.uk} — ${ROOM_SPOTS[m.to!]!.to_uk}`).join("; ")}.</p>}
          {ask ? <><Ask who="Помічник" ask={ask} /><Mend on={leftToSay(last.text, last.moves) !== ""} /></> : <p>Лишилося: {left.length}.</p>}
          <Notes notes={notes} />
        </div>}
        <Message g={g} label="Напиши прохання фінською" send="Попросити" rest={text => leftToSay(text, replayTell(task, [...g.events, `say:${text}`]).log.at(-1)?.moves ?? [])} canReset={r.log.length > 0} onReset={() => void g.act("reset")} />
        <details className="why"><summary>Що куди, словами</summary><ul className="plain-list">{left.map(t => <li key={t}>{goal(t)}</li>)}</ul>{task.hint_uk && <p>{task.hint_uk}</p>}</details>
        <Before texts={r.log.slice(0, -1).map(l => l.text)} />
      </> : <>
        <OwnWords id={task.id} texts={r.log.map(l => l.text)} model={task.model_fi!} hint={task.hint_uk} />
        <End {...play} />
      </>}
    </Frame>
  );
}

/* ---- «Хто є хто» ---- */

export function PuzzleGame({ puzzle: p, ...play }: Play & { puzzle: Puzzle }) {
  const g = useGame(p.id, play, [], e => ended(puzzleEnd(p, e))), r = replayPuzzle(p, g.events), last = r.checks.at(-1), people = p.groups[0]!.values_fi;
  const empty = (): (number | null)[][] => p.groups.slice(1).map(() => people.map(() => null));
  const now = ((): (number | null)[][] => { try { const v = JSON.parse(g.value) as (number | null)[][]; return Array.isArray(v) && v.length === p.groups.length - 1 ? v : empty(); } catch { return empty(); } })();
  const answer: PuzzleAnswer = r.done ? puzzleSolutions(p)[0]! : now, clue = last && last.broken !== null ? p.clues[last.broken]! : null, same = last && JSON.stringify(last.answer) === JSON.stringify(now);
  const set = (k: number, who: number, v: string) => g.setValue(JSON.stringify(now.map((row, i) => i === k ? row.map((x, j) => j === who ? v === "" ? null : Number(v) : x) : row)));
  const check = (e: FormEvent) => {
    e.preventDefault();
    if (now.some(row => row.some(v => v === null))) { g.setError("Заповни всі поля."); return; }
    if (!fullAnswer(p, now)) { g.setError("Однаковий варіант обрано двічі, а тут у кожного свій."); return; }
    void g.act(`check:${JSON.stringify(now)}`, g.value);
  };
  return (
    <Frame accent="reading" name="Хто є хто" title={r.done ? r.solved ? "Усе сходиться" : "Ось як було" : p.title_uk} step={r.done ? "done" : "puzzle"} game={g} mode={play.mode}>
      <p lang="fi">{p.intro_fi}</p>
      {r.done && <p className="muted">{p.intro_uk}</p>}
      <ol className="game-lines" data-testid="clues">{p.clues.map((c, i) => <li key={i} data-broken={!r.done && same && last!.broken === i ? "yes" : undefined}><span lang="fi">{c.fi}</span>{r.done && <><br /><span className="muted">{c.uk}</span></>}</li>)}</ol>
      {!r.done && p.words.length > 0 && <details className="why"><summary>Слова</summary><ul className="plain-list">{p.words.map(([fi, uk]) => <li key={fi}><span lang="fi">{fi}</span> — {uk}</li>)}</ul></details>}
      <form onSubmit={check} noValidate>
        <div className="game-people">{people.map((name, who) => (
          <fieldset key={name}><legend lang="fi">{name}</legend>
            {p.groups.slice(1).map((group, k) => r.done
              ? <p key={k}><span lang="fi">{group.values_fi[answer[k]![who]!]}</span> — {group.values_uk[answer[k]![who]!]}</p>
              : <label key={k}><span lang="fi">{group.name_fi}</span><select lang="fi" value={now[k]![who] ?? ""} onChange={e => set(k, who, e.target.value)}><option value="">—</option>{group.values_fi.map((v, i) => <option key={v} value={i}>{v}</option>)}</select></label>)}
          </fieldset>))}</div>
        {clue && !r.done && same && <p className="feedback warn" role="status" data-testid="broken-clue">Не сходиться з підказкою {last!.broken! + 1}: <span lang="fi">{clue.fi}</span></p>}
        {!r.done && <div className="actions">
          <button type="submit" className="btn" disabled={g.saving || !!same}>Перевірити</button>
          {r.checks.length > 0 && <button type="button" className="btn secondary" disabled={g.saving} onClick={() => void g.act("show")}>Показати відповідь</button>}
        </div>}
      </form>
      {r.done && <><p className="feedback" role="status">{!r.solved ? "Прочитай підказки ще раз разом із відповіддю." : r.checks.length === 1 ? "З першої перевірки." : `Перевірок: ${r.checks.length}.`}</p><End {...play} /></>}
    </Frame>
  );
}

/* ---- «Відгадай слово» and «Поясни слово» ---- */

const Line = ({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) => <>
  <label className="field" htmlFor={id}>{label}</label>
  <input id={id} className="answer" lang="fi" maxLength={60} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={value} onChange={e => onChange(e.target.value)} />
  <FinnishLetters target={id} />
</>;

export function RiddleGame({ riddle: x, ...play }: Play & { riddle: Riddle }) {
  const voices = heard(x.id, x.clues.map(c => c.fi)), g = useGame(x.id, play, voices ? [] : ["text"], e => ended(riddleEnd(x, e))), r = replayRiddle(x, g.events), missed = r.guesses.at(-1);
  const guess = (e: FormEvent) => { e.preventDefault(); if (!/\p{L}/u.test(g.value)) { g.setError("Напиши слово або візьми ще підказку."); return; } void g.act(`guess:${g.value.trim()}`); };
  const text = r.text || r.done;
  return (
    <Frame accent={r.read ? "reading" : "listening"} name="Відгадай слово" title={r.done ? <span lang="fi">{x.word_fi}</span> : `Підказка ${r.clues} з ${x.clues.length}`} step={r.done ? "done" : `clue:${r.clues}`} game={g} mode={play.mode}>
      {r.done && <div className="feedback" role="status"><p>{x.word_uk}. {r.solved ? `Відгадано з ${["", "першої", "другої", "третьої"][r.solved]} підказки.` : "Цього разу не вийшло."}</p></div>}
      {!r.done && r.clues === 1 && <p>Підказки йдуть від найважчої. Що раніше відгадаєш, то краще слухаєш.</p>}
      {!r.done && missed && missed.at === r.clues - 1 && <p className="feedback warn" role="status">Ні, це не <span lang="fi">{missed.word}</span>. Ось ще підказка.</p>}
      {!r.done && missed && missed.at === r.clues && <p className="feedback warn" role="status">Ні, це не <span lang="fi">{missed.word}</span>.</p>}
      {voices && <Said key={r.done ? "all" : r.clues} voices={voices.slice(0, r.done ? voices.length : r.clues)} after={r.done} name="Підказки" />}
      {text && <Lines fi={x.clues.slice(0, r.done ? undefined : r.clues).map(c => c.fi)} {...(r.done ? { uk: x.clues.map(c => c.uk) } : {})} />}
      {!r.done ? <form onSubmit={guess} noValidate>
        <Line id="riddle-word" label="Яке це слово? Напиши словникову форму." value={g.value} onChange={g.setValue} />
        <div className="actions">
          <button type="submit" className="btn" disabled={g.saving}>Відповісти</button>
          {r.clues < x.clues.length ? <button type="button" className="btn secondary" onClick={() => void g.act("clue", g.value)}>Ще підказка</button> : <button type="button" className="btn secondary" disabled={g.saving} onClick={() => void g.act("show")}>Показати слово</button>}
          {!text && <button type="button" className="btn secondary" onClick={() => void g.act("text", g.value)}>Показати текст</button>}
        </div>
      </form> : <>{voices && <Synthetic />}<End {...play} /></>}
    </Frame>
  );
}

export function ToldGame({ word: x, ...play }: Play & { word: ToldWord }) {
  const g = useGame(x.id, play, [], e => { const t = e.find(v => v.startsWith("told:")); return t ? s => saveTold(s, x, t.slice(5)) : null; });
  const own = g.events.find(e => e.startsWith("told:"))?.slice(5) ?? null, voice = toldVoice(x.id), [checking, setChecking] = useState(false);
  const [bad, setBad] = useState<{ words: string[]; short: boolean } | null>(null), count = toldWordCount(g.value);
  async function send(e: FormEvent) {
    e.preventDefault();
    if (checking || g.saving) return;
    const text = g.value.trim();
    setChecking(true); setBad(null); g.setError(null);
    const words = await forbiddenIn(text, x), short = toldWordCount(text) < TOLD_MIN_WORDS;
    setChecking(false);
    if (words.length > 0 || short) setBad({ words, short }); else await g.act(`told:${text}`);
  }
  return (
    <Frame accent="writing" name="Поясни слово" title={<span lang="fi">{x.word_fi}</span>} step={own ? "done" : "tell"} game={g} mode={play.mode}>
      <p>{x.word_uk}</p>
      {!own ? <form onSubmit={e => void send(e)} noValidate>
        <p>Поясни це слово фінською так, щоб його можна було відгадати. Без самого слова і без цих: <strong lang="fi">{x.avoid.join(", ")}</strong>.</p>
        <label className="field" htmlFor="told-text">Твоє пояснення</label>
        <textarea id="told-text" className="answer" lang="fi" rows={4} maxLength={GAME_VALUE_MAX} autoComplete="off" value={g.value} onChange={e => { g.setValue(e.target.value); setBad(null); }} />
        <FinnishLetters target="told-text" />
        {dictationSupported() && <Dictation onWords={w => g.setValue(v => `${v.trimEnd()} ${w}`.trim().slice(0, GAME_VALUE_MAX))} />}
        {bad && <p className="feedback warn" role="alert" data-testid="told-bad">{bad.words.length > 0 && <>Без цього треба обійтися: <strong lang="fi">{bad.words.join(", ")}</strong>. Скажи те саме іншими словами. </>}{bad.short && `Ще закоротко: слів ${count}, а треба хоча б ${TOLD_MIN_WORDS}.`}</p>}
        <div className="actions"><button type="submit" className="btn" disabled={checking || g.saving}>{checking ? "Перевіряю…" : "Готово"}</button></div>
        <details className="why"><summary>З чого почати</summary><ul className="plain-list"><li><span lang="fi">Se on paikka, jossa …</span> — це місце, де …</li><li><span lang="fi">Se on esine, jolla …</span> — це річ, якою …</li><li><span lang="fi">Sitä tarvitaan, kun …</span> — це потрібно, коли …</li></ul></details>
      </form> : <>
        <div className="feedback" role="status"><p className="own-answer-text" lang="fi">{own}</p><p>{play.mode === "save" ? "За три дні покажемо твоє пояснення без слова. Відгадаєш — отже, воно працює." : "Заборонених слів немає."}</p></div>
        <OwnTextLook id={x.id} texts={[own]} />
        <h2>Можна й так</h2>
        <p lang="fi">{x.model_fi}</p>
        <p className="muted">{x.model_uk}</p>
        {voice && <><TaskAudio context="learn-after" src={voice} label="Пояснення вголос" /><Synthetic /></>}
        <End {...play} />
      </>}
    </Frame>
  );
}
/** The own explanation some days later, without its word: guessed from it, it works. */
export function ToldBackGame({ back, ...play }: Play & { back: ToldReturn<ToldWord> }) {
  const x = back.word, id = `${x.id}-back`, right = (e: string) => isTheWord(x, e), g = useGame(id, play, [], e => { const v = e.find(y => y.startsWith("guess:")); return v ? s => saveToldBack(s, x, v.slice(6), right(v.slice(6))) : null; });
  const said = g.events.find(e => e.startsWith("guess:"))?.slice(6) ?? null, ok = said !== null && right(said);
  return (
    <Frame accent="reading" name="Поясни слово" title={said === null ? "Що це було за слово?" : <span lang="fi">{x.word_fi}</span>} step={said === null ? "back" : "done"} game={g} mode={play.mode}>
      <p>Твоє пояснення ({dateUk(back.since)}):</p>
      <p className="own-answer-text" lang="fi">{back.own}</p>
      {said === null ? <form onSubmit={e => { e.preventDefault(); if (/\p{L}/u.test(g.value)) void g.act(`guess:${g.value.trim()}`); else g.setError("Напиши слово."); }} noValidate>
        <Line id="told-back" label="Яке слово тут пояснено?" value={g.value} onChange={g.setValue} />
        <div className="actions"><button type="submit" className="btn" disabled={g.saving}>Відповісти</button></div>
      </form> : <>
        <div className="feedback" role="status"><p>{ok ? "Відгадано: пояснення працює." : <>Твоя відповідь: <span lang="fi">{said}</span>. Подумай, якого слова в поясненні бракувало.</>}</p></div>
        <h2>Можна й так</h2>
        <p lang="fi">{x.model_fi}</p>
        <p className="muted">{x.model_uk}</p>
        <End {...play} />
      </>}
    </Frame>
  );
}

/* ---- the list ---- */

type Kind = "find" | "ask" | "order" | "follow" | "guide" | "put" | "tell" | "puzzle" | "riddle" | "told";
interface Row { id: string; level: string; title: ReactNode; kind: Kind }
interface Group { kind: Kind; title: string; about: string; rows: Row[]; fresh?: { id: string; label: string; sizes: readonly [number, string][] } }
const SIZES = [[1, "коротка"], [2, "середня"], [3, "довга"]] as const, COUNTS = [[3, "три речі"], [4, "чотири речі"], [5, "п'ять речей"]] as const;
const CLUES = [[1, "дві ознаки"], [2, "три ознаки"], [3, "чотири ознаки"]] as const, ORDERS = [[1, "два замовлення"], [2, "три замовлення"], [3, "чотири замовлення"], [4, "п'ять замовлень"]] as const;
const groups: readonly Group[] = [
  { kind: "ask", title: "Знайди людину: питай", about: "Питаєш фінською, а люди, яких відповідь не стосується, відпадають.", rows: faceTasks.filter(t => t.kind === "ask").map(t => ({ id: t.id, level: t.level, title: t.title_uk, kind: "ask" })), ...(newFaces ? { fresh: { id: "gf-new-ask", label: "Нові люди", sizes: [[2, "дванадцятеро"]] } } : {}) },
  { kind: "find", title: "Знайди людину: слухай", about: "Слухаєш опис і знаходиш, про кого мова.", rows: faceTasks.filter(t => t.kind === "find").map(t => ({ id: t.id, level: t.level, title: t.title_uk, kind: "find" })), ...(newFaces ? { fresh: { id: "gf-new-find", label: "Нові люди", sizes: CLUES } } : {}) },
  { kind: "order", title: "Кав'ярня", about: "Запам'ятовуєш замовлення на слух і кажеш кухні. На таці буде те, що сказано.", rows: cafeTasks.map(t => ({ id: t.id, level: t.level, title: t.title_uk, kind: "order" })), ...(newOrders ? { fresh: { id: "gk-new-order", label: "Нові гості", sizes: ORDERS } } : {}) },
  { kind: "follow", title: "Кур'єр: знайди будинок", about: "Слухаєш дорогу, позначаєш будинок на карті.", rows: trips.filter(t => t.kind === "follow").map(t => ({ id: t.id, level: t.level, title: t.title_uk, kind: "follow" })), ...(newTrips ? { fresh: { id: "gc-new-follow", label: "Нова дорога", sizes: SIZES } } : {}) },
  { kind: "guide", title: "Кур'єр: поясни дорогу", about: "Пишеш або диктуєш, а кур'єр іде точно за твоїми словами.", rows: trips.filter(t => t.kind === "guide").map(t => ({ id: t.id, level: t.level, title: t.title_uk, kind: "guide" })), ...(newTrips ? { fresh: { id: "gc-new-guide", label: "Нова дорога", sizes: SIZES } } : {}) },
  { kind: "put", title: "Кімната: зроби, що просять", about: "Слухаєш прохання, ставиш речі на місця.", rows: rooms.filter(t => t.kind === "put").map(t => ({ id: t.id, level: t.level, title: t.title_uk, kind: "put" })), ...(newRooms ? { fresh: { id: "gr-new-put", label: "Нова кімната", sizes: COUNTS } } : {}) },
  { kind: "tell", title: "Кімната: попроси прибрати", about: "Просиш фінською, а річ опиняється там, де ти кажеш.", rows: rooms.filter(t => t.kind === "tell").map(t => ({ id: t.id, level: t.level, title: t.title_uk, kind: "tell" })), ...(newRooms ? { fresh: { id: "gr-new-tell", label: "Нова кімната", sizes: COUNTS } } : {}) },
  { kind: "puzzle", title: "Хто є хто", about: "Читаєш підказки й з'ясовуєш, хто, де й коли.", rows: puzzles.map(p => ({ id: p.id, level: p.level, title: p.title_uk, kind: "puzzle" })) },
  { kind: "riddle", title: "Відгадай слово", about: "Три підказки на слух, від важчої до легшої.", rows: riddles.map((r, i) => ({ id: r.id, level: r.level, title: `Загадка ${i + 1}`, kind: "riddle" })) },
  { kind: "told", title: "Поясни слово", about: "Пояснюєш слово без нього самого. За три дні відгадуєш власне пояснення.", rows: toldWords.map(w => ({ id: w.id, level: w.level, title: <span lang="fi">{w.word_fi}</span>, kind: "told" })) },
].filter(g => g.rows.length > 0) as Group[];
const AGAIN_UK: Readonly<Record<string, string>> = { gc: "Ще одна дорога", gr: "Ще одна кімната", gf: "Ще одна людина", gk: "Ще одні гості" };
const allRows = groups.flatMap(g => g.rows), isNew = (id: string) => id.includes("-new-"), isBack = (id: string) => id.endsWith("-back");

/** One task by its id: from the list, for the reviewer's walk and from an unfinished lesson. */
export function OneGame({ id, seed = null, size = 2, back, ...play }: Play & { id: string; back?: ToldReturn<ToldWord> | null }) {
  const [made] = useState(() => /^g[cr]-new-/.test(id) && seed !== null ? id === "gc-new-follow" || id === "gc-new-guide" ? { trip: makeTrip(id === "gc-new-follow" ? "follow" : "guide", seed, Math.min(3, size) as 1 | 2 | 3) } : { task: makeRoom(id === "gr-new-put" ? "put" : "tell", seed, Math.max(3, size) as 3 | 4 | 5) } : null);
  const all = { ...play, seed, size };
  if (back) return <ToldBackGame back={back} {...all} />;
  const face = id.startsWith("gf-") ? isNew(id) ? seed === null ? null : makeFaceTask(id === "gf-new-find" ? "find" : "ask", seed, size) : faceTasks.find(t => t.id === id) : null;
  if (face) return face.kind === "find" ? <FindGame task={face} {...all} /> : <AskGame task={face} {...all} />;
  const order = id.startsWith("gk-") ? isNew(id) ? seed === null ? null : makeCafe(seed, size) : cafeTasks.find(t => t.id === id) : null;
  if (order) return <CafeGame task={order} {...all} />;
  const trip = made?.trip ?? trips.find(t => t.id === id), task = made?.task ?? rooms.find(t => t.id === id), puzzle = puzzles.find(p => p.id === id), riddle = riddles.find(r => r.id === id), word = toldWords.find(w => w.id === id);
  return trip ? trip.kind === "follow" ? <FollowGame trip={trip} {...all} /> : <GuideGame trip={trip} {...all} /> : task ? task.kind === "put" ? <PutGame task={task} {...all} /> : <TellGame task={task} {...all} />
    : puzzle ? <PuzzleGame puzzle={puzzle} {...all} /> : riddle ? <RiddleGame riddle={riddle} {...all} /> : word ? <ToldGame word={word} {...all} /> : null;
}

interface Open { id: string; mode: Mode; seed: number | null; size: number; back?: ToldReturn<ToldWord> }
/**
 * «Ігри» (gamification, task-based; SENS-09, IV2-06, GAM-01): the Finnish is the move itself — a courier, a room, clues, a word to
 * explain. Everything is open from the start; there are no points, no timer and no streak, and no game is ever needed for
 * anything else. A window lights up for each task that was really done.
 */
export function GamesScreen({ repository, snapshot, onSaved, onHome, onCrossword, initialId }: Saving & { onHome: () => void; onCrossword?: () => void; initialId?: string | null }) {
  const { state } = snapshot, today = localDate(), saving = { repository, snapshot, onSaved }, drafts = gameDrafts.read(), known = knownTaskIds(state), returns = toldReturns(toldWords, state);
  const start = (id: string): Open | null => {
    const back = returns.find(r => `${r.word.id}-back` === id), d = goodGameDraft(drafts[id], id);
    if (back) return { id, mode: "save", seed: null, size: 2, back };
    if (isNew(id)) return d && d.seed !== null ? { id, mode: "save", seed: d.seed, size: d.size } : null;
    const row = allRows.find(r => r.id === id);
    // a first answer counts once; own words may be said better any number of times
    return row ? { id, mode: known.has(id) && row.kind !== "guide" && row.kind !== "tell" && row.kind !== "ask" ? "again" : "save", seed: null, size: 2 } : null;
  };
  const [open, setOpen] = useState<Open | null>(() => initialId ? start(initialId) : null), [turn, setTurn] = useState(0), [sizes, setSizes] = useState<Record<string, number>>({});
  const go = (o: Open | null) => { setOpen(o); setTurn(n => n + 1); };
  const fresh = (id: string, size: number) => { try { gameDrafts.clear(id); } catch { /* the new one replaces it */ } go({ id, mode: "save", seed: 1 + Math.floor(Math.random() * 2_000_000_000), size }); };
  useSubScreen(open ? open.id : "list", turn);
  if (open) {
    const group = groups.find(g => g.rows.some(r => r.id === open.id)), next = group?.rows.find(r => r.id !== open.id && !known.has(r.id));
    const more = isNew(open.id) ? { label: AGAIN_UK[open.id.slice(0, 2)]!, go: () => fresh(open.id, open.size) } : next ? { label: "Наступне завдання", go: () => go(start(next.id)) } : null;
    return <OneGame key={`${open.id}:${turn}`} id={open.id} seed={open.seed} size={open.size} back={open.back ?? null} mode={open.mode} saving={saving} onExit={() => go(null)} onNext={more} />;
  }
  const due = returns.filter(r => r.opens <= today), begun = (id: string) => goodGameDraft(drafts[id], id) !== null && !(known.has(id) && !isNew(id));
  const paused = [...allRows.map(r => r.id), ...groups.flatMap(g => g.fresh ? [g.fresh.id] : [])].find(begun), done = allRows.filter(r => known.has(r.id)).length;
  // the next one: the group with the fewest done, so that all kinds take turns; easier levels first inside it
  const share = (g: Group) => g.rows.filter(r => known.has(r.id)).length / g.rows.length, nextGroup = [...groups].filter(g => share(g) < 1).sort((a, b) => share(a) - share(b))[0], next = nextGroup?.rows.find(r => !known.has(r.id));
  const lead = paused ?? (due[0] ? `${due[0].word.id}-back` : next?.id), leadGroup = groups.find(g => g.rows.some(r => r.id === lead) || g.fresh?.id === lead);
  const note = (r: Row) => { const best = known.has(r.id) ? bestTold(state, r.id) : null; return `${r.level}${begun(r.id) ? " · не завершено" : known.has(r.id) ? best ? ` · зроблено, перепитували: ${best.stops}` : " · зроблено" : ""}`; };
  return (
    <section className="panel" data-accent="writing" aria-labelledby="games-title">
      <Eyebrow accent="writing">Вивчення фінської</Eyebrow>
      <h1 id="games-title">Ігри</h1>
      <p>Тут фінська щось робить: кур'єр іде, куди скажеш, а на таці стоїть те, що замовлено твоїми словами. Усе відкрито, без балів і без часу.</p>
      {lead && <div className="path-lead" data-testid="games-lead">
        <p>{paused ? "Не завершено" : due[0] ? "На сьогодні" : done > 0 ? "Далі" : "Почни звідси"}: <strong>{isBack(lead) ? "Відгадай власне пояснення" : leadGroup?.title}</strong><br /><span className="muted">{isBack(lead) ? "Твій текст без слова: чи зрозуміло, про що він?" : leadGroup?.about}</span></p>
        <div className="actions"><button type="button" className="btn" onClick={() => go(start(lead))}>{paused ? "Продовжити" : "Грати"}</button></div>
      </div>}
      <figure className="game-town"><TownOfGames done={done} of={allRows.length} /><figcaption>Світяться вікна зроблених завдань: {done} з {allRows.length}.</figcaption></figure>
      <TrustNote many of={[...trips, ...rooms, ...faceTasks, ...cafeTasks, ...puzzles, ...riddles, ...toldWords]} />
      {groups.map(g => { const size = sizes[g.kind] ?? (g.fresh?.sizes[1] ?? g.fresh?.sizes[0])?.[0] ?? 2; return (
        <details key={g.kind} className="part-rest" data-testid={`games-${g.kind}`}>
          <summary><span>{g.title} · {g.rows.filter(r => known.has(r.id)).length} з {g.rows.length}<small>{g.about}</small></span></summary>
          {g.fresh && <div className="game-new">
            {g.fresh.sizes.length < 2 ? <span>{g.fresh.label}</span> : <label>{g.fresh.label}: <select value={size} onChange={e => setSizes(s => ({ ...s, [g.kind]: Number(e.target.value) }))}>{g.fresh.sizes.map(([n, t]) => <option key={n} value={n}>{t}</option>)}</select></label>}
            <button type="button" className="btn secondary" data-opens={g.fresh.id} onClick={() => fresh(g.fresh!.id, size)}>Почати нову</button>
            {begun(g.fresh.id) && <button type="button" className="btn secondary" onClick={() => go(start(g.fresh!.id))}>Продовжити попередню</button>}
          </div>}
          <ul className="choices" aria-label={g.title}>
            {g.kind === "told" && returns.map(b => <li key={b.word.id}><button type="button" className="choice" data-opens={`${b.word.id}-back`} disabled={b.opens > today} onClick={() => go(start(`${b.word.id}-back`))}><span>Відгадай власне пояснення</span><small>{b.opens > today ? whenUk(b.opens, today) : "уже можна"}</small></button></li>)}
            {g.rows.map(r => <li key={r.id}><button type="button" className="choice" data-opens={r.id} onClick={() => go(start(r.id))}><span>{r.title}</span><small>{note(r)}</small></button></li>)}
          </ul>
        </details>); })}
      {onCrossword && <ul className="choices"><li><button type="button" className="choice" data-opens="crossword" onClick={onCrossword}><span>Кросворд</span><small>Слова з твого словника або з теми: літери одного допомагають згадати інше</small></button></li></ul>}
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}
