/**
 * The app speaks to «ти» without knowing the learner's gender, so a past-tense verb is written as «обрав(ла)»: the reader
 * swaps the ending. That only works when the feminine is the masculine stem + «ла». Where the stem changes — «вийшов» →
 * «вийшла», «зберіг» → «зберегла», «знайшов» → «знайшла», «міг» → «могла» — the bracket yields a non-word, so such
 * sentences are phrased without a gendered verb instead. Scans every learner-facing source and content file.
 */
import { describe, expect, it } from "vitest";
// @ts-expect-error vitest runs in Node; the browser tsconfig deliberately has no Node types
import { readdirSync, readFileSync, statSync } from "node:fs";

const ROOT = new URL("../../../", import.meta.url);
const STEM_CHANGE = /[а-яіїєґ']*(?:йшов|ішов|зберіг|міг|ніс|віз|ріс|пік|біг|ліг|сів|втік)\(-?ла\)/gi;
const HYPHENATED = /[а-яіїєґ']+\(-(?:ла|а)\)/gi;
/** A bracket glued to a word that is not one of the three plain appends: «(ла)» on a verb, «(а)» on an adjective, «(ка)» on a noun. */
const OTHER_SWAP = /[а-яіїєґ'’]+\((?!(?:ла|а|ка)\))-?[а-яіїєґ]{1,6}\)/gi;

function files(dir: string, ext: RegExp): string[] {
  return (readdirSync(new URL(dir, ROOT)) as string[]).flatMap(name => {
    const rel = `${dir}${name}`;
    if (name === "node_modules" || name === "dist") return [];
    if (statSync(new URL(rel, ROOT)).isDirectory()) return files(`${rel}/`, ext);
    return ext.test(name) && !/\.test\.tsx?$/.test(name) ? [rel] : [];
  });
}

function scanned(): string[] {
  const all = [...files("apps/web/src/", /\.tsx?$/), ...files("packages/domain/src/", /\.ts$/), ...files("learning/", /\.json$/)];
  expect(all.length).toBeGreaterThan(100);
  return all;
}

describe("gendered past tense in Ukrainian copy", () => {
  it("no «(ла)» bracket on a verb whose feminine changes the stem («вийшов(ла)», «зберіг(ла)», «знайшов(ла)»)", () => {
    const found = scanned().flatMap(f => [...readFileSync(new URL(f, ROOT), "utf8").matchAll(STEM_CHANGE)].map(m => `${f}: ${m[0]}`));
    expect(found).toEqual([]);
  });

  it("one bracket form everywhere: «обрав(ла)», never «обрав(-ла)» or «обрав(-а)»", () => {
    // Two spellings of the same swap on one screen read as two different rules; the app's 70-odd uses are «(ла)».
    const found = scanned().flatMap(f => [...readFileSync(new URL(f, ROOT), "utf8").matchAll(HYPHENATED)].map(m => `${f}: ${m[0]}`));
    expect(found).toEqual([]);
  });

  it("one name for the exam practice (EXAM-PILLAR-01): the door, its button, the sets and the results say «симуляція», never «репетиція» or «пробний іспит»", () => {
    const said = [...files("apps/web/src/", /\.tsx?$/), ...files("packages/domain/src/", /\.ts$/), "learning/plans/yki-parts-v1.json", "learning/exercises/b1/exam-patterns/practice-forms-v2.json", "learning/exercises/b1/exam-patterns/mini-rehearsals-v1.json"];
    const bad = said.flatMap(rel => ((readFileSync(new URL(rel, ROOT), "utf8") as string).match(/[^\n]{0,40}(?:репетиц|пробн[а-яіїє]+ іспит)[^\n]{0,20}/gi) ?? []).map(m => `${rel}: ${m}`));
    expect(bad).toEqual([]);
  });

  it("a bracket only appends an ending («(ла)», «(а)», «(ка)»); «повернувся(лася)», «певен(на)», «він(вона)», «заплановане(-их)» are reworded", () => {
    // The reader builds the other form by adding the bracket to the word; anything else makes a non-word («повернувсялася»).
    // A count is written with countUk («3 заплановані завдання»), a gendered phrase without the gendered word («Ти знову тут»).
    const found = scanned().flatMap(f => [...readFileSync(new URL(f, ROOT), "utf8").matchAll(OTHER_SWAP)].map(m => `${f}: ${m[0]}`));
    expect(found).toEqual([]);
  });
});
