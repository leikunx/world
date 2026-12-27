import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { heroLegs, type FootGround } from "../src/pages/home/hero-legs";
import type { HeroGait } from "../src/pages/home/hero-gait";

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
    const forward = character === "lanyu" ? 0.043 : 0.041;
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
  mixer.clipAction(animations.find((clip) => clip.name === "Idle")!).play();
  function frame(gait: HeroGait, ground: FootGround, x: number, z: number, heading = 0) {
    scene.position.set(x, ground(x, z) + 0.022, z);
    scene.rotation.y = heading;
    legs.reset();
    mixer.update(gait.dt);
    legs.pose(gait, ground);
    scene.updateMatrixWorld(true);
    scene.traverse((node) => {
      if (node instanceof T.SkinnedMesh) node.skeleton.update();
    });
  }
  return { feet, frame, pelvis, legs, mixer };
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
