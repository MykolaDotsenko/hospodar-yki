import type { ReactNode } from "react";
import type { Credit } from "../content/media.ts";
import { UkWithFi } from "./UkWithFi.tsx";

/** A licence as a learner reads it: the project's own material and an author's public-domain release in words. */
export const licenceUk = (l: string) => /^project_original$/i.test(l) ? "власний матеріал проєкту" : /^pd-self$/i.test(l) ? "суспільне надбання" : l;

/** Author · licence (linked) · source, beside every licensed photo, recording or illustration. */
export function CreditLine({ c }: { c: Credit }): ReactNode {
  const licence = licenceUk(c.licence);
  return (
    <p className="credit">
      <UkWithFi text={c.credit} /> · {c.licenceUrl ? <a href={c.licenceUrl} target="_blank" rel="noopener noreferrer">{licence}</a> : licence}
      {c.source && <> · <a href={c.source} target="_blank" rel="noopener noreferrer">джерело</a></>}
    </p>
  );
}
