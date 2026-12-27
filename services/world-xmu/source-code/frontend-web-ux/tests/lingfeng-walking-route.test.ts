import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import { distance, Game, type WalkTarget } from "../src/pages/home/game";
import { worldSections } from "../src/pages/home/scenery";
import { WalkingGuide } from "../src/pages/home/walking-route";

const dt = 1 / 60;
const route = [
  ["35876", "osm-560035876"],
  ["凌峰10", "b511350"],
  ["凌峰08", "b511348"],
  ["凌峰07", "b511346"],
  ["凌峰06", "b511345"],
  ["35870", "osm-560035870"],
  ["凌峰04", "b511343"],
  ["凌峰03", "b511342"],
  ["凌峰02", "b511341"],
  ["凌峰01", "b511340"],
] as const;

function district() {
  const game = new Game();
  // Use the production scene's collision setup without drawing textures.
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
    for (const _ of worldSections(new Scene(), game, true, new CanvasTexture(canvas))) {
      // Drain every district section so grounds and porch collisions are active.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function target(query: string, key: string) {
  const place = searchPlaces(query, "").find((result) => result.key === key);
  if (!place) throw new Error("No directory result for " + query);
  return walkTarget(place);
}

function followTo(game: Game, from: WalkTarget, to: WalkTarget, steady: boolean, sprint: boolean) {
  const guide = new WalkingGuide(game, to, true);
  const leg = from.name + " → " + to.name;
  const forward = sprint ? 1 : 0.75;
  for (let i = 0; i < 600 && guide.state === "planning"; i++) guide.update();
  expect(guide.state, leg).toBe("ready");
  guide.toggleFollow();
  for (let i = 0; i < 2400 && guide.following && distance(game.player, to) >= 0.4; i++) {
    const input = guide.steer(0, forward, dt, steady);
    game.tick(dt, input?.x ?? 0, input?.y ?? forward, sprint, false);
    guide.update();
    if (!game.walkingOnGround) throw new Error(leg + " left walking mode");
  }
  expect(distance(game.player, to), leg).toBeLessThan(0.4);
  expect(guide.following, leg).toBe(true);
  guide.dispose();
  const lookAt = to.entrance ?? to.outlineCenter;
  if (!steady && lookAt) game.faceArrival(lookAt, 0, to.pitch ?? 0);
  for (let i = 0; i < 72; i++) game.tick(dt, 0, 0, false, false);
  expect(distance(game.player, to), leg + " after braking").toBeLessThan(0.4);
  expect(game.speed, leg).toBe(0);
}

test("the Lingfeng loop reaches the selected walk points at running and joystick speeds", () => {
  const game = district();
  const stops = route.map(([query, key]) => target(query, key));
  const numbered = stops[0]!;
  const eight = stops[2]!;
  const nine = target("凌峰09", "b511349");
  const loop = [...stops, ...[...stops].reverse().slice(1), nine, eight, nine, numbered];
  for (const sprint of [true, false]) {
    for (const steady of [true, false]) {
      game.player = { x: numbered.x, z: numbered.z, yaw: 0 };
      expect(game.solid(numbered.x, numbered.z, 0.34)).toBe(false);
      for (let i = 1; i < loop.length; i++) followTo(game, loop[i - 1]!, loop[i]!, steady, sprint);
      expect(game.relocations).toBe(0);
    }
  }
});
