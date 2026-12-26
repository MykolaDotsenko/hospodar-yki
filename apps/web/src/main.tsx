import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import markUrl from "../../../assets/images/brand/hospodar-yki-mark.svg";
import { App } from "./App.tsx";
import { createLearnerRepository } from "./storage/learnerRepository.ts";
import { createExamRepository } from "./storage/examRepository.ts";
import { createVoiceStore } from "./storage/voiceStore.ts";
import { createWordStore } from "./storage/wordStore.ts";
import "./fonts.css";
import "./styles.css";
import { registerServiceWorker } from "./pwa/offline.ts";
import { installDoubleTapGuard } from "./ui/doubleTapGuard.ts";

document.documentElement.dataset.started = "yes";              // every file is here: late-line-plugin.ts need not open the page again
const icon = document.createElement("link");
icon.rel = "icon"; icon.type = "image/svg+xml"; icon.href = markUrl;
document.head.append(icon);
installDoubleTapGuard(document);                                // a second tap never acts on the next step

createRoot(document.getElementById("root")!).render(
  <StrictMode><App repository={createLearnerRepository()} examRepository={createExamRepository()} voiceStore={createVoiceStore()} wordStore={createWordStore()} markUrl={markUrl} /></StrictMode>,
);

void registerServiceWorker();
