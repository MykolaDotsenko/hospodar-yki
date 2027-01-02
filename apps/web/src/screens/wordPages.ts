/** Pages of «Мій словник» that other screens open: the words of this day (screens/DailyWords.tsx). */
export const TODAY_PAGE = "today", TODAY_LEARN = "today:learn", TODAY_NEW = "today:new";
/** «Чи тримається основа»: a page of «Цілі речення» (screens/SentencesScreen.tsx). */
export const BASE_PAGE = "base";
/** The crossword of the learner's own words, and the field that shows how long a break each word stands. */
export const OWN_CROSSWORD = "crossword:own", FIELD_PAGE = "field";
/** Words by stage and type (screens/WordTypes.tsx) and the drill of their forms. */
export const TYPES_PAGE = "types", FORMS_PAGE = "forms";
/** «Знайти слово»: any form of a word, its dictionary form and endings (screens/WordLookScreen.tsx). */
export const LOOK_PAGE = "look";
export const stagePage = (stage: string, type?: string) => [TYPES_PAGE, stage, type].filter(Boolean).join(":");
