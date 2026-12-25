import { useState } from "react";
import { localDate, reminderCalendar, REMINDER_FIRST, REMINDER_LAST, WEEKDAYS, type ReminderProblem, type Weekday } from "@hospodar/domain";
import { dateUk } from "../ui/formatUk.ts";

const DAY_UK: Record<Weekday, string> = { MO: "понеділок", TU: "вівторок", WE: "середа", TH: "четвер", FR: "п'ятниця", SA: "субота", SU: "неділя" };
const PROBLEM_UK: Record<ReminderProblem, string> = {
  NO_DAYS: "Познач хоча б один день.", BAD_TIME: "Обери час.", NIGHT: "Обери час від 7:00 до 21:00.",
  NOTHING_LEFT: "До іспиту таких днів уже не лишилося.",
};
const MINUTES = [10, 20, 30] as const;

/**
 * LE-12: reminders for those who ask, through the learner's own calendar. The app sends no notification, asks for no
 * permission and remembers nothing: a file with the chosen days and time is made here, on the device, and that is all.
 */
export function ReminderBox({ exam }: { exam?: string | null | undefined }) {
  const [days, setDays] = useState<Weekday[]>([]), [time, setTime] = useState("18:00"), [minutes, setMinutes] = useState<number>(20);
  const [said, setSaid] = useState<{ text: string; error: boolean } | null>(null);
  function make() {
    const now = new Date(), clock = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const r = reminderCalendar({ days, time, minutes }, { today: localDate(now), clock, now, exam: exam ?? null, url: new URL("./", document.baseURI).href });
    if (!r.ok) { setSaid({ text: PROBLEM_UK[r.reason], error: true }); return; }
    const url = URL.createObjectURL(new Blob([r.ics], { type: "text/calendar;charset=utf-8" })), a = document.createElement("a");
    a.href = url; a.download = "finska-nahaduvannia.ics";
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setSaid({ text: `Файл готовий: відкрий його й додай подію у свій календар. Перше нагадування — ${dateUk(r.first)}, останнє — не пізніше ${dateUk(r.until)}.`, error: false });
  }
  return (
    <details className="study-plan" data-testid="reminders">
      <summary>Нагадування у своєму календарі (за бажанням)</summary>
      <p className="muted">Застосунок сам не нагадує й не надсилає сповіщень. Тут можна зробити файл для календаря: нагадуватиме він, у вибрані дні й час{exam ? ", до дня перед іспитом" : ", вісім тижнів"}. Щоб нагадування зникли, видали подію з календаря.</p>
      <fieldset className="choices-set reminder-days">
        <legend>У які дні?</legend>
        {WEEKDAYS.map(d => (
          <label key={d} className="radio"><input type="checkbox" checked={days.includes(d)} onChange={e => { setSaid(null); setDays(WEEKDAYS.filter(x => x === d ? e.target.checked : days.includes(x))); }} />{" "}<span>{DAY_UK[d]}</span></label>
        ))}
      </fieldset>
      <label className="field" htmlFor="reminder-time">О котрій?</label>
      <input id="reminder-time" className="plan-notes" type="time" min={REMINDER_FIRST} max={REMINDER_LAST} value={time} onChange={e => { setSaid(null); setTime(e.target.value); }} />
      <fieldset className="choices-set">
        <legend>Скільки хвилин?</legend>
        {MINUTES.map(m => (
          <label key={m} className="radio"><input type="radio" name="reminder-minutes" checked={minutes === m} onChange={() => { setSaid(null); setMinutes(m); }} /> {m} хв</label>
        ))}
      </fieldset>
      {said && <p className={said.error ? "feedback error" : "feedback"} role={said.error ? "alert" : "status"}>{said.text}</p>}
      <div className="actions"><button type="button" className="btn secondary" onClick={make}>Зробити файл для календаря</button></div>
    </details>
  );
}
