import { expect, test } from "bun:test";
import { Box3, LOD, Mesh, PerspectiveCamera, Raycaster, Scene, Vector3 } from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { haiyunLife } from "../src/pages/home/haiyun-life";
import { haiyunCounter } from "../src/pages/home/haiyun-table";
import { addHaiyunOrderWindow, createHaiyunTray } from "../src/pages/home/haiyun-tray";
import { terrainHeight } from "../src/pages/home/relief";
import { prepareSign } from "../src/pages/home/signs";

const windowName = "Haiyun · simulated order window";
const displayName = "Haiyun · counter display tray";
const approach = new Vector3(haiyunCounter.x, terrainHeight(1067, -355) + 1.65, haiyunCounter.z);

for (const high of [false, true]) {
  test(`the game order sign and sample fit on the existing counter (${high ? "high" : "low"})`, () => {
    const written: string[] = [];
    const gradient = { addColorStop() {} };
    const context = new Proxy(
      {
        createLinearGradient: () => gradient,
        createRadialGradient: () => gradient,
        measureText: () => ({ width: 1 }),
        fillText: (text: string) => written.push(text),
      },
      { get: (target, key) => Reflect.get(target, key) ?? (() => {}) },
    );
    const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
    Object.defineProperty(globalThis, "document", {
      value: { createElement: () => ({ getContext: () => context }) },
      configurable: true,
    });
    try {
      const scene = new Scene();
      const game = new Game();
      haiyunLife(new Campus(scene, game, high));
      const obstacles = game.obstacles.length;
      addHaiyunOrderWindow(scene);
      addHaiyunOrderWindow(scene);
      scene.updateMatrixWorld(true);
      expect(scene.children.filter(({ name }) => name === windowName)).toHaveLength(1);
      expect(game.obstacles).toHaveLength(obstacles);
      expect(game.clearFootstep(approach.x, approach.z)).toBe(true);
      expect(game.clearFootstep(1049.84, -360.09)).toBe(false);

      const window = scene.getObjectByName(windowName) as LOD;
      const display = window.getObjectByName(displayName) as Mesh;
      const bounds = new Box3().setFromObject(display);
      expect(bounds.min.x).toBeGreaterThan(1049.84 - 6.63 / 2);
      expect(bounds.max.x).toBeLessThan(1049.84 + 6.63 / 2);
      expect(bounds.min.z).toBeGreaterThan(-360.09 - 0.5);
      expect(bounds.max.z).toBeLessThan(-360.09 + 0.5);
      expect(bounds.min.y).toBeCloseTo(terrainHeight(1067, -355) + 1.127, 5);
      const prepRoom = new Vector3(1068.19, approach.y, -356.16);
      expect(window.getWorldPosition(new Vector3()).distanceTo(prepRoom)).toBeGreaterThan(15);

      const sign = window.getObjectByName("游戏点餐") as Mesh;
      const center = sign.getWorldPosition(new Vector3());
      const direction = center.clone().sub(approach);
      const ray = new Raycaster(
        approach,
        direction.clone().normalize(),
        0,
        direction.length() + 0.01,
      );
      expect(ray.intersectObject(scene)[0]?.object).toBe(sign);
      const camera = new PerspectiveCamera(55, 16 / 9);
      camera.position.copy(approach);
      camera.lookAt(center);
      camera.updateMatrixWorld(true);
      prepareSign(sign, camera, 900);
      expect(written).toContain("游戏点餐");
      window.update(camera);
      expect(window.levels[0]!.object.visible).toBe(true);
      camera.position.z += 40;
      camera.updateMatrixWorld(true);
      window.update(camera);
      expect(window.levels[0]!.object.visible).toBe(false);
    } finally {
      if (previous) Object.defineProperty(globalThis, "document", previous);
      else Reflect.deleteProperty(globalThis, "document");
    }
  });
}

test("the carried tray displays distinct rice and noodles, empties after eating and releases its resources", () => {
  const scene = new Scene();
  const tray = createHaiyunTray(scene, "rice");
  expect(tray.mesh.parent).toBe(scene);
  const rice = tray.mesh.geometry;
  const riceVertices = rice.getAttribute("position").count;
  let released = 0;
  rice.addEventListener("dispose", () => released++);
  tray.portion("rice", false);
  expect(tray.mesh.geometry).toBe(rice);
  tray.portion("noodle", false);
  expect(released).toBe(1);
  const noodle = tray.mesh.geometry;
  const noodleVertices = noodle.getAttribute("position").count;
  expect(noodleVertices).not.toBe(riceVertices);
  tray.portion("noodle", true);
  const empty = tray.mesh.geometry;
  expect(empty.getAttribute("position").count).toBeLessThan(noodleVertices);
  const bounds = new Box3().setFromObject(tray.mesh);
  expect(bounds.max.x - bounds.min.x).toBeCloseTo(0.43, 4);
  expect(bounds.max.z - bounds.min.z).toBeCloseTo(0.32, 4);
  empty.addEventListener("dispose", () => released++);
  tray.mesh.material.addEventListener("dispose", () => released++);
  tray.dispose();
  expect(scene.children).toHaveLength(0);
  expect(released).toBe(3);
});

test("the order display does not enter Blender or the local survey", () => {
  for (const flag of ["recordLot", "localSurvey"]) {
    const scene = new Scene();
    scene.userData[flag] = true;
    addHaiyunOrderWindow(scene);
    expect(scene.children).toHaveLength(0);
  }
});
