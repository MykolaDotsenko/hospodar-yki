import { spokenForms } from "@hospodar/domain";

/**
 * Colloquial forms in a text the task asked to write in standard Finnish (kirja-puhe), shown only after the learner's own
 * text is in: a cue for the learner's own rewrite, never a score. Nothing is shown when the closed list finds nothing —
 * silence is not «correct».
 */
export function SpokenForms({ text, testId }: { text: string; testId: string }) {
  const found = spokenForms(text);
  if (found.length === 0) return null;
  return (
    <p data-testid={testId}>Розмовні форми в ньому: {found.map((f, i) => (
      <span key={f.spoken}>{i > 0 && ", "}<span lang="fi">{f.spoken}</span> → <span lang="fi">{f.standard}</span></span>))}. Другу так і пишуть, а в офіційному листі заміни їх.</p>
  );
}
