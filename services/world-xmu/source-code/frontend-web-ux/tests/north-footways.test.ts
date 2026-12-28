import { expect, test } from "bun:test";
import { CanvasTexture, Mesh, Raycaster, Scene, Vector3 } from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { distanceToSegment } from "../src/pages/home/geography";
import { northFootwayRoutes, northFootways } from "../src/pages/home/north-footways";
import { surfaceRoads } from "../src/pages/home/paving";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";
import { xiliApproachPaving } from "../src/pages/home/xili-approach-paving";

function loadGround(game: Game, high: boolean) {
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
      // Load the same planted obstacles, thresholds and gates as the game.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
}

for (const high of [false, true]) {
  test(`Haiyun porch links keep continuous terrain and walking clearance (${high ? "high" : "low"})`, () => {
    const game = new Game();
    loadGround(game, high);
    const obstacles = game.obstacles.length;
    const scene = new Scene();
    northFootways(new Campus(scene, game, high));

    expect(game.obstacles).toHaveLength(obstacles);
    expect(scene.children).toHaveLength(1);
    const pavement = scene.children[0]!;
    expect(pavement).toBeInstanceOf(Mesh);
    expect(pavement.userData.ground).toBe(true);
    expect(scene.userData.pavedAreas?.length ?? 0).toBe(
      high ? northFootwayRoutes.reduce((n, way) => n + way.line.length - 1, 0) : 0,
    );
    expect(northFootwayRoutes.map(({ block }) => block)).toEqual([6, 8, 9, 10, 11, 12, 13]);

    const down = new Vector3(0, -1, 0);
    const ray = new Raycaster(new Vector3(), down, 0, 1);
    for (const { block, width, line } of northFootwayRoutes) {
      for (let i = 1; i < line.length; i++) {
        const [x, z] = line[i - 1]!;
        const [u, v] = line[i]!;
        const length = Math.hypot(u - x, v - z);
        const count = Math.ceil(length / 0.2);
        let previous = terrainHeight(x, z);
        for (let step = 0; step <= count; step++) {
          const t = step / count;
          const px = x + t * (u - x);
          const pz = z + t * (v - z);
          const height = terrainHeight(px, pz);
          const label = `building ${block}, (${px.toFixed(2)}, ${pz.toFixed(2)})`;
          expect(game.solid(px, pz, width / 2, 0.005), label).toBe(false);
          expect(game.clearFootstep(px, pz), label).toBe(true);
          expect(Math.abs(height - previous) / (length / count), label).toBeLessThan(0.26);
          previous = height;
          if (step > 0 && step < count) {
            ray.ray.origin.set(px, height + 0.2, pz);
            const hit = ray.intersectObject(pavement, false)[0];
            expect(hit, label).toBeDefined();
            expect(hit!.point.y - height, label).toBeCloseTo(0.019, 3);
          }
        }
      }
    }
  });
}

test("the porch links end at their estate footway or drive shoulder", () => {
  const scene = new Scene();
  const campus = new Campus(scene, new Game(), false);
  northFootways(campus);
  xiliApproachPaving(campus);
  const [porches, gate] = scene.children;
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 1);
  const roads = new Map([
    [6, -201],
    [8, -202],
    [9, 127162237],
    [10, -201],
    [13, -202],
  ]);
  for (const { block, line } of northFootwayRoutes) {
    const [x, z] = line.at(-1)!;
    const id = roads.get(block);
    if (id !== undefined) {
      const [, width, , points] = surfaceRoads.find(([road]) => road === id)!;
      const gap = Math.min(
        ...points
          .slice(1)
          .map((point, i) => distanceToSegment(x, z, points[i]!, point) - width / 2),
      );
      expect(gap, `building ${block}`).toBeWithin(-0.9, 0.06);
    } else {
      const [u, v] = line.at(-2)!;
      const margin = 0.025 / Math.hypot(u - x, v - z);
      const px = x + (u - x) * margin;
      const pz = z + (v - z) * margin;
      ray.ray.origin.set(px, terrainHeight(px, pz) + 0.2, pz);
      const link = ray.intersectObject(porches!, false)[0];
      const walk = ray.intersectObject(gate!, false)[0];
      expect(link, `building ${block}`).toBeDefined();
      expect(walk, `building ${block}`).toBeDefined();
      expect(walk!.point.y - link!.point.y, `building ${block}`).toBeCloseTo(0.02, 3);
    }
  }
});
