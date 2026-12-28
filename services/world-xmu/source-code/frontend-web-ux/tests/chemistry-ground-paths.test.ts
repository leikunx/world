import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import { hallLinkEnd, hallLocal, hallPoint, hallStairs } from "../src/pages/home/chemistry-plan";
import { distance, Game, type Point } from "../src/pages/home/game";
import { worldSections } from "../src/pages/home/scenery";
import { walkClear, WalkingGuide } from "../src/pages/home/walking-route";

const underpassWest = { x: -1057.91, z: -414.2 };
const underpassEast = { x: -1032.47, z: -407.37 };
const qunxianSide = { x: -996.1, z: -327.79 };
const dt = 1 / 60;

function district(high: boolean) {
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
      // Register the actual façades, stairs, piers and exterior walking surfaces.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function destination(query: string, key: string) {
  const place = searchPlaces(query, "").find((result) => result.key === key);
  if (!place) throw new Error(`Missing ${query} (${key})`);
  return walkTarget(place);
}

const chemistry = destination("化学楼", "b382394");
const lu = destination("卢嘉锡楼", "b382392");
const hall = destination("化学报告厅", "b387933");
const taiwan = destination("台湾研究院", "b388347");

function follow(game: Game, from: Point, to: Point, steady: boolean) {
  const yaw = Math.atan2(to.x - from.x, from.z - to.z);
  game.player = { x: from.x, z: from.z, yaw };
  game.view = yaw;
  game.speed = game.manualView = 0;
  const relocations = game.relocations;
  const guide = new WalkingGuide(game, to, true);
  try {
    for (let i = 0; i < 1200 && guide.state === "planning"; i++) guide.update();
    expect(guide.state).toBe("ready");
    const planned = guide.remaining!;
    guide.toggleFollow();
    let throughSlot = false;
    let belowLink = false;
    let southEdge = -Infinity;
    let heldView = game.view;
    for (let i = 0; i < 3600 && guide.following && distance(game.player, to) > 0.21; i++) {
      if (i === 96) {
        game.view += 0.8;
        game.manualView = 1.8;
        guide.holdLook(0, 1);
        heldView = game.view;
      }
      const input = guide.steer(0, 1, dt, steady);
      game.tick(dt, input?.x ?? 0, input?.y ?? 1, false, false);
      if (i % 3 === 0) guide.update();
      if (i === 141) {
        expect(guide.following).toBe(true);
        expect(game.view).toBe(heldView);
      }
      const { x, z } = game.player;
      if (!game.walkingOnGround || game.footSupport?.floor || game.solid(x, z, 0.338)) {
        throw new Error(`Invalid street-level contact at ${x}, ${z}`);
      }
      if (Math.abs(x + 1093.05) < 0.9 && Math.abs(z + 440) < 1) throughSlot = true;
      const { u, v } = hallLocal(x, z);
      if (u > 21 && u < 26 && v > 0.6 && v < 2.4) belowLink = true;
      southEdge = Math.max(southEdge, z);
    }
    for (let i = 0; i < 80; i++) game.tick(dt, 0, 0, false, false);
    expect(distance(game.player, to)).toBeLessThan(0.25);
    expect(game.relocations).toBe(relocations);
    return { planned, throughSlot, belowLink, southEdge };
  } finally {
    guide.dispose();
  }
}

for (const high of [false, true]) {
  test(`the chemistry route uses the open building gap at street level · high=${high}`, () => {
    const game = district(high);
    expect(walkClear(game, underpassWest, chemistry, true)).toBe(false);
    const endOfLink = hallPoint(hallLinkEnd - 0.9, hallStairs.landingFront / 2);
    expect(walkClear(game, { ...endOfLink, floor: 2 }, chemistry, true)).toBe(false);
    for (const steady of [false, true]) {
      for (const [from, to] of [
        [underpassWest, chemistry],
        [chemistry, underpassWest],
      ] as const) {
        const route = follow(game, from, to, steady);
        expect(route.planned).toBeLessThan(125);
        expect(route.throughSlot).toBe(true);
      }
    }
    const across = follow(game, underpassEast, underpassWest, true);
    expect(across.planned).toBeLessThan(28);
    expect(across.belowLink).toBe(true);
  });

  test(`the northern forecourt and Taiwan Institute paths reach their entrances · high=${high}`, () => {
    const game = district(high);
    for (const steady of [false, true]) {
      const forecourt = follow(game, chemistry, lu, steady);
      expect(forecourt.planned).toBeLessThan(76);
      expect(forecourt.southEdge).toBeLessThan(-456);
      for (const start of [taiwan, qunxianSide]) {
        const stairs = follow(game, start, hall, steady);
        expect(stairs.planned).toBeGreaterThan(distance(start, hall) - 0.01);
        expect(stairs.planned).toBeLessThan(75);
      }
    }
  });
}

for (const high of [false, true]) {
  test(`walking into the closed glass from an off-centre arrival stops at the door · high=${high}`, () => {
    const game = district(high);
    for (const entry of [chemistry, lu]) {
      const door = entry.entrance!;
      for (const side of [-0.39, 0.39]) {
        const start = { x: entry.x + side, z: entry.z };
        const yaw = Math.atan2(door.x - start.x, start.z - door.z);
        expect(game.walkTo(start, yaw)).toBe(true);
        const level = game.relocations;
        for (let i = 0; i < 215; i++) game.tick(dt, 0, 1, false, false);
        const first = { ...game.player };
        for (let i = 0; i < 100; i++) game.tick(dt, 0, 1, false, false);
        expect(distance(game.player, first)).toBeLessThan(0.08);
        expect(distance(game.player, door)).toBeLessThan(0.8);
        expect(distance(game.player, door)).toBeGreaterThan(0.26);
        expect(game.speed).toBe(0);
        // Deliberate lateral input still lets visitors inspect the facade.
        for (let i = 0; i < 14; i++) game.tick(dt, side > 0 ? -1 : 1, 0, false, false);
        expect(distance(first, game.player)).toBeGreaterThan(0.4);
        expect(game.relocations).toBe(level);
      }
    }
  });
}
