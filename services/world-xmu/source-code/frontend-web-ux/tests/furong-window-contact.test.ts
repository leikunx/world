import { expect, test } from "bun:test";
import { Raycaster, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { map, span } from "../src/pages/home/geography";
import { bayWidth, frontagePlan } from "../src/pages/home/porch-plan";
import { along } from "../src/pages/home/public-places";
import { terrainHeight } from "../src/pages/home/relief";

const lot = 156167732;
const outline = map.buildings.find(([id]) => id === lot)![2];
const face = frontagePlan(outline, bayWidth(lot), lot)[0]!;
const u = face.width * (3.5 / face.bays - 0.5);
const old = { x: -256.87, z: -80.36, yaw: -0.076103054 };
const at = (u: number, v: number) => {
  const [x, z] = along(face, u, v);
  return { x, z };
};
const depth = ({ x, z }: { x: number; z: number }) =>
  (x - face.x) * Math.sin(face.yaw) + (z - face.z) * Math.cos(face.yaw);

test("Furong 11's graded sill projects into the reported avatar space", async () => {
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene: model } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  gradeBuildings(model);
  model.updateMatrixWorld(true);
  const block = model.getObjectByName("block_-2_-1_")!;
  const { x, z } = at(u, 1.65);
  const center = span(outline);
  const ray = new Raycaster(
    new Vector3(x, terrainHeight(center.x, center.z) + 1.15, z),
    new Vector3(-Math.sin(face.yaw), 0, -Math.cos(face.yaw)),
    0,
    1.5,
  );
  const hit = ray.intersectObject(block)[0]!;
  expect(depth(hit.point)).toBeCloseTo(0.5175, 2);
  expect(depth(old)).toBeLessThan(depth(hit.point));
});
