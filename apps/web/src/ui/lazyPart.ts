import { lazy, type ComponentType } from "react";

/**
 * A part of a screen that comes with its own script (the word banks are large, and the start of the app does not need
 * them). When the script cannot be loaded — the first visit without a network — `instead` is shown and the screen goes on.
 */
export const lazyPart = <P,>(load: () => Promise<ComponentType<P>>, instead: ComponentType<P>) =>
  lazy(() => load().then(part => ({ default: part }), () => ({ default: instead })));
