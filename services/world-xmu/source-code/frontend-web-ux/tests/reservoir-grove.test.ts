import { expect, test } from "bun:test";
import * as T from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { inside } from "../src/pages/home/geography";
import { lakeLevel, reservoir } from "../src/pages/home/relief";
import { courtPaving } from "../src/pages/home/reservoir-court";
import { reservoirGarden } from "../src/pages/home/reservoir-garden";
import { reservoirGrove } from "../src/pages/home/reservoir-grove";
import { onLakeWalk } from "../src/pages/home/reservoir-loop";
import { stepsAtDam } from "../src/pages/home/reservoir-path";

for (const high of [true, false]) {
  test(`bank trees root on dry ground and hang low only beyond the path (high=${high})`, () => {
    const c = Campus.forWorld(new T.Scene(), new Game(), high);
    const seed = (c.seed = high ? 413 : 91);
    c.base = 11;
    reservoirGrove(c);
    expect(c.seed).toBe(seed);
    expect(c.base).toBe(11);
    const boughs = c.scene.children.filter((o) => o.name.endsWith("探水枝")) as T.Mesh[];
    expect(boughs).toHaveLength(4);
    let crossing = 0;
    for (const tree of boughs) {
      const root = tree.position;
      expect(inside(reservoir, root.x, root.z)).toBe(false);
      expect(c.game.solid(root.x, root.z, 0.34)).toBe(true);
      const vertices = tree.geometry.getAttribute("position");
      let low = Infinity;
      for (let i = 0; i < vertices.count; i++) {
        const x = root.x + vertices.getX(i);
        const z = root.z + vertices.getZ(i);
        const y = root.y + vertices.getY(i) - lakeLevel;
        if (onLakeWalk(x, z, 1.5)) {
          crossing++;
          expect(y).toBeGreaterThan(2.58);
        }
        if (inside(reservoir, x, z)) low = Math.min(low, y);
      }
      expect(low).toBeGreaterThan(1.5);
      expect(low).toBeLessThan(2);
    }
    expect(crossing).toBeGreaterThan(0);
  });
}

test("legacy saves at both shifted trees and all new plantings recover locally just once", () => {
  const g = new Game();
  const c = Campus.forWorld(new T.Scene(), g, false);
  c.solid(50, 50, 1, 1);
  reservoirGarden(c);
  expect(g.obstacles[0]!.newFootprint).toBeUndefined();
  const initial = { ...g.snapshot(), driving: false, visited: [2, 4] };
  const changed = g.obstacles.filter((o) => o.newFootprint);
  expect(changed).toHaveLength(14);
  for (const { x, z } of changed) {
    const player = { x, z, yaw: 0.62 };
    expect(g.solid(x, z, 0.34)).toBe(true);
    g.restore({ ...initial, player });
    const saved = g.snapshot();
    expect(saved.visited).toEqual(initial.visited);
    expect(saved.car).toEqual(initial.car);
    expect(g.solid(saved.player.x, saved.player.z, 0.34)).toBe(false);
    expect(inside(reservoir, saved.player.x, saved.player.z)).toBe(false);
    expect(Math.hypot(saved.player.x - x, saved.player.z - z)).toBeLessThan(4);
    g.restore(saved);
    expect(g.snapshot()).toEqual(saved);
  }
  for (const side of [-1, 1]) {
    const freed = { x: stepsAtDam.x + side * 6.48, z: -331.36, yaw: 0.1 };
    const clear = { ...initial, player: freed };
    expect(g.solid(freed.x, freed.z, 0.34)).toBe(false);
    g.restore(clear);
    expect(g.snapshot()).toEqual(clear);
  }
});

test("both forecourts keep the step heights and create distinct, reusable tiles only nearby", () => {
  const scene = new T.Scene();
  courtPaving(Campus.forWorld(scene, new Game(), false));
  const { count, rise, x, z } = stepsAtDam;
  expect(scene.children).toHaveLength(2);
  const camera = new T.PerspectiveCamera();
  const renderer = { capabilities: { getMaxAnisotropy: () => 2 } } as T.WebGLRenderer;
  const maps: T.DataTexture[] = [];
  for (const [i, child] of scene.children.entries()) {
    const mesh = child as T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>;
    expect(mesh.position.x).toBe(x);
    expect(mesh.position.z).toBeCloseTo(z - (i ? 20.6 : 0));
    const offset = mesh.position.y - lakeLevel + (i ? 0 : count * rise);
    expect(offset).toBeGreaterThan(i ? 0.013 : 0.02);
    expect(offset).toBeLessThan(0.04);
    const draw = () =>
      mesh.onBeforeRender(renderer, scene, camera, mesh.geometry, mesh.material, null!);
    camera.position.copy(mesh.position).addScalar(100);
    draw();
    expect(mesh.material.map).toBeNull();
    camera.position.copy(mesh.position).y += 2;
    draw();
    const map = mesh.material.map;
    if (!(map instanceof T.DataTexture)) throw new Error("No local paving tile");
    expect(map.wrapS).toBe(T.RepeatWrapping);
    expect(map.wrapT).toBe(T.RepeatWrapping);
    expect(map.colorSpace).toBe(T.SRGBColorSpace);
    expect(map.anisotropy).toBe(2);
    expect(map.image.width).toBeLessThanOrEqual(256);
    expect(new Set(map.image.data).size).toBeGreaterThan(80);
    maps.push(map);
    draw();
    expect(mesh.material.map).toBe(map);
  }
  expect(maps[0]!.image.data).not.toEqual(maps[1]!.image.data);
});
