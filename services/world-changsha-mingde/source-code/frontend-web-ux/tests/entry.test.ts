import { expect, test } from "bun:test";
import { BoxGeometry, InstancedMesh, Matrix4, Vector3 } from "three";
import { entry, students, walkSeconds } from "../src/atlas/entry";
import { allowed } from "../src/navigation";

test("the east-gate walk uses the same opening and metre scale in both models", () => {
  const kit = new BoxGeometry(0.8, 0.3, 2.4).translate(0, 0.15, 0);
  const matrix = new Matrix4();
  const point = new Vector3();
  const sample = [false, true].map((white) => {
    const layer = entry(kit, white);
    expect(layer.root.children).toHaveLength(2);
    const [parts, heads] = layer.root.children as InstancedMesh[];
    expect(parts!.count).toBeLessThanOrEqual(parts!.instanceMatrix.count);
    expect(heads!.count).toBe(students.length * 3);
    const positions: number[][] = [];
    for (let f = 0; f <= walkSeconds * 12; f++) {
      layer.pose(f / 12);
      const xs: number[] = [];
      for (let i = 0; i < students.length; i++) {
        heads!.getMatrixAt(i * 3 + 2, matrix);
        const { x, y, z } = point.setFromMatrixPosition(matrix);
        expect(y).toBeGreaterThan(1.45);
        expect(y).toBeLessThan(1.85);
        expect(Math.abs(z + 34)).toBeLessThan(3.8);
        expect(x).toBeLessThan(171);
        expect(x).toBeGreaterThan(105);
        expect(allowed(x, z, 0)).toBe(true);
        if (f) expect(x).toBeLessThan(positions[f - 1]![i]!);
        xs.push(x);
      }
      positions.push(xs);
    }
    const crossing = positions[0]!.filter((x, i) => x > 157 && positions.at(-1)![i]! < 153);
    expect(crossing.length).toBeGreaterThanOrEqual(3);
    const before = parts!.instanceMatrix.version;
    layer.pose(walkSeconds);
    expect(parts!.instanceMatrix.version).toBe(before);
    layer.pose(0);
    heads!.getMatrixAt(2, matrix);
    expect(point.setFromMatrixPosition(matrix).x).toBe(positions[0]![0]!);
    return positions;
  });
  expect(sample[0]).toEqual(sample[1]);
});
