import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { characters } from "../../backend-service/characters";
import { diningSitPose } from "../src/pages/home/dining-sit-pose";

const chair = { y: 13.8, seatY: 13.8 + 0.485 };
const standingOffset = 0.022;
const tableNear = 0.34;
const tableUnderside = 0.71;
const tableTop = 0.8;
const sides = ["L", "R"] as const;

async function avatar(name: string) {
  const file = new URL(`../public/assets/${name}.glb`, import.meta.url);
  const { scene: hero, animations } = await new GLTFLoader()
    .register(() => ({ name: "unused-image", loadTexture: async () => new T.Texture() }))
    .parseAsync(await Bun.file(file).arrayBuffer(), "");
  const world = new T.Group();
  world.position.set(-465, chair.y + standingOffset, -410);
  world.rotation.y = -0.89;
  world.add(hero);
  hero.rotation.y = Math.PI;
  const seat = diningSitPose(hero)!;
  const mixer = new T.AnimationMixer(hero);
  const idle = mixer.clipAction(animations.find(({ name }) => name === "Idle")!).play();
  const run = mixer.clipAction(animations.find(({ name }) => name === "Run")!);
  return { hero, seat, mixer, idle, run };
}

function point(hero: T.Object3D, name: string) {
  const pos = hero.getObjectByName(name)!.getWorldPosition(new T.Vector3());
  hero.worldToLocal(pos);
  pos.y += standingOffset;
  return pos;
}

function skinnedClearance(hero: T.Object3D) {
  hero.updateWorldMatrix(true, false);
  hero.updateMatrixWorld(true);
  const inverse = hero.matrixWorld.clone().invert();
  const local = new T.Matrix4();
  const point = new T.Vector3();
  const sole = { Boot_L: Infinity, Boot_R: Infinity };
  let insideTable = 0;
  hero.traverse((mesh) => {
    if (!(mesh instanceof T.SkinnedMesh)) return;
    mesh.skeleton.update();
    local.multiplyMatrices(inverse, mesh.matrixWorld);
    const joints = mesh.geometry.getAttribute("skinIndex");
    const weights = mesh.geometry.getAttribute("skinWeight");
    for (let vertex = 0; vertex < joints.count; vertex++) {
      mesh.getVertexPosition(vertex, point).applyMatrix4(local);
      point.y += standingOffset;
      if (point.z > tableNear && point.y > tableUnderside && point.y < tableTop) insideTable++;

      let strongest = 0;
      for (let i = 1; i < joints.itemSize; i++) {
        if (weights.getComponent(vertex, i) > weights.getComponent(vertex, strongest))
          strongest = i;
      }
      const bone = mesh.skeleton.bones[joints.getComponent(vertex, strongest)]!.name;
      if (bone === "Boot_L" || bone === "Boot_R") sole[bone] = Math.min(sole[bone], point.y);
    }
  });
  return { sole, insideTable };
}

function boneTransforms(hero: T.Object3D) {
  const state: number[][] = [];
  hero.traverse((bone) => {
    if (bone instanceof T.Bone)
      state.push([...bone.position.toArray(), ...bone.quaternion.toArray()]);
  });
  return state;
}

for (const name of [...Object.keys(characters), "egret"]) {
  test(`${name} sits with bent knees and both soles on the floor, then returns to the Run action`, async () => {
    const { hero, seat, mixer, idle, run } = await avatar(name);
    mixer.update(0.35);
    const standing = boneTransforms(hero);
    seat.pose(chair);
    expect(point(hero, "Pelvis").y).toBeCloseTo(chair.seatY - chair.y + 0.1, 4);
    expect(point(hero, "Head").y).toBeGreaterThan(0.99);
    for (const side of sides) {
      const hip = point(hero, "Thigh_" + side);
      const knee = point(hero, "Shin_" + side);
      const boot = point(hero, "Boot_" + side);
      expect(knee.z - hip.z).toBeGreaterThan(0.26);
      expect(knee.y).toBeLessThan(tableUnderside - 0.05);
      expect(Math.PI - hip.sub(knee).angleTo(boot.sub(knee))).toBeGreaterThan(1.05);
      expect(point(hero, "Hand_" + side).z).toBeLessThan(tableNear - 0.11);
    }
    const { sole, insideTable } = skinnedClearance(hero);
    for (const gap of Object.values(sole)) {
      expect(gap).toBeGreaterThan(0);
      expect(gap).toBeLessThan(0.02);
    }
    expect(insideTable).toBe(0);

    seat.pose(chair);
    seat.reset();
    expect(boneTransforms(hero)).toEqual(standing);
    for (let i = 0; i < 12; i++) {
      seat.reset();
      mixer.update(1 / 60);
      seat.pose(chair);
    }
    seat.reset();
    idle.fadeOut(0.18);
    run.reset().fadeIn(0.18).play();
    mixer.update(0.38);
    expect(point(hero, "Pelvis").y).toBeGreaterThan(0.81);
  });
}
