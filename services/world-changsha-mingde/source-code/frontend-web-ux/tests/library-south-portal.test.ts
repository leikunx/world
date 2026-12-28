import { expect, test } from "bun:test";
import { Box3, MeshLambertMaterial, Ray, Vector3 } from "three";
import { classroom } from "../src/architecture";
import { edition, landscapeRevision, libraryEntryRevision, revisedGround } from "../src/edition";
import type { Builder } from "../src/kit";
import {
  libraryBrickBand,
  libraryEntrance,
  libraryPorchColumns,
  librarySouth,
  previousLibrarySouth,
} from "../src/library-entrance-plan";
import { allowed, cameraBlocked, initial, landOrFly, readSave } from "../src/navigation";
import { clear } from "../src/path";
import { wings } from "../src/site";
import { trails } from "../src/trails";

type Part = Parameters<Builder["add"]>;
const index = wings.findIndex(([name]) => name === "图书馆");
const { x, face, approach, interior } = librarySouth;
const west = [73, -84.2] as const;

function collect(low: boolean) {
  const savedDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => ({}) },
  });
  const parts: Part[] = [];
  try {
    classroom(
      {
        low,
        add: (...part: Part) => parts.push(part),
        box: (...part: Parameters<Builder["box"]>) => parts.push(["block", ...part]),
        beam() {},
      } as unknown as Builder,
      wings[index]!,
      index,
    );
  } finally {
    if (savedDocument) Object.defineProperty(globalThis, "document", savedDocument);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return parts;
}

function bounds([, , u, y, z, width, height, depth]: Part) {
  return new Box3(
    new Vector3(u - width / 2, y, z - depth / 2),
    new Vector3(u + width / 2, y + height, z + depth / 2),
  );
}

for (const low of [true, false]) {
  test(`the south doorway profile and the five plaques fit the selected ground (low=${low})`, () => {
    const parts = collect(low);
    const signs = parts.filter((part) => part[9] instanceof MeshLambertMaterial);
    const south = signs.filter((part) => part[4] > face);
    const independentPillars = parts.filter(
      ([shape, , , y, z]) => shape === "pillar" && y === 0.12 && z > face,
    );
    expect(signs).toHaveLength((edition ? 1 : 5) + 1);
    expect(south).toHaveLength(edition ? 1 : 5);
    if (!revisedGround) {
      expect(independentPillars).toHaveLength(4);
      expect(Math.min(...south.map((part) => bounds(part).min.z))).toBeGreaterThan(face + 3);
      return;
    }

    expect(independentPillars).toHaveLength(0);
    const piers = parts
      .filter(
        ([shape, , , y, z, width, height, , , finish]) =>
          shape === "block" &&
          finish === "stone" &&
          y === 0 &&
          z > face - 0.4 &&
          width < 1 &&
          Math.abs(height - 7.31) < 1e-8,
      )
      .sort((a, b) => a[2] - b[2]);
    expect(piers).toHaveLength(2);
    expect(bounds(piers[0]!).min.x).toBeCloseTo(libraryBrickBand.west);
    expect(bounds(piers[1]!).max.x).toBeCloseTo(libraryBrickBand.east);
    const pierFace = bounds(piers[0]!).max.z;
    const glazing = parts
      .filter(
        (part) =>
          part[9] === "glass" &&
          part[2] === x &&
          part[5] === libraryEntrance.glassSpan &&
          part[4] > face - 0.15 &&
          part[4] < face,
      )
      .sort((a, b) => a[3] - b[3]);
    expect(glazing).toHaveLength(2);
    const [lower, upper] = glazing.map(bounds);
    expect(lower!.max.y - lower!.min.y).toBeGreaterThan(2 * (upper!.max.y - upper!.min.y));
    expect(lower!.max.z).toBeLessThan(pierFace);
    expect(upper!.max.z).toBeLessThan(pierFace);
    for (const sign of south) {
      const panel = bounds(sign);
      expect(panel.max.z).toBeLessThan(pierFace);
      expect(panel.min.y).toBeGreaterThan(lower!.max.y);
      expect(panel.max.y).toBeLessThan(upper!.min.y);
    }

    for (const [route, stop] of [
      ["R03", 0],
      ["R20", 1],
    ] as const) {
      const [u, z] = trails.find(({ id }) => id === route)!.path[stop]!;
      const eye = new Vector3(u, 1.65, z);
      for (const sign of south) {
        const mark = new Vector3(sign[2], sign[3] + sign[6] / 2, bounds(sign).max.z + 0.003);
        const ray = new Ray(eye, mark.clone().sub(eye).normalize());
        const blocker = parts.find((part) => {
          if (part === sign || part[0] !== "block" || part[8]) return false;
          const hit = ray.intersectBox(bounds(part), new Vector3());
          return hit !== null && eye.distanceToSquared(hit) < eye.distanceToSquared(mark);
        });
        expect(blocker, `${route} view to plaque at x=${sign[2]}`).toBeUndefined();
      }
    }
  });
}

test("the removed porch clears walking and flight without opening the library wall", () => {
  expect(clear(approach, interior)).toBeTrue();
  expect(clear(interior, approach)).toBeTrue();
  expect(clear(west, [82.7, -84.2])).toBeTrue();
  expect(clear([82.7, -84.2], west)).toBeTrue();
  for (const sign of [-1, 1]) {
    for (const offset of libraryPorchColumns.offsets)
      expect(allowed(x + offset * sign, face + libraryPorchColumns.collisionFront)).toBe(
        revisedGround,
      );
    expect(allowed(x + 4.25 * sign, face + 0.13)).toBeFalse();
  }
  expect(cameraBlocked(x, 5.62, face + 3.38)).toBe(!revisedGround);
  expect(cameraBlocked(x, 5.62, face + 0.08)).toBeTrue();
  expect(landOrFly({ ...initial(), x, z: face + 2.3 })).toBe(revisedGround);
});

if (revisedGround) {
  test("previously clear saves keep their pose and retired porch blockers leave no migration", () => {
    const state = { ...initial(), yaw: 0.4, pitch: -0.2, dusk: true, visited: ["library"] };
    const current = [
      { ...state, x, z: face + 4, altitude: 5.5, flying: true },
      { ...state, x, z: face + 2.5, altitude: 5.5, flying: true },
      { ...state, x: x + 3.5, z: face + 2.1 },
      { ...state, x: west[0], z: west[1] },
    ];
    for (const pose of current) {
      const tagged = {
        v: 1,
        layout: 6,
        landscape: landscapeRevision,
        libraryEntry: libraryEntryRevision,
        ...pose,
      };
      expect(readSave(JSON.stringify(tagged))).toEqual(pose);
      expect(
        readSave(JSON.stringify({ ...tagged, landscape: 8, libraryEntry: undefined })),
      ).toEqual(pose);
    }

    for (const [u, z] of [
      [previousLibrarySouth.x, face + 0.05],
      [125, -87.5],
      [125.5, -92.93],
    ] as const) {
      const legacy = { ...state, x: u, z };
      const recovered = readSave(JSON.stringify({ v: 1, layout: 6, landscape: 8, ...legacy }));
      expect(recovered).toBeDefined();
      expect(allowed(recovered!.x, recovered!.z, recovered!.altitude)).toBeTrue();
      expect(recovered).toMatchObject({ visited: legacy.visited, yaw: legacy.yaw, dusk: true });
      const distance = Math.hypot(recovered!.x - legacy.x, recovered!.z - legacy.z);
      expect(distance).toBeGreaterThan(0);
      expect(distance).toBeLessThan(1.6);
    }

    const insideOldPillar = { ...state, x: previousLibrarySouth.x + 3.5, z: face + 2.1 };
    expect(
      readSave(JSON.stringify({ v: 1, layout: 6, landscape: 8, ...insideOldPillar })),
    ).toBeUndefined();
  });
}
