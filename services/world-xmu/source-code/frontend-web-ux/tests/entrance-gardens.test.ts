import { expect, test } from "bun:test";
import { Raycaster, Scene, Vector3 } from "three";
import { Campus } from "../src/pages/home/campus";
import { furongCanteen } from "../src/pages/home/dining";
import { Game } from "../src/pages/home/game";
import { canopy, leaf } from "../src/pages/home/plants";
import { terrainHeight } from "../src/pages/home/relief";
import { residenceLines } from "../src/pages/home/residence-lines";
import { residenceWalls } from "../src/pages/home/residence-walls";
import { sportsHalls } from "../src/pages/home/sports-halls";

function district(high: boolean) {
  const c = new Campus(new Scene(), new Game(), high);
  c.sign = () => {};
  return c;
}
function clear(c: Campus, u: number, start: number, end: number) {
  for (let v = start; v <= end; v += 0.1) {
    const p = c.project(u, v);
    expect(c.game.solid(p.x, p.z, 0.34)).toBe(false);
  }
}
function planted(c: Campus, u: number, v: number) {
  const p = c.project(u, v);
  expect(c.game.solid(p.x, p.z, 0.3)).toBe(true);
  expect(
    c.game.obstacles.some((o) => o.newFootprint && Math.hypot(o.x - p.x, o.z - p.z) < 0.1),
  ).toBe(true);
}
for (const high of [false, true]) {
  test(`明培体育馆 · both approaches stay paved and clear between planters, high=${high}`, () => {
    const c = district(high);
    sportsHalls(c);
    c.place(-1140, -234, -0.42);
    const floor = c.scene.children.filter((m) => m.userData.ground);
    for (const u of [-14.4, 0, 14.4]) {
      clear(c, u, 27.6, 35);
      for (const v of [28, 30.3, 32.2]) {
        const { x, z } = c.project(u, v);
        const ray = new Raycaster(
          new Vector3(x, terrainHeight(x, z) + 0.21, z),
          new Vector3(0, -1, 0),
          0,
          0.21,
        );
        const hit = ray.intersectObjects(floor, false)[0];
        expect(hit).toBeDefined();
        expect(hit!.distance).toBeGreaterThan(0.15);
      }
    }
    for (const s of [-1, 1]) planted(c, s * 8.88, 21.84);
    expect(c.bins.get(leaf)?.length ?? 0).toBeGreaterThan(5);
  });
  test(`芙蓉餐厅 · keep both aisles open through parked cycles and planters, high=${high}`, () => {
    const c = district(high);
    c.lot = "芙蓉餐厅";
    furongCanteen(c);
    expect(c.lot).toBe("芙蓉餐厅");
    expect(c.base).toBeUndefined();
    for (const u of [-1.83, -6.94]) clear(c, u, 30.15, 44);
    for (const u of [-13.35, 2.205]) planted(c, u, 36.04);
    planted(c, -9.47, 13.4);
    planted(c, -15.82, 32.44);
    expect(c.bins.get(canopy)?.length ?? 0).toBeGreaterThan(42);
  });
}

test("海滨路 · the retaining wall follows the rise without opening a gap across the bank", () => {
  const c = district(true);
  residenceWalls(
    c,
    terrainHeight,
    residenceLines.filter(([name]) => name === "海滨路"),
  );
  const west = c.game.obstacles.filter((o) => o.x < 156);
  expect(west.length).toBeGreaterThan(1);
  for (const panel of west) {
    expect(panel.height).toBeGreaterThan(
      terrainHeight(panel.x, panel.z - 4) - terrainHeight(panel.x, panel.z),
    );
    expect(panel.height).toBeLessThan(1.1);
  }
  expect(c.game.obstacles.some((o) => o.x > 161 && o.height > 1.25)).toBe(true);
  for (let x = 150; x < 194.6; x += 0.1) {
    const z = x <= 182 ? 206.3 + (x - 150) / 8 : 210.3 + (x - 182) / 6;
    expect(c.game.solid(x, z, 0.04)).toBe(true);
  }
});
