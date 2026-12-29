import { expect, test } from "bun:test";
import { Raycaster, Scene, Vector3 } from "three";
import { Campus } from "../src/pages/home/campus";
import { rim } from "../src/pages/home/danan-details";
import { streetDetails } from "../src/pages/home/street-details";
import { streetFurniture } from "../src/pages/home/street-furniture";
import { Game } from "../src/pages/home/game";
import { floorAt } from "../src/pages/home/crowd";
import { heroFootGround } from "../src/pages/home/hero-legs";
import { terrainHeight } from "../src/pages/home/relief";
import { catLane, marketRoad, westRoad, streetAt } from "../src/pages/home/street-plan";
import { WalkSurfaces } from "../src/pages/home/walk-surfaces";
import { loadDistrict } from "./west-village-world";

test("The support follows the rendered triangles at bends and overlaps", () => {
  const g = new Game();
  const scene = new Scene();
  const district = new Campus(scene, g, true);
  streetDetails(district);
  const original = district.bins.get(rim)!.slice();
  expect(original).toHaveLength(2 + 21 * 5);
  streetFurniture(district);
  const wheels = district.bins.get(rim)!;
  expect(wheels.slice(0, original.length)).toEqual(original);
  expect(wheels.slice(original.length)).toHaveLength(5 * 5);
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  let hits = 0;
  for (const [road, start, end, offset] of [
    [marketRoad, 5, 117, -7.22],
    [marketRoad, 5, 27, 5.9],
    [catLane, 43, 91, 0.28],
    [westRoad, 11, 189, 4.2],
    [westRoad, 11, 189, -3.9],
  ] as const) {
    for (let i = start + 0.23; i < end; i += 0.91) {
      const { x, z } = streetAt(road, i, offset);
      ray.ray.origin.set(x, terrainHeight(x, z) + 0.5, z);
      const hit = ray.intersectObjects(scene.children, false)[0];
      expect(hit).toBeDefined();
      const y = hit!.point.y;
      expect(g.pavementHeight(x, z)).toBeCloseTo(y, 4);
      expect(floorAt(false, x, z, g)).toBeCloseTo(y, 4);
      hits++;
    }
  }
  expect(hits).toBeGreaterThan(575);
});

for (const high of [false, true])
  test(
    "Player, shoe and walking crowd follow the highest grade including paint · high=" + high,
    () => {
      const g = loadDistrict(high);
      const samples = [
        [marketRoad, 15, -7.22, 0.033],
        [marketRoad, 21, -7.7, 0.023],
        [marketRoad, 10, 5.88, 0.02],
        [marketRoad, 24.8, 0.39, 0.032],
        [catLane, 51, 0.22, 0.026],
        [catLane, 54, 1.92, 0.034],
        [westRoad, 23, 4.13, 0.024],
        [westRoad, 23, -3.62, 0.016],
      ] as const;
      for (const [line, along, side, offset] of samples) {
        const p = streetAt(line, along, side);
        const y = terrainHeight(p.x, p.z) + offset;
        expect(g.walkTo(p, 0)).toBe(true);
        expect(g.player.x).toBeCloseTo(p.x, 5);
        expect(g.player.z).toBeCloseTo(p.z, 5);
        expect(g.height, JSON.stringify({ along, side })).toBeCloseTo(y, 5);
        expect(heroFootGround(g)(p.x, p.z)).toBeCloseTo(y, 5);
        expect(floorAt(false, p.x, p.z, g)).toBeCloseTo(y, 5);
        // Ordinary roadside paving must not turn into an indoor floor on restore.
        expect(g.footSupport).toBeUndefined();
        const restored = new Game();
        restored.walks = WalkSurfaces.restore(
          JSON.parse(JSON.stringify(g.walks!.region(p.x - 8, p.z - 8, 16))),
        );
        expect(restored.walkTo(p, 0)).toBe(true);
        expect(restored.height).toBeCloseTo(y, 5);
        expect(restored.walkingOnGround).toBe(true);
        restored.kerbHeight = () => y + 0.16;
        expect(restored.height).toBeCloseTo(y + 0.16, 5);
      }
      const curb = streetAt(marketRoad, 10, -4.78);
      expect(g.walkTo(curb, 0)).toBe(true);
      expect(g.height).toBeCloseTo(terrainHeight(curb.x, curb.z), 5);
    },
    20000,
  );
