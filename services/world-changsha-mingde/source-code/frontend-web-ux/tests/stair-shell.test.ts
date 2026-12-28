import { expect, test } from "bun:test";
import { Box3, Matrix4, Vector3 } from "three";
import { fieldStairContact, flights, northFlight } from "../src/field-plan";
import { offset, track } from "../src/fixtures";
import { bootSurface } from "../src/navigation";
import { stairShell } from "../src/stair-shell";

for (const [name, flight] of [
  ["north", northFlight],
  ["south long", flights[0]!],
] as const) {
  test(`A boot face can penetrate the ${name} tread with every vertex clear`, () => {
    const edge = 4 * flight.tread;
    const world = (distance: number, across: number) =>
      offset(
        track,
        flight.u - flight.dx * distance + flight.dz * across,
        flight.v - flight.dz * distance - flight.dx * across,
      );
    const lower = bootSurface(...world(edge + 0.004, 0), 0)!;
    const upper = bootSurface(...world(edge - 0.02, 0), 0)!;
    const stair = fieldStairContact(...world(edge + 0.004, 0))!;
    function vertex(distance: number, across: number, y: number) {
      const [x, z] = world(distance, across);
      return new Vector3(x, y, z);
    }
    const clip = stairShell();
    const matrix = new Matrix4();
    function clearance(points: [Vector3, Vector3, Vector3]) {
      const sampled = Math.min(...points.map(({ x, y, z }) => y - bootSurface(x, z, 0)!));
      expect(sampled).toBeCloseTo(0.011, 10);
      const face = points.map(() => new Vector3()) as [Vector3, Vector3, Vector3];
      const shell = points.map((point, i) => [point, face[i]!] as [Vector3, Vector3]);
      return clip(
        stair,
        matrix,
        new Box3().setFromPoints(points),
        shell,
        [face],
        lower,
        0.34,
        sampled,
      );
    }
    expect(
      clearance([
        vertex(edge + 0.004, 0, upper - 0.025),
        vertex(edge - 0.02, -0.07, upper + 0.011),
        vertex(edge - 0.02, 0.07, upper + 0.011),
      ]),
    ).toBeCloseTo(-0.019, 10);
    expect(
      clearance([
        vertex(edge + 0.004, 0, upper - 0.002),
        vertex(edge - 0.02, -0.07, upper + 0.011),
        vertex(edge - 0.02, 0.07, upper + 0.011),
      ]),
    ).toBeCloseTo(-0.002 + 0.013 / 6, 10);
  });
}
