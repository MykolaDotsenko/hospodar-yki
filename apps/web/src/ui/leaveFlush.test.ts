import { afterEach, describe, expect, it, vi } from "vitest";
import { debouncedSave, flushOnLeave, savesSettled, waitingSaves } from "./leaveFlush.ts";

describe("a task's waiting save runs at the end of the pause, or at once when the learner leaves — never twice, never after it was cancelled", () => {
  afterEach(() => { vi.useRealTimers(); });

  it("runs once after the pause", () => {
    vi.useFakeTimers();
    const save = vi.fn();
    debouncedSave(save, 650);
    vi.advanceTimersByTime(649); expect(save).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1); expect(save).toHaveBeenCalledTimes(1);
    flushOnLeave(); expect(save).toHaveBeenCalledTimes(1);                 // already done: leaving writes nothing more
    expect(waitingSaves()).toBe(0);
  });

  it("leaving inside the pause saves at once, and the pause's end does not save again", () => {
    vi.useFakeTimers();
    const save = vi.fn();
    debouncedSave(save, 650);
    vi.advanceTimersByTime(300);
    flushOnLeave(); expect(save).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1000); expect(save).toHaveBeenCalledTimes(1);
  });

  it("a save replaced by a newer keystroke (the effect cleanup) is not run on leaving; the newer one is", () => {
    vi.useFakeTimers();
    const older = vi.fn(), newer = vi.fn();
    const cleanup = debouncedSave(older, 650);
    cleanup();
    debouncedSave(newer, 650);
    flushOnLeave();
    expect(older).not.toHaveBeenCalled();
    expect(newer).toHaveBeenCalledTimes(1);
  });

  it("one failing save does not stop another screen's save", () => {
    vi.useFakeTimers();
    const ok = vi.fn();
    debouncedSave(() => { throw new Error("QUOTA"); }, 650);
    debouncedSave(ok, 1200);
    expect(() => flushOnLeave()).not.toThrow();
    expect(ok).toHaveBeenCalledTimes(1);
    expect(waitingSaves()).toBe(0);
  });

  it("the next screen can wait for the save that leaving began; a failed save does not break it, a stuck one does not hold it", async () => {
    let finish = () => {}; const order: string[] = [];
    debouncedSave(() => new Promise<void>(done => { finish = () => { order.push("saved"); done(); }; }), 650);
    flushOnLeave();
    const next = savesSettled().then(() => order.push("read"));
    await Promise.resolve(); expect(order).toEqual([]);
    finish(); await next;
    expect(order).toEqual(["saved", "read"]);
    debouncedSave(() => Promise.reject(new Error("full")), 650); flushOnLeave();
    await expect(savesSettled()).resolves.toBeUndefined();
    debouncedSave(() => new Promise<void>(() => {}), 650); flushOnLeave();
    await expect(savesSettled(20)).resolves.toBeUndefined();
  });
});
