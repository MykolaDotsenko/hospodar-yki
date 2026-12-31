import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMotionAllowed } from "../appearance.ts";
import { ABOUT, ALTERNATIVES, ALTERNATIVES_CHECKED, HEARD, SHOWN } from "../content/aboutFacts.ts";
import { openRecordings, photoOf } from "../content/media.ts";
import { CreditLine } from "../ui/CreditLine.tsx";
import { Icon } from "../ui/icons.tsx";
import { Showreel } from "../ui/Showreel.tsx";
import { TaskAudio } from "../ui/TaskAudio.tsx";

/** Where a claim of the page can be seen for oneself. */
export type AboutLink = "learn" | "course" | "words" | "yki" | "exam" | "writing" | "listening" | "offline" | "data";

/**
 * The first page (MVP, R12, DESIGN-02/11): what the product is, shown rather than praised. A new visitor meets it once,
 * before Home; later it opens from the foot of any screen. Outside learning, so it may use the brand's colour and one
 * presentation that plays by itself (brand identity §9, rule 10). It never says «best»: no comparison of results exists
 * (R12, docs/28), so it states dated facts, names who does a thing better, and says what the product does not promise.
 */
export function AboutScreen({ first, onStart, onOpen }: { first: boolean; onStart: () => void; onOpen: (to: AboutLink) => void }) {
  const show = useRef<HTMLHeadingElement>(null), moves = useMotionAllowed();
  const start = first ? "Почати" : "До застосунку";
  const see = () => { show.current?.scrollIntoView({ behavior: moves ? "smooth" : "auto", block: "start" }); show.current?.focus({ preventScroll: true }); };
  const Look = ({ to, children }: { to: AboutLink; children: ReactNode }) => <button type="button" className="link-btn" onClick={() => onOpen(to)}>{children}</button>;
  return (
    <div className="about">
      <section className="about-hero" aria-labelledby="about-title">
        <div className="about-in">
          <div className="about-words">
            <h1 id="about-title" tabIndex={-1}>Фінська для життя. <span>Впевненість для YKI.</span></h1>
            <p className="about-lead">Курс фінської від A1.3 до B2.1, підготовка до кожної частини YKI й повна симуляція тесту. Усі пояснення — українською.</p>
            <div className="actions">
              <button type="button" className="btn about-start" onClick={onStart}>{start}</button>
              <button type="button" className="btn about-see" onClick={see}>Подивитися, як це працює</button>
            </div>
            <p className="about-note">Без реєстрації. Без ШІ-репетитора. Прогрес лишається на твоєму пристрої.</p>
          </div>
          <Doorway moves={moves} />
        </div>
      </section>

      <section className="about-in about-part" aria-labelledby="about-reel">
        <h2 id="about-reel" ref={show} tabIndex={-1}>Від слова до дії</h2>
        <p className="about-sub">Одне справжнє завдання із застосунку: від чернетки до симуляції.</p>
        <Showreel />
      </section>

      <Listen />

      <section className="about-in about-part" aria-labelledby="about-three">
        <h2 id="about-three">Три розділи, один шлях</h2>
        <ol className="about-stairs">
          <li><span className="mode-number" aria-hidden="true">01</span><h3>Вивчення фінської</h3>
            <p>{ABOUT.courseUnits} блоків від A1.3 до B2.1: граматика крок за кроком, понад {ABOUT.words} слів із реченнями, живі записи, читання, ігри.</p>
            <Look to="learn">Відкрити навчання</Look></li>
          <li><span className="mode-number" aria-hidden="true">02</span><h3>Підготовка до YKI</h3>
            <p>Окрема сторінка для читання, аудіювання, письма й говоріння, короткі тренування з часом і план до дня іспиту.</p>
            <Look to="yki">Відкрити підготовку</Look></li>
          <li className="about-stair-exam"><span className="mode-number" aria-hidden="true">03</span><h3>Симуляція YKI</h3>
            <p>{ABOUT.fullSets} повних наборів. У кожному {ABOUT.readingQuestions} питання на читання й {ABOUT.listeningQuestions} на аудіювання, {ABOUT.writingTasks} тексти та {ABOUT.speakingTasks} завдань із говоріння. Наприкінці — слабкі місця й що робити далі.</p>
            <Look to="exam">Відкрити симуляцію</Look></li>
        </ol>
      </section>

      <section className="about-in about-part" aria-labelledby="about-market">
        <h2 id="about-market">Чим це відрізняється від інших</h2>
        <p className="about-say">Кожну окрему річ звідси має й хтось інший. Але такого поєднання — шлях від A1.3 до повної симуляції YKI, з поясненнями українською, без акаунта й без ШІ-репетитора — ми не знайшли в описі жодного з восьми переглянутих продуктів.</p>
        <p className="about-sub">Не вір на слово: кожен рядок можна відкрити просто зараз.</p>
        <dl className="about-ledger about-proof">
          <div><dt>Пояснює українською</dt><dd>Правила, розбори й переклади — українською, бо «багато днів» і <span lang="fi">monta päivää</span> побудовані по-різному. <Look to="course">Подивитися курс</Look></dd></div>
          <div><dt>Спершу твоя відповідь</dt><dd>Зразок і ключ відкриваються після твоєї спроби. Потім — та сама думка в новій ситуації. <Look to="writing">Спробувати письмо</Look></dd></div>
          <div><dt>Живі голоси</dt><dd>Понад {ABOUT.talks} уривків, де говорять справжні люди: викладачі, працівники, студенти. Синтезований голос завжди підписано. <Look to="listening">Послухати</Look></dd></div>
          <div><dt>Без ШІ-репетитора й акаунта</dt><dd>Помилки в тексті шукають правила й невелика модель фінських форм. Вони нічого не пишуть за тебе й працюють на твоєму пристрої. Лише диктування працює інакше: якщо обереш його, голос розпізнає браузер і може надіслати його на свій сервер. <Look to="data">Де мої дані</Look></dd></div>
          <div><dt>Працює без інтернету</dt><dd>Відкрий один раз, завантаж записи — і вчися в поїзді чи на дачі. <Look to="offline">Офлайн-доступ</Look></dd></div>
        </dl>
        <h3 className="about-else">Коли краще обрати інше</h3>
        <dl className="about-ledger">
          {ALTERNATIVES.map(a => (
            <div key={a.need}><dt>{a.need}</dt><dd>{a.links.map((l, i) => <span key={l.name}>{i > 0 && ", "}<a href={l.href} target="_blank" rel="noopener noreferrer">{l.name}</a></span>)} — {a.what}.</dd></div>
          ))}
          <div><dt>Щоб твоє письмо й мовлення оцінила людина</dt><dd>Викладач або курс. Застосунок цього не замінить.</dd></div>
          <div className="about-ours"><dt>Один шлях від A1.3 до симуляції YKI, українською</dt><dd><strong>Hospodar YKI</strong></dd></div>
        </dl>
        <p className="muted">Порівнювали відкриті описи станом на {ALTERNATIVES_CHECKED}, самі застосунки не випробовували; частина тверджень — слова розробників. Хто навчає краще, ніхто незалежно не вимірював, тому «найкращим» ми себе не називаємо.</p>
      </section>

      <section className="about-in about-part" aria-labelledby="about-limits">
        <h2 id="about-limits">Чого ми не обіцяємо</h2>
        <ul className="about-limits">
          <li>Що ти складеш іспит. Користь для учнів ще не вимірювали.</li>
          <li>Рівня за письмо й говоріння: його дає лише людина-оцінювач.</li>
          <li>Що вправи вичитала людина: їх вичитав і виправив мовний редактор-ШІ.</li>
          <li>Зв'язку з OPH чи Університетом Ювяскюля: це незалежний проєкт.</li>
        </ul>
      </section>

      <section className="about-end" aria-labelledby="about-last">
        <div className="about-in">
          <h2 id="about-last">Поріг відкритий.</h2>
          <button type="button" className="btn about-start" onClick={onStart}>{start}</button>
        </div>
      </section>
      <div className="about-in about-credits">
        <h2>Фото</h2>
        {["tampere-raitiovaunu-hameenkatu", SHOWN.photo].map(id => { const p = photoOf(id); return p && <CreditLine key={id} c={p.credit} />; })}
        <p className="credit">Фото обрізано.</p>
      </div>
    </div>
  );
}

/** The H of the mark as an open door: the frame is drawn, the two leaves slide away, the golden step comes last. */
function Doorway({ moves }: { moves: boolean }) {
  const svg = useRef<SVGSVGElement>(null), photo = photoOf("tampere-raitiovaunu-hameenkatu"), at = useRef(moves);
  useEffect(() => {
    const el = svg.current;
    if (!el || !at.current || typeof el.animate !== "function") return;
    const all: Animation[] = [], play = (q: string, frames: Keyframe[], delay: number, duration: number) =>
      el.querySelectorAll(q).forEach(n => all.push(n.animate(frames, { delay, duration, fill: "backwards", easing: "cubic-bezier(.2,.7,.2,1)" })));
    play(".door-frame path", [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], 100, 900);
    play(".door-leaf", [{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], 800, 1300);
    play(".door-photo", [{ transform: "scale(1.1)" }, { transform: "scale(1)" }], 800, 2200);
    play(".door-step", [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], 1900, 500);
    return () => all.forEach(a => a.cancel());
  }, []);
  return (
    <svg ref={svg} className="about-door" viewBox="0 0 520 560" aria-hidden="true" focusable="false">
      <defs><clipPath id="door-hole"><path d="M50 0H450V560H50z" /></clipPath></defs>
      <g clipPath="url(#door-hole)">
        {photo && <image className="door-photo" href={photo.url} x="-352" y="0" width="880" height="560" preserveAspectRatio="xMidYMid slice" />}
        <path className="door-leaf door-left" d="M46 -4H251V564H46z" /><path className="door-leaf door-right" d="M249 -4H454V564H249z" />
      </g>
      <g className="door-frame"><path pathLength={1} d="M50 560V0" /><path pathLength={1} d="M450 560V0" /><path pathLength={1} d="M50 385H450" /></g>
      <path className="door-step" pathLength={1} d="M452 540L502 490" />
    </svg>
  );
}

/** One short dialogue by people: hear it, answer first, then see the text. Nothing is kept or scored. */
function Listen() {
  const recording = openRecordings.find(r => r.id === HEARD.recording);
  const [chosen, setChosen] = useState<number | null>(null);
  if (!recording) return null;
  const right = chosen === HEARD.answer;
  return (
    <section className="about-listen" aria-labelledby="about-listen">
      <div className="about-in">
        <div>
          <h2 id="about-listen">Послухай десять секунд фінської</h2>
          <p className="about-sub">У громадському транспорті розмовляють двоє. Можна слухати скільки завгодно разів.</p>
          <TaskAudio context="library" src={recording.url} label="Äänite: kaksi ihmistä juttelee" />
        </div>
        <div>
          {chosen === null ? (
            <fieldset className="choices-set">
              <legend>{HEARD.question}</legend>
              <ul className="choices">{HEARD.options.map((o, i) => <li key={o}><button type="button" className="choice" onClick={() => setChosen(i)}><span>{o}</span></button></li>)}</ul>
            </fieldset>
          ) : (
            <div className="about-heard" role="status">
              <p><strong>{right ? "Так, саме це." : `Ні. Правильно: ${HEARD.options[HEARD.answer]!.replace(/^./, c => c.toLowerCase())}.`}</strong></p>
              {HEARD.lines.map(l => <p key={l.fi}><span lang="fi">{l.fi}</span><br /><span className="muted">{l.uk}</span></p>)}
              <p>Так працює кожна вправа: спершу твоя відповідь, потім текст і пояснення.</p>
              <button type="button" className="link-btn" onClick={() => setChosen(null)}>Відповісти ще раз</button>
            </div>
          )}
          <CreditLine c={recording.credit} />
        </div>
      </div>
    </section>
  );
}
