import { expect, test } from "bun:test";
import * as T from "three";
import { foliagePrimitives } from "@libraries/city-runtime/foliage";
import { tone } from "../src/mesh";
import { grain } from "../src/finishes";
import { foliage, shrub, tree } from "../src/foliage";
import { crownGeometry, Crowns, Section } from "../src/sandbox-green";

test("the sandbox keeps one solid cluster per twig and kind of leaf", () => {
  const section = new Section();
  const crowns = new Crowns();
  tree(section, crowns, 2.33, 5.51, 37, 0.81, true);
  shrub(crowns, [3.52, -0.1, 1], 0.75, 42);
  expect(section.trunks.count).toBe(906);
  expect(section.count).toBe(0);
  const geometry = crownGeometry();
  const material = new T.MeshLambertMaterial();
  const mesh = crowns.mesh(geometry, material);
  // Two shapes per willow twig, plus the shrub's single spray fan.
  expect(mesh.count).toBe(12 * 6 * 2 + 1);
  expect(mesh.instanceColor!.count).toBe(mesh.count);
  expect(mesh.instanceMatrix.count).toBe(mesh.count);
  expect(mesh.boundingSphere!.radius).toBeGreaterThan(0);
  mesh.dispose();
  geometry.dispose();
  material.dispose();
});

test("the repeating surface texture keeps its original noise and mipmaps", () => {
  const texture = grain();
  expect([texture.image.width, texture.image.height]).toEqual([256, 256]);
  expect([texture.wrapS, texture.wrapT]).toEqual([T.RepeatWrapping, T.RepeatWrapping]);
  expect(texture.generateMipmaps).toBeTrue();
  expect(texture.minFilter).toBe(T.LinearMipmapLinearFilter);
  const data = texture.image.data;
  if (!(data instanceof Uint8Array)) throw Error("Expected eight-bit surface noise");
  expect(new Bun.CryptoHasher("sha256").update(data).digest("hex")).toBe(
    "a405fbc58d511d0307d13fcc02a6edd5d93e388e183afb326aaca0feddf4509b",
  );
  texture.dispose();
});

// Geometry tests use real Three.js materials. Stub only the canvas drawing surface.
function withCanvas(check: () => void) {
  const old = Object.getOwnPropertyDescriptor(globalThis, "document");
  const context = new Proxy({}, { get: () => () => {} });
  const document = {
    createElement(tag: string) {
      expect(tag).toBe("canvas");
      return { getContext: () => context };
    },
  };
  Object.defineProperty(globalThis, "document", { configurable: true, value: document });
  try {
    check();
  } finally {
    if (old) Object.defineProperty(globalThis, "document", old);
    else Reflect.deleteProperty(globalThis, "document");
  }
}

test("instanced crowns use their own wind anchors and keep the live clock", () => {
  withCanvas(() => {
    const clock = { value: 1 };
    const material = foliage(clock);
    try {
      expect(material.map).toBeInstanceOf(T.CanvasTexture);
      expect(material.map!.image).toMatchObject({ width: 1024, height: 512 });
      expect(material.map!.colorSpace).toBe(T.SRGBColorSpace);
      expect(material.alphaTest).toBe(0.32);
      expect(material.alphaToCoverage).toBeTrue();
      expect(material.side).toBe(T.DoubleSide);
      const shader = {
        uniforms: {},
        vertexShader: "#include <begin_vertex>",
        fragmentShader: "#include <normal_fragment_maps>",
      } as Parameters<typeof material.onBeforeCompile>[0];
      material.onBeforeCompile(shader, {} as T.WebGLRenderer);
      expect(shader.vertexShader).toContain("USE_INSTANCING");
      expect(shader.vertexShader).toContain("instanceMatrix");
      expect(shader.vertexShader).toContain("attribute float sway");
      expect(shader.fragmentShader).toContain("gl_FrontFacing");
      expect(shader.uniforms.clock).toBe(clock);
      clock.value = 3;
      expect(shader.uniforms.clock!.value).toBe(3);
    } finally {
      material.map?.dispose();
      material.dispose();
    }
  });
});

test("wind settings separate shader programs without separating different clocks", () => {
  withCanvas(() => {
    const vertex = foliagePrimitives(T, { name: "test", tone, wind: "vertex" });
    const a = foliage({ value: 0 });
    const b = foliage({ value: 2 });
    const c = vertex.foliage({ value: 0 });
    try {
      expect(a.customProgramCacheKey()).toBe(b.customProgramCacheKey());
      expect(a.customProgramCacheKey()).not.toBe(c.customProgramCacheKey());
      expect(a.map).not.toBe(b.map);
    } finally {
      for (const m of [a, b, c]) {
        m.map?.dispose();
        m.dispose();
      }
    }
  });
});
