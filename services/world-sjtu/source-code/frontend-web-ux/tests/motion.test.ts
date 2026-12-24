import { test, expect } from "bun:test";
import { motion, clearance, safePlace } from "../movement";
import type { Saved } from "../places";
const start = (): Saved => ({
  x: 0,
  y: 0,
  yaw: 0,
  pitch: 0,
  mode: "walk",
  altitude: 0,
  third: false,
});
const idle = { forward: 0, right: 0, rise: 0, turn: 0, fast: false, brake: false };

test("a camera link samples the saved floor only when the player returns", () => {
  const p = start();
  const visits: number[][] = [];
  const sim = motion(
    p,
    (x, y) => {
      visits.push([x, y]);
      return 1.25;
    },
    true,
  );
  expect(visits).toEqual([]);
  Object.assign(p, { x: -106, y: 417, yaw: -1.77 });
  sim.reset();
  expect(visits).toEqual([[-106, 417]]);
  expect(sim.feet).toBe(1.25);
  expect(sim.heading).toBe(-1.77);
});

test("standing still preserves the lakeside heading and a turn wraps at π", () => {
  for (const mode of ["walk", "bike"] as const) {
    const p = { ...start(), mode, yaw: 0.081 };
    const sim = motion(p, () => 0);
    for (let i = 0; i < 120; i++) sim.advance(1 / 60, idle);
    expect(p.yaw).toBe(0.081);
    p.yaw = Math.PI - 0.01;
    sim.advance(1 / 60, { ...idle, turn: 1 });
    expect(p.yaw).toBeCloseTo(-Math.PI + 0.02, 12);
    sim.advance(1 / 60, { ...idle, turn: -1 });
    expect(p.yaw).toBeCloseTo(Math.PI - 0.01, 12);
  }
});

test("jump from rest survives a zero-time wake, lands once and settles", () => {
  const sim = motion(start(), () => 0.125);
  sim.hop();
  expect(sim.advance(0, idle)).toBe(true);
  let high = 0,
    moving = true;
  for (let i = 0; i < 80; i++) {
    moving = sim.advance(1 / 60, idle);
    high = Math.max(high, sim.jump);
  }
  expect(high).toBeGreaterThan(0.76);
  expect(high).toBeLessThan(0.86);
  expect(sim.feet).toBe(0.125);
  expect(moving).toBe(false);
});
test("stopping keeps the odometer, a fresh arrival clears it", () => {
  const p = start(),
    sim = motion(p, () => 0);
  expect(sim.trace(3, 4, 5, 1)).toBe(true);
  sim.stop();
  expect(sim.speed).toBe(0);
  expect(sim.pace).toBeCloseTo(5, 6);
  sim.reset();
  expect(sim.pace).toBe(0);
});
test("a car stops before the far side of a narrow obstacle", () => {
  const ground = (x: number, y: number) => (y >= 6 && y <= 6.21 ? -1 : 0);
  const p = start();
  p.mode = "car";
  const sim = motion(p, ground);
  for (let i = 0; i < 60; i++) sim.advance(0.067, { ...idle, forward: 1, fast: true });
  expect(p.y).toBeGreaterThan(3.7);
  expect(p.y).toBeLessThan(4.05);
  expect(clearance(ground, p.x, p.y, p.yaw)).toBe(0);
});
test("landing near water finds shore and returns to walking", () => {
  const p = start();
  const sim = motion(p, (x, y) => (Math.hypot(x, y) < 4 ? -1 : 0.1));
  sim.takeoff();
  for (let i = 0; i < 110; i++) sim.advance(0.04, idle);
  expect(p.altitude).toBe(56);
  expect(sim.land()).toBe(true);
  for (let i = 0; i < 160; i++) sim.advance(0.04, idle);
  expect(p.mode).toBe("walk");
  expect(Math.hypot(p.x, p.y)).toBeGreaterThanOrEqual(4);
  expect(sim.feet).toBe(0.1);
  expect(safePlace(() => -1, p, false)).toBeUndefined();
});
