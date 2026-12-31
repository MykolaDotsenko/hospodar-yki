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
export const CHECK_SOURCES_UK = `Розбір працює на цьому пристрої й нічого не надсилає. Місця з поясненням знаходять правила. Місця зі списку «${noteFor("usual-form").title_uk}» підказує невелика модель: вона знає, яка форма слова зазвичай стоїть у схожих реченнях. У перевірочних текстах, яких програма раніше не бачила, правила знаходили 56 зі 100 помилок, а разом із підказками — 70. Тож місця без позначок теж варто перечитати. Інколи програма позначає й те, що виправляти не треба. Списки слів і речення, з яких це зібрано: ${classes.sources.map(s => `${s.title} — ${s.author}, ${s.license}`).join("; ")}.`;
