import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { fileURLToPath } from "node:url";
import { splitCampus } from "../../development-automation/split-campus";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { finishQinyeGallery } from "../src/pages/home/qinye-gallery-finish";
import { qinyeChairs } from "../src/pages/home/qinye-gallery-plan";
import { unpackSiming } from "../src/pages/home/siming-transfer";

const file = fileURLToPath(new URL("../public/assets/siming.glb", import.meta.url));
const ground = "disk_-3_-2_";
const columns = "wall_-3_-2_";
const furniture = "block_-3_-2_";

async function revised(bytes: ArrayBuffer, partial = false) {
  const { scene } = await new GLTFLoader().parseAsync(bytes, "");
  gradeBuildings(scene, partial);
  const seen: Record<string, { removed: number; counts: number[]; matrices: number[][] }> = {};
  const models: T.InstancedMesh[] = [];
  scene.traverse((child) => {
    if (!(child instanceof T.InstancedMesh)) return;
    const before = child.count;
    const result = finishQinyeGallery(child);
    if (!result) return;
    expect(before - child.count).toBe(result.count);
    expect(child.instanceColor?.count).toBeGreaterThanOrEqual(child.count);
    seen[child.name] = {
      removed: result.count,
      counts: result.groups.map((part) => part.count),
      matrices: result.groups.map((part) => Array.from(part.instanceMatrix.array)),
    };
    models.push(child, ...result.groups);
  });
  return { seen, models };
}

test("勤业餐厅 · exactly the same source instances are revised in full or streamed district layers", async () => {
  const full = await revised(await Bun.file(file).arrayBuffer());
  expect(full.seen[furniture]?.removed).toBe(105);
  expect(full.seen[furniture]?.counts).toEqual([18, 48]);
  expect(full.seen[columns]?.removed).toBe(7);
  expect(full.seen[columns]?.counts).toEqual([7]);
  expect(full.seen[ground]?.removed).toBe(1);
  expect(full.seen[ground]?.counts).toEqual([1]);

  const { gate, district } = await splitCampus(file);
  expect((await revised(unpackSiming(gate), true)).seen).toEqual({});
  expect((await revised(unpackSiming(district), true)).seen).toEqual(full.seen);

  const chair = qinyeChairs[0]!;
  const ray = new T.Raycaster(
    new T.Vector3(chair.x, chair.seatY + 0.07, chair.z),
    new T.Vector3(0, -1, 0),
    0,
    0.14,
  );
  const hits = ray.intersectObjects(full.models);
  expect(new Set(hits.map((hit) => hit.object))).toHaveProperty("size", 1);
  expect(hits[0]?.point.y).toBeCloseTo(chair.seatY, 2);
  const material = (hits[0]?.object as T.InstancedMesh).material as T.MeshPhongMaterial;
  expect(material.color.getHexString()).toBe("f8f8f3");
}, 20000);

test("勤业餐厅 · an incomplete batch keeps its original instances", async () => {
  const { scene } = await new GLTFLoader().parseAsync(await Bun.file(file).arrayBuffer(), "");
  gradeBuildings(scene);
  const batch = scene.getObjectByName(furniture) as T.InstancedMesh;
  batch.count -= 1;
  const transforms = batch.instanceMatrix.array.slice();
  const colors = batch.instanceColor?.array.slice();
  const remaining = batch.count;
  expect(() => finishQinyeGallery(batch)).toThrow("勤业餐厅旧模型与分组记录不匹配");
  expect(batch.count).toBe(remaining);
  expect(batch.instanceMatrix.array).toEqual(transforms);
  expect(batch.instanceColor?.array).toEqual(colors);
});
