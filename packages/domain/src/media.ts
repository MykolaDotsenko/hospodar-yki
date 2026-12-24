/**
 * Media rights gate + presentation helpers (AGENTS: "Media must have verified redistribution rights; external
 * official/YouTube material is link-only"). Pure: callers pass manifest entries; nothing here touches the network.
 *
 *  - admitMedia: a local binary may be shown only with an allowed licence, an author/creator, a source page
 *    (unless project-original) and a safe repo path under assets/. NC/ND or unknown licences are refused.
 *  - admitExternalLink: YouTube/Yle/OPH items are link cards only — https, allow-listed host, no local
 *    transcript/media copy, LEARN only, never official YKI material.
 *  - shuffleOptions: deterministic per-question order so a key is not always in the same position.
 *  - shownChoices: the order a keyed choice is SHOWN in, per question id; the learner's answer keeps the option's
 *    place in the file, so drafts, evidence and reviewer views do not move.
 */
export interface MediaEntry {
  id: string; path: string; license?: string; rights?: string; author?: string; creator?: string; narrator?: string;
  source_page?: string; source_url?: string; audio_source?: string; license_url?: string;
}
export type Admission = { ok: true; licence: string; credit: string; source: string | null } | { ok: false; reason: string };

const LICENCE = /^(cc0([- ]?1\.0)?|cc[- ]by(-sa)?[- ]\d\.\d|pd-self|public domain\b.*|project_original)$/i;
const SAFE_PATH = /^assets\/(audio|video|images)\/[a-z0-9_./-]+\.(ogg|oga|mp3|webm|jpg|jpeg|png|svg)$/i;

export function admitMedia(e: MediaEntry): Admission {
  const licence = String(e.license ?? e.rights ?? "").trim();
  if (!e || typeof e.id !== "string" || !e.id) return { ok: false, reason: "missing id" };
  if (typeof e.path !== "string" || !SAFE_PATH.test(e.path) || e.path.includes("..")) return { ok: false, reason: "unsafe path" };
  if (!LICENCE.test(licence) || /\b(nc|nd)\b/i.test(licence)) return { ok: false, reason: `licence not redistributable: ${licence || "none"}` };
  const credit = String(e.author ?? e.creator ?? e.narrator ?? "").trim();
  if (!credit) return { ok: false, reason: "no author/creator" };
  const source = e.source_page ?? e.source_url ?? e.audio_source ?? null;
  const original = /^project_original$/i.test(licence);
  if (!original && !(typeof source === "string" && /^https:\/\//.test(source))) return { ok: false, reason: "no https source page" };
  return { ok: true, licence: normaliseLicence(licence), credit, source: original ? null : source };
}

/** Pre-recorded video with sound may be played only with synchronised captions (WCAG 2.2 SC 1.2.2, level A; A11Y-03).
 *  `captionsPath` must be a reviewed WebVTT file under assets/; without it the video is refused, never shown uncaptioned. */
export function admitVideo(e: MediaEntry, captionsPath: string | null | undefined): Admission {
  const base = admitMedia(e);
  if (!base.ok) return base;
  if (typeof captionsPath !== "string" || !/^assets\/video\/[a-z0-9_./-]+\.vtt$/i.test(captionsPath) || captionsPath.includes(".."))
    return { ok: false, reason: "no reviewed captions (WCAG 1.2.2): video is not played" };
  return base;
}

/** Use readable Creative Commons display names while retaining the exact licence and version. */
export function normaliseLicence(l: string): string {
  const m = /^cc[- ]by(-sa)?[- ](\d\.\d)$/i.exec(l.trim());
  if (/^cc0[- ]?1\.0$/i.test(l.trim())) return "CC0 1.0";
  return m ? `CC BY${m[1] ? "-SA" : ""} ${m[2]}` : l.trim();
}

export interface ExternalLink {
  id: string; provider?: string; watch_url?: string; source_page?: string; title?: string; creator?: string; license?: string;
  transcript_locally_stored?: boolean; learning_mode_only?: boolean; official_yki_material?: boolean;
}
const LINK_HOSTS = ["www.youtube.com", "youtube.com", "youtu.be", "areena.yle.fi", "yle.fi", "www.oph.fi", "oph.fi", "www.jyu.fi"];

export function admitExternalLink(x: ExternalLink): { ok: true; url: string; host: string } | { ok: false; reason: string } {
  const raw = String(x?.watch_url ?? x?.source_page ?? "");
  // Strict, dependency-free parse (the domain has no DOM URL): https://host[/path][?query], no credentials or port.
  const m = /^https:\/\/([a-z0-9.-]+)(\/[^\s"'<>]*)?$/i.exec(raw);
  if (!m) return { ok: false, reason: "invalid or non-https url" };
  const host = m[1]!.toLowerCase();
  if (!LINK_HOSTS.includes(host)) return { ok: false, reason: `host not allowed: ${host}` };
  if (x.transcript_locally_stored === true) return { ok: false, reason: "local copy of third-party transcript" };
  if (x.learning_mode_only !== true) return { ok: false, reason: "not marked LEARN-only" };
  if (x.official_yki_material === true) return { ok: false, reason: "official YKI material is not linked from LEARN cards" };
  if (x.provider === "youtube" && !/^youtube_link_only/i.test(String(x.license ?? ""))) return { ok: false, reason: "YouTube item without link-only licence note" };
  return { ok: true, url: raw, host };
}

/**
 * «Де вчитися далі» (CURATED-09): publisher series, episodes and open materials from the sources/ catalogs — link cards only.
 * A link is shown only when it is https on a reviewed learning host (publishers, open-material archives, OPH), is not
 * official YKI material and is not a competitor platform kept for product comparison (those hosts are simply not listed).
 */
export const CATALOG_LINK_HOSTS = Object.freeze(["yle.fi", "areena.yle.fi", "www.kielibuusti.fi", "www.finna.fi", "www.suomikoulut.fi", "www.oph.fi", "oph.fi", "aoe.fi"]);
export function admitCatalogLink(x: { url?: unknown; official_yki?: unknown }): { ok: true; url: string; host: string } | { ok: false; reason: string } {
  const raw = String(x?.url ?? "");
  const m = /^https:\/\/([a-z0-9.-]+)(\/[^\s"'<>]*)?$/i.exec(raw);
  if (!m) return { ok: false, reason: "invalid or non-https url" };
  const host = m[1]!.toLowerCase();
  if (!CATALOG_LINK_HOSTS.includes(host)) return { ok: false, reason: `host not on the learning-link list: ${host}` };
  if (x.official_yki === true) return { ok: false, reason: "official YKI material is not linked from LEARN" };
  return { ok: true, url: raw, host };
}

/** FNV-1a — tiny, stable across engines; used only to order options, never for security. */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h;
}
const hashedOrder = (salt: string, n: number): number[] =>
  Array.from({ length: n }, (_, i) => i).sort((a, b) => hash(`${salt}:${a}`) - hash(`${salt}:${b}`) || a - b);
/**
 * The order of a list with several right ones, fixed per id. `hashedOrder` keeps neighbours of the file side by side (0 with 1,
 * 2 with 3), which is harmless with one key but shows which two belong together; this one swaps place by place instead.
 */
export function mixedOrder(id: string, n: number): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = (hash(`${id}:${i}`) >>> 7) % (i + 1); [order[i], order[j]] = [order[j]!, order[i]!]; }
  return order;
}
export function shuffleOptions<T>(id: string, options: T[], correctIndex: number): { options: T[]; correct_index: number } {
  const order = hashedOrder(id, options.length);
  return { options: order.map(i => options[i]!), correct_index: order.indexOf(correctIndex) };
}

/**
 * The order a learner SEES the options of a keyed choice in: fixed per question id, independent of the file order.
 * Several authored banks put the key first in most questions (long listening 20 of 24, tenses 6 of 8, clock 3 of 3),
 * so «always the first one» passed as independent evidence. `index` is the option's place in the file: the answer
 * stores it, so a saved draft, the evidence and the reviewer's view keep their meaning.
 * «Oikein / Väärin» keep their usual order (a fixed scale, as in the exam and the delayed checks).
 */
export function shownChoices(id: string, options: readonly string[]): { index: number; text_fi: string }[] {
  const fixed = options.length === 2 && options[0] === "Oikein" && options[1] === "Väärin";
  return (fixed ? [0, 1] : hashedOrder(`shown:${id}`, options.length)).map(i => ({ index: i, text_fi: options[i]! }));
}
