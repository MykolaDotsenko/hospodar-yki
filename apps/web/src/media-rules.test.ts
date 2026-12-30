/**
 * One set of media rules on every screen with audio or video (docs/29 stage 3; packages/domain/src/mediaRules.ts).
 * Static: every <audio>, <video> and <TaskAudio> in the source is registered here with its media context and the
 * E2E test (e2e/media-rules.spec.ts) that checks it rendered. A new media element fails this test until it is
 * registered and covered — so no screen can quietly bring back autoplay, a browser speed menu or an unrecorded aid.
 */
import { describe, expect, it } from "vitest";
import { MEDIA_CONTEXTS, type MediaContext } from "@hospodar/domain";
// @ts-expect-error vitest runs in Node; the browser tsconfig deliberately has no Node types
import { readdirSync, readFileSync, statSync } from "node:fs";

const SRC = new URL("./", import.meta.url);
const read = (f: string): string => readFileSync(new URL(f, SRC), "utf8");
function sources(dir = ""): string[] {
  return (readdirSync(new URL(dir || "./", SRC)) as string[]).flatMap(name => {
    const rel = `${dir}${name}`;
    if (statSync(new URL(rel, SRC)).isDirectory()) return name === "test" ? [] : sources(`${rel}/`);
    return /\.(tsx?|mjs|js)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [rel] : [];
  });
}
const files = sources();
/** Source without block comments and whole-line `//` comments (a comment that mentions <audio> is not a player). */
const code = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
/** Opening JSX/HTML tags, read up to the first `>` outside `{…}` (attributes may hold arrow functions). */
function tags(src: string, tag: string): string[] {
  const text = code(src), out: string[] = [];
  for (const m of text.matchAll(new RegExp(`<${tag}\\b`, "g"))) {
    let depth = 0, i = m.index! + m[0].length;
    for (; i < text.length; i++) {
      const ch = text[i];
      if (ch === "{") depth++;
      else if (ch === "}") depth--;
      else if (ch === ">" && depth === 0) break;
    }
    out.push(text.slice(m.index!, i + 1));
  }
  return out;
}

const E2E = "media rules ·";
/** Every raw media element in the app, with its context and why it is not the shared task player. */
const RAW: { file: string; tag: "audio" | "video"; context: MediaContext; e2e: string; why: string }[] = [
  { file: "ui/TaskAudio.tsx", tag: "audio", context: "learn-task", e2e: `${E2E} LEARN listening`, why: "the shared task player itself" },
  { file: "ui/TaskAudio.tsx", tag: "video", context: "learn-task", e2e: `${E2E} video lesson`, why: "the shared task player with a picture: a real speaker on video; its captions only as recorded help or after the answers" },
  { file: "screens/DictoglossRun.tsx", tag: "audio", context: "learn-task", e2e: `${E2E} dictogloss`, why: "no controls; one segment, started only by the learner's button, at most twice" },
  { file: "screens/MediaScreen.tsx", tag: "video", context: "library", e2e: `${E2E} media library`, why: "watching outside a task" },
  { file: "screens/MediaScreen.tsx", tag: "audio", context: "library", e2e: `${E2E} media library`, why: "listening outside a task" },
  { file: "ui/EchoPlayer.tsx", tag: "audio", context: "library", e2e: `${E2E} echo player`, why: "no controls; one phrase of a library recording, started only by the learner's button" },
  { file: "ui/VoiceButtons.tsx", tag: "audio", context: "learn-after", e2e: `${E2E} long and short sounds`, why: "no controls; a phrase or one word of it by each speaker, after the answer, started only by the learner's button" },
  { file: "ui/PassageButton.tsx", tag: "audio", context: "learn-task", e2e: `${E2E} short recordings`, why: "no controls; one sentence of a recording already answered once, at the usual speed, started only by the learner's button" },
  { file: "ui/ListenOnce.tsx", tag: "audio", context: "learn-task", e2e: `${E2E} listening twice`, why: "no player controls; one listening from beginning to end at the usual speed, started, paused and continued by the learner's button, or started by itself only in a run where the learner has just chosen the pace of the practice test (timed-training.spec.ts)" },
  { file: "screens/CallRun.tsx", tag: "audio", context: "learn-task", e2e: `${E2E} phone call`, why: "no controls; the partner of a phone call: one line after another at the usual speed, each after the learner's own «Готово» or at the end of the practice window the learner has chosen" },
  { file: "screens/CallRun.tsx", tag: "audio", context: "own-recording", e2e: "", why: "the own answers of a phone call, heard again once it is over, on request, only in the tab" },
  { file: "screens/DealTalk.tsx", tag: "audio", context: "learn-task", e2e: `${E2E} agreeing`, why: "no controls; the partner of a branching talk: one line at the usual speed, the next one only after the learner's own answer and decision" },
  { file: "screens/DealTalk.tsx", tag: "audio", context: "own-recording", e2e: "", why: "the own answers of a talk, heard again once it is over, on request, only in the tab" },
  { file: "screens/MatterRun.tsx", tag: "audio", context: "own-recording", e2e: "", why: "the own answer from the other side or the matter told from memory, heard before three questions about it, on request, only in the tab" },
  { file: "screens/TimedRun.tsx", tag: "audio", context: "own-recording", e2e: "", why: "the own spoken answers of a training with a clock, heard to look for each asked thing, on request, only in the tab" },
  { file: "screens/TaskSpeakRun.tsx", tag: "audio", context: "own-recording", e2e: "", why: "the own answer to a speaking task, heard to see whether everything asked for is in it, on request, only in the tab" },
  { file: "screens/TwoListenersRun.tsx", tag: "audio", context: "own-recording", e2e: "", why: "the own answers to two listeners, heard to see how each was spoken to and what each was told, on request, only in the tab" },
  { file: "ui/OwnTake.tsx", tag: "audio", context: "own-recording", e2e: "", why: "the learner's own take (an echo phrase, a spoken practice answer, a role-play), played back on request, only in the tab" },
  { file: "ui/OwnSpeechText.tsx", tag: "audio", context: "own-recording", e2e: "", why: "the own recording while its words are written down, whole only when its silences cannot be found, on request" },
  { file: "screens/ThreeTellings.tsx", tag: "audio", context: "own-recording", e2e: "", why: "a round just told, heard again with its long stops, on request, only in the tab" },
  { file: "screens/ThreeTellings.tsx", tag: "audio", context: "own-recording", e2e: "", why: "the rounds side by side at the end, on request, only in the tab" },
  { file: "screens/PracticeScreen.tsx", tag: "audio", context: "own-recording", e2e: "", why: "the own spoken practice answer again beside the model, on request, only in the tab" },
  { file: "screens/SeriesRun.tsx", tag: "audio", context: "own-recording", e2e: "", why: "the own answer to a situation, heard again when looking back, on request, only in the tab" },
  { file: "screens/DialogueScreen.tsx", tag: "audio", context: "own-recording", e2e: "", why: "the own role-play again beside «Ти сказав(ла)» when the condition changes, on request, only in the tab" },
  { file: "screens/SkillChecks.tsx", tag: "audio", context: "own-recording", e2e: "", why: "the own answer of a delayed speaking check again beside the task points, once saved, on request, only in the tab" },
  { file: "screens/DiagnosticScreen.tsx", tag: "audio", context: "own-recording", e2e: "", why: "the learner's own voice, played back on request" },
  { file: "screens/ExamVoice.tsx", tag: "audio", context: "own-recording", e2e: "", why: "the learner's own exam answer, played back on request" },
  { file: "screens/ExamTalk.tsx", tag: "audio", context: "own-recording", e2e: "", why: "the learner's own turns of a conversation, on request, when they were not kept" },
  { file: "screens/ExamScreen.tsx", tag: "audio", context: "own-recording", e2e: "", why: "the learner's own exam answer in the summary" },
];
/** Every task stimulus goes through <TaskAudio>, with these contexts. */
const TASK_PLAYERS: { file: string; contexts: MediaContext[]; e2e: string; count?: number }[] = [
  { file: "screens/ListeningScreen.tsx", contexts: ["learn-task", "learn-after"], e2e: `${E2E} LEARN listening` },
  { file: "screens/SkillChecks.tsx", contexts: ["learn-task"], e2e: `${E2E} delayed listening check` },
  // PER-01: the starting diagnostic's listening part; the same player, after the answers, plays it again beside the text
  { file: "screens/DiagnosticScreen.tsx", contexts: ["learn-task", "learn-after"], e2e: `${E2E} diagnostic listening` },
  // RANGE-01: the second step of «Звідки почати курс»: at the usual speed until its answers, then beside its text
  { file: "screens/StartCheckScreen.tsx", contexts: ["learn-task", "learn-after"], e2e: `${E2E} starting step by ear` },
  // DEC-09: a recording of «Перевірка прогресу»: at the usual speed until its answers, then beside its text
  { file: "screens/ProgressCheckScreen.tsx", contexts: ["learn-task", "learn-after"], e2e: `${E2E} progress check` },
  { file: "screens/PictureMissionScreen.tsx", contexts: ["learn-task", "learn-after"], e2e: `${E2E} voice mission` },
  // two exam players: the native one (unlimited plays, pause/seek allowed) and the counted one with no controls; after the
  // finish, a partner's line of a conversation again
  { file: "screens/ExamScreen.tsx", contexts: ["exam", "learn-after"], e2e: `${E2E} EXAM listening`, count: 3 },
  // the partner's line in a conversation of the simulation: no controls; it sounds once per turn, then the answer is recorded
  { file: "screens/ExamTalk.tsx", contexts: ["exam"], e2e: `${E2E} EXAM conversation`, count: 2 },
  // the listening part of a run like the test day: started by the learner, then every recording twice by itself, no controls
  { file: "screens/ExamRun.tsx", contexts: ["exam"], e2e: `${E2E} EXAM listening part` },
  // the review after a finished rehearsal: the recording once more, from the place of an answer on the learner's press
  { file: "screens/ExamReview.tsx", contexts: ["learn-after"], e2e: `${E2E} rehearsal review` },
  // the read-aloud recording of a library text: by ear before the text (outside the task — the answers are reading
  // evidence, so a slower speed is the learner's free choice) and beside the text after the keys
  { file: "screens/ReadingScreen.tsx", contexts: ["library", "learn-after"], e2e: `${E2E} library text by ear`, count: 2 },
  // a form → meaning sentence by ear: the answer counts as heard, so its speed is 1× until the answer; free afterwards
  { file: "screens/StructuredInputRun.tsx", contexts: ["learn-task", "learn-after"], e2e: `${E2E} form to meaning by ear` },
  // a phrase whose asked word is decided by ear: always at the usual speed until the answer (a slower one stretches the very sound asked about)
  { file: "screens/SoundRun.tsx", contexts: ["learn-task"], e2e: `${E2E} long and short sounds` },
  // the sentence of a dictionary word: by ear before its text (the usual speed until the answer), or beside the answer; there also one or two native voices
  { file: "screens/WordStudy.tsx", contexts: ["learn-task", "learn-after"], e2e: `${E2E} dictionary word by ear`, count: 3 },
  // a whole sentence in two voices: the meaning, then its missing words, by ear at the usual speed; slower after the key (VoiceButtons)
  { file: "screens/VoiceRun.tsx", contexts: ["learn-task"], e2e: `${E2E} one sentence in two voices` },
  // a voicemail, notice, news item or advertisement: at the usual speed until its answers; whole and at any speed beside its text
  { file: "screens/MatterRun.tsx", contexts: ["learn-task"], e2e: `${E2E} agreeing`, count: 1 },
  // what a game says: quiet until started, at the usual speed until the answer, then beside its text
  { file: "screens/gameParts.tsx", contexts: ["learn-task", "learn-after"], e2e: `${E2E} games` },
  { file: "screens/GamesScreen.tsx", contexts: ["learn-after"], e2e: `${E2E} games` },
  // a whole sentence only beside its key; the word by ear of the base check at the usual speed until every answer is given
  { file: "screens/SentencesScreen.tsx", contexts: ["learn-task", "learn-after"], e2e: `${E2E} whole sentences`, count: 3 },
  { file: "screens/BriefRun.tsx", contexts: ["learn-task", "learn-after"], e2e: `${E2E} short recordings`, count: 2 },
  // a recording of real speech between real texts: at the usual speed until its answers; whole and at any speed beside its text
  { file: "screens/RealRun.tsx", contexts: ["learn-task", "learn-after"], e2e: `${E2E} real Finnish`, count: 2 },
  // a told story: at the usual speed until its order is answered; whole and at any speed beside its text
  { file: "screens/ToldRun.tsx", contexts: ["learn-task", "learn-after"], e2e: `${E2E} told stories`, count: 2 },
  // a possible answer to a speaking task: only after the own one, beside its text
  { file: "screens/TaskSpeakRun.tsx", contexts: ["learn-after"], e2e: `${E2E} speaking task` },
  // a possible spoken answer of a training with a clock: only after the own answers are looked through, beside its text
  { file: "screens/TimedRun.tsx", contexts: ["learn-after"], e2e: `${E2E} training with a clock` },
  // the partner's line of a dialogue, heard before it is read (and the partner's «I did not understand»): replies are
  // never scored, so nothing here is help that would have to be recorded
  { file: "screens/DialogueScreen.tsx", contexts: ["library"], e2e: `${E2E} dialogue by ear`, count: 2 },
  // ten seconds of real speech on the first page: outside learning, nothing is kept or scored, silent until started
  { file: "screens/AboutScreen.tsx", contexts: ["library"], e2e: `${E2E} first page` },
];
/** Where code may call .play(): only inside a handler of the learner's own button. */
const PLAY_CALLS: Record<string, RegExp> = {
  "screens/DictoglossRun.tsx": /function play\(\)[\s\S]*?a\.play\(\)/,
  "ui/EchoPlayer.tsx": /function play\(\)[\s\S]*?a\.play\(\)/,
  "ui/VoiceButtons.tsx": /function play\(id[\s\S]*?a\.play\(\)/,
  "screens/DealTalk.tsx": /function play\(id: string\)[\s\S]*?a\.play\(\)/,
  "screens/CallRun.tsx": /function play\(i: number\)[\s\S]*?a\.play\(\)/,
  // the conversation of the simulation: the learner's press starts it, each later line follows the own answer
  "screens/ExamTalk.tsx": /function playLine\(\)[\s\S]*?a\.play\(\)/,
  // a recording of a run: «Käynnistä äänite» or «Jatka äänitettä» starts it, then it follows the steps the learner was told about
  "screens/ExamRun.tsx": /function sound\(place: number\)[\s\S]*?a\.play\(\)/,
  // the sentences of one message, one after another from the learner's own press
  "screens/gameParts.tsx": /if \(turn > 0\) void player\.current\?\.play\(\)[\s\S]*?const play = \(i: number/,
  "ui/ListenOnce.tsx": /function play\(\)[\s\S]*?a\.play\(\)/,
  "ui/PassageButton.tsx": /function play\(\)[\s\S]*?a\.play\(\)/,
  "screens/ExamScreen.tsx": /const start = \(\) => \{[\s\S]*?onPlayed\(\);[\s\S]*?a\.play\(\)/,
  // evidence-guided-listening: «Послухати, де це сказано» in the review after the answers
  "screens/ListeningScreen.tsx": /const playFrom = \(sec: number\) => \{[\s\S]*?a\.play\(\)/,
  "screens/ExamReview.tsx": /const from = \(seconds: number\) => \{[\s\S]*?a\.play\(\)/,
  // the voice of the simulation: only the three exam screens may ask it to speak (checked below)
  "exam/voiceGuide.ts": /export function sayClips\([\s\S]*?a\.play\(\)/,
  // «Спробувати ще раз» after a recording that failed to load: the learner asked for the recording, so it starts (R11-13)
  "ui/TaskAudio.tsx": /const retry = \(\) => \{[\s\S]*?a\.play\(\)/,
};

describe("media rules on every screen with audio or video (docs/29 stage 3)", () => {
  it("media rules: every <audio>/<video> is registered with its context and an E2E check; task recordings use the one task player", () => {
    const e2e = read("../e2e/media-rules.spec.ts");
    for (const kind of ["audio", "video"] as const) {
      const found = Object.fromEntries(files.map(f => [f, tags(read(f), kind).length]).filter(([, n]) => (n as number) > 0));
      const registered: Record<string, number> = {};
      for (const r of RAW.filter(x => x.tag === kind)) registered[r.file] = (registered[r.file] ?? 0) + 1;
      expect(found, `unregistered <${kind}>: add it to RAW with its media context and an E2E check, or use <TaskAudio>`).toEqual(registered);
    }
    const players = Object.fromEntries(files.map(f => [f, tags(read(f), "TaskAudio").length]).filter(([, n]) => (n as number) > 0));
    expect(players).toEqual(Object.fromEntries(TASK_PLAYERS.map(p => [p.file, p.count ?? 1])));
    for (const p of TASK_PLAYERS) for (const t of tags(read(p.file), "TaskAudio")) {
      // The context may be computed (ListeningScreen's mediaContext), so its values are looked for in the file's code.
      expect(t, `${p.file}: the player names its context`).toMatch(/context=\{?/);
      for (const c of p.contexts) expect(code(read(p.file)), `${p.file} must use context "${c}"`).toContain(`"${c}"`);
      // A player that is written as «after the answer» is never a task, so any speed there is the learner's own choice.
      if (p.contexts.includes("learn-task") && !t.includes('context="learn-after"')) expect(t, `${p.file}: a slower speed in a task is help`).toMatch(/onSlower=\{/);
    }
    for (const r of [...RAW, ...TASK_PLAYERS]) {
      if ("context" in r) expect(MEDIA_CONTEXTS).toContain(r.context);
      if (r.e2e) expect(e2e, `E2E for ${r.file}`).toContain(`test("${r.e2e}`);
    }
  });

  it("media rules: nothing autoplays or is played by code without the learner; the task player hides the browser speed menu", () => {
    for (const f of files) {
      const src = read(f);
      expect(/\bautoPlay\b|\bautoplay\b/.test(code(src)), `${f}: autoplay`).toBe(false);
      // .play() only where a learner's button starts it: a dictogloss or echo segment, a counted exam play, the place of an
      // answer in the review, or «Спробувати ще раз» after a failed load
      if (/\.play\(/.test(code(src))) { expect(Object.keys(PLAY_CALLS)).toContain(f); expect(src).toMatch(PLAY_CALLS[f]!); }
    }
    expect(read("screens/DictoglossRun.tsx")).toMatch(/onClick=\{play\}/);
    expect(read("ui/EchoPlayer.tsx")).toMatch(/onClick=\{play\}/);
    expect(read("screens/CallRun.tsx").match(/\bplay\(at(?: \+ 1)?\)/g)).toHaveLength(4);                              // the start, the next line, once more, after a failure: each from a button of the call
    expect(read("screens/DealTalk.tsx").match(/\bplay\([^)]*\)/g)).toHaveLength(8);                                       // its definition, a.play(), the next line after the own answer or decision, the start, going on, once more, after a failure
    expect(read("screens/ExamTalk.tsx").match(/\bplayLine\b/g)).toHaveLength(5);                                          // its definition, the turn in hand, the line or the situation after the reading time of the started part, «hear only» (a conversation and a run)
    expect(read("screens/ExamTalk.tsx")).toMatch(/if \(goOn\.current\) \{ goOn\.current = false; if \(run && page !== item\.sourceId\) turnPage\(begin\); else begin\(\); \}/);
    expect(read("screens/ExamTalk.tsx").match(/\bbegin\(\)/g)).toHaveLength(4);                                         // its definition, the learner's start, the start of the part, the turn after an own answer
    expect(read("screens/ExamTalk.tsx").match(/turnPage\(begin\)/g)).toHaveLength(2);                                      // behind the signal for the next page: after the first name, and before another task
    // The simulation's voice speaks only after the learner's own press: «Kuuntele ohjeet», or inside a recording or a speaking part that was started, and only while «Ohjeiden ääni» is on.
    expect(files.filter(f => f !== "exam/voiceGuide.ts" && /\bsayClips\(/.test(code(read(f)))).sort()).toEqual(["screens/ExamRun.tsx", "screens/ExamSpoken.tsx", "screens/ExamTalk.tsx"]);
    expect(read("screens/ExamSpoken.tsx")).toMatch(/onClick=\{press\}/);
    expect(read("screens/ExamSpoken.tsx").match(/\bsayClips\(/g)).toHaveLength(1);
    expect(read("screens/ExamRun.tsx")).toMatch(/!readAttemptView\(\)\.voice\) \{ begin\(\); return; \}[\s\S]*?sayClips\(/);
    expect(read("screens/ExamTalk.tsx")).toMatch(/!readAttemptView\(\)\.voice\) \{ then\(\); return; \}[\s\S]*?sayClips\(/);
    expect(read("screens/ExamRun.tsx").match(/\ba\.play\(\)/g)).toHaveLength(2);                                          // the stretch that sounds, and the silent unlock inside the learner's own press
    expect(read("screens/ExamRun.tsx").match(/\bsound\(/g)).toHaveLength(2);                                              // its definition, and the step of a recording the learner started
    expect(read("screens/ExamRun.tsx").match(/onClick=\{press\}/g)).toHaveLength(2);                                      // «Käynnistä äänite» and «Jatka äänitettä» only
    expect(read("screens/ListeningScreen.tsx")).toMatch(/s\.phase === "review"[\s\S]*?onClick=\{\(\) => playFrom\(/);   // only a button, only after the answers
    expect(read("screens/ExamReview.tsx")).toMatch(/onClick=\{\(\) => from\(/);
    expect(read("screens/ExamScreen.tsx")).toMatch(/onClick=\{start\}/);
    expect(read("ui/TaskAudio.tsx")).toMatch(/problem === "failed" && <button[^>]*onClick=\{retry\}>Спробувати ще раз/);   // only that button, only after a failed load
    expect(tags(read("screens/ExamScreen.tsx"), "TaskAudio").filter(t => /\bbare\b/.test(t))).toHaveLength(1);
    const player = tags(read("ui/TaskAudio.tsx"), "audio")[0]!;
    expect(player).toContain('preload="none"');
    expect(read("ui/TaskAudio.tsx")).toContain('"nodownload noplaybackrate"');
    expect(read("ui/TaskAudio.tsx")).toMatch(/onRateChange=\{/);
    for (const r of RAW.filter(x => x.context === "library")) for (const t of tags(read(r.file), r.tag)) expect(t).toContain('preload="none"');
  });
});
