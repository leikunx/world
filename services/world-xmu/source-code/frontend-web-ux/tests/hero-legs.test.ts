import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { heroLegs, type FootGround } from "../src/pages/home/hero-legs";
import { heroBalance } from "../src/pages/home/hero-balance";
import { heroGait, type HeroGait } from "../src/pages/home/hero-gait";

const dt = 1 / 60;
const flat = () => 0;
const ramp = (x: number, z: number) => 0.11 * x + 0.17 * z;
const steps = (_: number, z: number) => Math.max(0, Math.floor((z - 1) / 0.31) * 0.16);
const neutral: HeroGait = {
  dt,
  phase: 0,
  cadence: 0,
  speed: 0,
  velocityX: 0,
  velocityZ: 0,
  acceleration: 0,
  brake: 0,
  launch: 0,
  impact: 0,
  support: 0,
  turn: 0,
  weight: 0,
  walk: 1,
  jog: 0,
  sprint: 0,
};

async function pilot(character: string) {
  const file = new URL(`../public/assets/${character}.glb`, import.meta.url);
  const { scene, animations } = await new GLTFLoader()
    .register(() => ({ name: "unused-image", loadTexture: async () => new T.Texture() }))
    .parseAsync(await Bun.file(file).arrayBuffer(), "");
  const legs = heroLegs(scene)!;
  const pelvis = scene.getObjectByName("Pelvis")!;
  const point = new T.Vector3();
  const feet = ["L", "R"].map((side) => {
    const thigh = scene.getObjectByName("Thigh_" + side)!;
    const knee = scene.getObjectByName("Shin_" + side)!;
    const boot = scene.getObjectByName("Boot_" + side)!;
    const sole = new T.Vector3();
    const forward = boot.getWorldPosition(sole).y > 0.12 ? 0.043 : 0.041;
    const rest = boot
      .getWorldPosition(sole)
      .add(new T.Vector3(side === "L" ? 0.004 : -0.004, -sole.y, forward));
    const centre = boot.worldToLocal(rest);
    const samples: [T.SkinnedMesh, number][] = [];
    scene.traverse((node) => {
      if (!(node instanceof T.SkinnedMesh)) return;
      const joints = node.geometry.getAttribute("skinIndex");
      const weights = node.geometry.getAttribute("skinWeight");
      const bootIndex = node.skeleton.bones.findIndex((bone) => bone === boot);
      if (bootIndex < 0) return;
      node.skeleton.update();
      for (let i = 0; i < joints.count; i += 3) {
        let weight = 0;
        for (let j = 0; j < 4; j++) {
          if (joints.getComponent(i, j) === bootIndex) weight += weights.getComponent(i, j);
        }
        if (weight < 0.8) continue;
        node.getVertexPosition(i, point).applyMatrix4(node.matrixWorld);
        if (point.y < 0.022) samples.push([node, i]);
      }
    });
    expect(samples.length).toBeGreaterThan(24);
    return {
      thigh,
      knee,
      boot,
      upper: knee.position.length(),
      lower: boot.position.length(),
      centre: () => boot.localToWorld(centre.clone()),
      gap(ground: FootGround) {
        let lowest = Infinity;
        for (const [mesh, i] of samples) {
          mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
          lowest = Math.min(lowest, point.y - ground(point.x, point.z));
        }
        return lowest;
      },
    };
  });
  const mixer = new T.AnimationMixer(scene);
  const idle = mixer.clipAction(animations.find((clip) => clip.name === "Idle")!).play();
  const run = mixer.clipAction(animations.find((clip) => clip.name === "Run")!);
  const balance = heroBalance(scene)!;
  let current = idle;
  function frame(
    gait: HeroGait,
    ground: FootGround,
    x: number,
    z: number,
    heading = 0,
    movement?: { speed: number; stride: number },
  ) {
    scene.position.set(x, ground(x, z) + 0.022, z);
    scene.rotation.y = heading;
    legs.reset();
    if (movement) {
      balance.reset();
      const action = movement.stride && movement.speed > 0.1 ? run : idle;
      if (action !== current) {
        current.fadeOut(0.18);
        action.reset().fadeIn(0.18).play();
        current = action;
      }
      action.timeScale = action === run ? 0 : 0.35;
      if (action === run) action.time = (movement.stride / (Math.PI * 2)) % 1;
    }
    mixer.update(gait.dt);
    if (movement) balance.pose(gait);
    legs.pose(gait, ground);
    scene.updateMatrixWorld(true);
    scene.traverse((node) => {
      if (node instanceof T.SkinnedMesh) node.skeleton.update();
    });
  }
  return { feet, frame, pelvis, legs, mixer, scene };
}

for (const name of ["lanyu", "qingxian"]) {
  test(`${name} plants both boots while walk, jog and sprint have distinct arcs`, async () => {
    const { feet, frame } = await pilot(name);
    const modes = [
      { speed: 1.6, cadence: 1.11, stance: 0.62, walk: 1, jog: 0, sprint: 0 },
      { speed: 4.35, cadence: 2, stance: 0.43, walk: 0, jog: 1, sprint: 0 },
      { speed: 10, cadence: 2.7, stance: 0.32, walk: 0, jog: 0, sprint: 1 },
    ];
    const arcs = [];
    for (const [mode, { speed, cadence, stance, walk, jog, sprint }] of modes.entries()) {
      const planted: (T.Vector3 | undefined)[] = [undefined, undefined];
      const contacts = [0, 0];
      let lift = 0;
      for (let i = 0; i < 144; i++) {
        const phase = (i + 1) * dt * cadence;
        frame(
          { ...neutral, phase, speed, cadence, velocityZ: speed, weight: 1, walk, jog, sprint },
          flat,
          mode * 30,
          (i + 1) * speed * dt,
        );
        if (i < 36) continue;
        for (const [j, foot] of feet.entries()) {
          const position = foot.centre();
          const stride = (phase + j * 0.5) % 1;
          const gap = foot.gap(flat);
          expect(gap).toBeGreaterThan(-0.006);
          if (stride > stance && stride < 0.95) lift = Math.max(lift, gap);
          if (stride >= stance * 0.22 && stride < stance * 0.56) {
            const first = (planted[j] ??= position);
            expect(position.distanceTo(first)).toBeLessThan(0.035);
            expect(gap).toBeLessThan(0.045);
            contacts[j]!++;
          } else planted[j] = undefined;
          const a = foot.thigh.getWorldPosition(new T.Vector3());
          const b = foot.knee.getWorldPosition(new T.Vector3());
          const c = foot.boot.getWorldPosition(new T.Vector3());
          expect(a.distanceTo(b)).toBeCloseTo(foot.upper, 4);
          expect(b.distanceTo(c)).toBeCloseTo(foot.lower, 4);
        }
      }
      expect(Math.min(...contacts)).toBeGreaterThan(8);
      arcs.push(lift);
    }
    expect(arcs[0]).toBeLessThan(0.15);
    expect(arcs[1]).toBeGreaterThan(arcs[0]! + 0.08);
    expect(arcs[2]).toBeGreaterThan(arcs[1]! + 0.11);
  });

  test(`${name} clears slope and tread soles, then settles after a stop and restores mixer locals`, async () => {
    const { feet, frame, legs, pelvis, mixer } = await pilot(name);
    let phase = 0;
    for (const [route, ground] of [ramp, steps].entries()) {
      for (let i = 0; i < 154; i++) {
        phase += dt * 1.11;
        frame(
          { ...neutral, phase, speed: 1.6, cadence: 1.11, velocityZ: 1.6, weight: 1 },
          ground,
          route * 10,
          1.6 * (i + 1) * dt,
        );
        if (i < 26) continue;
        for (const foot of feet) expect(foot.gap(ground)).toBeGreaterThan(-0.013);
      }
    }
    for (let i = 0; i < 80; i++) {
      const turn = Math.max(0, 1 - i / 19);
      frame(
        { ...neutral, phase, turn, brake: turn, weight: 0.34 * turn },
        flat,
        20,
        2,
        Math.PI * (1 - turn),
      );
    }
    const settled = feet.map((foot) => foot.centre());
    for (let i = 0; i < 48; i++) {
      frame({ ...neutral, phase }, flat, 20, 2, Math.PI);
      for (const [j, foot] of feet.entries()) {
        expect(foot.centre().distanceTo(settled[j]!)).toBeLessThan(0.0004);
        expect(foot.gap(flat)).toBeGreaterThan(-0.006);
      }
    }
    legs.reset();
    mixer.update(0);
    const sample = pelvis.position.clone();
    const knee = feet[0]!.knee.quaternion.clone();
    legs.pose({ ...neutral, phase, impact: 0.6, weight: 0.6 }, flat);
    expect(pelvis.position.distanceTo(sample)).toBeGreaterThan(0.02);
    legs.reset();
    expect(pelvis.position.equals(sample)).toBe(true);
    expect(feet[0]!.knee.quaternion.equals(knee)).toBe(true);
  });

  test(`${name} starts the next swing from the planted boot after a reversal`, async () => {
    const { feet, frame } = await pilot(name);
    const phase = 0.89;
    for (let i = 0; i < 24; i++) frame({ ...neutral, phase }, flat, 0, 0);
    const frozen = feet.map((foot) => foot.centre());
    frame(
      {
        ...neutral,
        phase: phase + 0.014,
        speed: 0.62,
        cadence: 0.69,
        velocityZ: -0.62,
        weight: 0.24,
        turn: 0.8,
      },
      flat,
      0,
      -0.012,
      0.65,
    );
    for (const [i, foot] of feet.entries()) {
      expect(foot.centre().distanceTo(frozen[i]!)).toBeLessThan(0.035);
      expect(foot.gap(flat)).toBeLessThan(0.035);
    }
  });

  test(`${name} clears consecutive treads without snapping a knee at jogging pace`, async () => {
    const { feet, frame } = await pilot(name);
    const speed = 4.35;
    const cadence = 2;
    for (const downhill of [false, true]) {
      const ground: FootGround = (_x, z) => {
        const run = downhill ? 9 - z : z - 1;
        return T.MathUtils.clamp(Math.floor(run / 0.31) * 0.16, 0, 3.6);
      };
      const previous = feet.map(() => new T.Vector3());
      for (let i = 0; i < 190; i++) {
        const phase = (i + 1) * dt * cadence;
        frame(
          { ...neutral, phase, speed, cadence, velocityZ: speed, weight: 1, walk: 0, jog: 1 },
          ground,
          downhill ? 10 : 0,
          (i + 1) * speed * dt,
        );
        for (const [j, foot] of feet.entries()) {
          const knee = foot.knee.getWorldPosition(new T.Vector3());
          if (i > 45) {
            expect(knee.distanceTo(previous[j]!)).toBeLessThan(0.24);
            expect(foot.gap(ground)).toBeGreaterThan(-0.004);
            const stride = (phase + j * 0.5) % 1;
            if (stride > 0.43 * 0.22 && stride < 0.43 * 0.58)
              expect(foot.gap(ground)).toBeLessThan(0.045);
          }
          previous[j]!.copy(knee);
        }
      }
    }
  });
}

const ridge: FootGround = (_x, z) =>
  z < 5 || z > 21 ? 0 : 1.65 * Math.sin((Math.PI * (z - 5)) / 16) ** 2;

for (const name of ["lanyu", "qingxian", "linyu", "zhiqing"]) {
  test(`${name} leans from the hips, keeps support across a ridge and finishes braking`, async () => {
    for (const hz of [30, 60]) {
      const { feet, frame, pelvis, scene } = await pilot(name);
      const gait = heroGait();
      const torso = scene.getObjectByName("Torso")!;
      const leftHand = scene.getObjectByName("Hand_L")!;
      const rightHand = scene.getObjectByName("Hand_R")!;
      const rotation = new T.Quaternion();
      const up = new T.Vector3();
      const pitch = (bone: T.Object3D) => {
        up.set(0, 1, 0).applyQuaternion(bone.getWorldQuaternion(rotation));
        return Math.atan2(up.z, up.y);
      };
      const movement = { x: 0, z: 0, yaw: Math.PI, speed: 0, stride: 0 };
      const anchors: ({ cycle: number; sole: T.Vector3 } | undefined)[] = [];
      const contactCounts = [
        [0, 0],
        [0, 0],
      ];
      let previousPitch = 0;
      let peakHipPitch = 0;
      let peakHipLead = 0;
      let peakJogSwing = 0;
      let peakSprintSwing = 0;
      let lastSprintContact: { step: number; z: number } | undefined;
      let sprintSteps = 0;
      let stopped: T.Vector3[] | undefined;
      for (let i = 0; i <= 4.5 * hz; i++) {
        const t = i / hz;
        const desired = t < 0.3 || t >= 3.2 ? 0 : t < 1 ? 4.35 : 10;
        movement.speed += T.MathUtils.clamp(desired - movement.speed, -29 / hz, 29 / hz);
        movement.z += movement.speed / hz;
        movement.stride += (movement.speed / hz) * 2.48;
        const sampled = gait.sample(movement, 1 / hz);
        frame(sampled, ridge, 0, movement.z, 0, movement);
        const chestPitch = pitch(torso);
        const swing = Math.abs(
          leftHand.getWorldPosition(new T.Vector3()).z -
            rightHand.getWorldPosition(new T.Vector3()).z,
        );
        if (t >= 0.7 && t < 1) peakJogSwing = Math.max(peakJogSwing, swing);
        if (t >= 1.5 && t < 3.2) peakSprintSwing = Math.max(peakSprintSwing, swing);
        if (t >= 1 && t < 1.45) {
          peakHipPitch = Math.max(peakHipPitch, pitch(pelvis));
          peakHipLead = Math.max(
            peakHipLead,
            pelvis.getWorldPosition(new T.Vector3()).z - movement.z,
          );
        }
        if (t >= 3.2)
          expect(Math.abs(chestPitch - previousPitch)).toBeLessThan(hz === 30 ? 0.08 : 0.046);
        previousPitch = chestPitch;

        const stance = 0.62 * sampled.walk + 0.43 * sampled.jog + 0.32 * sampled.sprint;
        for (const [j, foot] of feet.entries()) {
          const gap = foot.gap(ridge);
          expect(gap).toBeGreaterThan(-0.006);
          const phase = sampled.phase + j * 0.5;
          const cycle = Math.floor(phase);
          const progress = (phase - cycle) / stance;
          if (sampled.speed > 3 && progress >= 0.22 && progress < 0.56) {
            const sole = foot.centre();
            const anchor = anchors[j];
            if (anchor?.cycle === cycle) {
              expect(Math.hypot(sole.x - anchor.sole.x, sole.z - anchor.sole.z)).toBeLessThan(
                0.035,
              );
            } else {
              anchors[j] = { cycle, sole };
              if (t >= 1.5 && t < 3.2) {
                const step = 2 * cycle - j;
                if (lastSprintContact?.step === step - 1) {
                  const expected = sampled.speed / (2 * sampled.cadence);
                  expect(Math.abs(sole.z - lastSprintContact.z - expected)).toBeLessThan(0.11);
                  sprintSteps++;
                }
                lastSprintContact = { step, z: sole.z };
              }
            }
            expect(gap).toBeLessThan(0.045);
            if (movement.z > 5 && movement.z < 21) contactCounts[movement.z < 13 ? 0 : 1]![j]!++;
          }
        }
        if (t >= 4) {
          stopped ??= feet.map((foot) => foot.centre());
          for (const [j, foot] of feet.entries()) {
            expect(foot.centre().distanceTo(stopped[j]!)).toBeLessThan(0.002);
            expect(foot.gap(ridge)).toBeLessThan(0.022);
          }
        }
      }
      for (const counts of contactCounts) expect(Math.min(...counts)).toBeGreaterThan(0);
      expect(sprintSteps).toBeGreaterThan(5);
      expect(peakHipPitch).toBeGreaterThan(0.08);
      expect(peakHipLead).toBeGreaterThan(0.055);
      expect(peakSprintSwing).toBeGreaterThan(peakJogSwing + 0.08);
    }
  });
}
