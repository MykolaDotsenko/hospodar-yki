/** The offline check of Finnish runs here, so that reading 93 000 words never freezes the page. Nothing leaves the device. */
import { runCheck, type CheckReply, type CheckRequest } from "./textCheckEngine.ts";

const scope = self as unknown as { onmessage: ((e: MessageEvent<CheckRequest>) => void) | null; postMessage: (m: CheckReply) => void };
scope.onmessage = e => { const { id, texts, spoken } = e.data; void runCheck(texts, spoken).then(findings => scope.postMessage({ id, findings }), () => scope.postMessage({ id, findings: null })); };
