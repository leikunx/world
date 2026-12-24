import { expect, test } from "bun:test";
import { airspeed, approachFrom, climbRate, Descent, landingGround } from "../flight";
import { eyeLevel } from "../places";

const flat = () => 0;
const start = () => ({ x: 0, z: 0, yaw: 0 });

test("Siming's two flight speeds and lift controls", () => {
  expect([airspeed(false), airspeed(true)]).toEqual([26, 86]);
  expect([climbRate(false), climbRate(true)]).toEqual([17, 60]);
});

test("settle into a flare before touching down without a last-frame drop", () => {
  for (const height of [8, 84, 220]) {
    const times: number[] = [];
    for (const dt of [1 / 30, 1 / 60, 0.08]) {
      const p = start();
      const s = new Descent(p, approachFrom(p, height, flat, flat)!, height, flat, flat);
      let time = 0,
        peak = 0,
        touchdown = 0;
      while (!s.landed && time < 20) {
        const before = s.eye;
        s.advance(p, dt, 0, 0);
        if (s.landed) touchdown = (before - s.eye) / dt;
        expect(s.eye).toBeLessThanOrEqual(before);
        expect(s.eye).toBeGreaterThanOrEqual(eyeLevel);
        peak = Math.max(s.sink, peak);
        time += dt;
      }
      times.push(time);
      expect(s.open).toBe(1);
      expect(s.landed).toBe(true);
      expect(s.eye).toBe(eyeLevel);
      expect(peak).toBeLessThanOrEqual(36);
      expect(peak).toBeGreaterThan(4);
      expect(touchdown).toBeLessThan(1.35);
      expect(p).toEqual(start());
    }
    expect(Math.max(...times) - Math.min(...times)).toBeLessThan(0.09);
  }
});

test("steering uses camera-relative axes and respects the shore and roofs", () => {
  const ground = (x: number) => (x < 4 ? 0 : null);
  const roof = (_: number, z: number) => (z < -5 ? 21 : 0);
  const p = start();
  const s = new Descent(p, approachFrom(p, 84, ground, roof)!, 84, ground, roof);
  for (let i = 0; i < 80; i++) {
    s.advance(p, 1 / 30, 1, 1);
    expect(s.moved * 30).toBeLessThanOrEqual(6.801);
  }
  expect(p.x).toBeGreaterThan(3.8);
  expect(p.x).toBeLessThan(4);
  p.yaw = Math.PI / 2;
  for (let i = 0; i < 40; i++) s.advance(p, 1 / 30, 0, -1);
  expect(p.x).toBeLessThan(0);
  expect(p.z).toBeGreaterThanOrEqual(-5);
  expect(landingGround(p.x, p.z, ground, roof)).toBe(0);
});

test("from an obstruction, cross at a safe clearance and only then touch down", () => {
  for (const mask of [0, 25]) {
    const ground = (x: number, z: number) => (Math.hypot(x, z) < 22 ? null : 2);
    const roof = (x: number, z: number) => ground(x, z) ?? mask;
    const p = start();
    const target = approachFrom(p, 31, ground, roof)!;
    const s = new Descent(p, target, 31, ground, roof);
    expect(s.guiding).toBe(true);
    for (let i = 0; i < 600 && !s.landed; i++) {
      s.advance(p, 1 / 60, 0, 0);
      if (s.guiding) expect(s.eye).toBeGreaterThanOrEqual(mask + 2.4);
    }
    expect(s.landed).toBe(true);
    expect(ground(p.x, p.z)).toBe(2);
    expect(s.eye).toBeCloseTo(2 + eyeLevel);
  }
  expect(
    approachFrom(
      start(),
      84,
      () => null,
      () => Infinity,
    ),
  ).toBeUndefined();
  expect(
    approachFrom(
      start(),
      28,
      (x, z) => (Math.hypot(x, z) > 8 ? 0 : null),
      (x, z) => (Math.abs(Math.hypot(x, z) - 3) < 0.8 ? 40 : 0),
    ),
  ).toBeUndefined();
});

test("resume the actual descent without losing momentum or skipping the flare", () => {
  const p = start();
  const a = new Descent(p, approachFrom(p, 84, flat, flat)!, 84, flat, flat);
  for (const dt of [0.3, 1.4, 1.9, 1.4]) {
    a.advance(p, dt, 0, 0);
    const resumed = new Descent(p, approachFrom(p, a.eye, flat, flat)!, a.eye, flat, flat, {
      open: a.open,
      sink: a.sink,
    });
    a.advance(p, 1 / 30, 0, 0);
    resumed.advance(p, 1 / 30, 0, 0);
    expect(resumed.open).toBeCloseTo(a.open, 5);
    expect(resumed.eye).toBeCloseTo(a.eye, 5);
    expect(resumed.sink).toBeCloseTo(a.sink, 5);
  }
});
