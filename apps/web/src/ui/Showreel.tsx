import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import { useMotionAllowed } from "../appearance.ts";
import { ABOUT, SHOWN } from "../content/aboutFacts.ts";
import { photoOf } from "../content/media.ts";
import { Icon } from "./icons.tsx";

/**
 * «Від слова до дії»: one real task of the app told in five scenes (brand identity §9, the first page only). One clock
 * drives everything, so pause, a step and the still version are the same picture at another moment. It plays once, when it
 * comes into view; a pause is always there; it never loops and has no sound. With reduced motion or the calm view it does
 * not move at all: each step shows its finished scene. The steps beside it say in words what the scenes show, so the
 * picture itself is hidden from screen readers.
 */
export const SCENES = [
  { id: "situation", ms: 5200, title: "Справа з життя", text: "У ванній волога на стіні. Треба написати управителю будинку: де, відколи й чого ти хочеш." },
  { id: "draft", ms: 7200, title: "Спершу ти", text: "Пишеш фінською як умієш. Зразка ще не видно, тому пам'ять працює по-справжньому." },
  { id: "check", ms: 6400, title: "Потім розбір", text: "Перевірка прямо на пристрої знаходить місце, показує правильну форму й пояснює українською, чому так." },
  { id: "return", ms: 6800, title: "Повернення", text: "Вивчене повертається через 1, 3, 7, 14 і 30 днів. А справа вже інша: на кухні дме з вікна." },
  { id: "exam", ms: 6400, title: "Симуляція YKI", text: "Чотири частини поспіль. За читання й аудіювання — бали, письмо й мовлення порівнюєш зі зразком." },
] as const;
const STARTS = SCENES.map((_, i) => SCENES.slice(0, i).reduce((n, s) => n + s.ms, 0));
export const TOTAL_MS = SCENES.reduce((n, s) => n + s.ms, 0);
const sceneAt = (t: number) => Math.max(0, STARTS.filter(s => t >= s).length - 1);
/** The finished picture of a scene. */
const endOf = (i: number) => STARTS[i]! + SCENES[i]!.ms - 1;

const clamp = (x: number) => Math.min(1, Math.max(0, x));
/** 0 → 1 between two moments of a scene, slowing down at the end. */
const ease = (t: number, from: number, ms: number) => 1 - (1 - clamp((t - from) / ms)) ** 3;
const rise = (p: number, by = 14): CSSProperties => ({ opacity: p, transform: `translateY(${(1 - p) * by}px)` });

/** One clock: runs while playing, a hidden tab does not advance it. */
function useClock(moves: boolean) {
  const [t, setT] = useState(0), [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing || !moves) return;
    let frame = 0, last = performance.now();
    const tick = (now: number) => {
      const step = Math.min(100, Math.max(0, now - last)); last = now;     // a frame's own time may lie before the moment it was asked for
      setT(x => Math.min(TOTAL_MS, x + step));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, moves]);
  useEffect(() => { if (t >= TOTAL_MS) setPlaying(false); }, [t]);
  return { t, setT, playing: playing && moves, setPlaying };
}

export function Showreel() {
  const moves = useMotionAllowed(), { t, setT, playing, setPlaying } = useClock(moves);
  const stage = useRef<HTMLDivElement>(null), begun = useRef(false);
  // Plays by itself once, when most of the stage is on the screen; a step or a pause made before that wins.
  useEffect(() => {
    const el = stage.current;
    if (!el || !moves || begun.current || typeof IntersectionObserver !== "function") return;
    const seen = new IntersectionObserver(es => {
      if (!es.some(e => e.isIntersecting)) return;
      seen.disconnect();
      if (!begun.current) { begun.current = true; setPlaying(true); }
    }, { threshold: .55 });
    seen.observe(el);
    return () => seen.disconnect();
  }, [moves, setPlaying]);
  const at = sceneAt(Math.min(t, TOTAL_MS - 1)), done = t >= TOTAL_MS;
  const shown = moves ? Math.min(t, TOTAL_MS - 1) : endOf(at), local = shown - STARTS[at]!;
  const go = (i: number) => { begun.current = true; setT(STARTS[i]!); if (moves) setPlaying(true); };
  const toggle = () => { begun.current = true; if (done) setT(0); setPlaying(p => done || !p); };
  return (
    <div className="reel">
      <div className="reel-stage" ref={stage} aria-hidden="true" data-testid="reel-stage" data-scene={SCENES[at]!.id} data-t={Math.round(shown)}>
        {SCENES.map((s, i) => i === 2 ? null : (
          <div key={s.id} className={`reel-scene scene-${s.id}`} data-on={i === at || (i === 1 && at === 2) ? "yes" : undefined}>
            {i === 0 && <Situation t={at === 0 ? local : 1e6} />}
            {i === 1 && <Draft t={at < 1 ? 0 : at === 1 ? local : 1e6} check={at < 2 ? -1 : at === 2 ? local : 1e6} />}
            {i === 3 && <Return t={at < 3 ? 0 : at === 3 ? local : 1e6} />}
            {i === 4 && <Exam t={at < 4 ? 0 : local} />}
          </div>
        ))}
      </div>
      <div className="reel-side">
        {/* On a phone the words of the current step stand right under the picture; the step buttons say the same to a screen reader. */}
        <div className="reel-caption" aria-hidden="true">{SCENES.map((s, i) => <p key={s.id} data-on={i === at ? "yes" : undefined}>{s.text}</p>)}</div>
        <ol className="reel-steps" aria-label="Кроки презентації">
          {SCENES.map((s, i) => (
            <li key={s.id}>
              <button type="button" aria-current={i === at ? "step" : undefined} onClick={() => go(i)}>
                <strong>{s.title}</strong><span>{s.text}</span>
              </button>
              <span className="reel-line" aria-hidden="true"><span style={{ transform: `scaleX(${i < at ? 1 : i > at ? 0 : moves ? clamp(local / s.ms) : 1})` }} /></span>
            </li>
          ))}
        </ol>
        {moves && <button type="button" className="btn secondary reel-toggle" onClick={toggle}>
          <Icon name={playing ? "pause" : "play"} /> {playing ? "Пауза" : done ? "Показати ще раз" : t === 0 ? "Показати" : "Грати далі"}</button>}
      </div>
    </div>
  );
}

function Situation({ t }: { t: number }) {
  const photo = photoOf(SHOWN.photo);
  return (
    <>
      <div className="reel-photo">{photo && <img src={photo.url} alt="" width={960} height={660} style={{ transform: `scale(${1.12 - .12 * ease(t, 0, 5200)})` }} />}</div>
      <p className="reel-task" lang="fi">{SHOWN.prompt.map((line, i) => <Fragment key={line}><span style={rise(ease(t, 700 + i * 600, 700))}>{line}</span> </Fragment>)}</p>
    </>
  );
}

/** The learner's own text appears letter by letter in a place that is already there: nothing on the sheet moves. */
function Draft({ t, check }: { t: number; check: number }) {
  const text = SHOWN.draft, typed = Math.floor(text.length * clamp((t - 500) / 5200));
  const at = text.indexOf(SHOWN.wrong), end = at + SHOWN.wrong.length, found = ease(check, 300, 600);
  const part = (from: number, to: number) => <>{text.slice(from, Math.max(from, Math.min(to, typed)))}<span className="reel-untyped">{text.slice(Math.max(from, Math.min(to, typed)), to)}</span></>;
  return (
    <>
      <p className="reel-label">{check < 0 ? "Твоя чернетка" : "Розбір тексту"}</p>
      <p className="reel-draft" lang="fi">
        {part(0, at)}
        <span className="reel-found"><span className="reel-found-mark" style={{ transform: `scaleX(${found})` }} />{part(at, end)}</span>
        {part(end, text.length)}
      </p>
      <div className="reel-fix" style={rise(ease(check, 1300, 700))}>
        <p className="reel-forms" lang="fi"><span>{SHOWN.fragment}</span><Arrow /><strong>{SHOWN.fragment}<span className="reel-ending" style={{ opacity: ease(check, 2200, 500) }}>{SHOWN.fix.slice(SHOWN.fragment.length)}</span></strong></p>
        <p style={rise(ease(check, 3000, 700), 8)}>Після <span lang="fi">monta</span> стоїть партитив однини: «багато» чого?</p>
      </div>
    </>
  );
}
const Arrow = () => <svg viewBox="0 0 40 16" width="40" height="16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M2 8h34M29 2l7 6-7 6" /></svg>;

function Return({ t }: { t: number }) {
  const walk = ease(t, 400, 3000) * (SHOWN.days.length - 1);
  return (
    <>
      <p className="reel-label">Через скільки днів</p>
      <ol className="reel-days">
        {SHOWN.days.map((d, i) => <li key={d} data-reached={walk >= i - .02 ? "yes" : undefined}><span>{d}</span></li>)}
        <span className="reel-days-line" style={{ transform: `scaleX(${walk / (SHOWN.days.length - 1)})` }} />
      </ol>
      <p className="reel-recall" lang="fi" style={rise(ease(t, 900, 600))}>monta <span className="reel-gap"><span style={{ opacity: ease(t, 2100, 500) }}>{SHOWN.fix}</span></span></p>
      <div className="reel-new" style={rise(ease(t, 3500, 800))}>
        <p className="reel-label">Нова ситуація</p>
        <p lang="fi">{SHOWN.again}</p>
      </div>
    </>
  );
}

const PARTS = [
  { skill: "reading", fi: "Luetun ymmärtäminen", got: 26, of: ABOUT.readingQuestions },
  { skill: "listening", fi: "Kuullun ymmärtäminen", got: 27, of: ABOUT.listeningQuestions },
  { skill: "writing", fi: "Kirjoittaminen", note: `${ABOUT.writingTasks} тексти · зі зразком` },
  { skill: "speaking", fi: "Puhuminen", note: `${ABOUT.speakingTasks} завдань · слухаєш себе` },
] as const;
function Exam({ t }: { t: number }) {
  return (
    <>
      <p className="reel-label">Після симуляції · приклад</p>
      <ul className="reel-parts">
        {PARTS.map((p, i) => {
          const come = ease(t, 300 + i * 450, 600), fill = ease(t, 800 + i * 450, 1400);
          return (
            <li key={p.skill} data-accent={p.skill} style={rise(come, 10)}>
              <span className="reel-part-name"><Icon name={p.skill} /> <span lang="fi">{p.fi}</span></span>
              {"got" in p ? <><strong>{Math.round(p.got * fill)} з {p.of}</strong><span className="reel-bar"><span style={{ transform: `scaleX(${p.got / p.of * fill})` }} /></span></> : <span className="reel-part-note">{p.note}</span>}
            </li>
          );
        })}
      </ul>
    </>
  );
}
