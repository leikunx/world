import { expect, test } from "bun:test";
import { Group, Mesh, Raycaster, Scene, Vector3 } from "three";
import { Campus, cube } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";
import { bankGeometry } from "../src/pages/home/kindergarten-ground";
import { lawBank, lawLip } from "../src/pages/home/law-bank";
import { perimeter, wallRuns } from "../src/pages/home/perimeter";
import { perimeterFinish } from "../src/pages/home/perimeter-plan";
import { lawYard } from "../src/pages/home/law-courts-plan";
import { distanceToSegment } from "../src/pages/home/geography";

test("the retaining step follows the planted lip and clears the historic twin courts", () => {
  const runs = wallRuns().filter((r) => perimeterFinish(r) === "podium");
  expect(runs).toHaveLength(lawLip.length - 1);
  for (const [i, r] of runs.entries()) {
    expect(r.revised).toBe(true);
    for (const side of [-1, 1]) {
      const [x, z] = lawLip[i + (side === 1 ? 1 : 0)]!;
      expect(r.x + (side * r.length * Math.cos(r.yaw)) / 2).toBeCloseTo(x, 6);
      expect(r.z - (side * r.length * Math.sin(r.yaw)) / 2).toBeCloseTo(z, 6);
    }
  }
  for (const run of wallRuns().filter((r) => perimeterFinish(r) === "cutbank")) {
    const dx = (run.length * Math.cos(run.yaw)) / 2,
      dz = (-run.length * Math.sin(run.yaw)) / 2;
    for (const [x, z] of lawYard)
      expect(
        distanceToSegment(x, z, [run.x - dx, run.z - dz], [run.x + dx, run.z + dz]),
      ).toBeGreaterThan(1);
  }
});

test("the triangle underfoot matches the rendered bank on both sides of every bend", () => {
  const ground = bankGeometry(lawBank);
  const positions = ground.getAttribute("position"),
    indices = ground.index!.array,
    normals = ground.getAttribute("normal");
  let maxError = 0,
    minUp = 1;
  const center = new Vector3(),
    point = new Vector3();
  for (let i = 0; i < indices.length; i += 3) {
    center.set(0, 0, 0);
    for (let j = 0; j < 3; j++) {
      const k = indices[i + j]!;
      center.addScaledVector(point.fromBufferAttribute(positions, k), 1 / 3);
      minUp = Math.min(minUp, normals.getY(k));
    }
    maxError = Math.max(maxError, Math.abs(center.y + 0.034 - terrainHeight(center.x, center.z)));
  }
  expect(minUp).toBeGreaterThan(0);
  expect(maxError).toBeLessThan(0.001);
  ground.dispose();
});

test("there is masonry across the cut and a single flight clearance over its railing", () => {
  const g = new Game(),
    c = new Campus(new Scene(), g, true);
  perimeter(c);
  const group = new Group();
  for (const part of c.bins.get(cube)!) {
    const { x, z } = new Vector3().setFromMatrixPosition(part.matrix);
    if (x < lawBank.west || x > lawBank.east || z < lawBank.north || z > lawBank.south) continue;
    const mesh = new Mesh(cube);
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(part.matrix);
    group.add(mesh);
  }
  group.updateMatrixWorld();
  const ray = new Raycaster(),
    north = new Vector3(0, 0, -1);
  for (let x = 185.17; x < 259; x += 0.375) {
    const z = lawBank.edgeZ(x);
    const high = terrainHeight(x, z - 0.64),
      low = terrainHeight(x, z + 0.64);
    expect(g.solid(x, z, 0.32)).toBe(true);
    expect(g.solid(x, z + 0.83, 0.32)).toBe(false);
    if (x > 195 && x < 249) {
      expect(high - low).toBeGreaterThan(3);
      expect(high - low).toBeLessThan(3.7);
      expect(g.solid(x, z + 0.64, 0.56, 3)).toBe(true);
      expect(g.solid(x, z - 0.64, 0.56, 3)).toBe(false);
      const heights = [-0.64, 0.64].map((offset) => {
        g.restore({
          ...g.snapshot(),
          player: { x, z: z + offset, yaw: 0 },
          flightY: low + 0.3,
          visited: [2, 4],
        });
        expect(g.flying).toBe(true);
        return g.height;
      });
      expect(heights[0]!).toBeGreaterThan(high + 3);
      expect(Math.abs(heights[0]! - heights[1]!)).toBeLessThan(0.55);
    }
    for (const y of [low, (low + high) * 0.5, high - 0.03]) {
      ray.set(new Vector3(x, y, z + 1.3), north);
      const hit = ray.intersectObject(group)[0];
      expect(hit).toBeDefined();
      expect(Math.abs(hit!.point.z - z)).toBeLessThan(0.5);
    }
  }
});
