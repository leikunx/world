import { expect, test } from "bun:test";
import { DirectionalLight, HemisphereLight, Scene } from "three";
import { isSaveData } from "../../backend-service/save";
import { artsBuildings } from "../src/pages/home/arts";
import { artTour } from "../src/pages/home/arts/tour";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { setLight, studyLight, sunVector } from "../src/pages/home/light-study";
import { walkFromScene } from "../src/pages/home/scene-guide";

test("E 楼向东南看余晖，西南看日落，太阳与黄昏不同时出现", () => {
  const scene = new Scene();
  const sun = new DirectionalLight();
  scene.add(sun, new HemisphereLight());
  try {
    for (const [index, target, light] of [
      [35, 109, 4],
      [21, 241, 1],
    ] as const) {
      const [x, , z, tx, , tz, , mode] = artTour.views[index]!;
      const bearing = (360 + (Math.atan2(tx - x, z - tz) * 180) / Math.PI) % 360;
      expect(Math.abs(bearing - target)).toBeLessThan(1);
      expect(mode).toBe(light);
      setLight(scene, sun, light);
      expect(studyLight.amberWeight.value).toBe(light === 1 ? 1 : 0);
      expect(studyLight.afterglowWeight.value).toBe(light === 4 ? 1 : 0);
      expect(sunVector.x).toBeLessThan(-0.8);
      expect(sunVector.z).toBeGreaterThan(0.3);
    }
  } finally {
    setLight(scene, sun, 0);
  }
  expect(studyLight.afterglowWeight.value).toBe(0);
  expect(studyLight.nightWeight.value).toBe(0);
});

test("E 楼两个平台选择余晖后存读档保留楼层，旧客户端按日落读取", () => {
  const g = new Game();
  const c = new Campus(new Scene(), g, true);
  c.sign = () => {};
  artsBuildings(c);
  for (const i of [35, 21]) {
    const floor = i === 35 ? 7 : 8;
    expect(artTour.chapters[i]!.level).toBe(floor);
    g.reset();
    expect(g.teleport(...walkFromScene(artTour, i), floor)).toBe(true);
    for (const mode of [4, 0, 1, 2, 3]) {
      g.daylight = mode;
      const saved = g.snapshot();
      expect(isSaveData(saved)).toBe(true);
      expect(saved.walkLevel).toBe(floor);
      expect(saved.daylight ?? 0).toBe(mode === 4 ? 1 : mode);
      expect(saved.afterglow).toBe(mode === 4 ? true : undefined);
      g.reset();
      g.restore(saved);
      expect(g.daylight).toBe(mode);
      expect(g.footSupport?.floor).toBe(floor);
    }
    expect(isSaveData({ ...g.snapshot(), daylight: 2, afterglow: true })).toBe(false);
    expect(isSaveData({ ...g.snapshot(), daylight: 1, afterglow: "yes" })).toBe(false);
  }
});
