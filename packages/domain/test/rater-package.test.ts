import { describe, expect, it } from "vitest";
import { OPH_CRITERIA, RATER_LEVEL_CHOICES, raterPackage, raterPackageHtml, readRaterReview, type RaterItem } from "../src/index.ts";

const items: RaterItem[] = [
  { id: "r1", skill: "reading", prompt: "Lue teksti." },
  { id: "w1", skill: "writing", prompt: "Kirjoita viesti taloyhtiölle." },
  { id: "s1", skill: "speaking", prompt: "Soita ja siirrä aikaa." },
  { id: "s2", skill: "speaking", prompt: "Kerro mielipiteesi." },
];

describe("package for a human rater (TZ-EXAM-16, R04)", () => {
  it("rater package: writing and speaking only, with OPH criterion names and sources, empty level choices for the rater, no grade anywhere", () => {
    const p = raterPackage(items, { r1: "0", w1: " Hei! Ovi on rikki. ", s2: "" }, new Set(["s1"]), "Mini-rehearsal A", "2026-11-19");
    expect(p.productions.map(x => [x.id, x.skill, x.voiceRecorded])).toEqual([["w1", "writing", false], ["s1", "speaking", true]]);   // unanswered s2 left out, reading never
    expect(p.productions[0]!.response_fi).toBe("Hei! Ovi on rikki.");
    expect(p.criteria).toBe(OPH_CRITERIA);
    expect(OPH_CRITERIA.speaking.source).toMatch(/^https:\/\/www\.oph\.fi\/.*Puhumisen_arviointikriteerit\.pdf$/);
    expect(OPH_CRITERIA.writing.dimensions_fi).toContain("rakenteiden tarkkuus");
    expect(RATER_LEVEL_CHOICES).toEqual(["alle 3", "3", "4", "ei arvioitavissa"]);
    expect(JSON.stringify(p)).not.toMatch(/"(score|grade|level|points)"\s*:/);   // the app never fills a rating
    expect(() => raterPackage(items, { r1: "1" }, new Set(), "x", "2026-11-19")).toThrow("NOTHING_TO_RATE");
  });

  it("rater package HTML: self-contained, every learner text escaped, a recording only when it was added, the rating left empty", () => {
    const p = raterPackage(items, { w1: '<script>alert("x")</script> & kiitos' }, new Set(["s1"]), "A <b>", "2026-11-19");
    const html = raterPackageHtml(p);
    expect(html).not.toContain("<script>alert");
    expect(html).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; kiitos");
    expect(html).toContain("A &lt;b&gt;");
    expect(html).toContain("ei mukana tässä tiedostossa");
    expect(html.match(/name="level-1"/g)).toHaveLength(4);
    expect(html).not.toMatch(/<input[^>]*\schecked/);                                    // nothing is chosen beforehand
    expect(html).not.toContain("<script");                                                 // nothing of the learner's; the form's own script comes from the app
    expect(raterPackageHtml(p, {}, "run()").match(/<script>run\(\)<\/script>/g)).toHaveLength(1);
    expect(html).not.toMatch(/src=|@import|https:\/\/(?!www\.oph\.fi)|fetch\(|XMLHttpRequest/);   // nothing loads or goes anywhere
    const sounding = raterPackageHtml(p, { s1: "data:audio/webm;codecs=opus;base64,AAAA", w1: 'data:text/html,"><script>' });
    expect(sounding).toContain('<audio controls src="data:audio/webm;codecs=opus;base64,AAAA">');
    expect(sounding).not.toContain("data:text/html");
    expect(sounding).not.toContain("ei mukana tässä tiedostossa");
  });

  it("a turn of a conversation the learner only heard: the reviewer reads what the other person said, then the task", () => {
    const p = raterPackage([{ id: "t1", skill: "speaking", prompt: "Kysy hintaa.", line: { text_fi: "Mökki on vapaana. Mitä muuta haluatte tietää?" } } as RaterItem], {}, new Set(["t1"]), "Set", "2026-12-24");
    expect(p.productions[0]!.prompt_fi).toBe("Keskustelukumppani: ”Mökki on vapaana. Mitä muuta haluatte tietää?” Tehtävä: Kysy hintaa.");
  });

  it("the person's review is read back for the same attempt only; unknown answers and choices are dropped, never guessed", () => {
    const file = (over: object = {}) => JSON.stringify({ schema: "hospodar-rater-review-v1", session_id: "s-1", created: "2026-12-24", rater: " Maija\u202e ",
      items: [{ id: "w1", task: "partly", level: "3", good: "Selkeä pyyntö.", fix: "Päätteet: talossa." }, { id: "s1", task: "maybe", level: "C2", good: "", fix: "" }, { id: "zzz", level: "4" }, null], ...over });
    const r = readRaterReview(file(), "s-1", ["w1", "s1"]);
    expect(r).toEqual({ created: "2026-12-24", rater: "Maija", items: [{ id: "w1", task: "partly", level: "3", good: "Selkeä pyyntö.", fix: "Päätteet: talossa." }] });
    expect(() => readRaterReview(file(), "s-2", ["w1"])).toThrow("OTHER_ATTEMPT");
    expect(() => readRaterReview(file({ items: [{ id: "s1" }] }), "s-1", ["w1", "s1"])).toThrow("EMPTY_REVIEW");
    expect(() => readRaterReview(file({ schema: "x" }), "s-1", ["w1"])).toThrow("NOT_A_REVIEW");
    for (const bad of ["", "{", "null", "[]", "\"x\""]) expect(() => readRaterReview(bad, "s-1", ["w1"])).toThrow("NOT_A_REVIEW");
    expect(readRaterReview(file({ items: [{ id: "w1", fix: "x".repeat(9000) }] }), "s-1", ["w1"]).items[0]!.fix).toHaveLength(2000);
  });
});
