import { expect, test } from "bun:test";
import { type Matrix4, MeshLambertMaterial, Vector3 } from "three";
import { annexLocal, portalBack, portalCore, stairTop, wings } from "../src/annex-plan";
import { portal } from "../src/annex-portal";
import { revisedGround } from "../src/edition";
import { pitchY } from "../src/field-plan";
import { offset } from "../src/fixtures";
import { Builder, type Facade, type Library } from "../src/kit";
import { trackFrontage } from "../src/track-frontage";

function annexParts(low: boolean) {
  const materials = Object.fromEntries(
    ["plain", "brick", "stone", "paving", "glass", "leaves"].map((name) => [
      name,
      new MeshLambertMaterial({ name }),
    ]),
  );
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => ({ width: 0, height: 0 }) },
  });
  try {
    const b = new Builder({ indexFeatures: true, materials } as unknown as Library, low);
    trackFrontage(b);
    return [...b.items.values()].flatMap((part) =>
      (part.ranges ?? [])
        .filter(([name]) => name === "track-annex")
        .flatMap(([, start, end]) =>
          part.matrices
            .slice(start, end)
            .map((matrix) => ({ shape: part.shape, material: part.mat.name, matrix })),
        ),
    );
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
}

function covers(matrix: Matrix4, point: Vector3) {
  const { x, y, z } = point.clone().applyMatrix4(matrix.clone().invert());
  return Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < 0.5;
}

test("080 track frontage emits aligned brick windows with clear reveals in both quality tiers", () => {
  const [, middle, east] = wings;
  for (const low of [true, false]) {
    const parts = annexParts(low);
    const facadePanes = (wing: typeof east | typeof middle) =>
      parts
        .filter((part) => part.material === "glass")
        .map(({ matrix }) => {
          const pos = new Vector3().setFromMatrixPosition(matrix);
          const [u, v] = annexLocal(wing.frame, pos.x, pos.z);
          return { u, v, y: pos.y };
        })
        .filter(({ u, v }) => Math.abs(u) < wing.w / 2 && Math.abs(v + wing.d / 2) < 0.2);
    const brickPanes = facadePanes(east);
    expect(brickPanes).toHaveLength(revisedGround ? 6 : 3);
    const upper = brickPanes.filter(({ y }) => y > 8);
    expect(upper).toHaveLength(3);
    if (!revisedGround) continue;
    const lower = brickPanes.filter(({ y }) => y < 8);
    expect(lower).toHaveLength(3);
    for (const [index, window] of lower.entries()) {
      expect(window.u).toBeCloseTo(upper[index]!.u, 6);
      expect(upper[index]!.y - window.y).toBeCloseTo(2.46, 4);
    }

    const plasterPanes = facadePanes(middle);
    expect(plasterPanes).toHaveLength(10);
    const masonry = parts.filter(({ material }) => material === "brick" || material === "stone");
    // Include a sample beside the base seam so the mass trim cannot fill the recess.
    for (const [wing, u, y] of [
      [east, 0, 6.25],
      [middle, 0, 4.28],
    ] as const) {
      const [x, z] = offset(wing.frame, u, -wing.d / 2 + 0.081);
      expect(masonry.some(({ matrix }) => covers(matrix, new Vector3(x, y, z)))).toBeFalse();
      const [wallX, wallZ] = offset(wing.frame, u + 0.7, -wing.d / 2 + 0.081);
      expect(masonry.some(({ matrix }) => covers(matrix, new Vector3(wallX, y, wallZ)))).toBeTrue();
    }

    const louvres = parts.filter(({ shape, material, matrix }) => {
      if (shape !== "block" || material !== "plain") return false;
      const pos = new Vector3().setFromMatrixPosition(matrix);
      const [u, v] = annexLocal(middle.frame, pos.x, pos.z);
      return (
        Math.abs(u) < middle.w / 2 &&
        Math.abs(v - (-middle.d / 2 + 0.039)) < 0.001 &&
        pos.y > 6.88 &&
        pos.y < 8.44
      );
    });
    expect(louvres).toHaveLength(low ? 20 : 40);
  }
});

test("080 entrance glazing reaches the pale return and frames the closed door with split sidelights", () => {
  for (const low of [true, false]) {
    const parts: Parameters<Facade>[] = [];
    portal((...part) => parts.push(part), low);
    const stairY = pitchY + stairTop;
    const glass = parts.filter((p) => p[8] === "glass" && p[2] < portalCore && p[5] < 0.12);
    const right = Math.max(...glass.map((p) => p[4] + p[7] / 2));
    expect(portalBack - right).toBeCloseTo(revisedGround ? 0.092 : 0.497, 5);
    if (!revisedGround) continue;
    const jambs = parts.filter((p) => p[2] < portalCore - 0.19 && p[3] === stairY && p[7] === 0.28);
    expect(jambs).toHaveLength(2);
    const [leftJamb, rightJamb] = jambs;
    const lights = glass.filter(
      (p) => p[3] < stairY + 3.13 && p[2] > portalCore - 0.1 && p[3] + p[6] < stairY + 3.13,
    );
    expect(lights).toHaveLength(4);
    expect(new Set(lights.map((p) => p[3])).size).toBe(2);
    expect(lights.filter((p) => p[4] < leftJamb![4])).toHaveLength(2);
    expect(lights.filter((p) => p[4] > rightJamb![4])).toHaveLength(2);
  }
});
