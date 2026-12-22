/**
 * UIO-06 semantic visual: the Finnish location cases as one picture of a place, shown on request after the first
 * attempt (UIO-04), with an equivalent static table.
 *
 *   inner series (a house)     in it (missä? -ssa)   out of it (mistä? -sta)   into it (mihin? -Vn)
 *   outer series (a platform)  on it (missä? -lla)   off it   (mistä? -lta)    onto it (mihin? -lle)
 *
 * Only for a task whose grammar tag is a location case AND whose editor wrote a spatial meaning
 * (`semantic_relation_uk`): an elative of a topic, an adessive of means ("bussilla") or an allative of a person
 * ("lääkärille") is not a place, and a picture of a house or a platform would teach the wrong meaning. The Finnish form
 * shown is the task's own key (review status as the task's); the question words and endings are grammar metadata,
 * not new answer keys. Which series a place name takes is often lexical (asemalla but kaupassa): the scheme says so
 * and never derives a form.
 */
export type LocationRelation = "in" | "from" | "into";
export type InnerLocation = LocationRelation;
export type LocationSeries = "inner" | "outer";

export interface LocationCase {
  id: LocationRelation; series: LocationSeries;
  tag: "inessiivi" | "elatiivi" | "illatiivi" | "adessiivi" | "ablatiivi" | "allatiivi";
  question_fi: string; question_uk: string; endings_fi: string; picture_uk: string;
}
export type InnerLocationCase = LocationCase;

export const INNER_LOCATION_CASES: readonly LocationCase[] = Object.freeze([
  { id: "in", series: "inner", tag: "inessiivi", question_fi: "missä?", question_uk: "де? — усередині", endings_fi: "-ssa / -ssä",
    picture_uk: "Позначка всередині будинку: хтось або щось перебуває в місці." },
  { id: "from", series: "inner", tag: "elatiivi", question_fi: "mistä?", question_uk: "звідки? — зсередини назовні", endings_fi: "-sta / -stä",
    picture_uk: "Стрілка виходить із будинку: рух із місця." },
  { id: "into", series: "inner", tag: "illatiivi", question_fi: "mihin?", question_uk: "куди? — ззовні всередину", endings_fi: "-Vn / -hVn / -seen",
    picture_uk: "Стрілка входить у будинок: рух у місце." },
]);

export const OUTER_LOCATION_CASES: readonly LocationCase[] = Object.freeze([
  { id: "in", series: "outer", tag: "adessiivi", question_fi: "missä?", question_uk: "де? — на поверхні, на відкритому місці", endings_fi: "-lla / -llä",
    picture_uk: "Позначка на майданчику: хтось або щось перебуває на поверхні чи на відкритому місці." },
  { id: "from", series: "outer", tag: "ablatiivi", question_fi: "mistä?", question_uk: "звідки? — з поверхні, з відкритого місця", endings_fi: "-lta / -ltä",
    picture_uk: "Стрілка веде з майданчика: рух із поверхні чи з відкритого місця." },
  { id: "into", series: "outer", tag: "allatiivi", question_fi: "mihin?", question_uk: "куди? — на поверхню, на відкрите місце", endings_fi: "-lle",
    picture_uk: "Стрілка веде на майданчик: рух на поверхню чи на відкрите місце." },
]);

export const LOCATION_SERIES: readonly { id: LocationSeries; title_uk: string; cases: readonly LocationCase[] }[] = Object.freeze([
  { id: "inner", title_uk: "Усередині чогось", cases: INNER_LOCATION_CASES },
  { id: "outer", title_uk: "На поверхні, на відкритому місці", cases: OUTER_LOCATION_CASES },
]);
/** The cases of one series, in the order in – from – into. */
export const locationCasesOf = (series: LocationSeries): readonly LocationCase[] => series === "inner" ? INNER_LOCATION_CASES : OUTER_LOCATION_CASES;

export interface LocationScheme { series: LocationSeries; current: LocationRelation; form_fi: string }

export function locationSchemeFor(task: { grammar_tag?: string | null; semantic_relation_uk?: string | null; answer_fi: string }): LocationScheme | null {
  const c = [...INNER_LOCATION_CASES, ...OUTER_LOCATION_CASES].find(x => x.tag === task.grammar_tag);
  if (!c || !task.semantic_relation_uk?.trim() || !task.answer_fi.trim()) return null;
  return { series: c.series, current: c.id, form_fi: task.answer_fi.trim() };
}
