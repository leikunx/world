import { expect, test } from "bun:test";
import * as T from "three";
import { Campus, cube, ridge } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { haiyunLife } from "../src/pages/home/haiyun-life";
import { branch } from "../src/pages/home/zengcuoan-plan";

type Canvas = { width: number; height: number; text: string[] };

function withLibrary(
  probe: (scene: T.Scene, library: T.LOD, game: Game, canvases: Canvas[]) => void,
) {
  const canvases: Canvas[] = [];
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      createElement() {
        const canvas = { width: 0, height: 0, text: [] as string[] };
        const ctx = new Proxy(
          {
            createRadialGradient: () => ({ addColorStop() {} }),
            createLinearGradient: () => ({ addColorStop() {} }),
            measureText: () => ({ width: 1 }),
            fillText: (text: string) => canvas.text.push(text),
          },
          { get: (target, key) => Reflect.get(target, key) ?? (() => {}) },
        );
        canvases.push(canvas);
        return Object.assign(canvas, { getContext: () => ctx });
      },
    },
  });
  try {
    const scene = new T.Scene();
    const game = new Game();
    haiyunLife(new Campus(scene, game));
    scene.updateMatrixWorld();
    const library = scene.children.find(
      (object): object is T.LOD =>
        object instanceof T.LOD && object.position.x === branch.x && object.position.z === branch.z,
    );
    expect(library).toBeDefined();
    probe(scene, library!, game, canvases);
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
}

function batch(library: T.LOD, uses: (geometry: T.BufferGeometry) => boolean) {
  const mesh = library.levels[0]!.object.children.find(
    (part): part is T.InstancedMesh => part instanceof T.InstancedMesh && uses(part.geometry),
  );
  expect(mesh).toBeDefined();
  return mesh!;
}

function colorAt(mesh: T.InstancedMesh, ray: T.Raycaster) {
  const hit = ray.intersectObject(mesh, false)[0];
  expect(hit?.instanceId).toBeDefined();
  const tint = new T.Color();
  mesh.getColorAt(hit!.instanceId!, tint);
  return tint.getHexString();
}

test("the piano bears show different fur and both pairs of eyes from in front of the bench", () => {
  withLibrary((_scene, library) => {
    const bears = batch(library, (geometry) => geometry === ridge);
    const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 0, -1), 0, 2);
    function bearColor(x: number, y: number) {
      ray.ray.origin.set(branch.x - 0.95 + x, library.position.y + y, branch.z - 6.18);
      return colorAt(bears, ray);
    }
    expect(bearColor(-0.151, 0.916)).toBe("e7ae36");
    expect(bearColor(0.151, 0.916)).toBe("f2e6c8");
    for (const bear of [-0.151, 0.151]) {
      expect(bearColor(bear - 0.04, 0.885)).toBe("302824");
      expect(bearColor(bear + 0.04, 0.885)).toBe("302824");
      expect(bearColor(bear, 0.853)).toBe("302826");
    }
  });
});

test("the psychology shelf has one lazy atlas and preserves the verified labels", () => {
  withLibrary((scene, library, _game, canvases) => {
    const spines = batch(library, (geometry) => geometry.getAttribute("position").count === 114);
    const position = spines.geometry.getAttribute("position");
    const uv = spines.geometry.getAttribute("uv");
    const widths: number[] = [];
    for (let i = 0; i < position.count; i += 6) {
      widths.push(position.getX(i + 1) - position.getX(i));
      expect(position.getZ(i)).toBeGreaterThanOrEqual(0.148);
      expect(position.getZ(i)).toBeLessThanOrEqual(0.156);
      expect(uv.getX(i)).toBeGreaterThan(i / position.count);
      expect(uv.getX(i + 1)).toBeLessThan((i + 6) / position.count);
    }
    expect(Math.max(...widths) - Math.min(...widths)).toBeGreaterThan(0.02);

    const eye = new T.Vector3(1091.02, library.position.y + 1.51, -280.48);
    const book = new T.Vector3(branch.x + 6.59, library.position.y + 1.45, branch.z + 1.15);
    const sightline = new T.Raycaster(eye, book.sub(eye).normalize(), 0, 0.65);
    expect(sightline.intersectObject(library.levels[0]!.object)[0]?.object).toBe(spines);

    const material = spines.material as T.MeshBasicMaterial;
    const before = canvases.length;
    expect(material.map).not.toBeInstanceOf(T.CanvasTexture);
    material.onBeforeRender(
      {} as T.WebGLRenderer,
      scene,
      new T.Camera(),
      spines.geometry,
      spines,
      new T.Group(),
    );
    expect(material.map).toBeInstanceOf(T.CanvasTexture);
    expect(canvases).toHaveLength(before + 1);
    const atlas = canvases.at(-1)!;
    expect(atlas.width).toBeLessThanOrEqual(2048);
    expect(atlas.height).toBe(512);
    const { text } = atlas;
    const written = text.join("");
    expect(written).toContain("津巴多普通心理学");
    expect(written).toContain("感谢自己的不完美");
    expect(written).toContain("直视骄阳");
    expect(written).toContain("我们时代的神经症人格");
    expect(text).toContain("B844.1");
    expect(text.filter((label) => label === "心灵专架")).toHaveLength(widths.length);
  });
});

test("the reading tables retain open aisles and keep the paper details on their surfaces", () => {
  withLibrary((_scene, library, game) => {
    for (let z = -6.15; z <= 10.1; z += 0.25) {
      expect(game.solid(branch.x, branch.z + z, 0.34), `center aisle z=${z}`).toBe(false);
    }
    expect(game.solid(1083.02, -288.18, 0.34)).toBe(false);
    expect(game.solid(1091.02, -280.48, 0.34)).toBe(false);
    expect(game.solid(branch.x - 4.97, branch.z - 3.66, 0.34)).toBe(true);

    const furniture = batch(library, (geometry) => geometry === cube);
    const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 0.2);
    for (const [x, z] of [
      [-4.45, -3.86],
      [4.45, 0.29],
      [-3.6, 7.08],
    ] as const) {
      ray.ray.origin.set(branch.x + x, library.position.y + 1, branch.z + z);
      expect(colorAt(furniture, ray)).toBe("f5f0de");
      expect(ray.intersectObject(furniture, false)[0]!.point.y - library.position.y).toBeCloseTo(
        0.878,
        3,
      );
    }
  });
});
