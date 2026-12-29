import { expect, test } from "bun:test";
import { FrameQueue } from "../src/frames";
import { withDOM } from "./dom";

function run(
  resetAfterDirectDraw: boolean,
  check: (h: {
    queue: FrameQueue;
    calls: string[];
    tick: (now: number) => void;
    hidden: (value: boolean) => void;
    away: (value: boolean) => void;
    frames: Map<number, FrameRequestCallback>;
  }) => void,
) {
  const window = new EventTarget();
  const document = Object.assign(new EventTarget(), { hidden: false });
  const frames = new Map<number, FrameRequestCallback>();
  const calls: string[] = [];
  let id = 0;
  function requestAnimationFrame(fn: FrameRequestCallback) {
    frames.set(id, fn);
    return id++;
  }
  const cancelAnimationFrame = (key: number) => frames.delete(key);
  withDOM({ window, document, requestAnimationFrame, cancelAnimationFrame }, () => {
    const queue = new FrameQueue(() => calls.push("paint"), {
      resetAfterDirectDraw,
      next: (now, due, rate) => (now < due ? undefined : now + 1000 / rate),
    });
    check({
      queue,
      calls,
      frames,
      tick(now) {
        const pending = [...frames.values()];
        frames.clear();
        for (const frame of pending) frame(now);
      },
      hidden(value) {
        document.hidden = value;
        document.dispatchEvent(new Event("visibilitychange"));
      },
      away(value) {
        window.dispatchEvent(new Event(value ? "pagehide" : "pageshow"));
      },
    });
  });
}

test("multiple invalidations share a frame and only the latest step runs before painting", () => {
  run(false, ({ queue, calls, tick, frames }) => {
    const invalidate = queue.request;
    invalidate();
    invalidate();
    queue.animate(() => calls.push("old"), 30);
    queue.animate((now) => {
      expect(now).toBe(100);
      expect(queue.animating).toBe(false);
      calls.push("step");
      invalidate();
      queue.animate(() => calls.push("next"), 60);
    }, 60);
    expect(frames.size).toBe(1);
    tick(100);
    expect(calls).toEqual(["step", "paint"]);
    expect(frames.size).toBe(1);
    tick(108);
    expect(queue.animating).toBe(true);
    tick(117);
    expect(calls).toEqual(["step", "paint", "next"]);
    expect(frames.size).toBe(0);
  });
});

test("a step can wait for a frame after the input timestamp without painting twice", () => {
  for (const reset of [true, false]) {
    run(reset, ({ queue, calls, tick, frames }) => {
      const start = 100;
      function update(now: number) {
        calls.push(String(now));
        if (now <= start) queue.animate(update, 60);
        else queue.draw();
      }
      queue.request();
      queue.animate(update, 60);
      tick(98);
      expect(calls).toEqual(["98", "paint"]);
      expect(frames.size).toBe(1);
      tick(106);
      tick(115);
      expect(calls).toEqual(["98", "paint", "115", "paint"]);
      expect(frames.size).toBe(0);
    });
  }
});

test("a direct paint consumes a queued redraw, keeping or resetting the previous deadline", () => {
  for (const reset of [true, false])
    run(reset, ({ queue, calls, tick, frames }) => {
      queue.request();
      tick(200);
      queue.request();
      queue.draw();
      expect(frames.size).toBe(0);
      queue.request();
      tick(208);
      expect(calls.length).toBe(reset ? 3 : 2);
      tick(234);
      expect(calls.length).toBe(3);
      expect(frames.size).toBe(0);
    });
});

test("return waits for both visibility and pageshow without replaying a cancelled step", () => {
  run(true, ({ queue, calls, tick, hidden, away, frames }) => {
    queue.request();
    queue.animate(() => calls.push("stale"), 60);
    hidden(true);
    away(true);
    queue.request();
    hidden(false);
    expect(queue.visible).toBe(false);
    expect(frames.size).toBe(0);
    away(false);
    tick(1000);
    expect(calls).toEqual(["paint"]);
    away(true);
    hidden(true);
    away(false);
    expect(frames.size).toBe(0);
    hidden(false);
    tick(3000);
    expect(calls).toEqual(["paint", "paint"]);
    expect(frames.size).toBe(0);
  });
});

test("cancel drops the pending step, preserves a requested redraw and resets to 30 fps", () => {
  run(false, ({ queue, calls, tick, frames }) => {
    queue.animate(() => calls.push("first"), 60);
    tick(100);
    queue.animate(() => calls.push("stale"), 60);
    queue.request();
    queue.cancel();
    expect(queue.animating).toBe(false);
    expect(frames.size).toBe(1);
    tick(101);
    expect(calls).toEqual(["first", "paint"]);
    queue.request();
    tick(119);
    expect(calls).toEqual(["first", "paint"]);
    tick(135);
    expect(calls).toEqual(["first", "paint", "paint"]);
    expect(frames.size).toBe(0);
  });
});

test("a failed step leaves the next animation intact without replaying the failure", () => {
  run(false, ({ queue, calls, tick, frames }) => {
    const reason = Error("step failed");
    queue.request();
    queue.animate(() => {
      queue.animate(() => calls.push("next"), 30);
      throw reason;
    }, 30);
    expect(() => tick(100)).toThrow(reason);
    expect(queue.animating).toBe(true);
    expect(calls).toEqual([]);
    expect(frames.size).toBe(1);
    tick(134);
    expect(calls).toEqual(["next", "paint"]);
    expect(frames.size).toBe(0);
  });
});

test("a synchronous paint keeps pending animation and requests made by another renderer", () => {
  run(true, ({ queue, calls, tick, frames }) => {
    const other = new FrameQueue(
      () => {
        calls.push("other");
        if (calls.length === 2) other.request();
      },
      { next: (now) => now + 16, resetAfterDirectDraw: false },
    );
    const paint = queue.draw;
    queue.animate(() => calls.push("move"), 60);
    queue.request();
    paint();
    expect(queue.animating).toBe(true);
    other.draw();
    expect(calls).toEqual(["paint", "other"]);
    expect(frames.size).toBe(2);
    tick(100);
    expect(calls).toEqual(["paint", "other", "move", "other"]);
    expect(frames.size).toBe(0);
    other.request();
    queue.animate(() => calls.push("stale"), 30);
    queue.cancel();
    tick(116);
    expect(calls).toEqual(["paint", "other", "move", "other", "other"]);
    expect(frames.size).toBe(0);
  });
});
