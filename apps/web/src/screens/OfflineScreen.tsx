import { useEffect, useState } from "react";
import { type OfflineManifest, type OfflinePack, type PackState } from "../pwa/manifest.ts";
import { isOfflineReady, loadManifest, packStatus, removePack } from "../pwa/offline.ts";
import { save, SAVE_PROBLEM_UK, useSaving } from "../pwa/saving.ts";
import { countUk, sizeUk } from "../ui/formatUk.ts";

const FILES = ["файл", "файли", "файлів"] as const;

/**
 * «Офлайн-доступ» (WEB-05): honest status of what works without internet, real sizes, explicit per-pack download and
 * removal, and the browser's storage estimate. Learner data (IndexedDB) is separate and never touched here.
 */
type Row = { pack: OfflinePack; state: PackState | null; cached: number };
type Estimate = { usage: number; quota: number };
const readEstimate = async (): Promise<Estimate | null> => {
  const e = await navigator.storage?.estimate?.().catch(() => undefined);
  return e?.usage !== undefined && e.quota !== undefined ? { usage: e.usage, quota: e.quota } : null;
};
const STATE_UK: Record<PackState, string> = { downloaded: "збережено для офлайну", partial: "частково збережено", online_only: "лише з інтернетом" };

export function OfflineScreen({ onHome }: { onHome: () => void }) {
  const [manifest, setManifest] = useState<OfflineManifest | null | "loading" | "unreachable">("loading");
  /** Null: the saved files are still being checked (over two thousand of them can take a phone some seconds). */
  const [rows, setRows] = useState<Row[] | null>(null);
  /** Also a saving begun from a task. */
  const busy = useSaving(), saving = busy !== null;
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [estimate, setEstimate] = useState<Estimate | null>(null);
  const supported = typeof caches !== "undefined" && "serviceWorker" in navigator;

  async function refresh(m: OfflineManifest) {
    try {
      const verified = await Promise.all(m.packs.map(async pack => ({ pack, ...(await packStatus(pack, caches)) })));
      setRows(verified);
      setEstimate(await readEstimate());
    } catch {
      setRows([]); // Never keep showing a stale "downloaded" status after a failed verification.
      setMessage({ text: "Не вдалося перевірити офлайн-файли в браузері. Не розраховуй на них без інтернету.", error: true });
    }
  }
  const [turn, setTurn] = useState(0);
  useEffect(() => { void Promise.all([loadManifest(), Promise.race([readEstimate(), new Promise<null>(done => setTimeout(() => done(null), 1000))])]).then(([m, e]) => { setEstimate(e); setManifest(m); }); }, [turn]);
  // Read again whenever a saving ends, also one that was started elsewhere.
  useEffect(() => { if (manifest && typeof manifest === "object" && supported && !saving) void refresh(manifest); }, [manifest, saving]);

  async function download(pack: OfflinePack) {
    if (manifest === null || typeof manifest === "string") return;
    setMessage(null);
    const r = await save(pack);
    if (!r) return;
    setMessage(r.ok ? { text: `«${pack.title_uk}» збережено для офлайну (${countUk(r.files, FILES)}, перевірено розмір і контрольну суму).`, error: false }
      : { text: `НЕ збережено повністю: ${SAVE_PROBLEM_UK[r.reason]} (${r.failedUrl.split("/").pop()}). Уже збережені файли лишилися; спробуй ще раз.`, error: true });
  }
  async function remove(pack: OfflinePack) {
    if (manifest === null || typeof manifest === "string") return;
    await removePack(pack, caches);
    setMessage({ text: `«${pack.title_uk}» видалено з офлайн-сховища. Твій прогрес не змінено.`, error: false });
    await refresh(manifest);
  }

  return (
    <section className="panel" aria-labelledby="off-title">
      <p className="eyebrow">Офлайн</p>
      <h1 id="off-title" tabIndex={-1}>Офлайн-доступ</h1>
      {!supported ? <p>Цей браузер не підтримує офлайн-режим. Застосунок працює лише з інтернетом; прогрес однаково зберігається на пристрої.</p>
        : manifest === "loading" ? <p className="muted">Перевіряю…</p>
        : manifest === "unreachable" ? <>
            <p role="status">Інтернет зараз не відповідає, тому не видно, що можна зберегти. Уже збережене працює й так.</p>
            <div className="actions"><button type="button" className="btn secondary" onClick={() => { document.getElementById("off-title")?.focus(); setTurn(turn + 1); }}>Перевірити ще раз</button></div>
          </>
        : manifest === null ? <p>Офлайн-режим доступний лише у зібраній версії застосунку (не в режимі розробки).</p>
        : (
          <>
            <p aria-live="polite"><strong>Сам застосунок:</strong> {isOfflineReady() ? "відкривається без інтернету" : "ще готується до роботи без інтернету — відкрий сторінку ще раз з інтернетом"} ({sizeUk(manifest.shellBytes)}).</p>
            <p>Аудіо, фото й відео без інтернету працюють лише після того, як ти їх збережеш тут. Нічого не завантажується само.</p>
            {/* The packs stand in their places from the start and only their state is filled in: a list that came after the check
                pushed «На головну» and the settings under it off the screen while the learner was on them. */}
            {rows?.length !== 0 && <p className="muted" role="status">{rows === null ? "Перевіряю збережені файли…" : "Збережені файли перевірено."}</p>}
            <ul className="skill-lines" aria-label="Офлайн-пакети">
              {(rows ?? manifest.packs.map((pack): Row => ({ pack, state: null, cached: 0 }))).map(r => (
                <li key={r.pack.id}>
                  <strong>{r.pack.title_uk}</strong> · {sizeUk(r.pack.bytes)} · {countUk(r.pack.files.length, FILES)}<br />
                  Стан: <strong>{r.state ? STATE_UK[r.state] : "перевіряю…"}</strong>{r.state === "partial" ? ` (${r.cached} з ${r.pack.files.length})` : ""}
                  <div className="actions">
                    {r.state === null && <button type="button" className="btn secondary" disabled>Перевіряю…</button>}
                    {r.state !== null && r.state !== "downloaded" && <button type="button" className="btn secondary" disabled={busy !== null} onClick={() => void download(r.pack)}>
                      {busy?.id === r.pack.id ? `Зберігаю… ${busy.done} / ${busy.total}` : r.state === "partial" ? "Дозберегти" : "Зберегти для офлайну"}</button>}
                    {r.state !== null && r.state !== "online_only" && <button type="button" className="btn secondary" disabled={busy !== null} onClick={() => void remove(r.pack)}>Видалити з офлайну</button>}
                  </div>
                </li>
              ))}
            </ul>
            {busy && <progress max={busy.total} value={busy.done} aria-label="Прогрес збереження">{busy.done} / {busy.total}</progress>}
            {message && <p className={message.error ? "feedback error" : "feedback"} role={message.error ? "alert" : "status"}>{message.text}</p>}
            {manifest.notOffline.videos > 0 && <p className="muted">Відео ({manifest.notOffline.videos}) офлайн не зберігаються: без субтитрів вони тут не відтворюються.</p>}
            {estimate && <p className="muted">Браузер виділив цьому сайту {sizeUk(estimate.quota)}, використано {sizeUk(estimate.usage)}. Браузер може очистити офлайн-файли, якщо на пристрої мало місця — тоді стан тут покаже це.</p>}
          </>
        )}
      {!(supported && manifest === "loading") && <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>}
    </section>
  );
}
