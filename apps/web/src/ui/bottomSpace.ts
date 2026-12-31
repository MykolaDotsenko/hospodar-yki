/**
 * Room kept free at the bottom of what scrolls (WCAG 2.4.11), so that focus never lands under something pinned there.
 * Two things can be pinned at once — the open meaning of a word and the button «До питань» — and both use the one
 * scroll-padding of the page: the taller one counts, and when one goes the other keeps its room.
 */
const kept = new WeakMap<HTMLElement, Map<object, number>>();
/** `height` of the pinned thing in px; 0 gives its room back. */
export function keepBottomFree(scroller: HTMLElement, owner: object, height: number): void {
  const rooms = kept.get(scroller) ?? new Map<object, number>();
  if (height > 0) rooms.set(owner, Math.ceil(height) + 8); else rooms.delete(owner);
  kept.set(scroller, rooms);
  if (rooms.size) scroller.style.scrollPaddingBottom = `${Math.max(...rooms.values())}px`;
  else scroller.style.removeProperty("scroll-padding-bottom");
}
