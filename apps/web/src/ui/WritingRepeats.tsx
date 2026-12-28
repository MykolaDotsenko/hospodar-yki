import { localDate, workshopStatus, type LearnerState } from "@hospodar/domain";
import { FAMILIES, workshopItems } from "../content/workshop.ts";
import { RepeatRows, useOwnRepeats } from "./OwnRepeats.tsx";

/** «Що повторюється у твоїх текстах» on the writing page of «Підготовка до YKI»: what the workshop shows, where the exam texts are practised. */
export function WritingRepeats({ state, open }: { state: LearnerState; open: (taskId: string) => void }) {
  const found = useOwnRepeats(state);
  if (!found) return <p role="status">Перечитую твої тексти…</p>;
  if (found.rows.length === 0) return <p>В останніх текстах, написаних без зразка ({found.of}), програма не побачила помилок, які повторюються.</p>;
  return (<>
    <p>Останніх текстів, написаних без зразка: {found.of}. Ці місця програма знайшла щонайменше у двох із них. Перевіряй їх у кожному новому тексті.</p>
    <RepeatRows rows={found.rows} statuses={workshopStatus(state, FAMILIES, workshopItems, localDate())} open={open} />
  </>);
}
