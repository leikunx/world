import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { Crowd } from "../src/pages/home/crowd";
import { personalRadius } from "../src/pages/home/crowd-contact";
import { Game, distance, type Point } from "../src/pages/home/game";
import { gatePoint, gates } from "../src/pages/home/gates";
import { qunxianPassage, qunxianSideAxis } from "../src/pages/home/qunxian-passage";
import { worldSections } from "../src/pages/home/scenery";
import { onWalk, routes } from "../src/pages/home/walking-routes";

const dt = 1 / 60;
const gate = gates.find((entry) => entry.id === "qunxian")!;
const lanes = routes.filter((lane) => distance(lane, gate) < 20);
const cosine = Math.cos(gate.yaw);
const sine = Math.sin(gate.yaw);

function loadScene(high: boolean) {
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
      // Load the same obstacles as the game.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function sideOfGate(p: Point) {
  const v = (p.x - gate.x) * sine + (p.z - gate.z) * cosine;
  return v < -8 ? -1 : v > 9 ? 1 : 0;
}

function occupiedByObstacle(game: Game, p: Point) {
  return game.solid(p.x, p.z, personalRadius, 0.001);
}

for (const high of [false, true]) {
  test(`Qunxian walkers use the side passage in both directions (${high ? "high" : "low"} quality)`, () => {
    const game = loadScene(high);
    for (const [u, v] of [
      [5.82, 5.98],
      [5.25, 3.33],
    ] as const) {
      const queue = gatePoint(gate, u, v);
      expect(game.solid(queue.x, queue.z, 0.34)).toBe(true);
    }
    for (const lane of lanes) {
      const point = { x: 0, z: 0 };
      for (let d = 0; d < lane.half * 2; d += 0.04) {
        onWalk(lane, d, point);
        if (occupiedByObstacle(game, point)) throw Error(`Blocked walk at ${point.x}, ${point.z}`);
        const x = point.x - gate.x;
        const z = point.z - gate.z;
        if (Math.abs(x * sine + z * cosine) < 0.04)
          expect(Math.abs(x * cosine - z * sine - qunxianSideAxis)).toBeLessThan(1);
      }
    }

    const crowd = new Crowd();
    const walkers = crowd.people.filter((person) => lanes.includes(person.route));
    expect(walkers).toHaveLength(11);
    const crossings = walkers.map((person) => ({
      side: sideOfGate(person),
      inbound: 0,
      outbound: 0,
    }));
    game.player = { x: -1140, z: -250, yaw: 0 };
    for (let frame = 0; frame <= 3600; frame++) {
      if (frame > 0) crowd.step(dt, game);
      for (const [i, person] of walkers.entries()) {
        if (occupiedByObstacle(game, person))
          throw Error(`Walker ${person.id} hit an obstacle at frame ${frame}`);
        const side = sideOfGate(person);
        if (!side) continue;
        const crossed = crossings[i]!;
        if (crossed.side > 0 && side < 0) crossed.inbound++;
        if (crossed.side < 0 && side > 0) crossed.outbound++;
        crossed.side = side;
      }
    }
    for (const passage of crossings) {
      expect(passage.inbound).toBeGreaterThanOrEqual(1);
      expect(passage.outbound).toBeGreaterThanOrEqual(1);
    }

    for (const path of [qunxianPassage, [...qunxianPassage].reverse()]) {
      // Recreate the same crowd phases for each direction.
      const start = path[0]!;
      const next = path[1]!;
      game.player = { ...start, yaw: Math.atan2(next.x - start.x, start.z - next.z) };
      game.speed = 0;
      const crossingCrowd = (game.crowd = new Crowd());
      const relocations = game.relocations;
      let waypoint = 1;
      for (let frame = 0; frame < 900 && waypoint < path.length; frame++) {
        const target = path[waypoint]!;
        game.view = Math.atan2(target.x - game.player.x, game.player.z - target.z);
        game.tick(dt, 0, 1, false, false);
        const { x, z } = game.player;
        if (game.solid(x, z, 0.34)) throw Error(`Player hit an obstacle at ${x}, ${z}`);
        if (distance(game.player, target) < 0.25) waypoint++;
      }
      expect(waypoint).toBe(path.length);
      expect(crossingCrowd.contacts).toBe(0);
      expect(game.relocations).toBe(relocations);
    }
  }, 20000);
}
