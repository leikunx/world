import { expect, test } from "bun:test";
import { AnimationMixer, Quaternion, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { greeting } from "../src/pages/home/greeting";
import { heroBalance } from "../src/pages/home/hero-balance";
import type { HeroGait } from "../src/pages/home/hero-gait";

async function pilot(character: string) {
  const file = new URL(`../public/assets/${character}.glb`, import.meta.url);
  const glb = await Bun.file(file).arrayBuffer();
  return new GLTFLoader()
    .register(() => ({ name: "unused-image", loadTexture: async () => new Texture() }))
    .parseAsync(glb, "");
}

const walking: HeroGait = {
  dt: 1 / 60,
  phase: 0,
  cadence: 1.2,
  speed: 2.15,
  velocityX: 0,
  velocityZ: -2.15,
  acceleration: 0,
  brake: 0,
  launch: 0,
  impact: 0,
  support: 0,
  turn: 0,
  weight: 1,
  walk: 1,
  jog: 0,
  sprint: 0,
};

for (const name of ["lanyu", "qingxian"]) {
  test(`${name}: walking, jogging and sprinting differ at the same grounded phase`, async () => {
    const { scene } = await pilot(name);
    const gait = heroBalance(scene)!;
    const bone = (name: string) => scene.getObjectByName(name)!;
    const position = (name: string) => bone(name).getWorldPosition(new Vector3());
    const depth = (pair: string) => position(pair + "_L").z - position(pair + "_R").z;
    const chestForward = () =>
      new Vector3(0, 1, 0).applyQuaternion(bone("Torso").getWorldQuaternion(new Quaternion())).z;
    const rightElbow = () =>
      position("Forearm_R")
        .sub(position("UpperArm_R"))
        .angleTo(position("Hand_R").sub(position("Forearm_R")));
    const snapshot = (input: HeroGait) => {
      gait.reset();
      gait.pose(input);
      return { pitch: chestForward(), flex: rightElbow(), handDepth: depth("Hand") };
    };

    const bindHip = depth("Thigh");
    const bindShoulder = depth("UpperArm");
    const walk = snapshot(walking);
    expect(walk.handDepth).toBeLessThan(-0.23);
    expect(position("Hand_R").y - position("UpperArm_R").y).toBeLessThan(-0.35);
    expect(depth("Thigh")).toBeGreaterThan(bindHip + 0.008);
    expect(depth("UpperArm")).toBeLessThan(bindShoulder - 0.02);
    expect(Math.abs(walk.pitch)).toBeLessThan(0.06);
    const backswing = snapshot({ ...walking, phase: 0.5 });
    expect(backswing.handDepth).toBeGreaterThan(0.22);
    expect(depth("Thigh")).toBeLessThan(bindHip - 0.008);
    expect(depth("UpperArm")).toBeGreaterThan(bindShoulder + 0.02);

    const jog = snapshot({ ...walking, walk: 0, jog: 1, speed: 4.35 });
    const run = snapshot({ ...walking, walk: 0, sprint: 1, speed: 11 });
    expect(jog.pitch).toBeGreaterThan(walk.pitch + 0.07);
    expect(run.pitch).toBeGreaterThan(jog.pitch + 0.07);
    expect(jog.flex).toBeGreaterThan(walk.flex + 0.48);
    expect(run.flex).toBeGreaterThan(jog.flex + 0.28);
    expect(run.handDepth).toBeLessThan(jog.handDepth - 0.1);
    const mid = snapshot({ ...walking, walk: 0, jog: 0.5, sprint: 0.5, speed: 7.68 });
    expect(mid.flex).toBeGreaterThan(jog.flex);
    expect(mid.flex).toBeLessThan(run.flex);
    expect(mid.pitch).toBeGreaterThan(jog.pitch);
    expect(mid.pitch).toBeLessThan(run.pitch);

    const launch = snapshot({ ...walking, launch: 1 });
    expect(launch.pitch).toBeGreaterThan(walk.pitch + 0.15);
    const impact = snapshot({ ...walking, impact: 1 });
    expect(impact.pitch).toBeGreaterThan(walk.pitch + 0.07);
    const stop = snapshot({ ...walking, brake: 1 });
    expect(stop.pitch).toBeLessThan(walk.pitch - 0.13);
    expect(Math.abs(stop.handDepth)).toBeLessThan(Math.abs(walk.handDepth) * 0.7);

    const bank = (turn: number, support: number) => {
      snapshot({ ...walking, phase: 0.25, turn, support });
      return position("Head").x - position("Pelvis").x;
    };
    expect(bank(1, 0)).toBeLessThan(-0.04);
    expect(bank(-1, 0)).toBeGreaterThan(0.04);
    expect(bank(0, 1)).toBeGreaterThan(0.02);
    expect(bank(0, -1)).toBeLessThan(-0.02);

    let last: Vector3 | undefined;
    for (let i = 0; i <= 120; i++) {
      const cycle = i / 120;
      snapshot({ ...walking, phase: cycle, walk: 1 - cycle, sprint: cycle });
      const hand = position("Hand_R");
      if (last) expect(hand.distanceTo(last)).toBeLessThan(0.03);
      last = hand;
    }
  });

  test(`${name}: the upper pose preserves mixer samples, attachments and greeting`, async () => {
    const asset = await pilot(name);
    const balance = heroBalance(asset.scene)!;
    const gesture = greeting(asset.scene)!;
    const mixer = new AnimationMixer(asset.scene);
    mixer.clipAction(asset.animations.find(({ name }) => name === "Idle")!).play();
    mixer.update(0.1);
    const bone = (name: string) => asset.scene.getObjectByName(name)!;
    const relevant = [
      "Pelvis",
      "Torso",
      "Head",
      "UpperArm_R",
      "Forearm_R",
      "Hand_R",
      "Pack",
      "HairBack",
      "Thigh_L",
    ];
    const locals = relevant.map((name) => {
      const b = bone(name);
      return {
        b,
        rotation: b.quaternion.clone(),
        position: b.position.clone(),
        scale: b.scale.clone(),
      };
    });
    const shoulder = bone("UpperArm_R");
    const elbow = bone("Forearm_R");
    const wrist = bone("Hand_R");
    const worldLength = (a: typeof shoulder, b: typeof shoulder) =>
      a.getWorldPosition(new Vector3()).distanceTo(b.getWorldPosition(new Vector3()));
    const upperLength = worldLength(shoulder, elbow);
    const lowerLength = worldLength(elbow, wrist);
    balance.pose({ ...walking, walk: 0, sprint: 1, turn: 0.6 });
    for (const { b, rotation, position, scale } of locals) {
      expect(b.position.equals(position)).toBe(true);
      expect(b.scale.equals(scale)).toBe(true);
      if (["Pack", "HairBack", "Thigh_L"].includes(b.name))
        expect(b.quaternion.equals(rotation)).toBe(true);
    }
    expect(worldLength(shoulder, elbow)).toBeCloseTo(upperLength, 5);
    expect(worldLength(elbow, wrist)).toBeCloseTo(lowerLength, 5);
    const drive = shoulder.quaternion.clone();
    gesture.wave(0.7);
    expect(shoulder.quaternion.angleTo(drive)).toBeGreaterThan(0.5);
    gesture.reset();
    expect(shoulder.quaternion.equals(drive)).toBe(true);
    balance.reset();
    balance.pose({ ...walking, weight: 0 });
    for (const { b, rotation } of locals) expect(b.quaternion.equals(rotation)).toBe(true);
  });
}
