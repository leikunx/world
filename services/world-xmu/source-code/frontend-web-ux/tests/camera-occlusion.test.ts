import { expect, test } from "bun:test";
import * as T from "three";
import { firstHit, nearby } from "./camera-occlusion";

test("a restricted terrain ray still hits a real obstruction and restores the shared geometry", () => {
  const tile = new T.Mesh(new T.PlaneGeometry(32, 32, 64, 64), new T.MeshBasicMaterial());
  tile.position.set(-1086, 8, -355);
  tile.rotateX(-Math.PI / 2);
  tile.updateMatrixWorld();
  const parts = nearby([tile], new T.Box3().setFromObject(tile));
  expect(parts[0]!.sections!.length).toBeGreaterThan(1);
  const range = { ...tile.geometry.drawRange };
  const eye = tile.position.clone().add(new T.Vector3(1.2, 2, 3.3));
  for (const far of [1, 3]) {
    const ray = new T.Raycaster(eye, new T.Vector3(0, -1, 0), 0, far);
    const end = ray.ray.at(far, new T.Vector3());
    const segment = new T.Box3().expandByPoint(eye).expandByPoint(end).expandByScalar(1e-6);
    const reference = ray.intersectObject(tile, false)[0];
    const hit = firstHit(ray, segment, parts);
    expect(Boolean(hit)).toBe(far > 2);
    expect(hit?.faceIndex).toBe(reference?.faceIndex);
    expect(hit?.distance).toBe(reference?.distance);
    expect(tile.geometry.drawRange).toEqual(range);
  }
});
