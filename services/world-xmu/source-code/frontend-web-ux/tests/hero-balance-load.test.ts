import { expect, test } from "bun:test";
import { AnimationMixer, Euler, Quaternion, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { heroBalance } from "../src/pages/home/hero-balance";
import type { HeroGait } from "../src/pages/home/hero-gait";

const walk: HeroGait = {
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

async function pilot(character: string) {
  const file = new URL(`../public/assets/${character}.glb`, import.meta.url);
  const { scene, animations } = await new GLTFLoader()
    .register(() => ({ name: "unused-image", loadTexture: async () => new Texture() }))
    .parseAsync(await Bun.file(file).arrayBuffer(), "");
  const balance = heroBalance(scene)!;
  const hand = (side: string) => scene.getObjectByName(`Hand_${side}`)!;
  const shoulder = (side: string) => scene.getObjectByName(`UpperArm_${side}`)!;
  const hip = scene.getObjectByName("Pelvis")!;
  const chest = scene.getObjectByName("Torso")!;
  const snapshot = () => {
    const left = hand("L").getWorldPosition(new Vector3());
    const right = hand("R").getWorldPosition(new Vector3());
    const up = new Vector3(0, 1, 0).applyQuaternion(chest.getWorldQuaternion(new Quaternion()));
    return {
      pitch: Math.atan2(up.z, up.y),
      swing: left.z - right.z,
      width:
        left.x -
        right.x -
        (shoulder("L").getWorldPosition(new Vector3()).x -
          shoulder("R").getWorldPosition(new Vector3()).x),
      hipYaw: new Euler().setFromQuaternion(hip.quaternion, "YXZ").y,
      shoulderYaw: new Euler().setFromQuaternion(chest.quaternion, "YXZ").y,
    };
  };
  return { scene, animations, balance, hip, chest, hand, snapshot };
}

for (const name of ["lanyu", "zhiqing"]) {
  test(`${name} pitches into rising treads, checks descent and braces the outside of a turn`, async () => {
    const { balance, snapshot } = await pilot(name);
    const pose = (frame: Partial<HeroGait>) => {
      balance.reset();
      balance.pose({ ...walk, ...frame });
      return snapshot();
    };
    const level = pose({});
    const climbing = pose({ grade: 0.8 });
    const descending = pose({ grade: -0.8 });
    expect(climbing.pitch - level.pitch).toBeGreaterThan(0.095);
    expect(level.pitch - descending.pitch).toBeGreaterThan(0.055);
    expect(climbing.swing).toBeLessThan(level.swing - 0.06);
    expect(pose({ grade: 0.8, phase: 0.5 }).swing).toBeGreaterThan(0.3);
    expect(descending.width - level.width).toBeGreaterThan(0.037);

    const straight = pose({ phase: 0.25 });
    for (const turn of [-0.9, 0.9]) {
      const pivot = pose({ phase: 0.25, turn });
      expect((pivot.hipYaw - straight.hipYaw) * Math.sign(turn)).toBeLessThan(-0.075);
      expect((pivot.shoulderYaw - straight.shoulderYaw) * Math.sign(turn)).toBeGreaterThan(0.075);
      expect(pivot.width).toBeGreaterThan(straight.width + 0.041);
    }
    const sprint = { walk: 0, sprint: 1, speed: 10, turn: 0.75 };
    const running = pose(sprint);
    const reversing = pose({ ...sprint, reversal: 1 });
    expect(reversing.pitch).toBeLessThan(running.pitch - 0.075);
    expect(Math.abs(reversing.swing)).toBeLessThan(Math.abs(running.swing) * 0.72);
  });

  test(`${name} eases into relaxed idle and restores the loaded rig for riding`, async () => {
    const { scene, animations, balance, hip, chest, hand, snapshot } = await pilot(name);
    const mixer = new AnimationMixer(scene);
    const idle = mixer.clipAction(animations.find(({ name }) => name === "Idle")!).play();
    mixer.update(0.37);
    const reference = snapshot();
    const torso = [hip, chest].map((bone) => bone.quaternion.clone());
    balance.pose({ ...walk, phase: 0.25, speed: 0, weight: 0 });
    expect(snapshot().width).toBeLessThan(reference.width - 0.04);
    expect(hip.quaternion.equals(torso[0]!)).toBe(true);
    expect(chest.quaternion.equals(torso[1]!)).toBe(true);
    const relaxed = hand("R").getWorldPosition(new Vector3());
    balance.reset();

    const handPosition = new Vector3();
    let previous: Vector3 | undefined;
    for (let i = 0; i <= 48; i++) {
      const amount = 1 - i / 48;
      balance.pose({
        ...walk,
        phase: 0.25 + 0.17 * (1 - amount * amount),
        speed: walk.speed * amount ** 2,
        weight: amount ** 2,
        brake: 0.72 * Math.sin(Math.PI * amount),
      });
      hand("R").getWorldPosition(handPosition);
      if (previous) expect(handPosition.distanceTo(previous)).toBeLessThan(0.04);
      (previous ??= new Vector3()).copy(handPosition);
      balance.reset();
    }
    expect(handPosition.distanceTo(relaxed)).toBeLessThan(0.001);
    expect(snapshot().width).toBeCloseTo(reference.width, 6);

    const bike = animations.find(({ name }) => name === "Bike")!;
    const clean = await pilot(name);
    const rideOnly = new AnimationMixer(clean.scene);
    rideOnly.clipAction(bike).play();
    rideOnly.update(0.3);
    // Match the ground-to-bike frame order: remove the override before sampling.
    balance.pose({ ...walk, speed: 0, weight: 0 });
    balance.reset();
    idle.stop();
    mixer.clipAction(bike).play();
    mixer.update(0.3);
    for (const side of ["L", "R"])
      expect(hand(side).quaternion.angleTo(clean.hand(side).quaternion)).toBeLessThan(1e-6);
  });
}
