import { expect, test } from "bun:test";
import {
  BoxGeometry,
  Color,
  DataTexture,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshPhongMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderLib,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type WebGLRenderer,
} from "three";
import { prepareArtReflections } from "../src/arts-canopy";
import { artEntranceFinishes } from "../src/arts-reflections";
import { artFront, squareTrees, topSoil } from "../src/arts-square-plan";
import { Builder, type Library } from "../src/kit";
import { trees } from "../src/plantings";

function fixture(low: boolean) {
  const leafMap = new DataTexture();
  const lib = {
    geometry: new Map([
      ["branch", new BoxGeometry()],
      ["sprig", new PlaneGeometry()],
    ]),
    materials: {
      foyerPane: new MeshPhongMaterial({
        name: "glass",
        transparent: true,
        depthWrite: false,
        opacity: 0.59,
      }),
      leaves: new MeshLambertMaterial({ map: leafMap, alphaTest: 0.35 }),
      bark: new MeshLambertMaterial(),
      plain: new MeshLambertMaterial(),
      shadow: new MeshBasicMaterial(),
    },
  } as unknown as Library;
  const { glass, steel } = artEntranceFinishes(new Builder(lib, low));
  if (typeof glass === "string" || typeof steel === "string") throw Error("Missing arts materials");
  return { lib, leafMap, glass, steel };
}

test("arts glass and stainless share the day and dusk reflection inputs", () => {
  const { lib, glass, steel } = fixture(false);
  const source = lib.materials.foyerPane;
  const renderer = {} as WebGLRenderer;
  const shader = () =>
    ({ ...ShaderLib.phong, uniforms: {} }) as Parameters<MeshPhongMaterial["onBeforeCompile"]>[0];
  const glassShader = shader();
  const steelShader = shader();
  glass.onBeforeCompile(glassShader, renderer);
  steel.onBeforeCompile(steelShader, renderer);
  expect(glass.customProgramCacheKey()).not.toBe(source.customProgramCacheKey());
  expect(glass.transparent).toBeTrue();
  expect(glass.depthWrite).toBeFalse();
  expect(glass.opacity).toBe(source.opacity);
  expect(steel.transparent).toBeFalse();
  expect(steel.depthWrite).toBeTrue();
  const daylight = glassShader.uniforms as Record<string, { value: number }>;
  const metalDaylight = steelShader.uniforms as typeof daylight;
  expect(daylight.artsDaylight).toBe(metalDaylight.artsDaylight);
  expect(daylight.artsDaylight?.value).toBe(1);
  const scene = new Scene();
  const camera = new PerspectiveCamera();
  const mesh = new Mesh(new BoxGeometry());
  const group = new Group();
  scene.userData.dusk = true;
  steel.onBeforeRender(renderer, scene, camera, mesh.geometry, mesh, group);
  expect(daylight.artsDaylight?.value).toBe(0);
  scene.userData.dusk = false;
  glass.onBeforeRender(renderer, scene, camera, mesh.geometry, mesh, group);
  expect(metalDaylight.artsDaylight?.value).toBe(1);
});

for (const low of [true, false]) {
  test(`arts canopy capture uses the grove leaf map, runs once nearby and recovers, low=${low}`, () => {
    const { lib, leafMap, glass } = fixture(low);
    const canvas = new EventTarget();
    const previous = new WebGLRenderTarget();
    let target = previous;
    let clear = new Color(0.42, 0.55, 0.64);
    let alpha = 1;
    let captures = 0;
    const renderer = {
      domElement: canvas,
      getRenderTarget: () => target,
      getActiveCubeFace: () => 0,
      getActiveMipmapLevel: () => 0,
      getClearColor: (out: Color) => out.copy(clear),
      getClearAlpha: () => alpha,
      setClearColor(value: Color | number, opacity: number) {
        clear = new Color(value);
        alpha = opacity;
      },
      setRenderTarget(value: WebGLRenderTarget) {
        target = value;
      },
      clear() {},
      render(scene: Scene) {
        captures++;
        const tile = low ? 48 : 64;
        expect(target.width).toBe(4 * tile);
        expect(target.height).toBe(3 * tile);
        expect(alpha).toBe(0);
        const meshes = scene.children[0]?.children as InstancedMesh[];
        const sprayedLeaves = meshes.find(({ material }) => (material as MeshBasicMaterial).map);
        expect((sprayedLeaves?.material as MeshBasicMaterial).map).toBe(leafMap);
        expect(sprayedLeaves?.count).toBeGreaterThan(180);
        expect(meshes.some(({ name }) => name.includes("panel"))).toBeFalse();
      },
    } as unknown as WebGLRenderer;
    const shader = { ...ShaderLib.phong, uniforms: {} } as Parameters<
      MeshPhongMaterial["onBeforeCompile"]
    >[0];
    glass.onBeforeCompile(shader, renderer);
    const view = new PerspectiveCamera();
    view.position.set(artFront[0], 85, artFront[1]);
    prepareArtReflections(lib, renderer, view, low);
    expect(captures).toBe(0);
    expect(shader.uniforms.artsAtlas?.value).toBeNull();
    view.position.set(artFront[0], 1.65, artFront[1] + 8);
    prepareArtReflections(lib, renderer, view, low);
    prepareArtReflections(lib, renderer, view, low);
    expect(captures).toBe(1);
    const captured = shader.uniforms.artsAtlas?.value;
    expect(captured).toBeDefined();
    expect(shader.uniforms.artsAtlasReady?.value).toBe(1);
    const count = shader.uniforms.artsTreeCount?.value as number;
    const centers = (shader.uniforms.artsTrees?.value as Vector4[]).slice(0, count);
    const planes = (shader.uniforms.artsPlanes?.value as Vector3[]).slice(0, count);
    expect(count).toBeGreaterThanOrEqual(squareTrees.length);
    expect(centers).toHaveLength(count);
    for (const { x, z, h, r } of squareTrees) {
      expect(centers).toContainEqual(new Vector4(x, topSoil + h / 2, z, 1 / (r * 2.76)));
    }
    for (const [index, { x, z, y, w }] of centers.entries()) {
      const site = trees.find((tree) => tree.x === x && tree.z === z);
      if (!site) throw Error("Captured tree has no counterpart in the plaza");
      expect(y).toBeCloseTo(site.y + site.h / 2, 6);
      expect(w * site.r * 2.76).toBeCloseTo(1, 6);
      const dx = artFront[0] - x;
      const dz = artFront[1] - z;
      const length = Math.hypot(dx, dz);
      expect(planes[index]!.x).toBeCloseTo(dx / length, 6);
      expect(planes[index]!.y).toBeCloseTo(dz / length, 6);
      expect(planes[index]!.z * site.h * 1.13).toBeCloseTo(1, 6);
    }
    expect(target).toBe(previous);
    expect(clear).toEqual(new Color(0.42, 0.55, 0.64));
    expect(alpha).toBe(1);
    canvas.dispatchEvent(new Event("webglcontextrestored"));
    expect(shader.uniforms.artsAtlasReady?.value).toBe(0);
    expect(shader.uniforms.artsAtlas?.value).toBeNull();
    prepareArtReflections(lib, renderer, view, low);
    expect(captures).toBe(2);
    expect(shader.uniforms.artsAtlas?.value).not.toBe(captured);
  });
}
