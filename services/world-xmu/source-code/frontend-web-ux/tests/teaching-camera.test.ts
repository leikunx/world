import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { Game } from "../src/pages/home/game";
import { teachingCameraSight } from "../src/pages/home/teaching-camera";
import { teachingPoint } from "../src/pages/home/zengcuoan-plan";
import { characters, type Character } from "../../backend-service/characters";
import { worldSections } from "../src/pages/home/scenery";

const dt = 1 / 60;
const aspects = [848 / 500, 390 / 844];
const archive = [
  { x: 1128.51, z: -287.27, yaw: -11.3, view: -0.138284674, pitch: -0.055, floor: 0 },
  { x: 1126.65, z: -295.47, yaw: -11.82, view: -1.739534674, pitch: 0.013499908, floor: 0 },
  { x: 1118.4, z: -294.04, yaw: -14.31, view: -0.172034674, pitch: -0.046500092, floor: 0 },
  { x: 1117.91, z: -297.17, yaw: -12.72, view: -0.127034674, pitch: -0.046500092, floor: 0 },
];
const middle = {
  x: 1116.88,
  z: -305.19,
  yaw: -12.69,
  view: -0.127034674,
  pitch: 0.013499908,
  floor: 1,
};
const landing = {
  x: 1116.5,
  z: -308.61,
  yaw: -12.68,
  view: -0.112034674,
  pitch: 0.018499908,
  floor: 2,
};
const desk = {
  x: 1119.08,
  z: -309.0,
  yaw: -11.15,
  view: 2.722965326,
  pitch: 0.148499832,
  floor: 2,
};
const exit = {
  x: 1118.7,
  z: -308.45,
  yaw: -15.45,
  view: 3.255465326,
  pitch: 0.238499832,
  floor: 2,
};
type Pose = typeof exit;

function district(high: boolean) {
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
    for (const _ of worldSections(scene, game, high, new T.CanvasTexture(canvas))) {
      // Keep the same terrain, stairs, foliage and approach collisions as the walkthrough.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  scene.updateMatrixWorld(true);
  return { game, scene };
}

async function loadBuildings() {
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  gradeBuildings(scene);
  scene.updateMatrixWorld(true);
  return scene;
}

const model = loadBuildings();

type TriangleSection = { bounds: T.Box3; start: number; count: number };
type Occluder = { mesh: T.Mesh; bounds?: T.Box3; sections?: TriangleSection[] };

function occluder(mesh: T.Mesh, bounds: T.Box3): Occluder {
  // These scene meshes are static. Leave custom raycast implementations to Three.
  if (mesh.raycast !== T.Mesh.prototype.raycast) return { mesh };
  const part: Occluder = { mesh, bounds: bounds.clone() };
  const { index, attributes, drawRange } = mesh.geometry;
  const count = index?.count ?? attributes.position!.count;
  if (
    count < 6144 ||
    count % 3 !== 0 ||
    drawRange.start !== 0 ||
    drawRange.count < count ||
    Array.isArray(mesh.material)
  )
    return part;

  // A terrain tile can have a tall overall box even when the patch under
  // the ray is below both endpoints. Bound groups of entire triangles so
  // a group that misses the segment can contain no hit.
  const sections: TriangleSection[] = [];
  const vertex = new T.Vector3();
  const sectionSize = 3 * 32;
  for (let start = 0; start < count; start += sectionSize) {
    const end = Math.min(start + sectionSize, count);
    const bounds = new T.Box3();
    for (let i = start; i < end; i++) {
      mesh.getVertexPosition(index ? index.getX(i) : i, vertex).applyMatrix4(mesh.matrixWorld);
      bounds.expandByPoint(vertex);
    }
    sections.push({ bounds, start, count: end - start });
  }
  part.sections = sections;
  return part;
}

function nearby(roots: T.Object3D[], area: T.Box3) {
  const bounds = new T.Box3();
  const matrix = new T.Matrix4();
  const parts: Occluder[] = [];
  for (const root of roots)
    root.traverse((child) => {
      if (!(child instanceof T.Mesh) || !child.visible) return;
      if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
      const box = child.geometry.boundingBox!;
      if (!(child instanceof T.InstancedMesh)) {
        if (bounds.copy(box).applyMatrix4(child.matrixWorld).intersectsBox(area))
          parts.push(occluder(child, bounds));
        return;
      }
      for (let i = 0; i < child.count; i++) {
        child.getMatrixAt(i, matrix).premultiply(child.matrixWorld);
        if (!bounds.copy(box).applyMatrix4(matrix).intersectsBox(area)) continue;
        const part = new T.Mesh(child.geometry, child.material);
        part.matrixWorld.copy(matrix);
        part.name = child.name + "#" + i;
        parts.push(occluder(part, bounds));
      }
    });
  return parts;
}

function firstHit(ray: T.Raycaster, segment: T.Box3, occluders: Occluder[]) {
  const hits: T.Intersection[] = [];
  for (const { mesh, bounds, sections } of occluders) {
    if (bounds && !bounds.intersectsBox(segment)) continue;
    if (!sections) {
      ray.intersectObject(mesh, false, hits);
      continue;
    }
    // Keep Three's triangle intersection and material checks. Temporarily
    // restrict the same mesh to the ranges that can intersect this segment.
    const geometry = mesh.geometry;
    const { start, count } = geometry.drawRange;
    try {
      for (const section of sections) {
        if (!section.bounds.intersectsBox(segment)) continue;
        geometry.setDrawRange(section.start, section.count);
        ray.intersectObject(mesh, false, hits);
      }
    } finally {
      geometry.setDrawRange(start, count);
    }
  }
  return hits[0];
}

function restore(game: Game, pose: Pose, character: Character) {
  game.restore({
    ...game.snapshot(),
    player: { x: pose.x, z: pose.z, yaw: pose.yaw },
    view: pose.view,
    pitch: pose.pitch,
    walkLevel: pose.floor === 2 ? 2 : undefined,
    roomView: undefined,
    visited: [0, 1],
  });
  game.manualView = 100;
  game.character = character;
  expect(game.player).toEqual({ x: pose.x, z: pose.z, yaw: pose.yaw });
  expect([...game.visited]).toEqual([0, 1]);
}

function figure(game: Game, camera: T.PerspectiveCamera, meshes: Occluder[], label: string) {
  expect(game.closeCamera, label).toBe(false);
  const { x, z } = game.player;
  for (const height of [1.32, 1.67]) {
    const target = new T.Vector3(x, game.height + height, z);
    const screen = target.clone().project(camera);
    expect(
      screen.toArray().every((value) => Math.abs(value) < 1),
      label,
    ).toBe(true);
    const segment = new T.Box3().expandByPoint(camera.position).expandByPoint(target);
    segment.expandByScalar(0.000001);
    const direction = target.sub(camera.position);
    const ray = new T.Raycaster(
      camera.position,
      direction.clone().normalize(),
      0,
      direction.length() - 0.021,
    );
    const hit = firstHit(ray, segment, meshes);
    if (hit)
      throw new Error(`Occluded figure at ${hit.point.toArray()} by ${hit.object.name} · ${label}`);
  }
}

function replay(
  game: Game,
  camera: T.PerspectiveCamera,
  meshes: Occluder[],
  pose: Pose,
  character: Character,
  degrees: number,
) {
  restore(game, pose, character);
  const player = { ...game.player };
  const relocations = game.relocations;
  const chase = chaseState({ matches: false });
  const last = new T.Vector3();
  const angle = new T.Vector3();
  for (let degree = 0; degree <= degrees; degree++) {
    const view = pose.view + (degree * Math.PI) / 180;
    game.view = view;
    follow(game, camera, chase, dt);
    camera.updateMatrixWorld();
    camera.getWorldDirection(angle);
    const label = JSON.stringify({
      pose,
      degree,
      aspect: camera.aspect,
      character,
      eye: camera.position,
    });
    expect(Math.asin(-angle.y), label).toBeLessThan(0.64);
    const height = camera.position.y - game.height;
    expect(height, label).toBeLessThan(pose.floor === 2 ? 3.5 : 2.7);
    if (degree) expect(camera.position.distanceTo(last), label).toBeLessThan(0.46);
    figure(game, camera, meshes, label);
    last.copy(camera.position);
    expect(game.view).toBe(view);
    expect(game.pitch).toBe(pose.pitch);
  }
  expect(game.player).toEqual(player);
  expect(game.relocations).toBe(relocations);
}

function crossGallery(
  game: Game,
  camera: T.PerspectiveCamera,
  meshes: Occluder[],
  character: Character,
) {
  restore(game, archive[1]!, character);
  const chase = chaseState({ matches: false });
  const relocations = game.relocations;
  const direction = new T.Vector3();
  const frame = (label: string) => {
    follow(game, camera, chase, dt);
    camera.updateMatrixWorld();
    camera.getWorldDirection(direction);
    const state = JSON.stringify({ label, player: game.player, eye: camera.position, character });
    expect(camera.position.y - game.height, state).toBeLessThan(2.7);
    expect(Math.asin(-direction.y), state).toBeLessThan(0.64);
    figure(game, camera, meshes, state);
  };
  const move = (target: Pose, backward = false) => {
    let distance = Infinity;
    for (let i = 0; i < 250; i++) {
      const dx = target.x - game.player.x;
      const dz = target.z - game.player.z;
      distance = Math.hypot(dx, dz);
      if (distance < 0.17) break;
      game.view = Math.atan2(dx, -dz) + (backward ? Math.PI : 0);
      game.manualView = 100;
      game.tick(dt, 0, backward ? -1 : 1, false, false);
      frame(backward ? "retreat" : "walk");
    }
    expect(distance).toBeLessThan(0.17);
    for (let i = 0; i < 18; i++) {
      game.tick(dt, 0, 0, false, false);
      frame("settle");
    }
  };
  move(archive[2]!);
  const previous = game.view;
  const gain = archive[2]!.view - previous;
  for (let i = 1; i <= 90; i++) {
    game.view = previous + (gain * i) / 90;
    game.pitch = archive[2]!.pitch;
    frame("look at the stair entrance");
  }
  move(archive[3]!);
  move(archive[2]!, true);
  expect(game.relocations).toBe(relocations);
}

function exitPath(
  game: Game,
  camera: T.PerspectiveCamera,
  meshes: Occluder[],
  character: Character,
  eyeLevel: boolean,
) {
  restore(game, exit, character);
  expect(game.footSupport?.floor).toBe(2);
  if (eyeLevel) game.changeView();
  expect(game.roomView).toBe(eyeLevel);
  const chase = chaseState({ matches: false });
  const relocations = game.relocations;
  const frame = (settled = false) => {
    follow(game, camera, chase, dt);
    if (!eyeLevel) {
      camera.updateMatrixWorld();
      const state = JSON.stringify({ character, player: game.player, eye: camera.position });
      figure(game, camera, meshes, state);
      return;
    }
    expect(game.closeCamera).toBe(true);
    expect(camera.position.x).toBeCloseTo(game.player.x, 7);
    expect(camera.position.z).toBeCloseTo(game.player.z, 7);
    if (settled) expect(camera.position.y - game.walkCameraHeight()).toBeCloseTo(1.62, 4);
  };
  frame(true);
  const move = (target: { x: number; z: number }) => {
    let distance = Infinity;
    for (let i = 0; i < 250; i++) {
      const dx = target.x - game.player.x;
      const dz = target.z - game.player.z;
      distance = Math.hypot(dx, dz);
      if (distance < 0.13) break;
      game.view = Math.atan2(dx, -dz);
      game.manualView = 100;
      game.tick(dt, 0, 1, false, false);
      frame();
    }
    expect(distance).toBeLessThan(0.13);
  };
  move(teachingPoint(0, -4.65));
  expect(game.footSupport?.floor).toBe(2);
  move(teachingPoint(0, 2.95));
  expect(game.footSupport?.floor).toBe(1);
  expect(game.roomView).toBe(eyeLevel);
  expect(game.relocations).toBe(relocations);
}

function traverseStairs(
  game: Game,
  camera: T.PerspectiveCamera,
  meshes: Occluder[],
  character: Character,
  up: boolean,
) {
  const ground = teachingPoint(0, 6.89);
  const landing = teachingPoint(0, -4.65);
  const start = up ? ground : landing;
  const target = up ? landing : ground;
  const view = Math.atan2(target.x - start.x, start.z - target.z);
  restore(game, { ...start, yaw: view, view, pitch: 0.013499908, floor: up ? 1 : 2 }, character);
  const chase = chaseState({ matches: false });
  const previous = new T.Vector3();
  const relocations = game.relocations;
  let distance = Infinity;
  for (let i = 0; i < 600; i++) {
    distance = Math.hypot(target.x - game.player.x, target.z - game.player.z);
    if (distance < 0.14) break;
    game.tick(dt, 0, 1, false, false);
    follow(game, camera, chase, dt);
    camera.updateMatrixWorld();
    const label = JSON.stringify({
      up,
      character,
      aspect: camera.aspect,
      player: game.player,
      eye: camera.position,
    });
    if (i) expect(camera.position.distanceTo(previous), label).toBeLessThan(0.42);
    figure(game, camera, meshes, label);
    previous.copy(camera.position);
  }
  expect(distance).toBeLessThan(0.14);
  expect(game.footSupport?.floor).toBe(up ? 2 : 0);
  expect(game.relocations).toBe(relocations);
}

test("097 camera bounds are local to the built entrance and two floors", () => {
  expect(teachingCameraSight(1118.4, -294.04, 20.38)).toBeDefined();
  expect(teachingCameraSight(1128.51, -287.27, 19.85)).toBeDefined();
  expect(teachingCameraSight(exit.x, exit.z, 24.89)).toBeDefined();
  expect(teachingCameraSight(exit.x, exit.z, 30)).toBeUndefined();
  expect(teachingCameraSight(1110.28, -229.72, 20)).toBeUndefined();
});

for (const high of [false, true]) {
  test(`${high ? "high" : "low"} · 097 camera clears the arch, direction board and 203 exit`, async () => {
    const { game, scene } = district(high);
    const meshes = nearby(
      [scene, await model],
      new T.Box3(new T.Vector3(1108, 18, -314), new T.Vector3(1135, 30, -281)),
    );
    for (const aspect of aspects) {
      const camera = new T.PerspectiveCamera(61, aspect, 0.19, 2400);
      for (const character of Object.keys(characters) as Character[]) {
        for (const pose of [...archive, middle, landing, desk, exit])
          replay(game, camera, meshes, pose, character, 0);
      }
      // Only Longfeng and the ordinary avatar differ in the chase mechanics.
      for (const character of ["lanyu", "changfeng"] as const) {
        for (const pose of [...archive, middle, landing, desk, exit])
          replay(game, camera, meshes, pose, character, 360);
        crossGallery(game, camera, meshes, character);
        for (const eyeLevel of [false, true]) exitPath(game, camera, meshes, character, eyeLevel);
        for (const up of [false, true]) traverseStairs(game, camera, meshes, character, up);
      }
    }
  }, 90000);
}
