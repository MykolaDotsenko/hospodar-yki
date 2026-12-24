import { useEffect, useState } from "react";

/** Longer than any start measured on a slow device (under 3 s at a quarter of the speed, 24.12.2026): nobody reads it in an ordinary wait. */
const LONG_WAIT_MS = 6000;
/** The page opens again from the beginning; what was typed is saved on the way out (ui/leaveFlush.ts). */
const Again = () => <div className="actions"><button type="button" className="btn" onClick={() => location.reload()}>Спробувати ще раз</button></div>;

/**
 * «Відкриваю…» while a screen or the learner's progress is on its way (MVP-07, UX-04). The browser's storage gives no error
 * when it does not answer, so after some seconds the line says what is happening and gives the learner a way on.
 */
export function Opening() {
  const [long, setLong] = useState(false);
  useEffect(() => { const t = setTimeout(() => setLong(true), LONG_WAIT_MS); return () => clearTimeout(t); }, []);
  // One and the same line all the time: its change is read out, and a focus waiting on it (ui/stepStart.ts) stays.
  return (
    <>
      <p className={long ? undefined : "muted"} role="status">Відкриваю…{long && " Це триває довше, ніж звичайно: застосунок ще чекає на дані. Нічого не видалено."}</p>
      {long && <Again />}
      {long && <p className="muted">Якщо не допоможе, закрий інші вкладки із застосунком і відкрий його знову.</p>}
    </>
  );
}

/** In place of a screen whose file did not arrive (no network before the offline copy was ready): the app itself goes on. */
export function NotLoaded() {
  return (
    <section className="panel" aria-labelledby="not-loaded">
      <h1 id="not-loaded">Розділ не завантажився</h1>
      <p>Можливо, зник інтернет. Збережені відповіді на місці. Перевір з'єднання і спробуй ще раз або відкрий інший розділ.</p>
      <Again />
    </section>
  );
}

/**
 * In place of every screen that needs the learner's progress when the browser refuses to read it. Learning goes on only with
 * a storage that can keep the first answers, so the app does not open tasks whose answers would be lost.
 */
export function NotRead() {
  return (
    <section className="panel" aria-labelledby="not-read">
      <h1 id="not-read">Прогрес не вдалося прочитати</h1>
      <p role="alert">Браузер не дав відкрити збережені дані, тому завдання зараз не відкриваються. Застосунок нічого не видаляв.</p>
      <Again />
      <p>Якщо не допоможе, перевір, чи браузер дозволяє цьому сайту зберігати дані. У приватному вікні або з вимкненими cookie це буває заборонено.</p>
    </section>
  );
}
