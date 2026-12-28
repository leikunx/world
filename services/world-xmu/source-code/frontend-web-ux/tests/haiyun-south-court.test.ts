import { staticRays } from "./camera-occlusion";
import { expect, test } from "bun:test";
import { Mesh, PerspectiveCamera, Raycaster, Scene, Vector3 } from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { inside, type Pair } from "../src/pages/home/geography";
import { GradedPaving } from "../src/pages/home/graded-paving";
import { haiyunNeighbors } from "../src/pages/home/haiyun-neighbors";
import { haiyunSouthCourt, haiyunSouthCourtOutline } from "../src/pages/home/haiyun-south-court";
import { terrainHeight } from "../src/pages/home/relief";

const points: [Pair, Pair, Pair, Pair, Pair] = [
  [1293.08, 603.74],
  [1292.98, 622.92],
  [1286.02, 635.9],
  [1293.86, 649.82],
  [1306.43, 617.72],
];
const center: Pair = [1295.875, 623.45];
const rise = { x: 1219.17, y: 99.62, z: 603.04, yaw: -4.4548743883, pitch: 0.80923 };
const surface = ([x, z]: Pair) => new Vector3(x, terrainHeight(x, z) + 0.024, z);

for (const high of [false, true]) {
  test(`the E39 surface meets the existing terrain and remains clear to walk (${high ? "high" : "low"})`, () => {
    const c = new Campus(new Scene(), new Game(), high);
    c.sign = () => {};
    haiyunNeighbors(c);
    const obstacles = c.game.obstacles.slice();
    const support = points.map(([x, z]) => c.game.clearFootstep(x, z));
    const walks = c.game.walks;
    const prior = c.scene.children.length;
    haiyunSouthCourt(c);

    expect(c.scene.children).toHaveLength(prior + 1);
    expect(c.game.obstacles).toEqual(obstacles);
    expect(c.game.walks).toBe(walks);
    expect(points.map(([x, z]) => c.game.clearFootstep(x, z))).toEqual(support);
    expect(support).toEqual([true, true, true, true, true]);
    expect(c.scene.userData.pavedAreas).toEqual([haiyunSouthCourtOutline]);

    const mesh = c.scene.children[prior]! as Mesh;
    const { geometry } = mesh;
    expect(mesh instanceof Mesh && mesh.receiveShadow && mesh.userData.ground).toBe(true);
    expect(geometry.index!.count / 3).toBeLessThan(750);

    const position = geometry.getAttribute("position");
    for (let i = 0; i < position.count; i++) {
      const height = terrainHeight(position.getX(i), position.getZ(i));
      expect(position.getY(i) - height).toBeCloseTo(0.024, 4);
    }

    const down = new Vector3(0, -1, 0);
    const ray = new Raycaster(new Vector3(), down, 0, 160);
    const castStatic = staticRays([mesh]);
    function hitsAt(x: number, z: number) {
      ray.set(new Vector3(x, terrainHeight(x, z) + 1, z), down);
      return castStatic(ray);
    }
    for (let x = 1282.19; x < 1310; x += 0.47)
      for (let z = 604.31; z < 643; z += 0.43) {
        const hits = hitsAt(x, z);
        const covered = inside(haiyunSouthCourtOutline, x, z);
        expect(hits.length, `${x.toFixed(2)}, ${z.toFixed(2)}`).toBe(Number(covered));
        if (covered) expect(hits[0]!.point.y - terrainHeight(x, z)).toBeCloseTo(0.024, 4);
      }

    const colors = geometry.getAttribute("color");
    function colorAt([x, z]: Pair) {
      const vertex = hitsAt(x, z)[0]!.face!.a;
      return [colors.getX(vertex), colors.getY(vertex), colors.getZ(vertex)] as const;
    }
    expect(hitsAt(...points[0])).toHaveLength(0);
    expect(hitsAt(...points[3])).toHaveLength(0);
    const inner = colorAt(points[1]);
    const rims = [colorAt(points[2]), colorAt(points[4])];
    expect(inner[1]).toBeGreaterThan(inner[0]);
    for (const rim of rims) expect(rim[0]).toBeGreaterThan(rim[1]);
    for (const end of [
      [1298.1, 611.3],
      [1294, 636.7],
    ] satisfies Pair[]) {
      expect(colorAt(end)).toEqual(rims[0]!);
    }
    const circle = colorAt(center);
    expect(circle[0]).toBeGreaterThan(inner[0]);
    expect(circle[1]).toBeGreaterThan(rims[0]![1]);

    // Project the recorded aerial view and sample from there and from the
    // ground approaches. The distinct center lies inside the visual field.
    const camera = new PerspectiveCamera(60, 992 / 586, 0.19, 2400);
    camera.position.set(rise.x, rise.y, rise.z);
    camera.lookAt(
      rise.x + Math.sin(rise.yaw),
      rise.y - Math.tan(rise.pitch),
      rise.z - Math.cos(rise.yaw),
    );
    camera.updateMatrixWorld(true);
    for (const corner of haiyunSouthCourtOutline) {
      const ndc = surface(corner).project(camera);
      expect(Math.abs(ndc.x)).toBeLessThan(1);
      expect(Math.abs(ndc.y)).toBeLessThan(1);
      expect(Math.abs(ndc.z)).toBeLessThan(1);
    }
    for (const eye of [
      camera.position,
      ...[points[0], points[3], points[4]].map((foot) =>
        surface(foot).add(new Vector3(0, 1.65, 0)),
      ),
    ]) {
      const target = surface(center);
      ray.set(eye, target.clone().sub(eye).normalize());
      const visible = castStatic(ray)[0]!;
      expect(visible.point.distanceTo(target)).toBeLessThan(0.004);
    }
  });
}

test("the surface can join an existing paving batch and stays out of the lot archive", () => {
  const c = new Campus(new Scene(), new Game(), true);
  const paving = new GradedPaving(c);
  paving.polygon(
    [
      [1309, 606],
      [1311, 606],
      [1311, 608],
      [1309, 608],
    ],
    0.024,
    "#b8b2a5",
  );
  haiyunSouthCourt(c, paving);
  expect(c.scene.children).toHaveLength(0);
  paving.finish();
  expect(c.scene.children).toHaveLength(1);

  const archive = new Campus(new Scene(), new Game(), true);
  archive.scene.userData.recordLot = () => {
    throw new Error("unexpected archive geometry");
  };
  haiyunSouthCourt(archive);
  expect(archive.scene.children).toHaveLength(0);
  expect(archive.scene.userData.pavedAreas).toBeUndefined();
});
