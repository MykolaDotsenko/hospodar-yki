import { useEffect, useRef } from "react";

/**
 * Back and Forward between the app's own screens (R10 mobile, UIO-08 learner agency). The app used to write nothing into
 * the browser history, so the phone's Back gesture — the most common way to go back on Android — left the app (or went to
 * the site visited before it) from any screen, even from a list one level below Home. Each screen change is now one
 * history entry that names only the screen: which screen, which place, which item a place or plan asked it to open. No
 * learner text, answer or result goes into the history. Back and Forward reopen that screen as any visit does (a task
 * restores its own autosaved draft), at the scroll position the learner left it, within this visit.
 *
 * Inside an exam attempt (focused mode, TZ-EXAM-17) Back does not leave: the attempt's own «Keskeytä ja jatka myöhemmin»
 * is the way out, enabled once everything is saved. The entry is put back and `onLocked` lets the app say so.
 */
export type NavNote = { place: string; text: string };
export type Nav<V extends string = string, P extends string = string> = {
  view: V; place: P | null; startId: string | null; workshop: boolean; note: NavNote | null;
  /** The course unit a task was opened from («Курс за темами»), so Back and a reload keep the way back to it. */
  course: string | null;
};

const KEY = "hospodar";

/** One string per screen state: two navigations to the same screen state make one history entry, not two. */
export const screenKey = (n: Nav) => JSON.stringify([n.view, n.place, n.startId, n.workshop, n.note, n.course]);

/**
 * The screen an entry names: `null` for an entry this app did not write (a `#fragment` link: the hash route handles it),
 * "invalid" for one it wrote that does not fit this build (a view or place a later version removed).
 */
export function readEntry<V extends string, P extends string>(state: unknown, views: readonly V[], places: readonly P[]):
  { id: string; nav: Nav<V, P> } | "invalid" | null {
  const raw = state && typeof state === "object" ? (state as Record<string, unknown>)[KEY] : undefined;
  if (!raw || typeof raw !== "object") return null;
  const { v, id, nav } = raw as { v?: unknown; id?: unknown; nav?: Record<string, unknown> };
  if (v !== 1 || typeof id !== "string" || !nav || typeof nav !== "object") return "invalid";
  const { view, place, startId, workshop, note, course = null } = nav;                 // an entry from before the course has none
  const noteOk = note === null || (!!note && typeof note === "object" &&
    typeof (note as NavNote).place === "string" && typeof (note as NavNote).text === "string");
  if (!views.includes(view as V) || !(place === null || places.includes(place as P)) || (view === "place" && place === null) ||
      !(startId === null || typeof startId === "string") || typeof workshop !== "boolean" || !noteOk || !(course === null || typeof course === "string")) return "invalid";
  return { id, nav: { view: view as V, place: place as P | null, startId: startId as string | null, workshop,
    note: note ? { place: (note as NavNote).place, text: (note as NavNote).text } : null, course: course as string | null } };
}

const entryOf = (id: string, nav: Nav) => ({ [KEY]: { v: 1, id, nav } });
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
/** Safari refuses more than 100 history writes in 30 s (SecurityError): the app keeps working, that step just gets no entry. */
const write = (kind: "push" | "replace", state: unknown) => {
  try { if (kind === "push") history.pushState(state, ""); else history.replaceState(state, ""); return true; } catch { return false; }
};

export function useAppHistory<V extends string, P extends string>(nav: Nav<V, P>, options: {
  views: readonly V[]; places: readonly P[]; home: Nav<V, P>;
  /** Show this screen state (Back/Forward). */
  apply: (nav: Nav<V, P>) => void;
  /** Back must not leave the current screen (an exam attempt in focused mode). */
  locked: boolean; onLocked: () => void;
}) {
  const latest = useRef({ nav, options }); latest.current = { nav, options };
  const shown = useRef<string | null>(null);                       // id of the entry on screen
  const scroll = useRef(new Map<string, number>());                // where the learner was on each screen of this visit
  const restore = useRef<{ key: string; y: number } | null>(null);
  const inPlace = useRef(false);
  const key = screenKey(nav);

  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const { nav: now, options: { views, places, home, apply, locked, onLocked } } = latest.current;
      const entry = readEntry<V, P>(e.state, views, places);
      if (entry === null) return;
      if (locked) {                                                  // stay in the attempt: put its entry back on top
        const id = newId();
        if (write("push", entryOf(id, now))) shown.current = id;
        onLocked();
        return;
      }
      if (shown.current) scroll.current.set(shown.current, scrollY);
      const next = entry === "invalid" ? home : entry.nav;
      shown.current = entry === "invalid" ? null : entry.id;
      restore.current = { key: screenKey(next), y: entry === "invalid" ? 0 : scroll.current.get(entry.id) ?? 0 };
      apply(next);
    };
    try { history.scrollRestoration = "manual"; } catch { /* the app scrolls each screen itself */ }
    addEventListener("popstate", onPop);
    return () => removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    const { views, places } = latest.current.options;
    const entry = readEntry<V, P>(history.state, views, places);
    if (entry && entry !== "invalid" && screenKey(entry.nav) === key) { shown.current = entry.id; return; }  // Back/Forward landed here
    const id = newId();
    // The first screen of a visit (also after a reload), an entry the browser made for a #fragment, or one this build cannot
    // read takes this screen's name in place; every later screen change is a new entry.
    const kind = inPlace.current || shown.current === null || entry === null || entry === "invalid" ? "replace" : "push";
    inPlace.current = false;
    if (write(kind, entryOf(id, latest.current.nav))) shown.current = id;
  }, [key]);

  return {
    /** The next screen takes this one's entry: the app itself chose another first screen, and Back must not lead to the one never shown. */
    replaceNext: () => { inPlace.current = true; },
    /** Call just before an in-app navigation: Back to this screen returns to where the learner was on it. */
    remember: () => { restore.current = null; if (shown.current) scroll.current.set(shown.current, scrollY); },
    /** Where a newly shown screen starts: its remembered position after Back/Forward, otherwise its top. */
    startY: (screen: string) => {
      const r = restore.current; restore.current = null;
      return r && r.key === screen ? r.y : 0;
    },
  };
}
