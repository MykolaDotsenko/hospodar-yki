/** The Ukrainian explanation of each kind of place «Розбір тексту» can find. */
import { CHECK_RULES, validateTextCheckNote, type CheckRule, type TextCheckNote } from "@hospodar/domain";
import data from "../../../../learning/exercises/b1/high-yield/text-check-notes-v1.json";
import classes from "../../../../knowledge/dictionaries/fi/sources-v1.json";
import { knownUnits } from "./release.ts";

const notes = (data as unknown as { items: TextCheckNote[] }).items;
if (!notes.every(validateTextCheckNote)) throw new Error("text-check-notes-v1.json has an invalid card");
knownUnits(...notes);
const byRule = new Map(notes.map(n => [n.rule, n]));
for (const r of CHECK_RULES) if (!byRule.has(r)) throw new Error(`text-check-notes-v1.json has no card for «${r}»`);
export const noteFor = (rule: CheckRule): TextCheckNote => byRule.get(rule)!;
/** Where the word lists come from (their licences ask for it to be said). */
export const CHECK_SOURCES_UK = `Розбір працює на цьому пристрої й нічого не надсилає. У текстах, яких його правила не бачили, він знаходив приблизно дві помилки з п'яти, тож місця без позначок теж варто перечитати. Зрідка він позначає й те, що виправляти не треба. Списки слів: ${classes.sources.map(s => `${s.title} — ${s.author}, ${s.license}`).join("; ")}.`;
