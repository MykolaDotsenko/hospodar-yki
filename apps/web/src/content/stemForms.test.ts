import { describe, expect, it } from "vitest";
import { blankState, type LearnerState } from "@hospodar/domain";
import { discoveryParts } from "../screens/DiscoveryScreen.tsx";
import { courseUnits } from "./course.ts";
import { exercises } from "./cloze.ts";
import { formChecksDue, formView } from "./formChecks.ts";
import { showsDraft } from "./release.ts";
import { familyStems, governmentAll, governmentSets, objectAll, objectSets, placeAll, placeSets, STEM_GROUPS, stemAll, stemSets, TAG_STEMS, wordSets } from "./stemForms.ts";

const card = (due: string, reviews = 1) => ({ stage: 1, due, reviews, failures: 0, lastCorrect: true, lastReviewed: null }) as unknown as LearnerState["cards"][string];

describe("«Основа слова»: the bank as learners meet it (finnish-morph-contrast, R03 M02/M05/M06)", () => {
  it("every set reaches learners proofread, in exactly one group of the list, and every set of one type stands in the course", () => {
    expect(stemSets.length).toBe(stemAll.length);
    for (const s of stemSets) {
      expect(showsDraft(s.id), s.id).toBe(false);
      expect(STEM_GROUPS.filter(g => g.of(s)), s.id).toHaveLength(1);
      expect(formView(s.id)).toBe("meaning");
    }
    const used = new Set(courseUnits.flatMap(u => u.steps.flatMap(s => s.tasks.map(t => t.id))));
    for (const s of stemSets.filter(s => !s.mixed)) expect(used.has(s.id), s.id).toBe(true);
  });
  it("the title names words of the type and never shows the change: no arrow before the learner's own answer or before the check", () => {
    for (const s of stemAll) {
      expect(s.title_uk, s.id).not.toMatch(/→/);
      const shown = discoveryParts(s.title_uk).filter(p => p.fi).flatMap(p => p.text.split(/[\s,]+/));
      for (const w of [...s.words, ...s.delayed_check.words]) expect(shown, `${s.id} ${w.answer_fi}`).not.toContain(w.answer_fi);
    }
  });
  it("neither the examples nor the rule give away a form the learner still has to build", () => {
    for (const s of stemAll) {
      const said = [...s.examples.map(e => `${e.text_fi} ${e.form_fi}`), s.rule_uk, s.focus_uk].join(" ").toLocaleLowerCase("fi-FI").split(/[^\p{L}]+/u);
      for (const w of [...s.words, ...s.delayed_check.words]) for (const key of [w.answer_fi, ...w.accepted_alternatives_fi]) expect(said, `${s.id}: ${key}`).not.toContain(key.toLocaleLowerCase("fi-FI"));
    }
  });
  it("the rule does not decide a word before the learner does: it names none of the words still to come, except a type word of the title", () => {
    for (const s of stemAll) {
      const rule = s.rule_uk.toLocaleLowerCase("fi-FI").split(/[^\p{L}]+/u), title = s.title_uk.toLocaleLowerCase("fi-FI");
      for (const w of [...s.words, ...s.delayed_check.words]) if (!title.includes(w.lemma_fi.toLocaleLowerCase("fi-FI"))) expect(rule, `${s.id}: ${w.lemma_fi}`).not.toContain(w.lemma_fi.toLocaleLowerCase("fi-FI"));
    }
  });
  it("a week after the first run the check is on the common list of form checks (Home, «План заняття», the course)", () => {
    const state = { ...blankState(), cards: { "st-vesi": card("2026-12-20"), "st-ovi": card("2026-12-28"), "st-katu": card("2026-12-01", 2) } };
    expect(formChecksDue(state, "2026-12-23").map(f => [f.id, f.view])).toEqual([["st-vesi", "meaning"]]);
  });
  it("«Майстерня» offers the set behind the form missed most often, and nothing for a mistake that is not about the stem (M3-02)", () => {
    const tags = new Set(exercises.map(e => e.grammar_tag));
    for (const [tag, ids] of Object.entries(TAG_STEMS)) { expect(tags.has(tag), tag).toBe(true); for (const id of ids) expect(wordSets.some(s => s.id === id), id).toBe(true); }
    const none = blankState(), today = "2026-12-23";
    expect(familyStems({ wrongByTag: { negation: 3, verb_type_4: 1, kpt: 2 } }, none, today)).toMatchObject({ set: { id: "st-lukea" }, due: false });
    expect(familyStems({ wrongByTag: { kpt: 2 } }, { cards: { "st-lukea": card("2026-12-30"), "st-kauppa": card("2026-12-23") } }, today)).toMatchObject({ set: { id: "st-kauppa" }, due: true });
    expect(familyStems({ wrongByTag: { negation: 2, conditional: 1 } }, none, today)).toBeNull();
    expect(familyStems({ wrongByTag: { verb_type_4: 2 } }, { cards: { "st-tavata": card("2026-12-30") } }, today)).toBeNull();
    // a case a verb asks for: its own sets, never one about the stem
    expect(familyStems({ wrongByTag: { rektio_partitiivi: 2 } }, { cards: { "rk-pitaa": card("2026-12-30") } }, today)).toMatchObject({ set: { id: "rk-auttaa" }, due: false });
    // …and the form of the object: understood by meaning, so again its own sets
    expect(familyStems({ wrongByTag: { object: 2, plural: 1 } }, none, today)).toMatchObject({ set: { id: "ob-kesken" }, due: false });
    // …and the form of a place: the direction and the type of place, never the stem
    expect(familyStems({ wrongByTag: { illatiivi: 2, elatiivi: 1 } }, none, today)).toMatchObject({ set: { id: "pa-unohtaa" }, due: false });
    for (const [tag, ids] of Object.entries(TAG_STEMS)) for (const id of ids) expect(id.slice(0, 3), `${tag} ${id}`).toBe(tag.startsWith("rektio_") ? "rk-" : tag === "object" ? "ob-" : /tiivi$|siivi$/.test(tag) && tag !== "genetiivi" ? "pa-" : "st-");
  });
});

describe("«Дієслово вирішує відмінок»: the bank as learners meet it (chunk-learning, contrast-uk-fi, M3-06)", () => {
  it("every set reaches learners proofread, has its seven-day check on the common list, and every set of one topic stands in the course", () => {
    expect(governmentSets.length).toBe(governmentAll.length);
    const used = new Set(courseUnits.flatMap(u => u.steps.flatMap(s => s.tasks.map(t => t.id))));
    for (const s of governmentSets) {
      expect(showsDraft(s.id), s.id).toBe(false);
      expect(formView(s.id)).toBe("meaning");
      if (!s.mixed) expect(used.has(s.id), s.id).toBe(true);
    }
    expect(formChecksDue({ ...blankState(), cards: { "rk-auttaa": card("2026-12-20") } }, "2026-12-23").map(f => f.id)).toEqual(["rk-auttaa"]);
  });
  it("the title never answers its own verbs: no form of the second verb, no question standing for one verb only", () => {
    for (const s of governmentAll) {
      expect(s.title_uk, s.id).not.toMatch(/→|tehdä|tekem/);
      const asked = new Set([...s.words, ...s.examples].map(w => w.governs_fi)), inTitle = s.title_uk.match(/[a-zåäö]+\?/giu) ?? [];
      for (const q of inTitle) expect(asked.has(q), `${s.id} ${q}`).toBe(true);                  // a question of the title is really open in the set
      expect(inTitle.length === 0 || inTitle.length === 2, s.id).toBe(true);                       // two to choose from, or none
    }
  });
  it("what is said about a verb is a rule of written Finnish: a colloquial form is called spoken, never wrong (M3-06)", () => {
    const text = governmentAll.map(s => [s.rule_uk, ...[...s.words, ...s.delayed_check.words].map(w => w.why_uk)].join(" ")).join(" ");
    expect(text).toMatch(/pystyn tehdä/);
    expect(text).not.toMatch(/неправильн|помилк|не можна/i);
  });
});

describe("«Весь предмет чи частина»: the bank as learners meet it (explicit-context-grammar, contrast-uk-fi, M3-05)", () => {
  it("every set reaches learners proofread, has its seven-day check on the common list, and every set of one kind stands in the course", () => {
    expect(objectSets.length).toBe(objectAll.length);
    const used = new Set(courseUnits.flatMap(u => u.steps.flatMap(s => s.tasks.map(t => t.id))));
    for (const s of objectSets) {
      expect(showsDraft(s.id), s.id).toBe(false);
      expect(formView(s.id)).toBe("meaning");
      if (!s.mixed) expect(used.has(s.id), s.id).toBe(true);
    }
    expect(formChecksDue({ ...blankState(), cards: { "ob-kielto": card("2026-12-20") } }, "2026-12-23").map(f => f.id)).toEqual(["ob-kielto"]);
  });
});

describe("«Де, звідки, куди»: the bank as learners meet it (contrast-uk-fi, explicit-context-grammar, IV2-04)", () => {
  it("every set reaches learners proofread, has its seven-day check on the common list, and every set of one kind stands in the course", () => {
    expect(placeSets.length).toBe(placeAll.length);
    const used = new Set(courseUnits.flatMap(u => u.steps.flatMap(s => s.tasks.map(t => t.id))));
    for (const s of placeSets) {
      expect(showsDraft(s.id), s.id).toBe(false);
      expect(formView(s.id)).toBe("meaning");
      if (!s.mixed) expect(used.has(s.id), s.id).toBe(true);
    }
    expect(formChecksDue({ ...blankState(), cards: { "pa-turku": card("2026-12-20") } }, "2026-12-23").map(f => f.id)).toEqual(["pa-turku"]);
  });
  it("«Майстерня» offers the place set behind each of the six place cases, and one that really asks that case", () => {
    const rel = { inessiivi: ["in", "inner"], elatiivi: ["from", "inner"], illatiivi: ["into", "inner"], adessiivi: ["in", "outer"], ablatiivi: ["from", "outer"], allatiivi: ["into", "outer"] };
    for (const [tag, [relation, series]] of Object.entries(rel)) for (const id of TAG_STEMS[tag]!)
      expect(wordSets.find(s => s.id === id)!.words.some(w => w.relation === relation && w.series === series), `${tag} ${id}`).toBe(true);
  });
});
