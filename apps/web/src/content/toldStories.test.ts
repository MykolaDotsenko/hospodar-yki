import { describe, expect, it } from "vitest";
import { advanceTold, blankState, checkTense, completeTold, createTold, PAST_TENSES, plusLocalDays, sentenceOf, storySentences, TENSE_OF_SENSE, tenseKey, tenseSlip, type ToldEvent, type ToldSet } from "@hospodar/domain";
import { courseTask, courseUnits } from "./course.ts";
import { examBank, examBlueprints } from "./exam.ts";
import { places } from "./places.ts";
import { showsDraft } from "./release.ts";
import { storyAudio, toldAll, toldNext, toldSets, TOLD_FRAMES } from "./toldStories.ts";

const gaps = (s: ToldSet) => [...s.tenses, ...s.delayed_check.tenses];
const run = (s: ToldSet) => ([{ type: "ORDER", order: [0, 1, 2, 3, 4] }, { type: "CONTINUE" }, { type: "TENSES", answers: s.tenses.map(tenseKey) }, { type: "CONTINUE" }, { type: "PLAN", plan: [] },
  { type: "TELL", answer: "Kerran kadotin avaimet." }, { type: "SKIP_AGAIN" }] as ToldEvent[]).reduce((x, e) => advanceTold(x, s, e), createTold(s, "discover"));

describe("«Розкажи, як було» in the app (yki-constructive-alignment, task-repetition-transfer)", () => {
  it("one proofread set for each life theme; no story, no topic and no sentence of an exam form", () => {
    expect(toldSets.length).toBe(toldAll.length);
    expect(toldSets.map(s => s.place).sort()).toEqual(places.map(p => p.id).sort());
    const exam = JSON.stringify([examBlueprints, examBank]), topics = toldSets.flatMap(s => [s.own_fi, s.delayed_check.own_fi]);
    for (const s of toldSets) {
      expect(showsDraft(s.id), s.id).toBe(false);
      expect(exam, s.id).not.toContain(s.story.text_fi);
    }
    expect(new Set(topics).size).toBe(topics.length);
    // The four topics the rehearsals ask to tell about stay unseen here.
    for (const t of topics) {
      expect(exam, t).not.toContain(t);
      expect(t).not.toMatch(/päivästä luonnossa|retkestä|ensimmäisestä vuodesta|joka on auttanut sinua|matkasta, joka ei mennyt|tärkeästä ihmisestä/i);
    }
  });

  it("a story takes about half a minute, and the words that tell of each event can be heard again on their own", () => {
    for (const { story } of toldSets) {
      const { src, seconds, sentences } = storyAudio(story);
      expect(src, story.id).toBeTruthy();
      expect(seconds, story.id).toBeGreaterThan(25);
      expect(seconds, story.id).toBeLessThan(60);
      expect(sentences.length, story.id).toBe(storySentences(story).length);
      for (const e of story.events) {
        const [from, to] = sentences[sentenceOf(story, e.evidence_fi)]!;
        expect(from >= 0 && to > from && to <= seconds + 0.1, `${story.id}: ${e.fi}`).toBe(true);
      }
    }
  });

  it("explicit-context-grammar: the Ukrainian line and the sentence say the meaning and never the form; the same verb takes another tense where the meaning is another", () => {
    const verbs = new Map<string, Set<string>>();
    for (const s of toldSets) for (const g of gaps(s)) {
      const page = `${g.context_uk} ${g.before_fi} ${g.after_fi}`.toLowerCase();
      for (const t of PAST_TENSES) expect(page, `${g.id}: ${g.forms_fi[t]}`).not.toContain(g.forms_fi[t].toLowerCase());
      expect(g.context_uk, g.id).not.toMatch(/imperfekti|perfekti|pluskvamperfekti|[a-zäö]{3}/i);
      expect(g.why_uk, g.id).toContain(tenseKey(g).split(" ")[0]!);
      expect(checkTense(g, tenseKey(g)), g.id).toBe(true);
      for (const t of PAST_TENSES) if (t !== TENSE_OF_SENSE[g.sense]) expect(tenseSlip(g, g.forms_fi[t]), g.id).toBe(t);
      verbs.set(g.verb_fi, (verbs.get(g.verb_fi) ?? new Set()).add(TENSE_OF_SENSE[g.sense]));
    }
    expect([...verbs.values()].filter(t => t.size > 1).length).toBeGreaterThanOrEqual(6);
    // The three tenses are shown side by side on a verb no sentence asks for.
    expect(verbs.has("syödä")).toBe(false);
  });

  it("pre-task-planning, task-repetition-transfer: the second telling has another listener or another order, and the ready phrases cover before, then, meanwhile and the end", () => {
    for (const s of toldSets) expect(s.again_uk, s.id).toMatch(/подрузі|знайомому|керівникові|працівникові|дитині|медсестрі|з кінця/);
    const frames = TOLD_FRAMES.map(f => f.fi).join(" ");
    for (const word of ["Sitä ennen", "Sillä välin", "Lopulta", "olin"]) expect(frames).toContain(word);
  });

  it("beside the dialogues stands one story: a check due today first, else the next new one, else nothing; the B1 units of the course hold one each", () => {
    const day = new Date("2026-12-07T09:00:00");
    let state = blankState();
    expect(toldNext(state, "2026-12-07")).toEqual({ set: toldSets[0], due: false });
    state = completeTold(state, run(toldSets[0]!), toldSets[0]!, day);
    expect(toldNext(state, "2026-12-08")).toEqual({ set: toldSets[1], due: false });
    expect(toldNext(state, plusLocalDays(day, 7))).toEqual({ set: toldSets[0], due: true });
    for (const s of toldSets.slice(1)) state = completeTold(state, run(s), s, day);
    expect(toldNext(state, "2026-12-08")).toBeNull();
    for (const s of toldSets) {
      const unit = courseUnits.find(u => u.steps.some(st => st.kind === "speaking" && st.tasks.some(t => t.id === s.id)));
      expect([unit?.place, unit?.stage, courseTask(s.id).view], s.id).toEqual([s.place, "b1", "told"]);
    }
  });

  it("in its place of «Моє господарство» a story stands under speaking and is never a step of the big task", () => {
    for (const s of toldSets) {
      const p = places.find(x => x.id === s.place)!, q = p.quests.find(x => x.itemId === s.id);
      expect([q?.view, q?.part], s.id).toEqual(["told", "speaking"]);
      expect(JSON.stringify(p.scenario ?? null), s.id).not.toContain(`"${s.id}"`);
    }
  });
});
