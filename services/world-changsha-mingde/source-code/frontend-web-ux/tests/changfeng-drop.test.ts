import { expect, test } from "bun:test";
import { AnimationMixer, Quaternion } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { changfengDrop } from "../src/changfeng-drop";
import type { AirPose } from "../src/flight-transition";

const bytes = await Bun.file(new URL("../src/assets/changfeng.glb", import.meta.url)).arrayBuffer();
const fade = 0.18;
const referenceDuration = 1.2;

async function rig() {
  const { scene, animations } = await new GLTFLoader().parseAsync(bytes, "");
  const mixer = new AnimationMixer(scene);
  const action = (name: string, rate: number) =>
    mixer.clipAction(animations.find((clip) => clip.name === name)!).setEffectiveTimeScale(rate);
  const hover = action("Hover", 0.79).play();
  const drop = action("Drop", 0.79);
  const idle = action("Idle", 0.35);
  const sash = scene.getObjectByName("Sash1_L")!;
  const boot = scene.getObjectByName("Boot_L")!;
  const start = () => {
    hover.fadeOut(fade);
    drop.reset().fadeIn(fade).play();
  };
  const touch = () => {
    drop.fadeOut(fade);
    idle.reset().fadeIn(fade).play();
  };
  return { scene, mixer, drop, idle, sash, boot, start, touch };
}

function descent(time: number, duration: number): AirPose {
  return {
    phase: time < duration ? "descent" : "touchdown",
    height: 0,
    blend: 0,
    canopy: 0,
    flare: 0,
    compression: 0,
    referenceLandingDuration: referenceDuration,
    landingTimeRemaining: Math.max(0, duration - time),
    referenceLandingTime: (Math.min(time, duration) / duration) * referenceDuration,
  };
}

for (const hz of [30, 60, 120]) {
  test(`the reference Drop phase continues through the native ${hz} Hz Idle fade`, async () => {
    const actual = await rig();
    const reference = await rig();
    const step = 1 / hz;
    const lastApproach = Math.round(2.4 * hz) - 1;
    const referenceTouch = Math.round(referenceDuration * hz);
    const retime = changfengDrop(bytes, actual.scene);
    const before = new Quaternion();
    const native = new Quaternion();
    let sashStep = 0;
    actual.start();
    reference.start();

    for (let frame = 1; frame <= lastApproach + 1 + Math.ceil(fade * hz) + 2; frame++) {
      before.copy(actual.sash.quaternion);
      retime.restore();
      if (frame === lastApproach + 1) actual.touch();
      actual.mixer.update(step);
      native.copy(actual.sash.quaternion);
      const boot = actual.boot.quaternion.toArray();
      const time = frame * step;
      const pose = descent(frame / hz, 2.4);
      retime.apply(pose, pose.phase === "descent" ? "Drop" : "Idle", time);
      expect(actual.boot.quaternion.toArray()).toEqual(boot);
      if (frame < referenceTouch) {
        expect(retime.phase).toBeUndefined();
        reference.mixer.update(step);
        expect(actual.sash.quaternion.toArray()).toEqual(reference.sash.quaternion.toArray());
      }
      if (frame >= lastApproach + 1) {
        if (frame === lastApproach + 1) reference.touch();
        reference.mixer.update(step);
        expect(actual.idle.time).toBe(reference.idle.time);
        expect(actual.idle.getEffectiveWeight()).toBeCloseTo(
          reference.idle.getEffectiveWeight(),
          5,
        );
        expect(actual.sash.quaternion.angleTo(reference.sash.quaternion)).toBeLessThan(0.001);
      }
      if (frame >= lastApproach) {
        sashStep = Math.max(sashStep, actual.sash.quaternion.angleTo(before));
      }
      if (frame === lastApproach + 1) {
        expect(retime.phase).toBeCloseTo((referenceDuration * 0.79) % 1, 8);
        retime.restore();
        expect(actual.sash.quaternion.toArray()).toEqual(native.toArray());
      }
    }
    expect(sashStep).toBeLessThan(0.25);
    expect(retime.phase).toBeUndefined();
  });
}

test("irregular steps keep the first sampled reference contact phase through the fade", async () => {
  const actual = await rig();
  const reference = await rig();
  const retime = changfengDrop(bytes, actual.scene);
  const steps = [1 / 97, 1 / 33, 1 / 48, 1 / 86, 1 / 113, 1 / 41, 1 / 60];
  const duration = 2.367;
  let time = 0;
  let fadeElapsed = 0;
  let referenceSample: number | undefined;
  let previousPhase: number | undefined;
  actual.start();
  reference.start();

  for (let frame = 0; time < duration + fade + Math.max(...steps); frame++) {
    const step = steps[frame % steps.length]!;
    const previousTime = time;
    time += step;
    const touch = previousTime < duration && time >= duration;
    const pose = descent(time, duration);
    retime.restore();
    if (touch) actual.touch();
    actual.mixer.update(step);
    const native = actual.sash.quaternion.toArray();
    retime.apply(pose, pose.phase === "descent" ? "Drop" : "Idle", time);

    if (referenceSample === undefined) {
      if (time >= referenceDuration) reference.touch();
      reference.mixer.update(step);
      expect(actual.sash.quaternion.toArray()).toEqual(native);
      if (time >= referenceDuration) referenceSample = reference.drop.time;
    }
    if (touch) {
      expect(referenceSample).toBeDefined();
      expect(referenceSample).not.toBeCloseTo(referenceDuration * 0.79, 4);
      expect(retime.phase).toBeCloseTo(referenceSample!, 10);
      fadeElapsed = step;
    } else if (time >= duration) {
      fadeElapsed += step;
      reference.mixer.update(step);
      if (fadeElapsed < fade) expect(retime.phase).toBeCloseTo(reference.drop.time, 10);
    }
    if (previousPhase !== undefined && retime.phase !== undefined) {
      const advance = (retime.phase - previousPhase + 1) % 1;
      expect(advance).toBeLessThanOrEqual(2.5 * step * 0.79 + 1e-8);
    }
    previousPhase = retime.phase;
  }
  expect(retime.phase).toBeUndefined();
});

test("a short drop keeps the native loop length", async () => {
  const actual = await rig();
  const retime = changfengDrop(bytes, actual.scene);
  actual.start();
  const step = 1 / 60;
  for (let frame = 1; frame < 90; frame++) {
    retime.restore();
    actual.mixer.update(step);
    const time = frame * step;
    const before = actual.sash.quaternion.toArray();
    retime.apply(descent(time, 1.5), "Drop", time);
    expect(actual.sash.quaternion.toArray()).toEqual(before);
  }
});

test("an interrupted descent restores the mixer and clears its phase", async () => {
  const actual = await rig();
  const retime = changfengDrop(bytes, actual.scene);
  actual.start();
  const step = 1 / 60;
  for (let frame = 1; frame <= 108; frame++) {
    retime.restore();
    actual.mixer.update(step);
    const time = frame * step;
    const native = actual.sash.quaternion.toArray();
    retime.apply(descent(time, 2.4), "Drop", time);
    if (frame === 108) {
      expect(retime.phase).toBeNumber();
      expect(actual.sash.quaternion.toArray()).not.toEqual(native);
      retime.restore();
      retime.apply(undefined, "Hover", time + step);
      expect(actual.sash.quaternion.toArray()).toEqual(native);
      expect(retime.phase).toBeUndefined();
    }
  }
});
