import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { addDiagnostic, blankState, externalEvidence, externalReducer, externalView, startExternal, toExternalMission, videoClock, ExternalMissionError,
  type ExternalMission, type ExternalSourceItem } from "../src/index.ts";

const root = new URL("../../../", import.meta.url);
const items = (p: string) => JSON.parse(readFileSync(new URL(p, root), "utf8")).items as ExternalSourceItem[];
const oph = items("sources/audio/oph-adult-spoken-finnish-2026-10.json");
const verified = items("sources/learning/a2-b1-verified-source-missions-2026-10.json");
const dialogues = items("sources/audio/authentic-dialogues-2026-10.json");
const all = [...oph, ...verified, ...dialogues].map(toExternalMission);

describe("missions with an external source (CURATED-09): link only, own words first, teacher answers only after", () => {
  it("external mission: all 27 saved missions load; audio and video are listening, slides, PDFs and written dialogues are reading; every link is a reviewed learning host", () => {
    expect(all).toHaveLength(27);
    expect(all.every(m => m !== null)).toBe(true);
    const ms = all as ExternalMission[];
    expect(ms.filter(m => m.skill === "reading").map(m => m.id)).toEqual([...verified.slice(2), ...dialogues.filter(d => /written/.test(d.material_kind))].map(d => d.id));
    expect(ms.every(m => /^https:\/\/(www\.oph\.fi|www\.kielibuusti\.fi|aoe\.fi)\//.test(m.firstUrl))).toBe(true);
    expect(toExternalMission({ ...oph[0]!, is_official_yki: true })).toBeNull();
    expect(toExternalMission({ ...oph[0]!, audio_index_url: "https://soundcloud.com/x" })).toBeNull();      // not a reviewed learning host
    expect(toExternalMission({ ...dialogues[0]!, mission: { ...dialogues[0]!.mission, reflection_uk: "" } })).toBeNull();
  });

  it("external mission: every mission names its situation in Ukrainian, without a skill word the app already shows", () => {
    for (const m of all as ExternalMission[]) {
      expect(m.title_uk, m.id).toBeTruthy();
      expect(m.title_uk!, m.id).not.toMatch(/^(Слухання|Аудіювання|Читання|Говоріння|Письмо)\b/u);
      expect(m.title_uk!, m.id).not.toMatch(/[äöÄÖ]/);                                            // a Ukrainian name, not a Finnish phrase
    }
    expect((all as ExternalMission[]).find(m => m.id === "oph-everyday-course-booking")!.title_uk).toBe("запис на курс");
  });
  it("external mission: where the publisher's teacher page shows the answers, only the audio index is linked before the own answer; the teacher page appears after it", () => {
    const m = toExternalMission(oph[0]!)!;
    expect(m.firstUrl).toBe(oph[0]!.audio_index_url);
    expect(m.afterUrl).toBe(oph[0]!.source_page);
    let s = startExternal(m);
    let v = externalView(s, m);
    expect(v.firstUrl).toBe(m.firstUrl);
    expect(v.afterUrl).toBeNull();
    expect(v.reflection_uk).toBeNull();
    expect(() => externalReducer(s, m, { type: "ANSWER", text: " " })).toThrow(ExternalMissionError);
    s = externalReducer(s, m, { type: "ANSWER", text: "Asiakas haluaa ilmoittautua kurssille." });
    v = externalView(s, m);
    expect(v.reflection_uk).toBe(m.reflection_uk);
    expect(v.afterUrl).toBe(m.afterUrl);
    s = externalReducer(s, m, { type: "CONTINUE" });
    v = externalView(s, m);
    expect(v.transfer_fi).toBe(m.transfer_fi);
    expect(v.firstUrl).toBeNull();                                         // the new situation has no source
    expect(v.prompt_fi).toBeNull();
    s = externalReducer(s, m, { type: "SUBMIT_TRANSFER", text: "Hei, lomake ei toimi." });
    expect(externalView(s, m).later_fi).toBe(m.later_fi);
    const verifiedMission = toExternalMission(verified[0]!)!;
    expect(verifiedMission.afterUrl).toBeNull();                           // no teacher answer page to hold back
  });

  it("external mission: a task that asks the learner to write is writing, not the source's skill — label and ungraded evidence alike", () => {
    const ms = all as ExternalMission[];
    const writing = ms.filter(m => m.responseSkill === "writing").map(m => m.id);
    expect(writing).toEqual(["oph-messages-write-contact", "vierko2-interaction-fix", "vierko2-write-email", "health-need-verbs", "health-transitivity",
      "civic-service-question", "civic-consumer-return"]);
    for (const m of ms) {
      const asksToWrite = /^(?:[^.]*\.\s*)?Kirjoita\b/.test(m.prompt_fi);                     // the first or second sentence says «Kirjoita…»
      const aboutTheSource = /^Kuuntele\b/.test(m.prompt_fi);
      if (asksToWrite && !aboutTheSource) expect(m.responseSkill, m.id).toBe("writing");
      if (m.responseSkill !== "writing") expect(m.responseSkill, m.id).toBe(m.skill);
    }
    const email = ms.find(m => m.id === "oph-messages-write-contact")!;
    expect(email.skill).toBe("listening");                                                        // the source stays a recording
    let s = startExternal(email);
    s = externalReducer(s, email, { type: "ANSWER", text: "Hei, laskussani on virhe." });
    s = externalReducer(s, email, { type: "CONTINUE" });
    s = externalReducer(s, email, { type: "SUBMIT_TRANSFER", text: "Voisitteko toistaa?" });
    expect(externalEvidence(s, email).map(e => [e.skill, e.status])).toEqual([["writing", "ungraded"], ["speaking", "ungraded"]]);
  });

  it("external mission: nothing is scored; a track that was not found ends the mission with nothing saved", () => {
    const m = toExternalMission(dialogues[0]!)!;
    let s = startExternal(m);
    s = externalReducer(s, m, { type: "ANSWER", text: "Bussi on myöhässä." });
    s = externalReducer(s, m, { type: "CONTINUE" });
    s = externalReducer(s, m, { type: "SUBMIT_TRANSFER", text: "Anteeksi, kelpaako tämä lippu?" });
    const ev = externalEvidence(s, m);
    expect(ev.map(e => [e.skill, e.status])).toEqual([["listening", "ungraded"], ["speaking", "ungraded"]]);
    let state = blankState();
    for (const e of ev) state = addDiagnostic(state, e);
    expect(state.diagnostics.every(d => d.status === "ungraded")).toBe(true);
    const lost = externalReducer(startExternal(m), m, { type: "NOT_FOUND" });
    expect(lost.phase).toBe("not_found");
    expect(() => externalEvidence(lost, m)).toThrow(/Not finished/);
  });
});

describe("video missions (sources/youtube/youtube-video-missions-2026-12.json): a YouTube watch page as the source, link only", () => {
  const videos = items("sources/youtube/youtube-video-missions-2026-12.json");
  const ms = videos.map(toExternalMission);
  it("video mission: all 109 load as listening missions on www.youtube.com — a video, own answer first, a new situation, a later recall the app can date", () => {
    expect(ms).toHaveLength(109);
    expect(ms.every(m => m !== null)).toBe(true);
    for (const m of ms as ExternalMission[]) {
      expect(m.skill, m.id).toBe("listening");
      expect(m.video, m.id).toBe(true);
      expect(m.firstUrl, m.id).toMatch(m.segment && m.segment.start > 0 ? /^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}&t=\d+s$/ : /^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/);
      expect(m.firstHost).toBe("www.youtube.com");
      expect(m.afterUrl, m.id).toBeNull();
      expect([1, 3, 7], m.id).toContain(m.laterDays);
    }
    expect((all as ExternalMission[]).every(m => !m.video)).toBe(true);                 // publisher recordings stay «запис»
  });
  it("video mission (chapters and time codes): a long video names one part by its catalog time; the link opens at that part; a wrong time refuses the mission", () => {
    const withPart = (ms as ExternalMission[]).filter(m => m.segment);
    expect(withPart.length).toBe(12);
    const y = (ms as ExternalMission[]).find(m => m.id === "ytm-yhteisollisyys")!;
    expect(y.segment).toEqual({ start: 452, end: 600, label_fi: "Maaseutu ja Helsinki" });
    expect(y.firstUrl).toBe("https://www.youtube.com/watch?v=dKVH9RdVWe4&t=452s");
    expect(y.prompt_fi).toContain("«Maaseutu ja Helsinki»");
    const u = (ms as ExternalMission[]).find(m => m.id === "ytm-ensimmainen-paiva-yliopistossa")!;
    expect(u.segment?.start).toBe(0);
    expect(u.firstUrl).toMatch(/watch\?v=[A-Za-z0-9_-]{11}$/);                                  // a part from 0:00 needs no «t»
    const v = videos.find(x => x.id === "ytm-yhteisollisyys")!;
    for (const bad of [{ start_seconds: -1, end_seconds: 600, label_fi: "X" }, { start_seconds: 1.5, end_seconds: 600, label_fi: "X" },
      { start_seconds: 452, end_seconds: 455, label_fi: "X" }, { start_seconds: 452, end_seconds: 600, label_fi: " " },
      { start_seconds: "452", end_seconds: 600, label_fi: "X" }, { start_seconds: 452, end_seconds: 99999999, label_fi: "X" }])
      expect(toExternalMission({ ...v, segment: bad }), JSON.stringify(bad)).toBeNull();
    expect(toExternalMission({ ...v, segment: { start_seconds: 452, end_seconds: null, label_fi: "X" } })?.segment?.end).toBeNull();
    expect(toExternalMission({ ...oph[0]!, segment: { start_seconds: 10, end_seconds: 60, label_fi: "X" } })).toBeNull();   // only a video has a timeline
    expect([videoClock(0), videoClock(212), videoClock(466), videoClock(3725)]).toEqual(["0:00", "3:32", "7:46", "1:02:05"]);
  });
  it("video mission: only a plain watch page of a learning video is linked — no other YouTube address, no official YKI, no teacher-page trick", () => {
    const v = videos[0]!;
    expect(toExternalMission({ ...v, source_page: "https://www.youtube.com/watch?v=WKFxiNRFOrg&list=PL1" })).toBeNull();
    expect(toExternalMission({ ...v, source_page: "https://youtu.be/WKFxiNRFOrg" })).toBeNull();
    expect(toExternalMission({ ...v, source_page: "https://www.youtube.com/embed/WKFxiNRFOrg" })).toBeNull();
    expect(toExternalMission({ ...v, is_official_yki: true })).toBeNull();
    expect(toExternalMission({ ...v, first_attempt_url_policy: "audio_index_only_hide_teacher_answer_page_until_attempt", audio_index_url: v.source_page })).toBeNull();
    expect(toExternalMission({ ...oph[0]!, audio_index_url: "https://www.youtube.com/watch?v=WKFxiNRFOrg" })).toBeNull();   // a publisher mission stays on its host list
  });
  it("video mission: the first answer is about what was heard; reflection only after it; the new situation has no video; both texts ungraded", () => {
    const m = ms[0]!;
    let s = startExternal(m);
    expect(externalView(s, m).reflection_uk).toBeNull();
    s = externalReducer(s, m, { type: "ANSWER", text: "Videossa puhutaan vuokrasta ja sähköstä." });
    expect(externalView(s, m).reflection_uk).toBe(m.reflection_uk);
    s = externalReducer(s, m, { type: "CONTINUE" });
    expect(externalView(s, m).firstUrl).toBeNull();
    s = externalReducer(s, m, { type: "SUBMIT_TRANSFER", text: "Vuokran lisäksi maksat sähköstä ja vedestä." });
    expect(externalEvidence(s, m).map(e => [e.skill, e.status])).toEqual([["listening", "ungraded"], ["speaking", "ungraded"]]);
    expect(externalEvidence(s, m)[0]!.response).toContain("www.youtube.com");
  });
});
