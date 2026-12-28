import { expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import { Group, InstancedMesh, Raycaster, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { splitCampus } from "../../development-automation/split-campus";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { finishHaiyunSkyline } from "../src/pages/home/college-haiyun-skyline";
import { academics, teachingGate } from "../src/pages/home/east-plan";
import { terrainHeight } from "../src/pages/home/relief";
import { unpackSiming } from "../src/pages/home/siming-transfer";

const file = fileURLToPath(new URL("../public/assets/siming.glb", import.meta.url));
const detailName = "Haiyun phase 1 roof frames and crown";
const eyes = [
  [960, 9.605, 574],
  [950, 9.99, 550],
  [945, 9.732, 571],
] as const;

function point(x: number, z: number, yaw: number, u: number, h: number, v: number) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return new Vector3(x + u * c + v * s, terrainHeight(x, z) + h, z - u * s + v * c);
}

function pick(scene: Group, start: Vector3, end: Vector3, margin = 0) {
  const delta = end.clone().sub(start);
  const ray = new Raycaster(start, delta.clone().normalize(), 0, delta.length() + margin);
  return ray.intersectObject(scene)[0];
}

async function decode(bytes: ArrayBuffer, partial = false) {
  const { scene } = await new GLTFLoader().parseAsync(bytes, "");
  gradeBuildings(scene, partial);
  scene.updateMatrixWorld(true);
  return scene;
}

function proveCrownAndRakes(scene: Group) {
  const tower = (u: number, h: number, v: number) => point(929, 446, teachingGate.yaw, u, h, v);
  const edgeStart = tower(6, 31.19, 0);
  const edgeEnd = tower(-6, 31.19, 0);
  const openFrom = tower(0, 34.5, 0);
  const openTo = tower(0, 30, 0);
  const oldCapHeight = pick(scene, openFrom, openTo)!.point.y;
  expect(pick(scene, edgeStart, edgeEnd)).toBeDefined();
  expect(finishHaiyunSkyline(scene)).toEqual({ wings: 3, crown: true });
  scene.updateMatrixWorld(true);
  expect(pick(scene, edgeStart, edgeEnd)).toBeUndefined();
  expect(pick(scene, openFrom, openTo)).toBeUndefined();
  expect(pick(scene, tower(0, 34.5, 3.645), tower(0, 31, 3.645))!.point.y).toBeCloseTo(
    oldCapHeight,
    2,
  );

  const detail = scene.getObjectByName(detailName);
  expect(detail).toBeInstanceOf(InstancedMesh);
  for (const [x, z, yaw] of academics.slice(1, 4)) {
    const p = (u: number, h: number, v: number) => point(x, z, yaw, u, h, v);
    const high = p(-12.05, 30.1, -13.52);
    const slope = p(-12.05, 27.23, -5);
    // Street-side views pick the actual pale beam before the stepped facade.
    for (const eye of eyes) {
      const start = new Vector3(...eye);
      expect(pick(scene, start, high, 0.15)?.object).toBe(detail);
      expect(pick(scene, start, slope, 0.15)?.object).toBe(detail);
    }
    // The terracotta roof itself is still present directly inside the beam.
    const roof = pick(scene, p(0, 34, -9), p(0, 23.5, -9));
    expect(roof?.object).not.toBe(detail);
    expect(roof?.point.y).toBeGreaterThan(terrainHeight(x, z) + 27);
  }

  const again = finishHaiyunSkyline(scene);
  expect(again).toEqual({ wings: 0, crown: false });
  expect(scene.children.filter((child) => child.name === detailName)).toHaveLength(1);
  return detail as InstancedMesh;
}

test("332 roof frames and open crown are visible from the registered street angles", async () => {
  const scene = await decode(await Bun.file(file).arrayBuffer());
  const detail = proveCrownAndRakes(scene);
  expect(detail.count).toBeLessThan(85);
});

test("the district transfer has the same roof and crown, with no entrance-layer additions", async () => {
  const { gate, district } = await splitCampus(file);
  const gateScene = await decode(unpackSiming(gate), true);
  expect(finishHaiyunSkyline(gateScene)).toEqual({ wings: 0, crown: false });
  expect(gateScene.getObjectByName(detailName)).toBeUndefined();
  const scene = await decode(unpackSiming(district), true);
  const detail = proveCrownAndRakes(scene);
  const full = await decode(await Bun.file(file).arrayBuffer());
  finishHaiyunSkyline(full);
  const other = full.getObjectByName(detailName) as InstancedMesh;
  expect(detail.instanceMatrix.array).toEqual(other.instanceMatrix.array);
  expect(detail.instanceColor!.array).toEqual(other.instanceColor!.array);
});
