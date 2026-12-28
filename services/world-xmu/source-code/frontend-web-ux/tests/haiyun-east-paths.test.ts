import { expect, test } from "bun:test";
import { Mesh, Raycaster, Scene, Vector3 } from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { haiyunEastPaths } from "../src/pages/home/haiyun-east-paths";
import { haiyunNeighbors } from "../src/pages/home/haiyun-neighbors";
import { crossesRoad } from "../src/pages/home/paving";
import { terrainHeight } from "../src/pages/home/relief";

for (const high of [false, true])
  test(`Haiyun east paths reach the road and stairs while leaving the triangular gap open · high=${high}`, () => {
    const scene = new Scene();
    const game = new Game();
    const campus = new Campus(scene, game, high);
    haiyunNeighbors(campus);
    campus.place(10, 20, 0.5);
    campus.base = 6;
    const obstacles = game.obstacles.slice();
    const count = scene.children.length;
    haiyunEastPaths(campus);
    expect(game.obstacles).toEqual(obstacles);
    expect([campus.ox, campus.oz, campus.axis, campus.base]).toEqual([10, 20, 0.5, 6]);
    expect(scene.children).toHaveLength(count + 1);
    const mesh = scene.getObjectByName("haiyun-east-paths") as Mesh;
    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
    const surface = (x: number, z: number) => {
      ray.ray.origin.set(x, terrainHeight(x, z) + 2, z);
      return ray.intersectObject(mesh, false)[0]?.point.y;
    };
    const cover = (x: number, z: number) => {
      const y = surface(x, z);
      const label = `at ${x}, ${z}`;
      expect(y, label).toBeDefined();
      expect(y! - terrainHeight(x, z), label).toBeGreaterThan(0.016);
      expect(y! - terrainHeight(x, z), label).toBeLessThan(0.034);
      expect(game.solid(x, z, 0.34), label).toBe(false);
    };

    // The original east-tip passage stays connected through the narrowest part.
    for (let x = 1319; x <= 1326; x += 0.2) cover(x, 340.45);
    expect(surface(1323, 339.4)).toBeUndefined();
    expect(surface(1323, 341.3)).toBeUndefined();

    // Exterior stairs and representative bends in both branches.
    for (const [x, z] of [
      [1299.59, 335.48],
      [1275.15, 385.6],
      [1309.75, 369.8],
      [1331.4, 400.8],
      [1344.95, 422.43],
      [1294.27, 449.69],
      [1306.2, 479.83],
      [1231.12, 512],
      [1250.34, 524.6],
      [1265.19, 527.36],
      [1283.97, 532.24],
      [1256, 533],
      [1270, 536],
      [1286, 538],
    ] as const)
      cover(x, z);
    for (const [x, z] of [
      [1261, 307.1],
      [1217, 479],
      [1297.4, 504.8],
    ] as const) {
      cover(x, z);
      expect(crossesRoad(x, z, -1, 0.4)).toBe(true);
    }
    expect(surface(1257, 539)).toBeUndefined();
    expect(surface(1300, 350)).toBeUndefined();
    if (high) expect(scene.userData.pavedAreas.length).toBeGreaterThan(40);
    expect(mesh.geometry.getAttribute("position").count).toBeLessThan(8_000);
  });
