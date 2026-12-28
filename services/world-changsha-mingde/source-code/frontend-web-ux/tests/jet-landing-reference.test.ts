import { expect, test } from "bun:test";
import { AnimationMixer, Quaternion, Vector3, type Bone, type SkinnedMesh } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { jetLanding } from "../src/jet-landing";
import { bootSurface, bootSurfaceRegion, surface } from "../src/navigation";

const bytes = await Bun.file(new URL("../src/assets/changfeng.glb", import.meta.url)).arrayBuffer();
const x = -106.6;
const z = -64.2;
const floor = surface(x, z);
const support = (x: number, z: number) => bootSurface(x, z, 0);
const touchdown = {
  phase: "touchdown",
  height: floor,
  blend: 0,
  canopy: 0,
  flare: 0,
  compression: 1,
} as const;

async function avatar(offset: number) {
  const { scene, animations } = await new GLTFLoader().parseAsync(bytes, "");
  scene.position.set(x, floor + offset, z);
  scene.rotation.y = Math.PI;
  const mixer = new AnimationMixer(scene);
  const action = (name: string, rate: number) =>
    mixer.clipAction(animations.find((clip) => clip.name === name)!).setEffectiveTimeScale(rate);
  const drop = action("Drop", 0.79).play();
  drop.time = 0.027 * drop.getClip().duration;
  drop.fadeOut(0.18);
  const idle = action("Idle", 0.35).fadeIn(0.18).play();
  const bones: Bone[] = [];
  const shell: { mesh: SkinnedMesh; index: number }[] = [];
  scene.traverse((node) => {
    if ((node as Bone).isBone) bones.push(node as Bone);
    const mesh = node as SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    for (let index = 0; index < position!.count; index++) {
      const bone = mesh.skeleton.bones[skinIndex!.getX(index)];
      if (bone?.name.startsWith("Boot_") && skinWeight!.getX(index) === 1)
        shell.push({ mesh, index });
    }
  });
  const vertex = new Vector3();
  return {
    scene,
    mixer,
    drop,
    idle,
    pelvis: scene.getObjectByName("Pelvis")!,
    boots: [scene.getObjectByName("Boot_L")!, scene.getObjectByName("Boot_R")!],
    pose: () => bones.map(({ position, quaternion }) => [position.toArray(), quaternion.toArray()]),
    clearance() {
      scene.updateMatrixWorld(true);
      let gap = Infinity;
      for (const { mesh, index } of shell) {
        mesh.getVertexPosition(index, vertex).applyMatrix4(mesh.matrixWorld);
        gap = Math.min(gap, vertex.y - floor);
      }
      return gap;
    },
  };
}

for (const hz of [30, 60, 120]) {
  test(`Changfeng follows the reference flat weight transfer and foot release at ${hz} Hz`, async () => {
    const actual = await avatar(0.008);
    const reference = await avatar(0.022);
    const landing = jetLanding(actual.scene);
    let lowestPelvis = Infinity;
    let nearestBoot = Infinity;
    for (let frame = 0; frame <= Math.ceil(0.44 * hz); frame++) {
      const time = frame / hz;
      const pose = time < 0.44 ? { ...touchdown, compression: 1 - time / 0.44 } : undefined;
      landing.restore();
      actual.mixer.update(1 / hz);
      reference.mixer.update(1 / hz);
      landing.apply(pose, time, true);
      landing.adapt(
        floor,
        floor,
        support,
        0,
        false,
        undefined,
        0,
        pose?.phase,
        time,
        bootSurfaceRegion,
      );

      expect(actual.pose()).toEqual(reference.pose());
      expect(actual.drop.time).toBe(reference.drop.time);
      expect(actual.idle.time).toBe(reference.idle.time);
      expect(actual.idle.getEffectiveWeight()).toBe(reference.idle.getEffectiveWeight());
      const gap = actual.clearance();
      expect(gap).toBeCloseTo(reference.clearance(), 10);
      expect(gap).toBeGreaterThanOrEqual(0.006);
      nearestBoot = Math.min(nearestBoot, gap);
      lowestPelvis = Math.min(lowestPelvis, actual.pelvis.position.y);
    }
    expect(nearestBoot).toBeLessThan(0.01);
    expect(actual.pelvis.position.y - lowestPelvis).toBeGreaterThan(0.025);
    expect(actual.clearance()).toBeCloseTo(0.02318778, 7);
  });

  test(`Changfeng plants both boots through a stationary flat touchdown at ${hz} Hz`, async () => {
    const actual = await avatar(0.008);
    const native = await avatar(0.008);
    const landing = jetLanding(actual.scene);
    const up = new Vector3(0, 1, 0);
    const plantedRotation = actual.boots.map((boot, index) =>
      boot
        .getWorldQuaternion(new Quaternion())
        .premultiply(new Quaternion().setFromAxisAngle(up, index ? 0.047 : -0.047))
        .normalize(),
    );
    const bootPosition = new Vector3();
    const bootRotation = new Quaternion();
    for (let frame = 0; frame <= Math.ceil(0.55 * hz); frame++) {
      const time = frame / hz;
      const pose = time < 0.44 ? { ...touchdown, compression: 1 - time / 0.44 } : undefined;
      landing.restore();
      actual.mixer.update(1 / hz);
      native.mixer.update(1 / hz);
      expect(actual.pose()).toEqual(native.pose());
      landing.apply(pose, time, true);
      landing.adapt(
        floor,
        floor,
        support,
        0,
        false,
        undefined,
        0,
        pose?.phase,
        time,
        bootSurfaceRegion,
        undefined,
        true,
      );

      for (const [index, boot] of actual.boots.entries()) {
        // Relative to the corresponding planted ankle on the pinned Siming replay.
        boot.getWorldPosition(bootPosition);
        expect(bootPosition.x - x).toBeCloseTo(index ? 0.15 : -0.15, 3);
        expect(bootPosition.y - floor).toBeCloseTo(0.108, 5);
        expect(bootPosition.z - z).toBeCloseTo(0.041, 3);
        expect(
          boot.getWorldQuaternion(bootRotation).normalize().angleTo(plantedRotation[index]!),
        ).toBeLessThan(1e-6);
      }
      expect(actual.clearance()).toBeGreaterThanOrEqual(0.008);
      expect(actual.clearance()).toBeLessThan(0.009);
    }

    landing.restore();
    expect(actual.pose()).toEqual(native.pose());
  });
}

test("Flat touchdown lifts a penetrating shell without changing its knee or ankle angles", async () => {
  const actual = await avatar(-0.012);
  actual.mixer.update(1 / 60);
  const landing = jetLanding(actual.scene);
  const native = actual.pose();
  landing.apply(touchdown, 1, true);
  expect(actual.clearance()).toBeLessThan(0);
  landing.adapt(floor, floor, support, 0, false, undefined, 0, "touchdown", 1, bootSurfaceRegion);

  expect(actual.clearance()).toBeCloseTo(0.006, 10);
  expect(actual.pose()).toEqual(native);
  landing.restore();
  expect(actual.clearance()).toBeLessThan(0);
  expect(actual.pose()).toEqual(native);
});
