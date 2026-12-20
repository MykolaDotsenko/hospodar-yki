import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { peerReviewSheet, validatePeerPrompts, type ClinicItem, type PeerPrompts } from "../src/index.ts";

const file = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/high-yield/peer-review-prompts-v1.json", import.meta.url), "utf8"));
const clinic: ClinicItem[] = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/high-yield/writing-repair-clinic.json", import.meta.url), "utf8")).items;
const prompts = file as PeerPrompts;
const own = "Hei! Pesukone ei toimi. Voisitteko tulla korjaamaan sen ensi viikolla? Terveisin Olena";

describe("peer review of an own text (peer-writing-with-prompts, peerwrite25 / surface-deep24)", () => {
  it("the question file is valid, an S2-pending draft, and asks about content before form, never for a grade", () => {
    expect(validatePeerPrompts(file)).toBe(true);
    expect(file.review_status).toBe("editorial_draft_pending_S2_review");
    expect(file.is_official_exam_content).toBe(false);
    const layers = prompts.questions.map(q => q.layer);
    expect(layers.indexOf("content")).toBeLessThan(layers.indexOf("form"));
    const all = JSON.stringify(prompts.questions);
    expect(all).not.toMatch(/бал(?!ами)|оцін|рівень|arvosana|pisteet|taso/i);          // the partner answers in words, not a score
  });

  it("the sheet carries the task, its points, the own frozen text and every question in both languages — never the model", () => {
    const item = clinic[0]!;
    const sheet = peerReviewSheet({ taskFi: item.prompt_fi, requiredFi: item.required, ownTextFi: own, prompts, draft: true });
    expect(sheet).toContain(item.prompt_fi.trim());
    expect(sheet).toContain(own);
    for (const q of prompts.questions) { expect(sheet).toContain(q.question_uk); expect(sheet).toContain(q.question_fi); }
    expect(sheet).toContain(prompts.sheet_uk.questions_intro_uk);                     // «не виправляй — виправлю сам(а)»
    expect(sheet).toContain("Питання ще не вичитав мовний редактор.");
    for (const it of clinic) expect(sheet.includes(it.model_fi.slice(0, 40)), it.id).toBe(false);
    expect(peerReviewSheet({ taskFi: item.prompt_fi, requiredFi: [], ownTextFi: own, prompts, draft: false })).not.toContain("не вичитав");
  });

  it("there is no sheet without an own text, and a question file missing a language or a form question is refused", () => {
    expect(() => peerReviewSheet({ taskFi: "Kirjoita.", requiredFi: [], ownTextFi: "  ", prompts, draft: true })).toThrow();
    const noFi = { ...prompts, questions: prompts.questions.map((q, i) => (i === 0 ? { ...q, question_fi: "" } : q)) };
    expect(validatePeerPrompts(noFi)).toBe(false);
    expect(validatePeerPrompts({ ...prompts, questions: prompts.questions.filter(q => q.layer !== "form") })).toBe(false);
    expect(validatePeerPrompts({ ...prompts, sheet_fi: { ...prompts.sheet_fi, intro_fi: "" } })).toBe(false);
  });
});
