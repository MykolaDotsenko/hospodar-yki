import { useEffect, useState } from "react";
import type { OfflineFile, OfflinePack } from "../pwa/manifest.ts";
import { loadManifest } from "../pwa/offline.ts";
import { packOf, save, SAVE_PROBLEM_UK, useSaving } from "../pwa/saving.ts";
import type { RecordingProblem } from "./recording.ts";
import { sizeUk } from "./formatUk.ts";

type Found = { pack: OfflinePack; file: OfflineFile; here: boolean };
const PACK_UK: Record<OfflinePack["id"], string> = { audio: "Усі короткі записи", words: "Усі слова", stories: "Усі новели", video: "Усі відео", pictures: "Усі фото" };

/**
 * UC-02: the recording of this task on the device, offered in the task itself — this one recording, or the whole pack, each
 * with its size. Nothing starts by itself and nothing waits for it: the task goes on either way.
 * - under the main recording of a task (`always`): one closed line;
 * - under any recording that was missing without internet: once the network is back, opened, because now it can be helped.
 * The list of files is asked for only when the line is opened. Never in the exam.
 */
export function KeepOffline({ src, problem, always = false, video = false }: { src: string; problem: RecordingProblem | null; always?: boolean; video?: boolean }) {
  const what = video ? "відео" : "запис";
  const [missed, setMissed] = useState(false), [open, setOpen] = useState(false);
  const [found, setFound] = useState<Found | null | "loading" | "unreachable">("loading"), [turn, setTurn] = useState(0);
  const [said, setSaid] = useState<{ text: string; error: boolean } | null>(null);
  const saving = useSaving(), busy = saving !== null;
  useEffect(() => { if (problem === "offline_missing") { setMissed(true); setOpen(true); } }, [problem]);
  useEffect(() => {
    if (!open || problem || busy) return;
    let on = true;
    void (async () => {
      const manifest = typeof caches === "undefined" || !("serviceWorker" in navigator) ? null : await loadManifest();
      if (manifest === "unreachable") { if (on) setFound(manifest); return; }
      const at = manifest && packOf(manifest, src, document.baseURI);
      const here = !!at && await caches.match(new URL(src, document.baseURI).href).then(r => !!r, () => false);
      if (on) setFound(at ? { ...at, here } : null);
    })();
    return () => { on = false; };
  }, [open, problem, busy, src, turn]);

  if (problem === "offline_missing") return <p className="muted">Коли інтернет повернеться, {what} можна буде зберегти прямо тут.</p>;
  if (problem || !(always || missed)) return null;
  async function keep(f: Found, all: boolean) {
    setSaid(null);
    const r = await save(f.pack, all ? f.pack.files : [f.file]);
    if (r) setSaid(r.ok ? { text: all ? `${PACK_UK[f.pack.id]} збережено.` : `Збережено: ${what} працюватиме й без інтернету.`, error: false }
      : { text: `Не вдалося зберегти: ${SAVE_PROBLEM_UK[r.reason]}. Завдання можна робити далі.`, error: true });
  }
  const many = found && typeof found === "object" && found.pack.files.length > 1 ? found : null;
  return (
    <details className="keep-offline" open={open} onToggle={e => setOpen(e.currentTarget.open)} data-testid="keep-offline">
      <summary>{video ? "Дивитися" : "Слухати"} без інтернету</summary>
      {found === "loading" ? <p className="muted">Перевіряю…</p>
        : found === "unreachable" ? <>
          <p role="status">Інтернет ще не відповідає, тому не видно, чи можна зберегти {what}. Завдання можна робити далі.</p>
          <div className="actions"><button type="button" className="btn secondary" onClick={e => { e.currentTarget.closest("details")?.querySelector("summary")?.focus(); setTurn(turn + 1); }}>Перевірити ще раз</button></div>
        </> : found === null ? <p className="muted">Тут зберегти {what} не вийде: потрібна зібрана версія застосунку в браузері, який вміє працювати без інтернету.</p>
        : <>
          {found.here && !said && <p>{video ? "Це відео" : "Цей запис"} вже збережено на пристрої.</p>}
          {!found.here && !busy && <p>За бажанням можна зберегти {what} на пристрої. Само нічого не завантажується, а завдання можна робити й без цього.</p>}
          {!busy && <div className="actions">
            {!found.here && <button type="button" className="btn secondary" onClick={() => void keep(found, false)}>{video ? "Лише це відео" : "Лише цей запис"} · {sizeUk(found.file.bytes)}</button>}
            {many && <button type="button" className="btn secondary" onClick={() => void keep(many, true)}>{PACK_UK[many.pack.id]} · {sizeUk(many.pack.bytes)}</button>}
          </div>}
          {saving && <p role="status">Зберігаю… {saving.total > 1 && <progress max={saving.total} value={saving.done} aria-label="Прогрес збереження" />} Можна робити завдання далі.</p>}
          {said && <p className={said.error ? "feedback error" : "feedback"} role={said.error ? "alert" : "status"}>{said.text}</p>}
          <p className="muted">Видалити збережене: «Офлайн-доступ» на головній.</p>
        </>}
    </details>
  );
}
