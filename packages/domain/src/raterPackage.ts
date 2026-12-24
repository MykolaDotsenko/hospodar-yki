/**
 * A package for a human teacher or rater after an EXAM rehearsal (TZ-EXAM-16; R04 research №31, R04-E01/E02). The learner may
 * download their own writing and typed speaking answers with the prompts, the OPH criterion dimensions (names as in the
 * official PDFs, with links) and an empty rating form. The app never fills the rating: no level, no score, no estimate.
 *
 *  - criteria: only the dimension names documented from the OPH PDFs (page 2) in research №31 — no invented descriptors;
 *    OPH rates holistically, not as a sum of the dimensions, and the package says so;
 *  - a voice recording goes into the file only when the learner has ticked it; otherwise the package says that one exists;
 *  - a self-contained HTML file escapes every learner text; nothing is sent anywhere by the app. The rater fills the form
 *    in any browser and saves a small file, which the learner loads back (readRaterReview): the result belongs to that person.
 */
export const OPH_CRITERIA = Object.freeze({
  speaking: Object.freeze({
    source: "https://www.oph.fi/sites/default/files/documents/Puhumisen_arviointikriteerit.pdf",
    dimensions_fi: Object.freeze(["sujuvuus", "joustavuus", "koherenssi / sidosteisuus", "ilmaisun tarkkuus, laajuus ja idiomaattisuus", "ääntäminen / fonologinen hallinta", "rakenteiden tarkkuus"]),
  }),
  writing: Object.freeze({
    source: "https://www.oph.fi/sites/default/files/documents/Kirjoittamisen_arviointikriteerit.pdf",
    dimensions_fi: Object.freeze(["joustavuus", "koherenssi / sidosteisuus", "ilmaisun tarkkuus, laajuus ja idiomaattisuus", "rakenteiden tarkkuus"]),
  }),
});
/** Choices for the rater only (keskitaso gives levels 3 and 4); the app never preselects or computes one. */
export const RATER_LEVEL_CHOICES = Object.freeze(["alle 3", "3", "4", "ei arvioitavissa"]);

export interface RaterItem { id: string; skill: "reading" | "listening" | "writing" | "speaking"; prompt: string; line?: { text_fi: string } }
export interface RaterProduction { id: string; skill: "writing" | "speaking"; prompt_fi: string; response_fi: string; voiceRecorded: boolean }
export interface RaterPackage {
  schema: "hospodar-rater-package-v2"; session_id: string; created: string; set_title: string; productions: RaterProduction[];
  criteria: typeof OPH_CRITERIA; level_choices: readonly string[]; holistic_note_uk: string; not_official_uk: string;
}

/** The finished attempt's writing and speaking only; refuses when there is nothing to rate. */
export function raterPackage(items: readonly RaterItem[], answers: Readonly<Record<string, string>>, voiceIds: ReadonlySet<string>,
  setTitle: string, created: string, sessionId = ""): RaterPackage {
  const productions = items.filter((i): i is RaterItem & { skill: "writing" | "speaking" } => i.skill === "writing" || i.skill === "speaking")
    .map(i => ({ id: i.id, skill: i.skill, prompt_fi: i.line ? `Keskustelukumppani: ”${i.line.text_fi}” Tehtävä: ${i.prompt}` : i.prompt, response_fi: String(answers[i.id] ?? "").trim(), voiceRecorded: voiceIds.has(i.id) }))
    .filter(p => p.response_fi || p.voiceRecorded);
  if (!productions.length) throw new Error("NOTHING_TO_RATE");
  return {
    schema: "hospodar-rater-package-v2", session_id: sessionId, created, set_title: setTitle, productions, criteria: OPH_CRITERIA, level_choices: RATER_LEVEL_CHOICES,
    holistic_note_uk: "OPH оцінює цілісно: рівень не є сумою окремих вимірів. Виміри — орієнтир для коментаря.",
    not_official_uk: "Тренувальна симуляція Hospodar YKI, не офіційний YKI. Застосунок не ставив жодної оцінки; рівень може визначити лише підготовлений оцінювач.",
  };
}

const esc = (t: string) => t.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const TASK_CHOICES = Object.freeze({ yes: "kyllä · так", partly: "osittain · частково", no: "ei · ні" });
export type RaterTask = keyof typeof TASK_CHOICES;
export const RATER_REVIEW_SCHEMA = "hospodar-rater-review-v1";

/** A self-contained, printable HTML page: prompts, answers, criteria with sources and an empty form. Every text is escaped. `voices`: data URLs of the recordings the learner chose to add. */
export function raterPackageHtml(p: RaterPackage, voices: Readonly<Record<string, string>> = {}, formScript = ""): string {
  const block = (x: RaterProduction, n: number) => {
    const c = p.criteria[x.skill], voice = voices[x.id], sound = voice && /^data:audio\/[a-z0-9]+(;[a-z0-9=,.]+)*;base64,[A-Za-z0-9+/=]+$/.test(voice) ? voice : null;
    const pick = (q: string, choices: readonly (readonly [string, string])[]) => choices.map(([v, label]) =>
      `<label><input type="radio" name="${q}-${n}" data-q="${q}" value="${esc(v)}"> ${esc(label)}</label>`).join(" ");
    return `<section data-item="${esc(x.id)}"><h2>${n}. ${x.skill === "writing" ? "Kirjoittaminen · письмо" : "Puhuminen · говоріння"}</h2>
<p><strong>Tehtävä:</strong> <span lang="fi">${esc(x.prompt_fi)}</span></p>
${x.response_fi || !sound ? `<p><strong>Vastaus${x.skill === "speaking" ? " (kirjoitettu suunnitelma / muistiinpanot)" : ""}:</strong></p><pre lang="fi">${esc(x.response_fi || "—")}</pre>` : ""}
${sound ? `<p><strong>Äänitys · запис:</strong></p><audio controls src="${sound}"></audio>`
      : x.voiceRecorded ? `<p><em>Äänitys on oppijan laitteella, ei mukana tässä tiedostossa · запис голосу лишився на пристрої учня.</em></p>` : ""}
<p><strong>Arviointikriteerit (OPH):</strong> ${c.dimensions_fi.map(esc).join(" · ")} — <a href="${esc(c.source)}">${esc(c.source)}</a></p>
<fieldset><legend>Tehtävä hoidettu? · Завдання виконано?</legend>${pick("task", Object.entries(TASK_CHOICES))}</fieldset>
<fieldset><legend>Taso (arvioija valitsee) · Рівень обирає оцінювач</legend>${pick("level", p.level_choices.map(l => [l, l] as const))}</fieldset>
<label>Mikä onnistui · Що вийшло добре<textarea data-q="good" rows="3" maxlength="${COMMENT_MAX}"></textarea></label>
<label>Mitä korjata ensin · Що виправити насамперед<textarea data-q="fix" rows="4" maxlength="${COMMENT_MAX}"></textarea></label></section>`;
  };
  return `<!doctype html><html lang="uk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Hospodar YKI · пакет для оцінювача</title><style>body{overflow-wrap:anywhere;font:16px/1.5 system-ui,sans-serif;max-width:46rem;margin:2rem auto;padding:0 1rem;color:#111;background:#fff}pre{white-space:pre-wrap;border:1px solid #999;padding:.75rem;font:inherit}section{border-top:2px solid #111;padding:1rem 0}fieldset{border:1px solid #999;margin:0 0 1rem}fieldset label{display:inline-block;min-height:2.5rem;margin-right:1.25rem}textarea,input[type=text]{display:block;width:100%;box-sizing:border-box;font:inherit;padding:.5rem;margin:.25rem 0 1rem}audio{width:100%}button{font:inherit;padding:.75rem 1.25rem}@media print{button,#out{display:none}}</style></head>
<body data-session="${esc(p.session_id)}"><h1>Пакет для оцінювача · Arvioijan paketti</h1>
<p>${esc(p.set_title)} · ${esc(p.created)}</p>
<p><strong>${esc(p.not_official_uk)}</strong></p><p>${esc(p.holistic_note_uk)}</p>
<p>Täytä lomake alla ja tallenna palaute: oppija avaa tiedoston sovelluksessaan. · Заповни форму нижче й збережи відгук: учень відкриє цей файл у застосунку. Нічого нікуди не надсилається саме.</p>
<label>Nimi (vapaaehtoinen) · Ім'я (за бажанням)<input type="text" id="rater" maxlength="${NAME_MAX}"></label>
${p.productions.map((x, i) => block(x, i + 1)).join("\n")}
<p><button type="button" id="save">Tallenna palaute · Зберегти відгук</button></p>
<div id="out" hidden><p>Lähetä tallennettu tiedosto oppijalle. Jos tiedosto ei tallentunut, lähetä tämä teksti. · Надішли збережений файл учневі. Якщо файл не зберігся, надішли цей текст.</p><textarea id="text" rows="6" readonly></textarea></div>
${formScript ? `<script>${formScript}</script>` : ""}
</body></html>`;
}

const COMMENT_MAX = 2000, NAME_MAX = 60;
export interface RaterNote { id: string; task: RaterTask | null; level: string | null; good: string; fix: string }
export interface RaterReview { created: string; rater: string; items: RaterNote[] }
export type RaterReviewProblem = "NOT_A_REVIEW" | "OTHER_ATTEMPT" | "EMPTY_REVIEW";

/**
 * What a person wrote in the form, read back for the same attempt only. A file from outside: every field is checked, cut to
 * its length and kept as plain text; an unknown answer id or choice is dropped, never guessed.
 */
export function readRaterReview(text: string, sessionId: string, ids: readonly string[]): RaterReview {
  const fail = (code: RaterReviewProblem) => new Error(code);
  let raw: unknown;
  try { raw = JSON.parse(text.trim()); } catch { throw fail("NOT_A_REVIEW"); }
  const o = raw as { schema?: unknown; session_id?: unknown; created?: unknown; rater?: unknown; items?: unknown };
  if (!o || typeof o !== "object" || o.schema !== RATER_REVIEW_SCHEMA || !Array.isArray(o.items)) throw fail("NOT_A_REVIEW");
  if (o.session_id !== sessionId) throw fail("OTHER_ATTEMPT");
  const plain = (v: unknown, max: number) => typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "").trim().slice(0, max) : "";
  const items = o.items.flatMap((x: unknown): RaterNote[] => {
    const n = x as Record<string, unknown> | null;
    if (!n || typeof n !== "object" || typeof n.id !== "string" || !ids.includes(n.id)) return [];
    const note: RaterNote = { id: n.id, task: typeof n.task === "string" && Object.hasOwn(TASK_CHOICES, n.task) ? n.task as RaterTask : null,
      level: typeof n.level === "string" && RATER_LEVEL_CHOICES.includes(n.level) ? n.level : null, good: plain(n.good, COMMENT_MAX), fix: plain(n.fix, COMMENT_MAX) };
    return note.task || note.level || note.good || note.fix ? [note] : [];
  }).filter((n, i, all) => all.findIndex(m => m.id === n.id) === i);
  if (!items.length) throw fail("EMPTY_REVIEW");
  return { created: typeof o.created === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o.created) ? o.created : "", rater: plain(o.rater, NAME_MAX), items };
}
