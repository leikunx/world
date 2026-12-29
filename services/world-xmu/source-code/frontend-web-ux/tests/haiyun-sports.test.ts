import { expect, test } from "bun:test";
import { InstancedMesh, Mesh, MeshBasicMaterial, Raycaster, Scene, Vector3 } from "three";
import { Campus, cube } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { publicMap, searchPlaces, walkStart } from "../src/pages/home/campus-index";
import { inside, map } from "../src/pages/home/geography";
import { terrainHeight } from "../src/pages/home/relief";
import { wallRuns } from "../src/pages/home/perimeter";
import { roofMap } from "../src/pages/home/blender-buildings";
import { haiyunSports, fieldOutline } from "../src/pages/home/haiyun-sports";
import { sportsLocal, sportsPoint } from "../src/pages/home/sports-coordinates";
import { fieldVisits, fieldTour } from "../src/pages/home/field-trip";
import { walkFromScene } from "../src/pages/home/scene-guide";
import { staticRays } from "./camera-occlusion";

test("the Haiyun playing surfaces meet across the practice opening and the track bend", () => {
  // The photos establish adjacency. There is no surveyed metre-high step
  // across either opening (海韵场地辨向.md). Check the whole playable span.
  const levels = [90.2, 92.2, 94.2].map((v) => terrainHeight(...sportsPoint(61, v)));
  for (const [u0, u1, v0, v1] of [
    [11, 72, 12, 81],
    [11.3, 72.65, 101.3, 129.3],
    [11.3, 42, 144, 172],
    [49, 72.6, 144, 173],
    [18, 66, 208, 290],
    [11, 72, 81, 102],
    [11, 72, 129, 144],
    [11, 72, 172, 208],
    [0, 11, 100, 245],
  ] as const) {
    const samples = [];
    for (let u = u0; u <= u1; u += 0.5)
      for (let v = v0; v <= v1; v += 1) samples.push(terrainHeight(...sportsPoint(u, v)));
    expect(Math.max(...samples) - Math.min(...samples)).toBeLessThan(0.035);
    levels.push(Math.min(...samples), Math.max(...samples));
  }
  expect(Math.max(...levels) - Math.min(...levels)).toBeLessThan(0.035);
  const through = [];
  for (const { x, z, yaw, length } of wallRuns()) {
    if (x + length / 2 < 1130 || z - length / 2 > -510) continue;
    for (let d = -length / 2; d <= length / 2; d += 0.4) {
      const a = x + Math.cos(yaw) * d,
        b = z - Math.sin(yaw) * d;
      if (inside(fieldOutline, a, b)) through.push([a, b]);
    }
  }
  expect(through).toEqual([]);
});

test("the mapped western drive stays level across both wheel tracks and both road edges", () => {
  const [, width, , [a, b]] = map.roads.find(([id]) => id === 479151597)!;
  const [x, z] = a!,
    [endX, endZ] = b!;
  const dx = endX - x,
    dz = endZ - z,
    length = Math.hypot(dx, dz);
  // Keep the archived cross-sections as well as half-metre coverage of the
  // complete straight. Local v locates a station, the road sets its normal.
  const start = sportsLocal(x, z)[1],
    end = sportsLocal(endX, endZ)[1];
  const archived = [83.1, 94.4, 103.2, 135, 138, 158, 176.5, 182.2, 205, 222];
  const stations = archived.map((v) => (v - start) / (end - start));
  const count = Math.ceil(length / 0.5);
  for (let i = 0; i <= count; i++) stations.push(i / count);
  const offsets = [-width / 2, -0.8, 0, 0.8, width / 2];
  for (let d = 0.5 - width / 2; d <= width / 2 - 0.5; d += 0.25) offsets.push(d);
  for (const t of stations) {
    expect(t).toBeGreaterThanOrEqual(0);
    expect(t).toBeLessThanOrEqual(1);
    const section = offsets.map((d) => {
      const across = d / length;
      return terrainHeight(x + t * dx - across * dz, z + t * dz + across * dx);
    });
    expect(Math.max(...section) - Math.min(...section)).toBeLessThan(0.035);
  }
});

for (const high of [true, false]) {
  test(
    "all four Haiyun stops have geometry, a published source and clear exits, high=" + high,
    () => {
      const g = new Game(),
        c = new Campus(new Scene(), g, high);
      c.sign = () => {};
      c.place(2, 3, 4);
      c.lot = "last";
      c.base = 21;
      const seed = c.seed;
      haiyunSports(c);
      expect([c.ox, c.oz, c.axis, c.base, c.lot, c.rooftop, c.seed]).toEqual([
        2,
        3,
        4,
        21,
        "last",
        false,
        seed,
      ]);
      for (const [i, p] of fieldVisits.entries()) {
        expect(publicMap(p)).toBeUndefined();
        expect(p.origin.url).toMatch(/^https:\/\/(tyjxb\.xmu\.edu\.cn|www\.openstreetmap\.org)\//);
        expect(inside(fieldOutline, p.x, p.z)).toBe(true);
        const start = walkStart(p);
        expect(g.solid(start.x, start.z, 0.4)).toBe(false);
        expect(
          g.areas.find(
            (a) =>
              inside(a.outline, start.x, start.z) &&
              !a.holes?.some((h) => inside(h, start.x, start.z)),
          )?.name,
        ).toBe(p.name);
        const [camera] = walkFromScene(fieldTour, i);
        expect(camera).toEqual({ x: start.x, z: start.z });
        expect(p.view).toBe("?scene=haiyun-sports&angle=" + (i + 1));
        for (const name of [p.name, ...p.aliases])
          expect(searchPlaces(name, "运动")[0]?.key).toBe(p.key);
      }
      // The worn pitching circle, foul line, playing areas, track, and
      // centre strip must really reach the batched mesh on mobile too.
      const ground = c.scene.children.filter(
        (m): m is Mesh => m instanceof Mesh && !!m.userData.ground,
      );
      for (const [x, z] of [
        [23.45, 68.05],
        [10.5, 58],
        [18.8, 115.3],
        [60.7, 149.25],
        [42, 249],
        [16, 232],
      ] as const) {
        const [u, v] = sportsPoint(x, z),
          y = terrainHeight(u, v);
        const painted = ground.some((m) => {
          m.updateMatrixWorld();
          const p = m.geometry.getAttribute("position");
          for (let i = 0; i < p.count; i++) {
            const point = c.obj.position.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
            if (
              Math.hypot(point.x - u, point.z - v) < 3.3 &&
              point.y - y > 0.014 &&
              point.y - y < 0.08
            )
              return true;
          }
          return false;
        });
        expect(painted).toBe(true);
      }
      const boards = c.bins.get(cube)!.filter(({ matrix }) => {
        const e = matrix.elements;
        const width = Math.hypot(e[0], e[1], e[2]);
        return Math.abs(e[5] - 1.11) < 0.001 && Math.abs(width - 1.86) < 0.001;
      });
      expect(boards).toHaveLength(12);
      // Measure each board against both the walking surface and the visible
      // key below it. The 3.50 m centre clearance survives a change of datum.
      c.scene.updateMatrixWorld(true);
      const cast = staticRays(ground);
      const down = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
      for (const [v, courts] of [
        [115.3, [18.8, 34.25, 49.7, 65.15]],
        [158, [18.8, 34.25]],
      ] as const) {
        for (const u of courts) {
          for (const side of [-1, 1]) {
            const [x, z] = sportsPoint(u, v + side * 13.63);
            const matches = boards.filter(({ matrix }) => {
              const e = matrix.elements;
              return Math.hypot(e[12] - x, e[14] - z) < 0.02;
            });
            expect(matches).toHaveLength(1);
            const y = matches[0]!.matrix.elements[13];
            down.ray.origin.set(x, 100, z);
            const [key] = cast(down).sort((a, b) => a.distance - b.distance);
            expect(key).toBeDefined();
            expect(key!.point.y - terrainHeight(x, z)).toBeCloseTo(0.037, 3);
            expect(Math.abs(y - key!.point.y - (3.5 - 0.037))).toBeLessThan(0.02);
            expect(Math.abs(y - terrainHeight(x, z) - 3.5)).toBeLessThan(0.02);
          }
        }
      }
      for (const v of [149.25, 167.75]) expect(g.solid(...sportsPoint(60.7, v), 0.4)).toBe(true);
      expect(g.solid(...sportsPoint(60.7, 158), 0.4)).toBe(false);
      const canopy = c.bins.get(cube)!.filter((obj) => obj.rooftop);
      const mesh = new InstancedMesh(cube, new MeshBasicMaterial(), canopy.length);
      canopy.forEach((o, i) => mesh.setMatrixAt(i, o.matrix));
      const roofs = roofMap();
      roofs.index(mesh);
      const [u, v] = sportsPoint(20, 94.85);
      expect(roofs.surfaces.height(u, v, true)).toBeGreaterThan(terrainHeight(u, v) + 3);
    },
  );
}
