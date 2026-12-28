import { expect, test } from "bun:test";
import { Mesh, Raycaster, Scene, Vector3 } from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { GradedPaving } from "../src/pages/home/graded-paving";
import { haiyunAlleyPaving } from "../src/pages/home/haiyun-alley-paving";
import { haiyunNeighbors } from "../src/pages/home/haiyun-neighbors";
import { crossesRoad } from "../src/pages/home/paving";
import { terrainHeight } from "../src/pages/home/relief";

for (const high of [false, true])
  test(`E16–30 paving joins existing steps and road verges · high=${high}`, () => {
    const scene = new Scene();
    const game = new Game();
    const campus = new Campus(scene, game, high);
    haiyunNeighbors(campus);
    const obstacles = game.obstacles.slice();
    const drawCount = scene.children.length;
    const shared = high ? new GradedPaving(campus) : undefined;
    haiyunAlleyPaving(campus, shared);
    if (shared) {
      expect(scene.children).toHaveLength(drawCount);
      shared.finish();
      expect(scene.userData.pavedAreas.length).toBeGreaterThan(70);
    }
    expect(scene.children).toHaveLength(drawCount + 1);
    expect(game.obstacles).toEqual(obstacles);
    const mesh = scene.children.at(-1) as Mesh;
    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
    const surface = (x: number, z: number) => {
      ray.ray.origin.set(x, terrainHeight(x, z) + 2, z);
      return ray.intersectObject(mesh, false)[0]?.point.y;
    };
    const cover = (x: number, z: number) => {
      const y = surface(x, z);
      const at = `${x}, ${z}`;
      expect(y, at).toBeDefined();
      expect(y! - terrainHeight(x, z), at).toBeGreaterThan(0.014);
      expect(y! - terrainHeight(x, z), at).toBeLessThan(0.039);
      expect(game.solid(x, z, 0.34), at).toBe(false);
    };
    for (const [x, z] of [
      [1153.04, 511.88], // E16 through E30, outside the lowest tread
      [1166.82, 512.82],
      [1178.93, 524.01],
      [1199.14, 520.49],
      [1152.52, 533.51],
      [1166.92, 528.97],
      [1186.2, 544.24],
      [1157.82, 555.98],
      [1168.73, 543.7],
      [1147.09, 568.31],
      [1164.38, 572.72],
      [1150.56, 589.26],
      [1181.2, 586.77],
      [1171.7, 623.45],
      [1213, 633.7],
    ] as const)
      cover(x, z);
    for (const [x, z] of [
      [1156.06, 493.75],
      [1203.03, 478.7],
      [1129.64, 533.22],
      [1216.15, 595.4],
      [1221, 634.9],
    ] as const) {
      cover(x, z);
      expect(crossesRoad(x, z, -1, 0.55), `${x}, ${z}`).toBe(true);
    }
    const shortcut = [
      [1148.62, 567.18],
      [1153.89, 561.07],
      [1156.5, 558.65],
      [1159.05, 557.6],
    ] as const;
    for (let i = 1; i < shortcut.length; i++) {
      const [ax, az] = shortcut[i - 1]!;
      const [bx, bz] = shortcut[i]!;
      for (let k = 0; k <= 10; k++) cover(ax + ((bx - ax) * k) / 10, az + ((bz - az) * k) / 10);
    }
    expect(surface(1149.3, 567.9)).toBeUndefined();
    expect(surface(1191, 586)).toBeUndefined();
    expect(mesh.geometry.getAttribute("position").count).toBeLessThan(8_000);
  });
