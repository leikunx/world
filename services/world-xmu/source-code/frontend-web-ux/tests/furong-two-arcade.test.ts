import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { furongHalls } from "../src/pages/home/academic";
import { Campus } from "../src/pages/home/campus";
import { furongHouses } from "../src/pages/home/furong-plan";
import { distance, Game, type Point } from "../src/pages/home/game";
import { setLight, studyLight } from "../src/pages/home/light-study";
import { frameAt } from "../src/pages/home/lot-kit";
import { furongResidences } from "../src/pages/home/postcard-furong";
import { terrainHeight } from "../src/pages/home/relief";
import { simingDetails } from "../src/pages/home/siming-details";

const [x, z, axis] = furongHouses[1];
const frame = frameAt(x, z, axis);
const base = terrainHeight(x, z);
const at = (u: number, v: number): Point => {
  const [x, z] = frame(u, v);
  return { x, z };
};
const vOf = (xWorld: number, zWorld: number) =>
  (xWorld - x) * Math.sin(axis) + (zWorld - z) * Math.cos(axis);

function fixture(high = true) {
  const campus = new Campus(new T.Scene(), new Game(), high);
  campus.base = base;
  furongHalls(campus, 2);
  furongResidences(campus);
  return campus;
}

function walk(game: Game, target: Point) {
  for (let i = 0; i < 1500; i++) {
    const remaining = distance(game.player, target);
    if (remaining <= 0.12) return;
    const heading = Math.atan2(target.x - game.player.x, game.player.z - target.z) - game.view;
    const strength = Math.min(1, remaining * 3);
    game.tick(1 / 60, strength * Math.sin(heading), strength * Math.cos(heading), false, false);
  }
}

async function arcadeDetails() {
  const file = Bun.file(new URL("../public/assets/furong-arcade.glb", import.meta.url));
  const { scene: model } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  const details = simingDetails(model, "furong-arcade");
  details.updateMatrixWorld();
  return details;
}

test("芙蓉2 · recessed casements keep the existing night lights without sky reflections", async () => {
  const details = await arcadeDetails();
  const [first, second, third] = details.children;
  const windows = second!.getObjectByName("Casement") as T.InstancedMesh;
  const firstWindows = first!.getObjectByName("Casement") as T.InstancedMesh;
  const thirdWindows = third!.getObjectByName("Casement") as T.InstancedMesh;
  const recess = windows.material as T.MeshLambertMaterial;
  const original = firstWindows.material as T.MeshLambertMaterial;
  expect(windows.geometry).toBe(firstWindows.geometry);
  expect(recess.vertexColors).toBe(true);
  expect(recess.userData.surface).toBeUndefined();
  expect(original.userData.surface).toBe("plaster");
  expect(thirdWindows.material).toBe(original);
  expect(recess.customProgramCacheKey()).toBe(original.customProgramCacheKey());

  function compile(material: T.MeshLambertMaterial) {
    const shader = { ...T.ShaderLib.lambert, uniforms: {} } as T.WebGLProgramParametersWithUniforms;
    material.onBeforeCompile(shader, {} as T.WebGLRenderer);
    return shader;
  }
  const source = compile(original);
  const shade = compile(recess);
  expect(shade.fragmentShader).toBe(source.fragmentShader);
  expect(shade.fragmentShader).toContain("if(nightWeight>.01)");
  expect(shade.uniforms.grain).toBe(source.uniforms.grain);
  expect(shade.uniforms.nightWeight).toBe(studyLight.nightWeight);

  const scene = new T.Scene(),
    sun = new T.DirectionalLight();
  try {
    for (const [mode, weight] of [
      [0, 0],
      [1, 0],
      [4, 0.72],
      [2, 1],
    ] as const) {
      setLight(scene, sun, mode);
      expect(shade.uniforms.nightWeight!.value).toBe(weight);
    }
  } finally {
    setLight(scene, sun, 0);
  }
});

test("芙蓉2 · two cross-sections keep the glazed wall behind the arcade", async () => {
  const details = await arcadeDetails();
  const windows = details.children[1]!.getObjectByName("Casement") as T.InstancedMesh;
  const { bins, game, scene } = fixture();
  const fixtures = bins
    .get(scene.userData.fittings)!
    .filter(({ matrix }) => Math.abs(matrix.elements[13]! - (base + 3.966)) < 0.001);
  expect(fixtures).toHaveLength(12);
  expect(fixtures.every(({ color }) => color.r < 0.4 && color.g < 0.4)).toBe(true);
  const flat = new T.MeshBasicMaterial();
  const cold = [...bins].flatMap(([geometry, rows]) =>
    rows.map(({ matrix }) => {
      const mesh = new T.Mesh(geometry, flat);
      mesh.matrixWorld.copy(matrix);
      return mesh;
    }),
  );
  const out = new T.Vector3(Math.sin(axis), 0, Math.cos(axis));
  function sectionDepth(u: number, y: number, v: number, side: number, meshes: T.Object3D[]) {
    const p = at(u, v);
    const origin = new T.Vector3(p.x, base + y, p.z);
    const ray = new T.Raycaster(origin, out.clone().multiplyScalar(side), 0, 2);
    const hit = ray.intersectObjects(meshes, false)[0];
    if (!hit) throw new Error(`No arcade surface at ${u}, ${y}, ${v}`);
    return vOf(hit.point.x, hit.point.z);
  }
  const pitch = 47.2 / 12;
  const sections = [3, 9].map((bay) => {
    const u = -5.5 - (bay + 0.5) * pitch;
    const pier = sectionDepth(u - pitch / 2, 2, 5.67, 1, cold);
    const rail = sectionDepth(u, 4.82, 7.25, -1, cold);
    const slab = sectionDepth(u, 4.3, 7.25, -1, cold);
    const wall = sectionDepth(u + 1.65, 6.24, 5.67, -1, cold);
    const coldPane = sectionDepth(u + 0.22, 6.24, 5.67, -1, cold);
    const pane = sectionDepth(u + 0.22, 6.24, 5.67, -1, [windows]);
    expect(pier).toBeCloseTo(6.245, 3);
    expect(rail).toBeCloseTo(6.646, 3);
    expect(slab).toBeCloseTo(6.925, 3);
    expect(wall).toBeCloseTo(4.34, 3);
    expect(coldPane).toBeCloseTo(4.418, 3);
    expect(pane).toBeCloseTo(4.446, 3);
    expect(pier - pane).toBeCloseTo(1.799, 3);
    return { u, pier, rail, slab, pane, wall };
  });

  const yaw = 1.799679,
    tilt = -0.325;
  const start = at(-29, 19.54),
    finish = at(-19, 19.54);
  expect(game.walkTo(start, yaw, tilt)).toBe(true);
  const camera = new T.PerspectiveCamera(54, 1600 / 1067, 0.12, 2400);
  const placeCamera = () => {
    camera.position.set(game.player.x, game.height + 1.7, game.player.z);
    camera.rotation.set(-tilt, -yaw, 0, "YXZ");
    camera.updateMatrixWorld();
  };
  const screenX = (u: number, v: number) => {
    const p = at(u, v);
    return new T.Vector3(p.x, base + 4.82, p.z).project(camera).x;
  };
  // Project all measured planes on the same section to isolate depth
  // from the horizontal and vertical offsets of the sampled mesh faces.
  placeCamera();
  const planes = sections.map(({ u, pier, rail, slab, pane, wall }) => {
    const depths = [slab, rail, pier, pane, wall] as const;
    return { u, depths, before: depths.map((v) => screenX(u, v)) };
  });
  const relocations = game.relocations;
  walk(game, finish);
  expect(distance(game.player, finish)).toBeLessThan(0.12);
  expect(distance(game.player, start)).toBeGreaterThan(9.85);
  expect(game.relocations).toBe(relocations);
  placeCamera();
  for (const { u, depths, before } of planes) {
    const [slab, rail, pier, pane, wall] = depths.map((v, i) =>
      Math.abs(screenX(u, v) - before[i]!),
    );
    expect(slab!).toBeGreaterThan(wall!);
    expect(rail!).toBeGreaterThan(pane!);
    expect(pier!).toBeGreaterThan(pane!);
    expect(pier!).toBeGreaterThan(wall!);
  }
});

for (const high of [false, true]) {
  test(`芙蓉2 · garden passages and closed house doors · high=${high}`, () => {
    const { game } = fixture(high);
    for (const side of [-1, 1]) {
      const near = side * 11.4,
        far = side * 46.8;
      expect(game.walkTo(at(near, 9), 0)).toBe(true);
      const relocations = game.relocations;
      const route = [
        [near, 5.38],
        [far, 5.38],
        [far, 9],
        [far, 5.38],
        [near, 5.38],
        [near, 9],
      ] as const;
      for (const [u, v] of route) {
        const target = at(u, v);
        walk(game, target);
        expect(distance(game.player, target)).toBeLessThan(0.12);
        if (v === 5.38) expect(game.height).toBeCloseTo(base + 0.515, 4);
      }
      expect(game.relocations).toBe(relocations);
    }

    expect(game.walkTo(at(0, 10.1), 0)).toBe(true);
    walk(game, at(0, 6.75));
    expect(vOf(game.player.x, game.player.z)).toBeCloseTo(8.263, 1);
    expect(game.height).toBeCloseTo(base + 0.22, 4);

    expect(game.walkTo(at(-66, 0), 0)).toBe(true);
    walk(game, at(-63.4, 0));
    const stoppedAt = -(game.player.x - x) * Math.cos(axis) + (game.player.z - z) * Math.sin(axis);
    expect(stoppedAt).toBeCloseTo(64.617, 1);
    expect(game.height).toBeCloseTo(base + 0.45, 4);
  });
}
