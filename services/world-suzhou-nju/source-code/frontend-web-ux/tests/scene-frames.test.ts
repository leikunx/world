import { expect, test } from "bun:test";
import { nextFrameTime } from "../scene-frames";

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
