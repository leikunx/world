import { expect, test } from "bun:test";
import { CanvasTexture, PerspectiveCamera, Scene, Vector3 } from "three";
import { campusPlaces, searchPlaces, walkStart, walkTarget } from "../src/pages/home/campus-index";
import { transitNetwork } from "../src/pages/home/transit-path";
import { waitingPoint } from "../src/pages/home/transit-platform";
import { teachingGate } from "../src/pages/home/east-plan";
import { stationSouthApron } from "../src/pages/home/haiyun-gate-location";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { distance, Game, type Point } from "../src/pages/home/game";
import { gatePoint } from "../src/pages/home/gates";
import {
  cutsHaiyunCampusCrossing,
  haiyunCampusCrossingPath,
  haiyunCampusGate,
  haiyunCampusGateAddress,
  haiyunCampusGateTarget,
} from "../src/pages/home/haiyun-campus-gate";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";
import { walkClear } from "../src/pages/home/walking-route";

const gate = haiyunCampusGate;
const station = walkTarget(searchPlaces("曾厝垵西路站", "交通")[0]!);
const across = gatePoint(teachingGate, 0, 23);
const curb = gatePoint(teachingGate, 0, 11);
const dt = 1 / 60;

test("the crossing and software park use the same open end as the east bus shelter", () => {
  const south = waitingPoint(transitNetwork().stops.get("zeng")!, -1).point;
  expect(distance(stationSouthApron, south)).toBeLessThan(0.001);
  const path = haiyunCampusCrossingPath(
    station,
    gate,
    (a, b) => a !== station || distance(b, across) > 0.01,
  );
  expect(path).toEqual([stationSouthApron, across, curb, gate]);
});

function loadCampus(high: boolean) {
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
      // Load the actual gate, stairs and resident side of the street.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

test("142 retains the university key and gives 293 a separate boarding destination", () => {
  const place = campusPlaces.find(({ key }) => key === gate.key)!;
  const card = haiyunCampusGateAddress(place)!;
  expect(card.key).toBe("b392913");
  expect(card.name).toBe("海韵园校门");
  expect(card.aliases).toContain("142");
  expect(card.related?.key).toBe(station.key);
  expect(haiyunCampusGateTarget(gate.key)).toEqual(gate);
  expect(haiyunCampusGateTarget(station.key!)).toBeUndefined();
  expect(station.key).toBe("p389913");
  expect(distance(walkStart(card), gate)).toBeLessThan(0.001);
  expect(distance(walkStart(card), station)).toBeGreaterThan(20);
});

test("verified crossing paths keep the strip in both directions and reject a blocked leg", () => {
  expect(haiyunCampusCrossingPath(station, gate, () => true)).toEqual([across, curb, gate]);
  expect(haiyunCampusCrossingPath(gate, station, () => true)).toEqual([curb, across, station]);
  expect(haiyunCampusCrossingPath(across, gate, () => true)).toEqual([curb, gate]);
  expect(haiyunCampusCrossingPath(station, gate, () => false)).toBeNull();
  expect(haiyunCampusCrossingPath(gate, { x: 951.5, z: 474.79 }, () => true)).toBeUndefined();
  expect(cutsHaiyunCampusCrossing(station, gate)).toBe(true);
  expect(cutsHaiyunCampusCrossing(gate, station)).toBe(true);
  expect(cutsHaiyunCampusCrossing(across, curb)).toBe(false);
  expect(cutsHaiyunCampusCrossing(gatePoint(teachingGate, 4.5, 23), curb)).toBe(true);
  const center = gatePoint(teachingGate, 0, 17);
  const northOfCrossing = gatePoint(teachingGate, 9, 23);
  expect(cutsHaiyunCampusCrossing(center, northOfCrossing)).toBe(true);
});

for (const high of [false, true]) {
  test(`the gate approach is open, faces the guardhouse and reaches the stairs · high=${high}`, () => {
    const game = loadCampus(high);
    const clear = (a: Point, b: Point, starting = false) => walkClear(game, a, b, starting);
    expect(haiyunCampusCrossingPath(station, gate, clear)).toEqual([across, curb, gate]);
    expect(haiyunCampusCrossingPath(gate, station, clear)).toEqual([curb, across, station]);
    expect(clear({ x: 963.88, z: 471.98 }, gate)).toBe(true);
    expect(clear({ x: 951.5, z: 474.79 }, gate)).toBe(true);
    const yaw = Math.atan2(gate.entrance.x - gate.x, gate.z - gate.entrance.z);
    expect(game.walkTo(gate, yaw, gate.pitch)).toBe(true);
    expect(distance(game.player, gate)).toBeLessThan(0.01);
    const relocations = game.relocations;
    const hut = gatePoint(teachingGate, 5.21, 0.23);
    const stairs = gatePoint(teachingGate, -0.6, -18.8);
    for (const aspect of [16 / 9, 9 / 16]) {
      const camera = new PerspectiveCamera(61, aspect, 0.12, 2400);
      const chase = chaseState({ matches: aspect < 1 });
      for (let i = 0; i < 30; i++) follow(game, camera, chase, dt);
      camera.updateMatrixWorld();
      for (const feature of [hut, stairs]) {
        const y = terrainHeight(feature.x, feature.z) + 2.65;
        const screen = new Vector3(feature.x, y, feature.z).project(camera);
        expect(Math.abs(screen.x)).toBeLessThan(0.97);
        expect(Math.abs(screen.y)).toBeLessThan(0.95);
        expect(Math.abs(screen.z)).toBeLessThan(1);
      }
    }
    for (let i = 0; i < 250; i++) game.tick(dt, 0, 1, false, false);
    expect(game.player.x).toBeLessThan(teachingGate.x - 4);
    expect(game.relocations).toBe(relocations);
  });
}
