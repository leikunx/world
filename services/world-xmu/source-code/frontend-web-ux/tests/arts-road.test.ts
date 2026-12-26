import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { artsArrival } from "../../backend-service/landmarks";
import { Game, distance, groundLevel, type Point } from "../src/pages/home/game";
import { artsApproach, lawSteps } from "../src/pages/home/haibin-plan";
import { surfaceHeight } from "../src/pages/home/paving";
import { terrainHeight } from "../src/pages/home/relief";
import passage from "../../../test/dataset/415-低位题名柱廊和架空车道/07-测试用例/穿院导航.json";
import { artsWalk, onArtsLawn } from "../src/pages/home/arts-plan";
import { walkClear, walkingSurvey } from "../src/pages/home/walking-route";
import { worldSections } from "../src/pages/home/scenery";

function campus(high: boolean) {
  const game = new Game();
  // Paint calls are incidental to the synchronous scene build. Keep the real
  // terrain, buildings, furniture and collision registration in both tiers.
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
      // Drain all scene sections, including roadside obstacles.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function checkApproach(game: Game, drive: Point[]) {
  for (let i = 1; i < drive.length; i++) {
    const a = drive[i - 1]!,
      b = drive[i]!;
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const length = Math.hypot(dx, dz);
    const gradeIntervals = Math.ceil(20 * length);
    let previousHeight = terrainHeight(a.x, a.z);
    for (let step = 1; step <= gradeIntervals; step++) {
      const fraction = step / gradeIntervals;
      const x = a.x + dx * fraction,
        z = a.z + dz * fraction;
      const height = terrainHeight(x, z);
      const drop = previousHeight - height;
      if (drop < -0.0001 || (drop * gradeIntervals) / length >= 0.06)
        throw new Error(`Approach grade out of range at (${x.toFixed(2)}, ${z.toFixed(2)})`);
      previousHeight = height;
    }
    const intervals = Math.ceil(length);
    for (let step = 0; step <= intervals; step++) {
      const fraction = step / intervals;
      for (const offset of [-1.2, 0, 1.2]) {
        const x = a.x + dx * fraction - (dz / length) * offset;
        const z = a.z + dz * fraction + (dx / length) * offset;
        const y = groundLevel(x, z);
        if (
          surfaceHeight(x, z) <= 0 ||
          game.solid(x, z, 0.34) ||
          game.walks?.blocked(x, z, y + 0.04, y + 1.78, 0.34)
        )
          throw new Error(`Paved lane obstructed at (${x.toFixed(2)}, ${z.toFixed(2)})`);
      }
    }
  }
}

test.each(["mobile", "high"])("西院引道与法学院前路双向连续步行 · %s", (tier) => {
  const game = campus(tier === "high");
  const drive = artsApproach[3].map(([x, z]) => ({ x, z }));
  checkApproach(game, drive);
  const law = { x: lawSteps.x, z: 230.7 };
  const route = [law, { x: 352.6, z: 256.3 }, ...drive, artsArrival];
  expect(game.walkTo(law, 0)).toBe(true);
  const walk = (targets: Point[]) => {
    let steepest = 0;
    let lowest = game.height;
    for (const point of targets) {
      for (let frame = 0; frame < 2200 && distance(game.player, point) >= 0.098; frame++) {
        const { x, z } = game.player;
        const before = game.height;
        game.view = 0;
        game.tick(1 / 60, point.x - x, z - point.z, false, false);
        const travel = Math.hypot(game.player.x - x, game.player.z - z);
        if (travel > 0) steepest = Math.max(steepest, Math.abs(game.height - before) / travel);
        lowest = Math.min(lowest, game.height);
      }
      if (distance(game.player, point) >= 0.12)
        throw new Error(
          `Stopped at ${JSON.stringify(game.player)} heading for ${JSON.stringify(point)}`,
        );
    }
    expect(steepest).toBeLessThan(0.09);
    expect(lowest).toBeGreaterThan(16.7);
  };
  const startHeight = game.height;
  walk(route.slice(1));
  expect(game.height).toBeCloseTo(17, 2);
  expect(startHeight - game.height).toBeGreaterThan(7);
  walk(route.slice(0, -1).reverse());
  expect(game.height).toBeCloseTo(startHeight, 2);
});

test("415 · the flat passage and the east bend form a continuous two-way public path", () => {
  const game = campus(true);
  const plan = walkingSurvey(game);
  const line = [artsArrival, ...artsWalk.slice(0, 5)];
  for (const [i, anchor] of passage.通道中线.entries()) {
    expect(line[i + 1]!.x).toBeCloseTo(anchor[0]!, 2);
    expect(line[i + 1]!.z).toBeCloseTo(anchor[1]!, 2);
  }
  const [u, v] = passage.东支路折点;
  expect(line[3]).toEqual({ x: u!, z: v! });
  const [x, z] = passage.右转后道路;
  expect(line[4]).toEqual({ x: x!, z: z! });
  for (let i = 1; i < line.length; i++) {
    expect(walkClear(plan, line[i - 1]!, line[i]!, false, true)).toBe(true);
    expect(walkClear(plan, line[i]!, line[i - 1]!, false, true)).toBe(true);
  }
  const lawn = { x: 530, z: 420 };
  expect(onArtsLawn(lawn.x, lawn.z)).toBe(true);
  expect(walkClear(plan, line[2]!, lawn)).toBe(true);
  expect(walkClear(plan, line[2]!, line[5]!, false, true)).toBe(false);
  expect(walkClear(plan, line[5]!, line[2]!, false, true)).toBe(false);
});
