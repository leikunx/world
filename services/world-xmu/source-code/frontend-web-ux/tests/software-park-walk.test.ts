import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import { Game, distance, type Point, type WalkTarget } from "../src/pages/home/game";
import { worldSections } from "../src/pages/home/scenery";
import { softwareArcade, softwareArcadePoint } from "../src/pages/home/software-arcade";
import { softwareParkArcade, softwareParkWestGate } from "../src/pages/home/software-park-walk";
import { transitNetwork } from "../src/pages/home/transit-path";
import { furniture, platformBase } from "../src/pages/home/transit-platform";
import { WalkingGuide, walkClear } from "../src/pages/home/walking-route";

const simulationStep = 1 / 60;
const gate = { x: 987.9, z: 477.9, yaw: -Math.PI / 2 - 0.11 };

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
      // Register the generated buildings, trees and walk surfaces.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }

  const { stops } = transitNetwork();
  const aprons = (["zeng", "zengBack"] as const).map((key) => {
    const stop = stops.get(key)!;
    game.obstacles.push(...furniture(stop));
    return { stop, ...platformBase(stop) };
  });
  game.kerbHeight = (x, z) => {
    for (const { stop, y, slope } of aprons) {
      const dx = x - stop.x;
      const dz = z - stop.z;
      const u = dx * stop.dx + dz * stop.dz;
      const v = dz * stop.dx - dx * stop.dz;
      if (Math.abs(u) <= 4.19 && Math.abs(v) <= 1.28) return y + slope * u;
    }
  };
  return game;
}

function onLine(from: Point, to: Point, frame: Point & { yaw: number }, v: number) {
  const cos = Math.cos(frame.yaw);
  const sin = Math.sin(frame.yaw);
  const a = (from.x - frame.x) * sin + (from.z - frame.z) * cos;
  const b = (to.x - frame.x) * sin + (to.z - frame.z) * cos;
  if (a > v === b > v) return;
  const t = (v - a) / (b - a);
  const x = from.x + (to.x - from.x) * t;
  const z = from.z + (to.z - from.z) * t;
  return (x - frame.x) * cos - (z - frame.z) * sin;
}

function follow(game: Game, to: WalkTarget, frame: number, sprint: boolean) {
  const relocations = game.relocations;
  const guide = new WalkingGuide(game, to, true);
  try {
    for (let i = 0; i < 600 && guide.state === "planning"; i++) guide.update();
    expect(guide.state).toBe("ready");
    guide.toggleFollow();
    let throughGate = false;
    let throughBay = false;
    for (let elapsed = 0; elapsed < 70 && distance(game.player, to) > 0.22; elapsed += frame) {
      const before = { ...game.player };
      const input = guide.steer(0, 1, frame, false);
      if (!guide.following || guide.replanning)
        throw new Error(`Route interrupted on the way to ${to.name} at ${before.x}, ${before.z}`);
      for (let left = frame; left > 1e-8; left -= simulationStep)
        game.tick(Math.min(left, simulationStep), input?.x ?? 0, input?.y ?? 1, sprint, false);
      guide.update();
      const { x, z } = game.player;
      if (!game.walkingOnGround || game.footSupport?.floor || game.solid(x, z, 0.32))
        throw new Error(`Route to ${to.name} left clear ground at ${x}, ${z}`);
      const gateU = onLine(before, game.player, gate, 0);
      if (gateU !== undefined && gateU >= -5.5 && gateU < 4.6) throughGate = true;
      const bayU = onLine(before, game.player, softwareArcade, 43.15);
      if (bayU !== undefined && bayU > 6.3 && bayU < 9.9) throughBay = true;
    }
    expect(distance(game.player, to)).toBeLessThan(0.22);
    expect(game.relocations).toBe(relocations);
    return { throughGate, throughBay };
  } finally {
    guide.dispose();
  }
}

for (const high of [false, true]) {
  test(`software park west gate and covered bay are walkable both ways · high=${high}`, () => {
    const game = district(high);
    const stationPlace = searchPlaces("曾厝垵西路站", "").find(({ key }) => key === "p389913");
    if (!stationPlace) throw new Error("Missing the station directory entry");
    const station = walkTarget(stationPlace);
    const frame = high ? simulationStep : 1 / 24;
    const sprint = high;
    expect(game.walkTo(station, Math.PI)).toBe(true);
    expect(distance(game.player, station)).toBeLessThan(0.01);

    expect(follow(game, softwareParkWestGate, frame, sprint).throughGate).toBe(true);
    expect(follow(game, softwareParkArcade, frame, sprint).throughBay).toBe(true);
    const [x, z] = softwareArcadePoint(8.3, 38.8);
    expect(walkClear(game, game.player, { x, z }, true)).toBe(false);
    expect(follow(game, softwareParkWestGate, frame, sprint).throughBay).toBe(true);
    expect(follow(game, station, frame, sprint).throughGate).toBe(true);

    const passage = { throughGate: true, throughBay: true };
    expect(follow(game, softwareParkArcade, frame, sprint)).toEqual(passage);
    expect(follow(game, station, frame, sprint)).toEqual(passage);
  });
}
