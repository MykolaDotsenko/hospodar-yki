/**
 * «Справжня фінська» (evidence-guided-listening, extensive-reading, yki-constructive-alignment, prompted-self-repair,
 * spaced-retrieval; CURATED-09/10): nine life themes, each in short pieces that people really wrote or said. The texts are
 * excerpts of the Turku Dependency Treebank (CC BY-SA 4.0), the recordings are passages of open Finnish teaching materials
 * (assets/audio/human/real-finnish; CC BY and CC BY-SA). The questions, keys and explanations are the project's own.
 */
import { validateRealTheme, type LearnerState, type LocalDate, type ReadingGloss, type RealPiece, type RealTheme } from "@hospodar/domain";
import manifest from "../../../../assets/audio/human/real-finnish/manifest.json";
import data from "../../../../learning/exercises/b1/mixed/real-finnish-v1.json";
import type { Credit } from "./media.ts";
import { nextSet } from "./nextSet.ts";
import { learnerPool } from "./release.ts";

interface Bank { themes: RealTheme[]; texts_source: { credit_uk: string; url: string; license: string; license_url: string } }
const bank = data as unknown as Bank;
export const realAll: readonly RealTheme[] = bank.themes;
if (!realAll.every(validateRealTheme)) throw new Error("real-finnish-v1.json has an invalid theme");
export const realThemes: readonly RealTheme[] = learnerPool(realAll);
/** The theme to offer beside other tasks: a check due today, else the next one not met yet. */
export const realNext = (state: Pick<LearnerState, "cards">, today?: LocalDate) => nextSet(realThemes, state, today);

interface Row { id: string; path: string; duration_seconds: number; credit_uk: string; source_page: string; license: string; license_url: string }
const rows = new Map((manifest as unknown as { items: Row[] }).items.map(r => [r.id, r]));
const files = import.meta.glob("../../../../assets/audio/human/real-finnish/*.mp3", { query: "?url", import: "default", eager: true }) as Record<string, string>;
/** The recording of a «hear» piece. */
export const realAudio = (p: Pick<RealPiece, "source_id">): { src: string; seconds: number } => { const r = rows.get(p.source_id)!; return { src: files[`../../../../${r.path}`]!, seconds: r.duration_seconds }; };
export const realCredit = (p: Pick<RealPiece, "kind" | "source_id">): Credit => {
  const r = p.kind === "hear" ? rows.get(p.source_id)! : null, t = bank.texts_source;
  return r ? { credit: r.credit_uk, licence: r.license, licenceUrl: r.license_url, source: r.source_page } : { credit: t.credit_uk, licence: t.license, licenceUrl: t.license_url, source: t.url };
};
/** «sana — переклад» as the gloss box wants it: the meaning first, the dictionary form on request. */
export const realGlosses = (p: Pick<RealPiece, "glosses">): ReadingGloss[] => p.glosses.map(g => ({ term_fi: g.term, gloss_uk: g.base_uk.split(" — ").slice(1).join(" — "), base_uk: g.base_uk }));
