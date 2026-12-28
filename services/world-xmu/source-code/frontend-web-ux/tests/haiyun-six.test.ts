import { expect, test } from "bun:test";
import { InstancedMesh, Matrix4, Quaternion, Raycaster, Scene, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { haiyunBalconies } from "../src/pages/home/apartment-balconies";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus } from "../src/pages/home/campus";
import { residencePlan } from "../src/pages/home/east-plan";
import { Game } from "../src/pages/home/game";
import { fitHaiyunSixLintel, haiyunSixLintel } from "../src/pages/home/haiyun-six";
import { terrainHeight } from "../src/pages/home/relief";

const [x, z, yaw, width, depth] = residencePlan[0]!;
const sin = Math.sin(yaw);
const cos = Math.cos(yaw);
const base = terrainHeight(x, z);

function entrancePoint(v: number, y: number) {
  return new Vector3(x + v * sin, base + y, z + v * cos);
}

test("the archived six entrance trim exposes the door transom", async () => {
  const { scene } = await new GLTFLoader().parseAsync(
    await Bun.file(new URL("../public/assets/siming.glb", import.meta.url)).arrayBuffer(),
    "",
  );
  gradeBuildings(scene);
  scene.updateMatrixWorld(true);
  const eye = entrancePoint(10.21, 0.9 + 1.62);
  const transom = entrancePoint(depth / 2 + 1.11, 2.977);
  const ray = new Raycaster(eye, transom.clone().sub(eye).normalize(), 0, eye.distanceTo(transom));
  const changes: string[] = [];
  scene.traverse((mesh) => {
    if (!(mesh instanceof InstancedMesh) || mesh.userData.kind !== "block") return;
    const before = mesh.instanceMatrix.array.slice();
    const hits = ray.intersectObject(mesh).map((hit) => hit.instanceId);
    if (!fitHaiyunSixLintel(mesh)) return;
    const after = mesh.instanceMatrix.array;
    const changed: number[] = [];
    for (let i = 0; i < mesh.count; i++) {
      const row = i * 16;
      if (before.subarray(row, row + 16).some((value, j) => value !== after[row + j]))
        changed.push(i);
    }
    expect(changed).toHaveLength(1);
    const [index] = changed;
    expect(hits).toContain(index);
    expect(ray.intersectObject(mesh).map((hit) => hit.instanceId)).not.toContain(index);

    const center = new Vector3();
    const size = new Vector3();
    const angle = new Quaternion();
    const original = new Matrix4().fromArray(before, index! * 16);
    original.decompose(center, angle, size);
    const top = center.y + size.y / 2;
    const updated = new Matrix4();
    mesh.getMatrixAt(index!, updated);
    updated.decompose(center, angle, size);
    expect(size.x).toBeCloseTo(3.32, 5);
    expect(size.y).toBeCloseTo(haiyunSixLintel.height, 5);
    expect(size.z).toBeCloseTo(haiyunSixLintel.depth, 5);
    expect(center.y + size.y / 2).toBeCloseTo(top, 5);
    expect(center.y - size.y / 2).toBeGreaterThan(transom.y + 0.2);
    expect(fitHaiyunSixLintel(mesh)).toBe(false);
    changes.push(mesh.name);
  });
  expect(changes).toHaveLength(1);
});

test("the source model uses the same doorway trim and keeps the court-side schedule separate", () => {
  const lintelAt = entrancePoint(depth / 2 + haiyunSixLintel.setback, haiyunSixLintel.y);
  for (const court of [false, true]) {
    const c = new Campus(new Scene(), new Game());
    c.place(x, z, yaw);
    c.base = base;
    haiyunBalconies(c, width, depth, 3.22, court);
    const center = new Vector3();
    const size = new Vector3();
    const angle = new Quaternion();
    const fits = [...c.bins.values()].flat().filter(({ matrix }) => {
      matrix.decompose(center, angle, size);
      return (
        center.distanceTo(lintelAt) < 0.001 &&
        Math.abs(size.x - haiyunSixLintel.width) < 0.001 &&
        Math.abs(size.y - haiyunSixLintel.height) < 0.001 &&
        Math.abs(size.z - haiyunSixLintel.depth) < 0.001
      );
    });
    expect(fits).toHaveLength(court ? 0 : 1);
  }
});
