import { expect, test } from "bun:test";
import { CanvasTexture, Mesh, PerspectiveCamera, PlaneGeometry, Scene, Vector3 } from "three";
import { Campus } from "../src/pages/home/campus";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { distance, Game } from "../src/pages/home/game";
import { lingyunDoorways, lingyunFascia, lingyunFrontAt } from "../src/pages/home/lingyun-front";
import { buildLingyunSigns } from "../src/pages/home/lingyun-signs";
import { residenceArrival } from "../src/pages/home/residence-arrivals";
import { worldSections } from "../src/pages/home/scenery";
import { walkClear, WalkingGuide } from "../src/pages/home/walking-route";

const dt = 1 / 60;
const approaches = [
  ["b394429", "凌云8", -411.61, -577.98],
  ["b393381", "凌云5", -397.95, -546.66],
  ["b394432", "凌云9", -372.54, -588.34],
] as const;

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
  const scene = new Scene();
  try {
    for (const _ of worldSections(new Scene(), game, high, new CanvasTexture(canvas))) {
      // Drain the normal world loader for the route and camera probes.
    }
    const obstacles = game.obstacles.length;
    buildLingyunSigns(new Campus(scene, game, high));
    expect(game.obstacles).toHaveLength(obstacles);
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  scene.updateMatrixWorld(true);
  return { game, scene };
}

function checkFrame(game: Game, sign: Mesh<PlaneGeometry>) {
  const { width, height } = sign.geometry.parameters;
  const corners = [-1, 1].flatMap((u) =>
    [-1, 1].map((v) => sign.localToWorld(new Vector3((u * width) / 2, (v * height) / 2, 0))),
  );
  const { x, z } = game.player;
  // Cover the hair and shoulders of standing avatars.
  const silhouette = (
    [
      [0.2, 1.9],
      [0.32, 1.6],
    ] as const
  ).flatMap(([radius, height]) =>
    [-radius, radius].flatMap((dx) =>
      [-radius, radius].map((dz) => new Vector3(x + dx, game.height + height, z + dz)),
    ),
  );
  for (const aspect of [1360 / 800, 390 / 844]) {
    const camera = new PerspectiveCamera(61, aspect, 0.19, 2400);
    const chase = chaseState({ matches: false });
    for (let i = 0; i < 120; i++) follow(game, camera, chase, dt);
    camera.updateMatrixWorld();
    const projected = corners.map((point) => point.clone().project(camera));
    for (const point of projected)
      expect(Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z))).toBeLessThan(0.98);
    const silhouetteTop = Math.max(...silhouette.map((point) => point.clone().project(camera).y));
    expect(Math.min(...projected.map((point) => point.y)) - silhouetteTop).toBeGreaterThan(0.035);
  }
}

test.each([false, true])(
  "Lingyun 5, 8, and 9 each identify their own porch · high=%s",
  (high) => {
    const { game, scene } = fixture(high);
    expect(lingyunDoorways).toHaveLength(3);
    expect(game.walkTo({ x: -461.76, z: -615.51 }, 1.3)).toBe(true);
    const relocations = game.relocations;
    for (const [key, name, oldX, oldZ] of approaches) {
      const { front, s, c, base } = lingyunDoorways.find(({ front }) => front.key === key)!;
      const [x, z] = front.walk;
      const [u, v] = front.look;
      const to = { x, z, entrance: { x: u, z: v }, name, key, pitch: front.pitch };
      const sign = scene.getObjectByName(name + " · 门牌") as Mesh<PlaneGeometry>;
      expect(front.name).toBe(name);
      expect(residenceArrival(key)?.walk).toEqual(front.walk);
      expect(sign.position.x).toBeCloseTo(front.x + lingyunFascia.depth * s, 5);
      expect(sign.position.z).toBeCloseTo(front.z + lingyunFascia.depth * c, 5);
      expect(sign.position.y).toBeCloseTo(base + lingyunFascia.height, 5);
      expect(lingyunFrontAt(oldX, oldZ)?.key).toBe(key);
      expect(lingyunFrontAt(front.x - s, front.z - c)).toBeUndefined();
      expect(walkClear(game, to, { x: front.x + 2.65 * s, z: front.z + 2.65 * c }, true)).toBe(
        true,
      );

      game.manualView = 0;
      const guide = new WalkingGuide(game, to, true);
      for (let i = 0; i < 600 && guide.state === "planning"; i++) guide.update();
      expect(guide.state).toBe("ready");
      guide.toggleFollow();
      for (let i = 0; i < 3600 && guide.following && distance(game.player, to) >= 0.4; i++) {
        const input = guide.steer(0, 1, dt, false);
        game.tick(dt, input?.x ?? 0, input?.y ?? 1, false, false);
        guide.update();
      }
      expect(guide.following).toBe(true);
      expect(distance(game.player, to)).toBeLessThan(0.4);
      guide.dispose();
      game.faceArrival(to.entrance, 0, to.pitch);
      for (let i = 0; i < 180; i++) game.tick(dt, 0, 0, false, false);
      expect(distance(game.player, to)).toBeLessThan(0.65);
      expect(game.relocations).toBe(relocations);
      expect(lingyunFrontAt(game.player.x, game.player.z)?.key).toBe(key);
      checkFrame(game, sign);
    }
  },
  15000,
);
