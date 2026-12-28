import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { apartmentHall, westGate } from "../src/pages/home/east-plan";
import { angleDiff, distance, Game, type Point, type WalkTarget } from "../src/pages/home/game";
import { gatePoint } from "../src/pages/home/gates";
import { haiyunStudentStop } from "../src/pages/home/haiyun-student-stop";
import { worldSections } from "../src/pages/home/scenery";
import { teachingMeeting, teachingMeetingKey } from "../src/pages/home/teaching-meeting";
import { WalkingGuide } from "../src/pages/home/walking-route";

const westEntrance = {
  ...gatePoint(westGate, 0, 2.5),
  name: "海韵学生公寓西门",
  entrance: westGate,
  pitch: -0.06,
} satisfies WalkTarget;
const archMeeting = {
  ...teachingMeeting,
  name: "教学楼双塔拱下会合点",
  key: teachingMeetingKey,
} satisfies WalkTarget;
const racks = { ...gatePoint(apartmentHall, -11.62, 12.78), yaw: apartmentHall.yaw };
const routes = [
  { name: "west gate directory", from: westEntrance, to: archMeeting, gate: true, passRacks: true },
  {
    name: "reported street position",
    from: { x: 1103.47, z: -222.47 },
    to: archMeeting,
    gate: true,
    passRacks: true,
  },
  { name: "inside west gate", from: { x: 1113.27, z: -233.73 }, to: archMeeting },
  { name: "main student entrance", from: haiyunStudentStop, to: archMeeting },
  { name: "reported bicycle rack position", from: { x: 1118.97, z: -277.89 }, to: archMeeting },
  { name: "return to west gate", from: archMeeting, to: westEntrance, gate: true, passRacks: true },
];

function loadCampus(high: boolean) {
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
    for (const _ of worldSections(new Scene(), game, high, new CanvasTexture(canvas))) {
      // Load the game's collision geometry for both approaches to the arch.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function crossing(from: Point, to: Point, threshold: Point & { yaw: number }) {
  const { x, z, yaw } = threshold;
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const before = (from.x - x) * sin + (from.z - z) * cos;
  const after = (to.x - x) * sin + (to.z - z) * cos;
  if (before * after > 0 || before === after) return;
  const time = before / (before - after);
  return (from.x + (to.x - from.x) * time - x) * cos - (from.z + (to.z - from.z) * time - z) * sin;
}

function heading(from: Point, to: Point) {
  return Math.atan2(to.x - from.x, from.z - to.z);
}

for (const high of [false, true]) {
  test(`both Haiyun entrances reach the arch meeting point on foot · high=${high}`, () => {
    const game = loadCampus(high);
    const dt = 1 / 60;
    const pier = gatePoint(apartmentHall, 3.05, -0.11);
    expect(game.solid(racks.x, racks.z, 0.34)).toBe(true);
    expect(game.solid(pier.x, pier.z, 0.34)).toBe(true);
    expect(game.solid(archMeeting.x, archMeeting.z, 0.48)).toBe(false);

    for (const { name, from, to, gate, passRacks } of routes) {
      for (const sprint of [false, true]) {
        const label = `${name} · sprint=${sprint}`;
        expect(game.walkTo(from, heading(from, to)), label).toBe(true);
        expect(distance(game.player, from), label).toBeLessThan(0.01);
        const relocations = game.relocations;
        const guide = new WalkingGuide(game, to, true);
        let throughArch = false;
        let throughGate = false;
        let eastOfRacks = false;

        try {
          for (let i = 0; i < 1800 && guide.state === "planning"; i++) guide.update();
          expect(guide.state, label).toBe("ready");
          guide.toggleFollow();
          for (let i = 0; i < 3600 && guide.following && distance(game.player, to) >= 0.4; i++) {
            const before = { ...game.player };
            const steer = guide.steer(0, 1, dt, false);
            game.tick(dt, steer?.x ?? 0, steer?.y ?? 1, sprint, false);
            if (i % 5 === 0) guide.update();
            const after = game.player;
            if (!game.walkingOnGround || game.underground || game.footSupport?.floor)
              throw new Error(`${label} left the ground at ${after.x}, ${after.z}`);
            throughArch ||= Math.abs(crossing(before, after, apartmentHall) ?? Infinity) < 1.65;
            throughGate ||= Math.abs(crossing(before, after, westGate) ?? Infinity) < 3.35;
            eastOfRacks ||= (crossing(before, after, racks) ?? -Infinity) > 4.3;
          }
        } finally {
          guide.dispose();
        }

        expect(throughArch, label).toBe(true);
        expect(throughGate, label).toBe(!!gate);
        if (passRacks) expect(eastOfRacks, label).toBe(true);
        expect(distance(game.player, to), label).toBeLessThan(0.4);
        expect(game.relocations, label).toBe(relocations);
        if (to === archMeeting)
          expect(
            Math.abs(angleDiff(game.view, heading(game.player, to.entrance))),
            label,
          ).toBeLessThan(0.12);
      }
    }
  });
}
