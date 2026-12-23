import type { LearnerState } from "@hospodar/domain";
import { earOffer } from "../content/nextByEar.ts";
import { places } from "../content/places.ts";
import { countUk, durationUk } from "./formatUk.ts";

const QUESTIONS = ["питання", "питання", "питань"] as const;
/** After something watched: one new story that is only heard. Nothing is shown when every story has been answered. */
export function NextByEar({ topic, level, state, onOpen }: { topic?: string; level: string; state: LearnerState; onOpen: (lessonId: string) => void }) {
  const offer = earOffer({ topic, level }, state);
  if (!offer) return null;
  const { lesson: l, place } = offer;
  return (
    <section className="stepup" aria-labelledby="ear-title" data-testid="next-by-ear">
      <h2 id="ear-title">Тепер лише на слух</h2>
      <p>На відео здогадатися допомагають обличчя, місце й субтитри. Тут буде тільки голос: нова історія й нові питання.</p>
      <ul className="choices" aria-label="Запис без відео">
        <li><button type="button" className="choice" onClick={() => onOpen(l.id)}>
          <span lang="fi">{l.title_fi}</span>
          <small>{place ? `та сама тема: ${places.find(p => p.id === place)!.title_uk}` : "інша тема"} · {l.level_target} · {durationUk(l.duration_seconds)} · {countUk(l.questions.length, QUESTIONS)}</small>
        </button></li>
      </ul>
    </section>
  );
}
