import { useEffect, useRef, useState } from "react";
import { buildDataExport, DELETE_PHRASE_UK, isDeleteConfirmed, serialiseDataExport, verifyDataExport, type DataExportCounts, type LearnerState, inspectWebLearnBackup, type WebLearnRestoreCheck, MAX_WEB_BACKUP_CHARS } from "@hospodar/domain";
import type { LearnerRepository } from "../storage/learnerRepository.ts";
import type { ExamRepository } from "../storage/examRepository.ts";
import type { VoiceStore } from "../storage/voiceStore.ts";
import type { WordStore } from "../storage/wordStore.ts";
import { examContentVersion } from "../content/examSets.ts";
import { inspectBrowserStorage, requestPersistentStorage, type BrowserStorageReport, type PersistenceRequest } from "../storage/browserStorageHealth.ts";
import { Icon } from "../ui/icons.tsx";
import { clearDeeds, hasDeeds } from "../storage/deeds.ts";
import { clearPracticeDrafts, hasPracticeDrafts, lessonDraftCounts } from "../storage/practiceDrafts.ts";
import { clearScenarioChecks, hasScenarioChecks } from "../storage/scenarioChecks.ts";
import { clearStudyPlan, hasStudyPlan } from "../storage/studyPlan.ts";
import { clearVideoExposure, hasVideoExposure } from "../storage/videoExposure.ts";
import { clearCoreWords, hasCoreWords, readCoreWords, restoreCoreWords } from "../storage/coreWords.ts";
import { clearWordForms, hasWordForms, readWordForms, restoreWordForms } from "../storage/wordForms.ts";
import { clearProgressLog, hasProgressLog, readProgressLog, updateProgressLog } from "../storage/progressLog.ts";
import { clearGoals, hasGoals } from "../storage/goals.ts";
import { clearResearch, hasResearchData } from "../storage/research.ts";
import { ResearchPanel } from "./ResearchPanel.tsx";
import { countUk, sizeUk } from "../ui/formatUk.ts";

type Forms = readonly [string, string, string];
/** Only what is there, each with an agreeing noun («1 місія, 4 картки повторення»); zero counts are left out (UX-04: plain words). */
const present = (parts: readonly (readonly [number, Forms])[]) => parts.filter(([n]) => n > 0).map(([n, f]) => countUk(n, f));
const F = {
  mission: ["місія", "місії", "місій"], answer: ["відповідь з діагностики й вправ", "відповіді з діагностики й вправ", "відповідей з діагностики й вправ"],
  check: ["відкладена перевірка", "відкладені перевірки", "відкладених перевірок"], card: ["картка повторення", "картки повторення", "карток повторення"],
  word: ["слово у словнику", "слова у словнику", "слів у словнику"],
  form: ["форма слова", "форми слів", "форм слів"],
  mark: ["позначка «знаю» або «ще ні»", "позначки «знаю» або «ще ні»", "позначок «знаю» або «ще ні»"],
  receipt: ["запис про перенесення з попередньої версії", "записи про перенесення з попередньої версії", "записів про перенесення з попередньої версії"],
  clinic: ["майстерня письма", "майстерні письма", "майстерень письма"], reading: ["вправа читання", "вправи читання", "вправ читання"],
  listening: ["вправа аудіювання", "вправи аудіювання", "вправ аудіювання"], dialogue: ["діалог", "діалоги", "діалогів"],
  picture: ["фото-місія", "фото-місії", "фото-місій"], diagnostic: ["діагностика", "діагностики", "діагностик"],
  practice: ["практична картка", "практичні картки", "практичних карток"], masterclass: ["майстер-клас", "майстер-класи", "майстер-класів"],
  external: ["місія із зовнішніми джерелами", "місії із зовнішніми джерелами", "місій із зовнішніми джерелами"],
  rehearsal: ["завершена симуляція", "завершені симуляції", "завершених симуляцій"], voice: ["голосовий запис", "голосові записи", "голосових записів"],
} as const satisfies Record<string, Forms>;

/**
 * "Мої дані" (LEARN-16, WEB-07): see what is stored on this device, download all of it as one verified JSON file,
 * and erase LEARN or EXAM data separately. Each erase is a deliberate act (typed phrase), runs in one transaction
 * with a revision check (another tab's newer data is never silently destroyed) and is verified by readback.
 * The legacy app's localStorage and the original V1 file are never touched here.
 */
type Snap = { state: LearnerState; revision: number };
type Scope = "learn" | "exam";
type Loaded = { counts: DataExportCounts; examRevision: number; voiceClips: number; draftPresent: boolean; draftRevision: number; clinicDraftPresent: boolean; clinicDraftRevision: number; readingDraftPresent: boolean; readingDraftRevision: number; listeningDraftPresent: boolean; listeningDraftRevision: number; dialogueDraftPresent: boolean; dialogueDraftRevision: number; pictureDraftPresent: boolean; pictureDraftRevision: number; diagnosticDraftPresent: boolean; diagnosticDraftRevision: number };

async function sha256Hex(text: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, "0")).join("");
}
/** The answers about words kept beside the progress; each only when there is something of it. */
const ownMarks = () => ({ ...(hasWordForms() ? { wordForms: readWordForms() } : {}), ...(hasCoreWords() ? { coreWords: readCoreWords() } : {}) });
const codeOf = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");

export function DataScreen({ repository, examRepository, voiceStore, wordStore, onWords, snapshot, onErased, onHome }: {
  repository: LearnerRepository; examRepository: ExamRepository; voiceStore: VoiceStore; wordStore: WordStore; onWords: () => Promise<void>; snapshot: Snap; onErased: (s: Snap) => void; onHome: () => void;
}) {
  const [loaded, setLoaded] = useState<Loaded | { error: string } | null>(null);
  const [exported, setExported] = useState<{ sha: string; bytes: number; leftOut: number } | { error: string } | null>(null);
  const [scope, setScope] = useState<Scope | null>(null);
  const [typed, setTyped] = useState("");
  const [erase, setErase] = useState<"idle" | "working" | { done: Scope } | { error: string }>("idle");
  const [restoreCheck, setRestoreCheck] = useState<WebLearnRestoreCheck | null>(null);
  const [restoreConfirmed, setRestoreConfirmed] = useState(false);
  const [restoreStatus, setRestoreStatus] = useState<"idle" | "working" | "done" | { error: string }>("idle");
  const restoreChoice = useRef(0);
  const [storageReport, setStorageReport] = useState<BrowserStorageReport | null>(null);
  const [storageRequest, setStorageRequest] = useState<PersistenceRequest | "idle" | "requesting">("idle");
  useEffect(() => {
    let active = true;
    // Inspection is read-only. Never ask for storage permission without a click.
    void inspectBrowserStorage().then(report => { if (active) setStorageReport(report); });
    return () => { active = false; };
  }, []);
  async function refreshStorageStatus() {
    setStorageReport(await inspectBrowserStorage());
    setStorageRequest("idle");
  }
  async function askPersistentStorage() {
    if (!storageReport?.canRequestPersistence || storageReport.persistence === "persistent" || storageRequest === "requesting") return;
    setStorageRequest("requesting");
    // Called only by an explicit user click; never from mount, timers or effects.
    const outcome = await requestPersistentStorage();
    const verified = await inspectBrowserStorage();
    setStorageReport(verified);
    setStorageRequest(outcome);
  }

  async function collect() {
    const [stored, learn, imports, current, history, missionDraft, clinicDraft, readingDraft, listeningDraft, dialogueDraft, pictureDraft, diagnosticDraft] = await Promise.all([wordStore.all(), repository.read(), repository.listImports(), examRepository.read(), examRepository.history(), repository.readMissionDraft(), repository.readClinicDraft(), repository.readReadingDraft(), repository.readListeningDraft(), repository.readDialogueDraft(), repository.readPictureDraft(), repository.readDiagnosticDraft()]);
    return { words: stored.words.map(w => w.word), unreadableWords: stored.unreadable, learn, imports, current, history, missionDraft, clinicDraft, readingDraft, listeningDraft, dialogueDraft, pictureDraft, diagnosticDraft };
  }
  async function refresh() {
    try {
      const { words, learn, imports, current, history, missionDraft, clinicDraft, readingDraft, listeningDraft, dialogueDraft, pictureDraft, diagnosticDraft } = await collect();
      const d = buildDataExport({ learn: { ...learn, imports, ...(words.length ? { words } : {}), ...ownMarks() }, exam: { current, history }, exportedAt: new Date() });
      setLoaded({ counts: d.counts, examRevision: current?.revision ?? 0, voiceClips: await voiceStore.count().catch(() => 0), draftPresent: Boolean(missionDraft), draftRevision: missionDraft?.revision ?? 0, clinicDraftPresent: Boolean(clinicDraft), clinicDraftRevision: clinicDraft?.revision ?? 0, readingDraftPresent: Boolean(readingDraft), readingDraftRevision: readingDraft?.revision ?? 0, listeningDraftPresent: Boolean(listeningDraft), listeningDraftRevision: listeningDraft?.revision ?? 0, dialogueDraftPresent: Boolean(dialogueDraft), dialogueDraftRevision: dialogueDraft?.revision ?? 0, pictureDraftPresent: Boolean(pictureDraft), pictureDraftRevision: pictureDraft?.revision ?? 0, diagnosticDraftPresent: Boolean(diagnosticDraft), diagnosticDraftRevision: diagnosticDraft?.revision ?? 0 });
    } catch (e) { setLoaded({ error: codeOf(e) }); }
  }
  useEffect(() => { void refresh(); }, [repository, examRepository, snapshot.revision]);

  async function download() {
    setExported(null);
    try {
      const { words, unreadableWords, learn, imports, current, history } = await collect();
      const text = serialiseDataExport(buildDataExport({ learn: { ...learn, imports, ...(words.length ? { words } : {}), ...(hasProgressLog() ? { progress: readProgressLog() } : {}), ...ownMarks() }, exam: { current, history }, exportedAt: new Date(), contentVersion: examContentVersion }));
      const check = verifyDataExport(text);
      if (!check.ok) { setExported({ error: check.reason }); return; }              // fail closed: no unverifiable file
      const url = URL.createObjectURL(new Blob([text], { type: "application/json;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url; a.download = `hospodar-yki-my-data-${new Date().toISOString().slice(0, 10)}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExported({ sha: await sha256Hex(text), bytes: new TextEncoder().encode(text).byteLength, leftOut: unreadableWords });
    } catch (e) { setExported({ error: codeOf(e) }); }
  }

  async function runErase() {
    if (!scope || !isDeleteConfirmed(typed) || !loaded || "error" in loaded) return;
    setErase("working");
    try {
      if (scope === "learn") {
        const next = await repository.eraseAll(snapshot.revision, loaded.draftRevision, loaded.clinicDraftRevision, loaded.readingDraftRevision, loaded.listeningDraftRevision, loaded.dialogueDraftRevision, loaded.pictureDraftRevision, loaded.diagnosticDraftRevision);
        // Only after the LEARN erase committed (a conflict keeps everything): private real-life marks and the learner's
        // own goals go with LEARN data. Clear them BEFORE telling App, so App re-reads an empty goal record; App gets the
        // erased snapshot even if a clear is refused (that error is then shown).
        // Each store is cleared on its own, research first (privacy), so one refused clear never leaves the others behind.
        const failed = ([["research", clearResearch], ["deeds", clearDeeds], ["scenario", clearScenarioChecks], ["plan", clearStudyPlan],
          ["goals", clearGoals], ["core words", clearCoreWords], ["word forms", clearWordForms], ["progress log", clearProgressLog], ["drafts", clearPracticeDrafts]] as const).flatMap(([name, clear]) => { try { clear(); return []; } catch { return [name as string]; } });
        try { await wordStore.eraseAll(); } catch { failed.push("words"); }
        await onWords();
        onErased(next);
        if (failed.length) throw Object.assign(new Error("LOCAL_CLEAR_FAILED"), { code: `LOCAL_CLEAR_FAILED: ${failed.join(", ")}` });
      }
      else { await voiceStore.eraseAll(); await examRepository.eraseAll(loaded.examRevision); clearVideoExposure(); }   // audio first: never orphan a recording
      setErase({ done: scope }); setScope(null); setTyped("");
      await refresh();
    } catch (e) { setErase({ error: codeOf(e) }); }
  }

  async function chooseBackup(file: File | undefined) {
    const choice = ++restoreChoice.current;
    setRestoreCheck(null); setRestoreConfirmed(false); setRestoreStatus("idle");
    if (!file) return;
    // Limit file size BEFORE reading it into memory; pure inspection independently limits characters.
    if (file.size > MAX_WEB_BACKUP_CHARS) {
      setRestoreCheck({ ok: false, reason: "TOO_LARGE" }); return;
    }
    try {
      const text = await file.text();
      if (choice === restoreChoice.current) setRestoreCheck(inspectWebLearnBackup(text));
    } catch {
      if (choice === restoreChoice.current) setRestoreStatus({ error: "READ_FAILED" });
    }
  }

  async function restoreLearn() {
    if (!restoreCheck?.ok || !restoreConfirmed || !loaded || "error" in loaded) return;
    setRestoreStatus("working");
    try {
      // Words first, into an empty dictionary only: if the progress is then refused, they are taken out again and nothing changed.
      if (restoreCheck.words.length) await wordStore.restore(restoreCheck.words);
      let next: Snap;
      const undo: (() => void)[] = [];
      try {
        if (Object.keys(restoreCheck.wordForms.forms).length) undo.push(restoreWordForms(restoreCheck.wordForms));
        if (Object.keys(restoreCheck.coreWords.words).length) undo.push(restoreCoreWords(restoreCheck.coreWords));
        next = await repository.restoreWebLearn(restoreCheck.state, restoreCheck.imports, snapshot.revision);
      }
      catch (e) { undo.forEach(u => u()); for (const w of restoreCheck.words) await wordStore.remove(w.id, 1); throw e; }
      // Derived data: when the browser refuses it, «Мій прогрес» is built again from the answers themselves.
      try { updateProgressLog(() => restoreCheck.progress); } catch { /* the progress itself is restored */ }
      await onWords();
      onErased(next);                            // update the same root LEARN snapshot
      setRestoreConfirmed(false);
      setRestoreStatus("done");
      await refresh();
    } catch (e) { setRestoreStatus({ error: codeOf(e) }); }
  }

  const c = loaded && !("error" in loaded) ? loaded.counts : null;
  const draftPresent = loaded && !("error" in loaded) ? loaded.draftPresent : false;
  const learnCount = c ? c.attempts + c.diagnostics + c.retention + c.cards + c.imports + (c.words ?? 0) + (c.wordForms ?? 0) + (c.coreWords ?? 0) + (draftPresent ? 1 : 0) + (loaded && !("error" in loaded) && loaded.clinicDraftPresent ? 1 : 0) + (loaded && !("error" in loaded) && loaded.readingDraftPresent ? 1 : 0) + (loaded && !("error" in loaded) && loaded.listeningDraftPresent ? 1 : 0) + (loaded && !("error" in loaded) && loaded.dialogueDraftPresent ? 1 : 0) + (loaded && !("error" in loaded) && loaded.pictureDraftPresent ? 1 : 0) + (loaded && !("error" in loaded) && loaded.diagnosticDraftPresent ? 1 : 0) : 0;
  const voiceClips = loaded && !("error" in loaded) ? loaded.voiceClips : 0;
  const examCount = c ? c.examCurrent + c.examHistory + voiceClips : 0;
  // Restore is deliberately LEARN-only. No cross-DB partial restore of exam or unavailable voice bytes.
  const restoreBlocked = !c || learnCount > 0 || snapshot.revision > 0;
  return (
    <section className="panel" aria-labelledby="data-title">
      <p className="eyebrow">Приватність</p>
      <h1 id="data-title">Мої дані</h1>
      <p>Усе зберігається лише на цьому пристрої, у цьому браузері. Застосунок нічого не надсилає на сервер. Голос у навчанні не зберігається. Якщо ти окремо дозволиш диктування, голос почує служба розпізнавання твого браузера.</p>

      <h2 id="local-storage-title">Надійність локального сховища</h2>
      <p className="muted">Дані можуть зникнути після очищення браузера, у приватному режимі або через нестачу місця. Це перевірка умов зберігання, а не гарантія збереження.</p>
      {storageReport === null ? <p role="status">Перевіряю стан сховища браузера…</p> :
        !storageReport.supported ? <p role="status">Браузер не надає даних про режим зберігання. Статус невідомий.</p> : (
        <div aria-labelledby="local-storage-title">
          {/* Keyed by the mode: when «Попросити постійне зберігання» succeeds, its button leaves and this line is the
              answer — a new element, so the focus goes to it instead of to <body> (ui/stepStart.ts). */}
          <p role="status" key={storageReport.persistence}>
            {storageReport.persistence === "persistent" ? "Браузер підтвердив постійний режим зберігання для цього сайту." :
              storageReport.persistence === "best-effort" ? "Звичайний режим: браузер може очистити дані цього сайту, якщо на пристрої забракне місця." :
              "Режим зберігання не вдалося визначити."}
          </p>
          {storageReport.inspectionFailed && <p className="feedback warn" role="status">Частину параметрів сховища не вдалося прочитати. Відсутність відомостей не означає, що дані захищені.</p>}
          {storageReport.usageBytes !== null && storageReport.quotaBytes !== null ?
            <p className="muted">Орієнтовно використано {sizeUk(storageReport.usageBytes)} з {sizeUk(storageReport.quotaBytes)}, які браузер дозволяє цьому сайту. Цифри приблизні, стосуються всього сайту й не гарантують, що наступний запис вдасться.</p> :
            <p className="muted">Оцінка обсягу сховища недоступна. Це не означає, що місце необмежене.</p>}
          {storageReport.lowHeadroom && <p className="feedback warn" role="alert">За оцінкою браузера залишилося менше 64 МБ. Нові записи можуть не зберегтися. Заверши незакінчені вправи, перевір копію завершеного прогресу й звільни місце.</p>}
          {storageReport.persistence !== "persistent" && storageReport.canRequestPersistence && (
            <div className="actions"><button type="button" className="btn secondary" disabled={storageRequest === "requesting"}
              onClick={() => void askPersistentStorage()}>{storageRequest === "requesting" ? "Запитую в браузера…" : "Попросити постійне зберігання"}</button></div>
          )}
          {storageReport.persistence !== "persistent" && !storageReport.canRequestPersistence &&
            <p className="muted">Цей браузер не підтримує запит на постійне зберігання через застосунок.</p>}
        </div>
      )}
      {storageRequest === "denied" && <p className="feedback warn" role="status">Браузер не підтвердив постійне зберігання. Дані залишаються у звичайному режимі; їх не видалено.</p>}
      {storageRequest === "unverified" && <p className="feedback warn" role="status">Запит виконано, але підтвердити результат неможливо. Не вважай дані захищеними.</p>}
      {storageRequest === "error" && <p className="feedback error" role="alert">Запит завершився помилкою. Наявні дані не змінювалися.</p>}
      <div className="actions"><button type="button" className="btn secondary" disabled={storageRequest === "requesting"} onClick={() => void refreshStorageStatus()}>Оновити стан сховища</button></div>
      <p className="muted">Навіть постійний режим не захищає від видалення даних користувачем, перевстановлення браузера чи втрати пристрою. JSON-копія не включає незавершені чернетки й аудіофайли.</p>

      <h2>Що збережено</h2>
      {loaded === null ? <p className="muted">Читаю…</p> : "error" in loaded ? (
        <p className="feedback error" role="alert">Не вдалося прочитати дані ({loaded.error}). Нічого не змінено.</p>
      ) : (
        <ul className="skill-lines" aria-label="Збережені дані">
          {(() => {
            const done = present([[c!.attempts, F.mission], [c!.diagnostics, F.answer], [c!.retention, F.check], [c!.cards, F.card], [c!.words ?? 0, F.word], [c!.wordForms ?? 0, F.form], [c!.coreWords ?? 0, F.mark], [c!.imports, F.receipt]]);
            const drafts = present([[(draftPresent ? 1 : 0) + lessonDraftCounts().r08, F.mission], [loaded.clinicDraftPresent ? 1 : 0, F.clinic], [loaded.readingDraftPresent ? 1 : 0, F.reading],
              [loaded.listeningDraftPresent ? 1 : 0, F.listening], [loaded.dialogueDraftPresent ? 1 : 0, F.dialogue], [(loaded.pictureDraftPresent ? 1 : 0) + lessonDraftCounts().pictureRecall, F.picture],
              [loaded.diagnosticDraftPresent ? 1 : 0, F.diagnostic], [lessonDraftCounts().practice, F.practice], [lessonDraftCounts().masterclass, F.masterclass],
              [lessonDraftCounts().external, F.external]]);
            const exam = [...(c!.examCurrent ? ["незавершена симуляція"] : []), ...present([[c!.examHistory, F.rehearsal], [voiceClips, F.voice]])];
            return <>
              <li data-testid="stored-learn"><strong>Навчання</strong>: {done.length ? done.join(", ") : "ще нічого не збережено"}</li>
              {drafts.length > 0 && <li data-testid="stored-drafts"><strong>Незавершене в навчанні</strong>: {drafts.join(", ")}</li>}
              <li data-testid="stored-exam"><strong>Симуляції іспиту</strong> (окремо від навчання): {exam.length ? exam.join(", ") : "ще нічого не збережено"}</li>
            </>;
          })()}
        </ul>
      )}

      <h2>Завантажити копію</h2>
      <p>Один JSON-файл із завершеними відповідями й текстами, повтореннями, твоїм словником, формами слів, позначками «знаю» й «ще ні» та історією симуляцій. Без незавершених чернеток. Без оцінок рівня й без прогнозу YKI. Перед завантаженням файл перечитується й перевіряється.</p>
      <p className="muted">Голосові записи (аудіо) у файл не входять, лише їхні квитанції (розмір, тривалість, контрольна сума). Також не експортуються незавершені чернетки місій навчання, майстерні письма, вправ читання, аудіювання, діалогів, фото-місій та діагностик. Заверши їх перед перенесенням браузера або пристрою. Прослухати аудіо можна в результатах симуляції. Твої власні картинки до слів теж лишаються тільки тут.</p>
      <div className="actions"><button type="button" className="btn" onClick={() => void download()}>Завантажити мої дані (JSON)</button></div>
      {exported && ("error" in exported
        ? <p className="feedback error" role="alert">Файл НЕ створено ({exported.error}). Дані не змінено — спробуй ще раз.</p>
        : <p className="feedback" role="status">Файл перевірено й завантажено ({exported.bytes} байт). Контрольна сума SHA-256: <code className="hash">{exported.sha}</code>{exported.leftOut > 0 && <> Не вдалося прочитати зі словника: {exported.leftOut}. Цього у файлі немає.</>}</p>)}
      <p className="muted">Файл може містити твої власні тексти. Зберігай його приватно.</p>

      <h2>Відновити прогрес навчання з копії</h2>
      <p>Обери JSON-файл, створений кнопкою «Завантажити мої дані» в цій версії Hospodar. Відновлюємо <strong>лише навчання</strong> — завдання, перші відповіді, повторення, словник, форми слів, позначки «знаю» й «ще ні», діагностику і старі квитанції імпорту. <strong>Симуляції іспиту та голосові записи з файлу не відновлюються</strong>, а симуляції іспиту, уже збережені тут, не змінюються.</p>
      <p className="muted">Це не перевірка авторства файлу: JSON не має цифрового підпису. Дані перевіряються локально, без завантаження на сервер. Об'єднання двох профілів недоступне.</p>
      <label className="field" htmlFor="web-restore-file">Копія даних з цієї версії (.json, не більш як 8 МБ)</label>
      <input id="web-restore-file" type="file" accept=".json,application/json" disabled={restoreStatus === "working"}
        onChange={e => void chooseBackup(e.target.files?.[0])} />
      {restoreCheck && (restoreCheck.ok ? (
        <div className="feedback" role="status">
          <p>Копію прочитано без втрати записів: {present([[restoreCheck.counts.attempts, F.mission], [restoreCheck.counts.diagnostics, F.answer], [restoreCheck.counts.retention, F.check], [restoreCheck.counts.cards, F.card], [restoreCheck.counts.words ?? 0, F.word], [restoreCheck.counts.wordForms ?? 0, F.form], [restoreCheck.counts.coreWords ?? 0, F.mark], [restoreCheck.counts.imports, F.receipt]]).join(", ") || "записів немає"}.</p>
          {restoreCheck.hasExamData && <p>У копії також є симуляції іспиту — їх не буде відновлено.</p>}
        </div>
      ) : <p className="feedback error" role="alert">Копія непридатна для відновлення ({restoreCheck.reason}). Жодні дані не змінено.</p>)}
      {restoreCheck?.ok && restoreBlocked && <p className="feedback warn" role="status">Для відновлення потрібен порожній профіль навчання. Спершу збережи резервну копію поточного прогресу; існуючі дані автоматично не замінюються.</p>}
      {restoreCheck?.ok && !restoreBlocked && restoreStatus !== "done" && (
        <>
          <label className="radio"><input type="checkbox" checked={restoreConfirmed} onChange={e => setRestoreConfirmed(e.target.checked)} />
            <span>Підтверджую: відновлюю лише навчання в порожній профіль; симуляції іспиту й аудіо не переносяться</span></label>
          <div className="actions"><button type="button" className="btn" disabled={!restoreConfirmed || restoreStatus === "working"} onClick={() => void restoreLearn()}>
            {restoreStatus === "working" ? "Відновлюю…" : "Відновити навчання"}</button></div>
        </>
      )}
      {restoreStatus === "done" && <p className="feedback" role="status"><Icon name="ok" /> Навчання відновлено та перечитано зі сховища. Перевір свій прогрес після перезавантаження.</p>}
      {typeof restoreStatus === "object" && <p className="feedback error" role="alert">
        {restoreStatus.error === "REVISION_CONFLICT" ? "Відновлення заблоковано: прогрес змінився в іншій вкладці. Онови сторінку."
          : restoreStatus.error === "DESTINATION_NOT_EMPTY" ? "Відновлення заблоковано: профіль уже містить дані. Нічого не перезаписано."
          : restoreStatus.error === "READBACK_MISMATCH" ? "Не вдалося підтвердити запис. Перевір поточний прогрес перед новою спробою."
          : `Відновлення не підтверджено (${restoreStatus.error}). Перевір дані перед новою спробою.`}</p>}

      <ResearchPanel readState={async () => (await repository.read()).state} />

      <h2>Видалити</h2>
      <p>Навчання й симуляції іспиту видаляються окремо. Видалення навчання охоплює всі незавершені місії, письмо, читання, аудіювання, діалоги, фото-місії, діагностики, практичні картки, майстер-класи, місії із зовнішніми джерелами, твій словник із картинками, позначки «знаю» біля базових слів, твою мету, план «коли …, я …», приватні позначки «зробив(ла) це в житті», твою самоперевірку кроків «Цілої справи» та участь у дослідженні з обліком часу (вони в копію даних не входять). Видалення остаточне: копії на пристрої не лишається. Спершу краще завершити чернетку та завантажити копію.</p>
      <fieldset className="choices-set">
        <legend>Що видалити</legend>
        <label className="radio"><input type="radio" name="erase" checked={scope === "learn"} disabled={!c || (learnCount === 0 && snapshot.revision === 0 && !hasDeeds() && !hasScenarioChecks() && !hasStudyPlan() && !hasGoals() && !hasCoreWords() && !hasWordForms() && !hasProgressLog() && !hasResearchData() && !hasPracticeDrafts())}
          onChange={() => { setScope("learn"); setErase("idle"); }} /> Увесь прогрес навчання{c && learnCount === 0 ? " (порожньо)" : ""}</label>
        <label className="radio"><input type="radio" name="erase" checked={scope === "exam"} disabled={!c || (examCount === 0 && !hasVideoExposure())}
          onChange={() => { setScope("exam"); setErase("idle"); }} /> Усі симуляції іспиту, їхню історію, голосові записи й позначки переглянутих зразків відповідей{c && examCount === 0 && !hasVideoExposure() ? " (порожньо)" : ""}</label>
      </fieldset>
      {scope && (
        <>
          <label className="field" htmlFor="erase-confirm">Щоб підтвердити, введи слово {DELETE_PHRASE_UK}</label>
          <input id="erase-confirm" className="answer" autoComplete="off" value={typed} onChange={e => setTyped(e.target.value)} />
          <div className="actions">
            <button type="button" className="btn danger" disabled={!isDeleteConfirmed(typed) || erase === "working"} onClick={() => void runErase()}>
              {erase === "working" ? "Видаляю…" : scope === "learn" ? "Видалити прогрес навчання" : "Видалити симуляції"}</button>
            <button type="button" className="btn secondary" onClick={() => { setScope(null); setTyped(""); }}>Скасувати</button>
          </div>
        </>
      )}
      {typeof erase === "object" && ("error" in erase
        ? erase.error.startsWith("LOCAL_CLEAR_FAILED")
          ? <p className="feedback error" role="alert">Прогрес навчання видалено, але браузер не стер частину окремих записів ({erase.error.replace("LOCAL_CLEAR_FAILED: ", "")}). Спробуй видалити ще раз.</p>
          : <p className="feedback error" role="alert">НЕ видалено ({erase.error === "REVISION_CONFLICT" ? "дані змінилися в іншій вкладці — онови сторінку й спробуй ще раз" : erase.error}). Дані лишилися як були.</p>
        : <p className="feedback" role="status">{erase.done === "learn" ? "Прогрес навчання видалено й перевірено: сховище порожнє." : "Симуляції видалено й перевірено: сховище порожнє."}</p>)}
      <p className="muted">Попередня версія застосунку зберігає свій прогрес окремо; тут він не змінюється й не видаляється.</p>
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}
