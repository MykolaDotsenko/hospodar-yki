import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ROOM_SPOTS, ROOM_THINGS, thingAt, thingKind, TOWN_COLS, TOWN_PLACES, TOWN_ROWS, type CourierAt, type RoomSpot, type RoomState, type Town } from "@hospodar/domain";

/**
 * The boards of the games (IV2-06, MULTI-08, A11Y): a town and a room drawn with lines. What can be pressed is a button for
 * the keyboard and a screen reader too, nothing has to be dragged, and what the picture shows is also said in words under it.
 */
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.appearance === "calm";
const press = (go: () => void) => ({ onClick: go, onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } } });

/* ---- the town ---- */
const W = 84, H = 58, S = 24, X = (c: number) => S + c * (W + S), Y = (r: number) => S + r * (H + S), CX = (x: number) => S / 2 + x * (W + S), CY = (y: number) => S / 2 + y * (H + S);
const SIGN: Readonly<Record<string, ReactNode>> = {
  kirjasto: <path d="M2 4h7l1 1 1-1h7v11h-7l-1 1-1-1H2zM10 5v11" />, apteekki: <path d="M7 3h6v5h5v5h-5v5H7v-5H2V8h5z" />, pankki: <path d="M2 8l8-5 8 5zM4 8v7M8 8v7M12 8v7M16 8v7M2 17h16" />,
  kauppa: <path d="M2 4h3l2 9h9l2-6H6M8 17h.01M15 17h.01" />, koulu: <path d="M1 8l9-4 9 4-9 4zM5 10v5c3 2 7 2 10 0v-5" />, kahvila: <path d="M4 7h10v6a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3zM14 8h2a2 2 0 0 1 0 4h-2M8 2v2M11 2v2" />,
  asema: <path d="M5 3h10v10H5zM5 8h10M7 16l-2 2M13 16l2 2M7.5 11h.01M12.500 11h.01" />, posti: <path d="M2 5h16v11H2zM2 5l8 6 8-6" />, museo: <path d="M3 17V7a7 5 0 0 1 14 0v10M1 17h18M8 17v-5h4v5" />,
  puisto: <path d="M10 18v-7M10 3a5 5 0 0 1 4 8H6a5 5 0 0 1 4-8zM6 18h8" />, uimahalli: <path d="M2 13c2-2 3-2 5 0s4 2 6 0 3-2 5 0M2 17c2-2 3-2 5 0s4 2 6 0 3-2 5 0M7 10l5-5 2 4M15 5h.01" />, sairaala: <path d="M3 3h14v15H3zM10 6v6M7 9h6M8 18v-3h4v3" />,
};
const WAY_UK = ["вгору", "праворуч", "вниз", "ліворуч"] as const;
export const lookUk = (at: CourierAt): string => `Стрілка на карті дивиться ${WAY_UK[at.h]}.`;

/** Goes through the places one by one, so that the learner sees what the words did; at once when motion is not wanted. */
function useWalk(path: readonly CourierAt[], key: string): CourierAt {
  const [i, setI] = useState(() => path.length - 1), last = useRef(key);
  useEffect(() => {
    if (last.current === key) return;
    last.current = key;
    if (calm() || path.length < 2) { setI(path.length - 1); return; }
    let n = 0;
    setI(0);
    const t = setInterval(() => { n++; setI(n); if (n >= path.length - 1) clearInterval(t); }, 380);
    return () => clearInterval(t);
  }, [key]);
  return path[Math.min(i, path.length - 1)]!;
}
export function TownMap({ town, path, walk = "", goal, wrong, chosen, onPick, label }: {
  chosen?: string | null; town: Town; /** From where the courier stood to where it stands now. */ path: readonly CourierAt[]; walk?: string; goal?: string | null; wrong?: string | null; onPick?: (place: string) => void; label: string;
}) {
  const at = useWalk(path, walk), turn = [0, 90, 180, 270][at.h];
  return (
    <svg className="game-board town" viewBox={`0 0 ${X(TOWN_COLS)} ${Y(TOWN_ROWS)}`} role="group" aria-label={label} data-testid="town" data-at={`${at.x},${at.y},${at.h}`}>
      <rect className="street" width="100%" height="100%" />
      {town.places.map((p, i) => {
        const x = X(i % TOWN_COLS), y = Y(Math.floor(i / TOWN_COLS)), place = TOWN_PLACES[p]!, state = p === goal ? "goal" : p === wrong ? "wrong" : undefined;
        return (
          <g key={p} className="house" data-place={p} data-state={state} data-chosen={chosen === p ? "yes" : undefined} {...(onPick ? { role: "button", tabIndex: 0, "aria-pressed": chosen === p, "aria-label": `${p}, ${place.uk}`, ...press(() => onPick(p)) } : {})}>
            <rect x={x} y={y} width={W} height={H} />
            <g className="sign" transform={`translate(${x + W / 2 - 11} ${y + 7}) scale(1.1)`}>{SIGN[p]}</g>
            <text lang="fi" x={x + W / 2} y={y + H - 9} textAnchor="middle">{p}</text>
            {state && <path className="mark" transform={`translate(${x + W - 18} ${y + 5})`} d={state === "goal" ? "M1 6l4 4 7-9" : "M2 2l8 8M10 2l-8 8"} />}
          </g>
        );
      })}
      {(town.closed ?? []).map(([a, b, c, d]) => { const x = (CX(a) + CX(c)) / 2, y = (CY(b) + CY(d)) / 2, up = a === c; return (
        <g key={`${a}${b}${c}${d}`} className="closed"><rect x={x - (up ? S / 2 : 5)} y={y - (up ? 5 : S / 2)} width={up ? S : 10} height={up ? 10 : S} /><path d={up ? `M${x - 8} ${y + 4}l6 -8M${x} ${y + 4}l6 -8` : `M${x - 4} ${y - 2}l8 -6M${x - 4} ${y + 7}l8 -6`} /></g>); })}
      {path.length > 1 && <polyline className="way" points={path.map(p => `${CX(p.x)},${CY(p.y)}`).join(" ")} />}
      <g className="courier" transform={`translate(${CX(at.x)} ${CY(at.y)}) rotate(${turn})`}><circle r="11" /><path d="M0 -7L5 4 0 1.500 -5 4z" /></g>
    </svg>
  );
}

/* ---- the room ---- */
const AT: Readonly<Record<RoomSpot, [number, number]>> = {
  "door-front": [40, 196], "closet-on": [118, 44], "closet-in": [118, 118], "shelf-on": [214, 52], "window-on": [312, 100], "sofa-on": [214, 134], "sofa-beside": [298, 164], "sofa-front": [214, 196],
  "bed-on": [70, 246], "bed-under": [70, 304], between: [160, 268], "table-on": [238, 238], "table-under": [238, 300], "table-beside": [316, 288], "rug-on": [158, 336],
};
const THING: Readonly<Record<string, ReactNode>> = {
  lamppu: <path d="M10 5h12l5 11H5zM16 16v9M10 27h12" />, kirja: <path d="M6 5h17a3 3 0 0 1 3 3v19H9a3 3 0 0 1-3-3zM6 24a3 3 0 0 1 3-3h17M11 10h9" />,
  kissa: <path d="M8 13V5l5 4h6l5-4v8a8 8 0 0 1-16 0zM13 13h.01M19 13h.01M15 17h2M8 26c0-4 3-5 8-5s8 1 8 5zM24 26c4 0 4-4 3-6" />, laukku: <path d="M5 12h22v15H5zM11 12V8a5 4 0 0 1 10 0v4M5 18h22" />,
  kukka: <path d="M16 12a3.500 3.500 0 1 1 .01 0M11 6a3 3 0 0 0 1 5M21 6a3 3 0 0 1-1 5M16 13v7M16 18c2-3 4-3 6-3M10 20h12l-2 8h-8z" />, pallo: <path d="M16 5a11 11 0 1 1-.01 0M16 5c-6 7-6 15 0 22M16 5c6 7 6 15 0 22M5 16h22" />, kello: <path d="M16 5a11 11 0 1 1-.01 0M16 9v7l5 3" />,
};
const thingUk = (id: string) => ROOM_THINGS[thingKind(id)]!.uk;
/** What stands where, in words: the room for those who do not see the picture. */
export const roomWords = (r: RoomState): string => Object.entries(r).map(([t, s]) => `${thingUk(t)} ${ROOM_SPOTS[s]!.at_uk}`).join(", ");
export function RoomView({ room, goals, held, moved, chosen, onThing, onSpot, label, testId = "room" }: {
  /** Where things should stand: an arrow from each one that is not there yet. */ goals?: RoomState; chosen?: RoomSpot | null; room: RoomState; held?: string | null; moved?: string | null; onThing?: (id: string) => void; onSpot?: (spot: RoomSpot) => void; label: string; testId?: string;
}) {
  const free = Object.keys(ROOM_SPOTS).filter(s => !thingAt(room, s));
  return (
    <svg className="game-board room" viewBox="0 0 360 360" role="group" aria-label={label} data-testid={testId}>
      <rect className="wall" width="360" height="176" /><path className="line" d="M0 176H360" />
      <g className="furniture">
        <path d="M14 176V66h52v110M56 124h.01" />
        <path d="M84 176V66h68v110zM118 72v98M112 120h.01M124 120h.01" />
        <path d="M166 74h96M176 74v8M252 74v8" />
        <path d="M278 26h68v74h-68zM312 26v74M278 62h68M270 106h84v7h-84z" />
        <path d="M164 176v-34a8 8 0 0 1 14 0v14h72v-14a8 8 0 0 1 14 0v34zM178 146v-26h72v26" />
        <path d="M14 330v-94M14 262h112v24H14M126 330v-56M14 252h30v10" />
        <path d="M186 262h104v8H186zM192 270v60M284 270v60" />
        <path d="M112 342h92l10 14H102z" />
      </g>
      {free.map(s => { const [x, y] = AT[s]!; const can = !!held && !!onSpot; return (
        <g key={s} className="spot" data-spot={s} data-on={can ? "yes" : undefined} data-chosen={can && chosen === s ? "yes" : undefined} {...(can ? { role: "button", tabIndex: 0, "aria-pressed": chosen === s, "aria-label": ROOM_SPOTS[s]!.at_uk, ...press(() => onSpot!(s)) } : {})}>
          <rect x={x - 19} y={y - 19} width="38" height="38" /></g>); })}
      {Object.entries(room).map(([t, s]) => { const [x, y] = AT[s]!; return (
        <g key={t} className="thing" data-thing={t} data-at={s} data-held={held === t ? "yes" : undefined} data-moved={moved === t ? "yes" : undefined}
          {...(onThing ? { role: "button", tabIndex: 0, "aria-pressed": held === t, "aria-label": `${thingUk(t)} ${ROOM_SPOTS[s]!.at_uk}`, ...press(() => onThing(t)) } : {})}>
          <rect x={x - 19} y={y - 19} width="38" height="38" /><g transform={`translate(${x - 16} ${y - 16})`}>{THING[thingKind(t)]}</g></g>); })}
      {Object.entries(goals ?? {}).filter(([t, s]) => room[t] !== s).map(([t, s]) => {
        const [x, y] = AT[room[t]!]!, [X2, Y2] = AT[s]!, d = Math.hypot(X2 - x, Y2 - y) || 1, u = (X2 - x) / d, v = (Y2 - y) / d, a = [x + u * 22, y + v * 22], b = [X2 - u * 9, Y2 - v * 9] as const;
        return <path key={t} className="goal-way" data-goal={`${t}:${s}`} d={`M${a[0]} ${a[1]}L${b[0]} ${b[1]}M${b[0] - u * 10 - v * 6} ${b[1] - v * 10 + u * 6}L${b[0]} ${b[1]}L${b[0] - u * 10 + v * 6} ${b[1] - v * 10 - u * 6}`} />; })}
    </svg>
  );
}

/** The small town of the games list: a window lights up for each task that was really done. Told in words beside it (IV2-06). */
export function TownOfGames({ done, of }: { done: number; of: number }) {
  const cols = 20, rows = Math.ceil(of / cols);
  return (
    <svg className="game-windows" viewBox={`0 0 ${cols * 16 + 8} ${rows * 18 + 22}`} aria-hidden="true" focusable="false">
      <path className="roof" d={`M4 16h${cols * 16}v${rows * 18 + 4}H4zM4 16l10-12h${cols * 16 - 20}l10 12`} />
      {Array.from({ length: of }, (_, i) => <rect key={i} data-lit={i < done ? "yes" : undefined} x={9 + (i % cols) * 16} y={21 + Math.floor(i / cols) * 18} width="8" height="11" />)}
    </svg>
  );
}
