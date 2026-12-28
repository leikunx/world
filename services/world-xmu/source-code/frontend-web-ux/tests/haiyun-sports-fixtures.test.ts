import { expect, test } from "bun:test";
import { Mesh, Scene, Vector3 } from "three";
import { Campus, cube, post } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { haiyunSports } from "../src/pages/home/haiyun-sports";
import { sportsPoint } from "../src/pages/home/haiyun-sports-grade";
import { terrainHeight } from "../src/pages/home/relief";

for (const high of [false, true]) {
  test("Haiyun markings, lamps and screen bays follow their supports, high=" + high, () => {
    const game = new Game();
    const c = new Campus(new Scene(), game, high);
    c.sign = () => {};
    haiyunSports(c);

    const offset = (p: Vector3) => p.y - terrainHeight(p.x, p.z);
    let arcs = 0;
    let field = 0;
    for (const mesh of c.scene.children) {
      if (!(mesh instanceof Mesh) || !mesh.userData.ground) continue;
      const positions = mesh.geometry.getAttribute("position"),
        index = mesh.geometry.getIndex()!;
      mesh.updateMatrixWorld();
      const point = (i: number) =>
        new Vector3().fromBufferAttribute(positions, index.getX(i)).applyMatrix4(mesh.matrixWorld);
      for (let i = 0; i < index.count; i += 3) {
        const vertices = [point(i), point(i + 1), point(i + 2)];
        const clearances = vertices.map(offset);
        if (clearances.every((height) => Math.abs(height - 0.006) < 0.001)) field++;
        if (clearances.some((height) => Math.abs(height - 0.055) >= 0.00035)) continue;
        arcs++;
        for (let j = 0; j < 3; j++) {
          const sample = vertices[0]!.clone().add(vertices[1]!).add(vertices[2]!);
          sample.add(vertices[j]!).multiplyScalar(0.25);
          expect(offset(sample)).toBeCloseTo(0.055, 3);
        }
      }
    }
    expect(arcs).toBeGreaterThan(2700);
    // The green surround is now painted directly on the terrain atlas.
    expect(field).toBe(0);

    const boxes = c.bins.get(cube)!;
    const cylinders = c.bins.get(post)!;
    for (const u of [5.46, 78.44]) {
      for (const v of [19, 72, 103, 142, 174, 206, 250, 296]) {
        const [x, z] = sportsPoint(u, v);
        const y = terrainHeight(x, z);
        const distance = (e: number[]) => Math.hypot(e[12]! - x, e[14]! - z);
        const heads = boxes.filter(
          ({ color, matrix }) =>
            ["21454a", "eeeede"].includes(color.getHexString()) &&
            distance(matrix.elements) < 0.6 &&
            matrix.elements[13]! > y + 8,
        );
        expect(heads).toHaveLength(5);
        expect(
          heads
            .map(({ matrix }) => Math.round((matrix.elements[13]! - y) * 100))
            .sort((a, b) => a - b),
        ).toEqual([990, 1017, 1017, 1023, 1023]);
        const supports = cylinders.filter(
          ({ color, matrix }) =>
            ["21454a", "a2acac"].includes(color.getHexString()) && distance(matrix.elements) < 0.01,
        );
        expect(supports).toHaveLength(2);
        for (const { matrix } of supports) {
          const e = matrix.elements;
          expect(e[13]! - e[5]! / 2).toBeLessThan(y);
          expect(e[13]! + e[5]! / 2).toBeGreaterThan(y + 0.94);
        }
        expect(game.solid(x, z, 0.04)).toBe(true);
      }
    }

    const rails = boxes.filter(({ color, matrix }) => {
      const e = matrix.elements;
      return (
        color.getHexString() === "21454a" &&
        Math.abs(Math.hypot(e[4]!, e[5]!, e[6]!) - 0.082) < 0.001 &&
        Math.abs(Math.hypot(e[8]!, e[9]!, e[10]!) - 0.079) < 0.001
      );
    });
    const lattices = Array.from(c.bins.entries()).flatMap(([shape, items]) =>
      items
        .filter(({ color }) => color.getHexString() === "264e47")
        .map(({ matrix }) => ({ shape, matrix })),
    );
    // Five joined lattices and eight original bays across the high crest.
    expect(lattices).toHaveLength(13);
    const runs = [
      [6.5, 3.5, 77.5, 3.5, 14, 3.75],
      [7, 92.2, 57, 92.2, 10, 4.8],
      [65, 92.2, 77, 92.2, 3, 4.8],
      [6.35, 83.5, 6.35, 46.5, 8, 3.8],
      [77.6, 92.3, 77.6, 3.5, 18, 3.8],
    ] as const;
    expect(rails).toHaveLength(2 * runs.reduce((total, run) => total + run[4], 8));
    for (const [u0, v0, u1, v1, count, h] of runs) {
      const at = (t: number) => sportsPoint(u0 + t * (u1 - u0), v0 + t * (v1 - v0));
      const [mx, mz] = at(0.5);
      const lattice = lattices.find(
        ({ matrix }) => Math.hypot(matrix.elements[12]! - mx, matrix.elements[14]! - mz) < 0.001,
      )!;
      expect(lattice).toBeDefined();
      const positions = lattice.shape.getAttribute("position");
      const ends = [Infinity, Infinity];
      const half = Math.hypot(u1 - u0, v1 - v0) / 2;
      for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i);
        if (Math.abs(Math.abs(x) - half) > 0.0001) continue;
        const end = x > 0 ? 1 : 0;
        ends[end] = Math.min(ends[end]!, positions.getY(i));
      }
      for (const end of [0, 1]) expect(ends[end]).toBeCloseTo(terrainHeight(...at(end)) + 0.09, 4);
      for (let k = 0; k < count; k++) {
        const a = at(k / count),
          b = at((k + 1) / count);
        const [x, z] = at((k + 0.5) / count);
        const joined = rails.filter(
          ({ matrix }) => Math.hypot(matrix.elements[12]! - x, matrix.elements[14]! - z) < 0.001,
        );
        expect(joined).toHaveLength(2);
        for (const [i, y] of [0.13, h].entries()) {
          for (const [j, p] of [a, b].entries()) {
            const end = new Vector3(j - 0.5, 0, 0).applyMatrix4(joined[i]!.matrix);
            expect(Math.hypot(end.x - p[0], end.z - p[1])).toBeLessThan(0.002);
            expect(end.y).toBeCloseTo(terrainHeight(...p) + y, 4);
          }
        }
        for (let j = 0; j <= 10; j++) {
          const t = j / 10;
          const rail = new Vector3(t - 0.5, 0, 0).applyMatrix4(joined[1]!.matrix);
          expect(offset(rail)).toBeGreaterThan(0);
        }
        expect(game.solid(x, z, 0.04)).toBe(true);
      }
    }
    expect(game.solid(...sportsPoint(6.35, 20.81), 0.04)).toBe(true);
    for (const [u, v] of [
      [6.35, 44.5],
      [6.35, 85],
      [61.2, 92.2],
    ] as const)
      expect(game.solid(...sportsPoint(u, v), 0.4)).toBe(false);
  });
}
