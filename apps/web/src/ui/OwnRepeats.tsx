import { useContext, useEffect, useMemo } from "react";
import { checkRepeats, noteFamily, OWN_TEXT_RECENT, type CheckRepeat, type FamilyStatus } from "@hospodar/domain";
import { checkTexts } from "../check/textCheck.ts";
import { ownTexts, repeatsInOwnTexts } from "../content/ownText.ts";
import { noteFor } from "../content/textCheckNotes.ts";
import { familyInfo } from "../content/workshop.ts";
import { OwnTextsContext, type OwnTexts } from "./ownTextsContext.ts";
import { useTextChecks } from "./TextCheck.tsx";
import { UkWithFi } from "./UkWithFi.tsx";

export interface OwnRepeat { rule: string; title_uk: string; texts: number; latest: string; right: string | null; family: string | null }
export interface OwnRepeats { rows: OwnRepeat[]; of: number }
/** Repeats «Розбір тексту» sees with the right form, then those only the closed cues see; null while the texts are being read. */
function ownRepeats(state: OwnTexts, found: ReturnType<typeof useTextChecks>): OwnRepeats | null {
  if (found === null) return null;
  const { rows, of } = repeatsInOwnTexts(state), seen: CheckRepeat[] = Array.isArray(found) ? checkRepeats(found) : [];
  const same = (a: string, b: string) => a.length > 0 && (a.includes(b) || b.includes(a));
  return { of, rows: [
    ...seen.map(r => { const n = noteFor(r.rule); return { rule: r.rule, title_uk: n.title_uk, texts: r.texts, latest: r.latest.fragment, right: r.latest.fix, family: noteFamily(n, r.latest) }; }),
    ...rows.filter(({ repeat }) => !seen.some(r => r.rule === repeat.rule || same(repeat.latest, r.latest.fragment)))
      .map(({ repeat, card }) => ({ rule: repeat.rule, title_uk: card.title_uk, texts: repeat.texts, latest: repeat.latest, right: null, family: card.family ?? null })),
  ] };
}
const recentTexts = (state: OwnTexts) => ownTexts(state).slice(-OWN_TEXT_RECENT).map(t => t.text);
export function useOwnRepeats(state: OwnTexts): OwnRepeats | null {
  const recent = useMemo(() => recentTexts(state), [state.diagnostics]), found = useTextChecks(recent);
  return useMemo(() => ownRepeats(state, found), [state.diagnostics, found]);
}
/** What repeated in the texts before this one: the texts of the task in hand say nothing about themselves. */
export function useEarlierRepeats(mine: readonly string[]): OwnRepeats | null {
  const all = useContext(OwnTextsContext), key = mine.join("\u0000");
  const earlier = useMemo(() => ({ diagnostics: (all?.diagnostics ?? []).filter(d => !mine.some(t => t.trim() && (d.response ?? "").includes(t.trim()))) }), [all?.diagnostics, key]);
  return useOwnRepeats(earlier);
}

/** Has the earlier texts read while the learner still writes, as useEarlyCheck does with the draft: a reminder that came later would push the field down under the finger. */
export function useEarlierReady(writing: boolean): void {
  const all = useContext(OwnTextsContext);
  useEffect(() => { if (writing && all) void checkTexts(recentTexts(all), false).catch(() => {}); }, [writing]);
}

export function RepeatSeen({ r }: { r: OwnRepeat }) {
  return <p>Текстів: {r.texts}{r.latest && <>, востаннє <span lang="fi" className="learning-cue">{r.latest}</span></>}{r.right && <> → <strong lang="fi">{r.right}</strong></>}.</p>;
}
/** The rows with a new practice task for each (error-bottleneck-deliberate): in the workshop and on the writing page of the preparation. */
export function RepeatRows({ rows, statuses, open }: { rows: readonly OwnRepeat[]; statuses: readonly FamilyStatus[]; open: (id: string) => void }) {
  return (
    <ul className="cue-list">
      {rows.map(r => {
        const next = r.family ? statuses.find(f => f.family === r.family)?.set[0] : undefined;
        return (
          <li key={r.rule} data-rule={r.rule}>
            <strong><UkWithFi text={r.title_uk} /></strong>
            <RepeatSeen r={r} />
            {next && <div className="actions"><button type="button" className="btn secondary" onClick={() => open(next)}>Потренувати: <UkWithFi text={familyInfo(r.family!).title_uk} /></button></div>}
          </li>
        );
      })}
    </ul>
  );
}
