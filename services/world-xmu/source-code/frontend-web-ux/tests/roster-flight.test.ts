import { expect, test } from "bun:test";
import * as T from "three";
import type { Character } from "../../backend-service/characters";
import { createFlight, type FlightState } from "../src/pages/home/roster-flight";

const active: FlightState = {
  flying: true,
  falling: false,
  biking: false,
  firstPerson: false,
  closeCamera: false,
  speed: 0,
  boosted: false,
  player: { yaw: 0 },
};
const landed = { ...active, flying: false };

function aRig() {
  const scene = new T.Scene();
  const group = new T.Group();
  group.position.set(13, 7, 9);
  group.rotation.set(0.12, -0.3, -0.06);
  const hero = new T.Group();
  hero.rotation.y = Math.PI;
  hero.position.set(0.02, 0.01, 0.04);
  group.add(hero);
  scene.add(group);
  function joint(name: string, x: number, y: number, z: number) {
    const bone = new T.Bone();
    bone.name = name;
    bone.position.set(x, y, z);
    hero.add(bone);
    return bone;
  }
  const right = joint("Hand_R", -0.39, 1.21, 0.14);
  const left = joint("Hand_L", 0.45, 1.1, 0.28);
  const bootL = joint("Boot_L", 0.14, 0.1, 0.15);
  const bootR = joint("Boot_R", -0.12, 0.09, -0.09);
  bootL.rotation.x = bootR.rotation.x = Math.PI / 2;
  joint("UpperArm_L", 0.18, 1.41, 0);
  joint("UpperArm_R", -0.18, 1.41, 0);
  joint("Head", 0, 1.57, 0.014);
  joint("Torso", 0, 1.08, -0.02);
  return { scene, group, hero, right, left, bootL, bootR };
}

function child(group: T.Group, name: string) {
  const node = group.getObjectByName(name);
  expect(node).toBeDefined();
  return node!;
}

function pointAt(group: T.Group, bone: T.Bone) {
  return group.worldToLocal(bone.localToWorld(new T.Vector3(0, 0.055, 0)));
}

test("flight gear is built on first visible flight, stows on landing and resets after a frame gap", () => {
  const { scene, group, hero } = aRig();
  const registered: T.Object3D[] = [];
  scene.userData.lightAddedMeshes = (node: T.Object3D) => registered.push(node);
  const flight = createFlight(group, hero, "lingchuan");
  const root = child(group, "Flight · sword");
  flight.update(landed, 0, 0);
  flight.update({ ...active, firstPerson: true }, 0.02, 0.02);
  expect(root.visible).toBe(false);
  expect(root.children).toHaveLength(0);

  flight.update(active, 0.04, 0.02);
  expect(root.visible).toBe(true);
  expect(registered).toEqual([root]);

  // A suspended frame arrives with the simulation delta capped by the caller.
  flight.update(active, 3, 0.12);
  const sword = child(group, "Sword · jade and steel");
  expect(sword.scale.x).toBeCloseTo(1);
  flight.update(landed, 3.02, 0.02);
  expect(root.visible).toBe(true);
  for (let n = 1; n < 36; n++) flight.update(landed, 3.02 + n / 50, 1 / 50);
  expect(root.visible).toBe(false);
  flight.update({ ...active, closeCamera: true }, 4, 0.12);
  expect(root.visible).toBe(false);
  flight.update(active, 4.02, 0.02);
  expect(root.visible).toBe(true);
  flight.update({ ...active, biking: true }, 4.04, 0.02);
  expect(root.visible).toBe(false);
  flight.dispose();
});

test("sword and board remain under the animated boots in a tilted scene", () => {
  const cases = [
    ["tingxue", "Sword · jade and steel", 0],
    ["zhiqing", "Sea · transparent board", -0.04],
  ] as const;
  for (const [character, name, height] of cases) {
    const { group, hero, bootL, bootR } = aRig();
    const flight = createFlight(group, hero, character);
    flight.update(active, 3, 0);
    const deck = child(group, name);
    expect(deck.position.y).toBeCloseTo(height + hero.position.y, 5);
    expect(deck.scale.x).toBeCloseTo(1, 5);

    const previous = deck.position.clone();
    bootL.position.z += 0.09;
    bootR.position.x -= 0.14;
    flight.update(active, 3.02, 0.02);
    expect(deck.position.x - previous.x).toBeCloseTo(0.07, 4);
    expect(deck.position.z - previous.z).toBeCloseTo(-0.045, 4);
    expect(deck.position.y).toBeCloseTo(previous.y, 5);
    flight.dispose();
  }
});

test("fan and reel follow the correct moving hand and the bridle starts at the reel", () => {
  const { group, hero, right, left } = aRig();
  const fox = createFlight(group, hero, "qitang");
  fox.update(active, 0, 0);
  const fan = child(group, "Fox · folding silk sail");
  expect(fan.position.distanceTo(pointAt(group, right))).toBeLessThan(1e-5);
  right.position.x -= 0.19;
  right.rotation.z = 0.62;
  fox.update(active, 0.02, 0.02);
  expect(fan.position.distanceTo(pointAt(group, right))).toBeLessThan(1e-5);
  fox.dispose();

  const sea = createFlight(group, hero, "linyu");
  sea.update(active, 1, 0);
  left.position.y += 0.21;
  sea.update(active, 1.02, 0.02);
  const reel = child(group, "Sea · hand reel");
  const line = child(group, "Sea · kite bridle") as T.InstancedMesh;
  expect(reel.position.distanceTo(pointAt(group, left))).toBeLessThan(1e-5);
  const matrix = new T.Matrix4();
  line.getMatrixAt(0, matrix);
  const start = new T.Vector3(0, -0.5, 0).applyMatrix4(matrix);
  expect(start.distanceTo(reel.position)).toBeLessThan(1e-5);
  sea.dispose();
});

test("black wings anchor behind the shoulders, pull in on the inside of a turn and pack near touchdown", () => {
  const { group, hero } = aRig();
  const flight = createFlight(group, hero, "chenzhou");
  flight.update(active, 2, 0);
  const mantle = child(group, "Night · shoulder mantle");
  const left = child(group, "Night · left wing");
  const right = child(group, "Night · right wing");
  expect(mantle.position.z).toBeGreaterThan(hero.position.z + 0.125);
  expect(new T.Box3().setFromObject(mantle).getSize(new T.Vector3()).x).toBeGreaterThan(3.8);
  for (let n = 1; n <= 14; n++) {
    flight.update({ ...active, speed: 28, player: { yaw: n * 0.06 } }, 2 + n / 50, 1 / 50);
  }
  expect(right.rotation.y).toBeLessThan(-0.25);
  expect(Math.abs(left.rotation.y)).toBeLessThan(0.15);
  for (let n = 1; n <= 24; n++) {
    flight.update({ ...active, falling: true, touchdownClearance: 0.1 }, 2.28 + n / 50, 1 / 50);
  }
  expect(mantle.scale.x).toBeLessThan(0.89);
  flight.dispose();
});

test("switching avatars releases only flight-owned render resources once", () => {
  const { group, hero } = aRig();
  const flight = createFlight(group, hero, "yelan");
  flight.update(active, 1, 0);
  const root = child(group, "Flight · night");
  const track = new Set<T.Material | T.BufferGeometry | T.InstancedMesh>();
  root.traverse((node) => {
    if (node instanceof T.Mesh) {
      track.add(node.geometry);
      track.add(node.material as T.Material);
      if (node instanceof T.InstancedMesh) track.add(node);
    }
  });
  let releases = 0;
  const disposed = () => releases++;
  for (const resource of track) {
    if (resource instanceof T.Material) resource.addEventListener("dispose", disposed);
    else if (resource instanceof T.BufferGeometry) resource.addEventListener("dispose", disposed);
    else resource.addEventListener("dispose", disposed);
  }
  flight.dispose();
  flight.dispose();
  flight.update(active, 2, 0);
  expect(releases).toBe(track.size);
  expect(root.parent).toBeNull();
  expect(group.children).toEqual([hero]);
});

test("jet and mech keep their dedicated flight assemblies", () => {
  for (const character of ["lanyu", "changfeng", "qingxian", "linling"] satisfies Character[]) {
    const { group, hero } = aRig();
    const flight = createFlight(group, hero, character);
    flight.update(active, 1, 0);
    flight.dispose();
    expect(group.children).toEqual([hero]);
  }
});
