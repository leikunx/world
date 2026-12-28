import { expect, test } from "bun:test";
import { Mesh, Scene, Vector3 } from "three";
import { apartmentWalk } from "../src/pages/home/apartment-walk";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { distanceToSegment, map } from "../src/pages/home/geography";
import { perimeter } from "../src/pages/home/perimeter";
import { crossesRoad } from "../src/pages/home/paving";
import { terrainHeight } from "../src/pages/home/relief";
import { teachingStreet } from "../src/pages/home/teaching-street";
import { xiliStreet } from "../src/pages/home/xili-street";

const [, width, , road] = map.roads.find(([id]) => id === 479151628)!;
const a = road[1]!,
  b = road[2]!;
const reviewFeet = [
  [1106.3, -218.61],
  [1135.35, -193.53],
  [1138.91, -178.21],
  [1116.92, -154.07],
  [1104.15, -155.04],
  [1079.86, -134.08],
] as const;

for (const high of [false, true]) {
  test(`the Xili verge follows the green shoulder and preserves the recorded walk (${high ? "high" : "low"})`, () => {
    const c = new Campus(new Scene(), new Game(), high);
    perimeter(c);
    apartmentWalk(c);
    xiliStreet(c);
    c.place(300, 15, 0.23);
    c.base = 1.75;
    c.lot = "fixture";
    c.rooftop = true;
    const { seed } = c;
    const sceneCount = c.scene.children.length;
    const usedShapes = new Set(c.bins.keys());
    const blockCount = c.game.obstacles.length;
    const paintCount = c.scene.userData.pavedAreas?.length;
    const walks = c.game.walks;

    teachingStreet(c);

    expect(c.game.obstacles).toHaveLength(blockCount);
    expect(c.game.walks).toBe(walks);
    expect(c.scene.userData.pavedAreas?.length).toBe(paintCount);
    expect([c.ox, c.oz, c.axis, c.base, c.lot, c.rooftop, c.seed]).toEqual([
      300,
      15,
      0.23,
      1.75,
      "fixture",
      true,
      seed,
    ]);
    for (const [x, z] of reviewFeet) expect(c.game.solid(x, z, 0.35)).toBe(false);

    function onVerge(x: number, z: number) {
      expect(distanceToSegment(x, z, a, b)).toBeGreaterThan(width / 2 + 0.2);
      expect(Boolean(crossesRoad(x, z, 0, 0.18))).toBe(false);
      const side = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]);
      expect(side).toBeGreaterThan(0);
    }
    expect(c.scene.children).toHaveLength(sceneCount + 1);
    const surface = c.scene.children[sceneCount] as Mesh;
    const positions = surface.geometry.getAttribute("position");
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i),
        z = positions.getZ(i);
      onVerge(x, z);
      expect(positions.getY(i) - terrainHeight(x, z)).toBeCloseTo(0.016, 4);
    }

    const shapes = [...c.bins].filter(([geometry]) => !usedShapes.has(geometry));
    expect(shapes).toHaveLength(1);
    const [shape, clumps] = shapes[0]!;
    const blades = shape.getAttribute("position");
    const point = new Vector3();
    expect(clumps.length).toBeGreaterThan(12);
    expect(clumps.length).toBeLessThan(35);
    for (const { matrix } of clumps)
      for (let i = 0; i < blades.count; i++) {
        point.fromBufferAttribute(blades, i).applyMatrix4(matrix);
        onVerge(point.x, point.z);
        expect(point.y - terrainHeight(point.x, point.z)).toBeLessThan(0.33);
      }
  });
}
