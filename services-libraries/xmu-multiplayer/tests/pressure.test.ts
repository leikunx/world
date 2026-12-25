import { expect, test } from "bun:test";
import { Guard } from "../src/social-pressure";

test("whole-VM thresholds protect current sessions through 59.99% while reserving headroom for new ones", () => {
  for (const [cpu, hz, admit] of [
    [0, 5, true],
    [28, 5, true],
    [29.99, 5, true],
    [30, 3, true],
    [39.99, 3, true],
    [40, 2, true],
    [49.99, 2, true],
    [50, 1, false],
    [59.99, 1, false],
    [60, 0, false],
    [100, 0, false],
  ] as const) {
    const g = new Guard();
    g.sample({ total: 10000, busy: 2500 });
    expect(g.sample({ total: 20000, busy: 2500 + Math.round(cpu * 100) })).toBe(hz);
    expect(g.admit).toBe(admit);
  }
});

test("near-threshold jitter restarts the eight-sample recovery window at each rate", () => {
  const g = new Guard();
  expect(g.adjust(63)).toBe(0);
  for (const [boundary, before, after] of [
    [56, 0, 1],
    [46, 1, 2],
    [36, 2, 3],
    [26, 3, 5],
  ] as const) {
    for (let i = 0; i < 7; i++) expect(g.adjust(2)).toBe(before);
    expect(g.adjust(boundary)).toBe(before);
    for (let i = 0; i < 7; i++) expect(g.adjust(boundary - 0.01)).toBe(before);
    expect(g.adjust(boundary - 0.01)).toBe(after);
    expect(g.admit).toBe(after >= 2);
  }
  expect(g.adjust(60)).toBe(0);
});
