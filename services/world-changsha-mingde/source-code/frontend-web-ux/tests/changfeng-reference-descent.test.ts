import { expect, test } from "bun:test";
import { AnimationMixer } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { changfengDrop } from "../src/changfeng-drop";
import type { AirPose } from "../src/flight-transition";
import { flightAttitude, referenceFallDuration } from "../src/mech-flight";

const stepPattern = [1 / 97, 1 / 41, 1 / 72, 1 / 46, 1 / 113, 1 / 52];
const physicalDuration = 2.4;
const referenceDuration = 1.2;
const fade = 0.18;

function descent(time: number): AirPose {
  return {
    phase: time < physicalDuration ? "descent" : "touchdown",
    height: 0,
    blend: 0,
    canopy: 0,
    flare: 0,
    compression: 0,
    referenceLandingTime: Math.min(time / physicalDuration, 1) * referenceDuration,
    referenceLandingDuration: referenceDuration,
  };
}

test("Changfeng retimes the real Drop and Hover fade while preserving the physical Idle fade", async () => {
  const bytes = await Bun.file(
    new URL("../src/assets/changfeng.glb", import.meta.url),
  ).arrayBuffer();
  const { scene, animations } = await new GLTFLoader().parseAsync(bytes, "");
  const mixer = new AnimationMixer(scene);
  const clip = (name: string, rate: number) =>
    mixer.clipAction(animations.find((entry) => entry.name === name)!).setEffectiveTimeScale(rate);
  const hover = clip("Hover", 0.79).play();
  const drop = clip("Drop", 0.79);
  const idle = clip("Idle", 0.35);
  const controller = changfengDrop(bytes, scene);
  let now = 0;
  let before = 0;
  let contactSample: number | undefined;
  let lastClock = 0;
  let faded = 0;
  let firstIdleStep = 0;
  hover.fadeOut(fade);
  drop.fadeIn(fade).play();
  for (let frame = 0; now < physicalDuration + fade + Math.max(...stepPattern); frame++) {
    const dt = stepPattern[frame % stepPattern.length]!;
    before = now;
    now += dt;
    if (now >= referenceDuration) contactSample ??= now;
    const pose = descent(now);
    if (before < physicalDuration && now >= physicalDuration) {
      firstIdleStep = dt;
      drop.fadeOut(fade);
      idle.fadeIn(fade).play();
    }
    controller.restore();
    const clock = controller.mixerTime(pose, now);
    mixer.update(clock - lastClock);
    lastClock = clock;
    controller.apply(pose, pose.phase === "descent" ? "Drop" : "Idle", now);
    if (pose.phase === "descent") {
      const fraction = now / physicalDuration;
      expect(controller.phase).toBeCloseTo(fraction * referenceDuration * 0.79, 11);
      expect(drop.time).toBeCloseTo(fraction * referenceDuration * 0.79, 11);
      expect(drop.getEffectiveWeight()).toBeCloseTo(
        Math.min(1, (fraction * referenceDuration) / fade),
        6,
      );
    } else {
      faded += dt;
      expect(idle.time).toBeCloseTo(faded * 0.35, 11);
      expect(idle.getEffectiveWeight()).toBeCloseTo(Math.min(1, faded / fade), 6);
      if (faded < fade) {
        expect(controller.phase).toBeCloseTo(
          ((contactSample! + faded - firstIdleStep) * 0.79) % 1,
          11,
        );
      } else expect(controller.phase).toBeUndefined();
    }
  }
  controller.restore();
  const resumed = controller.mixerTime(undefined, now + 0.02);
  controller.apply(undefined, "Hover", now + 0.02);
  expect(resumed - lastClock).toBeCloseTo(0.02, 11);
  expect(controller.phase).toBeUndefined();
});

test("normalized pitch follows live stick changes and keeps local steering on physical time", () => {
  const actual = flightAttitude();
  const local = flightAttitude();
  const reference = flightAttitude();
  const localClearance = 12;
  const refHeight = (time: number) => 7.5 * time + 0.5 * 9.81 * time ** 2;
  const refClearance = refHeight(referenceDuration);
  expect(referenceFallDuration(refClearance)).toBeCloseTo(referenceDuration, 14);
  actual.reset(localClearance);
  local.reset(localClearance);
  reference.reset(refClearance);
  let time = 0;
  let yaw = 0;
  for (let frame = 0; time < physicalDuration - Math.max(...stepPattern); frame++) {
    const step = stepPattern[frame % stepPattern.length]!;
    time += step;
    const u = time / physicalDuration;
    const refTime = u * referenceDuration;
    const height = localClearance * (1 - u * u * (6 + u * (-8 + 3 * u)));
    const view = u < 0.57 ? 1 : -0.45;
    const axes = { right: u < 0.43 ? 0.75 : -0.6, forward: u < 0.6 ? 0.65 : -0.7, boost: false };
    const physical = [step, yaw, view, height, 0, axes, true, height] as const;
    const expectedYaw = local.advance(...physical, 0, undefined, refClearance);
    yaw = actual.advance(...physical, 0, undefined, refClearance, refTime);
    const gap = refClearance - refHeight(refTime);
    reference.advance(
      (step * referenceDuration) / physicalDuration,
      0,
      view,
      gap,
      0,
      axes,
      true,
      gap,
    );
    expect([yaw, actual.right, actual.forward, actual.attitude.clearance]).toEqual([
      expectedYaw,
      local.right,
      local.forward,
      height,
    ]);
    expect(actual.attitude.tilt).toBeCloseTo(reference.attitude.tilt, 11);
  }
  actual.reset(0);
  expect(actual.attitude.tilt).toBe(0);
});
