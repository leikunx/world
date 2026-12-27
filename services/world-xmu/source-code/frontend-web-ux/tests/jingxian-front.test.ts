import { expect, test } from "bun:test";
import { PerspectiveCamera, Scene } from "three";
import { buildings } from "../src/pages/home/architecture";
import { Campus } from "../src/pages/home/campus";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { distance, Game } from "../src/pages/home/game";
import { jingxianFrontAt, jingxianFronts } from "../src/pages/home/jingxian-front";
import { hillsideCourts } from "../src/pages/home/hillside-courts";
import { buildJingxianSigns } from "../src/pages/home/jingxian-signs";
import { walkClear } from "../src/pages/home/walking-route";

const addresses = {
  b391213: "敬贤1",
  b391215: "敬贤2",
  b391218: "敬贤3",
  b391405: "敬贤4",
  b391409: "敬贤7",
  b391411: "敬贤8",
  b391413: "敬贤9",
  b391407: "敬贤5",
};

for (const localSurvey of [false, true]) {
  test(`Jingxian signs frame the named porch · local survey ${localSurvey}`, () => {
    const scene = new Scene();
    scene.userData.localSurvey = localSurvey;
    const g = new Game();
    const c = new Campus(scene, g, !localSurvey);
    buildings(c);
    hillsideCourts(c);
    c.place(9, 12, 0.3);
    c.base = 4;
    c.lot = "previous";
    c.finishKey = "arts";
    c.rooftop = true;
    const obstacles = g.obstacles.length;
    buildJingxianSigns(c);
    expect([c.ox, c.oz, c.axis, c.base, c.lot, c.finishKey, c.rooftop]).toEqual([
      9,
      12,
      0.3,
      4,
      "previous",
      "arts",
      true,
    ]);
    expect(g.obstacles).toHaveLength(obstacles);
    expect(Object.keys(jingxianFronts)).toEqual(Object.keys(addresses));
    expect(jingxianFronts.p394533).toBeUndefined();
    expect(jingxianFrontAt(-527.4, -449.6)).toBeUndefined();
    for (const [key, name] of Object.entries(addresses)) {
      const front = jingxianFronts[key]!;
      const sign = scene.getObjectByName(`${name} · 门牌`)!;
      const [x, z] = front.walk;
      const [u, v] = front.look;
      expect(front.name).toBe(name);
      expect(sign.position.x).toBeCloseTo(u, 5);
      expect(sign.position.z).toBeCloseTo(v, 5);
      expect(jingxianFrontAt(x, z)?.key).toBe(key);
      const sin = Math.sin(front.yaw);
      const cos = Math.cos(front.yaw);
      const stairs = { x: front.x + 2.65 * sin, z: front.z + 2.65 * cos };
      expect(g.solid(x, z, 0.62)).toBe(false);
      expect(walkClear(g, { x, z }, stairs, true)).toBe(true);
      expect(jingxianFrontAt(x + 2.75 * cos, z - 2.75 * sin)).toBeUndefined();
      expect(jingxianFrontAt(front.x - sin, front.z - cos)).toBeUndefined();
      const heading = Math.atan2(u - x, z - v);
      expect(g.walkTo({ x, z }, heading, front.pitch)).toBe(true);
      expect(distance(g.player, { x, z })).toBeLessThan(0.001);
      for (const aspect of [1360 / 800, 375 / 664]) {
        const camera = new PerspectiveCamera(61, aspect, 0.19, 2400);
        const chase = chaseState({ matches: true });
        for (let i = 0; i < 80; i++) follow(g, camera, chase, 1 / 60);
        camera.updateMatrixWorld();
        const image = sign.position.clone().project(camera);
        expect(Math.abs(image.x)).toBeLessThan(0.15);
        expect(image.y).toBeGreaterThan(0.08);
        expect(image.y).toBeLessThan(0.45);
        expect(Math.abs(image.z)).toBeLessThan(1);
      }
      const staysOutside = { x: front.x, z: front.z };
      for (let i = 0; i < 130; i++) g.tick(1 / 60, 0, 1, false, false);
      expect(distance(g.player, staysOutside)).toBeGreaterThan(0.32);
      expect(jingxianFrontAt(g.player.x, g.player.z)?.name).toBe(name);
    }
  });
}
