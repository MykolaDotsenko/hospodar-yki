import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { formCard, formCue, formLineIsSentence, type FormItem } from "../src/index.ts";

/**
 * «Форма слова в реченні» (language-editor check 19.12.2026): a corpus line often admits several forms (olisi / on,
 * tiedettiin / tiedetään, singular / plural, with or without a possessive suffix). The card names what the sentence does
 * not decide — never the case, which is the task — and a line that starts mid-sentence is not offered.
 */
const root = new URL("../../../", import.meta.url);
const bank = JSON.parse(readFileSync(new URL("learning/exercises/b1/grammar/ftb-frequency-cloze-v1.json", root), "utf8")) as { items: (FormItem & { morph_features: string })[] };

describe("form cue", () => {
  it("names mood, passive tense, plural and possessive suffix, and never the case", () => {
    expect(formCue({ morph_features: "Connegative=Yes|Mood=Cnd|VerbForm=Fin|Voice=Act", upos: "AUX" })).toBe("konditionaali");
    expect(formCue({ morph_features: "Mood=Ind|Tense=Past|VerbForm=Fin|Voice=Pass", upos: "VERB" })).toBe("passiivin imperfekti");
    expect(formCue({ morph_features: "Mood=Ind|Tense=Pres|VerbForm=Fin|Voice=Pass", upos: "VERB" })).toBe("passiivin preesens");
    expect(formCue({ morph_features: "Case=Ill|Number=Plur", upos: "ADJ" })).toBe("monikko");
    expect(formCue({ morph_features: "Case=Ade|Number=Sing|Number[psor]=Sing|Person[psor]=1", upos: "NOUN" })).toBe("omistusliite -ni");
    expect(formCue({ morph_features: "Case=Gen|Number=Sing|Person[psor]=3", upos: "NOUN" })).toBe("omistusliite -nsa/-nsä");
    expect(formCue({ morph_features: "Case=Ela|Number=Sing", upos: "NOUN" })).toBeNull();   // the case alone: no cue
    expect(formCue({ morph_features: "Mood=Ind|Number=Plur|Person=3|Tense=Pres|VerbForm=Fin|Voice=Act", upos: "VERB" })).toBeNull(); // a verb's number shows in its subject
    for (const it of bank.items) expect(formCue(it) ?? "", it.id).not.toMatch(/Gen|Par|Ill|Ela|All|Ade|genetiivi|partitiivi|illatiivi|elatiivi|allatiivi|adessiivi/i);
  });
  it("every conditional and passive line of the bank says which form it needs, on a line of its own", () => {
    for (const it of bank.items.filter(i => i.grammar_focus === "Conditional" || i.grammar_focus === "Passive")) {
      const card = formCard(it);
      expect(card.prompt[1], it.id).toEqual({ label_uk: "Потрібна форма", text: formCue(it), lang: "fi" });
    }
    const plain = bank.items.find(i => formCue(i) === null)!;
    expect(formCard(plain).prompt).toHaveLength(1);
  });
  it("a line that starts mid-sentence is not a sentence; a dash or a quote before a capital is", () => {
    expect(formLineIsSentence("ja sitten hän lähti.")).toBe(false);
    expect(formLineIsSentence("- Tule tänne!")).toBe(true);
    expect(formLineIsSentence("”Missä olet?”")).toBe(true);
    expect(formLineIsSentence("Ääni kuului kauas.")).toBe(true);
    expect(bank.items.filter(i => !formLineIsSentence(i.context_fi)).map(i => i.id).sort())
      .toEqual(["ftb-cloze-002", "ftb-cloze-004", "ftb-cloze-052", "ftb-cloze-054", "ftb-cloze-084", "ftb-cloze-105", "ftb-cloze-113", "ftb-cloze-117"]);
  });
});
