import { expect, test } from "bun:test";
import { Matrix4, Mesh, MeshBasicMaterial, Raycaster, Scene, Vector3 } from "three";
import { Campus, cube } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";
import { furongHouse } from "../src/pages/home/furong-houses";
import { firstWalk, furongHouses, onFurongPlaza } from "../src/pages/home/furong-plan";
import { furongArcades } from "../src/pages/home/furong-arcades";
import { furongTour } from "../src/pages/home/furong-tour";
import { walkFromScene } from "../src/pages/home/scene-guide";
import { frameAt } from "../src/pages/home/lot-kit";
import { sandboxHeight, sandboxWalls } from "../src/campus/walls";
import { wallGround } from "../../development-automation/wall-ground";
import { terrainHeight as original } from "../../blender/master-relief";
import { walks } from "../src/pages/home/walk-surfaces";

// Literal counts from the four elevations. Inspect triangles, not the
// recipe's count function. The galleries are clear *behind* the piers.
const bays = [11, 12, 9, 9];
for (const [i, [x, z, yaw, width, depth]] of furongHouses.entries()) {
  test("芙蓉" + (i + 1) + " · masonry contacts, doors, glazing and two recessed galleries", () => {
    const g = new Game(),
      c = new Campus(new Scene(), g, true);
    const floor = terrainHeight(x, z),
      half = width / 2,
      front = depth / 2,
      place = frameAt(x, z, yaw);
    c.base = floor;
    c.lot = "existing lot";
    const footings: Matrix4[] = [];
    const support = c.support.bind(c);
    c.support = (...args) => {
      support(...args);
      footings.push(c.bins.get(cube)!.at(-1)!.matrix);
    };
    furongHouse(c, i + 1);
    expect(c.lot).toBe("existing lot");
    expect(c.rooftop).toBeFalse();
    // Each wing, 2x piers, gateposts and ends, plus two side jambs on No. 2.
    const n = bays[i]!;
    expect(footings.length).toBe(2 * n + 9 + (i === 1 ? 2 : 0));
    for (const m of footings) {
      const point = new Vector3();
      let largestGap = -Infinity;
      const count = Math.ceil(
        Math.max(
          Math.hypot(m.elements[0], m.elements[2]),
          Math.hypot(m.elements[8], m.elements[10]),
        ) / 0.19,
      );
      for (let k = 0; k <= count; k++)
        for (const s of [-0.5, 0.5])
          for (const edge of [0, 1]) {
            const v = k / count - 0.5;
            point.set(edge ? s : v, -0.5, edge ? v : s).applyMatrix4(m);
            largestGap = Math.max(largestGap, point.y - terrainHeight(point.x, point.z));
          }
      expect(largestGap).toBeLessThan(-0.134);
    }
    const models = Array.from(c.bins).flatMap(([geometry, parts]) =>
      parts.map(({ matrix, color }) => {
        const mesh = new Mesh(geometry, new MeshBasicMaterial({ color }));
        mesh.matrixWorld.copy(matrix);
        return mesh;
      }),
    );
    function cast(u: number, y: number, v: number, a: number, b: number) {
      const [px, pz] = place(u, v),
        [tx, tz] = place(a, b);
      const origin = new Vector3(px, floor + y, pz);
      const diff = new Vector3(tx - px, 0, tz - pz),
        dist = diff.length();
      const ray = new Raycaster(origin, diff.normalize(), 0, dist);
      const first = ray.intersectObjects(models, false)[0];
      return (
        first && {
          paint: ((first.object as Mesh).material as MeshBasicMaterial).color.getHexString(),
          d: first.distance,
        }
      );
    }
    for (const sign of [-1, 1]) {
      for (const level of [0.85, 1.73, 2.93])
        expect(
          cast(6 * sign, level, front - 1.27, (half - 11.46) * sign, front - 1.27),
        ).toBeUndefined();
      const pitch = (half - 16.5) / n;
      for (let j = 0; j < n; j++) {
        const u = sign * (5.5 + (j + 0.5) * pitch);
        const hit = (h: number) => cast(u, h, front + 1, u, front - 1.6);
        expect(hit(1.68)).toBeUndefined();
        expect(hit(4.398)).toBeDefined();
        expect(hit(10.9)).toBeUndefined();
        expect(hit(11.817)).toBeDefined();
        const pier = u + (sign * pitch) / 2;
        expect(cast(pier, 1.68, front + 1, pier, front - 1.6)?.d).toBeLessThan(1.05);
      }
      const side = cast(sign * (half + 3), 0.89, 0, sign * half, 0)!;
      if (i === 1 && sign < 0) expect(side.d).toBeLessThan(2.72);
      else expect(side.d).toBeCloseTo(2.91, 3);
    }
    for (const y of [6.14, 10.11]) {
      for (const col of i === 1 ? [-4.02, -2.01, 0, 2.01, 4.02] : [-3.35, 0, 3.35]) {
        const u = col + 0.249;
        expect(cast(u, y, front + 4, u, front)?.paint).toBe("385769");
      }
    }
    // The outer contour follows the arch. The ironwork cannot be hidden by the wall.
    expect(cast(0, 1.72, front + 3, 0, front)?.paint).toBe("1f2323");
    expect(cast(2.25, 3.63, front + 3, 2.25, front)?.d).toBeCloseTo(2.38, 2);
    if (i === 3) {
      expect(cast(0, 14.58, front + 2, 0, front)?.paint).toBe("d9c7a6");
      expect(cast(2.75, 14.26, front + 2, 2.75, front)).toBeUndefined();
    }
  });
}

test("the north side door belongs to No. 2, and the two risers reach its closed grille", () => {
  const [x, z, yaw, w] = furongHouses[1],
    g = new Game(),
    c = new Campus(new Scene(), g);
  const f = frameAt(x, z, yaw),
    base = terrainHeight(x, z);
  c.place(x, z, yaw);
  c.base = base;
  furongArcades(c, 2);
  const stair = walks(c);
  const levels = new Set<number>();
  for (let d = 1.75; d > 0.48; d -= 0.013) {
    const p = f(-w / 2 - d, 0),
      y = stair.sample(...p)?.y;
    if (y !== undefined) levels.add(Math.round(100 * (y - base)));
  }
  expect(levels.size).toBe(2);
  expect(Math.max(...levels)).toBe(45);
  expect(g.solid(...f(-w / 2 - 0.38, 0), 0.14)).toBeTrue();
  expect(g.solid(...f(-w / 2 - 1.79, 0), 0.14)).toBeFalse();
});

test("the four lots in the orbit viewers use the master datum and share the new roofs", () => {
  const data = wallGround(),
    height = sandboxHeight(data);
  const { homes } = sandboxWalls(new MeshBasicMaterial(), data);
  const matrix = new Matrix4();
  for (const [x, z] of furongHouses) {
    expect(height(x, z)).toBeCloseTo(original(x, z), 2);
    let found = 0;
    for (const mesh of homes)
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        const p = matrix.elements;
        if (
          Math.hypot(p[12] - x, p[14] - z) < 0.17 &&
          p[13] > height(x, z) + 11.8 &&
          mesh.geometry.getAttribute("position").count > 180
        )
          found++;
      }
    expect(found).toBeGreaterThanOrEqual(2);
  }
});

test("the double palm row and paved plaza keep the tour's walking starts at ground level", () => {
  const f = (i: number) => {
    const [x, z, a] = furongHouses[i]!;
    return frameAt(x, z, a);
  };
  expect(firstWalk(...f(0)(0, 33), 0)).toBeTrue();
  expect(firstWalk(...f(0)(18, 33), 4)).toBeFalse();
  expect(onFurongPlaza(...f(3)(0, 24))).toBeTrue();
  expect(onFurongPlaza(...f(3)(23, 14))).toBeFalse();
  // Do not lift the path to hide a foundation. Its elevation must
  // remain on the natural crossfall, below the adjacent building pad.
  expect(terrainHeight(...f(2)(-50.5, 12.18))).toBeLessThan(12.39);
  expect(terrainHeight(...f(2)(-48.36, 2.88))).toBeGreaterThan(14.78);
  expect(furongTour.views.length).toBe(13);
  for (const [i] of furongTour.views.entries()) {
    const [{ x, z }] = walkFromScene(furongTour, i);
    const row = furongTour.views[furongTour.chapters![i]!.walk]!;
    expect(row[1] - terrainHeight(x, z)).toBeCloseTo(1.7, 0);
  }
});
