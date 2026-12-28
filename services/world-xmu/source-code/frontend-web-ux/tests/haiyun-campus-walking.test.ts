import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import { teachingGate } from "../src/pages/home/east-plan";
import { distance, Game, type Point } from "../src/pages/home/game";
import { worldSections } from "../src/pages/home/scenery";
import { transitNetwork } from "../src/pages/home/transit-path";
import { furniture, platformBase } from "../src/pages/home/transit-platform";
import { WalkingGuide } from "../src/pages/home/walking-route";
import type { WalkPoint } from "../src/pages/home/walking-exit";

const classroom = { x: 908.82, z: 436.56, floor: 2, name: "202" } as const;
const exteriorTread = { x: 903.79, z: 451.35 };
const checkingDepths = [13, 16, 19];
const stripeHalfWidth = 2.735;
const simStep = 1 / 60;
const cos = Math.cos(teachingGate.yaw);
const sin = Math.sin(teachingGate.yaw);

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
      // Load the live gate, stairs and upper floors.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  const { stops } = transitNetwork();
  const aprons = [stops.get("zeng")!, stops.get("zengBack")!].map((stop) => {
    game.obstacles.push(...furniture(stop));
    return { stop, ...platformBase(stop) };
  });
  game.kerbHeight = (x, z) => {
    for (const { stop, y, slope } of aprons) {
      const dx = x - stop.x;
      const dz = z - stop.z;
      const across = dx * stop.dx + dz * stop.dz;
      const out = dz * stop.dx - dx * stop.dz;
      if (Math.abs(across) <= 4.19 && Math.abs(out) <= 1.28) return y + slope * across;
    }
  };
  return game;
}

function gateAxes({ x, z }: Point) {
  const dx = x - teachingGate.x;
  const dz = z - teachingGate.z;
  return { across: dx * cos - dz * sin, out: dx * sin + dz * cos };
}

function place(query: string, key: string) {
  const result = searchPlaces(query, "").find((item) => item.key === key);
  if (!result) throw new Error("Missing directory target " + key);
  return walkTarget(result);
}

function follow(game: Game, to: WalkPoint, frame: number, crossRoad: boolean) {
  const guide = new WalkingGuide(game, to, true);
  const limits = checkingDepths.map(() => [] as number[]);
  const floors = new Set([game.footSupport?.floor ?? 0]);
  try {
    for (let i = 0; i < 600 && guide.state === "planning"; i++) guide.update();
    expect(guide.state).toBe("ready");
    guide.toggleFollow();
    for (let elapsed = 0; elapsed < 95 && distance(game.player, to) > 0.24; elapsed += frame) {
      const before = gateAxes(game.player);
      const input = guide.steer(0, 1, frame, false);
      if (!guide.following || guide.replanning)
        throw new Error("Route interrupted at " + game.player.x + ", " + game.player.z);
      for (let remaining = frame; remaining > 1e-8; remaining -= simStep)
        game.tick(Math.min(remaining, simStep), input?.x ?? 0, input?.y ?? 1, false, false);
      guide.update();
      if (!game.walkingOnGround) throw new Error("Player stopped walking");
      const after = gateAxes(game.player);
      floors.add(game.footSupport?.floor ?? 0);
      for (const [index, out] of checkingDepths.entries()) {
        if (before.out < out === after.out < out) continue;
        const t = (out - before.out) / (after.out - before.out);
        limits[index]!.push(before.across + t * (after.across - before.across));
      }
    }
  } finally {
    guide.dispose();
  }
  expect(distance(game.player, to)).toBeLessThan(0.24);
  if (to.floor) expect(game.footSupport?.floor).toBe(to.floor);
  for (const widths of limits) {
    expect(widths).toHaveLength(crossRoad ? 1 : 0);
    if (crossRoad) expect(Math.abs(widths[0]!)).toBeLessThan(stripeHalfWidth);
  }
  return [...floors];
}

function takeFirstStair(game: Game) {
  for (let i = 0; i < 600 && distance(game.player, exteriorTread) > 0.12; i++) {
    game.view = Math.atan2(exteriorTread.x - game.player.x, game.player.z - exteriorTread.z);
    game.tick(simStep, 0, 1, false, false);
  }
  expect(distance(game.player, exteriorTread)).toBeLessThan(0.12);
  expect(game.footSupport?.floor).toBe(0);
  expect(game.footSupport!.deck.count).toBeGreaterThan(0);
}

for (const high of [false, true]) {
  test(`Haiyun station, gate and teaching stairs share a continuous walk · high=${high}`, () => {
    const game = district(high);
    const frame = high ? simStep : 1 / 24;
    const station = place("曾厝垵西路站", "p389913");
    const gate = place("海韵园校门", "b392913");
    const building = place("海韵教学楼", "b390021");
    expect(game.walkTo(station, 0)).toBe(true);
    const relocations = game.relocations;

    follow(game, building, frame, true);
    takeFirstStair(game);
    expect(follow(game, classroom, frame, false)).toEqual([0, 1, 2]);
    expect(follow(game, station, frame, true)).toEqual([2, 1, 0]);

    follow(game, gate, frame, true);
    follow(game, building, frame, false);
    takeFirstStair(game);
    expect(follow(game, classroom, frame, false)).toEqual([0, 1, 2]);
    expect(follow(game, gate, frame, false)).toEqual([2, 1, 0]);
    follow(game, station, frame, true);
    expect(game.relocations).toBe(relocations);
  });
}
