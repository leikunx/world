import { test, expect } from "bun:test";
import { Vector3, MeshLambertMaterial } from "three";
import { Builder, type Library } from "../src/kit";
import { gymRoof } from "../src/gym-roof";
test("the blue arena slopes meet below the narrow flashing with no raised skylight", () => {
  for (const low of [false, true]) {
    const roof = new MeshLambertMaterial(),
      plain = new MeshLambertMaterial();
    const b = new Builder({ materials: { roof, plain } } as unknown as Library, low);
    gymRoof(b);
    const parts = [...b.items.values()];
    const planes = parts.filter((p) => p.mat === roof).flatMap((p) => p.matrices);
    expect(planes).toHaveLength(2);
    const pairs = planes.map((m) =>
      [-0.5, 0.5].map((z) => new Vector3(0, 0.5, z).applyMatrix4(m)).sort((a, b) => b.y - a.y),
    );
    const [a, bay] = pairs;
    expect(a![0]!.distanceTo(bay![0]!)).toBeLessThan(0.02);
    expect(a![1]!.y).toBeCloseTo(bay![1]!.y, 5);
    expect(Math.abs(a![1]!.z - bay![1]!.z)).toBeGreaterThan(31.5);
    const ridge = parts.find((p) => p.mat === plain && p.shape === "block")!.matrices[0]!;
    expect(new Vector3().setFromMatrixScale(ridge).z).toBeLessThan(0.6);
    expect(Math.abs(new Vector3(0, -0.5, 0).applyMatrix4(ridge).y - a![0]!.y)).toBeLessThan(0.03);
  }
});
