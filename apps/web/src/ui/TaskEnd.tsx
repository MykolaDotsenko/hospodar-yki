/** After a finished task: the next one of the same kind is the main button, the list is the quiet one (UX-05, LEARN-02). */
export function TaskEnd({ next, onExit, exitLabel }: { next: { label: string; go: () => void } | null; onExit: () => void; exitLabel: string }) {
  return (
    <div className="actions">
      {next && <button type="button" className="btn" data-testid="next-task" onClick={next.go}>{next.label}</button>}
      <button type="button" className={next ? "btn secondary" : "btn"} onClick={onExit}>{exitLabel}</button>
    </div>
  );
}
