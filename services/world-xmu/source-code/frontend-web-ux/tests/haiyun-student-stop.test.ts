import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import {
  haiyunStudentApproach,
  haiyunStudentArrival,
  haiyunStudentGate,
  haiyunStudentIndex,
  haiyunStudentKey,
  stops,
} from "../../backend-service/landmarks";
import { isSaveData } from "../../backend-service/save";
import { travelTarget } from "../src/pages/home/atlas";
import { directoryPlaces, walkTarget } from "../src/pages/home/campus-index";
import { apartmentGate, northGate, westGate } from "../src/pages/home/east-plan";
import { distance, Game, type Point } from "../src/pages/home/game";
import { haiyunStudentStop, haiyunStudentWalk } from "../src/pages/home/haiyun-student-stop";
import { worldSections } from "../src/pages/home/scenery";
import { WalkingGuide } from "../src/pages/home/walking-route";

const formerPin = { x: 891, z: -226 };
const reviewerPose = { x: 887.27, z: -219.85, yaw: -18.22 };
const eastRoad = { x: 866.45, z: -192.45 };
const housingGateStreet = { x: 900.73, z: -246.84 };
const dt = 1 / 60;

function gateLocal(across: number, front: number) {
  const { x, z, yaw } = apartmentGate;
  return {
    x: x + across * Math.cos(yaw) + front * Math.sin(yaw),
    z: z - across * Math.sin(yaw) + front * Math.cos(yaw),
  };
}

function put(game: Game, p: Point, yaw = haiyunStudentWalk[2]) {
  game.player = { ...p, yaw };
  game.view = yaw;
  game.speed = game.manualView = 0;
}

test("student stop keeps index 17 and shares the official main-gate safe approach", () => {
  const gateEntry = directoryPlaces.find(({ key }) => key === "b392915")!;
  expect(stops).toHaveLength(20);
  expect(haiyunStudentIndex).toBe(17);
  expect(haiyunStudentKey).toBe("stop-17");
  expect(haiyunStudentGate).toEqual(apartmentGate);
  expect(haiyunStudentArrival).toEqual(gateLocal(0, 4));
  expect(stops[17]).toMatchObject({ ...haiyunStudentArrival, name: "厦大学生公寓" });
  expect(walkTarget(gateEntry, true)).toMatchObject(haiyunStudentArrival);
  expect(travelTarget(new Game(), stops[17]!, 17)).toMatchObject({
    ...haiyunStudentArrival,
    yaw: -apartmentGate.yaw,
    freePin: false,
  });
  expect(haiyunStudentStop).toMatchObject({
    ...haiyunStudentArrival,
    entrance: { x: apartmentGate.x, z: apartmentGate.z },
    key: haiyunStudentKey,
  });
  expect(haiyunStudentWalk.slice(0, 3)).toEqual([
    haiyunStudentArrival.x,
    haiyunStudentArrival.z,
    -apartmentGate.yaw,
  ]);
  expect(distance(haiyunStudentArrival, formerPin)).toBeGreaterThan(320);
});

test("arrival uses the narrow exterior apron and skips unrelated roads or entrances", () => {
  const game = new Game();
  for (const p of [
    reviewerPose,
    formerPin,
    northGate,
    housingGateStreet,
    westGate,
    eastRoad,
    gateLocal(0, -3),
    gateLocal(0, 0),
    gateLocal(0, 10),
    gateLocal(5, 4),
  ]) {
    expect(haiyunStudentApproach(p.x, p.z), JSON.stringify(p)).toBe(false);
    put(game, p);
    expect(game.atLandmark(17)).toBe(false);
    expect(game.tick(dt, 0, 0, false, false)).not.toBe(17);
  }
  expect(game.visited.has(17)).toBe(false);
  put(game, haiyunStudentArrival);
  expect(game.landmarkDistance(17)).toBe(0);
  expect(haiyunStudentApproach(game.player.x, game.player.z)).toBe(true);
  expect(game.atLandmark(17)).toBe(true);
  expect(game.tick(dt, 0, 0, false, false)).toBe(17);
  expect(game.tick(dt, 0, 0, false, false)).not.toBe(17);
  expect([...game.visited]).toContain(17);
});

test("a legacy v1 visit survives without a duplicate and vehicles cannot trigger the exterior", () => {
  const previous = new Game().snapshot();
  const legacy = { ...previous, player: reviewerPose, visited: [16, 17, 18] };
  const game = new Game();
  expect(isSaveData(legacy)).toBe(true);
  game.restore(legacy);
  expect(game.snapshot().visited).toEqual([16, 17, 18]);
  put(game, haiyunStudentArrival);
  expect(game.tick(dt, 0, 0, false, false)).not.toBe(17);

  const unvisited = new Game();
  put(unvisited, haiyunStudentArrival);
  unvisited.car = { ...unvisited.player };
  unvisited.driving = true;
  expect(unvisited.landmarkDistance(17)).toBe(0);
  expect(unvisited.atLandmark(17)).toBe(false);
  expect(unvisited.tick(dt, 0, 0, false, false)).not.toBe(17);
  expect(unvisited.visited.has(17)).toBe(false);
});

function loadWalkingDistrict() {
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
    for (const _ of worldSections(new Scene(), game, false, new CanvasTexture(canvas))) {
      // Load the same walking surfaces, gatehouse and collision index as gameplay.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

test("walking from the east exit and staff gate reaches the student gate on the ground", () => {
  const game = loadWalkingDistrict();
  for (const [name, from] of [
    ["tunnel road", eastRoad],
    ["staff gate", housingGateStreet],
  ] as const) {
    put(game, from);
    game.visited.delete(17);
    const relocations = game.relocations;
    const guide = new WalkingGuide(game, haiyunStudentStop, true);
    try {
      for (let i = 0; i < 1400 && guide.state === "planning"; i++) guide.update();
      expect(guide.state, name).toBe("ready");
      const straight = distance(from, haiyunStudentStop);
      const planned = guide.remaining!;
      expect(planned, name).toBeGreaterThanOrEqual(straight);
      expect(planned, name).toBeLessThan(straight + 180);
      guide.toggleFollow();
      let firstDiscoveryDistance: number | undefined;
      for (
        let i = 0;
        i < 5200 && guide.following && distance(game.player, haiyunStudentStop) > 0.31;
        i++
      ) {
        const input = guide.steer(0, 1, dt, true);
        const discovered = game.tick(dt, input?.x ?? 0, input?.y ?? 1, true, false);
        if (discovered === 17) {
          expect(firstDiscoveryDistance).toBeUndefined();
          firstDiscoveryDistance = game.landmarkDistance(17);
        }
        if (i % 3 === 0) guide.update();
        if (!game.walkingOnGround || game.underground)
          throw new Error(name + " left the outdoor ground route");
      }
      for (let i = 0; i < 80; i++) game.tick(dt, 0, 0, false, false);
      expect(game.relocations, name).toBe(relocations);
      expect(game.landmarkDistance(17), name).toBeLessThan(0.9);
      expect(game.solid(game.player.x, game.player.z, 0.34), name).toBe(false);
      expect(firstDiscoveryDistance, name).toBeLessThan(5);
      expect(game.visited.has(17), name).toBe(true);
    } finally {
      guide.dispose();
    }
  }
});
