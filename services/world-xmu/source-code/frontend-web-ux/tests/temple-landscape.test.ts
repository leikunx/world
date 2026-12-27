import { expect, test } from "bun:test";
import { Scene } from "three";
import { buildings, nanputuo } from "../src/pages/home/architecture";
import { Campus, post } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import {
  distanceToSegment,
  edgeDistance,
  inside,
  map,
  type Pair,
} from "../src/pages/home/geography";
import { canopy } from "../src/pages/home/plants";
import { templeLandscape } from "../src/pages/home/temple-landscape";

const approach: Pair[] = [
  [-794.65, -544.11],
  [-807.7, -560.2],
  [-834.83, -593.66],
  [-855.98, -619.73],
  [-855.14, -639.7],
];
const pond = map.water.find(([id]) => id === 164548746)![1];

test("Nanputuo garden layers frame the walk and rail with the shared scenery shapes", () => {
  const game = new Game();
  const campus = new Campus(new Scene(), game);
  buildings(campus);
  campus.lot = "南普陀寺";
  nanputuo(campus);
  campus.bins.clear();
  const obstacles = game.obstacles.slice();
  campus.place(10, 20, 30);
  campus.base = 40;
  campus.lot = "previous";
  const seed = campus.seed;
  templeLandscape(campus);

  expect(game.obstacles).toEqual(obstacles);
  expect([campus.ox, campus.oz, campus.axis, campus.base, campus.lot, campus.seed]).toEqual([
    10,
    20,
    30,
    40,
    "previous",
    seed,
  ]);
  expect([...campus.bins.keys()]).toEqual([post, canopy]);
  const crowns = campus.bins.get(canopy)!;
  // Keep the bank layer at shrub height and leave the recorded crossing open.
  const shrubs = crowns.filter(({ matrix }) => matrix.elements[5]! < 1.6);
  const bank = shrubs.filter(({ matrix: { elements: e } }) => {
    const x = e[12]!;
    const z = e[14]!;
    return x >= -887.5 && x <= -828.8 && z >= -646.4 && z <= -621.3;
  });
  expect(bank.length).toBeGreaterThanOrEqual(30);
  expect(crowns.length - shrubs.length).toBeGreaterThanOrEqual(190);
  expect(crowns.length).toBeLessThanOrEqual(380);

  const trunks = campus.bins.get(post)!.filter(({ matrix: { elements: e } }) => !e[4] && !e[6]);
  expect(trunks.length).toBeGreaterThanOrEqual(10);
  for (const { matrix } of [...trunks, ...shrubs]) {
    const x = matrix.elements[12]!;
    const z = matrix.elements[14]!;
    expect(inside(pond, x, z)).toBe(false);
    expect(edgeDistance(pond, x, z)).toBeGreaterThan(6);
    const crossing = approach.slice(1).map((p, i) => distanceToSegment(x, z, approach[i]!, p));
    expect(Math.min(...crossing)).toBeGreaterThan(2);
    const e = matrix.elements;
    const radius = (Math.hypot(e[0]!, e[2]!) + Math.hypot(e[4]!, e[6]!)) / 2;
    const roadConflict = map.roads.find(([, width, , road]) =>
      road.some(
        (p, i) => i > 0 && distanceToSegment(x, z, road[i - 1]!, p) < width / 2 + radius + 0.4,
      ),
    );
    expect(roadConflict?.[0], `plant at ${x}, ${z}`).toBeUndefined();
  }
});

test("Nanputuo garden decorations leave source-lot export intact", () => {
  const scene = new Scene();
  scene.userData.recordLot = () => {
    throw Error("Runtime planting must stay out of the lot export");
  };
  const campus = new Campus(scene, new Game());
  templeLandscape(campus);
  expect(campus.bins.size).toBe(0);
});
