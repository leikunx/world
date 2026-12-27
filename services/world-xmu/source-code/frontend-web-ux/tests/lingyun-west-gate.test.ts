import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import { distance, Game, type Point } from "../src/pages/home/game";
import { lingyunGateApproachAt, lingyunStreetMeetingPlace } from "../src/pages/home/lingyun-gates";
import { lingyunGateApproaches } from "../src/pages/home/lingyun-pass";
import { worldSections } from "../src/pages/home/scenery";
import { walkClear, WalkingGuide } from "../src/pages/home/walking-route";

const turn = { x: -346.01, z: -391.08 };
const street = lingyunGateApproaches[371].street;
const west = lingyunGateApproaches[372];
const meeting = lingyunStreetMeetingPlace;

let game: Game | undefined;
function district() {
  if (game) return game;
  const world = new Game();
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
    for (const _ of worldSections(new Scene(), world, false, new CanvasTexture(canvas))) {
      // Load the actual retaining wall, gate leaves and street.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  game = world;
  return world;
}

function walk(from: Point, to: Point, bypass?: Point) {
  const world = district();
  const yaw = Math.atan2(to.x - from.x, from.z - to.z);
  world.player = { ...from, yaw };
  world.speed = 0;
  world.view = yaw;
  world.manualView = 0;
  const guide = new WalkingGuide(world, to, true);
  for (let i = 0; i < 1200 && guide.state === "planning"; i++) guide.update();
  expect(guide.state).toBe("ready");
  if (bypass) expect(guide.remaining!).toBeGreaterThan(distance(from, to) + 25);
  else expect(guide.remaining!).toBeLessThan(distance(from, to) + 2);
  guide.toggleFollow();
  let nearest = Infinity;
  const dt = 1 / 60;
  for (let i = 0; i < 6400 && guide.following && distance(world.player, to) > 0.21; i++) {
    const input = guide.steer(0, 1, dt, true);
    world.tick(dt, input?.x ?? 0, input?.y ?? 1, false, false);
    if (i % 3 === 0) guide.update();
    if (bypass) nearest = Math.min(nearest, distance(world.player, bypass));
  }
  guide.dispose();
  expect(distance(world.player, to)).toBeLessThan(0.3);
  expect(world.relocations).toBe(0);
  if (bypass) expect(nearest).toBeLessThan(8);
}

test("371 and 372 distinguish model closure from unknown real access", () => {
  for (const id of [371, 372]) {
    const [place] = searchPlaces(String(id), "院门");
    expect(place?.access?.label).toBe("游戏内闭门 · 外侧查看");
    expect(place?.access?.hint).toContain("现实门禁待核");
  }
  expect(lingyunGateApproachAt(turn.x, turn.z)).toMatchObject({
    place: { key: "courtyard-372" },
    side: "street",
    hint: expect.stringContaining("挡土墙旁的短坡"),
  });
  expect(lingyunGateApproachAt(-343.51, -379.3)?.place.key).toBe(meeting.key);
});

test("the street fork leads to the Lingyun Six short stair via the upper road", () => {
  const house = walkTarget(searchPlaces("凌云6", "")[0]!);
  expect(house).toMatchObject({ key: "b393368", x: -314.04, z: -401.24 });
  expect(walkClear(district(), turn, house)).toBe(false);
  walk(turn, house, west.detour);
});

test("the nearby street connects to the west gate exterior using the short apron", () => {
  const gate = walkTarget(searchPlaces("凌云六舍西院门", "院门")[0]!);
  expect(gate).toMatchObject({ key: "courtyard-372", ...west.street });
  expect(walkClear(district(), turn, gate)).toBe(true);
  expect(walkClear(district(), street, gate)).toBe(true);
  walk(street, gate);
});

test("both the residence and the gate connect to a separate meeting point on the street", () => {
  const house = walkTarget(searchPlaces("凌云6", "")[0]!);
  const place = searchPlaces("凌云北路街边会合点", "")[0]!;
  expect(place).toMatchObject({ key: meeting.key, noStamp: true });
  const target = walkTarget(place);
  expect(target).toMatchObject({ x: meeting.x, z: meeting.z });
  expect(distance(target, west.street)).toBeGreaterThan(6);
  expect(district().solid(target.x, target.z, 0.72)).toBe(false);
  expect(lingyunGateApproachAt(target.x, target.z)).toMatchObject({
    place: { key: meeting.key },
    side: "street",
    hint: expect.stringContaining("黑栏旁会合"),
  });
  walk(house, target, west.detour);
  walk(west.street, target);
});
