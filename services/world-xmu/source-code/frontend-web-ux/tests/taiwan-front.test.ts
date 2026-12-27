import { expect, test } from "bun:test";
import { CanvasTexture, PerspectiveCamera, Scene, Vector3 } from "three";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { distance, Game, type Point, type WalkTarget } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";
import { taiwanFrame } from "../src/pages/home/taiwan-camera";
import { taiwanFront, taiwanFrontAt, taiwanKey, taiwanVisit } from "../src/pages/home/taiwan-front";
import { walkClear, WalkingGuide } from "../src/pages/home/walking-route";

const dt = 1 / 60;
const from = { x: -1018.52, z: -347.53 };
const [cx, cz, axis] = taiwanFrame;
const base = terrainHeight(cx, cz);

function point(u: number, v: number) {
  return {
    x: cx + Math.cos(axis) * u + Math.sin(axis) * v,
    z: cz - Math.sin(axis) * u + Math.cos(axis) * v,
  };
}

function fixture(high: boolean) {
  const game = new Game();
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
    for (const _ of worldSections(new Scene(), game, high, new CanvasTexture(canvas))) {
      // Drain the normal world loader for the route and camera probes.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function driveGuide(game: Game, to: WalkTarget) {
  const guide = new WalkingGuide(game, to, true);
  for (let i = 0; i < 600 && guide.state === "planning"; i++) guide.update();
  expect(guide.state).toBe("ready");
  guide.toggleFollow();
  for (let i = 0; i < 4200 && guide.following && distance(game.player, to) >= 0.4; i++) {
    const input = guide.steer(0, 1, dt, false);
    game.tick(dt, input?.x ?? 0, input?.y ?? 1, false, false);
    guide.update();
  }
  expect(distance(game.player, to)).toBeLessThan(0.4);
  guide.dispose();
  if (to.entrance) game.faceArrival(to.entrance, 0, to.pitch ?? 0);
  for (let i = 0; i < 180; i++) game.tick(dt, 0, 0, false, false);
  expect(distance(game.player, to)).toBeLessThan(0.65);
}

function checkFrame(game: Game) {
  const corners = [-1, 1].flatMap((u) =>
    [-1, 1].map((v) => {
      const { x, z } = point(u * 2.46, 1.79);
      return new Vector3(x, base + 3.94 + v * 0.285, z);
    }),
  );
  for (const aspect of [1360 / 800, 390 / 844]) {
    const camera = new PerspectiveCamera(61, aspect, 0.19, 2400);
    const chase = chaseState({ matches: false });
    for (let i = 0; i < 120; i++) follow(game, camera, chase, dt);
    camera.updateMatrixWorld();
    for (const corner of corners) {
      const image = corner.clone().project(camera);
      expect(Math.max(Math.abs(image.x), Math.abs(image.y), Math.abs(image.z))).toBeLessThan(1);
      for (let i = 1; i < 24; i++) {
        const p = camera.position.clone().lerp(corner, i / 24);
        expect(game.solid(p.x, p.z, 0.02, p.y - terrainHeight(p.x, p.z))).toBe(false);
      }
    }
  }
}

function stepToward(game: Game, to: Point) {
  for (let i = 0; i < 480 && distance(game.player, to) > 0.2; i++) {
    game.view = Math.atan2(to.x - game.player.x, game.player.z - to.z);
    game.tick(dt, 0, 1, false, false);
  }
  expect(distance(game.player, to)).toBeLessThanOrEqual(0.2);
}

test.each([false, true])(
  "Taiwan Institute red-door arrival and return · high=%s",
  (high) => {
    const game = fixture(high);
    const [x, z] = taiwanFront.walk;
    const [u, v] = taiwanFront.look;
    const to = {
      x,
      z,
      name: "台湾研究院",
      entrance: { x: u, z: v },
      key: taiwanKey,
      pitch: taiwanFront.pitch,
    };
    expect(taiwanFrontAt(x, z)).toBe(taiwanKey);
    expect(taiwanFrontAt(-995.83, -341.28)).toBe(taiwanKey);
    expect(taiwanFrontAt(-1011.49, -346.63)).toBeUndefined();
    expect(taiwanVisit(taiwanKey)?.access.label).toBe("红门外");
    expect(taiwanVisit("b388348")).toBeUndefined();
    expect(game.walkTo(from, 1.3)).toBe(true);
    const relocations = game.relocations;
    driveGuide(game, to);
    checkFrame(game);

    expect(walkClear(game, to, point(0, 3.65), true)).toBe(true);
    stepToward(game, point(0, 2.24));
    expect(game.footSupport).toBeDefined();
    for (let i = 0; i < 120; i++) game.tick(dt, 0, -1, false, false);
    expect(distance(game.player, point(0, 2.24))).toBeGreaterThan(3);
    expect(game.solid(game.player.x, game.player.z, 0.34)).toBe(false);
    expect(game.footSupport).toBeUndefined();
    driveGuide(game, { ...from, name: "同安二" });
    expect(game.relocations).toBe(relocations);
  },
  15000,
);
