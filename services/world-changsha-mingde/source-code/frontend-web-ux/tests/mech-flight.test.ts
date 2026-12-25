import { expect, test } from "bun:test";
import { initial, move } from "../src/navigation";
import { flightAttitude } from "../src/mech-flight";

// Values sampled from Siming e1446075f Game.tick at each refresh rate. Start at the
// running track with view and pilot aligned at 0. The school's own movement
// speed is independent of the angular response and camera azimuth.
// 30 Hz rounds half frames up. Siming integrates descent with a 1/60 s
// upper bound, so the 120 Hz trajectory also has its own reference.
for (const [hz, left, back, diagonal, boostYaw, dropTilt, bank, tilt, reverse] of [
  [
    30, -1.551686087, -3.117751088, -5.46209713, -6.274063841, -0.064299066, 0.69908103,
    0.052483134, -0.674036414,
  ],
  [
    60, -1.548593395, -3.113838824, -5.456253103, -6.27399892, -0.062507607, 0.698996263,
    0.052453974, -0.674038407,
  ],
  [
    120, -1.548593395, -3.113838824, -5.456253103, -6.27399892, -0.062060425, 0.698971025,
    0.052177909, -0.674039001,
  ],
] as const) {
  test(
    "Changfeng follows the Siming pilot during climb, strafe and descent at " + hz + " Hz",
    () => {
      const pilot = flightAttitude();
      let yaw = 0,
        height = 61;
      const st = { ...initial(), x: -106.6, z: -64.2, altitude: height, flying: true, yaw };
      pilot.reset(height);
      function step(
        seconds: number,
        right = 0,
        forward = 0,
        climb = 0,
        boost = false,
        falling = false,
      ) {
        const count = Math.round(seconds * hz);
        for (let n = 0; n < count; n++) {
          const lift = falling ? 0 : Math.sign(climb);
          const { x, z } = st;
          if (falling) height += climb / hz;
          else {
            move(st, 1 / hz, forward, right, lift, boost);
            height = st.altitude;
          }
          yaw = pilot.advance(
            1 / hz,
            yaw,
            0,
            height,
            Math.hypot(st.x - x, st.z - z) * hz,
            { forward, right, boost, lift },
            falling,
            falling ? height : Infinity,
          );
        }
      }
      step(0.4);
      step(0.5, 0, 0, 1);
      expect(pilot.attitude.tilt).toBeCloseTo(0.163939915, 7);
      expect(pilot.attitude.throttle).toBeCloseTo(1.87 / 86, 9);
      expect([st.x, st.z]).toEqual([-106.6, -64.2]);
      step(0.4);
      expect(pilot.attitude.tilt).toBeCloseTo(0.012176404, 7);
      step(0.4, 0, 0, -1);
      expect(pilot.attitude.tilt).toBeCloseTo(-0.156981007, 7);
      step(0.6, 1);
      expect(yaw).toBeCloseTo(1.563701698, 7);
      expect(pilot.attitude.throttle).toBeCloseTo(26 / 86, 8);
      const held = yaw;
      step(0.4);
      expect(yaw).toBe(held);
      step(0.55, -1);
      expect(yaw).toBeCloseTo(left, 7);
      step(0.45, 0, -1);
      expect(yaw).toBeCloseTo(back, 7);
      step(0.45, 1, 1);
      expect(yaw).toBeCloseTo(diagonal, 7);
      step(0.5, 0, 1, 0, true);
      expect(yaw).toBeCloseTo(boostYaw, 7);
      expect(pilot.boosted).toBeTrue();
      expect(pilot.attitude.throttle).toBeCloseTo(1, 10);
      step(0.1);
      step(0.25, 0, 1);
      step(0.6);
      step(0.75, 0, 0, -4, false, true);
      expect(pilot.attitude.tilt).toBeCloseTo(dropTilt, 7);
      step(0.6, 1, -1, -4, false, true);
      expect(pilot.right).toBeCloseTo(bank, 7);
      expect(pilot.attitude.tilt).toBeCloseTo(tilt, 7);
      step(0.5, -1, 1, -4, true, true);
      expect(pilot.right).toBeCloseTo(reverse, 7);
      expect(pilot.forward).toBeCloseTo(-reverse, 7);
      step(0.5, -1, 1, -4, true, true);
      expect(pilot.right).toBeLessThan(-0.68);
      expect(pilot.forward).toBeGreaterThan(0.68);
      expect(pilot.attitude.tilt).toBeLessThan(-0.2);
      expect(pilot.boosted).toBeFalse();
      expect(pilot.attitude.throttle).toBe(0);
      expect(pilot.attitude.falling).toBeTrue();
      pilot.reset();
      expect([pilot.right, pilot.forward, pilot.attitude.tilt, pilot.settling]).toEqual([
        0,
        0,
        0,
        false,
      ]);
    },
  );
}
test("a restored flying save has no phantom climb, orbiting does not steer, and the shortest turn crosses π", () => {
  const a = flightAttitude();
  const fixed = Math.PI - 0.02;
  let yaw = a.advance(0.1, fixed, 1, 74, 0);
  expect([yaw, a.attitude.tilt]).toEqual([fixed, 0]);
  yaw = a.advance(0.1, yaw, -Math.PI + 0.02, 74, 19, { forward: 1, right: 0, boost: false });
  expect(yaw).toBeGreaterThan(fixed);
  expect(yaw).toBeLessThan(fixed + 0.04);
  a.advance(0.1, yaw, 0, 76, 0);
  expect(a.settling).toBeTrue();
  for (let i = 0; i < 15; i++) a.advance(0.1, yaw, 0, 76, 0);
  expect(a.settling).toBeFalse();
});

test("powered lift eases at the ceiling and a partial stick has Siming jet speed", () => {
  const a = flightAttitude();
  a.reset(126.25);
  const axes = { forward: 0, right: 0, boost: true, lift: 1 };
  for (let i = 1; i <= 15; i++) a.advance(1 / 60, 0, 0, 126.25 + i / 4, 0, axes);
  expect(a.attitude.tilt).toBeCloseTo(0.168535436, 7);
  expect(a.attitude.throttle).toBeCloseTo(2.6 / 86, 9);
  for (let i = 0; i < 60; i++) a.advance(1 / 60, 0, 0, 130, 0, axes);
  expect(a.attitude.tilt).toBeLessThan(0.0005);
  expect(a.attitude.throttle).toBe(0);
  a.advance(1 / 60, 0, 0, 130, 0.13 * 19, { right: 0.13, forward: 0, boost: false });
  expect(a.attitude.throttle).toBeCloseTo(3.38 / 86, 8);
  a.advance(1 / 60, 0, 0, 130, 0.06 * 35.15, { right: 0, forward: 0.06, boost: true });
  expect(a.attitude.throttle).toBeCloseTo(5.16 / 86, 8);
  expect(a.boosted).toBeFalse();
});
