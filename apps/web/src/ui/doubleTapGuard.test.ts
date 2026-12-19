import { describe, expect, it } from "vitest";
import { swallowSecondTap, type Tap } from "./doubleTapGuard.ts";

const touch = (t: number, x = 100, y = 600): Tap => ({ t, x, y, pointerType: "touch" });
const mouse = (t: number, x = 100, y = 600): Tap => ({ t, x, y, pointerType: "mouse" });

describe("double tap guard", () => {
  it("a second tap that lands on a step which arrived after the first is swallowed — double click or same-spot touch", () => {
    expect(swallowSecondTap({ detail: 2, now: 300, previous: mouse(0), current: mouse(290), previousClickAt: 10, arrivedAt: 120 })).toBe(true);
    expect(swallowSecondTap({ detail: 1, now: 300, previous: touch(0), current: touch(290, 110, 610), previousClickAt: 10, arrivedAt: 120 })).toBe(true);
  });
  it("never swallows when the screen did not change, after the double-tap interval, on another spot, or a single mouse click", () => {
    expect(swallowSecondTap({ detail: 2, now: 300, previous: touch(0), current: touch(290), previousClickAt: 10, arrivedAt: 5 })).toBe(false);   // ä ä on an unchanged screen
    expect(swallowSecondTap({ detail: 1, now: 900, previous: touch(0), current: touch(890), previousClickAt: 10, arrivedAt: 120 })).toBe(false); // read, then tapped
    expect(swallowSecondTap({ detail: 1, now: 300, previous: touch(0), current: touch(290, 100, 400), previousClickAt: 10, arrivedAt: 120 })).toBe(false); // another control
    expect(swallowSecondTap({ detail: 1, now: 300, previous: mouse(0), current: mouse(290), previousClickAt: 10, arrivedAt: 120 })).toBe(false);
    expect(swallowSecondTap({ detail: 0, now: 300, previous: null, current: null, previousClickAt: 10, arrivedAt: 120 })).toBe(false);          // keyboard Enter
  });
});
