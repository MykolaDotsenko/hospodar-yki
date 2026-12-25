import { Fragment, useRef, useState } from "react";
import { LOCATION_SERIES, locationCasesOf, type LocationRelation, type LocationScheme as Scheme, type LocationSeries } from "@hospodar/domain";
import { ScrollRegion } from "./ScrollRegion.tsx";
import { useMotionAllowed } from "../appearance.ts";

/**
 * The place itself: a house (an inside) or a platform (a surface, an open place) and what happens there – a mark in it,
 * an arrow out of it or into it. Drawn from whatever is known: the place alone, or the place with its direction.
 */
export function PlacePicture({ relation, series, labelledBy, picture }: { relation?: LocationRelation | undefined; series: LocationSeries; labelledBy: string; picture?: React.Ref<SVGSVGElement> }) {
  const outer = series === "outer";
  return (
    <svg ref={picture} viewBox={outer ? "0 56 240 92" : "0 0 240 150"} role="img" aria-labelledby={labelledBy} data-relation={relation} data-series={series} focusable="false">
      {outer ? <>
        {/* the place: a platform on two legs — something is on it, leaves it, or comes onto it */}
        <rect x="58" y="96" width="124" height="12" fill="none" stroke="currentColor" strokeWidth="3" />
        <path d="M72 108 V134 M168 108 V134" fill="none" stroke="currentColor" strokeWidth="3" />
        {relation === "in" && <rect x="112" y="78" width="16" height="16" fill="currentColor" />}
        {relation === "from" && <path d="M120 82 H222 M208 70 L222 82 L208 94" fill="none" stroke="currentColor" strokeWidth="4" />}
        {relation === "into" && <path d="M18 82 H112 M98 70 L112 82 L98 94" fill="none" stroke="currentColor" strokeWidth="4" />}
      </> : <>
        {/* the place: a square house under a roof */}
        <path d="M120 18 L170 52 L70 52 Z" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="miter" />
        <rect x="78" y="52" width="84" height="76" fill="none" stroke="currentColor" strokeWidth="3" />
        {relation === "in" && <rect x="112" y="84" width="16" height="16" fill="currentColor" />}
        {relation === "from" && <path d="M120 96 H214 M200 84 L214 96 L200 108" fill="none" stroke="currentColor" strokeWidth="4" />}
        {relation === "into" && <path d="M18 96 H112 M98 84 L112 96 L98 108" fill="none" stroke="currentColor" strokeWidth="4" />}
      </>}
    </svg>
  );
}

/** How long the mark is on its way (brand identity §9, rule 8): long enough to follow, over well before five seconds. */
const TRAVEL_MS = 1200;
/**
 * SENS-08: the same picture with one short controlled motion — on the learner's press a mark goes out of the place
 * (-sta/-lta) or into it (-Vn/-lle), once, along the arrow that stands there anyway. The still picture, its words and the
 * table say everything the motion does. No button where nothing moves (-ssa/-lla), with reduced motion or in the calm view.
 */
export function MovingPlace({ relation, series, labelledBy }: { relation: LocationRelation; series: LocationSeries; labelledBy: string }) {
  const picture = useRef<SVGSVGElement>(null), moves = useMotionAllowed() && relation !== "in";
  function show() {
    const svg = picture.current;
    if (!svg || !moves) return;
    svg.querySelector("[data-traveller]")?.remove();                      // pressed again: from the start, never two marks
    const mark = document.createElementNS("http://www.w3.org/2000/svg", "rect"), from = relation === "from" ? 112 : 10, to = relation === "from" ? 206 : 112;
    for (const [k, v] of Object.entries({ x: from, y: series === "outer" ? 74 : 88, width: 16, height: 16, fill: "currentColor", "data-traveller": "" })) mark.setAttribute(k, String(v));
    svg.append(mark);
    const run = mark.animate([{ transform: "translateX(0)" }, { transform: `translateX(${to - from}px)` }], { duration: TRAVEL_MS, easing: "ease-in-out", fill: "forwards" });
    run.onfinish = run.oncancel = () => mark.remove();                    // the still picture is what stays
  }
  return (<>
    <PlacePicture relation={relation} series={series} labelledBy={labelledBy} picture={picture} />
    {moves && <button type="button" className="link-btn" data-testid="show-motion" onClick={show}>Показати рух</button>}
  </>);
}

/**
 * UIO-06 semantic visual (packages/domain/src/locationCases.ts): in, out of, into a place (a house, -ssa/-sta/-Vn) or
 * on, off, onto it (a platform, -lla/-lta/-lle). Shown on request in the mission feedback, after the first attempt,
 * never while answering or in the new-situation step.
 * - one meaningful interaction: choose a relation, see it in the picture of the task's own series; the task's own
 *   relation is selected first;
 * - equivalent static table: both series side by side in one table (three relations, questions, endings), because the
 *   choice a learner gets wrong is «усередині» against «на поверхні»; the task's own form sits in its row;
 * - a note that the series of a place name is often lexical (asemalla but kaupassa): the picture is not a rule;
 * - one short motion only when the learner asks for it (MovingPlace), keyboard buttons, the picture has a text description.
 */
export function LocationScheme({ scheme }: { scheme: Scheme }) {
  const [shown, setShown] = useState<LocationRelation>(scheme.current);
  const cases = locationCasesOf(scheme.series);
  const selected = cases.find(c => c.id === shown)!;
  return (
    <details className="location-scheme">
      <summary>Схема: де? звідки? куди?</summary>
      <div className="actions" role="group" aria-label="Обери значення">
        {cases.map(c => (
          <button key={c.id} type="button" className="btn secondary" aria-pressed={shown === c.id} onClick={() => setShown(c.id)}>
            {c.question_uk.split(" — ")[0]} <span lang="fi">{c.question_fi}</span>
          </button>
        ))}
      </div>
      <figure>
        <MovingPlace key={shown} relation={shown} series={scheme.series} labelledBy="ls-caption" />
        <figcaption id="ls-caption">
          <span lang="fi">{selected.question_fi}</span> {selected.question_uk}. {selected.picture_uk}
          {shown === scheme.current && <> У цьому реченні: <strong lang="fi">{scheme.form_fi}</strong>.</>}
        </figcaption>
      </figure>
      {/* At 200 % text a data table may scroll inside its own box (WCAG 1.4.10 exception), never the page. */}
      <ScrollRegion className="table-scroll" label="Те саме таблицею: гортай убік стрілками">
      <table className="location-table">
        <caption>Те саме таблицею</caption>
        {/* Three columns fit a phone without splitting a word; the sentence's own form sits in its relation's row.
            Both series in one table: «усередині» against «на поверхні» is the choice itself. */}
        <thead><tr><th scope="col">Питання</th><th scope="col">Значення</th><th scope="col">Закінчення</th></tr></thead>
        {LOCATION_SERIES.map(group => (
          <tbody key={group.id} data-series={group.id}>
            <tr className="series-row"><th colSpan={3} scope="rowgroup">{group.title_uk}</th></tr>
            {group.cases.map(c => {
              const own = group.id === scheme.series && c.id === scheme.current;
              return (
                <tr key={c.id} aria-current={own ? "true" : undefined}>
                  <th scope="row" lang="fi">{c.question_fi}</th>
                  <td>{c.question_uk.split(" — ")[0]}{own && <><br /><span className="muted">у цьому реченні:</span> <strong lang="fi">{scheme.form_fi}</strong></>}</td>
                  {/* each ending whole: a browser may break after the hyphen of «-ssä» */}
                  <td lang="fi">{c.endings_fi.split(" / ").map((e, i) => <Fragment key={e}>{i > 0 && " / "}<span className="ending">{e}</span></Fragment>)}</td>
                </tr>
              );
            })}
          </tbody>
        ))}
      </table>
      </ScrollRegion>
      <p className="muted location-note" data-testid="location-note">Які закінчення бере назва місця — <span lang="fi">-ssa</span> чи{" "}
        <span lang="fi">-lla</span>, — часто треба запам'ятати разом зі словом:{" "}
        <span lang="fi">asemalla, torilla, pysäkillä</span> — але <span lang="fi">kaupassa, koulussa, kirjastossa</span>.</p>
    </details>
  );
}
