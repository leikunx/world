import { expect, test } from "bun:test";
import { Box3, MeshLambertMaterial, Ray, Vector3 } from "three";
import { annexLocal, wings } from "../src/annex-plan";
import {
  galleryRevision,
  landscapeRevision,
  libraryEntryRevision,
  revisedGround,
  treeRevision,
} from "../src/edition";
import { offset } from "../src/fixtures";
import { Builder, type Library } from "../src/kit";
import { allowed, cameraBlocked, initial, readSave, surface } from "../src/navigation";
import { trackFrontage } from "../src/track-frontage";

const middle = wings[1];
const unit = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));

function annexGeometry(low: boolean) {
  const materials = new Proxy<Record<string, MeshLambertMaterial>>(
    {},
    {
      get: (existing, name: string) => (existing[name] ??= new MeshLambertMaterial({ name })),
    },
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
          part.matrices.slice(start, end).map((matrix) => ({
            shape: part.shape,
            material: part.mat.name,
            matrix,
          })),
        ),
    );
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
}

function windows(parts: ReturnType<typeof annexGeometry>, side: -1 | 1) {
  return parts
    .filter(({ material }) => material === "glass")
    .map(({ matrix }) => {
      const point = new Vector3().setFromMatrixPosition(matrix);
      const [u, v] = annexLocal(middle.frame, point.x, point.z);
      return { point, u, v };
    })
    .filter(({ u, v }) => Math.abs(u) < middle.w / 2 && Math.abs(v - (side * middle.d) / 2) < 0.2);
}

test("080 both rows of five plaster windows clear the end walls from the running field", () => {
  for (const low of [true, false]) {
    const parts = annexGeometry(low);
    const masonry = parts
      .filter(({ shape, material }) => shape === "block" && ["stone", "brick"].includes(material))
      .map(({ matrix }) => ({ matrix, inverse: matrix.clone().invert() }));
    const panes = windows(parts, -1);
    const lower = panes.filter(({ point }) => point.y < 6).sort((a, b) => a.u - b.u);
    const upper = panes.filter(({ point }) => point.y > 6).sort((a, b) => a.u - b.u);
    expect(lower).toHaveLength(5);
    expect(upper).toHaveLength(5);
    for (const [index, window] of lower.entries()) expect(window.u).toBeCloseTo(upper[index]!.u, 7);
    if (!revisedGround) {
      expect(upper.at(-1)!.u).toBeCloseTo(middle.w * 0.4, 7);
      continue;
    }
    for (const [x, z] of [
      [-112, 5],
      [-125, 9],
    ] as const) {
      expect(allowed(x, z)).toBeTrue();
      const eye = new Vector3(x, surface(x, z) + 1.69, z);
      for (const { point, u } of panes) {
        expect(
          masonry.some(({ inverse }) => unit.containsPoint(point.clone().applyMatrix4(inverse))),
        ).toBeFalse();
        for (const du of [-0.24, 0, 0.24]) {
          const [px, pz] = offset(middle.frame, u + du, -middle.d / 2 - 0.087);
          const toward = new Vector3(px, point.y, pz).sub(eye);
          const distance = toward.length();
          const ray = new Ray(eye, toward.normalize());
          expect(
            masonry.some(({ matrix, inverse }) => {
              const hit = ray.clone().applyMatrix4(inverse).intersectBox(unit, new Vector3());
              return hit !== null && hit.applyMatrix4(matrix).distanceTo(eye) + 0.003 < distance;
            }),
          ).toBeFalse();
        }
      }
    }
  }
});

test("080 the current street facade leaves the two bays beside the tower blank", () => {
  for (const low of [true, false]) {
    const panes = windows(annexGeometry(low), 1);
    expect(panes).toHaveLength(revisedGround ? 6 : 10);
    expect(panes.filter(({ u }) => u < -middle.w / 10 - 0.001)).toHaveLength(revisedGround ? 0 : 4);
  }
});

test("080 the gym-side recess has a closed flank and a setback return below the upper mass", () => {
  const east = wings[2];
  const face = east.d / 2;
  for (const low of [true, false]) {
    const masonry = annexGeometry(low)
      .filter(({ shape, material }) => shape === "block" && material === "stone")
      .map(({ matrix }) => matrix.clone().invert());
    for (const [u, y, inset, filled] of [
      [-4, 2, 0.12, revisedGround],
      [7.7, 2, 1.5, revisedGround],
      [7.7, 2, 0.35, false],
      [4.4, 2, 1.5, false],
      [4.4, 4.4, 1.5, true],
      [4.4, 2, 3, false],
    ] as const) {
      const [x, z] = offset(east.frame, u, face - inset);
      expect(
        masonry.some((inverse) => unit.containsPoint(new Vector3(x, y, z).applyMatrix4(inverse))),
      ).toBe(filled);
    }
  }
});

test("080 the lower masonry recovers previously clear walking and low-flight saves", () => {
  const east = wings[2];
  const face = east.d / 2;
  for (const [u, inset] of [
    [-4, 0.6],
    [7.7, 1.5],
  ] as const) {
    const [x, z] = offset(east.frame, u, face - inset);
    expect(cameraBlocked(x, 1.7, z)).toBe(revisedGround);
    for (const altitude of [0, 0.95]) {
      const saved = {
        ...initial(),
        x,
        z,
        altitude,
        flying: altitude > 0,
        yaw: 1.3,
        pitch: -0.2,
        dusk: true,
        visited: ["gate"],
        v: 1,
        layout: 6,
      };
      expect(allowed(x, z, altitude)).toBe(!revisedGround);
      for (const landscape of [undefined, galleryRevision, treeRevision]) {
        for (const libraryEntry of [undefined, libraryEntryRevision]) {
          const recovered = readSave(JSON.stringify({ ...saved, landscape, libraryEntry }))!;
          expect(recovered).toMatchObject({
            altitude,
            flying: saved.flying,
            yaw: saved.yaw,
            pitch: saved.pitch,
            dusk: saved.dusk,
            visited: saved.visited,
          });
          expect(allowed(recovered.x, recovered.z, altitude)).toBeTrue();
          expect(Math.hypot(recovered.x - x, recovered.z - z)).toBeLessThan(
            revisedGround ? 1.25 : 1e-8,
          );
          const updated = { ...saved, ...recovered, landscape: landscapeRevision, libraryEntry };
          expect(readSave(JSON.stringify(updated))).toEqual(recovered);
        }
      }
      if (revisedGround)
        expect(
          readSave(JSON.stringify({ ...saved, landscape: landscapeRevision })),
        ).toBeUndefined();
    }
  }
  const [x, z] = offset(east.frame, -2.618, face - 0.72);
  const post = { ...initial(), x, z, v: 1, layout: 6, landscape: treeRevision };
  expect(readSave(JSON.stringify(post))).toBeUndefined();
});
