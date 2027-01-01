import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { libraryForecourt } from "../src/pages/home/library-forecourt";
import { libraryLocal, libraryPoint } from "../src/pages/home/library-frame";
import { library } from "../src/pages/home/library-steps";

type Point = [number, number, number];

function world([x, y, z]: Point) {
  const p = libraryPoint(x * library.scale, z);
  return new T.Vector3(p.x, library.base + y, p.z);
}

test("the existing high arch carries a recessed soffit, jambs and beam above the glazed doors", async () => {
  const campus = new Campus(new T.Scene(), new Game());
  libraryForecourt(campus);
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene: buildings } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  gradeBuildings(buildings);
  buildings.updateMatrixWorld();

  const parts: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>[] = [];
  const aroundArch = new T.Box3().setFromPoints(
    [-4, 4].flatMap((x) => [world([x, 1.99, -1]), world([x, 12.55, 2.75])]),
  );
  const bounds = new T.Box3();
  const material = new T.MeshBasicMaterial();
  function include(geometry: T.BufferGeometry, matrix: T.Matrix4, name: string, tint?: T.Color) {
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    if (!bounds.copy(geometry.boundingBox!).applyMatrix4(matrix).intersectsBox(aroundArch)) return;
    const part = new T.Mesh(geometry, tint ? new T.MeshBasicMaterial({ color: tint }) : material);
    part.name = name;
    part.matrixWorld.copy(matrix);
    parts.push(part);
  }
  const matrix = new T.Matrix4();
  buildings.traverse((object) => {
    if (!(object instanceof T.InstancedMesh)) return;
    for (let i = 0; i < object.count; i++) {
      object.getMatrixAt(i, matrix);
      include(object.geometry, matrix.premultiply(object.matrixWorld), object.userData.kind);
    }
  });
  for (const [geometry, entries] of campus.bins)
    for (const entry of entries) include(geometry, entry.matrix, "forecourt", entry.color);

  function cast(origin: Point, direction: Point, far = Infinity) {
    const ray = new T.Raycaster(
      world(origin),
      new T.Vector3(...direction).applyAxisAngle(new T.Vector3(0, 1, 0), library.yaw).normalize(),
      0,
      far,
    );
    const hit = ray.intersectObjects<(typeof parts)[number]>(parts, false)[0];
    if (!hit) return;
    return { ...hit, ...libraryLocal(hit.point.x, hit.point.z) };
  }

  // Sample behind the front and right at the old stone surround. All use
  // single-sided faces so a flipped arch lining does not satisfy this test.
  for (const x of [-3.1, -1.65, 0.11, 1.7, 3.05]) {
    const rim = cast([x, 9.1, 2.06], [0, 1, 0]);
    expect(rim?.object.name).toMatch(/^profile-/);
    for (const z of [1.97, 0.47, -0.9]) {
      const vault = cast([x, 9.1, z], [0, 1, 0]);
      expect(vault?.object.name).toBe("forecourt");
      expect(vault?.point.y).toBeCloseTo(rim!.point.y, 2);
    }
  }
  for (const side of [-1, 1]) {
    const jamb = cast([0, 4.72, 0.83], [side, 0, 0]);
    expect(jamb?.object.name).toBe("forecourt");
    expect(jamb?.u).toBeCloseTo(side * 3.358 * library.scale, 2);
    const returnBand = cast([side * 3.15, 6.66, 5], [0, 0, -1]);
    expect(returnBand?.v).toBeCloseTo(1.43, 2);
  }
  const beam = cast([0.08, 6.65, 5], [0, 0, -1]);
  expect(beam?.v).toBeCloseTo(-0.3, 2);
  const upper = cast([0.08, 9.41, 5], [0, 0, -1]);
  expect(upper?.v).toBeCloseTo(-0.912, 2);
  expect(upper?.object.material.color.getHexString()).toBe("222322");

  // The approach reaches the original glass, with no wall or cross-member
  // in the walking clearance ahead of it.
  expect(cast([0.34, 3.65, 3], [0, 0, -1], 3.6)).toBeUndefined();
  const door = cast([0.34, 3.65, 3], [0, 0, -1]);
  expect(door?.object.name).toBe("window");
  expect(door!.v).toBeLessThan(-library.door);
});
