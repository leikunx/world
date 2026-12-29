import { staticRays } from "./camera-occlusion";
import { expect, test } from "bun:test";
import {
  CanvasTexture,
  MathUtils,
  Mesh,
  MeshLambertMaterial,
  Raycaster,
  Scene,
  Vector3,
} from "three";
import survey from "../../../data/survey/terrain/ground.json" with { type: "json" };
import { Campus, cube } from "../src/pages/home/campus";
import { Game, distance, type Point } from "../src/pages/home/game";
import { map } from "../src/pages/home/geography";
import { GradedPaving } from "../src/pages/home/graded-paving";
import { gradeTiles } from "../src/pages/home/grades";
import { haiyunSports } from "../src/pages/home/haiyun-sports";
import { sportsPoint } from "../src/pages/home/haiyun-sports-grade";
import { unpack } from "../src/pages/home/heightmap";
import { perimeter } from "../src/pages/home/perimeter";
import { grid, gridHeight, terrainHeight } from "../src/pages/home/relief";
import { walkClear } from "../src/pages/home/walking-route";

const reviewPoses = [
  [1300.42, -612.47],
  [1291.56, -606.09],
  [1341.22, -600.99],
  [1278.34, -662.2],
  [1263.71, -678.65],
  [1252.72, -686.23],
] as const;

test("the refined verge keeps the drive centre, sports levels and existing 318 screen grades", () => {
  const [, , , [a, b]] = map.roads.find(([id]) => id === 479151597)!;
  for (let i = 0; i <= 100; i++) {
    const t = i / 100;
    const x = a![0] * (1 - t) + b![0] * t;
    const z = a![1] * (1 - t) + b![1] * t;
    expect(terrainHeight(x, z)).toBeCloseTo(gridHeight(x, z), 8);
  }
  for (let v = 3.5; v <= 85; v += 0.5) {
    const at = sportsPoint(6.35, v);
    const expected = gridHeight(...at);
    // A flat coarse face returns its vertex directly. Recombining the same
    // height with three fine-triangle weights can round by one binary64 ULP.
    const ulp = Number.EPSILON * 2 ** Math.floor(Math.log2(Math.abs(expected)));
    const error = Math.abs(terrainHeight(...at) - expected);
    expect(error, `318 screen v=${v}`).toBeLessThanOrEqual(ulp);
  }
  for (const [index, [x, z]] of reviewPoses.entries()) {
    const rise = Math.abs(terrainHeight(x, z) - gridHeight(x, z));
    expect(rise).toBeLessThan(index === 1 ? 0.25 : 1e-6);
  }
});

// gridHeight already includes the sports grading. Use the untouched source
// grid, with a separate plane equation for the two halves of each survey cell.
function ungradedSurvey() {
  const heights = unpack(survey.cm);
  const { x, z, step, cols } = survey.grid;
  const stride = cols + 1;
  return (worldX: number, worldZ: number) => {
    const column = (worldX - x) / step,
      row = (worldZ - z) / step;
    const i = Math.floor(column),
      j = Math.floor(row),
      k = j * stride + i;
    const u = column - i,
      v = row - j;
    const nw = heights[k]!,
      ne = heights[k + 1]!,
      sw = heights[k + stride]!,
      se = heights[k + stride + 1]!;
    // Start on the NW face and change slope only beyond its NE–SW edge.
    return nw + u * (ne - nw) + v * (sw - nw) + Math.max(0, u + v - 1) * (nw + se - ne - sw);
  };
}

// The original bank was exposed. The staggered flight added in 977ec1c8b
// has separate stone and walking surfaces above the terrain triangle mesh.
function stoneCover() {
  const game = new Game();
  const campus = new Campus(new Scene(), game);
  campus.sign = () => {};
  haiyunSports(campus);
  // Include the continuous beds visible at tile joints. Use the actual
  // draw transforms, independently of the deck bounds and the grading.
  const beds = new Set<Mesh>();
  const stone: Mesh[] = [];
  const treadTiles = ["c1beb4", "b8b6af", "cbcac2"];
  const landingTiles = ["d5d3c9", "dedcd2", "cecec4"];
  for (const { matrix, color } of campus.bins.get(cube)!) {
    const finish = color.getHexString();
    const bed = finish === "a2a097" || finish === "868d88";
    if (!bed && !treadTiles.includes(finish) && !landingTiles.includes(finish)) continue;
    const mesh = new Mesh(cube);
    mesh.matrixWorld.copy(matrix);
    if (bed) beds.add(mesh);
    stone.push(mesh);
  }
  // Five staggered runs (1, 2, 3, 2, 1 courses) each have a landing.
  expect(beds.size).toBe(9 + 5);
  const cast = staticRays(stone);
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  const cache = new Map<string, { covered: boolean; y: number }>();
  function contact(u: number, v: number) {
    const key = `u=${u}, v=${v}`;
    const known = cache.get(key);
    if (known) return known;
    const [x, z] = sportsPoint(u, v);
    const ground = terrainHeight(x, z);
    ray.ray.origin.set(x, 100, z);
    const hits = cast(ray).sort((a, b) => a.distance - b.distance);
    const hit = hits[0];
    const support = game.walks?.sample(x, z);
    // The apron beyond the landing has a terrain-following rubber finish.
    expect(!!hit, key).toBe(!!support && !support.deck.finish);
    if (hit) {
      expect(
        hits.some((h) => beds.has(h.object)),
        key,
      ).toBe(true);
      expect(hit.point.y, key).toBeGreaterThan(ground - 0.034);
      expect(Math.abs(hit.point.y - support!.y), key).toBeLessThan(0.04);
      const normal = hit.face!.normal.clone().transformDirection(hit.object.matrixWorld);
      expect(normal.y, key).toBeCloseTo(1, 6);
    }
    const result = { covered: !!hit, y: hit ? support!.y : ground };
    cache.set(key, result);
    return result;
  }
  // Independent tread and landing witnesses from the archived crossing.
  for (const u of [5.75, 6.8]) {
    const top = contact(u, 290.4);
    expect(top.covered).toBe(true);
    expect(top.y).toBeCloseTo(terrainHeight(...sportsPoint(12, 290.4)), 6);
  }
  return (u: number, v: number) => {
    const points = [
      contact(u, v - 0.25),
      contact(u + 0.25, v - 0.25),
      contact(u, v),
      contact(u + 0.25, v),
      contact(u, v + 0.25),
    ];
    // HY-AP06 applies across every edge of both sampled triangles, including
    // the first and last contacts at staggered nosings and paving joins.
    for (const start of [0, 2]) {
      const face = points.slice(start, start + 3);
      if (face.some((p) => p.covered)) {
        const heights = face.map((p) => p.y);
        const rise = Math.max(...heights) - Math.min(...heights);
        expect(rise, `u=${u}, v=${v}`).toBeLessThanOrEqual(0.245);
      }
    }
    return points.every((p) => p.covered);
  };
}

type Change = { u: number; v: number; angle: number };

function normalChanges(sample: typeof terrainHeight, start: number, end: number) {
  const changes: Change[] = [];
  const prev = new Vector3(),
    next = new Vector3();
  const y = (u: number, v: number) => sample(...sportsPoint(u, v));
  for (let v = start; v <= end; v += 0.5) {
    for (let u = 2; u <= 11; u += 0.25) {
      const lower = y(u, v - 0.25);
      const middle = y(u, v);
      prev.set((lower - y(u + 0.25, v - 0.25)) * 4, 1, (lower - middle) * 4);
      next.set((middle - y(u + 0.25, v)) * 4, 1, (middle - y(u, v + 0.25)) * 4);
      changes.push({ u, v, angle: prev.angleTo(next) });
    }
  }
  return changes;
}

function stats(changes: Change[]) {
  const angles = changes.map((p) => p.angle).sort((a, b) => a - b);
  return { p95: angles[Math.floor(angles.length * 0.95)]!, peak: angles.at(-1)! };
}

test("the court and track verge smooths the source facets without folds at the joins", () => {
  const original = ungradedSurvey();
  const covered = stoneCover();
  for (const [start, end] of [
    [100, 175],
    [198, 248],
    [249, 300],
  ] as const) {
    const before = normalChanges(original, start, end);
    const after = normalChanges(terrainHeight, start, end);
    // A mixed stencil still measures the bank. Use exactly the same exposed
    // positions for both surfaces and never increase the full-band ceiling.
    const exposed = after.map(({ u, v }) => !covered(u, v));
    const bare = (_: Change, i: number) => exposed[i]!;
    const full = stats(before);
    const reference = stats(before.filter(bare));
    const surface = stats(after.filter(bare));
    const band = `verge P95 at u=2–11, v=${start}–${end}`;
    expect(full.p95, band).toBeGreaterThan(0);
    expect(reference.p95, band).toBeGreaterThan(0);
    expect(surface.p95, band).toBeLessThan(reference.p95 * 0.65);
    expect(surface.p95, band).toBeLessThan(full.p95 * 0.65);
  }
  // Include the joins at v=175–198 and v=248–249 in one continuous scan.
  // A single broken seam can escape the three percentile comparisons.
  const continuous = stats(normalChanges(terrainHeight, 100, 300));
  expect(MathUtils.radToDeg(continuous.p95)).toBeLessThan(8);
  expect(MathUtils.radToDeg(continuous.peak)).toBeLessThan(27);
});

function rayHeights(scene: Scene) {
  scene.updateMatrixWorld(true);
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  const castStatic = staticRays(scene.children);
  return (x: number, z: number) => {
    ray.ray.origin.set(x, 100, z);
    return castStatic(ray).map((hit) => hit.point.y);
  };
}

test("the rendered local tiles match the verge foot height across a tile seam", () => {
  const scene = new Scene();
  const material = new MeshLambertMaterial();
  const texture = new CanvasTexture({} as HTMLCanvasElement);
  const j = (-704 - grid.z) / grid.step;
  for (const [west, east] of [
    [1200, 1296],
    [1296, 1376],
  ] as const) {
    const i = (west - grid.x) / grid.step;
    for (const _ of gradeTiles(scene, material, texture, { i, j, dx: (east - west) / 4, dz: 44 })) {
      // Both tile variants are emitted by the ordinary terrain renderer.
    }
  }
  const ray = rayHeights(scene);
  for (const [x, z] of reviewPoses)
    expect(ray(x, z)[0]).toBeCloseTo(terrainHeight(x, z) - 0.034, 4);
  for (const v of [121.3, 147.55, 175.5, 207.25, 214.1, 238.3, 295.4]) {
    for (let u = 0.13; u <= 13; u += 0.45) {
      const at = sportsPoint(u, v);
      const expected = terrainHeight(...at) - 0.034;
      const actual = ray(...at);
      expect(actual[0]).toBeCloseTo(expected, 4);
      expect(actual.at(-1)).toBeCloseTo(expected, 4);
    }
  }
  for (const x of [1295.999, 1296, 1296.001])
    for (let z = -602; z <= -595; z += 0.23)
      expect(ray(x, z)[0]).toBeCloseTo(terrainHeight(x, z) - 0.034, 4);
});

test("graded paving follows the same fine triangles between vertices", () => {
  const scene = new Scene();
  const c = new Campus(scene, new Game());
  const paint = new GradedPaving(c);
  paint.quad(
    [sportsPoint(2, 203), sportsPoint(2, 211), sportsPoint(10, 211), sportsPoint(10, 203)],
    0.055,
    0,
    "#fcf6db",
  );
  paint.finish();
  const ray = rayHeights(scene);
  for (let v = 203.15; v < 211; v += 0.35) {
    for (let u = 2.12; u < 10; u += 0.44) {
      const at = sportsPoint(u, v);
      expect(ray(...at)[0]).toBeCloseTo(terrainHeight(...at) + 0.055, 3);
    }
  }
});

function follow(game: Game, targets: Point[], running: boolean) {
  for (const target of targets) {
    let steps = 0;
    while (distance(game.player, target) > 0.22 && steps++ < 1600) {
      const { x, z } = game.player;
      game.view = Math.atan2(target.x - x, z - target.z);
      game.tick(1 / 60, 0, Math.min(1, distance(game.player, target) * 2), running, false);
      expect(game.walkingOnGround).toBe(true);
      expect(game.height).toBeCloseTo(terrainHeight(game.player.x, game.player.z), 5);
    }
    expect(distance(game.player, target)).toBeLessThan(0.23);
  }
}

test("players can still use the residential crossing and run the archived west track leg", () => {
  const game = new Game();
  const c = new Campus(new Scene(), game, false);
  c.sign = () => {};
  perimeter(c);
  haiyunSports(c);
  const field = { x: 1270, z: -630 };
  const drive = { x: 1265, z: -625 };
  expect(walkClear(game, field, drive)).toBe(true);
  expect(walkClear(game, drive, field)).toBe(true);
  expect(game.walkTo(field, 0)).toBe(true);
  follow(game, [drive, field], false);

  const trail = [
    { x: 1300.99, z: -647.13 },
    { x: 1293.15, z: -634.26 },
    { x: 1292.8, z: -619.21 },
    { x: 1300.02, z: -605.99 },
    { x: 1307.47, z: -602.84 },
  ];
  expect(game.walkTo(trail[0]!, 0)).toBe(true);
  follow(game, trail.slice(1), true);
});
