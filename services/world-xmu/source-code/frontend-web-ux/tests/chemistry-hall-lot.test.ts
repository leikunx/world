import { expect, test } from "bun:test";
import { InstancedMesh, type Group } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { splitCampus } from "../../development-automation/split-campus";
import { roofMap } from "../src/pages/home/blender-buildings";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { replaceChemistryHallLot } from "../src/pages/home/chemistry-hall-lot";
import { unpackSiming } from "../src/pages/home/siming-transfer";

const input = new URL("../public/assets/siming.glb", import.meta.url);
const neighbors = [
  [-1110, -435], // 卢嘉锡楼
  [-1030, -446], // 化学楼
  [-1020.07, -332.55], // 同安二
  [-1108.85, -318.5], // 囊萤楼
] as const;
const oldHall = [-1078.281, -372.01] as const;

function remove(scene: Group) {
  let count = 0;
  scene.traverse((child) => {
    if (!(child instanceof InstancedMesh)) return;
    const before = child.count;
    const removed = replaceChemistryHallLot(child);
    expect(child.count).toBe(before - removed);
    count += removed;
  });
  return count;
}

function roofHeights(scene: Group) {
  const roofs = roofMap();
  scene.traverse((child) => {
    if (child instanceof InstancedMesh && child.count) roofs.index(child);
  });
  return {
    oldHall: roofs.surfaces.height(...oldHall),
    neighbors: neighbors.map(([x, z]) => roofs.surfaces.height(x, z)),
  };
}

test("the original asset drops only the old hall roof and matched parts", async () => {
  const { scene } = await new GLTFLoader().parseAsync(await Bun.file(input).arrayBuffer(), "");
  gradeBuildings(scene);
  const before = roofHeights(scene);
  expect(before.oldHall).toBeGreaterThan(15);
  for (const height of before.neighbors) expect(height).toBeGreaterThan(10);
  expect(remove(scene)).toBe(498);
  const after = roofHeights(scene);
  expect(after.oldHall).toBeUndefined();
  expect(after.neighbors).toEqual(before.neighbors);
}, 10000);

test("the gate and district transfers carry the same source row ranges", async () => {
  const layers = await splitCampus(decodeURIComponent(input.pathname));
  let removed = 0;
  for (const bytes of [layers.gate, layers.district]) {
    const { scene } = await new GLTFLoader().parseAsync(unpackSiming(bytes), "");
    gradeBuildings(scene, true);
    removed += remove(scene);
  }
  expect(removed).toBe(498);
}, 10000);
