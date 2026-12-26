/**
 * Where the learner is after an action — one rule for every screen (R10-02, A11Y-05; WCAG 2.4.3 focus order).
 *
 * Inside one step the focus follows what the action brought. When the control the learner used is gone and nothing took
 * the focus, the first line that came in its place takes it — without scrolling, so the eyes stay where they were and
 * a screen reader or a keyboard continues from the new content instead of from the top of the document.
 *
 * The rule never puts the focus on a control: a second Enter or Space (an impatient press, a key that bounces, Space
 * meant to scroll) must not start anything the learner did not choose — a counted listen, a recording, the confirming
 * button of a deletion. A control that came in place of the pressed one is reached through its row: the row takes the
 * focus, the next Tab is the control.
 *
 * The one control that does get the focus back is the pressed one itself, when it was only switched off for a moment
 * (a save, a test sound, the three-second microphone check): the learner is where they already were. After anything
 * longer — a recording that played — it does not: by then Space may be meant to scroll, not to listen again.
 *
 * A screen whose heading arrives after the app has already changed the screen (its content loads first) gets the focus
 * on that heading when it appears. While the learner waits, its waiting line («Перевіряю…») may hold the focus for them;
 * the heading takes it over from that line, also when the page keeps the very same element for the finished screen.
 *
 * A screen that places the focus itself (a heading, the next question, the newest line of a conversation) always wins:
 * everything here acts only when the focus would otherwise be left on <body>. Sub-screens opened from a list are
 * `useSubScreen`. Nothing here reads or stores what the learner wrote.
 */

const CONTROL = "button, a[href], input, select, textarea, summary";
/** A field the learner types or chooses in: never focused by this rule (on a phone that would open the keyboard). */
const ENTRY = 'textarea, select, input:not([type="radio"], [type="checkbox"], [type="button"], [type="submit"])';
/**
 * How long after an action its result may still arrive (a save on a slow phone); later changes are not this action's.
 * While the pressed control stays switched off its action is still running, however long (a pack being saved): what
 * then comes in its place is still this action's result.
 */
const ACTION_WINDOW_MS = 3000;
/** How long a pressed control may stay switched off and still get the focus back when it is switched on again. */
const RETURN_WINDOW_MS = 5000;

const shown = (e: Element) => e.getClientRects().length > 0;
const inline = (e: Element) => getComputedStyle(e).display.startsWith("inline");
/** A line or a row: only words and controls inside, so it can be read in one breath. */
const row = (e: Element) => [...e.children].every(k => !(k instanceof HTMLElement) || !shown(k) || k.matches(CONTROL) || inline(k));

/** Focus without moving the page; a block that is not a control becomes focusable only while it holds the focus. */
export function focusQuietly(el: HTMLElement): void {
  if (!el.matches(CONTROL) && !el.hasAttribute("tabindex")) {
    el.setAttribute("tabindex", "-1");
    el.addEventListener("blur", () => el.removeAttribute("tabindex"), { once: true });
  }
  el.focus({ preventScroll: true });
}

/**
 * A new step of the same screen starts at its heading, and the heading is on the screen. The page is moved here, not
 * left to `focus()`: in WebKit a step was seen to begin in the middle of its text, with the heading far above.
 * A heading that is already in view moves nothing.
 */
export function startStep(heading: HTMLElement | null): void {
  if (!heading) return;
  const { top, bottom } = heading.getBoundingClientRect();
  if (top < 0 || bottom > window.innerHeight) window.scrollTo(0, 0);
  heading.focus({ preventScroll: true });
}

/** The waiting line this file itself put the focus on while the screen's heading had not come yet. */
let waitingLine: HTMLElement | null = null;
/** True while the focus is still on that line: nobody chose it, so the screen's heading may take the focus over. */
export const onWaitingLine = (active: Element | null): boolean => active !== null && active === waitingLine;

/**
 * After a recording the learner started has played, its button was off for longer than a moment and the browser let the
 * focus go (or left it on the button). The button's row takes it: the learner is where they were, the button is the
 * next Tab, and a Space meant to scroll starts no further listen. Does nothing when the learner has moved on — the
 * focus is on anything but the page itself or that button. (<main> is the page itself: a second tap on the
 * switched-off button puts the focus there.)
 */
export function backToRow(row: HTMLElement | null, pressed: HTMLElement | null): void {
  if (!row?.isConnected) return;
  const at = document.activeElement;
  if (at && at !== document.body && at !== pressed && at !== row.closest("main")) return;
  focusQuietly(row);
}

/**
 * Where reading starts in what an action brought: the first line of the block, not the whole of it (a form focused as
 * one block is read in one breath). Never a control and never a field: a control is reached through its row, and a
 * control that stands alone in a larger block gives no place to start (null).
 */
function landing(added: HTMLElement, within: HTMLElement): HTMLElement | null {
  let block = added;
  if (block.matches(CONTROL)) {                                         // a button that came into a row → the row
    const line = block.parentElement;
    return line && line !== document.body && row(line) ? line : null;
  }
  while (block !== within && block.parentElement && block.parentElement !== within && inline(block)) block = block.parentElement;   // a word in a sentence → the sentence
  for (let depth = 0; depth < 6; depth++) {
    if ([...block.childNodes].some(n => n.nodeType === Node.TEXT_NODE && n.textContent?.trim())) break;      // a line of text: read it
    const first = [...block.children].find((k): k is HTMLElement => k instanceof HTMLElement && shown(k) && !k.matches("[hidden], .visually-hidden"));
    if (!first || first.matches(`img, svg, picture, audio, video, canvas, ${CONTROL}`) || inline(first)) break;   // starts with a picture, a player, a control or words: taken as it is
    block = first;
  }
  return block.matches(CONTROL) ? null : block;
}

/**
 * Watch `main` (the app's <main>) until the returned function is called.
 * `awaitingHeading.current` is set by the app when it changes the screen and cleared here once the new screen's heading
 * has the focus (or the screen has put the focus somewhere itself, or the learner has already acted).
 */
export function watchSteps(main: HTMLElement, awaitingHeading: { current: boolean }): () => void {
  // any element, not only an HTML one: a house on a drawn map is a button too
  const focusInside = () => { const a = document.activeElement; return a !== null && a !== document.body && a !== main && main.contains(a); };
  let frame = 0, timer = 0;
  let watch: { origin: HTMLElement; hadFocus: boolean; chain: HTMLElement[]; added: HTMLElement[]; at: number; running: boolean } | null = null;

  /** The heading of a screen whose content arrived after the app's own first look for it. */
  const lateHeading = () => {
    if (!awaitingHeading.current) return;
    const heading = main.querySelector<HTMLElement>("h1");
    if (!heading) return;
    awaitingHeading.current = false;
    if (!focusInside() || onWaitingLine(document.activeElement)) focusQuietly(heading);
    waitingLine = null;
  };

  const settle = () => {
    const w = watch;
    if (!w) return;
    const waited = performance.now() - w.at;
    if (waited > ACTION_WINDOW_MS && !w.running) { watch = null; return; }
    const active = document.activeElement;
    if (active !== null && active !== document.body && active !== document.documentElement) {
      if (active !== w.origin) watch = null;                            // the screen, or the learner, put the focus somewhere
      return;                                                           // still on the control: its action may not be over
    }
    if (w.origin.isConnected) {
      if (w.origin.matches(":disabled")) {                              // switched off while its action runs: wait for the result
        w.running = true;
        w.added = w.added.filter(e => e.isConnected);                   // a long action: keep only what is still on the page
        return;
      }
      watch = null;
      if (w.hadFocus && waited <= RETURN_WINDOW_MS) focusQuietly(w.origin);   // it was only switched off for a moment
      return;
    }
    // What came in its place: under the nearest surviving ancestor that received anything to start reading from (the
    // control's own row may stay empty while the form it opened is added one level higher).
    const order = (x: HTMLElement, y: HTMLElement) => (x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
    for (const parent of [...w.chain.filter(c => c.isConnected), main]) {
      const fresh = w.added.filter(e => e.isConnected && parent.contains(e) && shown(e) && !e.closest("[hidden], .visually-hidden")).sort(order);
      const first = fresh[0];
      if (!first) continue;
      const heading = first.matches("h1") ? first : first.querySelector<HTMLElement>("h1");
      if (heading) { watch = null; window.scrollTo(0, 0); focusQuietly(heading); return; }   // a whole new panel came: it starts at its top
      for (const block of fresh) {
        const line = landing(block, parent);
        if (line) { watch = null; if (awaitingHeading.current) waitingLine = line; focusQuietly(line); return; }
      }
    }                                                                   // nothing to read came in its place yet (or at all)
  };
  const settleSoon = () => { clearTimeout(timer); timer = window.setTimeout(settle, 60); };

  const observer = new MutationObserver(records => {
    if (awaitingHeading.current) {                                      // after the screen's own effects (two frames): they decide first
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => { frame = requestAnimationFrame(lateHeading); });
    }
    if (!watch) return;
    for (const r of records) for (const n of r.addedNodes) if (n instanceof HTMLElement) watch.added.push(n);
    settleSoon();
  });
  observer.observe(main, { subtree: true, childList: true, attributes: true, attributeFilter: ["disabled"] });

  const onClick = (ev: MouseEvent) => {
    awaitingHeading.current = false;                                    // the learner already acts: nothing takes the focus from them
    const used = ev.target instanceof Element && main.contains(ev.target) ? ev.target.closest<HTMLElement>(CONTROL) : null;
    if (!used) return;
    const active = document.activeElement;
    const focused = active instanceof HTMLElement && active !== document.body && active !== main && main.contains(active) ? active : null;
    const origin = focused ?? used;                                     // Enter in a field «clicks» the button: the field had the focus
    const chain: HTMLElement[] = [];
    for (let p = origin.parentElement; p && p !== main; p = p.parentElement) chain.push(p);
    watch = { origin, hadFocus: focused !== null, chain, added: [], at: performance.now(), running: false };
    settleSoon();
  };
  document.addEventListener("click", onClick, true);                    // capture: before the screen reacts to the click

  return () => {
    observer.disconnect();
    document.removeEventListener("click", onClick, true);
    cancelAnimationFrame(frame); clearTimeout(timer);
    watch = null;
  };
}
