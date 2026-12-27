import type { ReactNode } from "react";
import { CAFE_ITEMS, faceWords, trayWords, type Face, type Tray } from "@hospodar/domain";

/**
 * The people of «Знайди людину» and the tray of «Кав'ярня» (IV2-06, MULTI-08, A11Y). A person is a button with a name and a
 * description in words, so nothing depends on seeing the picture or its colours; who is out stays in place, faint and
 * struck through, and is said to be out.
 */
const HAIR_SHORT = "M27 52C23 24 36 13 50 13s27 11 23 39c-3-9-6-14-9-17-9 4-20 4-28 0-3 3-6 8-9 17z";
const HAIR_LONG = "M22 92C20 40 26 12 50 12s30 28 28 80c-7 3-13 1-15-3V44H37v45c-2 4-8 6-15 3z";
const PET: Readonly<Record<string, ReactNode>> = {
  koira: <><path className="fur" d="M66 122v-14c0-7 5-10 12-10s12 3 12 10v14z" /><path className="fur dark" d="M66 100c-4 1-5 6-4 11 4 0 6-3 6-8zM90 100c4 1 5 6 4 11-4 0-6-3-6-8z" /><path className="ink" d="M74 108h.01M82 108h.01M76 113h4l-2 2.500z" /></>,
  kissa: <><path className="fur grey" d="M66 122v-14l1-12 6 5h10l6-5 1 12v14z" /><path className="ink" d="M73 107h.01M83 107h.01M76.500 112h3M70 113l-7-1M70 115l-7 1M86 113l7-1M86 115l7 1" /></>,
};
const DOES: Readonly<Record<string, ReactNode>> = {
  lukee: <><path className="page" d="M12 98c7-3 13-2 18 1 5-3 11-4 18-1v20c-7-3-13-2-18 1-5-3-11-4-18-1z" /><path className="ink thin" d="M30 99v20M16 104c4-1 7-1 10 1M16 110c4-1 7-1 10 1M34 105c3-2 6-2 10-1M34 111c3-2 6-2 10-1" /></>,
  juo: <><path className="page" d="M14 98h22v12c0 5-4 8-8 8h-6c-4 0-8-3-8-8z" /><path className="ink thin" d="M36 101h4c4 0 4 9 0 9h-4M20 93c-2-3 2-4 0-7M27 93c-2-3 2-4 0-7" /></>,
  puhuu: <><path className="skin" d="M18 82c0-8 3-14 8-16l5 6-3 22z" /><rect className="phone" x="19" y="44" width="8" height="28" transform="rotate(8 23 58)" /></>,
};
export function FaceView({ face: f }: { face: Face }) {
  const has = (x: string) => f.on.includes(x), hair = f.hair?.colour ?? "none";
  return (
    <svg className="face" viewBox="0 0 100 122" aria-hidden="true" focusable="false" data-hair={hair}>
      {f.hair?.long && <path className="hair" d={HAIR_LONG} />}
      <path className="shirt" data-shirt={f.shirt} d="M10 122c0-20 14-27 30-29h20c16 2 30 9 30 29z" />
      <path className="skin" d="M42 78h16v14c-2 6-14 6-16 0z" />
      <path className="skin" d="M27 53c-5-2-6 11 1 12M73 53c5-2 6 11-1 12" />
      <path className="skin" d="M28 48c0-18 9-27 22-27s22 9 22 27c0 20-9 36-22 36S28 68 28 48z" />
      {has("parta") && <path className="hair beard" d="M28 54c2 8 5 11 10 11 4-4 20-4 24 0 5 0 8-3 10-11 1 20-8 38-22 38S27 74 28 54z" />}
      {has("viikset") && <path className="hair" d="M50 63c-4-3-11-2-14 5 5 1 10 0 14-3 4 3 9 4 14 3-3-7-10-8-14-5z" />}
      {f.smiles ? <path className="mouth open" d="M40 69c6 3 14 3 20 0-1 8-5 11-10 11s-9-3-10-11z" /> : <path className="mouth" d="M43 73h14" />}
      <path className="ink" d="M41 51h.01M59 51h.01" /><path className="ink thin" d="M36 43c3-2 6-2 9 0M55 43c3-2 6-2 9 0M50 53l-2 7h4" />
      {f.hair && <path className="hair" d={HAIR_SHORT} />}
      {!f.hair && <path className="shine" d="M38 31c3-4 7-6 11-6" />}
      {has("silmälasit") && <g className="glasses"><circle cx="40" cy="51" r="8.500" /><circle cx="60" cy="51" r="8.500" /><path d="M48.500 50h3M31.500 49l-4-2M68.500 49l4-2" /></g>}
      {has("hattu") && <><path className="hat" d="M32 26c0-16 5-22 18-22s18 6 18 22z" /><path className="hat" d="M16 28c12-5 56-5 68 0-8 6-60 6-68 0z" /><path className="hat-band" d="M32 24h36" /></>}
      {has("pipo") && <><circle className="cap-ball" cx="50" cy="5" r="4.500" /><path className="cap" d="M27 34C26 16 36 8 50 8s24 8 23 26z" /><path className="cap-edge" d="M25 30h50v8H25z" /><path className="ink thin" d="M33 30v8M41 30v8M50 30v8M59 30v8M67 30v8" /></>}
      {has("korvakorut") && <g className="earrings"><circle cx="25" cy="70" r="4.500" /><circle cx="75" cy="70" r="4.500" /></g>}
      {has("kaulaliina") && <><path className="scarf" d="M34 86c8 5 24 5 32 0l3 10c-10 7-28 7-38 0z" /><path className="scarf" d="M54 98l11-3 4 24-11 2z" /><path className="ink thin" d="M57 106l9-2M58 112l9-2" /></>}
      {f.does && DOES[f.does]}
      {f.pet && PET[f.pet]}
    </svg>
  );
}
export function FaceBoard({ faces, left, chosen, onPick, target = null, wrong = null, label }: { faces: readonly Face[]; /** Those who still fit; nobody is out when it is not given. */ left?: readonly string[]; chosen?: string | null; onPick?: ((name: string) => void) | null; target?: string | null; wrong?: string | null; label: string }) {
  const out = (n: string) => !!left && !left.includes(n), state = (n: string) => n === target ? "goal" : n === wrong ? "wrong" : out(n) ? "out" : undefined;
  const inside = (f: Face) => <><FaceView face={f} /><span lang="fi">{f.name}</span>{(state(f.name) === "goal" || state(f.name) === "wrong") && <svg className="face-mark" viewBox="0 0 12 12" aria-hidden="true"><path d={state(f.name) === "goal" ? "M1 6l4 4 6-9" : "M2 2l8 8M10 2l-8 8"} /></svg>}</>;
  const said = (f: Face) => `${f.name}: ${faceWords(f)}${state(f.name) === "goal" ? ". Це загадана людина" : state(f.name) === "wrong" ? ". Не ця людина" : out(f.name) ? ". Не підходить" : ""}`;
  return (
    <ul className="faces" aria-label={label} data-testid="faces">{faces.map(f => (
      <li key={f.name} data-face={f.name} data-state={state(f.name)}>{onPick && !out(f.name)
        ? <button type="button" aria-pressed={chosen === f.name} aria-label={said(f)} onClick={() => onPick(f.name)}>{inside(f)}</button>
        : <div role="img" aria-label={said(f)}>{inside(f)}</div>}</li>))}</ul>
  );
}

const FOOD: Readonly<Record<string, ReactNode>> = {
  kahvi: <path d="M6 12h16v8a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6zM22 14h3a3 3 0 0 1 0 7h-3M11 8c-2-2 2-3 0-5M17 8c-2-2 2-3 0-5" />, tee: <path d="M6 12h16v8a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6zM22 14h3a3 3 0 0 1 0 7h-3M14 12V5l5-2v5h-5" />,
  kaakao: <path d="M7 9h15v14a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3zM22 13h3a3 3 0 0 1 0 8h-3M7 9c0-4 4-5 5-3 2-3 6-1 5 1 3-1 5 0 5 2M11 14h7" />, mehu: <path d="M8 9h15l-2 18H10zM9 15h13M16 9l3-6h4" />,
  pulla: <path d="M16 6a10 10 0 1 1-.01 0M16 10a6 6 0 1 1-6 6M16 13a3 3 0 1 0 3 3" />, munkki: <path d="M16 6a10 10 0 1 1-.01 0M16 13a3 3 0 1 1-.01 0M10 12l2 1M22 12l-1 2M12 22l1-2M21 21l-2-1" />,
  sämpylä: <path d="M5 14c0-6 5-8 11-8s11 2 11 8zM5 18c3 3 5-1 7 1s5 2 7 0 5 2 8-1M6 22h20c0 3-2 4-4 4H10c-2 0-4-1-4-4zM12 10h2M18 9h2" />, voileipä: <path d="M6 9c0-4 20-4 20 0 0 2-2 3-2 3v13H8V12s-2-1-2-3zM11 14h10v3H11zM11 20h10" />,
  piirakka: <path d="M5 20L16 7c6 1 10 5 11 13zM5 20v5h22v-5M12 16h.01M17 13h.01M20 17h.01" />, keitto: <path d="M4 14h24c0 7-4 11-8 11h-8c-4 0-8-4-8-11zM12 10c-2-2 2-3 0-5M20 10c-2-2 2-3 0-5" />,
  salaatti: <path d="M4 16h24c0 6-4 9-8 9h-8c-4 0-8-3-8-9zM7 16c-1-5 4-6 6-3 1-5 7-5 7 0 3-2 6 0 5 3" />, jäätelö: <path d="M10 14a6 6 0 1 1 12 0zM9 14h14l-7 14zM13 18l6 3" />,
};
export function TrayView({ tray, label = "Таця" }: { tray: Tray; label?: string }) {
  const on = Object.entries(tray).filter(([, n]) => n > 0);
  return (
    <div className="tray" data-testid="tray" role="group" aria-label={label}>{on.length === 0 ? <p className="muted">На таці ще порожньо.</p> :
      <ul>{on.map(([id, n]) => <li key={id} data-item={id} data-count={n}><span className="tray-things">{Array.from({ length: n }, (_, i) => <svg key={i} viewBox="0 0 32 32" aria-hidden="true" focusable="false">{FOOD[id]}</svg>)}</span><span>{trayWords(id, n)}</span></li>)}</ul>}</div>
  );
}
export const trayEmpty = (t: Tray): boolean => Object.keys(CAFE_ITEMS).every(k => !t[k]);
