import { expect, test } from "bun:test";
import { PerspectiveCamera, Scene } from "three";
import { buildings } from "../src/pages/home/architecture";
import { Campus } from "../src/pages/home/campus";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { distance, Game } from "../src/pages/home/game";
import { laneFrontAt, laneFronts } from "../src/pages/home/lane-front";
import { buildLaneSigns } from "../src/pages/home/lane-signs";
import { walkClear } from "../src/pages/home/walking-route";

const addresses = {
  b391091: "大南14",
  b391093: "大南15",
  b391095: "大南16",
  b391075: "笃行1",
  b391077: "笃行2",
  b391080: "笃行3",
};

for (const localSurvey of [false, true]) {
  test(`residential lane signs frame the named porch · local survey ${localSurvey}`, () => {
    const scene = new Scene();
    scene.userData.localSurvey = localSurvey;
    const g = new Game();
    const c = new Campus(scene, g, !localSurvey);
    buildings(c);
    c.place(9, 12, 0.3);
    c.base = 4;
    c.lot = "previous";
    c.finishKey = "arts";
    c.rooftop = true;
    const obstacles = g.obstacles.length;
    buildLaneSigns(c);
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
    expect(Object.keys(laneFronts)).toEqual(Object.keys(addresses));
    for (const [key, name] of Object.entries(addresses)) {
      const front = laneFronts[key]!;
      const sign = scene.getObjectByName(`${name} · 门牌`)!;
      const [x, z] = front.walk;
      const [u, v] = front.look;
      expect(front.name).toBe(name);
      expect(sign.position.x).toBeCloseTo(u, 5);
      expect(sign.position.z).toBeCloseTo(v, 5);
      expect(laneFrontAt(x, z)?.key).toBe(key);
      const sin = Math.sin(front.yaw);
      const cos = Math.cos(front.yaw);
      const stairs = { x: front.x + 2.65 * sin, z: front.z + 2.65 * cos };
      expect(g.solid(x, z, 0.62)).toBe(false);
      expect(walkClear(g, { x, z }, stairs, true)).toBe(true);
      expect(laneFrontAt(x + 2.75 * cos, z - 2.75 * sin)).toBeUndefined();
      expect(laneFrontAt(front.x - sin, front.z - cos)).toBeUndefined();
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
    }
  });
}
