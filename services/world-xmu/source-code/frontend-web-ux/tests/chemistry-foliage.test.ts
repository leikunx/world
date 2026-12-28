import { expect, test } from "bun:test";
import * as T from "three";
import { Campus } from "../src/pages/home/campus";
import { updateChemistryFoliage } from "../src/pages/home/chemistry-foliage";
import { chemistryPalmFrond } from "../src/pages/home/chemistry-palm";
import { hallPoint } from "../src/pages/home/chemistry-plan";
import { chemistrySite } from "../src/pages/home/chemistry-site";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { Game } from "../src/pages/home/game";
import { canopy, flowers, leafMaterial } from "../src/pages/home/plants";

function setup() {
  const scene = new T.Scene();
  const game = new Game();
  const campus = new Campus(scene, game, false);
  chemistrySite(campus);
  const placeholder = new T.MeshLambertMaterial();
  campus.flush(
    new Map([
      [canopy, placeholder],
      [flowers, placeholder],
    ]),
  );
  const geometry = chemistryPalmFrond();
  const mesh = scene.children.find(
    (child): child is T.InstancedMesh<T.BufferGeometry, T.MeshLambertMaterial> =>
      child instanceof T.InstancedMesh && child.geometry === geometry,
  )!;
  const shader = {
    ...T.ShaderLib.lambert,
    uniforms: T.UniformsUtils.clone(T.ShaderLib.lambert.uniforms),
  } as Parameters<T.MeshLambertMaterial["onBeforeCompile"]>[0];
  const renderer = {} as T.WebGLRenderer;
  mesh.material.onBeforeCompile(shader, renderer);
  const camera = new T.PerspectiveCamera(61, 390 / 844, 0.19, 2400);
  const uniforms = shader.uniforms;
  function draw(pass: T.Camera = camera) {
    mesh.material.onBeforeRender(renderer, scene, pass, geometry, mesh, new T.Group());
  }
  return { camera, draw, game, material: mesh.material, shader, uniforms };
}

test("060 fronds retain their Lambert wind and use a separate shader program", () => {
  const { draw, material, shader, uniforms } = setup();
  expect(material.customProgramCacheKey()).not.toBe(leafMaterial().customProgramCacheKey());
  expect(shader.vertexShader).toContain("transformed.y+=position.z*position.z");
  expect(shader.vertexShader).toContain("vViewPosition = - mvPosition.xyz");
  expect(shader.fragmentShader).toContain("subjectDepth - leafDepth");
  expect(shader.fragmentShader).toContain("if (dither < coverage) discard");
  draw();
  expect(uniforms.wind!.value).toBeGreaterThan(0);
});

test("the stair aperture follows the final portrait camera in both directions", () => {
  const { camera, draw, game, uniforms } = setup();
  for (const pose of [
    { x: -1050.26, z: -389.58, view: -10.8175, pitch: 0.315, stair: false },
    { x: -1045.8, z: -388.78, view: -10.8175, pitch: 0.315, stair: true },
    { x: -1042.78, z: -386.32, view: -1.39, pitch: 0.025, stair: true },
  ]) {
    expect(game.teleport(pose, pose.view, pose.pitch)).toBe(true);
    expect(game.player.x).toBeCloseTo(pose.x, 5);
    expect(game.player.z).toBeCloseTo(pose.z, 5);
    game.manualView = 10;
    follow(game, camera, chaseState({ matches: false }), 1 / 60);
    const actor = { ...game.player, y: game.height };
    updateChemistryFoliage(camera, actor);
    draw();
    expect(uniforms.chemistryFoliageView!.value).toBeCloseTo(1, 3);
    const feet = uniforms.chemistryFoliageFeet!.value as T.Vector3;
    const head = uniforms.chemistryFoliageHead!.value as T.Vector3;
    const tread = uniforms.chemistryFoliageTread!.value as T.Vector3;
    const expected = new T.Vector3(actor.x, actor.y + 0.035, actor.z).applyMatrix4(
      camera.matrixWorldInverse,
    );
    expect(feet.toArray()).toEqual([
      expected.x / -expected.z,
      expected.y / -expected.z,
      -1 / expected.z,
    ]);
    expect(head.y).toBeGreaterThan(feet.y);
    if (pose.stair) {
      const treadView = new T.Vector3(tread.x / tread.z, tread.y / tread.z, -1 / tread.z);
      expect(treadView.distanceTo(expected)).toBeGreaterThan(0.6);
    } else {
      expect(tread.toArray()).toEqual(feet.toArray());
    }
  }

  draw(camera.clone());
  expect(uniforms.chemistryFoliageView!.value).toBe(0);
  draw();
  expect(uniforms.chemistryFoliageView!.value).toBeGreaterThan(0);
  updateChemistryFoliage(camera, { ...hallPoint(0, 15.25), y: game.height });
  draw();
  expect(uniforms.chemistryFoliageView!.value).toBe(0);
  updateChemistryFoliage(camera, { ...game.player, y: game.height });
  draw();
  expect(uniforms.chemistryFoliageView!.value).toBeGreaterThan(0);
  updateChemistryFoliage(camera);
  draw();
  expect(uniforms.chemistryFoliageView!.value).toBe(0);
});
