import { expect, test } from "bun:test";
import { Box3, MeshLambertMaterial, Texture, Vector3 } from "three";
import { revisedGround } from "../src/edition";
import { dormShell } from "../src/gallery";
import { facadePlan, gallery } from "../src/gallery-plan";
import { Builder, type Library } from "../src/kit";
import { preparePaint } from "../src/materials";
import { wings } from "../src/site";

const home = facadePlan(wings.find(([name]) => name === "学生宿舍北楼")!).home!;
const block = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));

function entry(low: boolean) {
  const lettering: { character: string; x: number; color: string }[] = [];
  const ink = {
    fillStyle: "",
    fillRect() {},
    fillText(character: string, x: number) {
      lettering.push({ character, x, color: this.fillStyle });
    },
  };
  const saved = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => ({ width: 0, height: 0, getContext: () => ink }) },
  });
  const materials = Object.fromEntries(
    ["plain", "brick", "gallery", "glass", "clear", "stone"].map((name) => [
      name,
      new MeshLambertMaterial({ name, map: name === "brick" ? new Texture() : null }),
    ]),
  );
  try {
    const b = new Builder({ materials } as unknown as Library, low);
    dormShell(b, home, 0xb8644c);
    const parts = [...b.items.values()].flatMap((part) => {
      if (part.mat.name === "decal") preparePaint(part.mat);
      return part.matrices.map((m, i) => ({
        finish: part.mat.name,
        tint: part.colors[i]!.getHex(),
        bounds: block.clone().applyMatrix4(m),
      }));
    });
    return { lettering, parts };
  } finally {
    if (saved) Object.defineProperty(globalThis, "document", saved);
    else Reflect.deleteProperty(globalThis, "document");
  }
}

test("the north residence transom divides 女生公寓 across four panes in both quality tiers", () => {
  for (const low of [true, false]) {
    const { lettering, parts } = entry(low);
    const panes = parts.filter(
      ({ finish, bounds }) =>
        (finish === "glass" || finish === "clear") && bounds.min.y > gallery.floor + 2.31,
    );
    const title = lettering.map(({ character }) => character).join("");
    if (revisedGround) {
      expect(title).toBe("女生公寓");
      expect(panes).toHaveLength(4);
      const centres = panes
        .map(({ bounds }) => bounds.getCenter(new Vector3()).z)
        .sort((a, b) => a - b);
      for (const [i, glyph] of lettering.entries()) {
        expect(glyph.color).toBe("#b63a27");
        expect(centres[i]).toBeCloseTo(home.door + (glyph.x / 672 - 0.5) * 2 * home.opening, 6);
      }
      const decal = parts.find(({ finish }) => finish === "decal")!.bounds;
      expect(decal.max.x).toBeLessThan(panes[0]!.bounds.min.x);
    } else {
      expect(title).toBe("学生宿舍北楼");
      expect(panes).toHaveLength(1);
    }
    for (const v of [-0.12, 0.02, 0.56, 1.11])
      for (const u of [-0.8, 0, 0.8]) {
        const point = new Vector3(home.left + v, gallery.floor + 1.72, home.door + u);
        expect(parts.some(({ bounds }) => bounds.containsPoint(point))).toBeFalse();
      }
  }
});

test("the current entrance has two capped stone courses on each side of the jambs", () => {
  for (const low of [true, false]) {
    const { parts } = entry(low);
    const stone = parts.filter(({ finish }) => finish === "stone");
    for (const side of [-1, 1]) {
      const z = home.door + side * (home.opening + 0.5);
      for (const y of [0.16, 0.51]) {
        const point = new Vector3(home.left - 0.035, gallery.floor + y, z);
        expect(stone.some(({ bounds }) => bounds.containsPoint(point))).toBe(revisedGround);
      }
      const cap = new Vector3(home.left - 0.06, gallery.floor + 0.75, z);
      expect(stone.some(({ bounds }) => bounds.containsPoint(cap))).toBe(revisedGround);
    }
    expect(stone.every(({ bounds }) => bounds.min.z > home.door || bounds.max.z < home.door)).toBe(
      true,
    );
  }
});

test("the red-brown tiles use the gallery grid and stay just inside the current north door", () => {
  for (const low of [true, false]) {
    const { parts } = entry(low);
    const tiles = parts.filter(({ finish, tint }) => finish === "gallery" && tint === 0xad715e);
    expect(tiles).toHaveLength(revisedGround ? 1 : 0);
    for (const { bounds } of tiles) {
      expect(bounds.min.x).toBeGreaterThan(home.left);
      expect(bounds.max.x).toBeLessThan(home.left + 1);
      expect(bounds.min.z).toBeGreaterThan(home.door - home.opening);
      expect(bounds.max.z).toBeLessThan(home.door + home.opening);
      expect(bounds.min.y).toBeLessThan(gallery.floor);
      expect(bounds.max.y).toBeCloseTo(gallery.floor + 0.003, 6);
    }
  }
});

test("the current west jambs use their own entrance brick finish on the existing wall bounds", () => {
  const jambs = home.walls.filter(
    ({ z, d }) =>
      Math.abs(z - d / 2 - home.door - home.opening) < 1e-6 ||
      Math.abs(z + d / 2 - home.door + home.opening) < 1e-6,
  );
  expect(jambs).toHaveLength(2);
  for (const low of [true, false]) {
    const { parts } = entry(low);
    const finished = parts.filter(({ finish }) => finish === "residenceEntryBrick");
    expect(finished).toHaveLength(revisedGround ? 2 : 0);
    for (const { x, z, w, d } of jambs) {
      const part = parts.find(
        ({ finish, bounds }) =>
          finish === (revisedGround ? "residenceEntryBrick" : "brick") &&
          Math.abs(bounds.min.x - (x - w / 2)) < 1e-6 &&
          Math.abs(bounds.max.x - (x + w / 2)) < 1e-6 &&
          Math.abs(bounds.min.z - (z - d / 2)) < 1e-6 &&
          Math.abs(bounds.max.z - (z + d / 2)) < 1e-6,
      );
      expect(part?.tint).toBe(0xb8644c);
    }
  }
});

test("the current door sits behind a wider mouth with stone around the brick returns", () => {
  for (const low of [true, false]) {
    const { parts } = entry(low);
    const stone = parts.filter(({ finish }) => finish === "stone");
    const glass = parts.filter(({ finish }) => finish === "clear");
    const onPart = (x: number, y: number, z: number, matches = parts) =>
      matches.some(({ bounds }) =>
        bounds.containsPoint(new Vector3(home.left + x, gallery.floor + y, home.door + z)),
      );
    if (!revisedGround) {
      expect(home.westEntry).toBeUndefined();
      expect(glass).toHaveLength(0);
      continue;
    }
    expect(home.westEntry).toEqual({ depth: 0.4, mouth: 1.88, pier: 0.43 });
    const { depth, mouth, pier } = home.westEntry!;
    const transom = glass.filter(({ bounds }) => bounds.min.y > gallery.floor + 2.31);
    const leaves = glass.filter(({ bounds }) => bounds.min.y < gallery.floor + 1);
    expect(transom).toHaveLength(4);
    expect(leaves).toHaveLength(2);
    for (const { bounds } of transom)
      expect(bounds.getCenter(new Vector3()).x).toBeCloseTo(home.left + depth, 6);
    for (const { bounds } of leaves) {
      expect(bounds.min.x).toBeGreaterThan(home.left + depth);
      expect(bounds.max.x).toBeLessThan(home.left + 1.13);
      expect(Math.abs(bounds.getCenter(new Vector3()).z - home.door)).toBeCloseTo(home.opening, 6);
    }
    for (const side of [-1, 1]) {
      const cheek = side * (home.opening + 0.22);
      expect(onPart(depth / 2, 1.15, cheek)).toBeFalse();
      expect(onPart(depth + 0.04, 1.15, cheek)).toBeTrue();
      expect(onPart(depth / 2, 1.15, side * (mouth + 0.02))).toBeTrue();
      expect(onPart(depth / 2, 0.5, side * (mouth - 0.02), stone)).toBeTrue();
      expect(onPart(-0.015, 1.15, side * (mouth + pier / 2))).toBeTrue();
    }
  }
});
