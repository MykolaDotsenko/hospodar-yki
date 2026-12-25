import { useEffect, useState, type FormEvent } from "react";
import { addDiagnostic, hasDiagnosticEvidence, type LearnerState, type Skill } from "@hospodar/domain";
import { mediaUnits, dialectRecordings, everydayRecordings, illustrations, librivoxWorks, pictures, segmentsOf, sourceTitle, videoQuestions, videos, videosWithoutCaptions } from "../content/media.ts";
import { mediaFor, videoLessons } from "../content/listening.ts";
import { externalLinks } from "../content/externalLinks.ts";
import { learnMore } from "../content/learnMore.ts";
import type { LearnerRepository } from "../storage/learnerRepository.ts";
import { TrustNote } from "../ui/TrustNote.tsx";
import { showsDraft } from "../content/release.ts";
import { durationUk } from "../ui/formatUk.ts";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { EchoPlayer } from "../ui/EchoPlayer.tsx";
import { ECHO_BOUNDARIES_REVIEWED, echoCues } from "../content/echo.ts";
import { levelRange, levelUk } from "../ui/formatUk.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { CreditLine } from "../ui/CreditLine.tsx";
import { VideoGone } from "../ui/VideoGone.tsx";

type Snap = { state: LearnerState; revision: number };
type Tab = "voices" | "video" | "pictures" | "illustrations" | "links";
const TABS: [Tab, string][] = [["voices", "Живі голоси"], ["video", "Відео"], ["pictures", "Фото-ситуації"], ["illustrations", "Ілюстрації"], ["links", "Зовнішні джерела"]];
const TOPIC_UK: Record<string, string> = { dialects: "діалект", travel_social: "розмова в місті", services_travel_time: "числа й час", culture_society: "суспільство й культура",
  interaction: "взаємодія", speaking_repair: "перепитування", communication: "спілкування", politeness: "ввічливість", follow_up_questions: "уточнення", travel_city: "місто", pronunciation: "вимова", public_transport: "громадський транспорт", everyday: "щоденне життя", shopping: "покупки", health: "здоров’я", shopping_health: "покупки й здоров’я", politeness_services: "ввічливе обслуговування", greetings_services: "привітання", greetings_daily_routine: "привітання", food_dietary_preferences: "харчові вподобання", refusing_strongly_politeness: "відмова" };
/** Short phrases and counting: the task is to say it aloud, not to summarise it. */
const REPEAT_ALOUD = new Set(["interaction", "speaking_repair", "communication", "services_travel_time"]);
type OpenRecording = (typeof everydayRecordings)[number];
const PICTURE_PROMPT_FI = "Kuvaile kuvaa: Missä paikka on? Mitä siellä voi tehdä? Mitä sinä tekisit siellä?";

/** Licensed repo media. Every item: learner-started playback, visible credit + licence + source; notes saved ungraded. */
export function MediaScreen({ repository, snapshot, onSaved, onHome, onLesson, focus, back }: { repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onHome: () => void;
  /** Opens a video as a listening task: own answers first, the captions as help or afterwards. */
  onLesson?: (lessonId: string) => void;
  /** «echo»: opened from the speaking area — the first recording with an echo player, its phrases open, focus on them. */
  focus?: "echo" | null;
  back?: { label: string; go: () => void } }) {
  const [tab, setTab] = useState<Tab>("voices");
  // After the App's own scroll-to-top and heading focus (a layout effect): the card's title stays in view above the player.
  useEffect(() => {
    if (focus !== "echo") return;
    const box = document.querySelector<HTMLDetailsElement>('details[data-testid^="echo-"]');
    if (!box) return;
    box.open = true;
    box.closest("li")?.scrollIntoView({ block: "start" });
    box.querySelector("summary")?.focus({ preventScroll: true });
  }, [focus]);
  const note = (taskId: string, skill: Skill, label: string, prompt?: string) =>
    <NoteForm key={taskId} taskId={taskId} skill={skill} label={label} prompt={prompt} repository={repository} snapshot={snapshot} onSaved={onSaved} />;
  /** One whole open recording with a task of its own: a gist note for talk, «repeat aloud» for a short phrase or numbers. */
  const recording = (r: OpenRecording) => {
    const parts = segmentsOf(r.path);
    const cues = echoCues.get(r.id);                                    // phrase by phrase, to repeat aloud (shadowing)
    const level = r.level ? levelRange(r.level) : null;
    return (
      <li key={r.id} className="media-card" data-testid={`recording-${r.id}`}>
        <h3 lang="fi">{r.title_fi ?? sourceTitle(r.credit.source, r.id)}</h3>
        <p className="muted">{TOPIC_UK[r.topic ?? ""] ?? r.topic}{level && <> · орієнтовно <span className="level-range">{level}</span></>}</p>
        <Player kind="audio" src={r.url} label="Увесь запис" />
        {parts.length > 0 && (
          <details className="why"><summary>Слухати частинами ({parts.length})</summary>
            <p className="muted">Межі частин нарізано за часом і ще не перевірено за змістом.</p>
            <ol className="parts">{parts.map((p, i) => <li key={p.id}><Player kind="audio" src={p.url} label={`Частина ${i + 1}`} /></li>)}</ol>
          </details>
        )}
        {cues && (
          <details className="why" data-testid={`echo-${r.id}`}>
            <summary>Повторювати за голосом — фраза за фразою ({cues.length})</summary>
            <EchoPlayer src={r.url} cues={cues} title={r.title_fi ?? sourceTitle(r.credit.source, r.id)} reviewed={ECHO_BOUNDARIES_REVIEWED} />
          </details>
        )}
        <CreditLine c={r.credit} />
        {r.model_source_note_uk && <p className="muted">Повний запис перекодовано в OGG без монтажу; перевірка звучання очікується.</p>}
        {REPEAT_ALOUD.has(r.topic ?? "") || (r.approx_duration_seconds !== undefined && r.approx_duration_seconds <= 20)
          ? <p data-testid={`repeat-aloud-${r.id}`}>Послухай і повтори вголос — так само, як у записі. {cues ? "Нічого не оцінюється." : "Нічого не записується й не оцінюється."}</p>
          : note(`media-${r.id}`, "listening", "Про що запис? Своїми словами (фінською, без оцінки)")}
      </li>
    );
  };
  return (
    <section className="panel" aria-labelledby="md-title">
      <p className="eyebrow">Навчання · медіатека</p>
      <h1 id="md-title">Медіатека</h1>
      <p>Лише матеріали з перевіреними правами: автор і ліцензія вказані біля кожного. Нічого не вмикається само — ти запускаєш відтворення.</p>
      <TrustNote many of={mediaUnits}>Нотатки зберігаються без оцінки.</TrustNote>
      <div className="tabs media-tabs" role="tablist" aria-label="Тип матеріалу">
        {TABS.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className="tab" onClick={() => setTab(id)}>{label}</button>)}
      </div>
      <div role="tabpanel">
        {tab === "voices" && (
          <>
            <h2>Один текст — різні голоси</h2>
            <p className="muted">Читання художніх текстів людьми (LibriVox, суспільне надбання). Літературна мова — не розмовна B1. Частини розрізано на паузах читця; після кожної частини можна зупинитися.</p>
            {librivoxWorks.map(w => (
              <article key={w.work} className="media-card">
                <h3 lang="fi">{w.work} <span className="muted">· {w.writer}</span></h3>
                {w.narrators.length > 1 && <p>Той самий текст читають {w.narrators.length} різні голоси — порівняй, як звучать ті самі слова.</p>}
                {w.narrators.map(n => (
                  <details key={n.narrator} className="why">
                    <summary>Читає {n.narrator} · {n.parts.length} частин</summary>
                    <ol className="parts">{n.parts.map(p => (
                      <li key={p.id}><Player kind="audio" src={p.url} label={`Частина ${p.path.match(/part-(\d+)/)?.[1] ?? ""}`} /></li>
                    ))}</ol>
                    <CreditLine c={n.parts[0]!.credit} />
                  </details>
                ))}
                {note(`media-${w.narrators[0]!.parts[0]!.id}`, "listening", "Про що текст? Своїми словами (фінською, без оцінки)", w.questions.find(q => q.kind === "gist")?.prompt_fi)}
              </article>
            ))}
            <h2>Відкриті записи</h2>
            <p className="muted">Від легшого до складнішого; рівень — орієнтовна оцінка редакції.</p>
            <ul className="media-grid" data-testid="open-recordings">{everydayRecordings.map(r => recording(r))}</ul>
            {dialectRecordings.length > 0 && (
              <>
                <h2>Діалекти</h2>
                <p className="muted">Зразки регіональних діалектів. Діалект — не загальна розмовна мова: слухай, щоб звикнути до різних голосів, а не щоб вивчати ці форми.</p>
                <ul className="media-grid" data-testid="dialect-recordings">{dialectRecordings.map(r => recording(r))}</ul>
              </>
            )}
          </>
        )}

        {tab === "video" && (
          <>
            {videos.length === 0 && <p>Відео відтворюються лише з субтитрами (доступність, WCAG 1.2.2). Поки що жодне відео їх не має.</p>}
            <ul className="media-grid">
              {videos.map(v => {
                // A video with a task is first watched as that task: with its captions on here, the later answers would
                // no longer be the learner's own listening. Afterwards it is free to watch again.
                const lesson = onLesson ? videoLessons.find(l => l.video_id === v.id) : undefined;
                if (lesson && !lesson.questions.every(q => hasDiagnosticEvidence(snapshot.state, q.id))) return (
                  <li key={v.id} className="media-card" data-testid={`video-task-${v.id}`}>
                    <h3 lang="fi">{lesson.title_fi}</h3>
                    <p className="muted">{lesson.level_target} · {durationUk(v.duration_seconds)} · {lesson.voice_uk}</p>
                    {lesson.poster_path && <img src={mediaFor(lesson).poster ?? undefined} alt="" width={640} height={360} loading="lazy" className="media-img" />}
                    <p>Спершу подивися як завдання: власні відповіді, потім ключі, субтитри й текст. Після цього відео відкрите й тут.</p>
                    <div className="actions"><button type="button" className="btn" onClick={() => onLesson!(lesson.id)}>Дивитися із завданням</button></div>
                    <CreditLine c={v.credit} />
                  </li>
                );
                return (
                <li key={v.id} className="media-card">
                  <h3 lang="fi">{lesson?.title_fi ?? sourceTitle(v.credit.source, v.id)}</h3>
                  <p className="muted">{durationUk(v.duration_seconds)} · фінські субтитри</p>
                  <video className="media-video" controls preload="none" src={v.url} poster={(lesson && mediaFor(lesson).poster) ?? undefined} width={640} height={360} playsInline
                    aria-label={`Відео: ${lesson?.title_fi ?? sourceTitle(v.credit.source, v.id)}`}>
                    <track kind="captions" srcLang="fi" label="Suomi" src={v.captions} default />
                  </video>
                  <CreditLine c={v.credit} />
                  <VideoQuestions id={v.id} />
                  {note(`media-${v.id}`, "listening", videoQuestions(v.id).length ? "Твої відповіді на питання (фінською, без оцінки)" : "Що ти зрозумів(ла)? (фінською, без оцінки)")}
                </li>
                );
              })}
              {videosWithoutCaptions.map(v => (
                <li key={v.id} className="media-card unavailable">
                  <h3 lang="fi">{sourceTitle(v.credit?.source ?? null, v.id)}</h3>
                  <p><strong>Поки недоступне тут:</strong> немає субтитрів. Відео з'явиться, коли вони будуть готові.</p>
                  {v.credit?.source && <p><a href={v.credit.source} target="_blank" rel="noopener noreferrer">Подивитися на сайті джерела ↗</a></p>}
                  {v.credit && <CreditLine c={v.credit} />}
                  <VideoQuestions id={v.id} />
                </li>
              ))}
            </ul>
          </>
        )}

        {tab === "pictures" && (
          <ul className="media-grid">
            {pictures.map(p => (
              <li key={p.id} className="media-card">
                <img src={p.url} alt={p.alt_fi} lang="fi" width={p.width} height={p.height} loading="lazy" className="media-img" />
                <p className="prompt" lang="fi">{PICTURE_PROMPT_FI}</p>
                <CreditLine c={p.credit} />
                {note(`media-${p.id}`, "writing", "Твій опис (3–5 речень фінською, без оцінки)")}
              </li>
            ))}
          </ul>
        )}

        {tab === "illustrations" && (
          <ul className="media-grid">
            {illustrations.map(i => (
              <li key={i.id} className="media-card">
                <img src={i.url} alt={i.alt_uk} width={240} height={240} className="media-img media-svg" />
                <p lang="fi">{i.alt_fi}</p>
                <CreditLine c={i.credit} />
              </li>
            ))}
          </ul>
        )}

        {tab === "links" && (
          <>
            <p>Усе тут відкривається на сайті автора чи видавця. Застосунок нічого не завантажує, не копіює й не вбудовує.</p>
            {learnMore.map(g => g.links.length > 0 && (
              <section key={g.id} className="learn-more" aria-labelledby={`lm-${g.id}`} data-testid={`learn-more-${g.id}`}>
                <h2 id={`lm-${g.id}`}>{g.title_uk}</h2>
                <p className="muted"><UkWithFi text={g.about_uk} /></p>
                <ul className="learn-more-list">
                  {g.links.map(l => (
                    <li key={l.id}>
                      <a href={l.url} target="_blank" rel="noopener noreferrer"><span lang="fi">{l.title}</span> ↗</a>
                      <p className="muted">{[l.by, l.level, l.host].filter(Boolean).join(" · ")}</p>
                      <p><UkWithFi text={l.why_uk} /></p>
                      {l.prompt_fi && <p>Після перегляду спробуй сам(а){showsDraft(l.id) ? " (завдання ще не вичитано)" : ""}: <span lang="fi">{l.prompt_fi}</span></p>}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            <h2>Відео на YouTube</h2>
            <ul className="media-grid">
              {externalLinks.map(l => (
                <li key={l.id} className="media-card">
                  <h3 lang="fi">{l.title}</h3>
                  <p className="muted">{l.creator}{l.cefr_estimate ? ` · ${levelUk(l.cefr_estimate)}` : ""}</p>
                  {l.model_answer_shown_in_video && (               /* own attempt first, the model only after (LE-01) */
                    <p data-testid="model-answer-note">У відео є зразкова відповідь. Спершу виконай завдання сам(а), потім дивись, як відповіли там.</p>
                  )}
                  {l.original_question_seeds?.length ? (                 /* own Finnish questions: the note stays until an editor round checked them */
                    <><p>Питання до перегляду{showsDraft(l.id) ? " (ще не вичитано)" : ""}:</p><ul lang="fi">{l.original_question_seeds.map(q => <li key={q.id}>{q.prompt_fi}</li>)}</ul></>
                  ) : null}
                  {l.chapters?.some(c => c.title_fi && Number.isSafeInteger(c.start_seconds) && c.start_seconds >= 0) && (
                    <details><summary>Розділи за описом автора (ще не перевірені)</summary>
                      <ul>{l.chapters.filter(c => c.title_fi && Number.isSafeInteger(c.start_seconds) && c.start_seconds >= 0).map(c => (
                        <li key={c.start_seconds}><a href={`${l.url}&t=${c.start_seconds}s`} target="_blank" rel="noopener noreferrer">
                          {Math.floor(c.start_seconds / 60)}:{String(c.start_seconds % 60).padStart(2, "0")} · <span lang="fi">{c.title_fi}</span> ↗
                        </a></li>
                      ))}</ul>
                    </details>
                  )}
                  <VideoGone url={l.url} />
                  <p><a className="btn secondary" href={l.url} target="_blank" rel="noopener noreferrer">Відкрити на {l.host} ↗</a></p>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <div className="actions">
        {back && <button type="button" className="btn secondary" onClick={back.go}>{back.label}</button>}
        <button type="button" className="btn secondary" onClick={onHome}>На головну</button>
      </div>
    </section>
  );
}

/** Audio only. Video is rendered inline with a mandatory captions <track> (A11Y-03), never through this helper. */
function Player({ src, label }: { kind: "audio"; src: string; label: string }) {
  return <figure className="player"><figcaption>{label}</figcaption><audio controls preload="none" src={src} aria-label={label} /></figure>;
}

function NoteForm({ taskId, skill, label, prompt, repository, snapshot, onSaved }: {
  taskId: string; skill: Skill; label: string; prompt?: string; repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void;
}) {
  const [text, setText] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "saved" | { error: string }>("idle");
  const id = `note-${taskId}`;
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) { setState({ error: "EMPTY" }); return; }
    setState("saving");
    try {
      onSaved(await repository.commit(addDiagnostic(snapshot.state, { skill, taskId, status: "ungraded", response: `[media note] ${text.trim()}` }), snapshot.revision));
      setState("saved"); setText("");
    } catch (err) { setState({ error: String((err as { code?: string })?.code ?? "SAVE_FAILED") }); }
  }
  return (
    <form onSubmit={e => void submit(e)} noValidate className="note-form">
      {prompt && <p lang="fi" className="muted">{prompt}</p>}
      <label className="field" htmlFor={id}>{label}</label>
      <textarea id={id} className="answer" lang="fi" rows={3} maxLength={1200} value={text} onChange={e => { setText(e.target.value); if (state !== "saving") setState("idle"); }} />
      <FinnishLetters target={id} />
      {typeof state === "object" && <p className="feedback error" role="alert">{state.error === "EMPTY" ? "Спершу напиши нотатку." : `НЕ збережено (${state.error}). Текст лишився тут.`}</p>}
      {state === "saved" && <p className="feedback" role="status">Збережено без оцінки.</p>}
      <div className="actions"><button type="submit" className="btn secondary" disabled={state === "saving"}>{state === "saving" ? "Зберігаю…" : "Зберегти нотатку"}</button></div>
    </form>
  );
}

/** Questions to a video (no key: the answer is an ungraded note). Finnish first; the Ukrainian wording only on request. */
function VideoQuestions({ id }: { id: string }) {
  const qs = videoQuestions(id);
  if (!qs.length) return null;
  return (
    <div className="video-questions" data-testid={`video-questions-${id}`}>
      <h4>Питання до відео</h4>
      <ol>{qs.map(q => <li key={q.id} lang="fi">{q.prompt_fi}</li>)}</ol>
      <details><summary>Питання українською</summary><ol>{qs.map(q => <li key={q.id}>{q.prompt_uk}</li>)}</ol></details>
    </div>
  );
}
