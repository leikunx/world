import { expect, test } from "bun:test";
import { Mesh, Raycaster, Scene, Vector3 } from "three";
import { apartmentCourts } from "../src/pages/home/apartment-courts";
import { Campus } from "../src/pages/home/campus";
import { eastGardens } from "../src/pages/home/east-gardens";
import { Game } from "../src/pages/home/game";
import { haiyunCourtApproaches, haiyunCourtDetails } from "../src/pages/home/haiyun-court-details";
import { perimeter } from "../src/pages/home/perimeter";
import { terrainHeight } from "../src/pages/home/relief";
import { walkClear } from "../src/pages/home/walking-route";

const walkPoint = ([x, z]: [number, number]) => ({ x, z });

for (const high of [false, true]) {
  test(`Haiyun apron joints follow clear court turns without changing the ground (${high ? "high" : "low"})`, () => {
    const c = new Campus(new Scene(), new Game(), high);
    apartmentCourts(c, terrainHeight);
    perimeter(c);
    eastGardens(c);
    const { game, scene } = c;
    const start = scene.children.length;
    const solidCount = game.obstacles.length;
    const pavedCount = scene.userData.pavedAreas?.length;
    const { seed } = c;

    haiyunCourtDetails(c);

    expect(game.obstacles).toHaveLength(solidCount);
    expect(scene.userData.pavedAreas?.length).toBe(pavedCount);
    expect(c.seed).toBe(seed);
    expect(scene.children).toHaveLength(start + 1);
    const details = scene.children[start] as Mesh;
    const rays = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 2);
    const numbers = haiyunCourtApproaches.map(({ number }) => number).sort((a, b) => a - b);
    expect(numbers).toEqual([2, 2, 4, 4, 11, 12, 13, 13, 14, 14, 15, 18]);
    function overTile(x: number, z: number) {
      rays.ray.origin.set(x, terrainHeight(x, z) + 1, z);
      return rays.intersectObject(details, false)[0]?.point.y;
    }
    for (const { number, index, distance, exit, width, at } of haiyunCourtApproaches) {
      const context = `${number} (${index})`;
      const origin = walkPoint(at(0, 4));
      const corner = walkPoint(at(0, distance));
      const lane = walkPoint(at(exit, distance));
      expect(walkClear(game, origin, corner), context).toBe(true);
      expect(walkClear(game, corner, lane), context).toBe(true);
      expect(walkClear(game, lane, corner), context).toBe(true);
      expect(walkClear(game, corner, origin), context).toBe(true);
      expect(overTile(...at(0, 4.27)), context).toBeDefined();
      const length = Math.abs(exit) - width / 2;
      const center = Math.sign(exit) * (width / 2 + 0.5 * (length / Math.ceil(length / 1.02)));
      expect(overTile(...at(center, distance)), context).toBeDefined();
      expect(overTile(...at(-center * 2, distance)), context).toBeUndefined();
    }
    const positions = details.geometry.attributes.position!;
    for (let i = 0; i < positions.count; i++) {
      const height = terrainHeight(positions.getX(i), positions.getZ(i));
      const offset = positions.getY(i) - height;
      expect(offset).toBeGreaterThan(0.04);
      expect(offset).toBeLessThan(0.082);
    }
  });
}
