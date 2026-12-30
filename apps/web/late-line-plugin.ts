import { createHash } from "node:crypto";
import type { Plugin } from "vite";

/** As long as ui/Opening.tsx waits before it explains the wait. */
const LONG_WAIT_MS = 6000;
/** Set by main.tsx as its first act: without it the page has loaded and the app has not begun. */
const STARTED = "document.documentElement.dataset.started", TRIED = '"hospodar-reopened"';
const CODE = `(() => {
  const late = () => { const line = document.getElementById("late-line"); if (line) line.hidden = false; };
  setTimeout(late, ${LONG_WAIT_MS});
  const check = () => {
    try {
      if (${STARTED}) return sessionStorage.removeItem(${TRIED});
      if (sessionStorage.getItem(${TRIED})) return late();
      sessionStorage.setItem(${TRIED}, "1");
    } catch { return ${STARTED} ? undefined : late(); }
    location.reload();
  };
  if (document.readyState === "complete") check(); else addEventListener("load", check);
})();
`;
const FILE = `assets/late-line-${createHash("sha256").update(CODE).digest("hex").slice(0, 8)}.js`;

/**
 * The line of index.html that explains a long first opening (MVP-07). The app's own script may be what is late, so a file
 * of its own, under a kilobyte, shows the line. Not the stylesheet: a delayed transition with @starting-style showed the
 * line at once whenever something looked at the page before its first frame. Not inline: the app's CSP allows no inline code.
 * Not async: WebKit can hold an async script back until the document is parsed to its end, and that end waits for the app's
 * own script, so the line about the wait would come only after it (WebKit in CI on 26.12.2026: no line in 10 s). Deferred
 * and before the app's script, it runs first in every browser.
 *
 * The same file opens the page once more by itself when it has loaded and the app has not begun: one of the app's files
 * was interrupted on the way (seen in Chromium in CI on 26.12.2026: the files came from the offline copy and four of them
 * ended with ERR_ABORTED), and the page would say «Відкриваю…» for ever. Once per start, never in a loop: if the second
 * opening fails too, or the browser gives no session storage to remember the first, the line comes at once instead.
 */
export function lateLinePlugin(): Plugin {
  return {
    name: "hospodar-late-line",
    apply: "build",
    transformIndexHtml: { order: "post", handler: html => {
      const app = html.indexOf('<script type="module"');
      if (app < 0) throw new Error("late-line-plugin: the app's script is not in index.html");
      return `${html.slice(0, app)}<script src="./${FILE}" defer></script>\n  ${html.slice(app)}`;
    } },
    generateBundle() { this.emitFile({ type: "asset", fileName: FILE, source: CODE }); },
  };
}
