import { useState } from "react";
import {
  askEnd, cafeEnd, cafeLine, extraItems, findEnd, goodQuestions, kitchenModel, leftToSay, missedOrders, openFaces, replayAsk, replayCafe, replayFind, traitLine, trayOf,
  CAFE_ITEMS, type CafeTask, type FaceTask,
} from "@hospodar/domain";
import { FaceBoard, trayEmpty, TrayView } from "../ui/FaceBoard.tsx";
import { countUk } from "../ui/formatUk.ts";
import { Ask, ASKED, Before, End, ended, Frame, heard, Lines, Mend, Message, Notes, OwnWords, Said, Synthetic, useGame, type Play } from "./gameParts.tsx";

/** «Знайди людину» and «Кав'ярня» (gamification, task-based, information-gap-decisions, evidence-guided-listening; SENS-09, IV2-06). */
const PEOPLE = ["людина", "людини", "людей"] as const, QUESTIONS = ["питання", "питання", "питань"] as const;

/** By ear: whom does the description fit? */
export function FindGame({ task, ...play }: Play & { task: FaceTask }) {
  const [game] = useState(() => openFaces(task)), says = game.says.map(s => traitLine(s.trait, s.yes)), fi = says.map(s => s.fi), voices = heard(task.id, fi);
  const g = useGame(task.id, play, voices ? [] : ["text"], e => ended(findEnd(game, e))), r = replayFind(game, g.events), [chosen, setChosen] = useState<string | null>(null), wrong = r.taps.filter(t => t !== game.target).at(-1) ?? null;
  return (
    <Frame accent="listening" name="Знайди людину" title={r.phase === "done" ? r.right ? "Так, про цю людину" : "Ось про кого мова" : task.title_uk || "Про кого мова?"} step={r.phase} game={g} mode={play.mode}>
      {r.phase !== "done" ? <>
        {r.phase === "find" && <p>Послухай опис і знайди людину на малюнку. Кожне речення відкидає когось іще.</p>}
        {r.phase === "again" && <p className="feedback warn" role="status">Ні, <span lang="fi">{r.taps[0]}</span> не підходить. Ось текст: перевір кожне речення.</p>}
        {voices && <Said voices={voices} name="Опис" />}
        {r.text && <Lines fi={fi} />}
      </> : <p className="feedback" role="status">{r.right ? "З першого разу: " : r.taps.at(-1) === game.target ? "З другого разу: " : "Це "}<strong lang="fi">{game.target}</strong>.</p>}
      <FaceBoard faces={game.faces} chosen={chosen} onPick={r.phase === "done" ? null : setChosen} target={r.phase === "done" ? game.target : null} wrong={wrong} label="Люди на малюнку" />
      {r.phase !== "done" ? <>
        <p role="status" className="game-choice">{chosen ? <>Обрано: <strong lang="fi">{chosen}</strong></> : "Торкнися людини на малюнку."}</p>
        <div className="actions">
          <button type="button" className="btn" disabled={!chosen || g.saving} onClick={() => void g.act(`tap:${chosen}`).then(ok => { if (ok) setChosen(null); })}>Це ця людина</button>
          {!r.text && <button type="button" className="btn secondary" onClick={() => void g.act("text")}>Показати текст</button>}
        </div>
        {!r.text && <p className="muted">З текстом це буде читання, а не аудіювання.</p>}
      </> : <>
        {voices && <Said voices={voices} after name="Опис" />}
        <Lines fi={fi} uk={says.map(s => s.uk)} />
        {voices && <Synthetic />}
        <End {...play} />
      </>}
    </Frame>
  );
}

/** The learner asks; the answers take people away. */
export function AskGame({ task, ...play }: Play & { task: FaceTask }) {
  const [game] = useState(() => openFaces(task)), g = useGame(task.id, play, [], e => ended(askEnd(game, e))), r = replayAsk(game, g.events), last = r.log.at(-1), [chosen, setChosen] = useState<string | null>(null);
  const model = goodQuestions(game), stuck = last?.answers.find(a => a.q.ask)?.q.ask ?? null, answers = last?.answers.filter(a => a.yes !== null && a.q.trait) ?? [], lines = answers.map(a => traitLine(a.q.trait!, a.yes!)), voices = lines.length > 0 ? heard("gl-faces-said", lines.map(l => l.fi)) : null;
  const named = g.events.at(-1)?.startsWith("tap:") ? g.events.at(-1)!.slice(4) : last?.answers.find(a => a.q.guess)?.q.guess ?? null, notes = last?.answers.flatMap(a => a.q.notes) ?? [], tapped = !!g.events.at(-1)?.startsWith("tap:");
  const one = r.left.length === 1;
  return (
    <Frame accent="writing" name="Знайди людину" title={r.done ? <>Це <span lang="fi">{game.target}</span></> : task.title_uk || "Кого загадано?"} step={r.done ? "done" : "ask"} game={g} mode={play.mode}>
      {!r.done && r.log.length === 0 && <p>Загадано одну людину з дванадцяти. Питай фінською про те, що видно на малюнку. Відповідь буде «так» або «ні», і всі, кого вона не стосується, відпадуть.</p>}
      {r.done && <div className="feedback" role="status" data-testid="game-result">
        <p>{countUk(r.questions, QUESTIONS)}. Якщо щоразу питати про ознаку половини людей, вистачить {model.length + 1}. {r.stops > 0 ? `Перепитували: ${countUk(r.stops, ASKED)}.` : "Жодного разу не перепитували."}{r.wrong.length > 0 && <> Названо не тих: <span lang="fi">{r.wrong.join(", ")}</span>.</>}</p>
        <Notes notes={r.log.flatMap(l => l.answers.flatMap(a => a.q.notes))} />
      </div>}
      <FaceBoard faces={game.faces} left={r.left} chosen={chosen} onPick={!r.done && r.questions > 0 ? setChosen : null} target={r.done ? game.target : null} wrong={!r.done && named && r.wrong.includes(named) ? named : null} label="Люди на малюнку" />
      {!r.done ? <>
        {last && <div className={stuck ? "feedback warn" : "feedback"} role="status" data-testid="game-reply">
          {!tapped && <p className="own-answer-text" lang="fi">{last.text}</p>}
          {!tapped && answers.map((a, i) => <p key={i}><strong lang="fi">{a.yes ? "Kyllä." : "Ei."} {lines[i]!.fi}</strong><br /><span className="muted">{lines[i]!.uk}</span> {a.gone > 0 ? `Відпало: ${countUk(a.gone, PEOPLE)}.` : "Ніхто не відпав: це вже було відомо."}</p>)}
          {named && r.wrong.includes(named) && <p><strong lang="fi">Ei, se ei ole {named}.</strong><br /><span className="muted">Ні, загадано іншу людину.</span></p>}
          {!tapped && stuck && <><Ask who="Відповідь" ask={stuck} /><Mend on={leftToSay(last.text, last.answers.map(a => ({ said: a.q.said, ask: a.q.ask }))) !== ""} /></>}
          <p>{one ? <>Лишилася одна людина: <strong lang="fi">{r.left[0]}</strong>. Назви її.</> : `Лишилося: ${countUk(r.left.length, PEOPLE)}.`}</p>
          {!tapped && <Notes notes={notes} />}
        </div>}
        {!tapped && voices && <Said key={r.log.length} voices={voices} after name="Відповідь" />}
        <Message g={g} label={one ? "Назви людину: Onko se …?" : "Постав питання фінською"} send="Запитати" rest={text => leftToSay(text, replayAsk(game, [...g.events, `say:${text}`]).log.at(-1)?.answers.map(a => ({ said: a.q.said, ask: a.q.ask })) ?? [])} canReset={false} onReset={() => {}} />
        {chosen && r.left.includes(chosen) && <div className="actions"><button type="button" className="btn secondary" disabled={g.saving} onClick={() => void g.act(`tap:${chosen}`, g.value).then(ok => { if (ok) setChosen(null); })}>Це <span lang="fi">{chosen}</span></button></div>}
        <details className="why"><summary>Як можна питати</summary><ul className="plain-list">
          <li><span lang="fi">Onko hänellä silmälasit?</span> — чи є в цієї людини окуляри?</li><li><span lang="fi">Onko hänellä vaaleat hiukset?</span> — чи світле волосся?</li><li><span lang="fi">Lukeeko hän? Hymyileekö hän?</span> — чи читає? чи усміхається?</li>
          <li>Слова: <span lang="fi">parta, viikset, hattu, pipo, korvakorut, kaulaliina, sininen paita, koira, kissa</span></li></ul></details>
        <Before texts={r.log.slice(0, -1).map(l => l.text)} />
      </> : <>
        {r.log.length > 0 && <OwnWords id={task.id} texts={r.log.map(l => l.text)} model={[...model, `Onko se ${game.target}?`]} hint="Hänellä on + те, що є; у запереченні — partitiivi: Hänellä ei ole partaa." />}
        <Synthetic />
        <End {...play} />
      </>}
    </Frame>
  );
}

/** Heard at the table, remembered on the way, told to the kitchen. */
export function CafeGame({ task, ...play }: Play & { task: CafeTask }) {
  const lines = task.orders.map(cafeLine), fi = lines.map(l => l.fi), voices = heard(task.id, fi), g = useGame(task.id, play, voices ? [] : ["text"], e => ended(cafeEnd(task, e)));
  const r = replayCafe(task, g.events), last = r.log.at(-1), steps = last?.steps ?? [], stuck = steps.find(s => s.ask)?.ask ?? null, notes = steps.flatMap(s => s.notes), missed = missedOrders(task, r.tray), extra = extraItems(task, r.tray), again = missed.map(i => fi[i]!), againVoices = again.length > 0 ? heard("gl-cafe-said", again) : null;
  const fresh = g.events.at(-1)?.startsWith("say:"), title = { table: task.title_uk || "Нові гості", kitchen: "На кухні", again: "Не все на місці", done: r.right ? "Усе як замовлено" : r.solved ? "Тепер усе є" : "Ось що замовляли" }[r.phase];
  return (
    <Frame accent="listening" name="Кав'ярня" title={title} step={r.phase} game={g} mode={play.mode}>
      {r.phase === "table" && <>
        <p>{r.returns > 0 ? "Гості повторюють замовлення." : `Гості роблять замовлення: їх ${task.orders.length}. Послухай, запам'ятай, що і скільки, а потім скажи кухні.`}{r.returns === 0 && task.orders.length >= 4 && " Однакове від різних гостей треба скласти разом."}</p>
        {voices && <Said voices={voices} name="Замовлення" />}
        {r.text && <Lines fi={fi} />}
        <div className="actions">
          <button type="button" className="btn" onClick={() => void g.act("go", g.value)}>На кухню</button>
          {!r.text && <button type="button" className="btn secondary" onClick={() => void g.act("text", g.value)}>Показати текст</button>}
        </div>
        <p className="muted">На кухні записів уже не буде, але до столу можна повернутися.{!r.text && " З текстом це буде читання, а не аудіювання."}</p>
      </>}
      {r.phase === "again" && <div className="feedback warn" role="status" data-testid="cafe-missed">
        {missed.length > 0 && <><p>Ці гості отримали не те, що просили, і кажуть ще раз:</p><Lines fi={again} /></>}
        {extra.length > 0 && <p>Цього ніхто не замовляв: {extra.map(x => CAFE_ITEMS[x]!.uk).join(", ")}. Щоб прибрати, скажи: <span lang="fi">Ota pois yksi {CAFE_ITEMS[extra[0]!]!.nom}.</span></p>}
      </div>}
      {r.phase === "again" && againVoices && <Said voices={againVoices} after name="Замовлення ще раз" />}
      {r.phase === "done" && <div className="feedback" role="status" data-testid="game-result"><p>{r.right ? "Таця правильна з першого разу." : r.solved ? "Таця правильна з другого разу." : "Цього разу замовлення не зібралося."} {r.stops > 0 ? `Кухня перепитувала: ${countUk(r.stops, ASKED)}.` : "Кухня жодного разу не перепитувала."}{r.returns > 0 && ` До столу довелося повертатися: ${countUk(r.returns, ASKED)}.`}</p></div>}
      {r.phase !== "table" && <TrayView tray={r.phase === "done" && !r.solved ? trayOf(task.orders) : r.tray} label={r.phase === "done" ? "Замовлення гостей" : "Таця: що сказано, те й стоїть"} />}
      {(r.phase === "kitchen" || r.phase === "again") && <>
        {fresh && last && <div className={stuck ? "feedback warn" : "feedback"} role="status" data-testid="game-reply">
          <p className="own-answer-text" lang="fi">{last.text}</p>
          {stuck ? <><Ask who="Кухня" ask={stuck} /><Mend on={leftToSay(last.text, last.steps) !== ""} /></> : <p>Кухня поставила на тацю те, що сказано. Звір із тим, що пам'ятаєш.</p>}
          <Notes notes={notes} />
        </div>}
        <Message g={g} label="Скажи кухні, що і скільки" send="Сказати" rest={text => leftToSay(text, replayCafe(task, [...g.events, `say:${text}`]).log.at(-1)?.steps ?? [])} canReset={!trayEmpty(r.tray)} resetLabel="Порожня таця" onReset={() => void g.act("reset", g.value)} />
        <div className="actions">
          <button type="button" className={g.value.trim() ? "btn secondary" : "btn"} disabled={trayEmpty(r.tray) || g.saving} onClick={() => void g.act("serve", g.value)}>Віднести гостям</button>
          {r.phase === "kitchen" && <button type="button" className="btn secondary" onClick={() => void g.act("back", g.value)}>До столу: почути ще раз</button>}
        </div>
        <details className="why"><summary>Як сказати скільки</summary><ul className="plain-list"><li><span lang="fi">yksi kahvi</span> — одна кава: назва без змін</li><li><span lang="fi">kaksi kahvia, kolme pullaa</span> — після двох і більше partitiivi в однині</li><li><span lang="fi">Ota pois yksi pulla.</span> — прибери одну булочку</li></ul></details>
      </>}
      {r.phase === "done" && <>
        {voices && <Said voices={voices} after name="Замовлення" />}
        <Lines fi={fi} uk={lines.map(l => l.uk)} />
        {r.log.length > 0 && <><Notes notes={r.log.flatMap(l => l.steps.flatMap(s => s.notes))} /><OwnWords id={task.id} texts={r.log.map(l => l.text)} model={[kitchenModel(task)]} /></>}
        {voices && <Synthetic />}
        <End {...play} />
      </>}
    </Frame>
  );
}
