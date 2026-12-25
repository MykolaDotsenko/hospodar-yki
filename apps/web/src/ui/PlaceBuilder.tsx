import { locationCasesOf, LOCATION_SERIES, type LocationRelation, type LocationSeries, type PlaceChoice } from "@hospodar/domain";
import { MovingPlace, PlacePicture } from "./LocationScheme.tsx";

/**
 * IV2-04 «Visual explanation builder» for the forms of a place (research/ux №20; packages/domain/src/stemForms.ts, part
 * `place`): the verb's question and the type of place are chosen, and the picture is drawn from the learner's own choices.
 * Nothing says whether they are right before the form is written.
 * - two plain lists of radio buttons, so there is nothing to drag (IV2-AC-08, WCAG 2.5.7) and a keyboard works as is;
 * - the chain stands in words under the picture: the picture adds nothing a reader of the text would miss;
 * - no motion.
 */
const RELATIONS: readonly LocationRelation[] = ["in", "from", "into"];
export const relationFi = (r: LocationRelation) => locationCasesOf("inner").find(c => c.id === r)!.question_fi;
export const relationUk = (r: LocationRelation) => ({ in: "де", from: "звідки", into: "куди" })[r];
export const seriesUk = (s: LocationSeries) => ({ inner: "усередині", outer: "на поверхні чи відкритому місці" })[s];

/** missä? (де) · усередині: one place form in words. */
export const PlaceWords = ({ place }: { place: PlaceChoice }) => <><span lang="fi">{relationFi(place.relation)}</span> ({relationUk(place.relation)}), {seriesUk(place.series)}</>;

/** The picture of one place form with its words – what a form says (after an answer). */
export function PlaceFigure({ id, place, children }: { id: string; place: PlaceChoice; children: React.ReactNode }) {
  return (
    <figure className="place-figure">
      <MovingPlace relation={place.relation} series={place.series} labelledBy={id} />
      <figcaption id={id}>{children}</figcaption>
    </figure>
  );
}

export function PlaceBuilder({ verb, lemma, value, onChange }: { verb: string; lemma: string; value: Partial<PlaceChoice>; onChange: (v: Partial<PlaceChoice>) => void }) {
  const { relation, series } = value;
  return (
    <div className="place-builder" data-testid="place-builder">
      <fieldset>
        <legend>1. Про що питає <span lang="fi">{verb}</span>?</legend>
        {RELATIONS.map(r => (
          <label key={r} className="radio"><input type="radio" name="place-relation" checked={relation === r} onChange={() => onChange({ ...value, relation: r })} /> <span><span lang="fi">{relationFi(r)}</span> {relationUk(r)}</span></label>
        ))}
      </fieldset>
      <fieldset>
        <legend>2. Яке це місце: <span lang="fi">{lemma}</span>?</legend>
        {LOCATION_SERIES.map(s => (
          <label key={s.id} className="radio"><input type="radio" name="place-series" checked={series === s.id} onChange={() => onChange({ ...value, series: s.id })} />{" "}
            <span>{seriesUk(s.id)}: {(s.id === "inner" ? ["-ssa", "-sta", "-Vn"] : ["-lla", "-lta", "-lle"]).map((e, i) => <span key={e} className="muted">{i > 0 && ", "}<span lang="fi" className="fi-affix">{e}</span></span>)}</span></label>
        ))}
      </fieldset>
      {series
        ? <figure className="place-figure">
            <PlacePicture relation={relation} series={series} labelledBy="place-chain" />
            <figcaption id="place-chain" aria-live="polite">Твоя схема: {relation ? <PlaceWords place={{ relation, series }} /> : <>{seriesUk(series)}, а питання ще не обрано</>}.</figcaption>
          </figure>
        : <p className="muted">Обери обидва пункти: схема складеться з твоїх відповідей.</p>}
    </div>
  );
}
