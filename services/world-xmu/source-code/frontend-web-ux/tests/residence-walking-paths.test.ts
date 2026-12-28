import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { Campus } from "../src/pages/home/campus";
import { searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import { distance, Game, type Point } from "../src/pages/home/game";
import { inside, type Outline } from "../src/pages/home/geography";
import { addResidencePaving } from "../src/pages/home/residence-paving";
import { residenceDoorPaths } from "../src/pages/home/residence-paths";
import { worldSections } from "../src/pages/home/scenery";
import { walkClear, WalkingGuide } from "../src/pages/home/walking-route";

const dt = 1 / 60;
const stops = [
  ["芙蓉8", "b389931"],
  ["芙蓉11", "b389942"],
  ["芙蓉9", "b389938"],
  ["石井1", "b389997"],
  ["石井2", "b389999"],
  ["石井3", "b390001"],
  ["石井7", "b390008"],
  ["石井6", "b390006"],
  ["石井4-5", "b390004"],
].map(([name, key]) => {
  const place = searchPlaces(name!, "").find((result) => result.key === key);
  if (!place) throw new Error(`Missing residence ${name} (${key})`);
  return walkTarget(place);
});

function fixture(high: boolean) {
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
      // Load the same walking surfaces and collision index as gameplay.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  const paving = new Scene();
  addResidencePaving(new Campus(paving, game, true));
  return { game, paving: paving.userData.pavedAreas as Outline[] };
}

function follow(
  game: Game,
  paving: Outline[],
  from: Point,
  to: Point,
  label: string,
  steady: boolean,
) {
  const yaw = Math.atan2(to.x - from.x, from.z - to.z);
  game.player = { ...from, yaw };
  game.view = yaw;
  game.speed = game.manualView = 0;
  const relocations = game.relocations;
  const guide = new WalkingGuide(game, to, true);
  try {
    for (let i = 0; i < 1200 && guide.state === "planning"; i++) guide.update();
    expect(guide.state, label).toBe("ready");
    const planned = guide.remaining!;
    guide.toggleFollow();
    let grade = 0;
    let uncovered = 0;
    let finalUncovered = 0;
    let firstPaved = false;
    for (let i = 0; i < 6600 && guide.following && distance(game.player, to) > 0.21; i++) {
      const before = { ...game.player };
      const input = guide.steer(0, 1, dt, steady);
      game.tick(dt, input?.x ?? 0, input?.y ?? 1, false, false);
      if (i % 3 === 0) guide.update();
      const { x, z } = game.player;
      const span = distance(before, game.player);
      if (span < 0.001) continue;
      const paved = paving.some((area) => inside(area, x, z));
      firstPaved ||= paved;
      if (firstPaved)
        grade = Math.max(grade, Math.abs(game.groundGrade(Math.atan2(x - before.x, before.z - z))));
      if (!paved) {
        uncovered += span;
        if ((guide.remaining ?? Infinity) < 20) finalUncovered += span;
      }
      if (!game.walkingOnGround || game.solid(x, z, 0.338))
        throw new Error(`${label} collides at ${x}, ${z}`);
    }
    for (let i = 0; i < 80; i++) game.tick(dt, 0, 0, false, false);
    expect(distance(game.player, to), label).toBeLessThan(0.25);
    expect(game.relocations, label).toBe(relocations);
    return { planned, grade, uncovered, finalUncovered };
  } finally {
    guide.dispose();
  }
}

for (const high of [false, true]) {
  test(`Furong and Shijing guidance follows the paving in both directions · high=${high}`, () => {
    const { game, paving } = fixture(high);
    expect(walkClear(game, { x: -280.3, z: -92 }, { x: -279.4, z: -88.5 })).toBe(false);
    for (const { line } of residenceDoorPaths) {
      const [x, z] = line[1]!;
      expect(game.walks?.sample(x, z)?.floor).toBe(0);
    }
    const connections = [
      [0, 1, 120],
      [1, 2, 150],
      [2, 3, 67],
      [3, 4, 53],
      [4, 5, 55],
      [5, 6, 36],
      [6, 7, 125],
      [7, 8, 108],
      [8, 1, 195],
    ] as const;
    for (const [a, b, maxLength] of connections) {
      for (const [from, to] of [
        [stops[a]!, stops[b]!],
        [stops[b]!, stops[a]!],
      ] as const) {
        const label = `${from.name} → ${to.name}`;
        const route = follow(game, paving, from, to, label, high);
        expect(route.planned, label).toBeLessThan(maxLength);
        expect(route.uncovered, label).toBeLessThan(1);
        expect(route.finalUncovered, label).toBeLessThan(0.5);
        expect(route.grade, label).toBeLessThan(0.28);
      }
    }
  });

  test(`observed off-path positions connect to the residential paving · high=${high}`, () => {
    const { game, paving } = fixture(high);
    const fromRestaurant = follow(
      game,
      paving,
      { x: -285.15, z: -167.63 },
      stops[0]!,
      "餐厅 → 芙蓉8",
      true,
    );
    expect(fromRestaurant.finalUncovered).toBeLessThan(0.5);
    const fromWall = follow(
      game,
      paving,
      { x: -151.79, z: -46.5 },
      stops[6]!,
      "石井7墙外 → 石井7",
      true,
    );
    expect(fromWall.uncovered).toBeLessThan(5);
    const fromGrass = follow(
      game,
      paving,
      { x: -151.47, z: -58.19 },
      stops[7]!,
      "石井7外草坡 → 石井6",
      true,
    );
    expect(fromGrass.uncovered).toBeLessThan(2);
    expect(fromGrass.finalUncovered).toBeLessThan(0.5);
    const fromShijingOne = follow(
      game,
      paving,
      { x: -255.96, z: -22.6 },
      stops[4]!,
      "石井1北侧 → 石井2",
      true,
    );
    expect(fromShijingOne.uncovered).toBeLessThan(2);
    expect(fromShijingOne.finalUncovered).toBeLessThan(0.5);
  });
}
