import { expect, test } from "bun:test";
import { resolve } from "node:path";
import type { Group, Mesh, MeshStandardMaterial, MeshBasicMaterial, Texture } from "three";
import { createServer } from "vite";

// Follow the browser's peer resolution so the companion and the cart share Three.js.
async function loadModels() {
  const server = await createServer({
    root: resolve(import.meta.dir, "../../.."),
    configFile: false,
    envFile: false,
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    resolve: { dedupe: ["three"], preserveSymlinks: true },
    ssr: { noExternal: ["@libraries/xmu-traveler", "@libraries/xmu-multiplayer"] },
  });
  try {
    const { campusCart } = (await server.ssrLoadModule(
      "/source-code/frontend-web-ux/cart.ts",
    )) as typeof import("../cart");
    const { disposeModel } = (await server.ssrLoadModule(
      "@libraries/xmu-multiplayer/actors",
    )) as typeof import("@libraries/xmu-multiplayer/actors");
    return { campusCart, disposeModel };
  } finally {
    await server.close();
  }
}
const { campusCart, disposeModel } = await loadModels();

function makeCart() {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  const drawn: unknown[] = [];
  const ctx = {
    fillStyle: "",
    fillRect(...args: number[]) {
      drawn.push([this.fillStyle, ...args]);
    },
    fillText(text: string, x: number, y: number) {
      drawn.push([this.fillStyle, text, x, y]);
    },
  };
  const canvas = { width: 0, height: 0, getContext: () => ctx };
  try {
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: { createElement: () => canvas },
    });
    return { ...campusCart(), canvas, drawn };
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
}

test("the local livery and front steering survive forward and reverse motion", () => {
  const { root, update, canvas, drawn } = makeCart();
  expect(root.name).toBe("翔安 · 校园观光车");
  expect([canvas.width, canvas.height]).toEqual([512, 128]);
  expect(drawn).toEqual([
    ["#135451", 0, 0, 512, 128],
    ["#fff5ce", "翔 安 · 01", 256, 88],
  ]);
  const body = root.children.filter((m) => m.receiveShadow) as Mesh[];
  expect(body.map((m) => (m.material as MeshStandardMaterial).color.getHex())).toContain(0x0c7069);
  const wheels = root.children.filter((m) => (m as Group).isGroup);
  expect(wheels.map((m) => m.position.toArray())).toEqual([
    [-0.82, 0.328, -1.32],
    [-0.82, 0.328, 1.35],
    [0.82, 0.328, -1.32],
    [0.82, 0.328, 1.35],
  ]);
  for (const [spin, steer] of [
    [2.5, 1],
    [-4, -0.5],
    [0, 0],
  ] as const) {
    update(spin, steer);
    for (const wheel of wheels)
      expect(wheel.rotation.toArray()).toEqual([
        spin,
        wheel.position.z < 0 ? -steer * 0.32 : 0,
        0,
        "YXZ",
      ]);
  }
});

test("all four wheels share two geometries and two materials within the cart", () => {
  const { root } = makeCart();
  const wheels = root.children.filter((m) => (m as Group).isGroup);
  const parts = wheels.flatMap((wheel) => wheel.children) as Mesh[];
  expect(parts).toHaveLength(8);
  expect(new Set(parts.map((m) => m.geometry)).size).toBe(2);
  expect(new Set(parts.map((m) => m.material)).size).toBe(2);
  for (const wheel of wheels) {
    const [tyre, rim] = wheel.children as Mesh[];
    // A tyre includes all three spokes. The rim keeps its metallic finish.
    expect(tyre!.geometry.index!.count / 3).toBe(28 * 4 + 3 * 12);
    expect((rim!.material as MeshStandardMaterial).metalness).toBe(0.42);
  }
});

test("leaving a companion releases its resources once without touching the local cart", () => {
  function watch(root: Group) {
    const owned = new Set<Mesh["geometry"] | MeshBasicMaterial | Texture>();
    root.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      const material = mesh.material as MeshBasicMaterial;
      owned.add(mesh.geometry);
      owned.add(material);
      if (material.map) owned.add(material.map);
    });
    const counts = Array.from(owned, (item) => {
      const counter = { count: 0 };
      item.addEventListener("dispose", () => counter.count++);
      return counter;
    });
    return () => counts.map((counter) => counter.count);
  }
  const local = makeCart(),
    other = makeCart();
  const player = watch(local.root),
    peer = watch(other.root);
  other.update(4, 1);
  expect(local.root.children[0]!.rotation.x).toBe(0);
  disposeModel(other.root);
  expect(peer().length).toBeGreaterThan(0);
  expect(peer().every((n) => n === 1)).toBe(true);
  expect(player().every((n) => n === 0)).toBe(true);
  disposeModel(local.root);
  expect(player().every((n) => n === 1)).toBe(true);
  expect(peer().every((n) => n === 1)).toBe(true);
});
