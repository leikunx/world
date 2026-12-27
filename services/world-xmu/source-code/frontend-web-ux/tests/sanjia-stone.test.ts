import { expect, mock, spyOn, test } from "bun:test";
import * as T from "three";
import { loadBuildings } from "../src/pages/home/blender-buildings";
import { Campus, ridge, round } from "../src/pages/home/campus";
import { square } from "../src/pages/home/districts";
import { Game } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";
import { sanjiaInkField, sanjiaLettering } from "../src/pages/home/sanjia-stone";

for (const high of [false, true]) {
  test(`the Sanjia stone preserves the west approach and supports each red stroke (${high})`, () => {
    const scene = new T.Scene();
    const c = new Campus(scene, new Game(), high);
    square(c);
    const [shape, items] = [...c.bins].find(
      ([geometry]) => geometry.userData.finish?.name === "Sanjia mottled stone",
    )!;
    expect(shape).not.toBe(ridge);
    expect(shape.getAttribute("position").array).toEqual(ridge.getAttribute("position").array);
    expect(ridge.userData.finish).toBeUndefined();
    expect(items).toHaveLength(1);
    expect(c.bins.get(round)).toHaveLength(78);
    expect(c.game.solid(-484.6, -100.8, 0.34)).toBe(true);
    expect(c.game.solid(-489.05, -100.43, 0.34)).toBe(false);
    expect(scene.children.some((child) => child instanceof T.Mesh)).toBe(false);

    const matrix = items[0]!.matrix;
    const position = new T.Vector3();
    const rotation = new T.Quaternion();
    const scale = new T.Vector3();
    matrix.decompose(position, rotation, scale);
    expect(position.x).toBeCloseTo(-484.6, 5);
    expect(position.y).toBeCloseTo(terrainHeight(-484.6, -100.8) + 0.72, 5);
    expect(position.z).toBeCloseTo(-100.8, 5);
    expect(scale.x).toBeCloseTo(1.82, 5);
    expect(scale.y).toBeCloseTo(1.11, 5);
    expect(scale.z).toBeCloseTo(0.92, 5);

    verifyInkPlacement(shape, matrix);
    c.flush();
    const rendered = scene.children.find(
      (child) => child instanceof T.InstancedMesh && child.geometry === shape,
    ) as T.InstancedMesh;
    expect(rendered.material).toBe(shape.userData.finish);
    expect(rendered.castShadow && rendered.receiveShadow).toBe(true);
  });
}

function verifyInkPlacement(geometry: T.BufferGeometry, matrix: T.Matrix4) {
  const rotation = new T.Quaternion();
  const scale = new T.Vector3();
  matrix.decompose(new T.Vector3(), rotation, scale);
  const stone = new T.Mesh(geometry);
  stone.matrixAutoUpdate = false;
  stone.matrixWorld.copy(matrix);
  const inverse = matrix.clone().invert();
  const front = new T.Vector3(0, 0, -1).applyQuaternion(rotation);
  const eye = new T.Vector3(-489, 11.52, -101);
  const field = sanjiaInkField;
  expect(sanjiaLettering.map((glyph) => glyph.character).join("")).toBe("三家村學生廣場");
  const ray = new T.Raycaster();
  let points = 0;
  for (const { rings } of sanjiaLettering) {
    for (const ring of rings) {
      for (let i = 0; i < ring.length; i += 2) {
        const u = (ring[i]! - field.left) / field.width;
        const v = 1 - (ring[i + 1]! - field.top) / field.height;
        const x = ((u - 0.5) * field.span) / scale.x;
        const y = ((v - 0.5) * field.rise + field.y) / scale.y;
        const origin = new T.Vector3(x, y, 3).applyMatrix4(matrix);
        ray.set(origin, front);
        const surface = ray.intersectObject(stone, false)[0]?.point;
        expect(surface).toBeDefined();
        expect(surface!.clone().applyMatrix4(inverse).z).toBeGreaterThan(0.1);
        ray.set(eye, surface!.clone().sub(eye).normalize());
        expect(ray.intersectObject(stone, false)[0]?.point.distanceTo(surface!)).toBeLessThan(1e-5);
        points++;
      }
    }
  }
  expect(points).toBeGreaterThan(300);
}

test("the graded campus model applies pigment to its original stone only", async () => {
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const world = new T.Scene();
  const tunnel = new T.MeshLambertMaterial();
  world.userData.tunnelFinishes = {
    vault: tunnel,
    "west-portal": tunnel,
    "west-trim": tunnel,
    "east-portal": tunnel,
    "east-trim": tunnel,
  };
  const fetchModel = spyOn(globalThis, "fetch").mockResolvedValue(new Response(file));
  const matches: T.InstancedMesh<T.BufferGeometry, T.MeshLambertMaterial>[] = [];
  try {
    const { scene } = await loadBuildings(world, "siming.glb");
    expect(fetchModel.mock.calls.map(([url]) => url)).toEqual(["/assets/siming.glb"]);
    scene.traverse((child) => {
      if (
        child instanceof T.InstancedMesh &&
        child.material instanceof T.MeshLambertMaterial &&
        child.material.name === "Sanjia mottled stone"
      )
        matches.push(child);
    });
  } finally {
    fetchModel.mockRestore();
  }
  expect(matches).toHaveLength(1);
  const mesh = matches[0]!;
  const finish = mesh.material;
  expect(mesh.name).toBe("ridge_-3_-1_");
  expect(mesh.count).toBe(1);
  expect(mesh.castShadow && mesh.receiveShadow).toBe(true);
  const matrix = new T.Matrix4();
  mesh.getMatrixAt(0, matrix);
  verifyInkPlacement(mesh.geometry, matrix);

  const shader = { ...T.ShaderLib.lambert, uniforms: {} } as Parameters<
    T.Material["onBeforeCompile"]
  >[0];
  const renderer = {} as T.WebGLRenderer;
  finish.onBeforeCompile(shader, renderer);
  expect(shader.vertexShader).toContain("sanjiaSurface = transformed");
  expect(shader.fragmentShader).toContain("texture2D(sanjiaInk, uv).a");
  expect(shader.uniforms.sanjiaInk!.value).toBeNull();
  expect(shader.uniforms.sanjiaGrain!.value).toBeInstanceOf(T.DataTexture);

  const fill = mock();
  const context = {
    scale: mock(),
    translate: mock(),
    beginPath: mock(),
    moveTo: mock(),
    lineTo: mock(),
    quadraticCurveTo: mock(),
    closePath: mock(),
    fill,
  };
  const canvas = { getContext: () => context };
  const createElement = mock(() => canvas);
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { configurable: true, value: { createElement } });
  try {
    const camera = new T.PerspectiveCamera(),
      group = new T.Group();
    finish.onBeforeRender(renderer, world, camera, mesh.geometry, mesh, group);
    finish.onBeforeRender(renderer, world, camera, mesh.geometry, mesh, group);
    const ink = shader.uniforms.sanjiaInk!.value as T.CanvasTexture;
    expect(ink).toBeInstanceOf(T.CanvasTexture);
    expect<object>(ink.image).toBe(canvas);
    expect(createElement).toHaveBeenCalledTimes(1);
    const rings = sanjiaLettering.reduce((n, glyph) => n + glyph.rings.length, 0);
    expect(fill).toHaveBeenCalledTimes(rings);
  } finally {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  }
});
