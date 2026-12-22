import { useState, type ReactNode } from "react";
import type { Credit } from "../content/media.ts";

/**
 * The photo a task is about. On a phone it is about 300 px wide and the signs on it are too small to read, yet the
 * task needs them: «Збільшити фото» shows the photo at its own width inside its frame, and the frame scrolls in both
 * directions (the page itself never scrolls sideways; WCAG 1.4.10 excepts images that need two-dimensional layout).
 * The enlarged frame takes keyboard focus, so the arrow keys scroll it. No learner evidence, nothing stored.
 */
export function PhotoFigure({ picture, describedBy }: {
  picture: { url: string; alt_fi: string; width: number; height: number; credit: Credit }; describedBy?: string;
}): ReactNode {
  const [zoomed, setZoomed] = useState(false);
  const c = picture.credit;
  return (
    <figure className="media-card picture-figure">
      <div className={zoomed ? "photo-zoom on" : "photo-zoom"} data-testid="photo-zoom"
        {...(zoomed ? { tabIndex: 0, role: "group", "aria-label": "Збільшене фото: гортай у будь-який бік" } : {})}>
        <img src={picture.url} alt={picture.alt_fi} lang="fi" width={picture.width} height={picture.height} className="media-img"
          aria-describedby={describedBy} style={zoomed ? { width: `${picture.width}px` } : undefined} />
      </div>
      <button type="button" className="btn secondary photo-zoom-btn" onClick={() => setZoomed(z => !z)}>{zoomed ? "Зменшити фото" : "Збільшити фото"}</button>
      <figcaption className="credit">{c.credit} · {c.licenceUrl
        ? <a href={c.licenceUrl} target="_blank" rel="noopener noreferrer">{c.licence}</a> : c.licence}
        {c.source && <> · <a href={c.source} target="_blank" rel="noopener noreferrer">джерело</a></>}</figcaption>
    </figure>
  );
}
