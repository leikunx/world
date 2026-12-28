import { revisedGround } from "../src/edition";
import { expect, test } from "bun:test";
import { MeshLambertMaterial } from "three";
import { classroom } from "../src/architecture";
import { sideDoors } from "../src/covered-plan";
import { edition, landscapeRevision } from "../src/edition";
import type { Builder } from "../src/kit";
import { libraryEntrance, librarySouth } from "../src/library-entrance-plan";
import { preparePaint } from "../src/materials";
import { airBase, allowed, cameraBlocked, initial, readSave, surface } from "../src/navigation";
import { clear } from "../src/path";
import { wings } from "../src/site";

const index = wings.findIndex(([name]) => name === "图书馆");
const wing = wings[index]!;
const [, , z, , depth] = wing;
const { x } = librarySouth;
const face = z + depth / 2;
type Part = Parameters<Builder["add"]>;

for (const low of [true, false]) {
  test(
    "the library keeps separate south and west signs with both detail levels, low=" + low,
    () => {
      const savedDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
      const painted = new Map<object, { glyph: string; ink: string; bg: string }[]>();
      Object.defineProperty(globalThis, "document", {
        configurable: true,
        value: {
          createElement() {
            let bg: string;
            const text: { glyph: string; ink: string; bg: string }[] = [];
            const pen = {
              fillStyle: "",
              fillRect() {
                bg = this.fillStyle;
              },
              fillText(glyph: string) {
                text.push({ glyph, ink: this.fillStyle, bg });
              },
            };
            const canvas = { getContext: () => pen };
            painted.set(canvas, text);
            return canvas;
          },
        },
      });
      try {
        const parts: Part[] = [];
        const b = {
          low,
          add: (...part: Part) => parts.push(part),
          box() {},
          beam() {},
        } as unknown as Builder;
        classroom(b, wing, index);
        function read(material: MeshLambertMaterial) {
          preparePaint(material);
          const image = material.map?.image;
          if (!image || typeof image !== "object") throw new Error("Missing entrance sign image");
          const ink = painted.get(image);
          if (!ink) throw new Error("Entrance sign canvas was never painted");
          return ink;
        }
        const plaques = parts.filter((part) => part[9] instanceof MeshLambertMaterial);
        const south = plaques.filter((part) => part[4] > face).sort((a, b) => a[2] - b[2]);
        const west = plaques.filter((part) => part[2] < sideDoors.library.x);
        expect(west).toHaveLength(1);
        expect(west[0]![8]).toBe(-Math.PI / 2);
        expect(
          read(west[0]![9] as MeshLambertMaterial)
            .map(({ glyph }) => glyph)
            .join(""),
        ).toBe("图书馆");

        const hip = parts.filter(([shape, , , y, at]) => shape === "hip" && y < 7 && at > face);
        if (edition) {
          expect(hip).toHaveLength(1);
          expect(south).toHaveLength(1);
          expect(
            read(south[0]![9] as MeshLambertMaterial)
              .map(({ glyph }) => glyph)
              .join(""),
          ).toBe("图书馆");
          return;
        }

        expect(hip).toHaveLength(0);
        expect(south).toHaveLength(5);
        expect(south.every((part) => part[8] === 0)).toBeTrue();
        expect(south.every((part, i) => !i || south[i - 1]![2] + part[5] < part[2])).toBeTrue();
        const glyphs = south.flatMap((part) => read(part[9] as MeshLambertMaterial));
        expect(glyphs.map(({ glyph }) => glyph).join("")).toBe("黃興圖書館");
        expect(glyphs.every(({ bg, ink }) => bg === "#784d3c" && ink === "#82b384")).toBeTrue();
        const broad = parts.filter(
          (part) =>
            part[9] === "glass" &&
            (revisedGround
              ? part[5] === libraryEntrance.glassSpan && part[4] < face && part[4] > face - 0.15
              : part[4] > face + 3),
        );
        expect(broad).toHaveLength(2);
        const [lower, upper] = broad.sort((a, b) => a[3] - b[3]);
        expect(lower![5]).toBe(upper![5]);
        expect(lower![6]).toBeGreaterThan((revisedGround ? 2.4 : 3) * upper![6]);
        expect(south.every((part) => part[3] >= lower![3] + lower![6])).toBeTrue();
        expect(south.every((part) => part[3] + part[6] < upper![3])).toBeTrue();
        const seams = parts.filter((part) => part[1] === 0xd6dbd7 && part[4] > face + 3);
        expect(seams).toHaveLength(revisedGround ? 0 : 33);
        if (revisedGround) {
          expect(
            parts.filter((p) => p[1] === 0xd6dbd7 && Math.abs(p[4] - face + 0.035) < 1e-7),
          ).toHaveLength(20);
          expect(south.every((p) => p[4] < face + 0.14)).toBeTrue();
        }
      } finally {
        if (savedDocument) Object.defineProperty(globalThis, "document", savedDocument);
        else Reflect.deleteProperty(globalThis, "document");
      }
    },
  );
}

test("the south opening, west door and covered return remain walkable both ways", () => {
  const south = [
    [x, -67],
    [x, -80.5],
  ] as const;
  const west = [
    [82, -84.2],
    [73, -84.2],
    [68.8, -84.2],
    [68.8, -101.6],
  ] as const;
  for (const [a, b] of [south, ...west.slice(1).map((b, i) => [west[i]!, b] as const)]) {
    expect(clear(a, b)).toBeTrue();
    expect(clear(b, a)).toBeTrue();
  }
  expect(surface(x, face + 3.7)).toBeCloseTo(0.15);
  expect(surface(x, face + 3.5)).toBeCloseTo(0.25);
  expect(surface(x, face + 3.2)).toBeCloseTo(0.35);
  for (const u of [-6.4, -3.5, 3.5, 6.4]) expect(allowed(x + u, face + 2.1)).toBe(revisedGround);
});

test("the south collision follows the flat entry and clears past the removed eave", () => {
  const p = libraryEntrance;
  const y = 5.62;
  const feet = y - airBase;
  expect(cameraBlocked(x, y, face + 3.38)).toBe(!revisedGround);
  expect(cameraBlocked(x, y, face + 0.08)).toBeTrue();
  expect(cameraBlocked(x, y, face + 3.7)).toBe(Boolean(edition));
  expect(allowed(x, face + 3.79, feet)).toBe(!edition);
  expect(cameraBlocked(x + 7.5, y, face + 2)).toBe(Boolean(edition));
  expect(cameraBlocked(x + 7.39, p.soffit + 0.05, face + 2)).toBe(!revisedGround);
  expect(allowed(x, face + 2.3, p.top - airBase + 0.02)).toBeTrue();

  // A previously clear flight outside the removed eave still reloads in place.
  const altitude = 5.5;
  const saved = {
    ...initial(),
    x,
    z: face + 4,
    altitude,
    flying: true,
    visited: ["library"],
  };
  expect(
    readSave(JSON.stringify({ ...saved, v: 1, layout: 6, landscape: landscapeRevision })),
  ).toEqual(saved);
});
