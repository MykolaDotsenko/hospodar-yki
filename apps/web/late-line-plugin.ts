import { createHash } from "node:crypto";
import type { Plugin } from "vite";

/** As long as ui/Opening.tsx waits before it explains the wait. */
const LONG_WAIT_MS = 6000;
const CODE = `setTimeout(() => { const line = document.getElementById("late-line"); if (line) line.hidden = false; }, ${LONG_WAIT_MS});\n`;
const FILE = `assets/late-line-${createHash("sha256").update(CODE).digest("hex").slice(0, 8)}.js`;

/**
 * The line of index.html that explains a long first opening (MVP-07). The app's own script may be what is late, so a file
 * of its own, a hundred bytes, shows the line. Not the stylesheet: a delayed transition with @starting-style showed the
 * line at once whenever something looked at the page before its first frame. Not inline: the app's CSP allows no inline code.
 */
export function lateLinePlugin(): Plugin {
  return {
    name: "hospodar-late-line",
    apply: "build",
    transformIndexHtml: () => [{ tag: "script", attrs: { src: `./${FILE}`, async: true }, injectTo: "head" }],
    generateBundle() { this.emitFile({ type: "asset", fileName: FILE, source: CODE }); },
  };
}
