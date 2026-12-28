import { HELP, focusUk } from "../content/weakHelp.ts";
import { stepText, type PartTarget } from "../content/ykiParts.ts";
import type { WeakRow } from "../content/weakPlaces.ts";
import { SKILL_UK } from "./MissionChrome.tsx";
import { dateUk } from "./formatUk.ts";
import { UkWithFi } from "./UkWithFi.tsx";

const cap = (t: string) => t.replace(/^./, c => c.toUpperCase());
const dayUk = (d: string) => dateUk(d).slice(0, 5);
/** Where it was seen and how often: counts with their source, never a share, a level or a verdict. */
export function weakSeenUk(w: WeakRow): string {
  if (w.from === "exercises") return `у вправах: помилок ${w.missed} з останніх ${w.of}`;
  if (w.skill === "reading" || w.skill === "listening") return `у симуляції ${dayUk(w.on)}: помилок ${w.missed} з ${w.of}`;
  return w.focus === "points" ? `у симуляції ${dayUk(w.on)}, за твоєю перевіркою: бракувало ${w.missed} з ${w.of}` : `у симуляції ${dayUk(w.on)}, за твоєю перевіркою`;
}
/** «слабке місце: точні дані: коли, де, скільки (…)», for the reason of a next step. */
export const weakWhyUk = (w: WeakRow): string => `Слабке місце — ${focusUk(w)} (${weakSeenUk(w)}).${w.state === "back" ? " Минув тиждень після вдалої вправи, тож час перевірити ще раз." : ""}`;

/**
 * «Слабкі місця» of the preparation (yki-constructive-alignment, error-bottleneck-deliberate): what cost points, what helps
 * there and the new task that trains it. A place that rests is named with its day. `part`: the page of one part, where the
 * advice stands too. Without `target` (the last days before the exam) a place is only something to keep in mind.
 */
export function WeakPlaces({ rows, part, target, onTask, most = Infinity }: { rows: readonly WeakRow[]; part: boolean; target: (w: WeakRow) => PartTarget | null; onTask: (t: PartTarget, w: WeakRow) => void; most?: number }) {
  if (rows.length === 0) return null;
  const now = rows.filter(w => w.state !== "rests"), rests = rows.filter(w => w.state === "rests"), shown = now.slice(0, most), later = now.length - shown.length;
  const name = (w: WeakRow) => part ? cap(focusUk(w)) : `${SKILL_UK[w.skill]} · ${focusUk(w)}`;
  return (
    <section aria-labelledby="yki-weak-title" data-testid="yki-weak">
      <h2 id="yki-weak-title">Слабкі місця</h2>
      <p>Місце зникає зі списку, коли нова вправа вдалася й через тиждень вдалася ще одна.{part && (rows[0]!.skill === "writing" || rows[0]!.skill === "speaking") && " Письмо й говоріння програма не оцінює, тому тут рахується зроблена вправа."}</p>
      {shown.length > 0 && <ul className="choices">
        {shown.map(w => {
          const t = target(w), about = <>
            <span><UkWithFi text={name(w)} /></span>
            {part && <small className="step-why"><UkWithFi text={HELP[w.skill][w.focus]!.tip} /></small>}
            <small>{cap(weakSeenUk(w))}{t && <> · {w.state === "back" ? "час перевірити" : "далі"}: {stepText(w.skill, w.step!).title_uk}</>}</small>
          </>;
          return <li key={`${w.skill}-${w.focus}`} data-weak={`${w.skill}-${w.focus}`} data-state={w.state}>{t ? <button type="button" className="choice" onClick={() => onTask(t, w)}>{about}</button> : <div className="weak-note">{about}</div>}</li>;
        })}
      </ul>}
      {later > 0 && <p className="muted">Ще {later} — на сторінках частин.</p>}
      {rests.length > 0 && <p className="muted" data-testid="yki-weak-rests">Відпочиває: {rests.map((w, i) => <span key={`${w.skill}-${w.focus}`}>{i > 0 && "; "}<UkWithFi text={part ? focusUk(w) : `${SKILL_UK[w.skill].toLowerCase()} · ${focusUk(w)}`} /> — до {dayUk(w.returns!)}</span>)}.</p>}
      <p className="muted">Це підказка, куди дивитися: питань одного виду небагато, тож про рівень вона нічого не каже.</p>
    </section>
  );
}
