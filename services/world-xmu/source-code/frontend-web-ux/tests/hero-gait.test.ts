import { expect, test } from "bun:test";
import { heroGait, strideCadence } from "../src/pages/home/hero-gait";

function travel(speed: number, hz: number) {
  const motion = heroGait();
  const dt = 1 / hz;
  let frame = motion.sample({ x: 0, z: 0, yaw: 0 }, dt);
  for (let i = 1; i <= hz * 2; i++) frame = motion.sample({ x: 0, z: -i * dt * speed, yaw: 0 }, dt);
  return { motion, frame: { ...frame }, dt };
}

test("both heel strikes remain distance-locked across render rates and gait changes", () => {
  for (const speed of [0.6, 1.5, 2.8, 4.35, 6.8, 10]) {
    for (const hz of [12, 30, 60, 90, 144]) {
      const { frame } = travel(speed, hz);
      expect(frame.phase).toBeCloseTo(2 * strideCadence(speed), 6);
      expect(frame.speed).toBeCloseTo(speed, 4);
      expect(frame.jog + frame.walk + frame.sprint).toBeCloseTo(1, 9);
      expect(frame.velocityZ).toBeCloseTo(-speed, 5);
      expect(Math.abs(frame.support)).toBeLessThanOrEqual(1);
    }
  }
  expect(travel(1.5, 60).frame.walk).toBe(1);
  expect(travel(4.35, 60).frame.jog).toBe(1);
  expect(travel(10, 60).frame.sprint).toBe(1);
});

test("a blocked sprint brakes with no false footsteps and relaxes at the stopped position", () => {
  const { motion, frame, dt } = travel(10, 60);
  const pose = { x: 0, z: -20, yaw: 0 };
  const first = motion.sample(pose, dt);
  expect(first.brake).toBeGreaterThan(0);
  expect(first.phase).toBe(frame.phase);
  for (let i = 0; i < 45; i++) motion.sample(pose, dt);
  const end = motion.sample(pose, dt);
  expect(end.phase).toBe(frame.phase);
  expect(end.speed).toBe(0);
  expect(end.weight).toBe(0);
  expect(end.brake).toBeLessThan(0.01);
  expect(motion.sample({ ...pose, x: 0.035, yaw: 0.1 }, dt).launch).toBeGreaterThan(0);
});

test("turn across north takes the short arc and changing rigs or locations resets contacts", () => {
  const gait = heroGait();
  const p = { x: -460.27, z: -565.43, yaw: Math.PI - 0.01 };
  gait.sample(p, 0.02);
  const turning = gait.sample({ ...p, yaw: -Math.PI + 0.015, z: p.z + 0.04 }, 0.02);
  expect(turning.turn).toBeGreaterThan(0);
  expect(turning.turn).toBeLessThan(0.1);
  expect(turning.phase).toBeGreaterThan(0);
  expect(gait.sample({ ...p, x: 27 }, 0.02).speed).toBe(0);
  gait.reset();
  expect(gait.sample(p, 0.02).phase).toBe(0);
  expect(gait.sample(p, 1.3).weight).toBe(0);
});
