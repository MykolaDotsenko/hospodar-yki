import { RATER_REVIEW_SCHEMA } from "@hospodar/domain";

/** Runs in the rater's own browser: gathers the form into one small file. The learner's texts never reach this code as text to run. */
export const RATER_FORM_SCRIPT = `
(() => {
  const gather = () => JSON.stringify({ schema: "${RATER_REVIEW_SCHEMA}", session_id: document.body.dataset.session, created: new Date().toISOString().slice(0, 10),
    rater: document.getElementById("rater").value.trim(),
    items: [...document.querySelectorAll("section[data-item]")].map(s => ({ id: s.dataset.item,
      task: (s.querySelector("input[data-q=task]:checked") || {}).value || null, level: (s.querySelector("input[data-q=level]:checked") || {}).value || null,
      good: s.querySelector("textarea[data-q=good]").value.trim(), fix: s.querySelector("textarea[data-q=fix]").value.trim() })) }, null, 1);
  document.getElementById("save").addEventListener("click", () => {
    const a = document.createElement("a"), url = URL.createObjectURL(new Blob([gather()], { type: "application/json" }));
    a.href = url; a.download = "hospodar-yki-vidhuk.json"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    document.getElementById("out").hidden = false; document.getElementById("text").value = gather();
  });
})();`;
