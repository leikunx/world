import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { Game } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";

const dt = 1 / 60;
const aspects = [960 / 568, 390 / 844];
const windowStart = [-256.37, -75.84, -0.07610305419433, -0.14] as const;
const outerView = 3.0288969458056707;
const dining = [-285.15, -167.63, -0.32807307731655655, -0.065] as const;
const railing = [-243.71, -99.22, 2.0253593809170325, 0.06] as const;

function district() {
  const game = new Game();
  const scene = new T.Scene();
  const context = new Proxy(
    {
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      measureText: () => ({ width: 1 }),
    },
    { get: (target, key) => Reflect.get(target, key) ?? (() => {}) },
  );
  const canvas = { getContext: () => context } as unknown as HTMLCanvasElement;
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    value: { createElement: () => canvas },
    configurable: true,
  });
  try {
    for (const _ of worldSections(scene, game, true, new T.CanvasTexture(canvas))) {
      /* drain */
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }

  scene.updateMatrixWorld(true);
  return { game, scene };
}

async function residenceMeshes(scene: T.Scene) {
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene: model } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  gradeBuildings(model);
  scene.add(model);
  scene.updateMatrixWorld(true);
}

function geometry(scene: T.Scene, x: number, y: number, z: number) {
  const region = new T.Box3(
    new T.Vector3(x - 6, y - 0.15, z - 6),
    new T.Vector3(x + 6, y + 3, z + 6),
  );
  const matrix = new T.Matrix4();
  const bounds = new T.Box3();
  const meshes: T.Mesh[] = [];
  scene.traverse((object) => {
    if (!(object instanceof T.Mesh) || Array.isArray(object.material)) return;
    if (!object.visible || object.material.transparent || object.material.alphaTest) return;
    object.geometry.computeBoundingBox();
    const box = object.geometry.boundingBox!;
    if (!(object instanceof T.InstancedMesh)) {
      if (region.intersectsBox(bounds.copy(box).applyMatrix4(object.matrixWorld)))
        meshes.push(object);
      return;
    }
    for (let i = 0; i < object.count; i++) {
      object.getMatrixAt(i, matrix).premultiply(object.matrixWorld);
      if (!region.intersectsBox(bounds.copy(box).applyMatrix4(matrix))) continue;
      const mesh = new T.Mesh(object.geometry, object.material);
      mesh.matrixWorld.copy(matrix);
      meshes.push(mesh);
    }
  });
  return meshes;
}

function place(game: Game, x: number, z: number, view: number, pitch: number) {
  expect(game.walkTo({ x, z }, view, pitch)).toBe(true);
  game.manualView = 100;
  expect(game.firstPerson || game.roomView).toBe(false);
}

function rig(game: Game, aspect: number) {
  const camera = new T.PerspectiveCamera(61, aspect, 0.19, 2400);
  const chase = chaseState({ matches: false });
  const direction = new T.Vector3();
  return {
    camera,
    frame() {
      const state = () => [
        game.player.x,
        game.player.z,
        game.player.yaw,
        game.height,
        game.view,
        game.pitch,
        game.relocations,
      ];
      const before = state();
      follow(game, camera, chase, dt);
      camera.updateMatrixWorld();
      expect(state()).toEqual(before);
      const { x, y, z } = camera.position;
      expect(game.solid(x, z, 0.12, y - terrainHeight(x, z))).toBe(false);
      expect(game.walks?.camera(x, z, y)).toBe(false);
      expect(Math.abs(camera.getWorldDirection(direction).y)).toBeLessThan(0.42);
    },
  };
}

function figure(game: Game, camera: T.PerspectiveCamera, meshes: T.Mesh[]) {
  expect(game.closeCamera).toBe(false);
  const { x, z } = game.player;
  const eye = camera.position;
  for (const height of [1.38, 1.67]) {
    const target = new T.Vector3(x, game.height + height, z);
    expect(
      target
        .clone()
        .project(camera)
        .toArray()
        .every((value) => Math.abs(value) < 1),
    ).toBe(true);
    const direction = target.sub(eye);
    const far = direction.length() - 0.035;
    const ray = new T.Raycaster(eye, direction.normalize(), 0.025, far);
    const occluder = ray.intersectObjects<T.Mesh>(meshes, false)[0];
    expect(
      occluder && [occluder.object.geometry.type, occluder.point.toArray(), eye.toArray()],
    ).toBeUndefined();
  }
}

function turn(game: Game, view: ReturnType<typeof rig>, radians: number, each: () => void) {
  const old = view.camera.position.clone();
  const rotation = view.camera.quaternion.clone();
  for (let i = 0; i < 90; i++) {
    game.view += radians / 90;
    view.frame();
    expect(old.distanceTo(view.camera.position)).toBeLessThan(0.49);
    expect(rotation.angleTo(view.camera.quaternion)).toBeLessThan(0.36);
    each();
    old.copy(view.camera.position);
    rotation.copy(view.camera.quaternion);
  }
}

function walk(game: Game, view: ReturnType<typeof rig>, frames: number) {
  const old = view.camera.position.clone();
  for (let i = 0; i < frames; i++) {
    game.tick(dt, 0, 1, false, false);
    view.frame();
    expect(old.distanceTo(view.camera.position)).toBeLessThan(0.62);
    old.copy(view.camera.position);
  }
}

test("Furong 11 stops outside the planting and keeps a shoulder during both half-turns and a real exit", async () => {
  const { game, scene } = district();
  await residenceMeshes(scene);
  const meshes = geometry(scene, -256.33, 16.28, -79.23);
  for (const aspect of aspects) {
    for (const sense of [-1, 1]) {
      place(game, ...windowStart);
      const relocations = game.relocations;
      const view = rig(game, aspect);
      view.frame();
      walk(game, view, 87);
      expect(game.player.z).toBeGreaterThan(-79.42);
      expect(game.player.z).toBeLessThan(-79.05);
      expect(game.solid(game.player.x, game.player.z, 0.34)).toBe(false);
      turn(game, view, sense * Math.PI, () => figure(game, view.camera, meshes));
      game.changeView();
      view.frame();
      game.changeView();
      view.frame();
      figure(game, view.camera, meshes);
      game.view = outerView;
      view.frame();
      const start = { ...game.player };
      walk(game, view, 52);
      expect(game.player.z - start.z).toBeGreaterThan(2.4);
      expect(game.relocations).toBe(relocations);
      figure(game, view.camera, meshes);
    }
  }
  const player = { x: -256.87, z: -80.36, yaw: -12.64 };
  game.restore({ ...game.snapshot(), player });
  expect(game.solid(game.player.x, game.player.z, 0.34)).toBe(false);
  expect(Math.hypot(game.player.x - player.x, game.player.z - player.z)).toBeLessThan(1.75);
  expect(game.view).toBe(outerView);
  const restored = rig(game, aspects[1]!);
  restored.frame();
  figure(game, restored.camera, meshes);
}, 10000);

test("Furong dining camera stays in front of the counter backing in daylight and at night", () => {
  const { game, scene } = district();
  const meshes = geometry(scene, dining[0], 16.17, dining[1]);
  for (const aspect of aspects) {
    for (const daylight of [0, 2]) {
      place(game, ...dining);
      game.daylight = daylight;
      expect(game.footSupport?.floor).toBe(1);
      const view = rig(game, aspect);
      view.frame();
      turn(game, view, -3.0825, () => figure(game, view.camera, meshes));
      // The old camera aimed directly into the counter back around 0.46 m away.
      const eye = view.camera.position;
      const ray = new T.Raycaster(eye, view.camera.getWorldDirection(new T.Vector3()), 0.025, 0.85);
      expect(ray.intersectObjects<T.Mesh>(meshes, false)).toHaveLength(0);
      game.changeView();
      view.frame();
      expect(game.roomView && game.closeCamera).toBe(true);
      expect([view.camera.position.x, view.camera.position.z]).toEqual([
        game.player.x,
        game.player.z,
      ]);
      game.changeView();
      for (let i = 0; i < 45; i++) view.frame();
      expect(game.roomView).toBe(false);
      figure(game, view.camera, meshes);
    }
  }
}, 10000);

test("the street rail keeps a reachable shoulder in both directions and never changes the walk heading", () => {
  const { game, scene } = district();
  const meshes = geometry(scene, railing[0], 15.31, railing[1]);
  for (const aspect of aspects) {
    for (const sense of [-1, 1]) {
      place(game, ...railing);
      const view = rig(game, aspect);
      view.frame();
      turn(game, view, sense * Math.PI, () => figure(game, view.camera, meshes));
      const start = { ...game.player };
      game.view = -0.04464061908296736;
      view.frame();
      walk(game, view, 90);
      expect(start.z - game.player.z).toBeGreaterThan(4);
    }
  }
}, 10000);
