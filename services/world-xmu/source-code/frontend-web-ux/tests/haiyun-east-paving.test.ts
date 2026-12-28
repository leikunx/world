import { expect, test } from "bun:test";
import { Mesh, Raycaster, Scene, Vector3 } from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { distanceToSegment, inside, map, type Outline } from "../src/pages/home/geography";
import { haiyunEastPaving } from "../src/pages/home/haiyun-east-paving";
import { haiyunEastStop } from "../src/pages/home/haiyun-east-stops";
import { haiyunNeighbors } from "../src/pages/home/haiyun-neighbors";
import { terrainHeight } from "../src/pages/home/relief";

const routes: Outline[] = [
  [
    [1180.4, 330.23],
    [1179, 334],
    [1167, 344],
    [1155, 346],
  ],
  [
    [1231.85, 398.55],
    [1241, 401.8],
    [1241.25, 412.8],
    [1244.4, 416.4],
    [1251.32, 416.89],
  ],
  [
    [1231.85, 398.55],
    [1212, 400],
    [1211.25, 412],
    [1210.8, 424],
    [1211.8, 432],
    [1201, 442],
    [1181, 449.5],
    [1175.5, 451.5],
    [1166.96, 459.72],
  ],
  [
    [1181, 449.5],
    [1184, 452],
    [1187, 460],
    [1193, 470],
    [1197, 473],
  ],
];
const [, roadWidth, , road] = map.roads.find(([id]) => id === 885682923)!;
const roadDistance = (x: number, z: number) =>
  Math.min(...road.slice(1).map((b, i) => distanceToSegment(x, z, road[i]!, b)));

function district(high: boolean) {
  const c = new Campus(new Scene(), new Game(), high);
  c.sign = () => {};
  haiyunNeighbors(c);
  return c;
}

for (const high of [false, true]) {
  test(`the Haiyun aprons meet the steps and road with one graded batch (${high ? "high" : "low"})`, () => {
    const c = district(high);
    const { game, scene } = c;
    c.place(9, 12, 0.3);
    c.base = 4;
    c.lot = "previous";
    c.finishKey = "arts";
    c.rooftop = true;
    const { seed } = c;
    const prior = scene.children.length;
    const obstacles = game.obstacles.slice();
    const walks = game.walks;
    haiyunEastPaving(c);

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
    const position = mesh.geometry.getAttribute("position");
    expect(mesh.geometry.index!.count / 3).toBeLessThan(1900);
    for (let i = 0; i < position.count; i++) {
      const height = terrainHeight(position.getX(i), position.getZ(i));
      expect(position.getY(i) - height).toBeCloseTo(0.024, 4);
    }

    const areas: Outline[] = scene.userData.pavedAreas;
    const covered = (x: number, z: number) => areas.some((outline) => inside(outline, x, z));
    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 2);
    const drawAt = (x: number, z: number) => {
      ray.ray.origin.set(x, terrainHeight(x, z) + 1, z);
      return ray.intersectObject(mesh, false)[0];
    };
    let sharedEdge = false;
    for (const [index, route] of routes.entries()) {
      for (let i = 1; i < route.length; i++) {
        const [x, z] = route[i - 1]!,
          [endX, endZ] = route[i]!;
        const span = Math.hypot(endX - x, endZ - z);
        const count = Math.ceil(span / 0.3);
        for (let j = 0; j <= count; j++) {
          const u = x + ((endX - x) * j) / count,
            v = z + ((endZ - z) * j) / count;
          expect(game.solid(u, v, 0.36)).toBe(false);
          const asphalt = index === 3 && roadDistance(u, v) <= roadWidth / 2;
          const hit = drawAt(u, v);
          if (asphalt) sharedEdge ||= !!hit;
          expect(!!hit || asphalt, `${u}, ${v}`).toBe(true);
          if (!asphalt) expect(covered(u, v), `${u}, ${v}`).toBe(true);
          if (hit) expect(hit.point.y - terrainHeight(u, v)).toBeCloseTo(0.024, 4);
        }
      }
    }
    // A finely spaced pass checks there is no unpaved slip at the spur seam.
    for (let t = 0; t <= 1; t += 0.003) {
      const x = 1192.65 + t * 0.55,
        z = 469.4 + t * 0.9;
      const hit = drawAt(x, z);
      const distance = roadDistance(x, z);
      expect(!!hit || distance <= roadWidth / 2).toBe(true);
      if (hit && distance <= roadWidth / 2) sharedEdge = true;
    }
    expect(sharedEdge).toBe(true);
    expect(drawAt(1197, 473)).toBeUndefined();

    for (const id of ["E01", "E04", "E05", "E08"] as const) {
      const { door, yaw, front, walk } = haiyunEastStop(`seaside-${id}`)!;
      const x = door.x + (front - 0.02) * Math.sin(yaw),
        z = door.z + (front - 0.02) * Math.cos(yaw);
      expect(drawAt(x, z), id).toBeDefined();
      expect(walks?.sample(x, z)?.y ?? 0, id).toBeGreaterThan(terrainHeight(x, z) + 0.024);
      expect(drawAt(walk.x, walk.z), id).toBeDefined();
      expect(game.solid(walk.x, walk.z, 0.36)).toBe(false);
    }
    for (const [x, z] of [
      [1196, 416],
      [1205, 431],
      [1225, 444],
      [1241, 457],
      [1179, 318],
    ] as const) {
      expect(covered(x, z)).toBe(false);
      expect(drawAt(x, z)).toBeUndefined();
    }
    expect(game.solid(1233, 386, 0.36)).toBe(true);
    expect(game.solid(1249, 403, 0.36)).toBe(true);

    const colors = mesh.geometry.getAttribute("color");
    const patch = drawAt(1226, 420)!.face!.a;
    const pale = drawAt(1226, 398)!.face!.a;
    expect(colors.getY(patch)).toBeGreaterThan(colors.getX(patch));
    expect(colors.getY(patch)).toBeLessThan(colors.getY(pale));
  });
}

test("the Haiyun aprons stay out of the lot archive", () => {
  const c = new Campus(new Scene(), new Game(), true);
  c.scene.userData.recordLot = () => {
    throw new Error("unexpected archive geometry");
  };
  haiyunEastPaving(c);
  expect(c.scene.children).toHaveLength(0);
  expect(c.scene.userData.pavedAreas).toBeUndefined();
});
