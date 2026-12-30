/** R12, MVP: the first page may promise only what the app holds. Numbers, the task shown, the recording and the links are compared with the real content. */
import { describe, expect, it } from "vitest";
import { INTERVAL_DAYS } from "@hospodar/domain";
import { checkFinnish, FinnishLexicon } from "@hospodar/domain/finnish";
import clinic from "../../../../learning/exercises/b1/high-yield/writing-repair-clinic.json";
import lessons from "../../../../learning/exercises/a1/audio-visual/lessons.json";
import realFinnish from "../../../../learning/exercises/b1/mixed/real-finnish-v1.json";
import snapshot from "../../../../research/benchmark/r12-competitor-evidence-snapshot-2026-10.json";
import { ABOUT, ALTERNATIVES, ALTERNATIVES_CHECKED, HEARD, SHOWN } from "./aboutFacts.ts";
import { courseUnits } from "./course.ts";
import { lexicon } from "./lexicon.ts";
import { talkLessons } from "./listening.ts";
import { openRecordings, photoOf } from "./media.ts";
// @ts-expect-error vitest runs in Node; the browser tsconfig deliberately has no Node types
import { readdirSync, readFileSync } from "node:fs";

const ROOT = new URL("../../../../", import.meta.url);
const at = (f: string): string => readFileSync(new URL(f, ROOT), "utf8");
const page = at("apps/web/src/screens/AboutScreen.tsx") + at("apps/web/src/ui/Showreel.tsx") + at("apps/web/src/content/aboutFacts.ts");

describe("the first page says only what can be checked (R12, MVP)", () => {
  it("every number is a floor of the real content; each of the ten full sets has exactly the tasks named", () => {
    expect(lexicon.length).toBeGreaterThanOrEqual(ABOUT.words);
    expect(talkLessons.length).toBeGreaterThanOrEqual(ABOUT.talks);
    expect(courseUnits).toHaveLength(ABOUT.courseUnits);
    const dir = "learning/exercises/b1/exam-patterns/full-sets/", files = (readdirSync(new URL(dir, ROOT)) as string[]).filter(f => /^set-\d\d\.json$/.test(f));
    expect(files).toHaveLength(ABOUT.fullSets);
    for (const f of files) {
      const s = JSON.parse(at(dir + f)) as Record<"reading" | "listening" | "writing" | "speaking", { questions?: unknown[] }[]>;
      const asked = (l: { questions?: unknown[] }[]) => l.reduce((n, x) => n + x.questions!.length, 0);
      expect([asked(s.reading), asked(s.listening), s.writing.length, s.speaking.length], f)
        .toEqual([ABOUT.readingQuestions, ABOUT.listeningQuestions, ABOUT.writingTasks, ABOUT.speakingTasks]);
    }
  });
  it("the presentation shows a real writing task, and the app's own check finds exactly the mistake shown", () => {
    const task = clinic.items.find(x => x.id === SHOWN.id)! as unknown as Record<string, string>;
    expect(SHOWN.prompt.join(" ")).toBe(task["prompt_fi"]);
    expect(SHOWN.draft).toBe(task["first_draft_fi"]);
    expect(task["transfer_fi"]!.startsWith(SHOWN.again.slice(0, -1))).toBe(true);
    expect([...SHOWN.days]).toEqual([...INTERVAL_DAYS]);
    expect(photoOf(SHOWN.photo)).not.toBeNull();
    const found = checkFinnish(SHOWN.draft, new FinnishLexicon({ ...JSON.parse(at("knowledge/dictionaries/fi/word-classes-v1.json")), words: JSON.parse(at("knowledge/dictionaries/fi/inflection-types-v1.json")).words })).filter(f => f.sure);
    expect(found.map(f => f.fragment)).toContain(SHOWN.fragment);
    expect(SHOWN.draft).toContain(SHOWN.wrong);
  });
  it("the recording is spoken by people, its text is the publisher's, and it is a teaching dialogue, never an exam task", () => {
    expect(openRecordings.some(r => r.id === HEARD.recording)).toBe(true);
    const lesson = lessons.items.find(l => l.audio_id === HEARD.recording)!;
    expect(HEARD.lines.map(l => l.fi)).toEqual(lesson.model_after_attempt_fi);
    expect(page).not.toMatch(/full\d\d-|ex\d-[rlws]-/);
  });
  it("other products are named with links from the dated snapshot, seven of the eight reviewed (the need Yle YKItreenit meets has its own section here); no «best», no promise of a result, no official tie", () => {
    const sources = JSON.stringify(snapshot), links = ALTERNATIVES.flatMap(a => a.links);
    expect(links.filter(l => !sources.includes(l.href)).map(l => l.name)).toEqual([]);
    expect(snapshot.products.filter(p => p.id !== "hospodar-yki")).toHaveLength(8);
    expect(links).toHaveLength(7);
    // the row about Yle went because this app has nine themes of real texts and recordings, ten questions each: the reason must stay true
    expect(links.some(l => /yle/i.test(l.name))).toBe(false);
    expect(realFinnish.themes).toHaveLength(9);
    for (const t of realFinnish.themes) expect((t.pieces as { questions: unknown[] }[]).flatMap(p => p.questions), t.id).toHaveLength(10);
    expect(page).toContain("жодного з восьми переглянутих продуктів");
    expect(ALTERNATIVES_CHECKED).toBe(snapshot.evidenceAsOf.split("-").reverse().join("."));
    const said = page.replace(/\/\*[\s\S]*?\*\//g, "").replace("тому «найкращим» ми себе не називаємо", "");
    expect(said).not.toMatch(/найкращ|найефективн|№\s?1|кращий за|гаранту|доведено|швидше за|безкоштовний застосунок/i);
    expect(said).toMatch(/Користь для учнів ще не вимірювали/);
    expect(said).toMatch(/це незалежний проєкт/);
  });
});
