import { Fragment, type RefObject } from "react";
import { longParts, type LongText, type LongTrap } from "@hospodar/domain";
import type { useWordGlosses } from "./WordGlosses.tsx";

/** What a wrong option does with the text, and what to do about it next time. */
export const TRAP: Record<LongTrap, { name: string; advice: string }> = {
  word: { name: "знайоме слово, але інший зміст", advice: "Те саме слово у відповіді й у тексті ще нічого не доводить. Прочитай ціле речення, у якому воно стоїть." },
  opposite: { name: "у тексті сказано навпаки", advice: "Стеж за словами, які змінюють хід думки: ei, vaan, mutta, vaikka, kuitenkin, vasta." },
  part: { name: "це правда, але не відповідь на питання", advice: "Перечитай питання: про кого воно, про який день, про головне чи про подробицю?" },
  outside: { name: "у тексті цього немає", advice: "До кожної відповіді знайди речення в тексті. Немає речення — немає відповіді, навіть якщо вона схожа на правду." },
};

/** The text laid out as its genre is: headings, lists, a table, the header lines of an e-mail, a journalist's questions. */
export function LongTextView({ text, marks, glosses, titleRef, id = "long-text-title", numbered }: {
  text: Pick<LongText, "title_fi" | "from_fi" | "blocks">; titleRef?: RefObject<HTMLHeadingElement | null>; /** The heading's id: another one for a second text on the page. */ id?: string;
  /** Every paragraph carries its number (a task speaks of paragraphs by it). */ numbered?: boolean;
  /** Question numbers by the line that decides them (review only). */ marks?: ReadonlyMap<number, number[]>;
  /** Marks explained words of a printed run that starts at this place (review only). */ glosses?: ReturnType<typeof useWordGlosses>;
}) {
  const run = (s: string, start: number) => glosses ? glosses.withGlosses(s, start) : s;
  const cue = (unit: number | null) => { const n = unit === null ? undefined : marks?.get(unit); return n ? <span className="cue-label" lang="uk"> ← питання {n.join(", ")}</span> : null; };
  const line = (l: { text: string; start: number; unit: number | null }) => marks?.has(l.unit ?? -1)
    ? <mark className="learning-cue evidence-span">{run(l.text, l.start)}{cue(l.unit)}</mark> : run(l.text, l.start);
  return (
    <article className="long-text" lang="fi" aria-labelledby={id}>
      <h2 id={id} ref={titleRef} tabIndex={-1}>{text.title_fi}</h2>
      <p className="long-text-from">{text.from_fi}</p>
      {longParts(text).map((p, i) => {
        if (p.kind === "heading") return <h3 key={i}>{run(p.lines[0]!.text, p.lines[0]!.start)}</h3>;
        if (p.kind === "question") return <p key={i} className="long-text-asked">{run(p.lines[0]!.text, p.lines[0]!.start)}</p>;
        if (p.kind === "list") return <ul key={i}>{p.lines.map(l => <li key={l.start}>{line(l)}</li>)}</ul>;
        if (p.kind === "meta") return <dl key={i}>{p.lines.map(l => <div key={l.start}><dt>{l.cells![0]!.text}</dt><dd>{l.cells![1]!.text}</dd></div>)}</dl>;
        if (p.kind === "table") return (
          <table key={i}>
            <thead><tr>{p.lines[0]!.cells!.map(c => <th key={c.start} scope="col">{c.text}</th>)}</tr></thead>
            <tbody>{p.lines.slice(1).map(l => <tr key={l.start}>{l.cells!.map((c, n) => {
              const inner = marks?.has(l.unit ?? -1) ? <mark className="learning-cue evidence-span">{run(c.text, c.start)}{n === l.cells!.length - 1 && cue(l.unit)}</mark> : run(c.text, c.start);
              return n === 0 ? <th key={c.start} scope="row">{inner}</th> : <td key={c.start}>{inner}</td>; })}</tr>)}</tbody>
          </table>);
        return <p key={i}>{numbered && <span className="para-n" data-para={i + 1}>{i + 1}</span>}{p.lines.map((l, n) => <Fragment key={l.start}>{n > 0 && " "}{line(l)}</Fragment>)}</p>;
      })}
    </article>
  );
}
