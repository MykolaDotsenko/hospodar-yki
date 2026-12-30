import { useMemo, useRef } from "react";
import { OWN_TEXT_WRITTEN_ONLY } from "@hospodar/domain";
import { cuesFor, WORD_FORMS_SOURCE_UK } from "../content/ownText.ts";
import { ExtraCues, notNamed } from "./OwnTextCues.tsx";
import { TextCheck, useTextChecks } from "./TextCheck.tsx";
import { useWhenSeen } from "./whenSeen.ts";
import { WordsInText } from "./WordsInText.tsx";

const words = (s: string) => s.split(/\s+/).filter(w => /\p{L}/u.test(w)).length;

/**
 * After any own text of a LEARN task has been saved (LEARN-11, LE-06; prompted-self-repair, feedback-uptake-not-rewriting):
 * «Розбір твого тексту» at once — the newest text first, an earlier one of the same task only when nothing was found in it.
 * A reply written down as speech (`spoken`) is not told about relaxed forms and commas. Below it: which words of the learner's
 * dictionary are in the texts (`asked`: the text was about one given word, so nothing is named).
 */
export function OwnTextLook({ asked = false, ...p }: { id: string; texts: readonly string[]; spoken?: boolean; asked?: boolean }) {
  return <><Breakdown {...p} />{!asked && <WordsInText texts={p.texts} />}</>;
}
function Breakdown({ id, texts, spoken = false }: { id: string; texts: readonly string[]; spoken?: boolean }) {
  const own = useMemo(() => [...new Set(texts.map(t => t.trim()).filter(Boolean))], [texts.join("\u0000")]);
  const place = useRef<HTMLDivElement>(null), found = useTextChecks(own, spoken, useWhenSeen(place));
  const cues = useMemo(() => own.map(t => cuesFor(t, null, true).shown.filter(c => !(spoken && OWN_TEXT_WRITTEN_ONLY.includes(c.rule)))), [own, spoken]);
  if (own.length === 0) return null;
  if (found === null) return <div ref={place} />;                       // the place where it will stand
  const says = (i: number) => cues[i]!.length > 0 || Array.isArray(found) && found[i]!.length > 0;
  const at = Math.max(0, own.findIndex((_, i) => says(i)));
  // one word or two with nothing to say about them: no box
  if (!says(at) && (found === "failed" || words(own[at]!) < 4)) return null;
  return <TextCheck key={own[at]} id={id} testId="own-text-look" sources={WORD_FORMS_SOURCE_UK} text={own[at]!} spoken={spoken}
    extra={taken => { const left = notNamed(cues[at]!, taken); return left.length > 0 && <ExtraCues cues={left} />; }} />;
}
