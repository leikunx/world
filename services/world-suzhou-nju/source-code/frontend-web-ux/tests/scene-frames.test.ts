import { expect, test } from "bun:test";
import { followHeight } from "../camera-depth";
import { nextFrameTime, SceneFrames } from "../scene-frames";

function replay(rate: 30 | 60, hz: number, jitter = false) {
  const frames: number[] = [];
  let due = 0;
  for (let i = 0; i < Math.round(12 * hz); i++) {
    const early = jitter && [3, 8, 9].includes(i % 11) ? 2 : 0;
    const now = Math.round((500 + (i * 1000) / hz - early) * 10) / 10;
    const next = nextFrameTime(now, due, rate);
    if (next === undefined) continue;
    frames.push(now);
    due = next;
  }
  return frames;
}

test("non-divisible refresh rates preserve the selected rate without extra draws", () => {
  for (const rate of [30, 60] as const) {
    for (const hz of [24, 30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 240]) {
      const frames = replay(rate, hz);
      expect(frames[0]).toBe(500);
      expect(Math.abs(frames.length - Math.min(hz, rate) * 12)).toBeLessThanOrEqual(1);
    }
  }
});

test("early callbacks at 59.94 Hz keep motion evenly spaced", () => {
  for (const rate of [30, 60] as const) {
    const frames = replay(rate, 59.94, true);
    const gaps = frames.slice(1).map((stamp, i) => stamp - frames[i]);
    expect(Math.abs(frames.length - rate * 12)).toBeLessThanOrEqual(1);
    expect(Math.max(...gaps)).toBeLessThan(1000 / rate + 3);
    expect(Math.min(...gaps)).toBeGreaterThan(1000 / rate - 3);
  }
});

test("a long interruption starts a new interval without catch-up draws", () => {
  for (const rate of [30, 60] as const) {
    const due = nextFrameTime(5000, 220, rate)!;
    expect(due).toBeCloseTo(5000 + 1000 / rate);
    expect(nextFrameTime(5001, due, rate)).toBeUndefined();
    expect(nextFrameTime(5002, 0, rate)).toBeCloseTo(5002 + 1000 / rate);
  }
});

test("small height changes finish at rest without overshoot or extra motion", () => {
  const target = 2.025;
  for (const dt of [1 / 30, 1 / 60, 0.08]) {
    for (const delta of [-0.1, -1 / 32, 1 / 32, 0.1]) {
      let eye = target + delta;
      expect(followHeight(eye, target, 0, true)).toBe(eye);
      expect(followHeight(eye, target, dt, false)).toBeCloseTo(
        target + delta * Math.exp(-5 * dt),
        10,
      );
      let elapsed = 0;
      while (eye !== target && elapsed < 0.5) {
        const next = followHeight(eye, target, dt, true);
        expect(Math.abs(next - target)).toBeLessThan(Math.abs(eye - target));
        expect((next - target) * delta).toBeGreaterThanOrEqual(0);
        eye = next;
        elapsed += dt;
      }
      expect(eye).toBe(target);
      expect(elapsed).toBeLessThanOrEqual((Math.abs(delta) <= 1 / 32 ? 0.23 : 0.4) + dt + 1e-6);
      expect(followHeight(eye, target, dt, true)).toBe(target);
    }
  }
});

test("direct redraw preserves the motion clock until the context or page is suspended", () => {
  const cleared: number[] = [];
  const win = Object.assign(new EventTarget(), { setTimeout: () => 0 });
  const doc = Object.assign(new EventTarget(), { hidden: false });
  let pending: FrameRequestCallback | undefined;
  function tick(now: number) {
    const callback = pending;
    pending = undefined;
    callback?.(now);
  }
  const globals = {
    window: win,
    document: doc,
    requestAnimationFrame(fn: FrameRequestCallback) {
      expect(pending).toBeUndefined();
      pending = fn;
      return 0;
    },
    cancelAnimationFrame() {
      pending = undefined;
    },
    clearTimeout: (id: number) => cleared.push(id),
  };
  const saved = new Map<string, PropertyDescriptor | undefined>();
  try {
    for (const [key, value] of Object.entries(globals)) {
      saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
      Object.defineProperty(globalThis, key, { configurable: true, value });
    }
    let draws = 0;
    const frames = new SceneFrames(() => draws++);
    frames.request();
    tick(100);
    frames.motion();
    frames.request();
    frames.draw();
    expect(pending).toBeUndefined();
    expect(frames.moving).toBe(true);
    frames.request();
    tick(108);
    expect(draws).toBe(2);
    tick(134);
    expect(draws).toBe(3);
    frames.setContextLost(true);
    expect(frames.moving).toBe(false);
    expect(cleared).toEqual([0]);
    doc.hidden = true;
    doc.dispatchEvent(new Event("visibilitychange"));
    win.dispatchEvent(new Event("pagehide"));
    frames.setContextLost(false);
    expect(pending).toBeUndefined();
    doc.hidden = false;
    doc.dispatchEvent(new Event("visibilitychange"));
    expect(pending).toBeUndefined();
    frames.setContextLost(true);
    win.dispatchEvent(new Event("pageshow"));
    expect(pending).toBeUndefined();
    frames.setContextLost(false);
    tick(135);
    expect(draws).toBe(4);
    expect(pending).toBeUndefined();
  } finally {
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
