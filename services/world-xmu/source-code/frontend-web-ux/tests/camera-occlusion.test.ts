import { expect, test } from "bun:test";
import * as T from "three";
import { firstHit, nearby, staticRays } from "./camera-occlusion";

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

test("indexed and plain static meshes give Three's hits in order without changing draw ranges", () => {
  const grid = new T.PlaneGeometry(8, 8, 16, 16);
  const back = new T.Mesh(grid);
  const front = new T.Mesh(grid.toNonIndexed());
  front.position.z = 1;
  front.updateMatrixWorld();
  const objects = [back, front];
  const cast = staticRays(objects);
  const ranges = objects.map((mesh) => ({ ...mesh.geometry.drawRange }));
  for (const x of [-4, 0, 1.125, 5]) {
    for (const far of [1.5, 3]) {
      const ray = new T.Raycaster(new T.Vector3(x, 0.25, 2), new T.Vector3(0, 0, -1), 0, far);
      const expected = ray.intersectObjects<T.Mesh>(objects, false);
      const hits = cast(ray);
      expect(hits).toHaveLength(expected.length);
      hits.forEach((hit, i) => {
        expect(hit.object).toBe(expected[i]!.object);
        expect(hit.faceIndex).toBe(expected[i]!.faceIndex);
        expect(hit.distance).toBe(expected[i]!.distance);
        expect(hit.point).toEqual(expected[i]!.point);
      });
      expect(objects.map((mesh) => mesh.geometry.drawRange)).toEqual(ranges);
    }
  }
});
