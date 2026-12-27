import { expect, test } from "bun:test";
import { CanvasTexture, PerspectiveCamera, Scene, Vector3 } from "three";
import { searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import { districtFronts } from "../src/pages/home/district-fronts";
import { fengtingFrontAt, fengtingSignSites } from "../src/pages/home/fengting-front";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { distance, Game } from "../src/pages/home/game";
import { worldSections } from "../src/pages/home/scenery";
import { WalkingGuide } from "../src/pages/home/walking-route";

const dt = 1 / 60;
const addresses = {
  b390924: "丰庭1",
  b390911: "丰庭2",
  b390908: "丰庭3",
  b390917: "丰庭4",
  b390926: "丰庭5",
  b390919: "丰庭6",
};

function district() {
  const scene = new Scene();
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
    configurable: true,
    value: { createElement: () => canvas },
  });
  try {
    for (const _ of worldSections(scene, game, true, new CanvasTexture(canvas))) {
      // Drain the normal scene loader before walking or following the camera.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  scene.updateMatrixWorld(true);
  return { scene, game };
}

type SignSite = (typeof fengtingSignSites)[number];

function framesSign(game: Game, site: SignSite, clearWalker = false) {
  const { front, width, panelHeight, height, base, depth } = site;
  const x = front.x + depth * Math.sin(front.yaw);
  const z = front.z + depth * Math.cos(front.yaw);
  const corners = [-1, 1].flatMap((side) =>
    [-1, 1].map(
      (level) =>
        new Vector3(
          x + (side * width * Math.cos(front.yaw)) / 2,
          base + height + (level * panelHeight) / 2,
          z - (side * width * Math.sin(front.yaw)) / 2,
        ),
    ),
  );
  for (const aspect of [1360 / 800, 390 / 844]) {
    const camera = new PerspectiveCamera(61, aspect, 0.19, 2400);
    const chase = chaseState({ matches: false });
    for (let i = 0; i < 120; i++) follow(game, camera, chase, dt);
    camera.updateMatrixWorld();
    const plate = corners.map((corner) => corner.clone().project(camera));
    for (const corner of plate)
      expect(
        Math.max(Math.abs(corner.x), Math.abs(corner.y), Math.abs(corner.z)),
        `${front.name} at ${game.player.x}, ${game.player.z} · aspect ${aspect}`,
      ).toBeLessThan(0.98);
    if (clearWalker) {
      const { x, z } = game.player;
      // Allow for hair and shoulder movement across the standing avatars.
      for (const [radius, height] of [
        [0.2, 1.9],
        [0.32, 1.6],
      ] as const) {
        const silhouette = [-radius, radius].flatMap((dx) =>
          [-radius, radius].map((dz) =>
            new Vector3(x + dx, game.height + height, z + dz).project(camera),
          ),
        );
        const gap = Math.max(
          Math.min(...plate.map((corner) => corner.y)) - Math.max(...silhouette.map((p) => p.y)),
          Math.min(...plate.map((corner) => corner.x)) - Math.max(...silhouette.map((p) => p.x)),
          Math.min(...silhouette.map((p) => p.x)) - Math.max(...plate.map((corner) => corner.x)),
        );
        expect(gap, `${front.name} at ${x}, ${z} · aspect ${aspect}`).toBeGreaterThan(0.025);
      }
    }
  }
}

function target(key: keyof typeof addresses) {
  const place = searchPlaces(addresses[key], "").find((result) => result.key === key);
  if (!place) throw new Error("Missing walk destination " + addresses[key]);
  return walkTarget(place);
}

test("Fengting's five porch numbers and the east-wing reference face their own walk stops", () => {
  const { scene, game } = district();
  expect(fengtingSignSites).toHaveLength(Object.keys(addresses).length);
  for (const site of fengtingSignSites) {
    const { front } = site;
    const key = front.key as keyof typeof addresses;
    expect(front.name).toBe(addresses[key]);
    expect(game.solid(...front.walk, 0.34)).toBe(false);
    expect(fengtingFrontAt(...front.walk)?.key).toBe(key);
    expect(districtFronts.at(...front.walk)).toBe(key);
    const destination = target(key);
    const [x, z] = front.look;
    expect([destination.x, destination.z]).toEqual(front.walk);
    expect(destination.entrance).toEqual({ x, z });
    const reference = key === districtFronts.directionOnly;
    const sign = scene.getObjectByName(front.name + (reference ? " · 方向参考" : " · 门牌"))!;
    expect(sign.position.x).toBeCloseTo(front.x + site.depth * Math.sin(front.yaw), 5);
    expect(sign.position.z).toBeCloseTo(front.z + site.depth * Math.cos(front.yaw), 5);
    const yaw = Math.atan2(x - destination.x, destination.z - z);
    expect(game.walkTo(destination, yaw, front.pitch)).toBe(true);
    framesSign(game, site);
  }
  expect(districtFronts.hint("b390919")).toContain("独立入口待核");
  expect(scene.getObjectByName("丰庭6 · 门牌")).toBeUndefined();
});

test("the canopy numbers clear the walker at recorded stopping points", () => {
  const { game } = district();
  const stops = [
    ["b390924", -579.274886, -501.847059], // Browser replay from the east wing.
    ["b390924", -580.4, -502.79],
    ["b390911", -560.99, -485.82],
    ["b390917", -611.33, -518.71],
    ["b390926", -598.25, -549.85],
  ] as const;
  for (const [key, x, z] of stops) {
    const sign = fengtingSignSites.find(({ front }) => front.key === key)!;
    const [u, v] = sign.front.look;
    expect(game.walkTo({ x, z }, Math.atan2(u - x, z - v), sign.front.pitch)).toBe(true);
    expect(distance(game.player, { x, z })).toBeLessThan(0.001);
    framesSign(game, sign, true);
  }
});

test("the Fengting 5 number remains in view from both sides of the lane", () => {
  const { game } = district();
  const to = target("b390926");
  const sign = fengtingSignSites.find(({ front }) => front.key === to.key)!;
  for (const from of [target("b390917"), target("b390924")]) {
    expect(game.walkTo(from, 0)).toBe(true);
    const relocations = game.relocations;
    game.manualView = 0;
    const guide = new WalkingGuide(game, to, true);
    for (let i = 0; i < 600 && guide.state === "planning"; i++) guide.update();
    expect(guide.state).toBe("ready");
    guide.toggleFollow();
    for (let i = 0; i < 1800 && guide.following && distance(game.player, to) >= 0.4; i++) {
      const input = guide.steer(0, 1, dt, false);
      game.tick(dt, input?.x ?? 0, input?.y ?? 1, false, false);
      guide.update();
    }
    expect(guide.following).toBe(true);
    expect(distance(game.player, to)).toBeLessThan(0.4);
    guide.dispose();
    game.faceArrival(to.entrance!, 0, to.pitch!);
    for (let i = 0; i < 180; i++) game.tick(dt, 0, 0, false, false);
    expect(game.relocations).toBe(relocations);
    expect(distance(game.player, to)).toBeLessThan(0.65);
    expect(districtFronts.at(game.player.x, game.player.z)).toBe(to.key);
    framesSign(game, sign, true);
  }
}, 15000);
