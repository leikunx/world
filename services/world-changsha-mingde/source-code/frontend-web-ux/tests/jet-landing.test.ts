import { expect, test } from "bun:test";
import { AnimationMixer, Group, Quaternion, Vector3, type Bone, type SkinnedMesh } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { fieldStairContact, northFlight, stepHeight } from "../src/field-plan";
import { offset, track } from "../src/fixtures";
import { flightPath } from "../src/flight-transition";
import { gymStairPaving } from "../src/gym-walk";
import { jetLanding } from "../src/jet-landing";
import {
  airBase,
  bootSurface,
  bootSurfaceRegion,
  initial,
  landOrFly,
  surface,
} from "../src/navigation";
import { flight, levelY, schools, stairProfile, storey } from "../src/school-plan";

const bytes = await Bun.file(new URL("../src/assets/changfeng.glb", import.meta.url)).arrayBuffer();

async function rig() {
  const { scene, animations } = await new GLTFLoader().parseAsync(bytes, "");
  const mixer = new AnimationMixer(scene);
  const drop = mixer.clipAction(animations.find(({ name }) => name === "Drop")!);
  const idle = mixer.clipAction(animations.find(({ name }) => name === "Idle")!);
  const run = mixer.clipAction(animations.find(({ name }) => name === "Run")!);
  const hover = mixer.clipAction(animations.find(({ name }) => name === "Hover")!);
  const bones: Bone[] = [];
  scene.traverse((node) => {
    if ((node as Bone).isBone) bones.push(node as Bone);
  });
  const pelvis = scene.getObjectByName("Pelvis")!;
  const shins = [scene.getObjectByName("Shin_L")!, scene.getObjectByName("Shin_R")!];
  const boots = [scene.getObjectByName("Boot_L")!, scene.getObjectByName("Boot_R")!];
  const sole: { mesh: SkinnedMesh; index: number }[] = [];
  const shell: typeof sole = [];
  scene.traverse((node) => {
    const mesh = node as SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    const indices = boots.map((boot) => mesh.skeleton.bones.findIndex((node) => node === boot));
    for (let index = 0; index < position!.count; index++) {
      if (skinWeight!.getX(index) === 1 && indices.includes(skinIndex!.getX(index))) {
        const sample = { mesh, index };
        shell.push(sample);
        if (position!.getY(index) <= 0.015) sole.push(sample);
      }
    }
  });
  expect(sole.length).toBeGreaterThan(0);
  const vertex = new Vector3();
  const soleHeight = () => {
    scene.updateMatrixWorld(true);
    return Math.min(
      ...sole.map(
        ({ mesh, index }) => mesh.getVertexPosition(index, vertex).applyMatrix4(mesh.matrixWorld).y,
      ),
    );
  };
  const shellClearance = () => {
    scene.updateMatrixWorld(true);
    let gap = Infinity;
    for (const { mesh, index } of shell) {
      mesh.getVertexPosition(index, vertex).applyMatrix4(mesh.matrixWorld);
      gap = Math.min(gap, vertex.y - surface(vertex.x, vertex.z));
    }
    return gap;
  };
  drop.setEffectiveTimeScale(0.79).play();
  idle.setEffectiveTimeScale(0.35);
  return {
    scene,
    mixer,
    drop,
    idle,
    run,
    hover,
    bones,
    pelvis,
    shins,
    boots,
    soleHeight,
    shellClearance,
    shell,
  };
}

for (const hz of [30, 60, 120]) {
  test(`Changfeng takes weight continuously after contact at ${hz} Hz`, async () => {
    const actual = await rig();
    const native = await rig();
    const landing = jetLanding(actual.scene);
    const state = {
      ...initial(),
      x: -106.6,
      z: -64.2,
      flying: true,
      altitude: 11.12 - airBase,
    };
    const target = { ...state };
    expect(landOrFly(target)).toBeTrue();
    const path = flightPath(state, target);
    const step = 1 / hz;
    let touched = false;
    let firstContact = 0;
    let deepest = 0;
    let furthestAnkle = 0;
    const kneeAngle = new Quaternion();
    const actualAnkle = new Vector3();
    const nativeAnkle = new Vector3();

    function expectNativePose() {
      expect(actual.bones).toHaveLength(43);
      expect(
        actual.bones.map(({ quaternion, position }) => [quaternion.toArray(), position.toArray()]),
      ).toEqual(
        native.bones.map(({ quaternion, position }) => [quaternion.toArray(), position.toArray()]),
      );
    }

    for (let frame = 1; frame <= 4 * hz; frame++) {
      const time = frame * step;
      const transfer = path.done ? undefined : path.advance(step);
      const contact = transfer?.phase === "touchdown";
      if (contact && !touched) {
        firstContact = frame;
        for (const { drop, idle } of [actual, native]) {
          drop.fadeOut(0.18);
          idle.reset().fadeIn(0.18).play();
        }
      }
      landing.restore();
      if (transfer) actual.scene.position.y = native.scene.position.y = transfer.height + 0.008;
      actual.mixer.update(step);
      native.mixer.update(step);
      landing.apply(transfer, time);

      expect(actual.drop.time).toBe(native.drop.time);
      expect(actual.idle.time).toBe(native.idle.time);
      expect(actual.idle.getEffectiveWeight()).toBe(native.idle.getEffectiveWeight());
      if (!contact || !touched || transfer?.compression === 0) expectNativePose();
      if (!contact) continue;
      touched = true;
      const elapsed = (frame - firstContact) * step;
      const clearance = actual.soleHeight() - transfer.height;
      expect(clearance).toBeGreaterThan(0);
      expect(clearance).toBeLessThan(elapsed >= 0.04 ? 0.01 : 0.016);

      let bend = 0;
      for (let side = 0; side < actual.shins.length; side++) {
        const shin = actual.shins[side]!;
        bend = Math.max(
          bend,
          kneeAngle.copy(shin.quaternion).normalize().angleTo(native.shins[side]!.quaternion),
        );
        const a = actual.boots[side]!.getWorldPosition(actualAnkle);
        const b = native.boots[side]!.getWorldPosition(nativeAnkle);
        furthestAnkle = Math.max(furthestAnkle, a.distanceTo(b));
      }
      deepest = Math.max(deepest, bend);
      if ((frame - firstContact) * step > 0.17 && (frame - firstContact) * step < 0.24) {
        const crouch = native.pelvis.position.y - actual.pelvis.position.y;
        expect(crouch).toBeGreaterThan(0.002);
      }
    }
    expect(touched && path.done).toBeTrue();
    expect(deepest).toBeGreaterThan(0.2);
    expect(deepest).toBeLessThan(0.3);
    expect(furthestAnkle).toBeLessThan(0.035);

    const touch = {
      phase: "touchdown",
      height: 0,
      blend: 0,
      canopy: 0,
      flare: 0,
      compression: 1,
    } as const;
    actual.scene.position.y = native.scene.position.y = 0.008;
    landing.apply(touch, 5);
    expectNativePose();
    landing.apply(touch, 5.08);
    expect(actual.pelvis.position.y).toBeLessThan(native.pelvis.position.y);
    const loadedHeight = actual.pelvis.position.y;
    landing.restore();
    landing.apply(touch, 5.08);
    expect(actual.pelvis.position.y).toBe(loadedHeight);
    landing.restore();
    landing.apply({ ...touch, phase: "launch" }, 5.09);
    expectNativePose();
    landing.apply(touch, 6);
    expectNativePose();
  });
}

test("Changfeng keeps an independent tread contact for each boot without changing the body position", async () => {
  const actual = await rig();
  const root = new Group();
  root.add(actual.scene);
  const f = northFlight;
  const distance = 4 * f.tread + 0.04;
  const [x, z] = offset(track, f.u - f.dx * distance, f.v - f.dz * distance);
  const [u, v] = offset(track, f.u - f.dx * (distance - 1), f.v - f.dz * (distance - 1));
  const floor = surface(x, z);
  root.position.set(x, floor, z);
  root.rotation.y = -Math.atan2(u - x, z - v) - Math.PI / 2;
  actual.scene.rotation.y = Math.PI;
  actual.scene.position.y = 0.008;
  root.updateMatrixWorld(true);

  const landing = jetLanding(root);
  actual.drop.stop();
  actual.idle.reset().play();
  actual.mixer.update(0.1);
  const animated = () => actual.bones.map(({ quaternion }) => quaternion.toArray());
  const position = () => actual.boots.map((boot) => boot.getWorldPosition(new Vector3()));
  const angle = () => actual.boots.map((boot) => boot.getWorldQuaternion(new Quaternion()));
  const original = animated();
  const planted = position();
  const rotations = angle();
  const pelvis = actual.pelvis.getWorldPosition(new Vector3());
  const phase = actual.idle.time;
  expect(actual.shellClearance()).toBeLessThan(-0.1);

  const support = (px: number, pz: number) => bootSurface(px, pz, 0);
  landing.adapt(floor, floor, support);
  const corrected = position();
  expect(actual.shellClearance()).toBeGreaterThan(0.0079);
  expect(actual.shellClearance()).toBeLessThan(0.01);
  const shifts = corrected.map((ankle, side) => ankle.y - planted[side]!.y);
  expect(Math.min(...shifts)).toBeCloseTo(0, 9);
  expect(Math.max(...shifts)).toBeGreaterThan(0.13);
  expect(root.position.toArray()).toEqual([x, floor, z]);
  expect(actual.pelvis.getWorldPosition(new Vector3())).toEqual(pelvis);
  expect(actual.idle.time).toBe(phase);
  for (const [side, ankle] of corrected.entries()) {
    expect(ankle.x).toBeCloseTo(planted[side]!.x, 6);
    expect(ankle.z).toBeCloseTo(planted[side]!.z, 6);
    expect(Math.abs(angle()[side]!.dot(rotations[side]!))).toBeCloseTo(1, 9);
  }
  const contact = animated();
  landing.reset();
  expect(animated()).toEqual(original);
  landing.adapt(floor, floor, support);
  expect(animated()).toEqual(contact);
  landing.restore();
  root.position.y += 0.65;
  landing.adapt(floor, root.position.y, support);
  expect(animated()).toEqual(original);
});

test("The first takeoff from uneven ground eases out of the stationary support pose", async () => {
  const actual = await rig();
  const root = new Group();
  root.add(actual.scene);
  const f = northFlight;
  const distance = 4 * f.tread + 0.04;
  const [x, z] = offset(track, f.u - f.dx * distance, f.v - f.dz * distance);
  const [u, v] = offset(track, f.u - f.dx * (distance - 1), f.v - f.dz * (distance - 1));
  const floor = surface(x, z);
  const support = (px: number, pz: number) => bootSurface(px, pz, 0);
  const landing = jetLanding(root);
  const stairs = fieldStairContact(x, z, landing.bootReach);
  const step = 1 / 120;
  root.rotation.y = -Math.atan2(u - x, z - v);
  actual.scene.rotation.y = Math.PI;
  root.position.set(x, floor, z);
  actual.drop.stop();
  actual.idle.reset().play();
  actual.mixer.update(0.5);
  landing.apply(undefined, 0.5, true);
  landing.adapt(
    floor,
    floor,
    support,
    0,
    false,
    undefined,
    0,
    undefined,
    0.5,
    bootSurfaceRegion,
    stairs,
  );
  expect(actual.shellClearance()).toBeGreaterThan(0.0079);
  expect(actual.shellClearance()).toBeLessThan(0.01);
  landing.rememberGround(undefined, true);
  const shin = actual.shins[1]!.quaternion.clone();
  const ankles = actual.boots.map((boot) => boot.getWorldPosition(new Vector3()));

  landing.restore();
  actual.idle.fadeOut(0.18);
  actual.hover.setEffectiveTimeScale(0.79).reset().fadeIn(0.18).play();
  actual.mixer.update(step);
  const height = floor + 0.0019;
  root.position.set(x, height + 0.022, z);
  landing.resumeLaunch(x, height, z, step);
  landing.adapt(
    floor,
    height,
    support,
    0,
    false,
    undefined,
    0,
    "launch",
    0.5 + step,
    bootSurfaceRegion,
    stairs,
  );

  expect(actual.shins[1]!.quaternion.angleTo(shin)).toBeLessThan(Math.PI / 60);
  for (const [index, boot] of actual.boots.entries()) {
    expect(boot.getWorldPosition(new Vector3()).distanceTo(ankles[index]!)).toBeLessThan(0.005);
  }
  expect(actual.shellClearance()).toBeGreaterThan(0.0079);
});

test("Boots use the rendered school tread in the connected flight on both levels", () => {
  const { stair: s } = schools.find(({ n }) => n >= 3)!;
  const z = s.start + flight.tread - flight.nose / 2;
  const rise = stairProfile(s, s.up, z);
  const lowerY = bootSurface(s.up, z, rise);
  const upperY = bootSurface(s.up, z, rise + storey);
  expect(lowerY).toBeCloseTo(levelY(0) + 2 * flight.riser, 9);
  expect(upperY).toBeCloseTo(levelY(1) + 2 * flight.riser, 9);
  expect(upperY! - lowerY!).toBeCloseTo(storey, 9);
  expect(bootSurface(s.x, z, rise + storey)).toBeUndefined();
  expect(bootSurface(s.down, s.turn - 0.1, 0)).toBeUndefined();
});

test("Boot support reuse follows fixed geometry, the floor and the connected storey", async () => {
  const actual = await rig();
  actual.drop.stop();
  actual.idle.reset().play();
  actual.mixer.update(0.1);
  actual.scene.position.y = 0.008;
  const landing = jetLanding(actual.scene);
  const positions = () => actual.boots.map((boot) => boot.getWorldPosition(new Vector3()).y);
  const original = positions();
  let level = 0;
  let calls = 0;
  const supports = (_x: number, _z: number) => {
    calls++;
    return level === 0 ? 0 : 0.15;
  };

  landing.adapt(0, 0, supports, level);
  expect(calls).toBe(544);
  expect(positions()).toEqual(original);
  calls = 0;
  landing.restore();
  landing.adapt(0, 0, supports, level);
  expect(calls).toBe(0);

  level = storey;
  landing.restore();
  landing.adapt(0, 0, supports, level);
  expect(calls).toBeGreaterThan(0);
  const raised = positions();
  for (let i = 0; i < original.length; i++) expect(raised[i]! - original[i]!).toBeGreaterThan(0.1);
  calls = 0;
  landing.restore();
  landing.adapt(0, 0, supports, level);
  expect(calls).toBe(0);
  expect(positions()).toEqual(raised);

  landing.restore();
  landing.adapt(0.15, 0.15, supports, level);
  expect(calls).toBe(544);
  expect(positions()).toEqual(original);

  calls = 0;
  landing.restore();
  actual.scene.position.x += 1e-8;
  landing.adapt(0.15, 0.15, supports, level);
  expect(calls).toBe(544);

  calls = 0;
  landing.reset();
  landing.adapt(0.15, 0.15, supports, level);
  expect(calls).toBe(544);

  calls = 0;
  landing.restore();
  landing.adapt(0.15, 0.15, supports);
  expect(calls).toBe(544);
});

test("Flat ground catches the Run to Idle fade with the full boot shell and the same animation clock", async () => {
  const actual = await rig();
  const landing = jetLanding(actual.scene);
  const [x, z] = offset(track, 0, 0);
  const floor = surface(x, z);
  actual.scene.position.set(x, floor + 0.008, z);
  actual.drop.stop();
  actual.run.reset().setEffectiveTimeScale(0).play();
  const speed = 2.08;
  actual.run.time = (speed / (2.35 + speed * 0.14)) * actual.run.getClip().duration;
  actual.mixer.update(0.25);
  actual.run.fadeOut(0.15);
  actual.idle.reset().setEffectiveTimeScale(0.35).fadeIn(0.15).play();
  let penetrated = false;
  let calls = 0;
  const support = (px: number, pz: number) => {
    calls++;
    return bootSurface(px, pz, 0);
  };
  for (let frame = 1; frame <= 18; frame++) {
    landing.restore();
    actual.mixer.update(1 / 120);
    const time = actual.mixer.time;
    const arm = actual.scene.getObjectByName("UpperArm_L")!.quaternion.toArray();
    const rawClearance = actual.shellClearance();
    penetrated ||= rawClearance < -0.005;
    calls = 0;
    landing.adapt(floor, floor, support, 0, true);
    expect(actual.shellClearance()).toBeGreaterThan(0.0079);
    expect(actual.scene.position.y).toBe(floor + 0.008);
    expect(actual.scene.getObjectByName("UpperArm_L")!.quaternion.toArray()).toEqual(arm);
    expect(actual.mixer.time).toBe(time);
    expect(calls).toBeLessThanOrEqual(544);
  }
  expect(penetrated).toBeTrue();
});

test("Changfeng clears the flat floor before touchdown without rotating its descent pose", async () => {
  const actual = await rig();
  const root = new Group();
  root.add(actual.scene);
  const [x, z] = offset(track, 0, 0);
  const floor = surface(x, z);
  root.position.set(x, floor + 0.04, z);
  root.rotation.set(0.2, -0.42, 0.12);
  actual.mixer.update(0.05);
  const gap = () => {
    root.updateMatrixWorld(true);
    return actual.shellClearance();
  };
  root.position.y -= gap() + 0.0007;

  const landing = jetLanding(root);
  const support = (px: number, pz: number) => bootSurface(px, pz, 0);
  const pose = () =>
    actual.bones.map(({ position, quaternion }) => [position.toArray(), quaternion.toArray()]);
  const ankles = () => actual.boots.map((boot) => boot.getWorldPosition(new Vector3()));
  const animated = pose();
  const originalRoot = root.position.toArray();
  const originalRig = root.getObjectByName("ChangfengRig")!.position.toArray();
  const originalAnkles = ankles();
  const update = (region?: typeof bootSurfaceRegion) =>
    landing.adapt(floor, floor + 0.001, support, 0, false, undefined, 0, "descent", 0.05, region);

  expect(gap()).toBeCloseTo(-0.0007, 9);
  update();
  expect(gap()).toBeCloseTo(-0.0007, 9);
  update(bootSurfaceRegion);
  const clearance = gap();
  expect(clearance).toBeGreaterThan(0);
  expect(clearance).toBeLessThan(0.00001);
  expect(pose()).toEqual(animated);
  expect(actual.mixer.time).toBe(0.05);
  expect(root.position.toArray()).toEqual(originalRoot);
  for (const [side, ankle] of ankles().entries()) {
    const original = originalAnkles[side]!;
    expect(ankle.x).toBeCloseTo(original.x, 10);
    expect(ankle.z).toBeCloseTo(original.z, 10);
    expect(ankle.y - original.y).toBeCloseTo(clearance + 0.0007, 10);
  }

  landing.restore();
  expect(root.getObjectByName("ChangfengRig")!.position.toArray()).toEqual(originalRig);
  expect(gap()).toBeCloseTo(-0.0007, 9);
  root.position.y += 0.001;
  update(bootSurfaceRegion);
  expect(gap()).toBeCloseTo(0.0003, 9);
});

test("Walking contact uses the same connected field treads on both sides of the lip", () => {
  const f = northFlight;
  const point = (distance: number, lateral = 0) =>
    offset(track, f.u - f.dx * distance + f.dz * lateral, f.v - f.dz * distance - f.dx * lateral);
  const lower = point(6 * f.tread + 0.09);
  const front = point(3 * f.tread + 0.0001);
  const higher = point(3 * f.tread - 0.0001);
  const support = fieldStairContact(...lower)!;
  expect(support).toBeDefined();
  expect(surface(...front) - surface(...lower)).toBeCloseTo(3 * stepHeight, 9);
  expect(support.height(...front, surface(...front), 0)).toBe(surface(...front));
  expect(support.height(...front, surface(...front), 1)).toBeCloseTo(surface(...higher), 6);
  expect(support.height(...higher, surface(...higher), 1)).toBeCloseTo(surface(...higher), 6);
  expect(support.height(...front, surface(...front) + 2, 1)).toBeUndefined();
  const beside = point(3 * f.tread, f.width / 2 + 0.05);
  expect(support.height(...beside, surface(...beside), 1)).toBeUndefined();
});

test("A departing boot descends while the other boot stays supported, and a level change releases it", async () => {
  const { scene, mixer, drop, idle, boots } = await rig();
  scene.position.y = 0.008;
  drop.stop();
  idle.play();
  mixer.update(0.1);
  const ankles = () => boots.map((boot) => boot.getWorldPosition(new Vector3()));
  const [base, planted] = ankles();
  const split = (base!.x + planted!.x) / 2;
  let floor = 0;
  let tread = 0.15;
  const support = (x: number) => floor + ((x - split) * (base!.x - split) > 0 ? tread : 0);
  const landing = jetLanding(scene);
  landing.adapt(floor, floor, support, undefined, false, undefined, 0, "descent", 1);
  const upper = ankles()[0]!.y;
  expect(upper - base!.y).toBeGreaterThan(0.13);
  tread = 0.015;

  landing.restore();
  landing.adapt(floor, floor, support, undefined, false, undefined, 0, "touchdown", 1 + 1 / 30);
  const [lowering, standing] = ankles();
  expect(upper - lowering!.y).toBeCloseTo(0.03, 6);
  expect(standing!.y).toBeCloseTo(planted!.y, 9);

  landing.restore();
  floor = storey;
  scene.position.y += storey;
  landing.adapt(floor, floor, support, undefined, false, undefined, 0, "touchdown", 1 + 2 / 30);
  expect(ankles()[0]!.y - storey - base!.y).toBeLessThan(0.02);
});

test("Changfeng releases knee flex before returning to its standing clearance", async () => {
  const { scene, mixer, drop, idle, shins, soleHeight } = await rig();
  const landing = jetLanding(scene);
  const touchdown = {
    phase: "touchdown",
    height: 0,
    blend: 0,
    canopy: 0,
    flare: 0,
    compression: 1,
  } as const;
  const step = 1 / 60;
  scene.position.y = 0.008;
  drop.fadeOut(0.18);
  idle.fadeIn(0.18).play();
  const native = new Quaternion();
  let previousSole: number | undefined;
  for (let frame = 0; frame <= 24; frame++) {
    const elapsed = frame * step;
    landing.restore();
    mixer.update(step);
    native.copy(shins[0]!.quaternion).normalize();
    landing.apply({ ...touchdown, compression: 1 - elapsed / 0.44 }, elapsed, true);
    const sole = soleHeight();
    expect(sole).toBeGreaterThan(0);
    if (previousSole !== undefined) expect(Math.abs(sole - previousSole)).toBeLessThan(0.008);
    previousSole = sole;
    if (elapsed > 0.23) expect(shins[0]!.quaternion.angleTo(native)).toBeLessThan(1e-6);
  }

  landing.restore();
  mixer.update(step);
  const nativeClearance = soleHeight();
  landing.apply(undefined, 0.44, true);
  const standingClearance = soleHeight();
  expect(standingClearance - nativeClearance).toBeCloseTo(0.014, 8);
  expect(Math.abs(standingClearance - previousSole!)).toBeLessThan(0.001);
  landing.restore();
  landing.apply({ ...touchdown, phase: "launch" }, 0.45);
  expect(soleHeight()).toBeCloseTo(nativeClearance, 8);
});

test("Changfeng keeps local boot support through touchdown and cached standing", async () => {
  const { scene, mixer, drop, idle, boots, shell } = await rig();
  const [x, floor, z] = [7.1, 2.3, -4.2];
  scene.position.set(x, floor + 0.008, z);
  drop.stop();
  idle.reset().play();
  mixer.update(0.1);
  const landing = jetLanding(scene);
  const vertex = new Vector3();
  const touchdown = {
    phase: "touchdown",
    height: floor,
    blend: 0,
    canopy: 0,
    flare: 0,
    compression: 1,
  } as const;

  for (const [height, holdingGap] of [
    [() => floor, 0.023],
    [(_px: number, pz: number) => floor + 0.03 * (pz - z), 0.008],
    [(_px: number, pz: number) => (pz > z + 0.02 ? floor - 0.15 : floor), 0.009],
  ] as const) {
    let queries = 0;
    const support = (px: number, pz: number) => {
      queries++;
      return height(px, pz);
    };
    const clearances = () => {
      scene.updateMatrixWorld(true);
      return boots.map((boot) => {
        let gap = Infinity;
        for (const { mesh, index } of shell) {
          const joint = mesh.geometry.attributes.skinIndex!.getX(index);
          if (mesh.skeleton.bones[joint] !== boot) continue;
          mesh.getVertexPosition(index, vertex).applyMatrix4(mesh.matrixWorld);
          gap = Math.min(gap, vertex.y - height(vertex.x, vertex.z));
        }
        return gap;
      });
    };
    landing.reset();
    for (let frame = 0; frame <= 26; frame++) {
      const time = frame / 60;
      landing.restore();
      landing.apply({ ...touchdown, compression: 1 - time / 0.44 }, time, true);
      landing.adapt(floor, floor, support, 0, false, undefined, 0, "touchdown", time);
      const nearest = Math.min(...clearances());
      expect(nearest).toBeGreaterThan(0.0079);
      if (holdingGap < 0.01 && time >= 0.18) expect(nearest).toBeLessThan(0.01);
    }

    const stand = (time: number) => {
      landing.restore();
      landing.apply(undefined, time, true);
      landing.adapt(floor, floor, support, 0, false, undefined, 0, undefined, time);
      return clearances();
    };
    queries = 0;
    const first = stand(0.45);
    expect(Math.min(...first)).toBeCloseTo(holdingGap, 3);
    expect(queries).toBeGreaterThan(0);
    expect(queries).toBeLessThanOrEqual(544);
    queries = 0;
    expect(stand(0.46)).toEqual(first);
    expect(queries).toBe(0);
  }
});

test("Boot regions match connected ground at north risers and across the gym paving seam", () => {
  const f = northFlight;
  const oneRiser = offset(track, f.u - 4 * f.tread, f.v);
  const sideOfFlight = offset(track, f.u - 4 * f.tread, f.v + f.width / 2);
  const northRest = offset(track, f.u - 10 * f.tread - f.rest, f.v);
  const topTread = offset(track, f.u, f.v);
  const [x, z] = [gymStairPaving[1].x, gymStairPaving[1].z];
  const eastLip = x + (gymStairPaving[1].length * Math.cos(gymStairPaving[1].roll)) / 2;
  const centers = [
    offset(track, 0, 0),
    oneRiser,
    northRest,
    topTread,
    sideOfFlight,
    [x, z] as const,
    [eastLip, z] as const,
    [eastLip + 0.4, z] as const,
  ];
  for (const [x, z] of centers) {
    const west = x - 0.25;
    const east = x + 0.25;
    const north = z - 0.25;
    const south = z + 0.25;
    const local = bootSurfaceRegion(west, east, north, south, 0);
    expect(local).toBeDefined();
    expect(bootSurfaceRegion(west, east, north, south, storey)).toBeUndefined();
    for (const dx of [-0.25, -0.125, -1e-11, 0, 1e-11, 0.125, 0.25]) {
      for (const dz of [-0.25, 0, 0.25]) {
        const height = bootSurface(x + dx, z + dz, 0);
        const localHeight = typeof local === "number" ? local : local!.height(x + dx, z + dz);
        expect(localHeight).toBe(height!);
        expect(localHeight).toBeLessThanOrEqual(typeof local === "number" ? local : local!.maximum);
      }
    }
  }
  // The gym's first physical tread overlaps the paving at its south edge.
  expect(bootSurfaceRegion(x - 0.1, x + 0.1, 4.29, 4.31, 0)).toBeUndefined();
  const s = schools.find(({ name }) => name === "国际部")!.stair;
  expect(bootSurfaceRegion(s.x - 0.1, s.x + 0.1, s.turn - 0.1, s.turn + 0.1, 0)).toBeUndefined();
});

test("Boot regions are opt-in for static support and invalidate the sampled pose when changed", async () => {
  const actual = await rig();
  actual.drop.stop();
  actual.idle.reset().play();
  actual.mixer.update(0.1);
  actual.scene.position.y = 0.008;
  const landing = jetLanding(actual.scene);
  const positions = () => actual.boots.map((boot) => boot.getWorldPosition(new Vector3()).y);
  const native = positions();
  let calls = 0;
  let height = 0;
  const query = () => {
    calls++;
    return height;
  };
  const flat = () => 0;
  landing.adapt(0, 0, query, 0, false, undefined, 0, undefined, 0, flat);
  expect(calls).toBe(0);
  expect(positions()).toEqual(native);
  landing.restore();
  height = 0.15;
  landing.adapt(0, 0, query, 0);
  expect(calls).toBeGreaterThan(0);
  expect(positions()[0]!).toBeGreaterThan(native[0]! + 0.1);
  landing.restore();
  height = 0;
  landing.adapt(0, 0, query, undefined, false, undefined, 0, undefined, 0, flat);
  expect(positions()).toEqual(native);
  landing.restore();
  height = 0.15;
  landing.adapt(0, 0, query, undefined, false, undefined, 0, undefined, 0, flat);
  expect(positions()[0]!).toBeGreaterThan(native[0]! + 0.1);
});
