import { expect, test } from "bun:test";
import { track } from "../src/fixtures";
import { flightPath } from "../src/flight-transition";
import { airBase, initial, landOrFly, move, surface } from "../src/navigation";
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

for (const hz of [30, 60, 120]) {
  test(`Changfeng reserves clearance for leveling while keeping steering at ${hz} Hz`, () => {
    const [x, z] = track;
    const floor = surface(x, z);
    const st = { ...initial(), x, z, altitude: 11, flying: true };
    const target = { ...st };
    expect(landOrFly(target)).toBeTrue();
    const path = flightPath(st, target);
    const pilot = flightAttitude();
    const reference = flightAttitude();
    const start = path.advance(0);
    pilot.reset(start.height);
    reference.reset(start.height);
    const dt = 1 / hz;
    let yaw = st.yaw;
    let checkedFlare = false;
    let contact = 0;
    for (let i = 1; i <= 3 * hz; i++) {
      const pose = path.advance(dt);
      if (pose.phase === "touchdown") {
        contact = i * dt;
        expect(pose.height).toBe(floor);
        expect(Math.abs(pilot.attitude.tilt)).toBeLessThan(0.0003);
        break;
      }
      const gap = pose.height - floor;
      const axes = { right: 0.7, forward: 0.65, boost: false };
      const expectedYaw = reference.advance(dt, yaw, 0.5, pose.height, 0, axes, true, gap);
      yaw = pilot.advance(dt, yaw, 0.5, pose.height, 0, axes, true, gap, pose.flare);
      expect([yaw, pilot.right, pilot.forward]).toEqual([
        expectedYaw,
        reference.right,
        reference.forward,
      ]);
      if (pose.flare === 0 && !checkedFlare)
        expect(pilot.attitude.tilt).toBe(reference.attitude.tilt);
      if (pose.flare >= 0.9) {
        checkedFlare = true;
        expect(Math.abs(pilot.attitude.tilt)).toBeLessThan(Math.abs(reference.attitude.tilt) / 2);
      }
    }
    expect(checkedFlare).toBeTrue();
    expect(contact).toBeGreaterThanOrEqual(2);
    expect(contact).toBeLessThanOrEqual(3);
    expect([st.x, st.z, st.altitude, st.flying]).toEqual([x, z, 0, false]);
  });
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

for (const [hz, tiltAtThreeMetres, tiltAtOneMetre] of [
  [30, -0.07645827, -0.03575755],
  [60, -0.07643882, -0.03573899],
  [120, -0.07748705, -0.03630905],
] as const) {
  test(`Changfeng levels before contact and follows a changed heading at ${hz} Hz`, () => {
    const [x, z] = track;
    const floor = surface(x, z);
    const st = { ...initial(), x, z, altitude: 35, flying: true, yaw: Math.PI - 0.02 };
    const target = { ...st };
    expect(landOrFly(target)).toBeTrue();
    const path = flightPath(st, target);
    const pilot = flightAttitude();
    pilot.reset(airBase + st.altitude);
    let yaw = st.yaw;
    let clearance = Infinity;
    let contact = 0;

    // Reference from Siming's fall speed and attitude integration sampled
    // against Mingde's safe vertical path over the sunken running track.
    for (let i = 1; i <= 4 * hz; i++) {
      const seconds = i / hz;
      const pose = path.advance(1 / hz);
      if (pose.phase === "touchdown") {
        contact = seconds;
        expect(pose.height).toBe(floor);
        expect(clearance).toBeLessThan(0.001);
        expect(Math.abs(pilot.attitude.tilt)).toBeLessThan(0.002);
        expect(Math.abs(pilot.right)).toBeLessThan(0.015);
        expect(Math.abs(yaw - (Math.PI - 0.48))).toBeLessThan(0.009);
        break;
      }

      const turningBack = seconds > 1.5;
      const view = turningBack ? Math.PI - 0.48 : -Math.PI + 0.1;
      const stick = turningBack
        ? { forward: 0.6, right: -1, boost: false }
        : { forward: 1, right: 0.65, boost: false };
      clearance = pose.height - floor;
      yaw = pilot.advance(1 / hz, yaw, view, pose.height, 0, stick, true, clearance);

      if (seconds === 1.5) {
        expect(yaw).toBeGreaterThan(Math.PI);
        expect(pilot.right).toBeGreaterThan(0.54);
      }
      if (seconds === 1.8) {
        expect(clearance).toBeCloseTo(3.196, 3);
        expect(pilot.attitude.tilt).toBeCloseTo(tiltAtThreeMetres, 5);
        expect(pilot.right).toBeLessThan(-0.7);
        expect(yaw).toBeCloseTo(2.836196, 5);
      }
      if (seconds === 2) {
        expect(clearance).toBeCloseTo(1.401, 3);
        expect(pilot.attitude.tilt).toBeCloseTo(tiltAtOneMetre, 5);
      }
    }

    const expectedContact = 2.5737338303;
    expect(contact).toBeGreaterThanOrEqual(expectedContact);
    expect(contact - expectedContact).toBeLessThan(1 / hz);
    expect([st.x, st.z, st.altitude, st.flying]).toEqual([x, z, 0, false]);
  });
}

for (const altitude of [11, 35, 130]) {
  test(`Changfeng's powered approach settles continuously from ${altitude} m`, () => {
    const [x, z] = track;
    const floor = surface(x, z);
    const st = { ...initial(), x, z, altitude, flying: true };
    const target = { ...st };
    expect(landOrFly(target)).toBeTrue();
    const path = flightPath(st, target, undefined, true);
    const pilot = flightAttitude();
    const start = path.advance(0);
    const dt = 1 / 60;
    pilot.reset(start.height);
    let contact = 0,
      tilt = 0,
      minimumTilt = 0;
    for (let i = 1; i <= 3 / dt; i++) {
      const pose = path.advance(dt);
      if (pose.phase === "touchdown") {
        contact = i * dt;
        expect(pose.height).toBe(floor);
        expect(Math.abs(tilt)).toBeLessThan(0.003);
        break;
      }
      const stick = { right: 0, forward: 0, boost: false };
      pilot.advance(
        dt,
        0,
        0,
        pose.height,
        0,
        stick,
        true,
        pose.height - floor,
        pose.flare,
        pose.launchClimb,
        pose.referenceLandingGap,
      );
      const nextTilt = pilot.attitude.tilt;
      expect(nextTilt).toBeLessThanOrEqual(0);
      expect(Math.abs(tilt - nextTilt)).toBeLessThan(0.01);
      expect([st.x, st.z]).toEqual([x, z]);
      minimumTilt = Math.min(minimumTilt, nextTilt);
      tilt = nextTilt;
    }
    expect(minimumTilt).toBeLessThan(-0.015);
    expect(contact).toBeGreaterThanOrEqual(2);
    expect(contact).toBeLessThanOrEqual(3);
    expect([st.altitude, st.flying]).toEqual([0, false]);
  });
}
