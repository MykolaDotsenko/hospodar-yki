import { useEffect, useRef, useState, type FormEvent } from "react";
import { addDiagnostic, videoClock, externalEarlierTransfer, externalEvidence, externalRecall, externalRecallEvidence, externalRecallsDue, externalReducer, externalView, laterRecallSkill,
  startExternal, externalDraft, localDate, restoreExternalDraft, EXTERNAL_MAX_CHARS,
  type ExternalEvent, type ExternalMission, type ExternalRecall, type ExternalSession, type LearnerState, knownTaskIds } from "@hospodar/domain";
import { externalMissionGroups, externalMissions } from "../content/externalMissions.ts";
import type { LearnerRepository } from "../storage/learnerRepository.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { externalDrafts, externalRecallTexts, readRecallDraft } from "../storage/practiceDrafts.ts";
import { LaterRecallRun } from "../ui/LaterRecallRun.tsx";
import { Eyebrow, ThresholdRoute } from "../ui/MissionChrome.tsx";
import { Icon } from "../ui/icons.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { VideoGone } from "../ui/VideoGone.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { dateUk, whenUk } from "../ui/formatUk.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { useSubScreen } from "../ui/useSubScreen.ts";

/** What the learner does: «Аудіювання», or «Письмо · джерело: запис» when the task is to write with the source as model. */
const skillLabel = (m: ExternalMission) => m.responseSkill === m.skill ? SKILL_UK[m.skill] : `${SKILL_UK[m.responseSkill]} · джерело: ${m.skill === "listening" ? "запис" : "текст"}`;

type Snap = { state: LearnerState; revision: number };
const STEPS = ["Джерело і твоя відповідь", "Перевір себе", "Нова ситуація"];
const STEP_INDEX = { open: 0, not_found: 0, reflect: 1, transfer: 2, done: 3 } as const;
const SKILL_UK = { listening: "Аудіювання", reading: "Читання", writing: "Письмо" } as const;
const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");

/** What a finished mission's row says about its later recall. */
function laterNote(r: ExternalRecall, today: string): string {
  return r.state === "upcoming" ? ` · без зразка — ${whenUk(r.opens, today)}` : r.state === "due" ? " · сьогодні — без зразка" : r.state === "answered" ? " · з пам'яті — зроблено" : "";
}

/**
 * Missions with an external source (packages/domain/src/externalMission.ts; CURATED-09). The recording or text opens on the
 * publisher's site; the app gives an original task, then how to check yourself, then a new situation. Nothing is scored.
 */
export function ExternalMissionScreen({ repository, snapshot, onSaved, onHome, initialId }: { repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onHome: () => void;
  /** Opened from its life place in «Моє господарство»: this exact mission. */ initialId?: string | null }) {
  const [open, setOpen] = useState<ExternalMission | null>(() => externalMissions.find(m => m.id === initialId) ?? null);
  // From «План заняття»: `<mission>-later` opens that mission's recall (the screen itself says when it is not open).
  const [recall, setRecall] = useState<ExternalMission | null>(() => externalMissions.find(m => `${m.id}-later` === initialId) ?? null);
  useSubScreen(recall ? `recall:${recall.id}` : open ? `mission:${open.id}` : "list");   // a mission starts at its top; the list returns to its row
  const done = knownTaskIds(snapshot.state);
  const today = localDate();
  const due = externalRecallsDue(externalMissions, snapshot.state, today);
  if (recall) return <LaterRecallRun of={recall} key={recall.id} id={recall.id} testId="ext" kind="Місія із зовнішнім джерелом" skill={laterRecallSkill(recall)}
    title={recall.title_fi} titleLang="fi" subtitle={recall.title_uk} laterFi={recall.later_fi ?? ""}
    away="без джерела, без зразка і без своєї тодішньої відповіді" earlierAfter="одразу після джерела"
    recallOf={(st, day) => externalRecall(recall, st, day)} evidence={(st, answer, day) => externalRecallEvidence(recall, st, answer, day)}
    earlier={d => externalEarlierTransfer(recall, d)} drafts={externalRecallTexts} maxChars={EXTERNAL_MAX_CHARS}
    listLabel="До списку місій" onList={() => setRecall(null)} repository={repository} snapshot={snapshot} onSaved={onSaved} />;
  if (open) return <ExternalRun key={open.id} m={open} repository={repository} snapshot={snapshot} onSaved={onSaved}
    onNext={() => setOpen(externalMissions.find(x => x.id !== open.id && !done.has(`${x.id}-transfer`)) ?? null)} onList={() => setOpen(null)} />;
  return (
    <section className="panel" data-accent="listening" aria-labelledby="ext-title">
      <Eyebrow accent="listening">Навчання · місії із зовнішніми джерелами</Eyebrow>
      <h1 id="ext-title">Місії із зовнішніми джерелами</h1>
      <p>Запис чи текст відкривається на сайті видавця: OPH, Kielibuusti, aoe.fi. Застосунок нічого не копіює. Він дає завдання, підказує, як перевірити себе, і пропонує нову ситуацію.</p>
      <TrustNote many of={externalMissions}>Застосунок не чує запису, який ти обрав(ла), тому нічого не оцінює.</TrustNote>
      {due.length > 0 && <section aria-labelledby="ext-recall" data-testid="ext-recalls-due">
        <h2 id="ext-recall">Сьогодні — без джерела й без зразка</h2>
        <p className="muted">Наприкінці цих місій завдання назвало день, щоб відповісти ще раз — з пам'яті. Цей день настав.</p>
        <ul className="choices" aria-label="Сьогодні — без джерела й без зразка">
          {due.map(({ mission: m, finished }) => (
            <li key={m.id}><button type="button" className="choice" data-opens={`recall:${m.id}`} onClick={() => setRecall(m)}>
              <span lang="fi">{m.title_fi}</span>
              {m.title_uk && <span className="choice-uk">{m.title_uk}</span>}
              <small>місію пройдено {dateUk(finished)} · {readRecallDraft(m.id) ? "незавершена відповідь — продовжиться" : "відповісти з пам'яті"}</small>
            </button></li>
          ))}
        </ul>
      </section>}
      {externalMissionGroups.map(g => {
        if (g.missions.length === 0) return null;
        const publishers = [...new Set(g.missions.map(m => m.publisher))];
        const onePublisher = publishers.length === 1 ? publishers[0]! : null;             // said once under the heading, not in every row
        return <section key={g.id} aria-labelledby={`ext-${g.id}`}>
          <h2 id={`ext-${g.id}`}>{g.title_uk}</h2>
          {onePublisher && <p className="muted">Видавець: {onePublisher}</p>}
          <ul className="choices" aria-label={g.title_uk}>
            {g.missions.map(m => (
              <li key={m.id}><button type="button" className="choice" data-opens={`mission:${m.id}`} onClick={() => setOpen(m)}>
                <span lang="fi">{m.title_fi}</span>
                {m.title_uk && <span className="choice-uk">{m.title_uk}</span>}
                <small>{skillLabel(m)}{m.level ? ` · ${m.level}` : ""}{onePublisher ? "" : ` · ${m.publisher}`} · {m.id in externalDrafts.read() ? "незавершена — продовжиться з того самого місця" : done.has(`${m.id}-transfer`) ? `уже пройдено${laterNote(externalRecall(m, snapshot.state, today), today)}` : "ще не пройдено"}</small>
              </button></li>
            ))}
          </ul>
        </section>;
      })}
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

function ExternalRun({ m, repository, snapshot, onSaved, onNext, onList }: { m: ExternalMission; repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onNext: () => void; onList: () => void }) {
  // COG-11: an unfinished mission continues where it was left; a frozen answer is never re-opened by a reload.
  const [kept] = useState(() => restoreExternalDraft(externalDrafts.read()[m.id], m));
  const [s, setS] = useState<ExternalSession>(() => kept?.session ?? startExternal(m));
  const [value, setValue] = useState(kept?.value ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  useEffect(() => {
    if (saved) return;
    const d = externalDraft(s, value);
    try { if (d) externalDrafts.write(m.id, d); else externalDrafts.clear(m.id); setDraftError(null); }
    catch { setDraftError("Браузер не зберіг незавершений урок: після перезавантаження він почнеться заново."); }
  }, [s, value]);
  const busy = useRef(false);
  const v = externalView(s, m);

  function step(e: ExternalEvent) {
    setError(null);
    try { setS(externalReducer(s, m, e)); setValue(""); }
    catch (err) { setError(code(err) === "EMPTY" ? "Спершу напиши відповідь." : "Цей крок зараз недоступний."); }
  }
  async function finish(e: FormEvent) {
    e.preventDefault();
    if (busy.current || saved) return;
    let finished: ExternalSession;
    try { finished = externalReducer(s, m, { type: "SUBMIT_TRANSFER", text: value }); }
    catch { setError("Спершу напиши відповідь."); return; }
    busy.current = true; setSaving(true); setError(null);
    try {
      let next = snapshot.state;
      for (const ev of externalEvidence(finished, m)) next = addDiagnostic(next, ev);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();                          // success only after a fresh, exact readback
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      onSaved(verified); setS(finished); setSaved(true); setValue("");
      try { externalDrafts.clear(m.id); } catch { /* saved; a leftover draft is refused on restore */ }
    } catch (err) {
      setError(`Не збережено (${code(err)}). Твій текст залишився в полі. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; setSaving(false); }
  }

  return (
    <section className="panel" data-accent={m.responseSkill} aria-labelledby="ext-run">
      <Eyebrow accent={m.responseSkill}>Місія із зовнішнім джерелом · {skillLabel(m)}{m.level ? ` · ${m.level}` : ""}</Eyebrow>
      <h1 id="ext-run" lang="fi">{m.title_fi}</h1>
      {m.title_uk && <p className="muted">{m.title_uk}</p>}
      <ThresholdRoute steps={STEPS} current={STEP_INDEX[s.phase]} accent={m.responseSkill} />
      <TrustNote of={m} />
      {kept && !saved && <p className="feedback" role="status" data-testid="lesson-restored">Незавершену місію відновлено з цього пристрою — з того самого кроку; дана відповідь не змінюється.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {s.phase === "open" && (
        <form onSubmit={e => { e.preventDefault(); step({ type: "ANSWER", text: value }); }} noValidate>
          {m.note_uk && <p>{m.note_uk}</p>}
          <SegmentLine m={m} />
          <VideoGone url={v.firstUrl} />
          <p><a className="btn secondary" href={v.firstUrl!} target="_blank" rel="noopener noreferrer" data-testid="ext-source">
            {m.video ? "Відкрити відео на YouTube" : `${m.skill === "listening" ? "Відкрити запис" : "Відкрити матеріал"} на ${m.firstHost}`} ↗</a></p>
          <p className="prompt" lang="fi">{v.prompt_fi}</p>
          <label className="field" htmlFor="ext-answer">Твоя відповідь фінською, своїми словами (без оцінки)</label>
          <textarea id="ext-answer" className="answer" lang="fi" rows={4} maxLength={EXTERNAL_MAX_CHARS} value={value} onChange={e => setValue(e.target.value)} />
          <FinnishLetters target="ext-answer" />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions">
            <button type="submit" className="btn">Відповісти</button>
            <button type="button" className="btn secondary" onClick={() => step({ type: "NOT_FOUND" })}>{m.video ? "Відео не відкривається" : "Не можу знайти запис чи матеріал"}</button>
          </div>
          <p className="muted">Відповідай лише про те, що справді почув(ла) чи прочитав(ла). Можна зробити перерву: незавершена місія збережеться на цьому пристрої й продовжиться з того самого місця.</p>
        </form>
      )}
      {s.phase === "not_found" && (
        <p className="feedback" role="status" data-testid="ext-not-found">Гаразд, нічого не збережено й нічого не вигадано. {m.video ? "Відео на YouTube іноді прибирають або обмежують у деяких країнах" : "Сторінки видавців іноді змінюються"}: спробуй іншу місію.</p>
      )}

      {s.phase === "reflect" && (
        <>
          <p><strong>Твоя відповідь:</strong> <span lang="fi">{v.ownAnswer}</span></p>
          <p className="feedback" role="status" data-testid="ext-reflection"><UkWithFi text={v.reflection_uk} /></p>
          {m.video && v.firstUrl && <>
            <SegmentLine m={m} />
            <p><a className="btn secondary" href={v.firstUrl} target="_blank" rel="noopener noreferrer" data-testid="ext-source-again">Відкрити відео ще раз ↗</a></p>
          </>}
          {v.afterUrl && <p data-testid="ext-teacher-page">Тепер можна звірити з матеріалами вчителя на сайті видавця:{" "}
            <a href={v.afterUrl} target="_blank" rel="noopener noreferrer">сторінка з відповідями ↗</a></p>}
          <div className="actions"><button type="button" className="btn" onClick={() => step({ type: "CONTINUE" })}>Далі: нова ситуація</button></div>
        </>
      )}

      {s.phase === "transfer" && v.transfer_fi && (
        <form onSubmit={e => void finish(e)} noValidate>
          <p className="muted">Нова ситуація, без джерела</p>
          <p className="prompt" lang="fi">{v.transfer_fi}</p>
          <label className="field" htmlFor="ext-transfer">Скажи вголос і запиши свої репліки фінською (без оцінки)</label>
          <textarea id="ext-transfer" className="answer" lang="fi" rows={4} maxLength={EXTERNAL_MAX_CHARS} disabled={saving} value={value} onChange={e => setValue(e.target.value)} />
          <FinnishLetters target="ext-transfer" disabled={saving} />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn" disabled={saving}>{saving ? "Зберігаю…" : "Зберегти й завершити"}</button></div>
        </form>
      )}

      {saved && <>
        <p className="feedback" role="status"><Icon name="ok" /> Місію збережено на цьому пристрої — без оцінки.</p>
        {v.later_fi && (() => {
          const r = externalRecall(m, snapshot.state);
          return r.state === "upcoming" || r.state === "due"
            ? <p data-testid="ext-later">Відповісти ще раз, з пам'яті — {r.state === "due" ? "сьогодні" : whenUk(r.opens, localDate())}: <span lang="fi">{v.later_fi}</span>{" "}
                Місія з'явиться в списку місій і в «Твоєму наступному кроці» — без джерела, без зразка і без твоєї сьогоднішньої відповіді.</p>
            : <p data-testid="ext-later">Через кілька днів, без зразка (за бажанням): <span lang="fi">{v.later_fi}</span></p>;
        })()}
      </>}
      <div className="actions">
        {saved && <button type="button" className="btn" onClick={onNext}>Наступна місія</button>}
        <button type="button" className="btn secondary" disabled={saving} onClick={onList}>До списку місій</button>
      </div>
    </section>
  );
}

/** The part of a long video the task is about, with the times a video player shows; the link opens at its start. */
function SegmentLine({ m }: { m: ExternalMission }) {
  const g = m.segment;
  if (!g) return null;
  return (
    <p data-testid="ext-segment">
      Дивись лише розділ <span lang="fi">«{g.label_fi}»</span>: <span className="time-range">{videoClock(g.start)}–{g.end === null ? "до кінця відео" : videoClock(g.end)}</span>.
      {g.start > 0 && <> Посилання відкриває відео одразу з {videoClock(g.start)}.</>}
    </p>
  );
}
