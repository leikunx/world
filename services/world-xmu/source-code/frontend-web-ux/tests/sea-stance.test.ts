import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createFlight, type FlightState } from "../src/pages/home/roster-flight";

const hover: FlightState = {
  flying: true,
  falling: false,
  biking: false,
  firstPerson: false,
  closeCamera: false,
  speed: 0,
  boosted: false,
  player: { yaw: 0 },
};

async function rig(character: "linyu" | "zhiqing") {
  const source = new URL(`../public/assets/${character}.glb`, import.meta.url);
  const file = await Bun.file(source).arrayBuffer();
  const header = new DataView(file);
  const length = header.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 20, length)));
  // Use the actual joint transforms, keyframes and vertices without decoding
  // the cosmetic image materials in Bun's headless environment.
  json.materials = json.materials.map(({ name }: { name: string }) => ({ name }));
  delete json.images;
  delete json.textures;
  delete json.samplers;
  const data = new TextEncoder().encode(JSON.stringify(json));
  const padded = (data.length + 3) & ~3;
  const binary = new Uint8Array(file, 20 + length);
  const stripped = new Uint8Array(20 + padded + binary.length);
  const target = new DataView(stripped.buffer);
  stripped.set(new Uint8Array(file, 0, 20));
  target.setUint32(8, stripped.byteLength, true);
  target.setUint32(12, padded, true);
  stripped.fill(0x20, 20, 20 + padded);
  stripped.set(data, 20);
  stripped.set(binary, 20 + padded);
  const asset = await new GLTFLoader().parseAsync(stripped.buffer, "");
  const hero = asset.scene;
  const group = new T.Group();
  group.position.set(9, 3, -11);
  group.rotation.set(0.05, 1.13, -0.07, "YXZ");
  group.add(hero);
  hero.rotation.y = Math.PI;
  hero.position.set(0.025, 0.04, -0.015);
  let grip: T.SkinnedMesh | undefined;
  hero.traverse((node) => {
    if (node instanceof T.SkinnedMesh && (node.material as T.Material).name === "Grip") grip = node;
  });
  expect(grip).toBeDefined();
  return { hero, group, grip: grip!, animations: asset.animations };
}

for (const character of ["linyu", "zhiqing"] as const) {
  test(`${character} shifts weight through launch, turns and touchdown with real soles on the board`, async () => {
    const { hero, group, grip, animations } = await rig(character);
    const mixer = new T.AnimationMixer(hero);
    mixer.clipAction(animations.find((clip) => clip.name === "Hover")!).play();
    mixer.update(0.3);
    const left = hero.getObjectByName("Boot_L")!;
    const right = hero.getObjectByName("Boot_R")!;
    const hip = hero.getObjectByName("Pelvis")!;
    const knee = hero.getObjectByName("Shin_L")!;
    const hand = hero.getObjectByName("Hand_L")!;
    const shoulder = hero.getObjectByName("UpperArm_L")!;
    const head = hero.getObjectByName("Head")!;
    const pose = (bone: T.Object3D) => hero.worldToLocal(bone.getWorldPosition(new T.Vector3()));
    const heading = () => {
      const inverse = hero.getWorldQuaternion(new T.Quaternion()).invert();
      return head.getWorldQuaternion(new T.Quaternion()).premultiply(inverse);
    };
    const kneeFlex = () => {
      const joint = pose(knee);
      return Math.PI - pose(hip).sub(joint).angleTo(pose(left).sub(joint));
    };
    const flight = createFlight(group, hero, character);
    const dt = 0.02;
    let time = 0;

    function advance(state: FlightState, frames: number) {
      for (let i = 0; i < frames; i++) {
        flight.resetPose();
        mixer.update(dt);
        time += dt;
        flight.update(state, time, dt);
      }
    }

    function deck() {
      return group.getObjectByName("Sea · transparent board")!;
    }

    function soles() {
      group.updateMatrixWorld(true);
      const intoBoard = deck().matrixWorld.clone().invert().multiply(grip.matrixWorld);
      const positions = grip.geometry.getAttribute("position");
      const ranges = [new T.Box3(), new T.Box3()];
      for (let i = 0; i < positions.count; i++) {
        const vertex = new T.Vector3().fromBufferAttribute(positions, i);
        if (vertex.y > 0.01) continue;
        const bounds = ranges[vertex.x > 0 ? 0 : 1]!;
        bounds.expandByPoint(grip.applyBoneTransform(i, vertex).applyMatrix4(intoBoard));
      }
      for (const bounds of ranges) {
        expect(bounds.min.y).toBeGreaterThan(0.004);
        expect(bounds.min.y).toBeLessThan(0.019);
        expect(bounds.min.x).toBeGreaterThan(-0.25);
        expect(bounds.max.x).toBeLessThan(0.25);
      }
      return ranges.map((bounds) => bounds.getCenter(new T.Vector3()));
    }

    advance({ ...hover, flying: false }, 1);
    advance(hover, 8);
    const launchHip = pose(hip).y;
    const launchFlex = kneeFlex();
    advance(hover, 30);
    const hoverHip = pose(hip).y;
    expect(hoverHip - launchHip).toBeGreaterThan(0.05);
    expect(launchFlex - kneeFlex()).toBeGreaterThan(0.14);
    expect(pose(hand).y).toBeLessThan(pose(shoulder).y - 0.2);
    const lead = character === "linyu" ? 1 : -1;
    const feet = soles();
    expect((pose(left).z - pose(right).z) * lead).toBeGreaterThan(0.39);
    expect((feet[1]!.z - feet[0]!.z) * lead).toBeGreaterThan(0.4);

    advance({ ...hover, speed: 32, boosted: true }, 24);
    expect(hoverHip - pose(hip).y).toBeGreaterThan(0.095);
    soles().forEach((foot, i) => expect(foot.distanceTo(feet[i]!)).toBeLessThan(0.003));
    for (const direction of [-1, 1]) {
      advance({ ...hover, speed: 20 }, 14);
      const flatHip = pose(hip).x;
      const flatHead = heading();
      for (let i = 1; i <= 12; i++) {
        advance({ ...hover, speed: 20, player: { yaw: i * 0.048 * direction } }, 1);
      }
      expect((flatHip - pose(hip).x) * direction).toBeGreaterThan(0.052);
      expect(flatHead.angleTo(heading())).toBeGreaterThan(0.05);
      soles().forEach((foot, i) => expect(foot.distanceTo(feet[i]!)).toBeLessThan(0.003));
    }

    advance({ ...hover, falling: true, touchdownClearance: 0.12 }, 21);
    expect(hoverHip - pose(hip).y).toBeGreaterThan(0.045);
    soles().forEach((foot, i) => expect(foot.distanceTo(feet[i]!)).toBeLessThan(0.003));
    advance({ ...hover, flying: false }, 5);
    soles();
    advance({ ...hover, flying: false }, 35);
    expect(group.getObjectByName("Flight · sea")!.visible).toBe(false);
    advance({ ...hover, closeCamera: true }, 35);
    expect(group.getObjectByName("Flight · sea")!.visible).toBe(false);
    expect(pose(hand).y).toBeLessThan(pose(shoulder).y - 0.2);

    flight.resetPose();
    const mixerArm = hand.quaternion.clone();
    const mixerHip = hip.position.clone();
    flight.update(hover, time, 0);
    expect(mixerArm.angleTo(hand.quaternion)).toBeGreaterThan(0.2);
    expect(mixerHip.distanceTo(hip.position)).toBeGreaterThan(0.03);
    flight.dispose();
    expect(hand.quaternion.toArray()).toEqual(mixerArm.toArray());
    expect(hip.position.toArray()).toEqual(mixerHip.toArray());
    expect(group.children).toEqual([hero]);
  });
}
