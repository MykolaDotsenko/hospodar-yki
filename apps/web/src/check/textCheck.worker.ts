/** The offline check of Finnish runs here, so that reading 93 000 words never freezes the page. Nothing leaves the device. */
import { runCheck, runForbidden, type CheckReply, type CheckRequest } from "./textCheckEngine.ts";

const scope = self as unknown as { onmessage: ((e: MessageEvent<CheckRequest>) => void) | null; postMessage: (m: CheckReply) => void };
scope.onmessage = e => { const { id, texts, spoken, told } = e.data;
  if (told) void runForbidden(texts[0] ?? "", told).then(forbidden => scope.postMessage({ id, findings: [], forbidden }), () => scope.postMessage({ id, findings: null }));
  else void runCheck(texts, spoken).then(findings => scope.postMessage({ id, findings }), () => scope.postMessage({ id, findings: null }));
};
