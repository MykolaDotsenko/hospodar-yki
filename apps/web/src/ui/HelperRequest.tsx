import { useState } from "react";
import { helperRequest } from "@hospodar/domain";

/**
 * A ready request to a helper outside the app (R04; the owner's decision that some tasks may be looked at elsewhere): the
 * learner copies it and decides where it goes. The app sends nothing, and says that such a helper can be wrong.
 */
export function HelperRequest({ skill, prompt, text }: { skill: "writing" | "speaking"; prompt: string; text: string }) {
  const [open, setOpen] = useState(false), [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const canCopy = typeof navigator.clipboard?.writeText === "function", request = open ? helperRequest({ skill, prompt_fi: prompt, response_fi: text }) : "";
  async function copy() { try { await navigator.clipboard.writeText(request); setState("copied"); } catch { setState("failed"); } }
  return (
    <details className="why" data-testid="helper-request" onToggle={e => setOpen(e.currentTarget.open)}>
      <summary>Запитати стороннього помічника</summary>
      {open && <>
        <p>Готовий запит для ШІ-чату або людини, яка знає фінську. Застосунок нічого не надсилає: ти сам(а) вирішуєш, куди його вставити. Прибери імена, адреси й номери. ШІ теж помиляється, а рівень, який він назве, — лише здогад.</p>
        {canCopy && <div className="actions"><button type="button" className="btn secondary" onClick={() => void copy()}>Скопіювати запит</button></div>}
        {state !== "idle" && <p className={state === "copied" ? "voice-status" : "feedback error"} role={state === "copied" ? "status" : "alert"}>{state === "copied" ? "Скопійовано." : "Не вдалося скопіювати. Виділи текст нижче й скопіюй вручну."}</p>}
        <label className="field">Увесь запит
          <textarea className="plan-notes" rows={8} readOnly value={request} /></label>
      </>}
    </details>
  );
}
