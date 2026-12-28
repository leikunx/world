import { expect, test } from "bun:test";
import * as T from "three";
import { Campus } from "../src/pages/home/campus";
import { furongHall } from "../src/pages/home/furong-court";
import { furongRooms } from "../src/pages/home/furong-dining";
import { furongSupperStations, furongSupperWorld } from "../src/pages/home/furong-supper-plan";
import {
  furongSupperWindowName,
  updateFurongSupperWindow,
} from "../src/pages/home/furong-supper-visual-state";
import { Game } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";

const levels = [0.625, 4.495, 8.745];
const base = terrainHeight(furongHall.x, furongHall.z);

function setup() {
  const scene = new T.Scene();
  const game = new Game();
  const c = new Campus(scene, game);
  const signs = new Map<string, string>();
  c.sign = (text, _x, _y, _z, _w, _h, _bg, _fg, _angle, name = "") => {
    if (name) signs.set(name, text);
  };
  c.place(furongHall.x, furongHall.z, furongHall.yaw);
  c.base = base;
  furongRooms(c);
  return { c, scene, game, signs };
}

test("Furong's higher-floor displays have recessed backs, working shelves and their existing collision", () => {
  const { c, game, signs } = setup();
  const walks = game.walks!;
  const material = new T.MeshBasicMaterial();
  const surfaces = [...c.bins].flatMap(([geometry, rows]) =>
    rows.map(({ matrix }) => {
      const mesh = new T.Mesh(geometry, material);
      mesh.matrixWorld.copy(matrix);
      return mesh;
    }),
  );
  const direction = new T.Vector3(-Math.sin(furongHall.yaw), 0, -Math.cos(furongHall.yaw));
  function depth(u: number, y: number, v: number) {
    const at = furongSupperWorld(u, v);
    const ray = new T.Raycaster(new T.Vector3(at.x, y, at.z), direction, 0, 4.5);
    return ray.intersectObjects(surfaces)[0]?.distance;
  }

  for (const [index, floor] of levels.entries()) {
    const y = base + floor;
    const at = furongSupperWorld(-9.5, -27);
    const before = furongSupperWorld(-9.5, -25.5);
    const bench = furongSupperWorld(-9.03, -19.74);
    const doorway = furongSupperWorld([-6.94, 1.81, -1.78][index]!, 11.27);
    expect(walks.blocked(at.x, at.z, y, y + 1.65, 0.31)).toBe(true);
    expect(walks.blocked(before.x, before.z, y, y + 1.65, 0.31)).toBe(false);
    expect(walks.blocked(bench.x, bench.z, y, y + 1.65, 0.31)).toBe(true);
    expect(walks.blocked(doorway.x, doorway.z, y, y + 1.65, 0.31)).toBe(false);
    expect(walks.sample(before.x, before.z, (index + 1) as 1 | 2 | 3)?.y).toBeCloseTo(y, 5);
    if (index > 0) {
      const centre = -9.5 + 7.45 * 2;
      const back = depth(centre, y + 1.76, -25.5);
      expect(back).toBeGreaterThan(3);
      expect(back).toBeLessThan(3.12);
      expect(depth(centre, y + 1.284, -25.5)).toBeLessThan(2.75);
    }
  }
  const lowerStair = furongSupperWorld(-1.83, 25.03);
  const returnStair = furongSupperWorld(1.86, 25.14);
  expect(walks.sample(lowerStair.x, lowerStair.z, 1)?.deck?.count).toBe(22);
  expect(walks.sample(returnStair.x, returnStair.z, 2)?.deck?.count).toBe(24);
  expect(signs.get("furong-counter-2-0")).toBe("河南烩面");
  expect(signs.get("furong-counter-2-2")).toBe("黄焖鸡");
  expect(signs.get("furong-counter-3-2")).toBe("扁食");
  material.dispose();
});

test("only the simulated 1F window has an attendant, vapour and a timed handoff", () => {
  const { scene: staged, game, signs } = setup();
  expect(signs.get("furong-supper-label")).toBe("模拟夜宵");
  expect(game.walks!.attendants).toHaveLength(1);
  // The staged district adopts the buildings' children into the live scene.
  const live = new T.Scene();
  live.add(...staged.children.slice());
  const window = live.getObjectByName(furongSupperWindowName)!;
  const tray = window.getObjectByName("Furong · supper handoff tray")!;
  const steam = window.getObjectByName("Furong · pot vapour") as T.Points;
  const { collect } = furongSupperStations;
  const eye = { ...furongSupperWorld(collect.u, collect.v), y: base + 2.2 };
  expect((steam.material as T.ShaderMaterial).uniforms.time!.value).toBe(0);
  expect(tray.visible).toBe(false);
  expect(updateFurongSupperWindow(live, { ...eye, y: eye.y + 4 }, 1, true)).toBe(false);
  expect(tray.visible).toBe(false);
  expect(updateFurongSupperWindow(live, eye, 1.1, true)).toBe(true);
  expect(tray.visible).toBe(true);
  const start = tray.position.z;
  expect(updateFurongSupperWindow(live, eye, 1.7, true)).toBe(true);
  expect(tray.position.z - start).toBeGreaterThan(0.5);
  expect((steam.material as T.ShaderMaterial).uniforms.time!.value).toBe(1.7);
  expect(updateFurongSupperWindow(live, eye, 1.8, false)).toBe(true);
  expect(tray.visible).toBe(false);
});
