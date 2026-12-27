import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CUE_SECONDS, NAME_SECONDS, opensPage, PAGE_SECONDS, speakingSeconds, TALK_READ_SECONDS, TASK_READ_SECONDS, PRACTICE_TASK_WINDOWS, PRACTICE_TEST_SEEN_ON, RUN_LEAST_WORDS, RUN_MINUTES, RUN_ORDER, answerSeconds, backFrom, buildFormItems, examInstructions, hearingParts, hearingSeconds, hearingStepAt, hearingSteps, inRunOrder, listeningMinutes, listeningSeconds, pageAt, partStarted, resolveExamRules, runChoices, runPages, simulationChoices, speakingWindows, validPracticeChoices,
  type ExamBank, type ExamForm, type ExamItem, type ExamSkill } from "../src/index.ts";

const read = (f: string) => JSON.parse(readFileSync(new URL(`../../../learning/exercises/b1/exam-patterns/${f}`, import.meta.url), "utf8"));
const forms = (read("exam-sets-v1.json").blueprints as ExamForm[]).filter(f => f.id.startsWith("yki-full-"));
const sets = forms.map((f, i) => buildFormItems(f, read(`full-sets/set-${String(i + 1).padStart(2, "0")}.json`) as ExamBank));
const run = inRunOrder(sets[0]!), rules = resolveExamRules(null, runChoices({ reading: 60, writing: 60, listening: 45 }));
const seen = JSON.parse(readFileSync(new URL("../../../research/yki/oph-practice-test-observation-2026-12-25.json", import.meta.url), "utf8"));

describe("a run like the test day (EXAM-PILLAR-01/04, YKI-FID-02)", () => {
  it("exam run: reading and writing first, then the two parts of the language studio; no task is lost, and a text or a recording stands on one page with all its questions", () => {
    expect(sets).toHaveLength(10);
    for (const items of sets) {
      const ordered = inRunOrder(items), pages = runPages(ordered);
      expect([...new Set(ordered.map(i => i.skill))]).toEqual([...RUN_ORDER]);
      expect(ordered.map(i => i.id).sort()).toEqual(items.map(i => i.id).sort());
      expect(pages.flatMap(p => p.items)).toEqual(ordered);
      for (const k of RUN_ORDER) {
        const own = pages.filter(p => p.skill === k);
        expect(own.map(p => [p.n, p.of])).toEqual(own.map((_, i) => [i + 1, own.length]));
        if (k !== "speaking") expect(new Set(own.map(p => p.sourceId)).size).toBe(own.length);
      }
      expect(RUN_ORDER.map(k => pages.filter(p => p.skill === k).length)).toEqual([8, 3, 8, 19]);
    }
    const pages = runPages(run);
    expect(pageAt(pages, 0)).toBe(pages[0]);
    expect(pageAt(pages, pages[1]!.first + 1)).toBe(pages[1]);
    expect(pageAt(pages, run.length - 1)).toBe(pages.at(-1));
  });

  it("exam run: one press starts a recording that is heard whole and then in parts, each part followed by ten seconds per choice and twenty per written answer; a recording that cannot be cut honestly is heard twice whole; a hearing once begun is not given again", () => {
    const q = (id: string, kind: ExamItem["kind"], prompt = "Mihin aikaan kokous alkaa?") => ({ id, kind, prompt, options: kind === "choice" ? ["Kello yksi", "Kello kaksi", "Kello kolme"] : undefined });
    const script = ["Hei, täällä Anna.", "Kokous alkaa kello kaksi.", "Se pidetään toisessa kerroksessa.", "Ota mukaan kannettava.", "Kahvia saa aulasta.", "Nähdään huomenna."].map((text, i) => ({ start: i * 10, text }));
    const five = [q("a", "choice"), q("b", "boolean"), q("c", "choice"), q("d", "text"), q("e", "choice")];
    const parts = hearingParts([{ id: "a", evidence: "kello kaksi" }, { id: "b", evidence: "toisessa kerroksessa" }, { id: "c", evidence: "kannettava" }, { id: "d", evidence: "aulasta" }, { id: "e", evidence: "huomenna" }], script)!;
    expect(parts.map(p => p.items)).toEqual([["a"], ["b", "c"], ["d", "e"]]);                        // no part asks more than two things
    expect(parts.map(p => [p.from, p.to])).toEqual([[0, 20], [20, 40], [40, null]]);                 // the cuts fall where a new sentence begins; nothing is left out
    const steps = hearingSteps(five, parts);
    expect(steps.map(s => s.kind).join(" ")).toBe("read play read play answer read play answer read play answer");
    expect(steps.filter(s => s.kind === "play").map(s => [s.hearing, s.part ?? 0])).toEqual([[1, 0], [2, 1], [2, 2], [2, 3]]);
    expect(steps.filter(s => s.kind === "answer").map(s => s.seconds)).toEqual([10, 20, 30]);        // as printed beside the parts of the official practice test
    expect(answerSeconds(five)).toBe(60);
    const saying = (all: typeof steps) => all.reduce((n, s) => n + s.cue!.length * CUE_SECONDS, 0);
    expect(hearingSeconds(steps, 60) - saying(steps) - steps.filter(s => s.kind !== "play").reduce((n, s) => n + s.seconds!, 0)).toBe(120);   // the whole recording, then its parts: twice in all
    // The voice says each step before it begins, one question or several in the right number.
    expect(steps.map(s => s.cue!.join("+"))).toEqual(["whole-then-parts+read-many", "listen", "in-parts+part-1+read-one", "listen", "answer-one", "part-2+read-many", "listen", "answer-many", "part-3+read-many", "listen", "answer-many"]);
    expect(hearingSteps(five.slice(0, 1), null).map(s => s.cue!.join("+"))).toEqual(["twice-whole+read-one", "listen", "again", "listen", "answer-one"]);
    // No honest cut: evidence missing, said in two sentences, questions out of the recording's order, or one sentence for all.
    expect(hearingParts([{ id: "a", evidence: "kello kaksi" }, { id: "b", evidence: null }], script)).toBeNull();
    expect(hearingParts([{ id: "a", evidence: "a" }, { id: "b", evidence: "huomenna" }], script)).toBeNull();
    expect(hearingParts([{ id: "a", evidence: "huomenna" }, { id: "b", evidence: "kello kaksi" }], script)).toBeNull();
    expect(hearingParts([{ id: "a", evidence: "Kokous" }, { id: "b", evidence: "kello kaksi" }], script)).toBeNull();
    const whole = hearingSteps(five, null);
    expect(whole.map(s => s.kind).join(" ")).toBe("read play read play answer");
    expect(whole.at(-1)!.seconds).toBe(60);
    for (const all of [steps, whole]) {
      expect(all[0]!.seconds).toBeGreaterThanOrEqual(15); expect(all[0]!.seconds).toBeLessThanOrEqual(90);
      expect(hearingStepAt(all, 0)).toBe(0);                                                         // not started: it waits for the learner's press
      expect(all[hearingStepAt(all, 1) - 1]).toMatchObject({ kind: "play", hearing: 1 });            // the first hearing is used
      expect(hearingStepAt(all, 2)).toBe(all.length);                                                // both are used: nothing sounds again
    }
    const listening = run.filter(i => i.skill === "listening");
    expect(listeningSeconds(listening, () => 100) - listeningSeconds(listening, () => null)).toBe(8 * 2 * 100);   // every recording twice
  });

  it("exam run: the times and the rules named as the practice test's are the ones written down from it — an hour to read, 45 minutes to listen, an hour to write, 40, 40 and 70 words, two minutes and two for an opinion; the rest stays our own", () => {
    const stated = seen.stated_about_the_real_test, shown = seen.seen_in_the_practice_test;
    expect(seen.observed_on).toBe(PRACTICE_TEST_SEEN_ON);
    expect(seen.is_human_walkthrough).toBe(false);                                          // an automated pass, never passed off as a person's walkthrough
    expect([RUN_MINUTES.reading, RUN_MINUTES.listening, RUN_MINUTES.writing]).toEqual([stated.reading_minutes, stated.listening_minutes, stated.writing_minutes]);
    expect(Object.values(RUN_LEAST_WORDS)).toEqual(shown.writing.minimum_words);
    expect([shown.listening.plays, shown.listening.pause, shown.listening.seek, shown.listening.candidate_presses_play]).toEqual([1, true, false, true]);
    expect([PRACTICE_TASK_WINDOWS.narrative, PRACTICE_TASK_WINDOWS.opinion]).toEqual([{ prepSeconds: 60, responseSeconds: 90 }, { prepSeconds: 120, responseSeconds: 120 }]);
    const mine = Object.fromEntries(rules.rules.map(r => [r.parameter, r]));
    for (const id of ["timing.reading_minutes", "timing.listening_minutes", "timing.writing_minutes", "listening.plays_allowed", "listening.pause_seek", "writing.counter", "writing.spellcheck", "navigation.back_allowed", "speaking.rerecord_allowed"])
      expect([id, mine[id]!.status, mine[id]!.seen]).toEqual([id, "practice", PRACTICE_TEST_SEEN_ON]);
    for (const id of ["structure.subtest_order", "navigation.section_lock", "timing.on_expiry", "instructions.language"]) expect([id, mine[id]!.seen]).toEqual([id, undefined]);   // not shown by a practice test: ours
    expect(rules.seen).toBe(rules.rules.filter(r => r.seen).length);
    const middle = resolveExamRules(null, runChoices({ reading: 30, writing: 30, listening: 20 }));
    expect(middle.rules.filter(r => r.parameter.startsWith("timing.") && r.seen)).toEqual([]);       // shorter times are our own and are not named as anyone else's
    expect(resolveExamRules(null, simulationChoices(null)).seen).toBe(0);                            // the short format is not a run like the test day
    // The clock of the listening part: 45 minutes where everything fits with room to spare, else the shortest time that leaves a quarter more.
    expect([listeningMinutes(1800, true), listeningMinutes(2600, true), listeningMinutes(700, false), listeningMinutes(100, false)]).toEqual([45, 55, 15, 10]);
  });

  it("exam run: its rules are practice rules — a recording twice, stopped but never wound back, a way back in every part but speaking — and the older ready format stays as it was", () => {
    expect(validPracticeChoices(runChoices({ reading: 60, writing: 60, listening: 45 }))).toBe(true);
    expect(validPracticeChoices({ ...runChoices({}), likeExam: "yes" })).toBe(false);
    expect(rules).toMatchObject({ likeExam: true, playsAllowed: 2, sectionLock: true, counter: "words", spellcheck: false, partMinutes: { reading: 60, writing: 60, listening: 45 } });
    expect(RUN_ORDER.map(k => backFrom(rules, k))).toEqual([true, true, true, false]);
    expect(rules.rules.every(r => r.status === "practice")).toBe(true);                              // nothing here is shown as confirmed for 2027
    expect(rules.verified).toBe(0);
    const old = resolveExamRules(null, simulationChoices({ reading: 30 }));
    expect([old.likeExam, backFrom(old, "listening"), old.counter]).toEqual([false, true, "none"]);
    expect(partStarted({ partClock: {} } as never, "reading")).toBe(false);
  });

  it("exam run: the Finnish instructions say how it runs — start each part and each recording yourself, a recording only once, answers in speaking end at the time — and never promise what is not there", () => {
    const make = (...skills: ExamSkill[]) => examInstructions({ items: skills.length ? run.filter(i => skills.includes(i.skill)) : run, rules, minutes: 0, windows: speakingWindows(null) });
    const text = (i: ReturnType<typeof make>) => [...i.general, ...i.parts.flatMap(p => p.lines)].map(l => l.fi).join(" ");
    expect(make().parts.map(p => p.skill)).toEqual([...RUN_ORDER]);
    expect(make().parts.map(p => p.minutes)).toEqual([60, 60, 45, null]);
    for (const part of ["Aloitat jokaisen osan itse.", "Käynnistä jokainen äänite itse. Äänitteen voi käynnistää vain kerran.", "Kuulet äänitteen kaksi kertaa: ensin kokonaan ja sitten useimmiten osissa.", "Voit pysäyttää äänitteen, mutta et voi kelata sitä.",
      "Nauhoitus alkaa merkkiäänestä ja päättyy itsestään", "Vastausta ei voi nauhoittaa uudelleen.", "Tekstin kaikki kysymykset ovat samalla sivulla.", "Kun kirjoitat, näet, montako sanaa tekstissä on.", "montako sanaa tekstissä pitää vähintään olla",
      "Tekstin ymmärtämisessä, kirjoittamisessa ja puheen ymmärtämisessä aika alkaa, kun aloitat osan.", "Puhumisen osa etenee itsestään, mutta sivua vaihdat itse. Siirry seuraavalle sivulle, kun kuulet kaksi merkkiääntä.", "Aika kuluu, vaikka et vaihtaisi sivua.", "Ennen valmisteluaikaa saat hetken aikaa lukea tehtävän.", "Puhumisessa et voi palata edelliseen tehtävään. Muissa osissa voit palata saman osan edellisille sivuille."]) expect(text(make())).toContain(part);
    for (const items of [make(), make("listening"), make("speaking"), make("reading"), make("writing", "speaking"), make("reading", "listening")]) {
      expect(text(items)).not.toMatch(/Äänite alkaa itsestään|Kokeessa ei ole aikarajaa|sivu vaihtuu/);
      for (const l of [...items.general, ...items.parts.flatMap(p => p.lines)]) { expect(l.fi).toMatch(/^[^\u0400-\u04FF]+[.]$/); expect(l.uk).toMatch(/^[\u0400-\u04FF].*[.]$/); }
    }
    expect(text(make("speaking"))).toContain("Et voi palata edellisiin tehtäviin.");
    expect(text(make("speaking"))).not.toMatch(/Käynnistä|aika alkaa, kun aloitat osan/i);
    expect(text(make("reading"))).toContain("Voit palata osan edellisille sivuille");
    expect(text(make("listening"))).toContain("Voit palata osan edellisille sivuille");
    expect(text(make("reading", "listening"))).toContain("Jokaisen osan aika alkaa, kun aloitat osan.");
    expect(text(make("writing", "speaking"))).toContain("Kirjoittamisessa aika alkaa, kun aloitat osan.");
    expect(text(make("listening"))).not.toMatch(/merkkiää|vaihdat itse/);
  });

  it("exam run: in speaking a page is a task — a whole conversation or all situations stand on one — and its length counts the time to read, the signal for the page and what the voice says", () => {
    const sound = (seconds: number) => ({ path: "x.ogg", seconds, text_fi: "Hei." }) as never;
    const t = (id: string, sourceId: string, taskKind: string, more: object = {}) => ({ id, sourceId, skill: "speaking", kind: "text", prompt: "Puhu.", taskKind, ...more }) as unknown as ExamItem;
    const own = [t("n", "n", "narrative"), t("a1", "a", "dialogue", { line: sound(4), answerSeconds: 10 }), t("a2", "a", "dialogue", { line: sound(6) }), t("s1", "s", "situations", { said: sound(8) }), t("s2", "s", "situations", { said: sound(8) }), t("o", "o", "opinion")];
    expect(own.map(i => opensPage(own, i))).toEqual([true, true, false, true, false, true]);
    const page = CUE_SECONDS + PAGE_SECONDS, name = CUE_SECONDS + NAME_SECONDS;
    // two names, a page for each of the four tasks and one for the last name; then what each task takes with its sentences
    const said = [4, 3, 0, 4, 3, 4].reduce((n, x) => n + x * CUE_SECONDS, 0);
    expect(speakingSeconds(own)).toBe(2 * name + 5 * page + said + (20 + 60 + 90) + (40 + 4 + 10) + (6 + 20) + 2 * (20 + 8 + 30) + (20 + 120 + 120));
    expect(speakingSeconds(run.filter(i => i.skill === "reading"))).toBe(0);
    // Shorter than the one recording of the practice test (28 min 51 s): that one also holds a minute for the settings, its rules and longer announcements.
    const theirs = seen.seen_in_the_practice_test.speaking.recording_seconds as number;
    for (const set of sets) { const minutes = speakingSeconds(set) / 60; expect(minutes).toBeGreaterThan(20); expect(minutes).toBeLessThan(22); expect(minutes * 60).toBeLessThan(theirs); }
    // The time to read, as measured in it: a task some twenty seconds, a conversation between its shorter and its longer pause.
    const look = seen.voice_in_the_practice_test.speaking.look_at_the_task_seconds as { narrative: number; opinion: number; conversations: number[] };
    for (const s of [look.narrative, look.opinion]) expect(Math.abs(s - TASK_READ_SECONDS)).toBeLessThanOrEqual(1);
    expect(TALK_READ_SECONDS).toBeGreaterThanOrEqual(Math.min(...look.conversations)); expect(TALK_READ_SECONDS).toBeLessThanOrEqual(Math.max(...look.conversations));
  });
});
