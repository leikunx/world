import { expect, test } from "bun:test";
import * as T from "three";
import { post } from "../src/pages/home/campus";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { Game } from "../src/pages/home/game";
import { terrainHeight, tunnelFloor, tunnelZ } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";

const lake = [
  {
    character: "linyu",
    x: -613.97,
    z: -278.43,
    yaw: 6.12,
    view: 4.578543071596403,
    walk: 35,
    run: 84,
  },
  {
    character: "zhiqing",
    x: -614.06,
    z: -278.81,
    yaw: 9.42,
    view: 4.5710430715964,
    walk: 40,
    run: 90,
  },
] as const;
const furong7 = {
  character: "linyu",
  x: -334.14,
  z: -24.45,
  yaw: 6.85,
  view: 0.568452201073339,
} as const;
const landscape = 960 / 568;
const portrait = 390 / 844;
const xTree = -615;
const zTree = -285;
const dt60 = 1 / 60;

type Stance = Pick<Game, "character" | "view"> & Game["player"];
type Move = { frames: number; lateral: number; forward: number; sprint: boolean };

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
  const trunks: T.Mesh[] = [];
  const matrix = new T.Matrix4();
  scene.traverse((object) => {
    if (!(object instanceof T.InstancedMesh) || object.geometry !== post) return;
    for (let i = 0; i < object.count; i++) {
      object.getMatrixAt(i, matrix).premultiply(object.matrixWorld);
      const { 12: x, 14: z } = matrix.elements;
      if (Math.hypot(x - xTree, z - zTree) > 1.08) continue;
      const trunk = new T.Mesh(object.geometry, object.material);
      trunk.matrixWorld.copy(matrix);
      trunks.push(trunk);
    }
  });
  return { game, trunks };
}

function place(game: Game, stance: Stance, pitch: number) {
  const { x, z, yaw, view, character } = stance;
  expect(game.solid(x, z, 0.34)).toBe(false);
  Object.assign(game.player, { x, z, yaw });
  Object.assign(game, { view, pitch, character, manualView: 100, speed: 0, closeCamera: false });
}

function rig(game: Game, aspect: number, dt: number) {
  const chase = chaseState({ matches: false });
  const camera = new T.PerspectiveCamera(61, aspect, 0.19, 2400);
  return {
    camera,
    frame() {
      const before = { ...game.player, view: game.view, pitch: game.pitch };
      follow(game, camera, chase, dt);
      camera.updateMatrixWorld();
      expect({ ...game.player, view: game.view, pitch: game.pitch }).toEqual(before);
    },
  };
}

function simulate(
  game: Game,
  stance: Stance,
  pitch: number,
  moves: Move[],
  hz: number,
  aspect: number,
  obstructions: T.Mesh[] = [],
) {
  const dt = 1 / hz;
  const run = (onFrame: () => void) => {
    for (const move of moves) {
      for (let i = 0; i < Math.round((move.frames * hz) / 60); i++) {
        game.tick(dt, move.lateral, move.forward, move.sprint, false);
        onFrame();
      }
    }
  };
  place(game, stance, pitch);
  const trajectory: number[][] = [];
  run(() => trajectory.push([game.player.x, game.height, game.player.z, game.player.yaw]));
  place(game, stance, pitch);
  const { camera, frame } = rig(game, aspect, dt);
  frame();
  const actor = new T.Vector3(game.player.x, game.height, game.player.z);
  const priorEye = camera.position.clone();
  const priorRelative = priorEye.clone().sub(actor);
  const priorRotation = camera.quaternion.clone();
  const ray = new T.Raycaster();
  const dir = new T.Vector3();
  const extrema = {
    pitch: 0,
    angle: 0,
    step: 0,
    relative: 0,
    projection: 0,
    center: 0,
    hidden: 0,
    solid: 0,
  };
  let index = 0;
  run(() => {
    const { x, z, yaw } = game.player;
    const y = game.height;
    expect(trajectory[index++]).toEqual([x, y, z, yaw]);
    frame();
    const eye = camera.position;
    actor.set(x, y, z);
    const relative = eye.clone().sub(actor);
    const currentPitch = Math.abs(Math.asin(camera.getWorldDirection(dir).y));
    const currentAngle = priorRotation.angleTo(camera.quaternion);
    const currentStep = priorEye.distanceTo(eye);
    const currentRelative = priorRelative.distanceTo(relative);
    extrema.pitch = Math.max(extrema.pitch, currentPitch);
    extrema.angle = Math.max(extrema.angle, currentAngle);
    extrema.step = Math.max(extrema.step, currentStep);
    extrema.relative = Math.max(extrema.relative, currentRelative);
    extrema.solid += Number(game.solid(eye.x, eye.z, 0.15, eye.y - terrainHeight(eye.x, eye.z)));
    priorEye.copy(eye);
    priorRelative.copy(relative);
    priorRotation.copy(camera.quaternion);
    for (const height of [0.12, 0.98, 1.39, 1.71]) {
      const point = actor.clone().add(new T.Vector3(0, height, 0));
      const projected = point.clone().project(camera);
      extrema.projection = Math.max(extrema.projection, ...projected.toArray().map(Math.abs));
      if (height === 0.98)
        extrema.center = Math.max(extrema.center, Math.abs(projected.x), Math.abs(projected.y));
      if (!obstructions.length) continue;
      dir.copy(point).sub(eye);
      ray.far = dir.length() - 0.015;
      ray.set(eye, dir.normalize());
      extrema.hidden += Number(ray.intersectObjects(obstructions, false).length > 0);
    }
  });
  return extrema;
}

test("both lake walkers pass the same trunk on their original paths without an overhead cut", () => {
  const { game, trunks } = district();
  expect(trunks.length).toBeGreaterThanOrEqual(9);
  const samples = [30, 40, 48, 50, 55, 60, 72, 90, 100, 120].map((hz) => ({
    hz,
    aspect: landscape,
  }));
  samples.push({ hz: 60, aspect: portrait });
  for (const profile of lake) {
    for (const direction of [1, -1]) {
      const stance = direction === 1 ? profile : { ...profile, x: -616.08, z: -287.55 };
      const moves = [
        { frames: profile.walk, lateral: direction, forward: 0, sprint: false },
        { frames: profile.run, lateral: direction, forward: 0, sprint: true },
      ];
      for (const { hz, aspect } of samples) {
        const result = simulate(game, stance, 0.02, moves, hz, aspect, trunks);
        expect(direction * (game.player.z - zTree)).toBeLessThan(-0.1);
        expect(result.pitch).toBeLessThan(0.5);
        expect(result.angle).toBeLessThan(0.06 + 6.5 / hz);
        expect(result.step).toBeLessThan(aspect < 1 ? 0.8 : 0.06 + 26 / hz);
        expect(result.relative).toBeLessThan(aspect < 1 ? 0.65 : 0.045 + 20 / hz);
        expect(result.projection).toBeLessThan(0.98);
        expect(result.center).toBeLessThan(aspect < 1 ? 0.66 : 0.38);
        expect(result.hidden).toBe(0);
        expect(result.solid).toBe(0);
      }
    }
  }
}, 30000);

test("Furong 7 keeps a low walk view while approaching and retreating", () => {
  const { game } = district();
  const moves = [
    { frames: 85, lateral: 0, forward: 1, sprint: false },
    { frames: 97, lateral: 0, forward: -1, sprint: false },
  ];
  for (const aspect of [landscape, portrait]) {
    const result = simulate(game, furong7, -0.14, moves, 60, aspect);
    expect(result.pitch).toBeLessThan(0.3);
    expect(result.angle).toBeLessThan(0.15);
    expect(result.step).toBeLessThan(0.55);
    expect(result.relative).toBeLessThan(0.5);
    expect(result.projection).toBeLessThan(0.98);
    expect(result.solid).toBe(0);
  }
}, 20000);

test("manual aiming keeps its yaw and pitch in open ground and the tunnel keeps its headroom", () => {
  const game = new Game();
  const { camera, frame } = rig(game, landscape, dt60);
  place(game, lake[0], 0.02);
  frame();
  const direction = new T.Vector3();
  for (const view of [Math.PI, Math.PI * 0.9, Math.PI * 0.82]) {
    game.view = view;
    game.pitch -= 0.13;
    frame();
    camera.getWorldDirection(direction);
    const intended = new T.Vector3(Math.sin(view), 0, -Math.cos(view));
    expect(direction.dot(intended) / Math.hypot(direction.x, direction.z)).toBeCloseTo(1, 5);
    expect(Math.asin(-direction.y)).toBeCloseTo(game.pitch, 2);
  }
  const x = 167;
  expect(game.teleport({ x, z: tunnelZ(x) }, 0)).toBe(true);
  expect(game.underground).toBe(true);
  for (const pitch of [-0.2, 0.02, 0.45, 1.04, 1.2]) {
    game.pitch = pitch;
    frame();
    expect(camera.position.y).toBeLessThan(tunnelFloor + 3.94);
    expect(camera.position.y).toBeGreaterThan(tunnelFloor + 0.3);
    expect(Math.abs(camera.position.z - tunnelZ(camera.position.x))).toBeLessThan(3.52);
  }
});
