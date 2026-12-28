import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { arrivalFraming } from "../src/pages/home/atlas";
import { campusPlaces, walkStart } from "../src/pages/home/campus-index";
import { angleDiff, distance, Game } from "../src/pages/home/game";
import {
  haiyunAcademicAddress,
  haiyunAcademicLocation,
  haiyunAcademicTarget,
} from "../src/pages/home/haiyun-academic-address";
import { worldSections } from "../src/pages/home/scenery";
import { WalkingGuide } from "../src/pages/home/walking-route";

const routes = [
  { key: "b390018", code: "091", x: 908.82, z: 436.56, floor: 2, doorRise: 1.5 },
  { key: "b390022", code: "093", x: 821.62, z: 473.05, doorRise: 1.7 },
  { key: "b390031", code: "096", x: 845.94, z: 425.65, doorRise: 0.8 },
  { key: "b390027", code: "094", x: 771.73, z: 370.67, doorRise: -0.8 },
  { key: "b390029", code: "095", x: 746.65, z: 426.35 },
  { key: "p1585150", code: "C309", x: 959.67, z: -520.18 },
  { key: "p396366", code: "C311", x: 847.6, z: 486.6 },
] as const;

const dt = 1 / 60;
const record = (key: string) => campusPlaces.find((place) => place.key === key)!;

function campus(high: boolean) {
  const game = new Game();
  const context = new Proxy(
    {
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      measureText: () => ({ width: 1 }),
    },
    { get: (value, key) => Reflect.get(value, key) ?? (() => {}) },
  );
  const canvas = { getContext: () => context } as unknown as HTMLCanvasElement;
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    value: { createElement: () => canvas },
    configurable: true,
  });
  try {
    for (const _ of worldSections(new Scene(), game, high, new CanvasTexture(canvas))) {
      // Populate the real game terrain, stairs, trees and collision index.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

test("academic addresses retain their records and describe an exterior walk", () => {
  for (const { key, code } of routes) {
    const place = record(key);
    const address = haiyunAcademicAddress(place)!;
    const target = haiyunAcademicTarget(place)!;
    expect([address.key, address.name, address.x, address.z, address.origin]).toEqual([
      place.key,
      place.name,
      place.x,
      place.z,
      place.origin,
    ]);
    expect(address.aliases).toContain(code);
    expect(address.access?.label).toContain("楼外");
    expect([target.x, target.z]).toEqual(address.walk);
    expect(target.floor).toBeUndefined();
    expect(haiyunAcademicAddress(address)).toEqual(address);
    if (code.startsWith("C")) {
      expect(address.noStamp).toBe(true);
      expect(target.reference).toMatchObject({ hideStamp: true });
      expect(target.reference?.hostKey).toBeUndefined();
      expect(target.entrance).toBeUndefined();
    }
  }
  expect(haiyunAcademicTarget(record("b390021"))).toBeUndefined();
  expect(haiyunAcademicAddress(record("b390021"))).toBeUndefined();
});

test("physics porch and upper steps use the same bounded exterior location", () => {
  for (const [x, z] of [
    [763.5, 366.94],
    [762.5, 364.65],
    [767.04, 362.96],
    [763.41, 358.14],
  ]) {
    expect(haiyunAcademicLocation(x!, z!)?.name).toBe("物理机电航空大楼");
  }
  for (const [x, z] of [
    [763.5, 374],
    [753, 362],
    [908.82, 436.56],
    [861.64, 491.03],
  ]) {
    expect(haiyunAcademicLocation(x!, z!)).toBeUndefined();
  }
});

for (const high of [false, true]) {
  test(`each exterior walk is reachable and faces its feature · high=${high}`, () => {
    const game = campus(high);
    for (const route of routes) {
      const { key } = route;
      const place = record(key);
      const target = haiyunAcademicTarget(place)!;
      const look = target.entrance ?? target.lookAt!;
      const floor = "floor" in route ? route.floor : undefined;
      expect(game.teleport(route, 0, 0, floor), key).toBe(true);
      expect(distance(game.player, route), key).toBeLessThan(0.01);
      if (floor) expect(game.footSupport?.floor).toBe(floor);
      expect(game.solid(target.x, target.z, 0.33), key).toBe(false);

      const relocations = game.relocations;
      const guide = new WalkingGuide(game, target, true);
      try {
        for (let i = 0; i < 1400 && guide.state === "planning"; i++) guide.update();
        expect(guide.state, key).toBe("ready");
        guide.toggleFollow();
        for (let i = 0; i < 4200 && guide.following && distance(game.player, target) > 0.4; i++) {
          const control = guide.steer(0, 1, dt, false);
          game.tick(dt, control?.x ?? 0, control?.y ?? 1, false, false);
          if (i % 5 === 0) guide.update();
        }
      } finally {
        guide.dispose();
      }
      expect(distance(game.player, target), key).toBeLessThan(0.4);
      expect(game.relocations, key).toBe(relocations);
      expect(game.footSupport?.floor ?? 0, key).toBe(0);

      game.firstPerson = true;
      const frame = arrivalFraming(key, true, target.pitch);
      game.faceArrival(look, frame.offset, frame.pitch!);
      for (let i = 0; i < 120; i++) game.tick(dt, 0, 0, false, false);
      const desiredYaw = Math.atan2(look.x - game.player.x, game.player.z - look.z);
      expect(Math.abs(angleDiff(game.view, desiredYaw)), key).toBeLessThan(0.12);

      if (!("doorRise" in route)) continue;
      const start = walkStart(haiyunAcademicAddress(place)!);
      expect(distance(game.teleportLanding(start, start.yaw)!, start), key).toBeLessThan(0.01);
      const initialHeight = game.height;
      for (let i = 0; i < 360 && distance(game.player, look) > 0.25; i++)
        game.tick(dt, 0, 1, false, false);
      expect(distance(game.player, look), key).toBeLessThan(0.25);
      expect(game.height - initialHeight, key).toBeGreaterThan(route.doorRise);

      // Forward input can slide sideways along a closed facade.
      const dx = look.x - start.x;
      const dz = look.z - start.z;
      const length = Math.hypot(dx, dz);
      for (let i = 0; i < 180; i++) game.tick(dt, 0, 1, false, false);
      const throughDoor = ((game.player.x - look.x) * dx + (game.player.z - look.z) * dz) / length;
      expect(throughDoor, key).toBeLessThan(0.2);
      expect(game.relocations, key).toBe(relocations);
    }
  });
}
