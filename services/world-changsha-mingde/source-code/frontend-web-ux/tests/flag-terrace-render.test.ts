import { expect, test } from "bun:test";
import { MeshBasicMaterial, Vector3 } from "three";
import { Builder, type Library } from "../src/kit";
import { splitGable } from "../src/middle-wing";
import { schools } from "../src/school-plan";
import { flagStand } from "../src/west-court";
import { middleCourt, planters, plinth } from "../src/west-court-plan";

const materials = Object.fromEntries(
  ["plain", "paving", "roof"].map((name) => [name, new MeshBasicMaterial({ name })]),
);
const fixture = (low: boolean) => new Builder({ materials } as unknown as Library, low);
const parts = (b: Builder) =>
  Array.from(b.items.values()).flatMap(({ shape, matrices, colors }) =>
    matrices.map((matrix, i) => ({ shape, matrix, color: colors[i]!.getHex() })),
  );
const center = (p: ReturnType<typeof parts>[number]) =>
  new Vector3().setFromMatrixPosition(p.matrix);
const top = (p: ReturnType<typeof parts>[number]) =>
  new Vector3(0, 0.5, 0).applyMatrix4(p.matrix).y;

test("both detail levels keep the vent between the unequal ridge ends", () => {
  const school = schools.find(({ name }) => name === middleCourt)!;
  for (const low of [true, false]) {
    const b = fixture(low);
    splitGable(b, school);
    const models = parts(b);
    const [north, south] = models.filter(({ shape }) => shape === "gableSlope");
    const cap = models.find(({ color }) => color === 0xf1f0e7)!;
    const opening = models.find(({ color }) => color === 0x41454a)!;
    expect(top(north!)).toBeGreaterThan(top(cap));
    expect(top(cap)).toBeGreaterThan(top(south!));
    expect(top(north!) - top(south!)).toBeGreaterThan(1);
    expect(top(opening)).toBeCloseTo(new Vector3(0, -0.5, 0).applyMatrix4(cap.matrix).y, 8);
    const crown = models.filter(
      ({ color, matrix }) => color === 0xe3e0d5 && new Vector3().setFromMatrixScale(matrix).y < 0.2,
    );
    expect(crown).toHaveLength(5);
  }
});

test("nine recessed flag panels stay behind the poles and between the open approaches", () => {
  for (const low of [true, false]) {
    const b = fixture(low);
    flagStand(b);
    const models = parts(b);
    const panels = models.filter(({ color }) => color === 0x4d4540).map(center);
    expect(panels).toHaveLength(9);
    expect(panels.every(({ x }) => x > plinth.x + plinth.w / 2)).toBeTrue();
    expect(panels[4]!.x).toBeLessThan(panels[0]!.x);
    expect(panels[4]!.x).toBeLessThan(panels[8]!.x);
    const shell = models.filter(({ color }) =>
      [0x878781, 0x9d7866, 0x4d4540, 0xae866e, 0xbeaf9d].includes(color),
    );
    for (const { matrix } of shell) {
      for (const x of [-0.5, 0.5]) {
        for (const z of [-0.5, 0.5]) {
          const edge = new Vector3(x, 0, z).applyMatrix4(matrix).z;
          expect(edge).toBeGreaterThan(-44);
          expect(edge).toBeLessThan(-25.25);
        }
      }
    }
    expect(models.filter(({ color }) => color === 0x596260)).toHaveLength(3);
    const [frontHedge] = models.filter(({ color }) => color === 0x4d6948);
    expect(center(frontHedge!).x).toBeLessThan(planters[1]!.x);
    expect(top(frontHedge!)).toBeLessThan(0.6);
  }
});
