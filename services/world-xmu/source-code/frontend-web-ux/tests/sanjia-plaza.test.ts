import { expect, test } from "bun:test";
import { CanvasTexture, PerspectiveCamera, Scene, Vector3 } from "three";
import { arrivalFraming, travelTarget } from "../src/pages/home/atlas";
import { searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { distance, Game, groundLevel, stops, type WalkTarget } from "../src/pages/home/game";
import {
  sanjiaPlazaFraming,
  sanjiaPlazaInscription,
  sanjiaPlazaPlace,
  sanjiaPlazaStopId,
  sanjiaPlazaWalk,
} from "../src/pages/home/sanjia-plaza";
import { worldSections } from "../src/pages/home/scenery";
import { WalkingGuide } from "../src/pages/home/walking-route";

const dt = 1 / 60;
const plaza = sanjiaPlazaPlace;

function district() {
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
      // Load the dining room's real stairs, door and plaza obstacles.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function walk(game: Game, target: WalkTarget) {
  const relocations = game.relocations;
  const guide = new WalkingGuide(game, target, true);
  for (let i = 0; i < 6000 && guide.state === "planning"; i++) guide.update();
  expect(guide.state).toBe("ready");
  const floors = new Set([game.footSupport?.floor ?? 0]);
  guide.toggleFollow();
  for (let i = 0; i < 6400 && guide.following && distance(game.player, target) > 0.21; i++) {
    const input = guide.steer(0, 1, dt, false);
    game.tick(dt, input?.x ?? 0, input?.y ?? 1, false, false);
    if (i % 3 === 0) guide.update();
    floors.add(game.footSupport?.floor ?? 0);
  }
  guide.dispose();
  for (let i = 0; i < 80; i++) game.tick(dt, 0, 0, false, false);
  expect(distance(game.player, target)).toBeLessThan(0.25);
  expect(game.relocations).toBe(relocations);
  expect(game.nearest()).toBe(sanjiaPlazaStopId);
  return [...floors];
}

function expectInscriptionInFrame(game: Game) {
  game.faceArrival(sanjiaPlazaInscription, sanjiaPlazaFraming.offset, sanjiaPlazaFraming.pitch);
  for (let i = 0; i < 120; i++) game.tick(dt, 0, 0, false, false);
  for (const aspect of [1124 / 662, 390 / 844]) {
    const camera = new PerspectiveCamera(61, aspect, 0.065, 175);
    const chase = chaseState({ matches: false });
    for (let i = 0; i < 80; i++) follow(game, camera, chase, dt);
    const { x, z } = sanjiaPlazaInscription;
    const letters = new Vector3(x, groundLevel(x, z) + 1.01, z).project(camera);
    expect(Math.abs(letters.x)).toBeLessThan(0.6);
    expect(Math.abs(letters.y)).toBeLessThan(0.5);
    // The body used to hide the first two characters even with the centre in view.
    const head = new Vector3(
      game.player.x,
      groundLevel(game.player.x, game.player.z) + 1.9,
      game.player.z,
    ).project(camera);
    for (const u of [-1.365, 0, 1.365]) {
      const edge = new Vector3(
        x + u * Math.cos(-1.49),
        groundLevel(x, z) + 0.75,
        z - u * Math.sin(-1.49),
      ).project(camera);
      expect(Math.abs(edge.x)).toBeLessThan(1);
      expect(edge.y).toBeGreaterThan(head.y);
    }
    const eye = camera.position;
    const depth = (game.player.x - eye.x) / (x - eye.x);
    const across = eye.z + (z - eye.z) * depth - game.player.z;
    expect(Math.abs(across)).toBeGreaterThan(0.4);
  }
}

test("both plaza names and number 334 resolve the existing passport stop", () => {
  const { x, z, name } = stops[sanjiaPlazaStopId]!;
  expect(plaza).toMatchObject({ key: "stop-12", x, z, name });
  expect(plaza.noStamp).toBeUndefined();
  for (const query of ["三家村广场", "三家村学生广场", "三家村學生廣場", "334"])
    expect(searchPlaces(query, "广场")).toEqual([plaza]);
  expect(plaza.access?.hint).toContain("三家村學生廣場");
  const matches = searchPlaces("三家村", "").map(({ key }) => key);
  expect(matches).toEqual(expect.arrayContaining(["stop-12", "p389959", "p389957"]));
  const [walkX, walkZ, yaw, pitch] = sanjiaPlazaWalk;
  expect(travelTarget(new Game(), plaza, sanjiaPlazaStopId)).toMatchObject({
    x: walkX,
    z: walkZ,
    yaw,
    pitch,
  });
  expect(arrivalFraming(plaza.key, false, plaza.pitch)).toEqual(sanjiaPlazaFraming);
  expect(arrivalFraming(plaza.key, true, plaza.pitch)).toEqual({ offset: 0, pitch: 0.15 });
  expect(walkTarget(plaza, true)).toMatchObject({
    x: walkX,
    z: walkZ,
    key: "stop-12",
    entrance: sanjiaPlazaInscription,
    pitch: sanjiaPlazaFraming.pitch,
    arrivalHint: plaza.access?.hint,
  });
});

test("the noodle counter stairs and Ziqin entrance both lead to the clear west side of the rock", () => {
  const game = district();
  const target = walkTarget(searchPlaces("三家村广场", "广场")[0]!);
  const ziqin = walkTarget(searchPlaces("自钦楼", "楼宇")[0]!);
  expect(target.x).toBeLessThan(sanjiaPlazaInscription.x - 3);
  expect(game.solid(target.x, target.z, 0.72)).toBe(false);
  expect(game.solid(-484.6, -100.8, 0.34)).toBe(true);

  // Half a metre back from the recorded pose against the counter.
  expect(game.teleport({ x: -553.42, z: -73.39 }, 0, undefined, 2)).toBe(true);
  expect(walk(game, target)).toEqual([2, 1, 0]);
  expectInscriptionInFrame(game);

  game.player = { x: ziqin.x, z: ziqin.z, yaw: 0 };
  game.view = game.speed = game.manualView = 0;
  expect(walk(game, target)).toEqual([0]);
  expectInscriptionInFrame(game);
});
