import { staticRays } from "./camera-occlusion";
import { expect, test } from "bun:test";
import { Mesh, Raycaster, Scene, Vector3 } from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { distanceToSegment, inside, map, type Outline } from "../src/pages/home/geography";
import { GradedPaving } from "../src/pages/home/graded-paving";
import { haiyunEastStop } from "../src/pages/home/haiyun-east-stops";
import { haiyunNeighbors } from "../src/pages/home/haiyun-neighbors";
import { haiyunSouthCourt } from "../src/pages/home/haiyun-south-court";
import { haiyunSouthPaving } from "../src/pages/home/haiyun-south-paving";
import { haiyunSouthTrees } from "../src/pages/home/haiyun-south-trees";
import { terrainHeight } from "../src/pages/home/relief";

const routes: Outline[] = [
  [
    [1245.78, 567.23],
    [1255.1, 569.2],
    [1266, 569.85],
    [1274.2, 568.2],
    [1282.5, 569.9],
    [1285.2, 575.6],
    [1287.5, 584.3],
    [1291.2, 591.6],
    [1293.08, 603.74],
    [1292.98, 622.92],
  ],
  [
    [1235, 589.6],
    [1235.2, 592.5],
    [1218.2, 592.7],
  ],
  [
    [1245.24, 630.2],
    [1245.8, 633.2],
    [1255.6, 634.1],
    [1266.85, 635],
    [1277.8, 635.3],
    [1283, 636.75],
    [1286.02, 635.9],
  ],
  [
    [1245.24, 630.2],
    [1245.8, 633.2],
    [1253.55, 631.2],
    [1252.9, 625.7],
    [1253, 621.5],
    [1253, 614],
    [1257.9, 614.5],
    [1263, 611.9],
    [1275, 609.1],
    [1286.05, 611.7],
  ],
  [
    [1245.24, 630.2],
    [1245.8, 633.2],
    [1237.2, 634.4],
    [1228, 633.2],
    [1223.3, 633.2],
  ],
  [
    [1254.85, 656.6],
    [1258, 655],
    [1261.2, 649],
    [1263, 641.9],
    [1266.85, 635],
    [1277.8, 635.3],
    [1283, 636.75],
    [1286.02, 635.9],
  ],
];
const [, roadWidth, , road] = map.roads.find(([id]) => id === 1486350776)!;
const onRoad = (x: number, z: number) =>
  road.slice(1).some((b, i) => distanceToSegment(x, z, road[i]!, b) <= roadWidth / 2);

function* samples(route: Outline, spacing: number) {
  for (let i = 1; i < route.length; i++) {
    const [x, z] = route[i - 1]!,
      [endX, endZ] = route[i]!;
    const count = Math.ceil(Math.hypot(endX - x, endZ - z) / spacing);
    for (let j = 0; j <= count; j++) {
      yield [x + ((endX - x) * j) / count, z + ((endZ - z) * j) / count] as const;
    }
  }
}

for (const high of [false, true]) {
  test(`the south row connects to the court and road on ${high ? "high" : "low"} graphics`, () => {
    const c = new Campus(new Scene(), new Game(), high);
    const { game, scene } = c;
    c.sign = () => {};
    haiyunNeighbors(c);
    haiyunSouthTrees(c);
    const obstacles = game.obstacles.slice();
    const walks = game.walks;
    const prior = scene.children.length;
    c.place(9, 12, 0.3);
    c.base = 4;
    c.lot = "previous";
    c.finishKey = "arts";
    c.rooftop = true;
    const { seed } = c;

    const paving = new GradedPaving(c);
    haiyunSouthPaving(c, paving);
    haiyunSouthCourt(c, paving);
    expect(scene.children).toHaveLength(prior);
    paving.finish();
    expect(scene.children).toHaveLength(prior + 1);
    expect(game.obstacles).toEqual(obstacles);
    expect(game.walks).toBe(walks);
    expect([c.ox, c.oz, c.axis, c.base, c.seed, c.lot, c.finishKey, c.rooftop]).toEqual([
      9,
      12,
      0.3,
      4,
      seed,
      "previous",
      "arts",
      true,
    ]);

    const mesh = scene.children[prior] as Mesh;
    expect(mesh instanceof Mesh && mesh.receiveShadow && mesh.userData.ground).toBe(true);
    const areas: Outline[] = scene.userData.pavedAreas;
    const covered = (x: number, z: number) => areas.some((outline) => inside(outline, x, z));
    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 2);
    const castStatic = staticRays([mesh]);
    const drawAt = (x: number, z: number) => {
      ray.ray.origin.set(x, terrainHeight(x, z) + 1, z);
      return castStatic(ray)[0];
    };
    for (const route of routes) {
      for (const [x, z] of samples(route, 0.18)) {
        expect(game.solid(x, z, 0.36), `${x}, ${z}`).toBe(false);
        const road = onRoad(x, z);
        const hit = drawAt(x, z);
        expect(!!hit || road, `${x}, ${z}`).toBe(true);
        expect(covered(x, z) || road, `${x}, ${z}`).toBe(true);
        if (hit) expect(hit.point.y - terrainHeight(x, z)).toBeCloseTo(0.024, 4);
      }
    }

    for (const [from, to] of [
      [
        [1221.8, 592.6],
        [1222.8, 592.6],
      ],
      [
        [1227.1, 633.2],
        [1228.1, 633.2],
      ],
      [
        [1257.65, 654.9],
        [1258.55, 654.9],
      ],
    ] satisfies [Outline[0], Outline[0]][]) {
      let touches = false;
      for (const [x, z] of samples([from, to], 0.008)) {
        const road = onRoad(x, z);
        const surface = !!drawAt(x, z);
        expect(road || surface, `${x}, ${z}`).toBe(true);
        touches ||= road && surface;
      }
      expect(touches).toBe(true);
    }

    for (const id of ["E35", "E36", "E37", "E38", "E39"] as const) {
      const { door, yaw, front, walk } = haiyunEastStop(`seaside-${id}`)!;
      const x = door.x + (front - 0.02) * Math.sin(yaw),
        z = door.z + (front - 0.02) * Math.cos(yaw);
      expect(drawAt(x, z), id).toBeDefined();
      expect(walks?.sample(x, z)?.y ?? 0, id).toBeGreaterThan(terrainHeight(x, z) + 0.024);
      expect(drawAt(walk.x, walk.z), id).toBeDefined();
    }
    for (const [x, z] of [
      [1263, 580.5],
      [1282, 587.5],
      [1278.5, 649],
      [1318, 620],
    ] as const) {
      expect(covered(x, z)).toBe(false);
      expect(drawAt(x, z)).toBeUndefined();
    }
    // A fold in a narrow corner's outline can create extra triangles even
    // when the intended centerline still has continuous paving.
    const index = mesh.geometry.index!;
    const position = mesh.geometry.getAttribute("position");
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i),
        b = index.getX(i + 1),
        d = index.getX(i + 2);
      const x = (position.getX(a) + position.getX(b) + position.getX(d)) / 3;
      const z = (position.getZ(a) + position.getZ(b) + position.getZ(d)) / 3;
      expect(game.solid(x, z, 0), `${x}, ${z}`).toBe(false);
    }
  });
}

test("south row paving can finish on its own and skips the lot archive", () => {
  const c = new Campus(new Scene(), new Game());
  haiyunSouthPaving(c);
  expect(c.scene.children).toHaveLength(1);
  expect(c.scene.userData.pavedAreas).toHaveLength(5);
  const archive = new Campus(new Scene(), new Game(), true);
  archive.scene.userData.recordLot = () => {
    throw new Error("unexpected archive geometry");
  };
  haiyunSouthPaving(archive);
  expect(archive.scene.children).toHaveLength(0);
  expect(archive.scene.userData.pavedAreas).toBeUndefined();
});
