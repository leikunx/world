import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { haiyunStudentApproach } from "../../backend-service/landmarks";
import { searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import { apartmentHall, northGate, westGate } from "../src/pages/home/east-plan";
import { angleDiff, distance, Game, type Point, type WalkTarget } from "../src/pages/home/game";
import { gatePoint } from "../src/pages/home/gates";
import { haiyunStudentStop } from "../src/pages/home/haiyun-student-stop";
import { crossesRoad } from "../src/pages/home/paving";
import { worldSections } from "../src/pages/home/scenery";
import { walkClear, WalkingGuide } from "../src/pages/home/walking-route";

const northGateExit = { x: 901, z: -250.56 };
const northGateInside = { x: 900.31, z: -259.79 };
const northApron = gatePoint(northGate, -4.2, 4);
const westCourtApproach = gatePoint(westGate, 0, -8);
const schoolArrival = { x: 1121.73, z: -285.12 };
const rackStall = { x: 1118.97, z: -277.89 };
const westTarget = {
  ...gatePoint(westGate, 0, 2.5),
  name: "海韵学生公寓西门",
  entrance: westGate,
  pitch: -0.06,
} satisfies WalkTarget;
const rack = gatePoint(apartmentHall, -11.62, 12.78);
const simStep = 1 / 60;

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
      // Register the gameplay collision geometry, including the teaching court's racks.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function heading(from: Point, to: Point) {
  return Math.atan2(to.x - from.x, from.z - to.z);
}

function rackAxes(point: Point) {
  const dx = point.x - rack.x;
  const dz = point.z - rack.z;
  const cos = Math.cos(apartmentHall.yaw);
  const sin = Math.sin(apartmentHall.yaw);
  return { across: dx * cos - dz * sin, forward: dx * sin + dz * cos };
}

function follow(game: Game, from: Point, to: WalkTarget, frame: number, sprint = true) {
  const yaw = heading(from, to);
  game.player = { ...from, yaw };
  game.view = yaw;
  game.speed = game.manualView = 0;
  const relocations = game.relocations;
  const guide = new WalkingGuide(game, to, true);
  try {
    for (let i = 0; i < 1200 && guide.state === "planning"; i++) guide.update();
    expect(guide.state).toBe("ready");
    const planned = guide.remaining!;
    guide.toggleFollow();
    let east = false;
    let west = false;
    for (let elapsed = 0; elapsed < 65 && distance(game.player, to) > 0.22; elapsed += frame) {
      const before = { ...game.player };
      const input = guide.steer(0, 1, frame, false);
      if (!guide.following || guide.replanning)
        throw new Error(`Route interrupted at ${before.x}, ${before.z}`);
      for (let left = frame; left > 1e-8; left -= simStep)
        game.tick(Math.min(left, simStep), input?.x ?? 0, input?.y ?? 1, sprint, false);
      guide.update();
      const { x, z } = game.player;
      if (!game.walkingOnGround || game.footSupport?.floor || game.solid(x, z, 0.338))
        throw new Error(`Route left clear outdoor ground at ${x}, ${z}`);
      if (distance(before, game.player) < 0.001) throw new Error(`Route stalled at ${x}, ${z}`);
      const { across, forward } = rackAxes(game.player);
      if (Math.abs(forward) < 0.6) {
        east ||= across > 4.3 && across < 9;
        west ||= across < -4.3 && across > -9;
      }
    }
    expect(distance(game.player, to)).toBeLessThan(0.22);
    expect(game.relocations).toBe(relocations);
    if (to.entrance)
      expect(Math.abs(angleDiff(game.view, heading(game.player, to.entrance)))).toBeLessThan(0.2);
    return { planned, east, west };
  } finally {
    guide.dispose();
  }
}

for (const high of [false, true]) {
  test(`Haiyun north gate and teaching court reach the student west gate · high=${high}`, () => {
    const game = district(high);
    const frame = high ? simStep : 1 / 24;
    expect(game.solid(westTarget.x, westTarget.z, 0.72)).toBe(false);
    expect(!!crossesRoad(westTarget.x, westTarget.z, -1, 0.34)).toBe(false);
    expect(!!crossesRoad(northApron.x, northApron.z, -1, 0.34)).toBe(false);
    expect(walkClear(game, westCourtApproach, westTarget, true)).toBe(true);
    expect(walkClear(game, westTarget, westCourtApproach, true)).toBe(true);
    const north = follow(game, northGateExit, westTarget, frame);
    expect(north.planned).toBeLessThan(255);
    expect(follow(game, northGateInside, westTarget, frame).planned).toBeLessThan(270);
    expect(follow(game, northApron, westTarget, frame).planned).toBeLessThan(255);

    expect(game.solid(rack.x, rack.z, 0.34)).toBe(true);
    expect(walkClear(game, schoolArrival, { x: 1119, z: -257 }, true)).toBe(false);
    const school = follow(game, schoolArrival, westTarget, frame, false);
    expect(school.planned).toBeLessThan(72);
    expect(school.east).toBe(true);
    const restarted = follow(game, rackStall, westTarget, frame);
    expect(restarted.planned).toBeLessThan(80);
    expect(restarted.east || restarted.west).toBe(true);
  });

  test(`the separate main student entrance shares stop 17's clear public approach · high=${high}`, () => {
    const game = district(high);
    const place = searchPlaces("海韵学生公寓大门", "").find(({ key }) => key === "b392915");
    if (!place) throw new Error("Missing the main student entrance");
    expect(distance(walkTarget(place), haiyunStudentStop)).toBeLessThan(0.001);
    expect(game.solid(haiyunStudentStop.x, haiyunStudentStop.z, 0.72)).toBe(false);
    const student = follow(game, schoolArrival, haiyunStudentStop, high ? simStep : 1 / 24);
    expect(student.planned).toBeLessThan(135);
    expect(haiyunStudentApproach(game.player.x, game.player.z)).toBe(true);
  });
}
