import { readFileSync } from "node:fs";
import type { Reporter, TestCase, TestResult } from "@playwright/test/reporter";

/**
 * CI keeps no artifacts, so the trace of a failed test is lost with the runner. This reporter prints Playwright's
 * own error context (the page's accessibility snapshot at the moment of failure) into the log, so an intermittent
 * failure on one engine can be read afterwards. It changes no test and no retry policy (playwright.config.ts).
 */
const MAX_LINES = 220;

export default class PrintFailureContext implements Reporter {
  onTestEnd(test: TestCase, result: TestResult) {
    if (result.status === result.expectedStatus) return;
    for (const a of result.attachments) {
      if (a.name === "browser-log" && a.body) console.log(`\n--- browser at failure: ${test.title} ---\n${a.body.toString("utf8")}\n--- end ---`);
      if (a.name !== "error-context" || !a.path) continue;
      let text: string;
      try { text = readFileSync(a.path, "utf8"); } catch { continue; }
      const lines = text.split("\n");
      const shown = lines.slice(0, MAX_LINES).join("\n");
      const more = lines.length > MAX_LINES ? `\n… ${lines.length - MAX_LINES} more lines` : "";
      console.log(`\n--- page at failure: ${test.titlePath().filter(Boolean).join(" › ")} ---\n${shown}${more}\n--- end ---`);
    }
  }
  printsToStdio() { return false; }
}
