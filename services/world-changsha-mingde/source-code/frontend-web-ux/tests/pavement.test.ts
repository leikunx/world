import { expect, test } from "bun:test";
import * as T from "three";
import { avenue, grounds } from "../src/grounds";
import { Builder, type Library } from "../src/kit";
import { configurePaving, finishes, mineralField, pavements } from "../src/pavement";

test("the four mineral channels are repeatable across reloads and wrap without a hard edge", () => {
  const { data, width, height } = mineralField().image;
  if (!(data instanceof Uint8Array)) throw Error("Missing mineral samples");
  expect(mineralField().image.data).toEqual(data);
  expect([width, height, data.byteLength]).toEqual([256, 256, 262144]);
  for (let c = 0; c < 4; c++) {
    let internal = 0,
      edge = 0;
    const pixel = (x: number, y: number) => data[4 * ((y % height) * width + (x % width)) + c]!;
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const v = pixel(x, y);
        const dx = Math.abs(v - pixel(x + 1, y)),
          dy = Math.abs(v - pixel(x, y + 1));
        if (x === width - 1) edge += dx;
        else internal += dx;
        if (y === height - 1) edge += dy;
        else internal += dy;
      }
    // The lattice of flagstones has more joints near the repeat than at
    // the middle of each slab. A full row of discontinuities still fails.
    const typical = internal / (2 * width * height - width - height);
    expect(typical).toBeGreaterThan(1);
    expect(edge / (width + height)).toBeLessThan(typical * (c === 3 ? 2.2 : 1.4));
  }
});

test("one linear mip chain and one shader serve every nonmetallic finish", () => {
  const mats = pavements(),
    shared = mats.paving.map!;
  expect(shared.colorSpace).toBe(T.NoColorSpace);
  expect(shared.wrapS).toBe(T.RepeatWrapping);
  expect(shared.wrapT).toBe(T.RepeatWrapping);
  expect(shared.generateMipmaps).toBeTrue();
  expect(shared.minFilter).toBe(T.LinearMipmapLinearFilter);
  expect(shared.magFilter).toBe(T.LinearFilter);
  expect(Object.keys(mats)).toEqual(Object.keys(finishes));
  expect(finishes.plaza.slice(0, 4)).toEqual([0.6, 0.3, 0.006, -0.5]);
  expect(finishes.asphalt[2]).toBe(0);
  expect(finishes.flagstone[2]).toBeLessThan(0);
  expect(mats.floor.roughness).toBeLessThan(mats.gallery.roughness);
  expect(mats.gallery.roughness).toBeLessThan(mats.path.roughness);
  for (const m of Object.values(mats)) {
    expect(m.map).toBe(shared);
    expect(m.metalness).toBe(0);
    expect(m.customProgramCacheKey()).toBe(mats.paving.customProgramCacheKey());
    const source = { ...T.ShaderLib.standard, uniforms: {} };
    m.onBeforeCompile(source as Parameters<typeof m.onBeforeCompile>[0], {} as T.WebGLRenderer);
    expect(source.vertexShader).toContain("pavePoint");
    expect(source.fragmentShader).toContain("fwidth(pos)");
    expect(source.fragmentShader).toContain("dFdx(relief)");
    expect(source.fragmentShader).not.toContain("#include <map_fragment>");
  }
  for (const [limit, expected] of [
    [0, 1],
    [4, 4],
    [16, 8],
  ] as const) {
    configurePaving(mats, limit);
    expect(shared.anisotropy).toBe(expected);
  }
});

test("the Sculta slabs tile the square and east entrance exactly once at every flight height", () => {
  const materials = Object.fromEntries(
    ["grass", "plain", "asphalt", "path", "plaza", "paving", "shadow"].map((name, id) => [
      name,
      { id, name },
    ]),
  );
  const b = new Builder({ materials } as unknown as Library, false);
  grounds(b);
  avenue(b);
  const slabs = [...b.items.values()]
    .filter(({ mat }) => ["paving", "plaza"].includes(mat.name))
    .flatMap(({ mat, matrices }) =>
      matrices.map((m) => {
        const { x, y, z } = new T.Vector3().setFromMatrixPosition(m);
        const { x: w, y: h, z: d } = new T.Vector3().setFromMatrixScale(m);
        return { name: mat.name, x, z, w, d, top: y + h / 2, area: w * d };
      }),
    );
  let field = 0,
    centre = 0,
    approach = 0;
  for (const [i, a] of slabs.entries()) {
    if (a.x > 148) {
      expect(a.top).toBeCloseTo(0.102);
      expect(a.name).toBe("plaza");
      approach += a.area;
    } else {
      field += a.area;
      if (a.name === "paving" && Math.abs(a.z + 34) < 8.4) {
        expect(a.top).toBeCloseTo(0.143);
        centre += a.area;
      }
    }
    for (const other of slabs.slice(i + 1)) {
      const dx = (a.w + other.w) / 2 - Math.abs(a.x - other.x);
      const dz = (a.d + other.d) / 2 - Math.abs(a.z - other.z);
      expect(Math.min(dx, dz)).toBeLessThan(1e-6);
    }
  }
  expect(field).toBeCloseTo(66 * 55.1);
  expect(centre).toBeCloseTo(16.8 ** 2);
  expect(approach).toBeCloseTo(19 * 21);
});
